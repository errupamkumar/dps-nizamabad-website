/**
 * Contact steps: copy buttons, and whether the office is open right now.
 * Markup: button[data-copy="text"] holding [data-copy-label], and
 *         [data-hours][data-days="1,2,..."][data-open="09:00"][data-close="16:00"]
 * Days run from 0 (Sunday) to 6. The clock is always the school's, not the visitor's.
 */
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const toMinutes = (time) => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

const toClock = (time) => {
  const [hours, minutes] = time.split(':').map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'am' : 'pm'}`;
};

function showOfficeStatus(element) {
  const { open, close } = element.dataset;
  const days = element.dataset.days.split(',').map(Number);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata', weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date()).map(({ type, value }) => [type, value]),
  );
  const today = DAYS.indexOf(parts.weekday);
  const now = Number(parts.hour) * 60 + Number(parts.minute);
  const worksToday = days.includes(today);

  if (worksToday && now >= toMinutes(open) && now < toMinutes(close)) {
    element.dataset.state = 'open';
    element.textContent = `Open now, until ${toClock(close)}`;
  } else {
    let wait = worksToday && now < toMinutes(open) ? 0 : 1;
    while (wait < 7 && !days.includes((today + wait) % 7)) wait += 1;
    const when = ['today', 'tomorrow'][wait] ?? `on ${DAYS[(today + wait) % 7]}`;
    element.dataset.state = 'closed';
    element.textContent = `Closed now, opens ${when} at ${toClock(open)}`;
  }
  element.hidden = false;
}

function initCopy(button) {
  if (!navigator.clipboard) return;
  const label = button.querySelector('[data-copy-label]');
  const original = label.textContent;
  let timer;
  button.hidden = false;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      label.textContent = 'Copied';
    } catch {
      label.textContent = 'Could not copy. Select the address instead.';
    }
    clearTimeout(timer);
    timer = setTimeout(() => { label.textContent = original; }, 2500);
  });
}

export default function initContact(root) {
  root.querySelectorAll('[data-copy]').forEach(initCopy);
  root.querySelectorAll('[data-hours]').forEach(showOfficeStatus);
}
