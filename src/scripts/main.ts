import { initNav } from './nav';
import { initThemeControls } from './theme-controls';
import { initSpoilers } from './spoilers';
import { initTables } from './tables';
import { initTabs } from './tabs';
import { initSearch } from './search';

function boot() {
  initNav();
  initThemeControls();
  initSpoilers();
  initTables();
  initTabs();
  initSearch();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
