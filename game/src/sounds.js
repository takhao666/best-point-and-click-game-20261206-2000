// Synthesised sound only: no audio files. A tiny WebAudio music-box, clock and
// footsteps kit. Everything is created on the first user gesture, so browsers that
// block autoplay never hear a thing until the player clicks.
let context = null;
let master = null;
let muted = false;
let musicTimer = null;

/** Call on the first pointer or key gesture; safe to call again. */
export function ensureAudio() {
  if (context) {
    if (context.state === 'suspended') void context.resume();
    return;
  }
  try {
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return;
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0.5;
    master.connect(context.destination);
  } catch {
    context = null;
  }
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = value ? 0 : 0.5;
}

function tone(frequency, start, duration, type, volume) {
  if (!context || !master || muted) return;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(master);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.05);
}

function now() {
  return context ? context.currentTime : 0;
}

/** The music box's little waltz, in E major: two bars that loop while the box is open. */
const TUNE = [
  [0.0, 659.25], [0.25, 830.61], [0.5, 987.77], [0.75, 830.61],
  [1.0, 659.25], [1.25, 830.61], [1.5, 1174.66], [1.75, 987.77],
  [2.0, 1046.5], [2.25, 987.77], [2.5, 830.61], [2.75, 659.25],
  [3.0, 830.61], [3.25, 987.77], [3.5, 830.61], [3.75, 659.25],
];

/** Start the music-box loop; harmless to call while it already plays. */
export function startMusicBox() {
  if (!context || musicTimer !== null) return;
  let bar = 0;
  const playBar = () => {
    if (!context || muted) return;
    const base = now() + 0.05;
    for (const [offset, frequency] of TUNE) {
      tone(frequency, base + offset, 1.4, 'sine', 0.10);
      tone(frequency * 2, base + offset, 0.7, 'sine', 0.03);
    }
    bar += 1;
  };
  playBar();
  musicTimer = window.setInterval(playBar, 4000);
}

/** Stop the music-box loop. */
export function stopMusicBox() {
  if (musicTimer !== null) {
    window.clearInterval(musicTimer);
    musicTimer = null;
  }
}

/** One named sound effect. */
export function playSound(name) {
  if (!context || muted) return;
  const t = now();
  switch (name) {
    case 'click':
      tone(1200, t, 0.06, 'triangle', 0.08);
      break;
    case 'talk':
      tone(520, t, 0.09, 'sine', 0.07);
      tone(660, t + 0.08, 0.09, 'sine', 0.05);
      break;
    case 'pickup':
      tone(523.25, t, 0.12, 'sine', 0.12);
      tone(659.25, t + 0.09, 0.12, 'sine', 0.12);
      tone(783.99, t + 0.18, 0.25, 'sine', 0.12);
      break;
    case 'drawer':
      tone(180, t, 0.25, 'triangle', 0.10);
      tone(140, t + 0.15, 0.3, 'triangle', 0.08);
      break;
    case 'cat':
      tone(90, t, 0.5, 'sine', 0.10);
      tone(120, t + 0.1, 0.4, 'sine', 0.06);
      break;
    case 'music':
      startMusicBox();
      break;
    case 'flutter':
      for (let i = 0; i < 6; i += 1) tone(900 + i * 120, t + i * 0.07, 0.08, 'sine', 0.05);
      break;
    case 'tick':
      tone(2000, t, 0.04, 'square', 0.04);
      break;
    case 'chime': {
      stopMusicBox();
      const bells = [523.25, 659.25, 783.99, 1046.5];
      bells.forEach((frequency, i) => {
        tone(frequency, t + i * 0.55, 2.2, 'sine', 0.16);
        tone(frequency / 2, t + i * 0.55, 2.2, 'sine', 0.08);
      });
      break;
    }
    default:
      break;
  }
}
