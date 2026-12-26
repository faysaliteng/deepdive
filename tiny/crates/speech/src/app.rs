//! The app's side: starts the processes that hear and speak, hands messages to and fro without looking into them, and fetches what they need. Nothing here waits for a process:
//! what is sent goes into a row, so one that hangs or has crashed never holds up the app. The questions are the ones that tiny/js/electron.js and tiny/js/speech.js ask.
use crate::{library, pipe};
use serde_json::{json, Value};
use std::{collections::HashMap, io::{Read, Write}, path::PathBuf, process::{Child, Command, Stdio}, sync::{atomic::{AtomicBool, Ordering}, mpsc, Arc, Mutex, OnceLock}, thread, time::Duration};

/// An answer: a value and bytes, or a mistake with its code and its words.
pub type Answer = Result<(Value, Vec<u8>), (String, String)>;
pub type Emit = Arc<dyn Fn(Value, Vec<u8>) + Send + Sync>;
/// How the process is started: a program, what stands before `ears|mouth <folder>`.
#[derive(Clone)] pub struct Program { pub file: PathBuf, pub args: Vec<String> }
struct Part { send: mpsc::Sender<(String, Vec<u8>)>, child: Arc<Mutex<Child>> }
#[derive(Default)] struct All { emit: Option<Emit>, program: Option<Program>, dir: PathBuf, parts: HashMap<u64, Part>, gets: HashMap<u64, Arc<AtomicBool>> }
fn all() -> &'static Mutex<All> { static A: OnceLock<Mutex<All>> = OnceLock::new(); A.get_or_init(Default::default) }
fn lock() -> std::sync::MutexGuard<'static, All> { all().lock().unwrap_or_else(|e| e.into_inner()) }
fn tell(v: Value, b: Vec<u8>) { let e = lock().emit.clone(); if let Some(e) = e { e(v, b) } }
fn miss(code: &str, e: impl std::fmt::Display) -> (String, String) { (code.into(), e.to_string()) }
fn text<'a>(a: &'a Value, k: &str) -> &'a str { a[k].as_str().unwrap_or("") }

/// Where what happens on its own goes. `program`: usually this app once more; without one, `swoopdive-speech` beside the app.
pub fn start(emit: Emit, program: Option<Program>) { let mut a = lock(); a.emit = Some(emit); a.program = program; }
fn program(a: &All) -> Program { a.program.clone().unwrap_or_else(|| Program { file: std::env::current_exe().unwrap_or_default().with_file_name(if cfg!(windows) { "swoopdive-speech.exe" } else { "swoopdive-speech" }), args: vec![] }) }
/// The app ends: so do they. Those of an app that crashed end by themselves, when their pipe does.
pub fn close() { let (parts, gets) = { let mut a = lock(); (std::mem::take(&mut a.parts), std::mem::take(&mut a.gets)) }; for s in gets.values() { s.store(true, Ordering::Relaxed); } for p in parts.values() { let _ = p.child.lock().unwrap_or_else(|e| e.into_inner()).kill(); } }

fn begin(id: u64, what: &str) -> Result<u32, (String, String)> {
    let mut a = lock(); if a.parts.contains_key(&id) { return Err(miss("EEXIST", "this part runs already")); } if !library::there(&a.dir) { return Err(miss("ENOENT", "The speech library is not there.")); }
    let p = program(&a); let mut c = Command::new(&p.file); c.args(&p.args).arg(if what == "mouth" { "talk" } else { "voice" }).arg(library::home(&a.dir)).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped());
    #[cfg(windows)] { use std::os::windows::process::CommandExt; c.creation_flags(0x0800_0000); } // no black window
    let mut child = c.spawn().map_err(|e| miss("ENOENT", format!("The speech engine does not start: {e}")))?; let pid = child.id();
    let (Some(mut i), Some(mut o), Some(mut e)) = (child.stdin.take(), child.stdout.take(), child.stderr.take()) else { return Err(miss("EIO", "no pipe")) };
    let (send, row) = mpsc::channel::<(String, Vec<u8>)>(); let child = Arc::new(Mutex::new(child)); let mine = child.clone();
    let named = |n: &str| thread::Builder::new().name(format!("speech {n}")); let failed = |e: std::io::Error| miss("EAGAIN", e);
    named("in").spawn(move || { for (m, b) in row { if pipe::write(&mut i, &m, &b).is_err() { return; } } }).map_err(failed)?;
    named("errors").spawn(move || { let mut b = [0u8; 4096]; while let Ok(n) = e.read(&mut b) { if n == 0 { return; } let _ = std::io::stderr().write_all(&b[..n]); } }).map_err(failed)?;
    named("out").spawn(move || {
        while let Ok(Some((m, b))) = pipe::read(&mut o) { if let Ok(m) = serde_json::from_str::<Value>(&m) { tell(json!({ "k": "speech", "id": id, "m": m }), b); } }
        drop(o); let status = loop { match mine.lock().unwrap_or_else(|e| e.into_inner()).try_wait() { Ok(None) => {} Ok(s) => break s, Err(_) => break None } thread::sleep(Duration::from_millis(5)); };
        lock().parts.remove(&id); tell(json!({ "k": "speech", "id": id, "over": true, "code": code(status) }), vec![]);
    }).map_err(failed)?;
    a.parts.insert(id, Part { send, child }); Ok(pid)
}
/// The number it ended with; one that was killed or crashed has the signal's, as Node counts them in a shell.
fn code(s: Option<std::process::ExitStatus>) -> i32 { let Some(s) = s else { return 1 }; #[cfg(unix)] { use std::os::unix::process::ExitStatusExt; if let Some(n) = s.signal() { return 128 + n; } } s.code().unwrap_or(1) }

/// Fetches in a thread of its own; how far it is and how it ended comes as `speech-get`.
fn fetch(id: u64, a: &Value) -> Result<(), (String, String)> {
    let stop = Arc::new(AtomicBool::new(false)); let dir = { let mut l = lock(); if l.gets.contains_key(&id) { return Err(miss("EEXIST", "this download runs already")); } l.gets.insert(id, stop.clone()); l.dir.clone() }; let a = a.clone();
    let run = move || {
        let mut told = -1.0; let mut step = |p: f64| if p - told >= 0.002 || p >= 1.0 { told = p; tell(json!({ "k": "speech-get", "id": id, "part": p }), vec![]) };
        let r = if text(&a, "what") == "library" { let at = match text(&a, "address") { "" => library::ADDRESS, x => x }; library::get(&dir, at, &stop, &mut step) } else {
            let bytes = a["bytes"].as_u64().unwrap_or(0); let to = PathBuf::from(text(&a, "to")); let files: std::collections::BTreeMap<String, u64> = a["files"].as_object().into_iter().flatten().filter_map(|(k, v)| Some((k.clone(), v.as_u64()?))).collect(); let total: u64 = files.values().sum(); let share = if files.is_empty() { 1.0 } else { 0.8 };
            // `to` is the file, or with `files` the folder that these come into.
            let file = if files.is_empty() { to.clone() } else { let mut n = to.clone().into_os_string(); n.push(".download"); n.into() };
            library::room(to.parent().unwrap_or(&to), bytes + total + if files.is_empty() { 0 } else { 200_000_000 }).and_then(|()| library::Fetch::new(text(&a, "url").into(), bytes, text(&a, "sha256")).to(&file, &stop, &mut |n| step(n as f64 / bytes.max(1) as f64 * share)))
                .and_then(|()| if files.is_empty() { Ok(()) } else { let r = library::put(&file, &to, files, &stop, &mut |n| step(0.8 + 0.2 * n as f64 / total.max(1) as f64)); let _ = std::fs::remove_file(&file); r })
        };
        lock().gets.remove(&id); let mut v = json!({ "k": "speech-get", "id": id, "over": true, "ok": r.is_ok() }); if let Err(e) = r { v["error"] = json!(e.to_string()); v["stopped"] = json!(e == library::Miss::Stopped); } tell(v, vec![]);
    };
    thread::Builder::new().name("speech get".into()).spawn(run).map(|_| ()).map_err(|e| { lock().gets.remove(&id); miss("EAGAIN", e) })
}

/// What the app's JavaScript asks for: `speech.<op>`.
pub fn call(op: &str, a: &Value, body: &[u8]) -> Answer {
    let id = a["id"].as_u64().unwrap_or(0); let done = |v: Value| Ok((v, vec![]));
    match op {
        "start" => begin(id, text(a, "what")).map(|pid| (json!(pid), vec![])),
        // One that has just ended takes nothing any more; its end is on the way.
        "post" => { if let Some(p) = lock().parts.get(&id) { let _ = p.send.send((a["m"].to_string(), body.to_vec())); } done(Value::Null) }
        "stop" => { let c = lock().parts.get(&id).map(|p| p.child.clone()); if let Some(c) = c { let _ = c.lock().unwrap_or_else(|e| e.into_inner()).kill(); } done(Value::Null) }
        // Where the voice keeps its files, and whether the library is among them; how large it is, before anything is fetched.
        "library" => { if let Some(d) = a["dir"].as_str() { lock().dir = PathBuf::from(d); } let dir = lock().dir.clone(); done(json!({ "has": library::there(&dir), "bytes": library::archive().map(|x| x.bytes), "version": library::VERSION })) }
        "get" => fetch(id, a).map(|()| (Value::Null, vec![])),
        "get-stop" => { if let Some(s) = lock().gets.get(&id) { s.store(true, Ordering::Relaxed); } done(Value::Null) }
        _ => Err(miss("ENOSYS", format!("speech.{op}"))),
    }
}
