//! The app's side without the app, for test/app.test.js: questions come in as `{ n, op, a }` and bytes, answers go out as `{ n, v | error }`, what happens on its own as `{ e }`.
use serde_json::{json, Value};
use std::{io::stdout, sync::Arc};
fn main() {
    if std::env::args().nth(1).as_deref() == Some("--speech") { swoopdive_speech::worker::main(std::env::args_os().skip(2)) }
    let me = swoopdive_speech::app::Program { file: std::env::current_exe().unwrap(), args: vec!["--speech".into()] };
    swoopdive_speech::app::start(Arc::new(|v, b| swoopdive_speech::pipe::write(&mut stdout().lock(), &json!({ "e": v }).to_string(), &b).unwrap()), Some(me));
    while let Ok(Some((m, b))) = swoopdive_speech::pipe::read(&mut std::io::stdin().lock()) {
        let m: Value = serde_json::from_str(&m).unwrap(); let (v, b) = match swoopdive_speech::app::call(m["op"].as_str().unwrap(), &m["a"], &b) { Ok((v, b)) => (json!({ "n": m["n"], "v": v }), b), Err((c, e)) => (json!({ "n": m["n"], "code": c, "error": e }), vec![]) };
        swoopdive_speech::pipe::write(&mut stdout().lock(), &v.to_string(), &b).unwrap();
    }
    swoopdive_speech::app::close();
}
