// Crate opening sounds, made with Web Audio (no files to load): a clunk as the lid pops, a click each time a tile
// passes the line on the reel, and a reveal sting that grows with the prize's rarity. Off when the player turned
// sound off (the "sound" pref, shared with the your-turn chime). Browsers only allow sound after a click, and every
// crate opens (or is watched) from one.
let ctx = null;
const on = () => { try { return localStorage.getItem("sound") !== "0"; } catch { return true; } };
function audio() {
  if (!on()) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  } catch { return null; }
}

// A short burst of white noise through a filter: the body of the clicks and the clunk.
function noise(a, at, dur, { type = "highpass", hz = 2000, q = 1, gain = 0.3 } = {}) {
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  src.buffer = buf;
  f.type = type; f.frequency.value = hz; f.Q.value = q;
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(a.destination);
  src.start(at); src.stop(at + dur);
}
// One note: an oscillator with a fast attack and an exponential fade. bend: the pitch it slides to.
function tone(a, at, hz, dur, { type = "sine", gain = 0.15, bend = null } = {}) {
  const o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(hz, at);
  if (bend) o.frequency.exponentialRampToValueAtTime(bend, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(a.destination);
  o.start(at); o.stop(at + dur + 0.02);
}

// The lid: a low thud and two latch clicks.
export function crateUnlock() {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  noise(a, t, 0.12, { type: "lowpass", hz: 380, gain: 0.5 });
  tone(a, t, 140, 0.14, { type: "triangle", gain: 0.25, bend: 60 });
  noise(a, t + 0.05, 0.025, { hz: 3200, gain: 0.25 });
  noise(a, t + 0.09, 0.02, { hz: 4200, gain: 0.18 });
}

// A tile passing the line: a dry, bright click, a touch different each time so a fast run doesn't buzz.
export function reelTick() {
  const a = audio();
  if (!a) return;
  const t = a.currentTime, p = 1 + (Math.random() - 0.5) * 0.08;
  noise(a, t, 0.018, { type: "bandpass", hz: 3400 * p, q: 1.4, gain: 0.45 });
  tone(a, t, 1900 * p, 0.03, { type: "square", gain: 0.035, bend: 1200 * p });
}

// The prize lands: a bell for a common, climbing chords up to a full fanfare and shimmer for a legendary.
const STING = {
  common: [[784, 0]],
  rare: [[659, 0], [988, 0.09]],
  epic: [[523, 0], [784, 0.08], [1047, 0.16]],
  legendary: [[523, 0], [659, 0.07], [784, 0.14], [1047, 0.21], [1568, 0.3]],
};
export function crateReveal(rarity) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime, notes = STING[rarity] ?? STING.common, big = rarity === "epic" || rarity === "legendary";
  for (const [hz, at] of notes) {
    tone(a, t + at, hz, big ? 1.1 : 0.7, { gain: 0.14 });
    tone(a, t + at, hz * 2, big ? 0.6 : 0.4, { type: "triangle", gain: 0.04 });
  }
  if (big) tone(a, t, 65, 0.9, { type: "sine", gain: 0.22, bend: 98 }); // a low swell under it
  if (rarity === "legendary") for (let i = 0; i < 6; i++) noise(a, t + 0.3 + i * 0.07, 0.25, { type: "bandpass", hz: 6000 + i * 700, q: 6, gain: 0.08 });
}
