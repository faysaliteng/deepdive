'use strict';
/**
 * Puts a new version in the place of the one that runs. The file has been checked already (updates.js); here the app inside it is looked at, and then, by system:
 * - Mac: the new app is copied out of the disk image and laid beside the old one, still while SwoopDive runs, so that whatever fails there is told in its window. Then SwoopDive ends, and
 *   a small shell script changes the two and opens the new one. When a step fails, or the new one does not start, the old one is put back and opened.
 * - Windows: the installer is started. Linux: an AppImage is one file, and it is replaced in one step; a .deb is laid into the Downloads, with the line that installs it.
 * - Where SwoopDive may not write, the file is laid into the Downloads and shown, with a sentence that says what to do.
 * `settle()` belongs to the start of the app: it tells the script that the new version runs, clears away what is left, and says what became of the update.
 */
const fs = require('fs'); const path = require('path'); const crypto = require('crypto'); const { spawn } = require('child_process'); const { OWN, run: start, appOf, about } = require('./mac-app');

/**
 * Runs without SwoopDive, which has ended by then. All it is to know comes as arguments, none of it is written into this text:
 * `runs`: the app with its window, which is started without a word behind its name; what Claude started out of the same app is something else.
 * 1 the process of the old app, 2 the app, 3 the new one beside it, 4 where the old one waits, 5 the folder for the answers, 6 /usr/bin/open, 7 how many seconds the new one has to say that it runs.
 */
const SCRIPT = `
pid=$1; app=$2; new=$3; old=$4; dir=$5; open=$6; wait=$7
here() { [ -e "$1" ] || [ -L "$1" ]; }
runs() { /bin/ps -axwwo pid=,command= | while read -r p c; do case "$c" in "$app"/Contents/MacOS/*) r=\${c#"$app"/Contents/MacOS/}; case "$r" in *[\\ /]*) ;; *) echo "$p" ;; esac ;; esac; done; }
back() {
  printf '%s\\n' "$1" > "$dir/result"
  if here "$old"; then
    if here "$app"; then /bin/rm -rf "$new"; /bin/mv "$app" "$new"; fi
    for i in 1 2 3 4 5; do here "$app" && break; /bin/mv "$old" "$app" && break; /bin/sleep 1; done
  fi
  /bin/rm -rf "$new"
  "$open" -n "$app"
  exit 1
}
n=0
while /bin/kill -0 "$pid" 2>/dev/null; do
  n=$((n + 1)); if [ "$n" -gt 300 ]; then printf 'running\\n' > "$dir/result"; /bin/rm -rf "$new"; exit 1; fi
  /bin/sleep 0.2
done
/bin/rm -f "$dir/started" "$dir/result"
before=" $(runs | /usr/bin/tr '\\n' ' ')"
here "$new" || back gone
/bin/mv "$app" "$old" || back aside
here "$app" && back place
/bin/mv "$new" "$app" || back place
"$open" -n "$app" || back open
n=0
while [ "$n" -lt "$wait" ]; do
  if [ -e "$dir/started" ]; then /bin/rm -rf "$old"; /bin/rm -f "$dir/started"; exit 0; fi
  /bin/sleep 1; n=$((n + 1))
done
for p in $(runs); do case "$before" in *" $p "*) ;; *) exit 0 ;; esac; done
back start
`;
/** What the user reads when the old version is there again. */
const WHY = {
  running: 'SwoopDive did not close in time.', gone: 'The new version had been taken away.', aside: 'macOS did not let SwoopDive change its own app. Look in System Settings, Privacy & Security, App Management, whether SwoopDive is turned on there.',
  place: 'The new version could not be put in its place.', open: 'macOS did not open the new version.', start: 'The new version did not start.', '': 'The installation was not finished.',
};
const said = (text) => Object.assign(new Error(text), { said: true });
const UNTOUCHED = 'Your SwoopDive is as it was.';
/** Is `have` at least `need`? Versions of macOS, "14.2" and "12.0". */
const enough = (have, need) => { const a = String(have).split('.').map(Number); const b = String(need).split('.').map(Number); for (let i = 0; i < b.length; i++) { const x = a[i] || 0; const y = b[i] || 0; if (x !== y) return x > y; } return true; };
const quoted = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;
const hash = (file) => { const h = crypto.createHash('sha256'); const f = fs.openSync(file, 'r'); try { const b = Buffer.alloc(1 << 20); for (;;) { const n = fs.readSync(f, b, 0, b.length, null); if (!n) break; h.update(b.subarray(0, n)); } } finally { fs.closeSync(f); } return h.digest('hex'); };

/**
 * @param {object} o
 * @param {string} o.dir         the folder of the updates in the app's data; only files with the names below are touched in it
 * @param {string} o.version     the version that runs
 * @param {function} o.quit      ends the app; `relaunch(options)` has it start again after that (Linux)
 * @param {function} o.downloads the user's folder for downloads; `show(file)` shows a file there
 */
function createSwap({ dir, version, quit, relaunch = () => {}, downloads, show = () => {}, platform = process.platform, exec = process.execPath, args = process.argv.slice(1), image = platform === 'linux' ? process.env.APPIMAGE || '' : '', system = '', id = OWN, run = start, launch = spawn, opener = '/usr/bin/open', wait = 40, pid = process.pid }) {
  const at = (f) => path.join(dir, f); const RECORD = 'swap.json'; const app = platform === 'darwin' ? appOf(exec) : ''; const target = app || image; const home = target ? path.dirname(target) : '';
  const writable = (p) => { try { fs.accessSync(p, fs.constants.W_OK); return true; } catch (_) { return false; } };
  /** Beside the app, and with a name that only this file gives: nothing else is ever deleted there. */
  const ours = (p) => typeof p === 'string' && !!home && path.dirname(p) === home && /^\.SwoopDive-\d+\.\d+\.\d+-[0-9a-f]{8}\.(?:new|old)$/.test(path.basename(p)); const clear = (p) => { if (ours(p)) try { fs.rmSync(p, { recursive: true, force: true }); } catch (_) {} };
  const write = (r) => { fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); fs.writeFileSync(at(RECORD), JSON.stringify(r), { mode: 0o600 }); }; const forget = () => { for (const f of [RECORD, 'result']) fs.rmSync(at(f), { force: true }); };
  const names = (to) => { const mark = `.SwoopDive-${to}-${crypto.randomBytes(4).toString('hex')}`; return { fresh: path.join(home, `${mark}.new`), old: path.join(home, `${mark}.old`) }; };

  /** SwoopDive cannot do it by itself: the file goes to the user's downloads and is shown there. */
  function byHand(file, name, text, line) {
    const folder = downloads(); const { name: stem, ext } = path.parse(name); let to = path.join(folder, name); for (let i = 2; fs.existsSync(to) && i < 100; i++) to = path.join(folder, `${stem} (${i})${ext}`);
    fs.mkdirSync(folder, { recursive: true }); fs.copyFileSync(file, to, fs.constants.COPYFILE_EXCL); show(to); return { hand: { text, file: to, ...(line ? { line: line(to) } : {}) } };
  }
  /** Is this SwoopDive, in that version, whole, and does it run on this macOS? */
  async function right(folder, to) {
    const a = await about(folder, { run }); if (a.id !== id || a.version !== to) throw said(`What is in the download is not SwoopDive ${to}, so it was not used. ${UNTOUCHED}`);
    if (a.needs && system && !enough(system, a.needs)) throw said(`SwoopDive ${to} needs macOS ${a.needs} or later. ${UNTOUCHED}`); const c = await run('/usr/bin/codesign', ['--verify', '--deep', '--strict', folder], 120000); if (!c.ok) throw said(`The app in the download is damaged, so it was not used. ${UNTOUCHED}`);
  }
  async function fromDisk(file, { version: to, name }) {
    if (!app || /\/AppTranslocation\//.test(app) || !writable(home) || !writable(app)) return byHand(file, name, 'SwoopDive may not write in the folder it is in, so the last step is yours. The new version is in your Downloads: quit SwoopDive, open that file, and drag SwoopDive into Applications.');
    const { fresh, old } = names(to); fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); const disk = fs.mkdtempSync(at('disk-')); let open = false;
    try {
      const m = await run('/usr/bin/hdiutil', ['attach', file, '-readonly', '-nobrowse', '-noautoopen', '-mountpoint', disk], 180000); if (!m.ok) throw said(`The disk image could not be opened. ${UNTOUCHED}`); open = true;
      const apps = fs.readdirSync(disk).filter((f) => f.endsWith('.app')); const from = path.join(disk, apps[0] || ''); if (apps.length !== 1 || !fs.lstatSync(from).isDirectory()) throw said(`What is in the download is not SwoopDive ${to}, so it was not used. ${UNTOUCHED}`); await right(from, to);
      write({ step: 'copy', from: version, to, fresh, old }); const c = await run('/usr/bin/ditto', [from, fresh], 600000); if (!c.ok) throw said(`The new version could not be copied: ${c.err.trim().split('\n').pop().slice(0, 160) || 'macOS did not say why'}. ${UNTOUCHED}`); await right(fresh, to); return { fresh, old, to };
    } catch (e) { clear(fresh); forget(); throw e; } finally { if (open) { const d = await run('/usr/bin/hdiutil', ['detach', disk], 60000); if (!d.ok) await run('/usr/bin/hdiutil', ['detach', disk, '-force'], 60000); } try { fs.rmdirSync(disk); } catch (_) {} }
  }
  function fromImage(file, { version: to, name, sha256 }) {
    if (!path.isAbsolute(image) || !writable(home) || !writable(image)) return byHand(file, name, 'SwoopDive may not write in the folder it is in, so the last step is yours. The new version is in your Downloads: make it executable and start it instead of the old one.');
    const { fresh, old } = names(to); write({ step: 'copy', from: version, to, fresh, old }); try { fs.copyFileSync(file, fresh, fs.constants.COPYFILE_EXCL); fs.chmodSync(fresh, (fs.statSync(image).mode & 0o777) | 0o100); if (hash(fresh) !== sha256) throw said(`The new version could not be copied. ${UNTOUCHED}`); return { fresh, old, to }; } catch (e) { clear(fresh); forget(); throw e; }
  }
  /** A program that goes on when SwoopDive has ended; an error when it does not even start. */
  const alone = (cmd, list, o = {}) => new Promise((done, fail) => { const p = launch(cmd, list, { detached: true, stdio: 'ignore', ...o }); p.once('error', fail); p.once('spawn', () => { p.unref(); done(); }); });

  return {
    image: !!image,
    /** Everything that can be done while SwoopDive runs. Gives back what `go` needs, or { hand: { text, file, line? } } when the last step is the user's. */
    async prepare(file, x) {
      if (platform === 'darwin') return fromDisk(file, x); if (platform === 'win32') return { file, sha256: x.sha256, to: x.version, keep: true }; if (image) return fromImage(file, x);
      return byHand(file, x.name, 'The new version is in your Downloads. This line installs it; your system asks for your password. Then quit SwoopDive and start it again.', (to) => `sudo apt install ${quoted(to)}`);
    },
    /** SwoopDive ends now, and the new version takes its place. */
    async go(made) {
      write({ step: 'swap', from: version, to: made.to, ...(made.fresh ? { fresh: made.fresh, old: made.old } : {}) });
      try {
        if (platform === 'darwin') await alone('/bin/sh', ['-c', SCRIPT, 'swoopdive-update', String(pid), app, made.fresh, made.old, dir, opener, String(wait)], { cwd: '/', env: { PATH: '/usr/bin:/bin:/usr/sbin:/sbin', HOME: process.env.HOME || '', ...(process.env.TMPDIR ? { TMPDIR: process.env.TMPDIR } : {}) } });
        else if (platform === 'win32') { if (hash(made.file) !== made.sha256) throw said(`The installer has changed since it was checked, so it was not started. ${UNTOUCHED}`); await alone(made.file, ['--updated']); } else { fs.renameSync(made.fresh, image); relaunch({ execPath: image, args }); }
      } catch (e) { forget(); throw e; } quit();
    },
    /** The new version is not wanted any more. */
    drop(made) { clear(made && made.fresh); if (made && made.file && path.dirname(made.file) === dir) fs.rmSync(made.file, { force: true }); forget(); },
    /** At the start of the app, before anything that may wait for the user. Gives back { good, text } when an update went before it, otherwise null. `later(f)`: when there is time to clear up. */
    settle(later = (f) => { const t = setTimeout(f, 60000); if (t.unref) t.unref(); }) {
      let r = null; let why = ''; try { r = JSON.parse(fs.readFileSync(at(RECORD), 'utf8')); } catch (_) {} try { why = fs.readFileSync(at('result'), 'utf8').trim(); } catch (_) {}
      const sweep = () => { let all = []; try { all = fs.readdirSync(dir); } catch (_) {} for (const f of all) { try { if (/^SwoopDive-.*\.(?:dmg|exe|deb|AppImage)(?:\.part)?$/.test(f)) fs.rmSync(at(f), { force: true }); else if (/^disk-\w+$/.test(f)) fs.rmdirSync(at(f)); } catch (_) {} } };
      if (!r || typeof r !== 'object') { later(sweep); return null; } const both = () => { clear(r.fresh); clear(r.old); sweep(); };
      if (r.step === 'swap' && r.to === version) { try { fs.writeFileSync(at('started'), `${version}\n`, { mode: 0o600 }); } catch (_) {} later(() => { both(); forget(); fs.rmSync(at('started'), { force: true }); }); return { good: true, from: r.from, to: r.to, text: `This is the new version, ${version}.` }; }
      forget(); later(both); if (r.step !== 'swap') return null; return { good: false, from: r.from, to: r.to, text: `The update to ${r.to} did not work, and you still have ${version}. ${Object.hasOwn(WHY, why) ? WHY[why] : WHY['']}` };
    },
  };
}
module.exports = { createSwap, SCRIPT, WHY };
