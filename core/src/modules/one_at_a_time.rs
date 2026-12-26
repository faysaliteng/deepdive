//! One computer has one mouse. Whoever starts SwoopDive (its app, Claude, a script), only one job works at a time: the
//! second one waits a moment and is then told so, instead of typing into the first one's window. A small file in the
//! user's own temporary folder says who has the turn; one left behind by a process that is gone counts for nothing.
//! The number of a process is no proof: after a crash or a power cut the system gives it to another program. So whoever
//! has the turn touches the file every two seconds, and one that nobody touches any more is left behind.
// needs: fs, os, path
use crate::js::*;

pub const BEAT: f64 = 2000.0;
pub const COLD: f64 = 30000.0;
pub const SEEN: f64 = 4500.0;

// line 23: async takeTurn

pub fn exports() -> Value {
    obj! {
        // "takeTurn" => function,
    }
}
