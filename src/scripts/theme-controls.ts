/** Light/dark mode and accent colour controls. Choices are stored in the reader's own browser only. */
const MODE_KEY = 'reborn:mode';
const ACCENT_KEY = 'reborn:accent';

interface Accent { id: string; label: string; light: string; dark: string }

function store(key: string, value?: string): string | null {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable: choice lasts for this page view only */
  }
  return value ?? null;
}

function applyMode(mode: string) {
  const dark = mode === 'dark' || (mode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.mode = mode;
}

function applyAccent(value: string, accents: Accent[]) {
  const root = document.documentElement.style;
  const preset = accents.find((a) => a.id === value);
  if (preset) {
    root.setProperty('--accent-l', preset.light);
    root.setProperty('--accent-d', preset.dark);
  } else if (/^#[0-9a-f]{6}$/i.test(value)) {
    root.setProperty('--accent-l', value);
    root.setProperty('--accent-d', `color-mix(in srgb, ${value} 70%, #ffffff)`);
  }
}

export function initThemeControls() {
  const panel = document.querySelector<HTMLElement>('[data-theme-panel]');
  if (!panel) return;
  const accents: Accent[] = JSON.parse(panel.dataset.accents ?? '[]');
  const defaultAccent = panel.dataset.defaultAccent ?? accents[0]?.id ?? '';

  const modeButtons = panel.querySelectorAll<HTMLButtonElement>('[data-mode]');
  const syncModes = () => {
    const mode = store(MODE_KEY) ?? panel.dataset.defaultMode ?? 'auto';
    modeButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  };
  modeButtons.forEach((b) =>
    b.addEventListener('click', () => {
      store(MODE_KEY, b.dataset.mode!);
      applyMode(b.dataset.mode!);
      syncModes();
    }),
  );
  syncModes();

  const swatches = panel.querySelectorAll<HTMLButtonElement>('[data-accent]');
  const custom = panel.querySelector<HTMLInputElement>('[data-accent-custom]');
  const syncAccent = () => {
    const cur = store(ACCENT_KEY) ?? defaultAccent;
    swatches.forEach((s) => s.setAttribute('aria-pressed', String(s.dataset.accent === cur)));
    if (custom && /^#/.test(cur)) custom.value = cur;
  };
  swatches.forEach((s) =>
    s.addEventListener('click', () => {
      store(ACCENT_KEY, s.dataset.accent!);
      applyAccent(s.dataset.accent!, accents);
      syncAccent();
    }),
  );
  custom?.addEventListener('input', () => {
    store(ACCENT_KEY, custom.value);
    applyAccent(custom.value, accents);
    syncAccent();
  });
  panel.querySelector('[data-theme-reset]')?.addEventListener('click', () => {
    try {
      localStorage.removeItem(MODE_KEY);
      localStorage.removeItem(ACCENT_KEY);
    } catch {
      /* ignore */
    }
    applyMode(panel.dataset.defaultMode ?? 'auto');
    applyAccent(defaultAccent, accents);
    syncModes();
    syncAccent();
  });
  syncAccent();

  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if ((store(MODE_KEY) ?? panel.dataset.defaultMode ?? 'auto') === 'auto') applyMode('auto');
  });
}
