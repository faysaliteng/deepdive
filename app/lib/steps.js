'use strict';
/** A step in words for a person: `click 120 300` on the control `button "Save"` is: Click “Save”. '' for what is shown in another way. */
const bare = (t) => String(t || '').replace(/^"([\s\S]*)"$/, '$1').replace(/\\"/g, '"').trim();
const named = (t) => `“${t.length > 48 ? `${t.slice(0, 47)}…` : t}”`;
const KEYS = { return: 'Return', enter: 'Enter', escape: 'Esc', esc: 'Esc', tab: 'Tab', space: 'Space', delete: 'Delete', backspace: 'Backspace', pagedown: 'Page Down', pageup: 'Page Up', up: 'Up', down: 'Down', left: 'Left', right: 'Right', home: 'Home', end: 'End', cmd: '⌘', command: '⌘', primary: '⌘', ctrl: 'Ctrl', control: 'Ctrl', shift: 'Shift', alt: 'Alt', option: 'Option', win: 'Win' };
const combo = (c, platform) => bare(c).split('+').map((k) => { const x = k.trim(); const l = x.toLowerCase(); return l === 'primary' && platform !== 'darwin' ? 'Ctrl' : KEYS[l] || (x.length === 1 ? x.toUpperCase() : x); }).join(' ').replace(/⌘ /g, '⌘');

function inWords(command, { under = '', target = '', platform = process.platform } = {}) {
  const [, whole, keys] = /^([\s\S]*?)(?: holding ([\w+]+))?$/.exec(String(command || '').trim()); const held = keys ? ` with ${combo(keys, platform)}` : '';
  const [, verb, more = ''] = /^(\S+)\s*([\s\S]*)$/.exec(whole) || ['', '', '']; const spot = /^-?\d+ -?\d+\b/.test(more);
  const what = bare((/^[^"]*("[\s\S]*")$/.exec(under) || [])[1] || '') || bare(target) || (spot ? '' : bare(more)); const on = what ? ` ${named(what)}` : '';
  switch (verb) {
    case 'open': return `Open ${bare(more) || 'an app'}`;
    case 'click': return `Click${on}${held}`;
    case 'double': return `Double-click${on}`;
    case 'right': return `Right-click${on}`;
    case 'drag': return `${/ through \d+ points/.test(more) ? 'Draw' : `Drag${on && !/^to\b/.test(what) ? on : ''}`}${held}`;
    case 'type': { const n = Number((/\d+/.exec(more) || [])[0]) || 0; return `Type ${n === 1 ? '1 character' : `${n} characters`}`; }
    case 'key': case 'press': return `Press ${combo(more, platform)}`;
    case 'scroll': { const n = more.split(' ').map(Number); const [dx, dy] = n.slice(-2); return `Scroll ${/up|down|left|right/.test(more) ? more : dy ? (dy > 0 ? 'down' : 'up') : dx < 0 ? 'left' : 'right'}`; }
    case 'wait': return 'Wait for the screen';
    case 'point': return `Point to ${named(bare(more.replace(/^to /, '')))}`;
    case 'look': case 'aim': return 'Look closer';
    case 'mark': { const m = /^(done|skipped|later) ("(?:[^"\\]|\\.)*")\s*([\s\S]*)$/.exec(more); if (!m) return ''; const name = named(bare(m[2])); return m[1] === 'done' ? `${name} is done` : m[1] === 'later' ? `${name}: later${m[3] ? `, ${m[3]}` : ''}` : `Skip ${name}${m[3] ? `: ${m[3]}` : ''}`; }
    default: return '';
  }
}

/**
 * Where a floating window goes so that none of `points` lies under it: where it is, or the first free one of `spots`
 * ([x, y] of its corner). null: nowhere, it has to go for a moment.
 */
function freeSpot({ box, points, spots, edge = 14 }) {
  const over = (x, y) => points.some((p) => p && p.x >= x - edge && p.x <= x + box.width + edge && p.y >= y - edge && p.y <= y + box.height + edge);
  if (!over(box.x, box.y)) return [box.x, box.y];
  return spots.find(([x, y]) => !over(x, y)) || null;
}
module.exports = { inWords, freeSpot };
