'use strict';
require('./helpers/seal');
const test = require('node:test'); const assert = require('node:assert');
const { parse, heard, isAgain } = require('../app/lib/quick');

const key = (combo, more) => [{ action: 'key', combo, ...more }];
const type = (text) => ({ action: 'type', text });
const click = (name) => [{ action: 'click', name }];
const web = (text, l = 'cmd+l') => [{ action: 'key', combo: l, web: true }, type(text), { action: 'key', combo: 'return' }];

test('quick: one shortcut a command, the right one on each system', () => {
  for (const [line, mac, win] of [
    ['new tab', 'cmd+t', 'ctrl+t'], ['Open a new tab.', 'cmd+t', 'ctrl+t'], ['close tab', 'cmd+w', 'ctrl+w'], ['next tab', 'ctrl+tab', 'ctrl+tab'], ['previous tab', 'ctrl+shift+tab', 'ctrl+shift+tab'], ['reopen the last tab', 'cmd+shift+t', 'ctrl+shift+t'],
    ['go back', 'cmd+[', 'alt+left'], ['go forward', 'cmd+]', 'alt+right'], ['reload', 'cmd+r', 'f5'], ['refresh the page', 'cmd+r', 'f5'], ['zoom in', 'cmd+=', 'ctrl+plus'], ['zoom out', 'cmd+-', 'ctrl+minus'], ['reset zoom', 'cmd+0', 'ctrl+0'],
    ['page up', 'pageup', 'pageup'], ['page down', 'pagedown', 'pagedown'], ['scroll to the top', 'cmd+up', 'ctrl+home'], ['go to the bottom of the page', 'cmd+down', 'ctrl+end'], ['select all', 'cmd+a', 'ctrl+a'], ['copy that', 'cmd+c', 'ctrl+c'], ['paste', 'cmd+v', 'ctrl+v'], ['cut', 'cmd+x', 'ctrl+x'],
    ['undo', 'cmd+z', 'ctrl+z'], ['redo', 'cmd+shift+z', 'ctrl+y'], ['save', 'cmd+s', 'ctrl+s'], ['new window', 'cmd+n', 'ctrl+n'], ['minimise', 'cmd+m', 'win+down'], ['minimize the window', 'cmd+m', 'win+down'], ['full screen', 'ctrl+cmd+f', 'f11'], ['exit fullscreen', 'ctrl+cmd+f', 'f11'],
  ]) { assert.deepStrictEqual(parse(line, 'darwin'), key(mac), line); assert.deepStrictEqual(parse(line, 'win32'), key(win), line); }
  assert.deepStrictEqual(parse('close window', 'darwin'), key('cmd+shift+w', { elsewhere: 'cmd+w' })); assert.deepStrictEqual(parse('close the window', 'win32'), key('ctrl+shift+w', { elsewhere: 'alt+f4' }));
});

test('quick: the way people say it, and the marks speech recognition adds', () => {
  const same = (a, b) => assert.deepStrictEqual(parse(a, 'darwin'), b, a);
  same('Press enter.', key('return')); same('press the enter key', key('return')); same('Press Ctrl+Shift+T.', key('ctrl+shift+t')); same('press control shift t', key('ctrl+shift+t')); same('hit command plus c', key('cmd+c')); same('press ctrl-c', key('ctrl+c')); same('press command shift page down', key('cmd+shift+pagedown')); same('press down arrow', key('down')); same('press f five', key('f5'));
  same('Scroll down, please.', [{ action: 'scroll', dy: 15 }]); same('please scroll down a lot', [{ action: 'scroll', dy: 60 }]); same('scroll up a little bit', [{ action: 'scroll', dy: -5 }]); same('Could you scroll down', [{ action: 'scroll', dy: 15 }]);
  same('open up Safari', [{ action: 'open', app: 'Safari' }]); same('Open the calculator.', [{ action: 'open', app: 'Calculator' }]); same('open Visual Studio Code', [{ action: 'open', app: 'Visual Studio Code' }]); same('open the Slack app', [{ action: 'open', app: 'Slack' }]);
  same('press tab three times', [...key('tab'), ...key('tab'), ...key('tab')]); same('go back twice', [...key('cmd+['), ...key('cmd+[')]); assert.strictEqual(parse('scroll down 4 times').length, 4);
  same('Open Safari. New tab.', [{ action: 'open', app: 'Safari' }, ...key('cmd+t')]); same('open Safari and then open a new tab', [{ action: 'open', app: 'Safari' }, ...key('cmd+t')]); same('select all and copy', [...key('cmd+a'), ...key('cmd+c')]);
  same('type hello and press enter', [type('hello'), ...key('return')]); same('type rock and roll', [type('rock and roll')]); same('type "copy and paste"', [type('copy and paste')]); same('type how are you?', [type('how are you?')]);
  assert.strictEqual(parse('press the windows key', 'win32')[0].combo, 'win'); assert.strictEqual(parse('press the windows key', 'darwin'), null);
});

test('quick: addresses, searches, words on the page and controls by name', () => {
  for (const t of ['go to example.com', 'Go to example dot com.', 'open example.com', 'visit example.com', 'gehe zu example.com', 'va sur example point com', 've a example punto com', 'vai para example ponto com', 'vai su example.com']) assert.deepStrictEqual(parse(t, 'darwin'), web('example.com'), t);
  assert.deepStrictEqual(parse('go to https://example.org/a?b=1', 'win32'), web('https://example.org/a?b=1', 'ctrl+l')); assert.deepStrictEqual(parse('go to example dot com slash news'), parse('go to example.com/news'));
  assert.deepStrictEqual(parse('Search for cheap flights to Lisbon.', 'darwin'), web('cheap flights to Lisbon')); assert.deepStrictEqual(parse('search for "salt and pepper"', 'darwin'), web('salt and pepper')); assert.deepStrictEqual(parse('suche nach wetter berlin', 'darwin'), web('wetter berlin')); assert.deepStrictEqual(parse('cherche un restaurant italien', 'darwin'), web('un restaurant italien'));
  assert.deepStrictEqual(parse('find invoice', 'win32'), [...key('ctrl+f'), type('invoice')]); assert.deepStrictEqual(parse('find the word total', 'darwin'), [...key('cmd+f'), type('total')]); assert.deepStrictEqual(parse('find the best price on this page', 'darwin'), [...key('cmd+f'), type('the best price')]);
  for (const [t, n] of [['click Send', 'Send'], ['click on the Save button', 'Save'], ['Press the Send button.', 'Send'], ['click "Add to cart"', 'Add to cart'], ['click Sign in', 'Sign in'], ['klicke auf Senden', 'Senden'], ['clique sur Envoyer', 'Envoyer'], ['haz clic en Enviar', 'Enviar'], ['clique em Enviar', 'Enviar'], ['clicca su Invia', 'Invia']]) assert.deepStrictEqual(parse(t), click(n), t);
});

test('quick: the most common commands in five more languages', () => {
  const T = {
    'cmd+t': ['neuer Tab', 'Öffne einen neuen Tab.', 'ouvre un nouvel onglet', 'Abre una pestaña nueva.', 'nueva pestaña', 'abrir nova aba', 'Aprì una nuova scheda.', 'nuova scheda'], 'cmd+w': ['Tab schließen', 'schließe den Tab', "ferme l'onglet", 'cierra la pestaña', 'fechar a aba', 'chiudi la scheda'],
    'cmd+[': ['zurück', 'geh zurück', 'retour', 'atrás', 'voltar', 'indietro'], 'cmd+r': ['Seite neu laden', 'actualise la page', 'recarga la página', 'recarregar a página', 'ricarica la pagina'], 'cmd+c': ['kopieren', 'copier', 'copiar', 'copia'], 'cmd+v': ['einfügen', 'coller', 'pegar', 'colar', 'incolla'], 'cmd+z': ['rückgängig', 'annule ça', 'deshacer', 'desfazer', 'annulla'],
    'cmd+a': ['alles auswählen', 'tout sélectionner', 'seleccionar todo', 'selecionar tudo', 'seleziona tutto'], 'cmd+s': ['speichern', 'enregistrer', 'guardar', 'salvar', 'salva'], 'cmd+n': ['neues Fenster', 'nouvelle fenêtre', 'nueva ventana', 'nova janela', 'nuova finestra'], return: ['drücke Enter', 'Drücke die Eingabetaste', 'appuie sur Entrée', 'pulsa Intro', 'pressione Enter', 'premi Invio'],
  };
  for (const [k, l] of Object.entries(T)) for (const t of l) assert.deepStrictEqual(parse(t, 'darwin'), key(k), t);
  for (const t of ['scrolle nach unten', 'nach unten scrollen', 'défile vers le bas', 'desplázate hacia abajo', 'role para baixo', 'scorri verso il basso', 'scorri in giù, per favore']) assert.deepStrictEqual(parse(t), [{ action: 'scroll', dy: 15 }], t);
  assert.strictEqual(parse('scrolle ein bisschen nach oben')[0].dy, -5); assert.strictEqual(parse('drücke dreimal Tab'), null); assert.strictEqual(parse('drücke Tab dreimal').length, 3); assert.strictEqual(parse('pulsa tab dos veces').length, 2);
  for (const t of ['öffne den Rechner', 'ouvre la calculatrice', 'abre la calculadora', 'abra a calculadora', 'apri la calcolatrice']) assert.deepStrictEqual(parse(t), [{ action: 'open', app: 'Calculator' }], t);
  assert.deepStrictEqual(parse('öffne Safari und dann neuer Tab', 'darwin'), [{ action: 'open', app: 'Safari' }, ...key('cmd+t')]);
});

test('quick: the browser, apps and web sites, the way people ask for them in every language of the models', () => {
  const open = (app, more) => [{ action: 'open', app, ...more }];
  for (const t of [
    'open browser', 'open the browser', 'open a browser', 'open my browser', 'please open the web browser', 'can you open the browser', 'Hey SwoopDive, open browser', 'Hey SwoopDive, could you please open the browser for me?', 'I want you to open the browser', "I'd like you to open the browser now", 'start the browser', 'launch my web browser', 'bring up the browser', 'show me the browser', 'go to the browser', 'open the internet', 'Okay, open up the browser, please.',
    'öffne den Browser', 'Kannst du bitte den Browser öffnen?', 'mach mal den Browser auf', 'ouvre le navigateur', "Peux-tu ouvrir le navigateur, s'il te plaît ?", 'ouvre-moi le navigateur', 'abre el navegador', '¿Puedes abrir el navegador?', 'abra o navegador', 'você pode abrir o navegador para mim', 'apri il browser', 'Puoi aprire il browser, per favore?', 'open de browser', 'kun je de browser openen', 'otwórz przeglądarkę', 'Czy możesz otworzyć przeglądarkę?', 'открой браузер', 'Можешь открыть браузер, пожалуйста?', 'відкрий браузер', 'tarayıcıyı aç', 'Tarayıcıyı açar mısın?',
    'افتح المتصفح', 'من فضلك افتح المتصفح', 'ब्राउज़र खोलो', 'कृपया ब्राउज़र खोल दीजिए।', 'ব্রাউজার খোলো', 'ব্রাউজার খুলুন।', 'আমার ব্রাউজার খোলো', 'দয়া করে ব্রাউজারটা খুলে দিন', '打开浏览器', '请帮我打开浏览器。', 'ブラウザを開いて', 'ブラウザを開いてください。', '브라우저 열어줘', '브라우저를 열어 주세요.',
  ]) for (const p of ['darwin', 'win32']) assert.deepStrictEqual(parse(t, p), open('browser'), t);
  for (const t of ['open the calculator', 'Could you launch the calculator app for me?', 'I want to open the calculator', 'ক্যালকুলেটর খোলো', 'कैलकुलेटर खोलो', '打开计算器', '電卓を開いて']) assert.deepStrictEqual(parse(t, 'darwin'), open('Calculator'), t);
  for (const [t, app, site] of [['open youtube', 'YouTube', 'youtube.com'], ['Open YouTube, please.', 'YouTube', 'youtube.com'], ['go to YouTube', 'YouTube', 'youtube.com'], ['open gmail', 'Gmail', 'mail.google.com'], ['open Google', 'Google', 'google.com'], ['öffne YouTube', 'YouTube', 'youtube.com'], ['ইউটিউব খোলো', 'YouTube', 'youtube.com'], ['유튜브 열어 줘', 'YouTube', 'youtube.com']]) assert.deepStrictEqual(parse(t, 'darwin'), open(app, { site }), t);
  const tab = (at, l = 'cmd+t') => [{ action: 'key', combo: l, web: true }, type(at), { action: 'key', combo: 'return' }];
  assert.deepStrictEqual(parse('open YouTube in Chrome', 'win32'), [...open('Chrome'), ...tab('youtube.com', 'ctrl+t')]); assert.deepStrictEqual(parse('open youtube in the browser', 'darwin'), [...open('browser'), ...tab('youtube.com')]);
  assert.deepStrictEqual(parse('open the browser and go to YouTube', 'darwin'), [...open('browser'), ...tab('youtube.com')]); assert.deepStrictEqual(parse('open the browser and go to example.com', 'darwin'), [...open('browser'), ...tab('example.com')]);
  assert.deepStrictEqual(parse('switch to Slack', 'darwin'), open('Slack')); assert.deepStrictEqual(parse('Can you scroll down for me?', 'darwin'), [{ action: 'scroll', dy: 15 }]); assert.deepStrictEqual(parse('I want to go back', 'darwin'), key('cmd+['));
  assert.deepStrictEqual(parse('please type hello please', 'darwin'), [type('hello please')], 'the end of a text belongs to it'); assert.deepStrictEqual(parse('click Buy now', 'darwin'), click('Buy now'));
  for (const t of ['open the browser if it rains', "why can't you open the browser", 'do not open the browser', 'how do I open the browser', 'open browser settings', 'open the door', 'start the music', 'show me the weather', 'switch to dark mode', 'open a note', 'open youtube and search for cats', 'go to example.com and search for cats', 'otwórz dokument', 'den Bericht öffnen', 'открой письмо от Анны', 'আমার ফাইল খোলো', 'फ़ाइल खोलो', '打开文件', 'ファイルを開いて', 'show me how to open the browser']) assert.strictEqual(parse(t, 'darwin'), null, t);
});

test('quick: anything not understood whole is a job for the AI', () => {
  for (const t of [
    'do not scroll down', "don't close the tab", 'close all tabs', 'close every tab but this one', 'open the new tab page in Safari and book a table', 'copy the third row', 'paste it into Notes', 'save it as report.pdf', 'undo my last three emails', 'go back to the article about whales', 'stop the music', 'scroll down until you see the price', 'zoom in on the map of Paris',
    'open my report', 'open the report', 'open report.pdf', 'open the last email', 'open a document', 'open it', 'open a file', 'start over', 'open settings and turn on dark mode', 'open Notes and write a note titled Groceries',
    'search for flights to Lisbon and book the cheapest', 'search my email for invoices', 'search for the invoice in my inbox', 'search for headphones on amazon.com', 'find a cheap flight to Lisbon', 'find my keys', 'find the invoice from May and send it to Anna', 'find out why', 'suche nach dem günstigsten Flug nach Lissabon und schicke mir den Link', 'cherche un restaurant italien et ouvre le premier résultat', 'busca mis archivos',
    'click the first result', 'click the blue button', 'press the blue button', 'click here', 'click the link that says more', 'click the button next to the price', 'click Send and then tell me what happened', 'klicke auf den ersten Link', 'click it',
    'press send', 'press shift', 'press control banana', 'press tab zero times', 'press tab 50 times', 'press a b', 'type', 'type hello and send it to Anna', 'type hello and press the blue button', 'send', 'delete everything', 'full', 'zoom', 'tab', 'take a screenshot', 'screenshot', 'go to settings', 'go to the shop', 'go to report.pdf', 'write an email to Anna', 'schreibe eine Mail an Anna', 'wait for the download', 'please', 'again and again',
  ]) assert.strictEqual(parse(t, 'darwin'), null, t);
  assert.strictEqual(parse(Array(13).fill('copy').join(', ')), null); assert.strictEqual(parse('press tab 9 times, press tab 9 times, press tab 9 times'), null);
});

test('quick: a spoken line is whole, open to more words, or not a command; "again" is the last one once more', () => {
  for (const t of ['new tab', 'press enter', 'scroll down a lot', 'go to example.com', 'again', 'select all and copy', 'click "Send"']) assert.strictEqual(heard(t), 'whole', t);
  for (const t of ['open Visual', 'type hello', 'search for flights', 'click Sign', 'find total']) assert.strictEqual(heard(t), 'open', t);
  for (const t of ['write an email', 'open the', '']) assert.strictEqual(heard(t), '', t);
  for (const t of ['again', 'Again, please.', 'do that again', 'repeat', 'repeat that', 'noch einmal', 'encore une fois', 'otra vez', 'de novo', 'di nuovo']) assert.ok(isAgain(t), t);
  for (const t of ['against', 'repeat after me', 'again and again', 'try to log in again']) assert.ok(!isAgain(t), t);
  assert.ok((() => { const t0 = Date.now(); for (let i = 0; i < 200; i++) parse(`search for ${'and then '.repeat(60)}x`); return Date.now() - t0 < 4000; })(), 'long lines stay cheap');
});

test('quick: an address of this computer or of one in the house is an address, not the name of an app', () => {
  const at = (t) => (parse(t, 'win32') || []).map((s) => s.action === 'type' ? s.text : s.action === 'key' ? s.combo : s.action === 'open' ? `app ${s.app}` : s.action);
  for (const [t, a] of [['open 127.0.0.1:54261', '127.0.0.1:54261'], ['go to localhost:3000/shop', 'localhost:3000/shop'], ['open 192.168.1.1.', '192.168.1.1']]) assert.deepStrictEqual(at(t), ['ctrl+l', a, 'return'], t);
  assert.notDeepStrictEqual(at('open 1.2.3'), ['ctrl+l', '1.2.3', 'return']); assert.notDeepStrictEqual(at('open 300.1.1.1'), ['ctrl+l', '300.1.1.1', 'return']);
});

test('quick: an order for later is a plan, not an app of that name; a word said twice counts once', () => {
  for (const line of ['open Spotify at six', 'Open Spotify at 6:30 pm.', 'open Spotify tomorrow', 'open Notes tomorrow', 'open Notes in ten minutes', 'open Safari every morning', 'open Safari on Monday', 'open Calendar when I come home', 'öffne Spotify um 18 Uhr', 'öffne Spotify morgen', 'ouvre Spotify demain', 'abre Spotify a las 6', 'apri Spotify domani']) for (const os of ['darwin', 'win32']) assert.strictEqual(parse(line, os), null, line);
  const app = (line) => parse(line, 'darwin')[0].app;
  for (const [line, name] of [['open open Safari', 'Safari'], ['open Spotify now', 'Spotify'], ['open Day One', 'Day One'], ['open Two Dots', 'Two Dots'], ['open Monday', 'Monday'], ['open Studio 5000', 'Studio 5000'], ['öffne öffne Spotify', 'Spotify']]) assert.strictEqual(app(line), name, line);
});

test('quick: sound and music go by the keys of the keyboard, without an AI', () => {
  const keys = (line, os = 'darwin') => { const p = parse(line, os); return p && p.map((s) => s.combo); };
  for (const [key, mac, win, lines] of [['volumeup', 2, 5, ['Louder.', 'turn it up please', 'volume up', 'make it louder', 'lauter', 'plus fort', 'sube el volumen']], ['volumedown', 2, 5, ['quieter', 'turn the volume down', 'mach die Musik leiser', 'baisse le son', 'abbassa il volume']], ['mute', 1, 1, ['mute', 'unmute', 'mute the computer', 'turn off the sound', 'press mute']], ['playpause', 1, 1, ['pause the music', 'resume the video']], ['nexttrack', 1, 1, ['next song', 'skip this track', 'nächstes Lied', 'próxima música']], ['previoustrack', 1, 1, ['previous song']]])
    for (const line of lines) { assert.deepStrictEqual(keys(line), Array(mac).fill(key), line); assert.deepStrictEqual(keys(line, 'win32'), Array(win).fill(key), line); }
  assert.strictEqual(keys('volume up three times').length, 6); assert.deepStrictEqual(keys('press volume up'), ['volumeup']);
  for (const line of ['pause', 'mute me', 'mute the microphone', 'mute Anna', 'play some jazz', "don't turn it up", 'turn up the brightness', 'turn the lights up', 'next', 'next slide', 'make the text louder', 'volume to 30', 'turn it off']) assert.strictEqual(parse(line, 'darwin'), null, line);
});
