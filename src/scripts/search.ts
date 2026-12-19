/**
 * Search UI on top of Pagefind (static, no server). The index is created by `npm run build`
 * (pagefind --site dist). In `npm run dev` there is no index: build once and use `npm run preview`.
 */
const BASE = document.documentElement.dataset.base ?? '/';
const prefix = BASE.replace(/\/$/, '');

let pagefind: any;
async function loadPagefind() {
  if (pagefind) return pagefind;
  try {
    pagefind = await import(/* @vite-ignore */ `${prefix}/pagefind/pagefind.js`);
    await pagefind.init?.();
    return pagefind;
  } catch {
    return null;
  }
}

const FILTER_LABELS: [string, string][] = [
  ['type', 'Article type'],
  ['section', 'Section'],
  ['canon', 'Canon status'],
  ['generation', 'Generation'],
  ['role', 'Role'],
  ['era', 'Era'],
  ['academy', 'Academy'],
  ['department', 'Department'],
  ['class', 'Class'],
  ['affiliation', 'Affiliation'],
  ['quirk-class', 'Quirk classification'],
  ['arc', 'Story arc'],
  ['season', 'Season'],
  ['episode', 'Episode'],
  ['character', 'Character'],
  ['relationship-type', 'Relationship type'],
];

const NO_INDEX = 'Search index not found. It is created by <code>npm run build</code>; run <code>npm run build &amp;&amp; npm run preview</code> to try search locally.';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const href = (u: string) => (u.startsWith('/') ? prefix + u : u);

async function resolve(results: any[], limit: number) {
  return Promise.all(results.slice(0, limit).map((r) => r.data()));
}

/* ───── header dropdown ───── */
function initHeaderSearch() {
  const form = document.querySelector<HTMLFormElement>('.search-box');
  const input = form?.querySelector<HTMLInputElement>('input[name="q"]');
  const box = form?.querySelector<HTMLElement>('.search-box__results');
  if (!form || !input || !box) return;
  let active = -1;
  let seq = 0;

  const close = () => {
    box.hidden = true;
    active = -1;
  };
  const items = () => Array.from(box.querySelectorAll<HTMLAnchorElement>('.search-hit'));

  const run = async () => {
    const q = input.value.trim();
    if (q.length < 2) return close();
    const mine = ++seq;
    const pf = await loadPagefind();
    if (!pf) {
      box.innerHTML = `<div class="search-box__empty">${NO_INDEX}</div>`;
      box.hidden = false;
      return;
    }
    const res = await pf.debouncedSearch(q, {}, 140);
    if (!res || mine !== seq) return;
    const data = await resolve(res.results, 7);
    if (mine !== seq) return;
    box.innerHTML = data.length
      ? data
          .map(
            (d: any) =>
              `<a class="search-hit" href="${href(d.url)}"><span class="search-hit__title">${esc(d.meta?.title ?? d.url)}</span><span class="search-hit__type">${esc(d.meta?.type ?? '')}</span><span class="search-hit__excerpt">${d.excerpt}</span></a>`,
          )
          .join('') + `<a class="search-hit" href="${prefix}/search/?q=${encodeURIComponent(q)}"><span class="search-hit__title">See all results for “${esc(q)}”</span></a>`
      : `<div class="search-box__empty">No results for “${esc(q)}”.</div>`;
    box.hidden = false;
    active = -1;
  };

  input.addEventListener('input', run);
  input.addEventListener('focus', () => input.value.trim().length >= 2 && box.innerHTML && (box.hidden = false));
  input.addEventListener('keydown', (e) => {
    const list = items();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!list.length || box.hidden) return;
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length;
      list.forEach((el, i) => el.classList.toggle('is-active', i === active));
      list[active].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && active >= 0 && list[active]) {
      e.preventDefault();
      location.href = list[active].href;
    } else if (e.key === 'Escape') {
      close();
      input.blur();
    }
  });
  document.addEventListener('click', (e) => !form.contains(e.target as Node) && close());
}

/* ───── full search page ───── */
async function initSearchPage() {
  const root = document.querySelector<HTMLElement>('[data-search-page]');
  if (!root) return;
  const input = root.querySelector<HTMLInputElement>('input[name="q"]')!;
  const facets = root.querySelector<HTMLElement>('[data-facets]')!;
  const list = root.querySelector<HTMLElement>('[data-results]')!;
  const status = root.querySelector<HTMLElement>('[data-status]')!;
  const more = root.querySelector<HTMLButtonElement>('[data-more]')!;

  const params = new URL(location.href).searchParams;
  input.value = params.get('q') ?? '';
  const selected: Record<string, Set<string>> = {};
  for (const [name] of FILTER_LABELS) {
    const vals = params.getAll(name);
    if (vals.length) selected[name] = new Set(vals);
  }

  const pf = await loadPagefind();
  if (!pf) {
    status.innerHTML = NO_INDEX;
    return;
  }

  let shown = 20;
  let current: any[] = [];
  let allFilters: Record<string, Record<string, number>> | undefined;

  const syncUrl = () => {
    const u = new URL(location.href);
    u.search = '';
    if (input.value.trim()) u.searchParams.set('q', input.value.trim());
    for (const [k, set] of Object.entries(selected)) set.forEach((v) => u.searchParams.append(k, v));
    history.replaceState(null, '', u);
  };

  const render = async () => {
    const q = input.value.trim();
    const filters: Record<string, string[]> = {};
    for (const [k, set] of Object.entries(selected)) if (set.size) filters[k] = [...set];
    const res = await pf.debouncedSearch(q || null, { filters }, 120);
    if (!res) return;
    current = res.results;
    status.textContent = `${current.length} result${current.length === 1 ? '' : 's'}${q ? ` for “${q}”` : ''}`;

    // facets
    // Pagefind only reports per-search facet counts for some queries; fall back to the global filter list.
    if (!allFilters) allFilters = (await pf.filters()) ?? {};
    const totals = Object.keys(res.totalFilters ?? {}).length ? res.totalFilters : allFilters;
    const counts = Object.keys(res.filters ?? {}).length ? res.filters : allFilters;
    facets.innerHTML = '';
    for (const [name, label] of FILTER_LABELS) {
      const values = totals[name];
      if (!values || !Object.keys(values).length) continue;
      const det = document.createElement('details');
      det.open = !!selected[name]?.size || name === 'type';
      det.innerHTML = `<summary>${esc(label)}</summary><ul>${Object.keys(values)
        .sort()
        .map(
          (v) =>
            `<li><label><input type="checkbox" data-f="${esc(name)}" value="${esc(v)}" ${selected[name]?.has(v) ? 'checked' : ''}> ${esc(v)}<span class="n">${counts[name]?.[v] ?? 0}</span></label></li>`,
        )
        .join('')}</ul>`;
      facets.appendChild(det);
    }
    await paint();
    syncUrl();
  };

  const paint = async () => {
    const data = await resolve(current, shown);
    list.innerHTML = data
      .map(
        (d: any) =>
          `<li class="result"><div class="result__meta">${esc(d.meta?.type ?? '')}${d.meta?.section ? ' · ' + esc(d.meta.section) : ''}</div><h3><a href="${href(d.url)}">${esc(d.meta?.title ?? d.url)}</a></h3><p>${d.excerpt}</p></li>`,
      )
      .join('');
    more.hidden = current.length <= shown;
  };

  input.addEventListener('input', () => {
    shown = 20;
    render();
  });
  facets.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    if (!t.dataset.f) return;
    (selected[t.dataset.f] ??= new Set());
    t.checked ? selected[t.dataset.f].add(t.value) : selected[t.dataset.f].delete(t.value);
    shown = 20;
    render();
  });
  more.addEventListener('click', () => {
    shown += 20;
    paint();
  });
  root.querySelector('form')?.addEventListener('submit', (e) => e.preventDefault());
  render();
}

export function initSearch() {
  initHeaderSearch();
  initSearchPage();
}
