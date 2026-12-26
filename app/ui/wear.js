'use strict';
/** Puts the chosen look on this page: the theme and the design for its colours (style.css), the size and the opacity for the bar. The window and the floating bar both load it first, so nothing is seen in the wrong colours. */
function wear(s) {
  const h = document.documentElement; const part = (v) => (Number(v) > 0 ? Number(v) / 100 : 1);
  h.dataset.theme = s.theme || 'ocean'; h.dataset.design = s.design || 'glass'; h.dataset.shows = s.boxShows || 'all'; h.dataset.wide = s.boxWide || 'normal'; h.dataset.floats = s.floats || 'bar'; h.dataset.beside = s.beside || 'box'; h.dataset.side = s.boxSide || 'right';
  h.style.setProperty('--size', part(s.barSize)); h.style.setProperty('--own', part(s.barSeen));
}
wear(Object.fromEntries(new URLSearchParams(location.search)));
