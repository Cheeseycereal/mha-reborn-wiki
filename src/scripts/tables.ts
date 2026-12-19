/**
 * Progressive enhancement for directories and rosters.
 * Markup (rendered on the server, so everything works without JS, just unfiltered):
 *   <div data-filter-table>
 *     <input data-filter-q> <select data-filter-key="generation">…</select> <span data-filter-count>
 *     <table> <th data-sort="name"> … <tr data-row data-q="haruki sobu" data-f-generation="reborn"> <td data-sort-value="…">
 */
export function initTables() {
  document.querySelectorAll<HTMLElement>('[data-filter-table]').forEach((root) => {
    const rows = Array.from(root.querySelectorAll<HTMLElement>('tbody tr[data-row]'));
    const q = root.querySelector<HTMLInputElement>('[data-filter-q]');
    const selects = Array.from(root.querySelectorAll<HTMLSelectElement>('select[data-filter-key]'));
    const count = root.querySelector<HTMLElement>('[data-filter-count]');
    const empty = root.querySelector<HTMLElement>('[data-filter-empty]');

    const apply = () => {
      const text = (q?.value ?? '').trim().toLowerCase();
      let shown = 0;
      for (const row of rows) {
        let ok = !text || (row.dataset.q ?? '').includes(text);
        if (ok) {
          for (const s of selects) {
            if (!s.value) continue;
            const have = (row.getAttribute(`data-f-${s.dataset.filterKey}`) ?? '').split(/\s+/);
            if (!have.includes(s.value)) {
              ok = false;
              break;
            }
          }
        }
        row.hidden = !ok;
        if (ok) shown++;
      }
      if (count) count.textContent = `${shown} of ${rows.length}`;
      if (empty) empty.hidden = shown > 0;
      const url = new URL(location.href);
      text ? url.searchParams.set('q', text) : url.searchParams.delete('q');
      for (const s of selects) s.value ? url.searchParams.set(s.dataset.filterKey!, s.value) : url.searchParams.delete(s.dataset.filterKey!);
      history.replaceState(null, '', url);
    };

    // restore filters from the URL so filtered views can be shared
    const params = new URL(location.href).searchParams;
    if (q && params.get('q')) q.value = params.get('q')!;
    for (const s of selects) {
      const v = params.get(s.dataset.filterKey!);
      if (v && Array.from(s.options).some((o) => o.value === v)) s.value = v;
    }

    q?.addEventListener('input', apply);
    selects.forEach((s) => s.addEventListener('change', apply));
    root.querySelector('[data-filter-reset]')?.addEventListener('click', () => {
      if (q) q.value = '';
      selects.forEach((s) => (s.value = ''));
      apply();
    });

    // sorting
    const tbody = root.querySelector('tbody');
    root.querySelectorAll<HTMLElement>('th[data-sort]').forEach((th, _i, all) => {
      const btn = th.querySelector('button');
      btn?.addEventListener('click', () => {
        const col = Array.from(th.parentElement!.children).indexOf(th);
        const dir = th.getAttribute('aria-sort') === 'ascending' ? -1 : 1;
        all.forEach((o) => o.removeAttribute('aria-sort'));
        th.setAttribute('aria-sort', dir === 1 ? 'ascending' : 'descending');
        const numeric = th.dataset.sortType === 'number';
        const val = (r: HTMLElement) => {
          const cell = r.children[col] as HTMLElement | undefined;
          return (cell?.dataset.sortValue ?? cell?.textContent ?? '').trim().toLowerCase();
        };
        rows
          .slice()
          .sort((a, b) => {
            const av = val(a);
            const bv = val(b);
            if (numeric) {
              const an = av === '' ? Infinity : Number(av);
              const bn = bv === '' ? Infinity : Number(bv);
              return (an - bn) * dir;
            }
            if (av === '' && bv !== '') return 1;
            if (bv === '' && av !== '') return -1;
            return av.localeCompare(bv, undefined, { numeric: true }) * dir;
          })
          .forEach((r) => tbody?.appendChild(r));
      });
    });

    apply();
  });
}
