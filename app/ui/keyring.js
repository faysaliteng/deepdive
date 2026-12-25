'use strict';
/** The small window while the system asks for the password of the keyring (app/lib/keyring.js). GNOME's question takes the mouse and the keyboard for itself, so a button here could not be pressed; beside KWallet's it can. */
const $ = (id) => document.getElementById(id); const state = new URLSearchParams(location.search).get('state'); const fresh = state === 'new';
$('old').hidden = fresh; $('new').hidden = !fresh; $('cancel').hidden = !state; $('skip').hidden = !!state; $('without').onclick = () => { $('without').disabled = true; window.swoopdive.call('without'); };
new ResizeObserver(() => window.swoopdive.call('fit', { height: document.querySelector('main').offsetHeight })).observe(document.querySelector('main'));
