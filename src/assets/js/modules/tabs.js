/**
 * WAI-ARIA tabs with automatic activation.
 * Markup: [data-module="tabs"] > [role=tablist] > button[role=tab][aria-controls]
 *         and matching [role=tabpanel] elements. A URL hash naming a panel id opens it.
 * Sets --stage (active index) and --facing (1 or -1) on the root, for the bus in tabs.css.
 */
export default function initTabs(root) {
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const panels = tabs.map((tab) => document.getElementById(tab.getAttribute('aria-controls')));

  let current = 0;

  const select = (index, { focus = false, updateHash = false } = {}) => {
    if (index !== current) root.style.setProperty('--facing', index > current ? 1 : -1);
    root.style.setProperty('--stage', index);
    current = index;
    tabs.forEach((tab, i) => {
      const active = i === index;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      panels[i].hidden = !active;
    });
    if (focus) tabs[index].focus();
    if (updateHash) history.replaceState(null, '', `#${panels[index].id}`);
  };

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(index, { updateHash: true }));
    tab.addEventListener('keydown', (event) => {
      const last = tabs.length - 1;
      const keys = {
        ArrowRight: index === last ? 0 : index + 1,
        ArrowLeft: index === 0 ? last : index - 1,
        Home: 0,
        End: last,
      };
      if (event.key in keys) {
        event.preventDefault();
        select(keys[event.key], { focus: true, updateHash: true });
      }
    });
  });

  // A link to another stage sits in the panel it hides, so move focus to the new tab
  root.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    const index = link ? panels.findIndex((panel) => `#${panel.id}` === link.getAttribute('href')) : -1;
    if (index < 0) return;
    event.preventDefault();
    select(index, { focus: true, updateHash: true });
    root.scrollIntoView({ block: 'start' });
  });

  const fromHash = () => {
    const index = panels.findIndex((panel) => `#${panel.id}` === window.location.hash);
    if (index >= 0) {
      select(index);
      root.scrollIntoView({ block: 'start' });
      return true;
    }
    return false;
  };

  if (!fromHash()) select(0);
  window.addEventListener('hashchange', fromHash);
}
