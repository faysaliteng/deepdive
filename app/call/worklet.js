'use strict';
registerProcessor('call-sound', class extends AudioWorkletProcessor {
  constructor() { super(); this.all = new Float32Array(1600); this.n = 0; }
  process([input]) { const c = input && input[0]; if (c) for (let i = 0; i < c.length; i++) { this.all[this.n++] = c[i]; if (this.n === this.all.length) { this.port.postMessage(this.all); this.all = new Float32Array(1600); this.n = 0; } } return true; }
});
