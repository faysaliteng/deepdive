//! Reads lines of `file<TAB>function<TAB>arguments as JSON` and answers each with what the function gives in the engine of the worker. test/words.test.js compares that with Node.
use std::io::{BufRead, Write};
fn main() {
    std::thread::Builder::new().stack_size(16 << 20).spawn(|| {
        let r = swoopdive_speech::worker::Rules::new().unwrap(); let mut out = std::io::BufWriter::new(std::io::stdout().lock());
        for l in std::io::stdin().lock().lines() { let l = l.unwrap(); let mut p = l.splitn(3, '\t'); let (f, n, a) = (p.next().unwrap(), p.next().unwrap(), p.next().unwrap()); writeln!(out, "{}", r.ask(f, n, a).unwrap_or_else(|e| format!("error: {}", e.replace('\n', " ")))).unwrap(); }
    }).unwrap().join().unwrap();
}
