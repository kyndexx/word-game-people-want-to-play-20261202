let ctx = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function setMuted(next) {
  muted = next;
}

function context() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, when, dur, type, gain) {
  const ac = context();
  if (!ac || muted) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(gain, when);
  amp.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  osc.connect(amp);
  amp.connect(ac.destination);
  osc.start(when);
  osc.stop(when + dur + 0.02);
}

export function unlockAudio() {
  context();
}

export function playPlant() {
  const ac = context();
  if (!ac) return;
  tone(620, ac.currentTime, 0.07, "sine", 0.035);
}

export function playUproot() {
  const ac = context();
  if (!ac) return;
  tone(340, ac.currentTime, 0.06, "sine", 0.03);
}

export function playSpliceChord() {
  const ac = context();
  if (!ac) return;
  const t = ac.currentTime;
  tone(523.25, t, 0.16, "triangle", 0.04);
  tone(659.25, t + 0.05, 0.18, "triangle", 0.035);
  tone(783.99, t + 0.1, 0.22, "triangle", 0.03);
}

export function playBloom() {
  const ac = context();
  if (!ac) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, i) => tone(freq, ac.currentTime + i * 0.09, 0.24, "triangle", 0.04));
}

export function playWither() {
  const ac = context();
  if (!ac) return;
  const notes = [392, 311, 233];
  notes.forEach((freq, i) => tone(freq, ac.currentTime + i * 0.1, 0.2, "sine", 0.04));
}

export function playWarn() {
  const ac = context();
  if (!ac) return;
  tone(196, ac.currentTime, 0.14, "square", 0.02);
}
