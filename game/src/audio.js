// All sound is synthesized with WebAudio — no audio files, no network.
// A soft drone under the maze, chimes for embers and keys, a low
// thud for locked doors, and a small fanfare at the portal.
export function createAudio() {
  let ctx = null;
  let master = null;
  let droneNodes = null;
  const audio = { muted: false, ready: false };

  function ensureContext() {
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume();
      return true;
    }
    if (typeof window === "undefined") return false;
    const Factory = window.AudioContext || window.webkitAudioContext;
    if (!Factory) return false;
    ctx = new Factory();
    master = ctx.createGain();
    master.gain.value = audio.muted ? 0 : 0.5;
    master.connect(ctx.destination);
    audio.ready = true;
    return true;
  }

  function tone(freq, seconds, type, volume, slideTo, delay) {
    if (!ensureContext()) return;
    const start = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume || 0.16, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  audio.unlock = function unlockAudio() {
    if (ensureContext() && !droneNodes) startDrone();
  };

  function startDrone() {
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 73.4;
    osc2.type = "triangle";
    osc2.frequency.value = 110.2;
    gain.gain.value = 0.035;
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 0.016;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(master);
    osc.start();
    osc2.start();
    lfo.start();
    droneNodes = { osc, osc2, gain };
  }

  audio.toggleMute = function toggleMute() {
    audio.muted = !audio.muted;
    if (master) master.gain.value = audio.muted ? 0 : 0.5;
    return audio.muted;
  };

  audio.playStep = function playStep() { tone(190, 0.06, "triangle", 0.035, 140); };
  audio.playBump = function playBump() { tone(96, 0.09, "square", 0.05, 70); };
  audio.playLocked = function playLocked() {
    tone(140, 0.12, "square", 0.09, 90);
    tone(92, 0.16, "square", 0.08, 64, 0.09);
  };
  audio.playEmber = function playEmber() {
    tone(880, 0.22, "sine", 0.14, 1318);
    tone(1760, 0.3, "sine", 0.06, 2093, 0.05);
  };
  audio.playKey = function playKey() {
    tone(659, 0.16, "triangle", 0.13);
    tone(988, 0.24, "triangle", 0.13, null, 0.1);
  };
  audio.playDoor = function playDoor() {
    tone(220, 0.4, "sawtooth", 0.05, 330);
    tone(523, 0.3, "triangle", 0.1, null, 0.18);
  };
  audio.playWispHit = function playWispHit() {
    tone(620, 0.45, "sawtooth", 0.12, 130);
    tone(311, 0.5, "square", 0.06, 98, 0.04);
  };
  audio.playWispNear = function playWispNear() { tone(1175, 0.18, "sine", 0.035, 1568); };
  audio.playPortal = function playPortal() {
    const notes = [523, 659, 784, 1047, 1319];
    notes.forEach((freq, i) => tone(freq, 0.42, "triangle", 0.14, null, i * 0.11));
  };
  audio.playDarkOut = function playDarkOut() { tone(392, 0.9, "sine", 0.14, 65); };
  return audio;
}
