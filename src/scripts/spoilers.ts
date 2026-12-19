/**
 * Reader-side spoiler filter. The reader says how far they have watched; anything tagged with a later
 * episode (data-spoiler-ord) is covered until clicked. This is a courtesy for readers. It is NOT privacy:
 * covered text is still in the page. Creator-only material is never published at all (see docs/PRIVACY_AND_SPOILERS.md).
 *
 * data-spoiler-ord = season*100000 + episode   (e.g. S3E17 → 300017);  -1 = spoiler-sensitive, no specific episode
 */
const KEY = 'reborn:progress';

interface Progress { mode: 'all' | 'filter'; season: number; episode: number }

function load(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* ignore */
  }
  return { mode: 'all', season: 0, episode: 0 };
}
function save(p: Progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* ignore */
  }
}

function apply(p: Progress) {
  const watched = p.season * 100000 + p.episode;
  document.querySelectorAll<HTMLElement>('[data-spoiler-ord]').forEach((el) => {
    const ord = Number(el.dataset.spoilerOrd);
    const covered = p.mode === 'filter' && !el.dataset.revealed && (ord < 0 || ord > watched);
    el.dataset.covered = String(covered);
    const cover = el.querySelector<HTMLElement>(':scope > .spoiler-gate__cover');
    if (cover) cover.setAttribute('aria-hidden', String(!covered));
  });
  const banner = document.querySelector<HTMLElement>('[data-spoiler-state]');
  if (banner) banner.textContent = p.mode === 'filter' ? `Spoilers hidden beyond S${p.season}E${p.episode}` : 'Showing everything';
}

export function initSpoilers() {
  const p = load();
  apply(p);

  document.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-spoiler-ord][data-covered="true"]');
    if (!el) return;
    el.dataset.revealed = 'true';
    el.dataset.covered = 'false';
  });

  const panel = document.querySelector<HTMLElement>('[data-spoiler-panel]');
  if (!panel) return;
  const modeAll = panel.querySelector<HTMLInputElement>('[data-sp-mode="all"]')!;
  const modeFilter = panel.querySelector<HTMLInputElement>('[data-sp-mode="filter"]')!;
  const season = panel.querySelector<HTMLInputElement>('[data-sp-season]')!;
  const episode = panel.querySelector<HTMLInputElement>('[data-sp-episode]')!;

  modeAll.checked = p.mode === 'all';
  modeFilter.checked = p.mode === 'filter';
  season.value = String(p.season);
  episode.value = String(p.episode);

  const update = () => {
    const next: Progress = {
      mode: modeFilter.checked ? 'filter' : 'all',
      season: Math.max(0, Number(season.value) || 0),
      episode: Math.max(0, Number(episode.value) || 0),
    };
    save(next);
    document.querySelectorAll<HTMLElement>('[data-revealed]').forEach((el) => delete el.dataset.revealed);
    apply(next);
  };
  [modeAll, modeFilter, season, episode].forEach((el) => el.addEventListener('input', update));
}
