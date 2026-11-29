// Tiny Web Audio sound kit: short tones made at run time, so the game stays a handful of text files.
// The context is created on the first user gesture, as browsers require; if audio is unavailable
// the game simply plays on in silence.
let context = null;
let master = null;

function ensure() {
  if (context) return context;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  try {
    context = new Ctx();
    master = context.createGain();
    master.gain.value = 0.12;
    master.connect(context.destination);
  } catch {
    context = null;
  }
  return context;
}

/** Play one note: `shape` is the oscillator wave, `from`/`to` the pitch glide, `time` the length. */
function tone(shape, from, to, time, delay = 0) {
  const ctx = ensure();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = shape;
  osc.frequency.setValueAtTime(from, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), now + time);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(1, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + time);
  osc.connect(gain);
  gain.connect(master);
  osc.start(now);
  osc.stop(now + time + 0.02);
}

export const SOUND = {
  start() { tone('triangle', 330, 660, 0.18); },
  corn() { tone('sine', 880, 1320, 0.12); tone('sine', 1320, 1760, 0.1, 0.07); },
  hit() { tone('sawtooth', 220, 70, 0.26); },
  over() { tone('sawtooth', 400, 60, 0.6); },
  escape() { tone('triangle', 440, 880, 0.2); tone('triangle', 660, 1320, 0.3, 0.14); },
};
