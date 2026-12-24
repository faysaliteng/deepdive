'use strict';
/**
 * How each tool is asked to do each task. The script plays the model: it knows the task and reads the tool's own answers
 * (control lists, ids, picture sizes), nothing else, and it never retries. Each tool is used the way its own
 * documentation calls fast; the comments name the place.
 */
const path = require('path'); const { connect } = require('./mcp');
const json = (r) => { try { return JSON.parse(r.text); } catch (_) { return {}; } };
const WIN = { calc: 'Calculator', note: 'Notepad', form: 'Bench form' };
const KEYS = { C: 'Clear' }; const keyName = (k) => KEYS[k] || k;

/** Deepdive: whole-screen picture after every step; keyboard first, several steps in one call (its MCP instructions). */
const deepdive = {
  connect: (log) => connect({ command: process.execPath, args: ['bin/deepdive.js', 'mcp'], cwd: path.resolve('deepdive'), log }),
  async warm(m) { await m.call('deepdive_start', { task: 'Look at Calculator', app: 'Calculator' }); await m.call('deepdive_stop'); },
  modes: {
    /** Clicks at points of the newest picture, as a model that looks at it would. `at` gives the key's middle as a share of the screen. */
    async point(m, at) { const r = await m.call('deepdive_start', { task: 'Press keys in Calculator', app: 'Calculator' }); const [w, h] = /(\d+)×(\d+) pixels/.exec(r.text).slice(1).map(Number); return { key: async (k) => { const p = await at(k); return [await m.call('deepdive_step', { action: 'click', x: Math.round(p.x * w), y: Math.round(p.y * h) })]; }, end: () => m.call('deepdive_stop') }; },
    /** Clicks by the name written on the control. */
    async name(m) { await m.call('deepdive_start', { task: 'Press keys in Calculator', app: 'Calculator' }); return { key: async (k) => [await m.call('deepdive_step', { action: 'click', name: keyName(k) })], end: () => m.call('deepdive_stop') }; },
  },
  async sum(m) { return [await m.call('deepdive_start', { task: 'Work out 125 times 8 in Calculator', app: 'Calculator', steps: [{ action: 'type', text: '125*8' }, { action: 'key', combo: 'return' }], expect: '1000' })]; },
  async text(m, text) { const a = await m.call('deepdive_start', { task: 'Type a text into Notepad', app: 'Notepad' }); const b = await m.call('deepdive_step', { action: 'type', text }); return [a, b]; },
  /** "In a form: click the first field and fill the rest with the keyboard". `names`: the field and the button by the words on them; `points`: by their place in the picture. */
  async form(m, f, how, spots) {
    const a = await m.call('deepdive_start', { task: 'Fill in the form in Microsoft Edge and submit it', app: 'Microsoft Edge' }); const key = (combo) => ({ action: 'key', combo });
    const [w, h] = /(\d+)×(\d+) pixels/.exec(a.text).slice(1).map(Number); const click = (name, p) => ({ action: 'click', ...(how === 'names' ? { name } : { x: Math.round(p.x * w), y: Math.round(p.y * h) }) });
    return [a, await m.call('deepdive_steps', { steps: [click('Name', spots.name), { action: 'type', text: f.name }, key('tab'), { action: 'type', text: f.colour }, key('tab'), key('space'), key('tab'), key('right'), click(f.button, spots.go)], expect: f.result })];
  },
  after: (m) => m.call('deepdive_stop'),
  plan: { clicks: ['point', 'name'], sum: ['closed', 'open'], text: ['keyboard'], form: ['Submit names', 'Ready names', 'Submit points', 'Ready points'] },
};

/** Cua Driver: its default MCP tools `apps` and `computer`; input goes to the window in the background, by control name or row, batched (SKILL.md, "Packed MCP tools"). */
const viewOf = (r) => Number((/Current view (\d+)/.exec(r.text) || [])[1]);
const rowOf = (r, role, name) => { const x = new RegExp(`\\[(\\d+)\\] ${role} "${name}"`).exec(r.text); return x ? Number(x[1]) : null; };
/** An app that is open already is chosen from the list; `launch` would open a second one. */
const pick = async (m, exe) => { const list = await m.call('apps', {}); const a = JSON.parse((/\[\{.*\}\]/.exec(list.text) || ['[]'])[0]).find((x) => x.app.toLowerCase() === exe); return a ? [list, await m.call('apps', { select: a.pid })] : [list]; };
const cuaKeys = (extra) => async (m) => { await pick(m, 'win32calc.exe'); let v = viewOf(await m.call('computer', {})); return { key: async (k) => { const r = await m.call('computer', { view: v, actions: [{ click: { name: keyName(k) } }], ...extra }); v = viewOf(r); return [r]; }, end: async () => {} }; };
const cua = {
  connect: (log) => connect({ command: path.join(process.env.LOCALAPPDATA, 'Programs/Cua/cua-driver/bin/cua-driver.exe'), args: ['mcp'], log }),
  async warm(m) { await pick(m, 'win32calc.exe'); await m.call('computer', {}); },
  modes: { list: cuaKeys({}), image: cuaKeys({ image_only: true }) },
  async sum(m, open) { const a = open ? await pick(m, 'win32calc.exe') : [await m.call('apps', { launch: 'Calculator' })]; const b = await m.call('computer', {}); return [...a, b, await m.call('computer', { view: viewOf(b), actions: [{ insert: '125*8=' }, { expect: '1000' }] })]; },
  async text(m, text, how = 'set') { const a = await pick(m, 'notepad.exe'); const b = await m.call('computer', {}); return [...a, b, await m.call('computer', { view: viewOf(b), actions: [how === 'set' ? { set: { row: rowOf(b, 'Edit', 'Text Editor'), value: text } } : { insert: text }] })]; },
  /** `browser`: Cua's own page tool. By default it does not attach to an Edge that is running, only to one it starts itself; that one is opened on the page before the clock starts. */
  async beforeForm(m, how, url) {
    if (how !== 'browser') return false; const session = `form-${Date.now()}`; const b = (action, args) => m.call('browser', { action, arguments: { session, ...args } });
    const list = await m.call('apps', {}); const pid = JSON.parse((/\[\{.*\}\]/.exec(list.text) || ['[]'])[0]).find((x) => x.app === 'msedge.exe').pid; const own = (await b('browser_prepare', { pid, allow_launch: true, profile: { mode: 'isolated_new' } })).structured.prepared_pid;
    await m.call('apps', { select: own }); const window_id = Number(/window (\d+)/.exec((await m.call('computer', {})).text)[1]); const s = (await b('get_browser_state', { pid: own, window_id })).structured;
    this.page = { b, at: { target_id: s.target_id, tab_id: s.tabs[0].tab_id } }; await b('browser_navigate', { ...this.page.at, url }); return true;
  },
  async form(m, f, how = 'set') {
    if (how === 'browser') {
      const { b, at } = this.page; const look = await b('get_browser_state', at); const ref = (x) => ((look.structured.refs || []).find((r) => String(r.label).includes(x)) || {}).ref;
      return [look, await b('browser_type', { ...at, ref: ref('id=name'), text: f.name }), await b('browser_select', { ...at, ref: ref('id=colour'), label: f.colour }), await b('browser_click', { ...at, ref: ref('type=checkbox') }), await b('browser_click', { ...at, ref: ref(`value=${f.size}`) }), await b('browser_click', { ...at, ref: ref('id=go') })];
    }
    // an Edge that nobody has read yet shows only its frame the first time: "read again" (SKILL.md)
    const calls = await pick(m, 'msedge.exe');
    let v; for (let i = 0; i < 4; i++) { v = await m.call('computer', {}); calls.push(v); if (rowOf(v, 'Button', f.button) !== null) break; }
    const rows = [{ click: { row: rowOf(v, 'CheckBox', 'Newsletter') } }, { click: { row: rowOf(v, 'RadioButton', f.size) } }, { click: { row: rowOf(v, 'Button', f.button) } }, { expect: f.result }];
    const names = [{ click: { name: 'Newsletter' } }, { click: { name: f.size } }, { click: { name: f.button } }, { expect: f.result }]; const name = { set: { row: rowOf(v, 'Edit', 'Name'), value: f.name } }; const list = rowOf(v, 'ComboBox', 'Colour');
    if (how === 'set') calls.push(await m.call('computer', { view: viewOf(v), actions: [name, { set: { row: list, value: f.colour } }, ...rows] })); // its tool text: "Replace a field or choose an exact closed dropdown option"
    else { const x = await m.call('computer', { view: viewOf(v), actions: [name, { click: { row: list } }] }); calls.push(x); calls.push(await m.call('computer', { view: viewOf(x), actions: [{ click: { row: rowOf(x, 'ListItem', f.colour) } }, ...names] })); } // its set_value help: "click the combo box and then the option"; the rows move when the list closes, so the rest goes by name
    return calls;
  },
  after: async () => {},
  plan: { clicks: ['list', 'image'], sum: ['closed', 'open'], text: ['set', 'insert'], form: ['Submit set', 'Ready set', 'Ready open', 'Submit browser', 'Ready browser'] },
};

/** Stormrider: ids from its UI tree, UI Automation without the mouse where it can, known steps as one plan (its MCP instructions). It answers in text; the picture is a call of its own. */
const idOf = (t, role, name) => ((json(t).nodes || []).find((n) => n.role === role && n.name === name) || {}).id;
const stormrider = {
  connect: (log) => connect({ command: 'C:\\stormrider\\Scripts\\stormrider-mcp.exe', env: { REFLEX_OLLAMA_AUTOSTART: '0' }, log }),
  async warm(m) { await m.call('reflex_state'); await m.call('reflex_tree', { window: WIN.calc }); },
  modes: { async id(m) { const t = await m.call('reflex_tree', { window: WIN.calc }); return { key: async (k) => [await m.call('reflex_act', { action: 'click', id: idOf(t, 'Button', keyName(k)) }), await m.call('reflex_look')], end: async () => {} }; } },
  async sum(m, open) { return [await m.call('reflex_do', { window: WIN.calc, steps: [...(open ? [] : [{ action: 'launch', app: 'Calculator' }]), { type: '125*8' }, { hotkey: 'enter' }, { read: true }] })]; },
  async text(m, text, how = 'id') { const t = await m.call('reflex_tree', { window: WIN.note }); return [t, await m.call('reflex_act', { action: 'type', text, window: WIN.note, ...(how === 'id' ? { id: idOf(t, 'Edit', 'Text Editor') } : {}) })]; },
  async form(m, f, how = 'labels') {
    const calls = []; let t; for (let i = 0; i < (how === 'ids' ? 4 : 1); i++) { t = await m.call('reflex_tree', { window: WIN.form, max_depth: 20 }); calls.push(t); if (idOf(t, 'Button', f.button)) break; } const id = (role, name) => idOf(t, role, name);
    const steps = how === 'ids' ? [{ action: 'type', id: id('Edit', 'Name'), text: f.name }, { click: id('ComboBox', 'Colour') }, { type: f.colour }, { hotkey: 'enter' }, { click: id('CheckBox', 'Newsletter') }, { click: id('RadioButton', f.size) }, { click: id('Button', f.button) }]
      : [{ click: 'Name' }, { type: f.name }, { hotkey: 'tab' }, { type: f.colour }, { click: 'Newsletter' }, { click: f.size }, { click: f.button }];
    return [...calls, await m.call('reflex_do', { window: WIN.form, steps: [...steps, { read: true }] })];
  },
  after: async () => {},
  plan: { clicks: ['id'], sum: ['closed', 'open'], text: ['id', 'keyboard'], form: ['Submit labels', 'Ready labels', 'Submit ids', 'Ready ids'] },
  leftovers: ['pythonw'], // its hub stays in the background after the MCP server has ended
};
module.exports = { deepdive, cua, stormrider };
