/** Era tabs in the character infobox. Without JS every era is shown, one after another. */
export function initTabs() {
  document.querySelectorAll<HTMLElement>('[data-era-tabs]').forEach((tabs) => {
    const scope = tabs.parentElement!;
    const buttons = Array.from(tabs.querySelectorAll<HTMLButtonElement>('[data-era-tab]'));
    const panels = Array.from(scope.querySelectorAll<HTMLElement>('[data-era-panel]'));
    const show = (id: string) => {
      buttons.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.eraTab === id)));
      panels.forEach((p) => (p.hidden = p.dataset.eraPanel !== id));
    };
    buttons.forEach((b) => b.addEventListener('click', () => show(b.dataset.eraTab!)));
    const initial = buttons.find((b) => b.getAttribute('aria-selected') === 'true') ?? buttons[0];
    if (initial) show(initial.dataset.eraTab!);
  });
}
