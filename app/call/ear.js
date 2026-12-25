'use strict';
/**
 * Takes up what this computer plays while SwoopDive speaks in a call for the user, brings it to 16 000 samples a second and hands it on to the app. The picture
 * that comes with it is dropped at once. Nothing is kept; the window ends with the call.
 */
let stream = null; let context = null;
window.start = async () => {
  stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: { restrictOwnAudio: true, echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); for (const t of stream.getVideoTracks()) t.stop(); const [track] = stream.getAudioTracks(); if (!track) throw new Error('no sound'); // the system gives none
  context = new AudioContext({ sampleRate: 16000 }); await context.audioWorklet.addModule('worklet.js'); const from = context.createMediaStreamSource(new MediaStream([track])); const to = new AudioWorkletNode(context, 'call-sound', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' }); to.port.onmessage = (e) => window.ear.sound(e.data); from.connect(to); track.onended = () => window.ear.over('the sound of the computer ended'); return true;
};
