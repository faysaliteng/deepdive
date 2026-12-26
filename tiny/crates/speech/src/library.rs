//! The speech library is not in the app: it is fetched when the voice is used for the first time, from the official release of sherpa-onnx, checked against the checksum that stands here,
//! and unpacked into a folder of the user's. The same hands fetch a speech model: address, size and checksum of those stand in app/lib/models.js.
use sha2::{Digest, Sha256};
use std::{collections::BTreeMap, fs, io::{self, Read, Write}, path::{Path, PathBuf}, sync::{atomic::{AtomicBool, Ordering}, mpsc}, thread, time::Duration};

pub const VERSION: &str = "2.0.4";
/// Where the archives lie. A test names an address of its own; a file with another checksum is thrown away wherever it came from.
pub const ADDRESS: &str = "https://github.com/k2-fsa/sherpa-onnx/releases/download/v2.0.4/";
pub struct Archive { pub system: &'static str, pub file: &'static str, pub bytes: u64, pub sha256: &'static str }
/// The archives that hold nothing but the libraries. Size and checksum are what GitHub names for the release of 9 December 2026; only the one for Macs with Apple silicon was unpacked and tried so far.
pub const ARCHIVES: [Archive; 5] = [
    Archive { system: "macos-aarch64", file: "sherpa-onnx-v2.0.4-osx-arm64-shared-lib.tar.bz2", bytes: 9616335, sha256: "9a4eed2cc5315d1de1edd5bba8c826605f1c2e319410c50c900f1b5df172751c" },
    Archive { system: "macos-x86_64", file: "sherpa-onnx-v2.0.4-osx-x64-shared-lib.tar.bz2", bytes: 11005587, sha256: "eeec93f462987619adfa83799fecf81c7a919566909948f2bbfc241fba706397" },
    // MT: it brings the C++ runtime of Visual Studio with it, which not every Windows has.
    Archive { system: "windows-x86_64", file: "sherpa-onnx-v2.0.4-win-x64-shared-MT-Release-lib.tar.bz2", bytes: 8720908, sha256: "895a0160132486804490370626028fc97eac9c2fa3fcf6284b838ebbe4d15050" },
    Archive { system: "linux-x86_64", file: "sherpa-onnx-v2.0.4-linux-x64-shared-lib.tar.bz2", bytes: 10803890, sha256: "aa6c181dc00285bb56ad0c9d7dcce77e536d44e265f96cb87da29cc8761ab242" },
    Archive { system: "linux-aarch64", file: "sherpa-onnx-v2.0.4-linux-aarch64-shared-cpu-lib.tar.bz2", bytes: 13572156, sha256: "1d2aa0aa974438cca101bb7cbf54995bf305ac0f6992d058f2b3fe29b5c2008c" },
];
/// The one for this computer.
pub fn archive() -> Option<&'static Archive> { let here = format!("{}-{}", std::env::consts::OS, std::env::consts::ARCH); ARCHIVES.iter().find(|a| a.system == here) }

/// Why something was not fetched. `again`: it broke off, and a later try goes on where it stopped.
#[derive(Debug, PartialEq)]
pub enum Miss { Stopped, Changed, Broke(String), Other(String) }
pub const CHANGED: &str = "The download is not the expected file: its maker may have changed it. Try a newer SwoopDive.";
impl std::fmt::Display for Miss { fn fmt(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result { f.write_str(match self { Miss::Stopped => "The download was stopped.", Miss::Changed => CHANGED, Miss::Broke(e) | Miss::Other(e) => e }) } }
impl From<io::Error> for Miss { fn from(e: io::Error) -> Self { Miss::Other(match e.kind() { io::ErrorKind::StorageFull => "There is not enough free space.".into(), _ => format!("The download could not be saved: {e}") }) } }

/// One file. `stop` ends it, `step` hears how many bytes there are.
pub struct Fetch<'a> { pub url: String, pub bytes: u64, pub sha256: &'a str, pub waits: &'a [Duration], pub silent: Duration }
pub const WAITS: [Duration; 4] = [Duration::from_secs(1), Duration::from_secs(3), Duration::from_secs(8), Duration::from_secs(20)];
impl<'a> Fetch<'a> {
    pub fn new(url: String, bytes: u64, sha256: &'a str) -> Self { Fetch { url, bytes, sha256, waits: &WAITS, silent: Duration::from_secs(45) } }
    /// Only a server on this computer may be asked without a secure connection: that is how it is tested.
    fn local(&self) -> bool { ["http://127.0.0.1:", "http://localhost:"].iter().any(|p| self.url.starts_with(p)) }

    /// The file gets its name only when it is the right one. What came before a break stays beside it as `.part`, also when the app ends, and is gone on with.
    pub fn to(&self, to: &Path, stop: &AtomicBool, step: &mut dyn FnMut(u64)) -> Result<(), Miss> {
        let mut name = to.as_os_str().to_owned(); name.push(".part"); let part = PathBuf::from(name); if let Some(d) = to.parent() { fs::create_dir_all(d)?; }
        let old = fs::metadata(&part).map_or(0, |m| m.len()) > 0; let r = self.all(&part, stop, step);
        let r = if old && r == Err(Miss::Changed) { let _ = fs::remove_file(&part); self.all(&part, stop, step) } else { r }; // the beginning lay here from another day and did not fit: once more from the start
        match &r { Ok(()) => fs::rename(&part, to)?, Err(Miss::Broke(_)) => {}, Err(_) => { let _ = fs::remove_file(&part); } } r
    }
    fn all(&self, part: &Path, stop: &AtomicBool, step: &mut dyn FnMut(u64)) -> Result<(), Miss> {
        let mut o = fs::OpenOptions::new(); o.create(true).truncate(false).read(true).write(true); #[cfg(unix)] { use std::os::unix::fs::OpenOptionsExt; o.mode(0o600); }
        let mut out = o.open(part)?; let mut sum = Sha256::new(); let mut n = 0u64; let mut b = vec![0; 1 << 18];
        loop { let k = out.read(&mut b)?; if k == 0 { break; } sum.update(&b[..k]); n += k as u64; if stop.load(Ordering::Relaxed) { return Err(Miss::Stopped); } } if n > self.bytes { (sum, n) = self.anew(&mut out)?; }
        let mut far = n; let mut tries = 0;
        while n < self.bytes {
            match self.once(&mut out, &mut sum, &mut n, stop, step) {
                Err(Miss::Broke(e)) => { if n > far + 5_000_000 { tries = 0; } far = far.max(n); let Some(w) = self.waits.get(tries) else { return Err(Miss::Broke(e)) }; tries += 1; let mut left = *w; while !left.is_zero() { if stop.load(Ordering::Relaxed) { return Err(Miss::Stopped); } let s = left.min(Duration::from_millis(50)); thread::sleep(s); left -= s; } }
                r => r?,
            }
        }
        out.sync_all()?; if sum.finalize().iter().map(|x| format!("{x:02x}")).collect::<String>() == self.sha256 { Ok(()) } else { Err(Miss::Changed) }
    }
    fn anew(&self, out: &mut fs::File) -> Result<(Sha256, u64), Miss> { use io::Seek; out.set_len(0)?; out.rewind()?; Ok((Sha256::new(), 0)) }

    /// One connection, from where the last one stopped. It is read in a thread of its own, so that a server that falls silent holds up nobody, and a stop counts at once.
    fn once(&self, out: &mut fs::File, sum: &mut Sha256, n: &mut u64, stop: &AtomicBool, step: &mut dyn FnMut(u64)) -> Result<(), Miss> {
        enum Got { Head(u16, String, Option<u64>), Bytes(Vec<u8>), End, Lost(String), Never(String) }
        let (tell, hear) = mpsc::sync_channel(8); let (url, from, local, silent) = (self.url.clone(), *n, self.local(), self.silent);
        thread::Builder::new().name("fetch".into()).spawn(move || {
            let words = |e: &dyn std::fmt::Display| e.to_string(); let ask = || -> Result<reqwest::blocking::Response, reqwest::Error> { let mut b = reqwest::blocking::Client::builder().user_agent("SwoopDive").timeout(silent).https_only(!local); if local { b = b.no_proxy(); } let mut q = b.build()?.get(&url); if from > 0 { q = q.header("range", format!("bytes={from}-")); } q.send() };
            let mut r = match ask() { Ok(r) => r, Err(e) => { let _ = tell.send(if e.is_builder() { Got::Never(words(&e)) } else { Got::Lost(words(&e)) }); return; } };
            let range = r.headers().get("content-range").and_then(|v| v.to_str().ok()).unwrap_or("").to_string(); if tell.send(Got::Head(r.status().as_u16(), range, r.content_length())).is_err() { return; }
            loop { let mut b = vec![0; 1 << 16]; match r.read(&mut b) { Ok(0) => { let _ = tell.send(Got::End); return; } Ok(k) => { b.truncate(k); if tell.send(Got::Bytes(b)).is_err() { return; } } Err(e) => { let _ = tell.send(Got::Lost(words(&e))); return; } } }
        })?;
        const BROKE: &str = "The download broke off. Try again."; let mut quiet = Duration::ZERO; let tick = Duration::from_millis(50);
        loop {
            if stop.load(Ordering::Relaxed) { return Err(Miss::Stopped); }
            let got = match hear.recv_timeout(tick) { Ok(g) => { quiet = Duration::ZERO; g } Err(mpsc::RecvTimeoutError::Timeout) => { quiet += tick; if quiet >= silent { return Err(Miss::Broke(BROKE.into())); } continue; } Err(_) => return Err(Miss::Broke(BROKE.into())) };
            match got {
                Got::Head(status, range, length) => {
                    let whole = range.rsplit('/').next().and_then(|x| x.trim().parse::<u64>().ok()).or(if status == 200 { length } else { None });
                    if whole.is_some_and(|w| w != self.bytes) && matches!(status, 200 | 206 | 416) { return Err(Miss::Changed); } // another file stands there now: no try more would help
                    match status { 200 | 206 => {} 416 => { (*sum, *n) = self.anew(out)?; return Err(Miss::Broke(BROKE.into())); } 429 | 500.. => return Err(Miss::Broke(format!("The download page answered {status}."))), _ => return Err(Miss::Other(format!("The download page answered {status}."))) }
                    if *n > 0 && !(status == 206 && range.starts_with(&format!("bytes {n}-"))) { (*sum, *n) = self.anew(out)?; } // the page sends all of it once more
                }
                Got::Bytes(b) => { if *n + b.len() as u64 > self.bytes { return Err(Miss::Changed); } out.write_all(&b)?; sum.update(&b); *n += b.len() as u64; step(*n); }
                Got::End => return if *n < self.bytes { Err(Miss::Broke(BROKE.into())) } else { Ok(()) },
                Got::Never(e) => return Err(Miss::Other(format!("The download does not begin: {e}"))), // no such address, or not a secure one
                Got::Lost(e) => { let _ = writeln!(io::stderr(), "speech: {e}"); return Err(Miss::Broke(BROKE.into())); }
            }
        }
    }
}

/// What is wanted out of a .tar.bz2: files with their sizes, by their path in the archive; or every library in it.
pub enum Want { Files(BTreeMap<String, u64>), Libraries }
/// Unpacks into `dir`, below the archive's own top folder; for libraries without any folder. Nothing but what is wanted is ever written. The archive has been checked before. Gives names and sizes.
pub fn unpack(archive: &Path, dir: &Path, want: &Want, stop: &AtomicBool, step: &mut dyn FnMut(u64)) -> Result<BTreeMap<String, u64>, Miss> {
    let bad = |_| Miss::Other("The download could not be unpacked.".into()); let damaged = || Miss::Other("The file is damaged.".into());
    let mut from = bzip2::read::MultiBzDecoder::new(fs::File::open(archive)?); let mut found = BTreeMap::new(); let mut links = Vec::new(); let mut seen = 0u64; let mut b = vec![0u8; 1 << 18]; let mut head = [0u8; 512];
    loop {
        match from.read(&mut head[..1]).map_err(bad)? { 0 => break, _ => from.read_exact(&mut head[1..]).map_err(bad)? } if head[0] == 0 { continue; }
        let text = |a: usize, z: usize| { let s = &head[a..z]; String::from_utf8_lossy(&s[..s.iter().position(|x| *x == 0).unwrap_or(s.len())]).into_owned() };
        let front = if &head[257..262] == b"ustar" { text(345, 500) } else { String::new() }; let name = if front.is_empty() { text(0, 100) } else { format!("{front}/{}", text(0, 100)) }; let name = name.trim_start_matches("./").to_string();
        let size = text(124, 136); let size = u64::from_str_radix(match size.trim() { "" => "0", s => s }, 8).map_err(|_| damaged())?; let last = name.rsplit('/').next().unwrap_or("").to_string();
        let library = !last.contains("cxx-api") && (last.ends_with(".dll") || last.ends_with(".dylib") || last.ends_with(".so") || last.contains(".so.")); let file = matches!(head[156], b'0' | 0);
        let to = match want { Want::Files(f) if file => f.get(&name).map(|s| (*s, name.split('/').skip(1).collect::<Vec<_>>().join("/"))), Want::Libraries if library && file => Some((size, last.clone())), _ => None };
        if matches!(want, Want::Libraries) && library && head[156] == b'2' { links.push((last, text(157, 257))); }
        let mut left = size; let mut out = None;
        if let Some((s, rel)) = to {
            if s != size { return Err(Miss::Other("A file in the download has another size than expected.".into())); } let at = Path::new(&rel); if !at.components().all(|c| matches!(c, std::path::Component::Normal(_))) { return Err(damaged()); }
            let at = dir.join(at); if let Some(d) = at.parent() { fs::create_dir_all(d)?; } out = Some(fs::File::create(at)?); found.insert(if matches!(want, Want::Files(_)) { name } else { rel }, size);
        }
        while left > 0 { if stop.load(Ordering::Relaxed) { return Err(Miss::Stopped); } let k = left.min(b.len() as u64) as usize; from.read_exact(&mut b[..k]).map_err(bad)?; left -= k as u64; if let Some(o) = &mut out { o.write_all(&b[..k])?; seen += k as u64; step(seen); } }
        let pad = (512 - size % 512) % 512; from.read_exact(&mut b[..pad as usize]).map_err(bad)?;
        if let Want::Files(f) = want { if found.len() == f.len() { return Ok(found); } }
    }
    // A name that only points to another library beside it (Linux) becomes a file of its own: links need rights on some systems.
    for (name, to) in links { if !to.contains('/') && found.contains_key(&to) && !found.contains_key(&name) { fs::copy(dir.join(&to), dir.join(&name))?; found.insert(name, found[&to]); } }
    match want { Want::Files(_) => Err(Miss::Other("A file is missing in the download.".into())), Want::Libraries if found.len() < 2 => Err(Miss::Other("The library is missing in the download.".into())), _ => Ok(found) }
}

/// Unpacks a speech model beside the folder it belongs in, and only then puts it in its place: whatever stops this, there is never half a model.
pub fn put(archive: &Path, home: &Path, files: BTreeMap<String, u64>, stop: &AtomicBool, step: &mut dyn FnMut(u64)) -> Result<(), Miss> {
    let mut n = home.as_os_str().to_owned(); n.push(".new"); let fresh = PathBuf::from(n); let clear = |d: &Path| if d.exists() { fs::remove_dir_all(d) } else { Ok(()) };
    let r: Result<(), Miss> = (|| { clear(&fresh)?; fs::create_dir_all(&fresh)?; unpack(archive, &fresh, &Want::Files(files), stop, step)?; clear(home)?; fs::rename(&fresh, home)?; Ok(()) })(); let _ = clear(&fresh); r
}
/// Is there room for so many bytes? When the system does not say, there is.
pub fn room(dir: &Path, bytes: u64) -> Result<(), Miss> {
    let _ = fs::create_dir_all(dir); if free(dir).is_some_and(|f| f < bytes) { Err(Miss::Other(format!("There is not enough free space: it needs {:.1} GB while it is set up.", bytes as f64 / 1e9))) } else { Ok(()) }
}
#[cfg(unix)]
#[allow(clippy::unnecessary_cast)] // these numbers have another size on each system
fn free(dir: &Path) -> Option<u64> { use std::os::unix::ffi::OsStrExt; let p = std::ffi::CString::new(dir.as_os_str().as_bytes()).ok()?; let mut s: libc::statvfs = unsafe { std::mem::zeroed() }; (unsafe { libc::statvfs(p.as_ptr(), &mut s) } == 0).then_some(s.f_bavail as u64 * s.f_frsize as u64) }
#[cfg(windows)]
fn free(dir: &Path) -> Option<u64> { use std::os::windows::ffi::OsStrExt; #[link(name = "kernel32")] extern "system" { fn GetDiskFreeSpaceExW(p: *const u16, mine: *mut u64, all: *mut u64, free: *mut u64) -> i32; } let p: Vec<u16> = dir.as_os_str().encode_wide().chain([0]).collect(); let mut n = 0u64; (unsafe { GetDiskFreeSpaceExW(p.as_ptr(), &mut n, std::ptr::null_mut(), std::ptr::null_mut()) } != 0).then_some(n) }

/// The folder of the library in the folder of the voice.
pub fn home(dir: &Path) -> PathBuf { dir.join(format!("engine-{VERSION}")) }
const LIST: &str = "files.txt";
/// Is it there, and whole? `files.txt` is written last and names every file with its size.
pub fn there(dir: &Path) -> bool { let h = home(dir); fs::read_to_string(h.join(LIST)).is_ok_and(|t| { let mut l = t.lines().filter_map(|l| l.split_once(' ')).peekable(); l.peek().is_some() && l.all(|(n, f)| fs::metadata(h.join(f)).is_ok_and(|m| n.parse() == Ok(m.len()))) }) }
/// Fetches, checks and unpacks it. `step` hears a number from 0 to 1.
pub fn get(dir: &Path, address: &str, stop: &AtomicBool, step: &mut dyn FnMut(f64)) -> Result<(), Miss> {
    if there(dir) { return Ok(()); } let a = archive().ok_or_else(|| Miss::Other("There is no speech library for this computer.".into()))?;
    let file = dir.join(a.file); let fresh = dir.join(format!("engine-{VERSION}.new")); let clear = |d: &Path| if d.exists() { fs::remove_dir_all(d) } else { Ok(()) };
    if file.exists() { fs::rename(&file, dir.join(format!("{}.part", a.file)))?; } // the app ended while it was unpacked: it is checked again
    Fetch::new(format!("{address}{}", a.file), a.bytes, a.sha256).to(&file, stop, &mut |n| step(n as f64 / a.bytes as f64 * 0.9))?;
    let r: Result<(), Miss> = (|| { clear(&fresh)?; fs::create_dir_all(&fresh)?; let f = unpack(&file, &fresh, &Want::Libraries, stop, &mut |n| step(0.9 + 0.1 * (n as f64 / 40e6).min(1.0)))?; fs::write(fresh.join(LIST), f.iter().map(|(f, n)| format!("{n} {f}\n")).collect::<String>())?; clear(&home(dir))?; fs::rename(&fresh, home(dir))?; Ok(()) })();
    let _ = fs::remove_file(&file); let _ = clear(&fresh); r?;
    for e in fs::read_dir(dir)?.flatten() { let n = e.file_name().to_string_lossy().into_owned(); if n.starts_with("engine-") && e.path() != home(dir) { let _ = fs::remove_dir_all(e.path()); } } // an older one
    if there(dir) { step(1.0); Ok(()) } else { Err(Miss::Changed) }
}
