/**
 * Admission enquiry form.
 *
 * - Validates on submit, then live as the parent corrects each field.
 * - If data-endpoint is set (e.g. Formspree, Google Apps Script, a CRM webhook),
 *   the enquiry is POSTed there as JSON.
 * - If no endpoint is configured, the parent gets one-tap WhatsApp and email
 *   buttons with the enquiry already written, so nothing is lost on a static host.
 */
const PHONE_RE = /^[6-9]\d{9}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalisePhone(value) {
  let digits = value.replace(/[\s()-]/g, '');
  if (digits.startsWith('+91')) digits = digits.slice(3);
  else if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

const RULES = {
  parentName: (v) => (v.trim().length >= 2 ? '' : "Enter the parent or guardian's name."),
  phone: (v) => {
    if (!v.trim()) return 'Enter a mobile number so we can call you back.';
    return PHONE_RE.test(normalisePhone(v)) ? '' : 'Enter a 10-digit mobile number, for example 98765 43210.';
  },
  email: (v) => (!v.trim() || EMAIL_RE.test(v.trim()) ? '' : 'Enter an email address like name@example.com, or leave it empty.'),
  childName: (v) => (v.trim().length >= 2 ? '' : "Enter your child's name."),
  grade: (v) => (v ? '' : 'Choose the class you are applying for.'),
  dob: (v, field) => {
    if (!v) return '';
    return v >= field.min && v <= field.max ? '' : 'Enter a date of birth between 2005 and 2025.';
  },
  consent: (_, field) => (field.checked ? '' : 'Tick this box so the admissions office can contact you.'),
};

function makeReference() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return `DPSN-2728-${[...bytes].map((b) => alphabet[b % alphabet.length]).join('')}`;
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value);
  }
  node.append(...children);
  return node;
}

function iconNode(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.append(use);
  return svg;
}

export default function initEnquiryForm(form) {
  const fields = Object.keys(RULES)
    .map((name) => form.elements.namedItem(name))
    .filter(Boolean);
  const submit = form.querySelector('[data-submit]');
  const submitLabel = form.querySelector('[data-submit-label]');
  const result = form.querySelector('[data-result]');
  let attempted = false;

  const errorNode = (field) => document.getElementById(`${field.id}-error`);

  const validateField = (field) => {
    const message = RULES[field.name](field.value, field);
    const node = errorNode(field);
    field.setAttribute('aria-invalid', message ? 'true' : 'false');
    if (node) {
      node.hidden = !message;
      node.textContent = message;
    }
    return !message;
  };

  for (const field of fields) {
    const handler = () => { if (attempted) validateField(field); };
    field.addEventListener('input', handler);
    field.addEventListener('change', handler);
    field.addEventListener('blur', () => { if (field.value && field.type !== 'checkbox') validateField(field); });
  }

  const showResult = ({ tone = 'success', icon, title, body, actions = [] }) => {
    result.className = `enquiry__result${tone === 'error' ? ' enquiry__result--error' : ''}`;
    result.replaceChildren(
      el('h3', {}, [iconNode(icon), el('span', { text: title })]),
      ...body.map((part) => (typeof part === 'string' ? el('p', { text: part }) : part)),
      actions.length ? el('div', { class: 'btn-row' }, actions) : '',
    );
    result.setAttribute('role', tone === 'error' ? 'alert' : 'status');
    result.hidden = false;
    result.focus();
  };

  const collect = () => {
    const data = Object.fromEntries(new FormData(form));
    data.phone = normalisePhone(data.phone || '');
    data.consent = form.elements.namedItem('consent').checked;
    delete data.company;
    return data;
  };

  const summary = (data, ref) =>
    [
      `Admission enquiry ${ref} (session 2027-28)`,
      `Parent/guardian: ${data.parentName}`,
      `Mobile: +91 ${data.phone}`,
      data.email && `Email: ${data.email}`,
      `Child: ${data.childName}`,
      `Class: ${data.grade}`,
      data.dob && `Date of birth: ${data.dob}`,
      data.message && `Message: ${data.message}`,
    ]
      .filter(Boolean)
      .join('\n');

  const fallbackActions = (data, ref) => {
    const text = summary(data, ref);
    const wa = el('a', {
      class: 'btn btn--primary',
      href: `https://wa.me/${form.dataset.whatsapp}?text=${encodeURIComponent(text)}`,
      target: '_blank',
      rel: 'noopener',
      'data-action': 'whatsapp',
    }, [iconNode('chat'), el('span', { text: 'Send on WhatsApp' })]);
    const mail = el('a', {
      class: 'btn btn--outline',
      href: `mailto:${form.dataset.email}?subject=${encodeURIComponent(`Admission enquiry ${ref}`)}&body=${encodeURIComponent(text)}`,
      'data-action': 'email',
    }, [iconNode('mail'), el('span', { text: 'Send by email' })]);
    return [wa, mail];
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    attempted = true;

    const invalid = fields.filter((field) => !validateField(field));
    if (invalid.length) {
      invalid[0].focus();
      return;
    }

    // Bots fill the hidden field; quietly accept and drop.
    if (form.elements.namedItem('company')?.value) {
      form.reset();
      return;
    }

    const data = collect();
    const ref = makeReference();
    const refNode = () => el('p', {}, ['Your reference: ', el('span', { class: 'enquiry__ref', text: ref })]);
    const endpoint = form.dataset.endpoint?.trim();

    if (!endpoint) {
      showResult({
        icon: 'send',
        title: 'One last step: send your enquiry',
        body: [
          'Choose how to send it. Your details are already filled in, so you only need to press send.',
          refNode(),
        ],
        actions: fallbackActions(data, ref),
      });
      return;
    }

    submit.disabled = true;
    submitLabel.textContent = 'Sending…';
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ ...data, reference: ref, page: window.location.pathname, sentAt: new Date().toISOString() }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      form.reset();
      attempted = false;
      fields.forEach((field) => field.setAttribute('aria-invalid', 'false'));
      showResult({
        icon: 'check',
        title: 'Enquiry sent',
        body: ['Thank you. The admissions office will call you within two working days.', refNode()],
      });
    } catch (error) {
      console.error('[dps] Enquiry failed', error);
      showResult({
        tone: 'error',
        icon: 'alert',
        title: 'Your enquiry was not sent',
        body: ['The connection to our server failed. Send it on WhatsApp or by email instead; your details are already filled in.'],
        actions: fallbackActions(data, ref),
      });
    } finally {
      submit.disabled = false;
      submitLabel.textContent = 'Send enquiry';
    }
  });
}
