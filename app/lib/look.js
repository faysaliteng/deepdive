'use strict';
/**
 * How the window and the floating bar look: what can be chosen, what it is at first, and how wide the bar and the box become by it. The colours stand in ui/style.css, under
 * the names of the themes; the pages put them on with ui/wear.js.
 */
const LOOK = { barSize: 100, barSeen: 100, boxWide: 'normal', boxShows: 'all', theme: 'ocean', design: 'glass' }; const KEYS = Object.keys(LOOK);
const CHOICES = { boxWide: ['narrow', 'normal', 'wide'], boxShows: ['all', 'step'], theme: ['ocean', 'night', 'light', 'forest', 'sunset', 'contrast'], design: ['glass', 'solid', 'minimal'] };
const RANGE = { barSize: [60, 140], barSeen: [30, 100] }; // in percent
/** The ground of the window before its page is there, where the system does not blur what lies behind; the same as --ground in style.css. */
const GROUND = { ocean: '#061a3a', night: '#131417', light: '#e8eff6', forest: '#062419', sunset: '#2a0f14', contrast: '#000000' };
/** At 100 %, the 10 around it for the shadow included. "Are you OK?" is as wide as it is, whatever was chosen: it has to be read from across the room. */
const BAR = 440; const BOX = { narrow: 256, normal: 312, wide: 400 }; const ASK = 860;

const lookOf = (s) => Object.fromEntries(KEYS.map((k) => [k, s && s[k] !== undefined ? s[k] : LOOK[k]]));
/** How large the page of that shape is drawn. */
const scale = (shape, s) => (shape === 'ask' ? 1 : lookOf(s).barSize / 100);
const width = (shape, s) => (shape === 'ask' ? ASK : Math.round((shape === 'box' ? BOX[lookOf(s).boxWide] : BAR) * scale(shape, s)));
/** The tallest it may become; the screen counts besides. */
const most = (shape, s) => (shape === 'ask' ? 4000 : Math.round((shape === 'box' ? 770 : 680) * scale(shape, s)));
/** The height by which the box stands in the middle: that of a full list, or of the small box with one step. So its top stays where it is while it grows. */
const middle = (s) => Math.round((lookOf(s).boxShows === 'step' ? 150 : 560) * scale('box', s));
module.exports = { LOOK, KEYS, CHOICES, RANGE, GROUND, lookOf, scale, width, most, middle };
