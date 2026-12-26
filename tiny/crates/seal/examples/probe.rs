//! For the tests, as a program of its own: `probe <name> <folder> state|seal|open`, the text on the standard input, one line of JSON as the answer.
//! Only for names of the tests, and on the Mac it goes no further than to where macOS would ask the user.
use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::json;
use std::io::Read;
use swoopdive_seal::Seal;

fn main() {
    let a: Vec<String> = std::env::args().filter(|a| !a.starts_with("--")).collect(); assert!(a.len() == 4 && a[1].starts_with("Seal Probe"), "probe \"Seal Probe …\" <folder> state|seal|open");
    let s = Seal::new(&a[1], &a[2]); let state = s.state(); let mut b = vec![]; if a[3] != "state" { std::io::stdin().read_to_end(&mut b).unwrap(); }
    let r = if cfg!(target_os = "macos") && state == "asks" { Err("asks".to_string()) } else { match a[3].as_str() { "seal" => s.seal(&b).map_err(|f| f.code.into()), "open" => STANDARD.decode(b.trim_ascii()).map_err(|_| "base64".to_string()).and_then(|b| s.open(&b).map(|p| p.to_vec()).map_err(|f| f.code.into())), _ => Ok(vec![]) } };
    println!("{}", match r { Ok(b) => json!({ "ok": true, "state": state, "store": s.store(), "b": STANDARD.encode(b) }), Err(code) => json!({ "ok": false, "state": state, "store": s.store(), "code": code }) });
}
