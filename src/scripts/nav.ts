/** Mobile drawer, popover menus, table-of-contents highlighting, gallery lightbox, "/" to search. */
export function initNav() {
  const root = document.documentElement;
  const toggle = document.querySelector<HTMLButtonElement>('.nav-toggle');
  const scrim = document.querySelector<HTMLElement>('.scrim');

  const setOpen = (open: boolean) => {
    root.classList.toggle('nav-open', open);
    toggle?.setAttribute('aria-expanded', String(open));
  };
  toggle?.addEventListener('click', () => setOpen(!root.classList.contains('nav-open')));
  scrim?.addEventListener('click', () => setOpen(false));
  document.querySelectorAll('.sidebar a').forEach((a) => a.addEventListener('click', () => setOpen(false)));

  // popover menus (<details class="menu">): close on outside click or Escape
  const menus = Array.from(document.querySelectorAll<HTMLDetailsElement>('details.menu'));
  document.addEventListener('click', (e) => {
    for (const m of menus) if (m.open && !m.contains(e.target as Node)) m.open = false;
  });
  menus.forEach((m) => m.addEventListener('toggle', () => m.open && menus.forEach((o) => o !== m && (o.open = false))));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      setOpen(false);
      menus.forEach((m) => (m.open = false));
    }
    const target = e.target as HTMLElement;
    const typing = target && /^(input|textarea|select)$/i.test(target.tagName);
    if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      document.querySelector<HTMLInputElement>('.search-box input')?.focus();
    }
  });

  // Table of contents: highlight current section
  const tocLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('.toc a[href^="#"]'));
  if (tocLinks.length && 'IntersectionObserver' in window) {
    const map = new Map<string, HTMLAnchorElement>();
    tocLinks.forEach((a) => map.set(decodeURIComponent(a.hash.slice(1)), a));
    const heads = Array.from(map.keys()).map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          if (en.isIntersecting) {
            tocLinks.forEach((l) => l.classList.remove('is-current'));
            map.get(en.target.id)?.classList.add('is-current');
          }
        }
      },
      { rootMargin: '-80px 0px -70% 0px' },
    );
    heads.forEach((h) => io.observe(h));
  }

  // Gallery lightbox
  const links = document.querySelectorAll<HTMLAnchorElement>('[data-lightbox]');
  if (links.length) {
    const dlg = document.createElement('dialog');
    dlg.className = 'lightbox';
    dlg.innerHTML = '<form method="dialog"><button class="btn btn--ghost">Close</button></form><img alt=""><p class="muted"></p>';
    document.body.appendChild(dlg);
    links.forEach((a) =>
      a.addEventListener('click', (e) => {
        e.preventDefault();
        const img = dlg.querySelector('img')!;
        img.src = a.href;
        img.alt = a.dataset.alt ?? '';
        dlg.querySelector('p')!.textContent = a.dataset.caption ?? '';
        dlg.showModal();
      }),
    );
    dlg.addEventListener('click', (e) => e.target === dlg && dlg.close());
  }
}
