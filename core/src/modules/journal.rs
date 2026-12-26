//! SwoopDive audit journal: one JSON line per look or action, under the host's data folder
//! (AUTOBOT_HOME, default ~/.autobot/swoopdive). It records what was seen (app, element count) and
//! what was done (element, how, where), never typed text or screen pixels. 0700 folder, 0600 file,
//! rotated once at `maxBytes`.
//!
//! Privacy: entries expire — anything older than `ttlDays`
//! is dropped the first time the journal is touched in a process, and once an hour from then on (`ttlDays` may be a function,
//! when the user can change it) — and a host may pass a `cipher`
//! (`{ encrypt(text) → text, decrypt(text) → text }`, e.g. the OS keychain-backed string encryption) so the
//! lines rest encrypted on disk. Without a cipher the lines are plain JSON.
// needs: fs, os, path, ./home
use crate::js::*;

// line 18: defaultDir
// line 20: createJournal

pub fn exports() -> Value {
    obj! {
        // "createJournal" => function,
        // "defaultDir" => function,
    }
}
