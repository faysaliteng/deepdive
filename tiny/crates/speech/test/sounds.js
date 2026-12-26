'use strict';
/** Recordings and models for the tests that need them. SPEECH_MODELS: a folder with silero_vad.int8.onnx, the model that tells voices apart, and quick/, precise/, spot/, talk/ as the app keeps them. */
const fs = require('fs'); const path = require('path'); const M = require('../../../../app/lib/models'); const dir = process.env.SPEECH_MODELS || '';
function wav(f) { const b = fs.readFileSync(f); let i = 12; let rate = 0; for (;;) { const id = b.toString('latin1', i, i + 4); const n = b.readUInt32LE(i + 4); if (id === 'fmt ') rate = b.readUInt32LE(i + 12); if (id === 'data') { const end = Math.min(b.length, i + 8 + n); const s = new Float32Array((end - i - 8) >> 1); for (let k = 0; k < s.length; k++) s[k] = b.readInt16LE(i + 8 + 2 * k) / 32768; if (rate !== 16000) throw new Error(`${f}: ${rate} samples a second`); return s; } i += 8 + n + (n & 1); } }
/** Silence of a room: never quite still, and the same each time. */
function room(n, seed = 1) { let x = seed; const s = new Float32Array(n); for (let i = 0; i < n; i++) { x = (Math.imul(x, 1103515245) + 12345) >>> 0; s[i] = ((x >>> 16) / 65536 - 0.5) * 0.0006; } return s; }
const models = dir ? M.createModels({ dir, fetch }) : null;
const load = (id = 'quick', more = {}) => ({ op: 'load', model: models.config(id, ''), precise: id === 'precise', vad: models.vadFile, platform: 'darwin', lang: '', ...more });
module.exports = { wav, room, models, load, dir, vad: path.join(dir, M.VAD.file) };
