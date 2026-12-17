/**
 * WAI-ARIA tabs with automatic activation.
 * Markup: [data-module="tabs"] > [role=tablist] > button[role=tab][aria-controls]
 *         and matching [role=tabpanel] elements. A URL hash naming a panel id opens it.
 */
export default function initTabs(root) {
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const panels = tabs.map((tab) => document.getElementById(tab.getAttribute('aria-controls')));

  const select = (index, { focus = false, updateHash = false } = {}) => {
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
