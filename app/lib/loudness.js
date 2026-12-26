'use strict';
/**
 * How loud the microphone is right now, from 0 to 1, for the wave on the voice button: what it hears and nothing made up. The room's own noise is found by itself and counts as silence, so in a
 * quiet moment the wave lies still. Nothing of the sound is kept, only the last number.
 */
const EVERY = 60; const LEAST = -56; const SPAN = 32; const OVER = 7; // in milliseconds and decibels: from 7 above the noise of the room, the next 32 are the way from still to full
function createLoudness({ now = Date.now } = {}) {
  let noise = null; let top = 0; let at = 0; let told = 0;
  return {
    /** The level, or null when the last one was told only a moment ago. */
    hear(samples) {
      let sum = 0; for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i]; const db = Math.max(-90, 10 * Math.log10(sum / (samples.length || 1) || 1e-9)); const t = now(); const gone = at ? Math.min(1000, t - at) / 1000 : 0; at = t;
      noise = noise === null ? Math.min(db, -45) : db < noise ? noise + (db - noise) * 0.5 : Math.min(db, noise + 1.5 * gone, -30); // down at once, up slowly: a sentence has its pauses
      top = Math.max(top, Math.min(1, Math.max(0, (db - Math.max(LEAST, noise + OVER)) / SPAN))); if (t - told < EVERY) return null; told = t; const l = top; top = 0; return Math.round(l * 100) / 100;
    },
    /** Listening is over; the noise of the room stays known. */
    rest() { top = 0; told = 0; at = 0; },
  };
}
module.exports = { createLoudness };
