//! What goes between the engine (JavaScript in a hidden web view) and Rust: a length, JSON, and bytes behind it.
use serde_json::{json, Value};
use std::io;

pub type Answer = Result<(Value, Vec<u8>), Fault>;

/// A mistake as Node's own code would have it: `code` such as ENOENT, and words.
#[derive(Debug)]
pub struct Fault { pub code: String, pub message: String }
impl Fault { pub fn new(code: &str, message: impl Into<String>) -> Self { Fault { code: code.into(), message: message.into() } } }

/// The name Node gives a mistake of the system.
pub fn code_of(e: &io::Error) -> &'static str {
    use io::ErrorKind::*;
    match e.kind() {
        NotFound => "ENOENT", PermissionDenied => match e.raw_os_error() { Some(1) => "EPERM", _ => "EACCES" }, AlreadyExists => "EEXIST", InvalidInput => "EINVAL", TimedOut => "ETIMEDOUT", BrokenPipe => "EPIPE",
        NotADirectory => "ENOTDIR", IsADirectory => "EISDIR", DirectoryNotEmpty => "ENOTEMPTY", ReadOnlyFilesystem => "EROFS", StorageFull => "ENOSPC", QuotaExceeded => "EDQUOT", CrossesDevices => "EXDEV", ResourceBusy => "EBUSY", ExecutableFileBusy => "ETXTBSY", _ => "EIO",
    }
}
impl From<io::Error> for Fault { fn from(e: io::Error) -> Self { Fault::new(code_of(&e), e.to_string()) } }

pub fn pack(head: &Value, bytes: &[u8]) -> Vec<u8> {
    let h = head.to_string(); let mut out = Vec::with_capacity(4 + h.len() + bytes.len());
    out.extend_from_slice(&(h.len() as u32).to_le_bytes()); out.extend_from_slice(h.as_bytes()); out.extend_from_slice(bytes); out
}
pub fn unpack(b: &[u8]) -> Option<(Value, &[u8])> {
    let n = u32::from_le_bytes(b.get(..4)?.try_into().ok()?) as usize; Some((serde_json::from_slice(b.get(4..4 + n)?).ok()?, &b[4 + n..]))
}
pub fn answer(a: Answer) -> Vec<u8> {
    match a { Ok((v, b)) => pack(&v, &b), Err(f) => pack(&json!({ "!": { "code": f.code, "message": f.message } }), &[]) }
}

pub fn text<'a>(v: &'a Value, k: &str) -> &'a str { v.get(k).and_then(Value::as_str).unwrap_or("") }
pub fn num(v: &Value, k: &str) -> Option<f64> { v.get(k).and_then(Value::as_f64) }
pub fn int(v: &Value, k: &str) -> u64 { num(v, k).unwrap_or(0.0) as u64 }
pub fn yes(v: &Value, k: &str) -> bool { v.get(k).and_then(Value::as_bool).unwrap_or(false) }
