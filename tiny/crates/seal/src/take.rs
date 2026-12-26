pub struct Report;
impl Report { pub fn json(&self) -> serde_json::Value { serde_json::Value::Null } }
use std::path::Path; use std::io; use crate::{Seal, Fault};
pub fn take_over(_f: &Path, _t: &Path) -> io::Result<Report> { Ok(Report) }
pub fn take_over_again(_f: &Path, _t: &Path) -> io::Result<Report> { Ok(Report) }
pub fn go_back(_f: &Path, _t: &Path, _s: &Seal) -> io::Result<Report> { Ok(Report) }
pub fn settle(_f: &Path, _s: &Seal) -> Result<usize, Fault> { Ok(0) }
