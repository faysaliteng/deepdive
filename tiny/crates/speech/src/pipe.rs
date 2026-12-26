//! What goes between the app and the process that hears and speaks: a length, then a message as in tiny/src/wire.rs (length of the JSON, JSON, bytes behind it).
//! The message is the one that Electron's utilityProcess carried. Sound is 32-bit floats, little end first, and lies behind the JSON; where it belongs stands `{"$bin":["f32",at,bytes]}`,
//! as in tiny/js/bridge.js: the whole message in, `samples` out. The app hands both on as they are.
use std::io::{self, Read, Write};

/// More than this is no message of ours: the longest is a sentence of a natural voice, some megabytes.
pub const MOST: usize = 256 << 20;

pub fn write(to: &mut impl Write, json: &str, bytes: &[u8]) -> io::Result<()> {
    let mut out = Vec::with_capacity(8 + json.len() + bytes.len());
    out.extend_from_slice(&((4 + json.len() + bytes.len()) as u32).to_le_bytes()); out.extend_from_slice(&(json.len() as u32).to_le_bytes());
    out.extend_from_slice(json.as_bytes()); out.extend_from_slice(bytes); to.write_all(&out)?; to.flush()
}
/// The next message; None at the end of the pipe.
pub fn read(from: &mut impl Read) -> io::Result<Option<(String, Vec<u8>)>> {
    let mut n = [0u8; 4]; if let Err(e) = from.read_exact(&mut n) { return if e.kind() == io::ErrorKind::UnexpectedEof { Ok(None) } else { Err(e) }; }
    let bad = || io::Error::new(io::ErrorKind::InvalidData, "not a message"); let all = u32::from_le_bytes(n) as usize; if !(4..=MOST).contains(&all) { return Err(bad()); }
    let mut b = vec![0u8; all]; from.read_exact(&mut b)?; let head = u32::from_le_bytes([b[0], b[1], b[2], b[3]]) as usize; if head > all - 4 { return Err(bad()); }
    let bytes = b.split_off(4 + head); b.drain(..4); Ok(Some((String::from_utf8(b).map_err(|_| bad())?, bytes)))
}
pub fn floats(b: &[u8]) -> Vec<f32> { b.chunks_exact(4).map(|x| f32::from_le_bytes([x[0], x[1], x[2], x[3]])).collect() }
pub fn bytes(f: &[f32]) -> Vec<u8> { f.iter().flat_map(|x| x.to_le_bytes()).collect() }
