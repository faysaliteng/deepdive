//! Other programs: started, written to, read from, ended. What they say is told to the engine as it comes.
use crate::hub;
use crate::wire::{int, num, text, yes, Answer, Fault};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::io::{Read, Write};
use std::process::{Child, Command, ExitStatus, Stdio};
use std::sync::atomic::{AtomicBool, AtomicU64, AtomicUsize, Ordering};
use std::sync::{mpsc, Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};

struct Kid { pid: u32, over: Arc<AtomicBool>, input: Option<mpsc::Sender<Vec<u8>>>, #[cfg(windows)] child: Arc<Mutex<Child>> }
fn kids() -> &'static Mutex<HashMap<u64, Kid>> { static K: OnceLock<Mutex<HashMap<u64, Kid>>> = OnceLock::new(); K.get_or_init(Default::default) }
fn ok(v: Value) -> Answer { Ok((v, vec![])) }

fn command(a: &Value) -> Command {
    let file = text(a, "file"); let list: Vec<&str> = a["args"].as_array().map(|l| l.iter().filter_map(Value::as_str).collect()).unwrap_or_default(); let shell = &a["shell"];
    let mut c = if shell.as_bool() == Some(true) || shell.is_string() { let line = std::iter::once(file).chain(list.iter().copied()).collect::<Vec<_>>().join(" "); if cfg!(windows) { let mut c = Command::new("cmd.exe"); c.args(["/d", "/s", "/c", &line]); c } else { let mut c = Command::new(shell.as_str().unwrap_or("/bin/sh")); c.args(["-c", &line]); c } } else { let mut c = Command::new(file); c.args(&list); c };
    if let Some(env) = a["env"].as_object() { c.env_clear(); for (k, v) in env { if let Some(v) = v.as_str() { c.env(k, v); } } }
    let cwd = text(a, "cwd"); if !cwd.is_empty() { c.current_dir(cwd); }
    #[cfg(unix)] if yes(a, "detached") { use std::os::unix::process::CommandExt; unsafe { c.pre_exec(|| { libc::setsid(); Ok(()) }); } }
    #[cfg(windows)] { use std::os::windows::process::CommandExt; let mut f = 0u32; if yes(a, "hide") { f |= 0x0800_0000; } if yes(a, "detached") { f |= 0x0000_0200; } c.creation_flags(f); }
    c
}
#[cfg(unix)] fn ended(s: ExitStatus) -> (Option<i32>, Option<i32>) { use std::os::unix::process::ExitStatusExt; (s.code(), s.signal()) }
#[cfg(not(unix))] fn ended(s: ExitStatus) -> (Option<i32>, Option<i32>) { (s.code(), None) }
fn how(a: &Value, i: usize) -> Stdio { match a["how"][i].as_str() { Some("ignore") => Stdio::null(), Some("inherit") => Stdio::inherit(), _ => Stdio::piped() } }
/// A folder that is not there and a program that is not there are the same mistake to the system; Node says ENOENT for both.
fn start(c: &mut Command) -> Result<Child, Fault> { c.spawn().map_err(Fault::from) }

pub fn call(op: &str, a: &Value, body: &[u8]) -> Answer {
    match op {
        "spawn" => {
            static N: AtomicU64 = AtomicU64::new(1); let id = N.fetch_add(1, Ordering::Relaxed); let mut c = command(a); c.stdin(how(a, 0)).stdout(how(a, 1)).stderr(how(a, 2)); let mut child = start(&mut c)?; let pid = child.id();
            let input = child.stdin.take().map(|mut to| { let (tx, rx) = mpsc::channel::<Vec<u8>>(); std::thread::spawn(move || { for b in rx { if to.write_all(&b).and_then(|_| to.flush()).is_err() { break; } } }); tx });
            // 'close' comes when the program is over and everything it wrote has been told.
            let left = Arc::new(AtomicUsize::new(1)); let done = { let left = left.clone(); move || if left.fetch_sub(1, Ordering::SeqCst) == 1 { hub::engine(json!({ "k": "proc", "id": id, "closed": true })); } };
            let mut pipes: Vec<(u8, Box<dyn Read + Send>)> = vec![]; if let Some(o) = child.stdout.take() { pipes.push((1, Box::new(o))); } if let Some(e) = child.stderr.take() { pipes.push((2, Box::new(e))); } left.fetch_add(pipes.len(), Ordering::SeqCst);
            for (which, mut from) in pipes { let done = done.clone(); std::thread::spawn(move || { let mut b = vec![0; 65536]; loop { match from.read(&mut b) { Ok(0) | Err(_) => break, Ok(n) => hub::emit("engine", &json!({ "k": "proc", "id": id, "out": which }), &b[..n]) } } hub::engine(json!({ "k": "proc", "id": id, "out": which, "over": true })); done(); }); }
            let over = Arc::new(AtomicBool::new(false)); let flag = over.clone();
            #[cfg(unix)] { kids().lock().unwrap().insert(id, Kid { pid, over, input }); std::thread::spawn(move || { let s = child.wait(); flag.store(true, Ordering::SeqCst); tell(id, s.ok()); done(); }); }
            #[cfg(windows)] { let child = Arc::new(Mutex::new(child)); kids().lock().unwrap().insert(id, Kid { pid, over, input, child: child.clone() }); std::thread::spawn(move || { let s = loop { match child.lock().unwrap().try_wait() { Ok(Some(s)) => break Some(s), Ok(None) => {} Err(_) => break None } std::thread::sleep(Duration::from_millis(15)); }; flag.store(true, Ordering::SeqCst); tell(id, s); done(); }); }
            ok(json!({ "id": id, "pid": pid }))
        }
        "write" => { let k = kids().lock().unwrap(); match k.get(&int(a, "id")).and_then(|k| k.input.as_ref()) { Some(tx) if tx.send(body.to_vec()).is_ok() => ok(json!({})), _ => Err(Fault::new("EPIPE", "write EPIPE")) } }
        "end" => { if let Some(k) = kids().lock().unwrap().get_mut(&int(a, "id")) { k.input = None; } ok(json!({})) }
        "kill" => { let l = kids().lock().unwrap(); let k = l.get(&int(a, "id")).ok_or_else(|| Fault::new("ESRCH", "it is over"))?; if k.over.load(Ordering::SeqCst) { return Err(Fault::new("ESRCH", "it is over")); }
            #[cfg(unix)] { signal(k.pid, int(a, "signal") as i32)?; } #[cfg(windows)] { let _ = k.pid; k.child.lock().unwrap().kill()?; } ok(json!({})) }
        "signal" => { signal(int(a, "pid") as u32, int(a, "signal") as i32)?; ok(json!({})) }
        "run" => {
            let mut c = command(a); c.stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped()); let mut child = start(&mut c)?; let pid = child.id(); if let Some(mut i) = child.stdin.take() { let b = body.to_vec(); std::thread::spawn(move || { let _ = i.write_all(&b); }); }
            let all = |f: Option<Box<dyn Read + Send>>| std::thread::spawn(move || { let mut b = vec![]; if let Some(mut f) = f { let _ = f.read_to_end(&mut b); } b }); let out = all(child.stdout.take().map(|x| Box::new(x) as _)); let err = all(child.stderr.take().map(|x| Box::new(x) as _));
            let end = num(a, "timeout").filter(|t| *t > 0.0).map(|t| Instant::now() + Duration::from_secs_f64(t / 1000.0)); let mut late = false; let s = loop { if let Some(s) = child.try_wait()? { break s; } if !late && end.is_some_and(|e| Instant::now() > e) { late = true; let _ = child.kill(); } std::thread::sleep(Duration::from_millis(2)); };
            let mut o = out.join().unwrap_or_default(); let n = o.len(); o.extend(err.join().unwrap_or_default()); let (code, sig) = ended(s); Ok((json!({ "pid": pid, "code": code, "signal": sig, "out": n, "late": late }), o))
        }
        _ => Err(Fault::new("ENOSYS", format!("proc.{op}"))),
    }
}
fn tell(id: u64, s: Option<ExitStatus>) { kids().lock().unwrap().remove(&id); let (code, sig) = s.map(ended).unwrap_or((Some(-1), None)); hub::engine(json!({ "k": "proc", "id": id, "exit": true, "code": code, "signal": sig })); }
#[cfg(unix)] fn signal(pid: u32, s: i32) -> Result<(), Fault> { if unsafe { libc::kill(pid as i32, s) } != 0 { let e = std::io::Error::last_os_error(); return Err(if e.raw_os_error() == Some(libc::ESRCH) { Fault::new("ESRCH", "no such process") } else { e.into() }); } Ok(()) }
#[cfg(windows)] fn signal(pid: u32, s: i32) -> Result<(), Fault> {
    #[link(name = "kernel32")] extern "system" { fn OpenProcess(a: u32, i: i32, pid: u32) -> isize; fn TerminateProcess(h: isize, c: u32) -> i32; fn CloseHandle(h: isize) -> i32; }
    unsafe { let h = OpenProcess(if s == 0 { 0x1000 } else { 1 }, 0, pid); if h == 0 { return Err(Fault::new("ESRCH", "no such process")); } let good = s == 0 || TerminateProcess(h, 1) != 0; CloseHandle(h); if good { Ok(()) } else { Err(Fault::new("EPERM", "it may not be ended")) } }
}
/// At the end nothing of ours stays: every program we still talk to is told.
pub fn close() { #[cfg(unix)] for k in kids().lock().unwrap().values() { if !k.over.load(Ordering::SeqCst) { unsafe { libc::kill(k.pid as i32, libc::SIGTERM); } } } #[cfg(windows)] for k in kids().lock().unwrap().values() { let _ = k.child.lock().unwrap().kill(); } }
