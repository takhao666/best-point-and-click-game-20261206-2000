// Boot and the one loop: input is read every frame, Wren walks and the world advances
// in fixed 1/60 s steps, and the renderer paints what is there. The game moves between
// two screens: title and play (the ending is a panel over play).
//
// ?shot=cover|talk|music|ending (with &seed=N) stages that scene instead of running
// the loop, paints it twice and sets window.__shotReady for a screenshot.
// ?seed=N fixes the ambient motion. window.__game exposes the state for testing.
import { STEP, WREN, HOTSPOTS } from './config.js';
import { createState, dialogueActive, advanceDialogue } from './state.js';
import { activateHotspot, hotspotShape, hotspotVisible } from './story.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY } from './render.js';
import { createInput } from './input.js';
import { ensureAudio, playSound, setMuted, startMusicBox, stopMusicBox } from './sounds.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261206;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createState();
const renderer = createRenderer(canvas);

let screen = SCREEN_TITLE;
let time = seed % 1000;
let last = performance.now();
let accumulator = 0;

function announce(message) {
  status.textContent = message;
}

/** Wren walks to a floor x, then `after` runs when she arrives. */
function walkTo(x, after) {
  const wren = state.wren;
  wren.targetX = x;
  wren.walking = true;
  wren.face = x >= wren.x ? 1 : -1;
  state.pending = after ? { after } : null;
}

function act(hotspot) {
  state.clicks += 1;
  ensureAudio();
  if (dialogueActive(state)) {
    advanceDialogue(state);
    return;
  }
  walkTo(hotspot.standX, () => {
    const sound = activateHotspot(state, hotspot.id);
    if (sound) playSound(sound);
    if (sound === 'music' && state.boxOpen) startMusicBox();
    if (state.won) {
      state.finishedSeconds = (performance.now() - state.startedAt) / 1000;
      saveBest(state.finishedSeconds);
    }
  });
  playSound('click');
}

function readBest() {
  try {
    return Number.parseFloat(window.localStorage.getItem('brass-cuckoo.best-seconds') ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    const best = readBest();
    if (!best || value < best) window.localStorage.setItem('brass-cuckoo.best-seconds', String(value));
    state.bestSeconds = readBest();
  } catch {
    state.bestSeconds = 0;
  }
}

state.bestSeconds = readBest();

const input = createInput(canvas, renderer.toLogical, {
  state: () => state,
  screen: () => screen,
  begin: () => {
    ensureAudio();
    screen = SCREEN_PLAY;
    state.startedAt = performance.now();
    announce('The Brass Cuckoo. Two minutes to midnight.');
    playSound('talk');
  },
  restart: () => {
    const fresh = createState();
    Object.assign(state, fresh);
    state.bestSeconds = readBest();
    stopMusicBox();
    screen = SCREEN_PLAY;
    state.startedAt = performance.now();
    announce('A new night. Two minutes to midnight.');
  },
  act,
  walkTo: (x) => {
    state.clicks += 1;
    ensureAudio();
    walkTo(x, null);
    playSound('click');
  },
  sound: (name) => playSound(name),
  toggleMute: () => {
    state.muted = !state.muted;
    setMuted(state.muted);
    announce(state.muted ? 'Muted.' : 'Sound on.');
  },
});

/** One fixed step: Wren walks, the cuckoo flies, the dialogue types out. */
function step() {
  const wren = state.wren;
  if (wren.walking && wren.targetX !== null) {
    const dx = wren.targetX - wren.x;
    const move = WREN.speed * STEP;
    if (Math.abs(dx) <= move) {
      wren.x = wren.targetX;
      wren.walking = false;
      wren.targetX = null;
      const pending = state.pending;
      state.pending = null;
      if (pending) pending.after();
    } else {
      wren.x += Math.sign(dx) * move;
      wren.face = Math.sign(dx);
    }
  }
  if (state.cuckooPerch === 'flying') {
    state.cuckooFlight += STEP / 1.2;
    if (state.cuckooFlight >= 1) {
      state.cuckooFlight = 1;
      state.cuckooPerch = 'box';
    }
  }
  const line = state.dialogue[state.dialogueIndex];
  if (line && !state.dialogueDone) {
    state.dialogueShown = Math.min(line.text.length, state.dialogueShown + STEP * 55);
    if (state.dialogueShown >= line.text.length) state.dialogueDone = true;
  }
  time += STEP;
}

function frame(now) {
  requestAnimationFrame(frame);
  accumulator += Math.min((now - last) / 1000, 0.25);
  last = now;
  if (screen === SCREEN_PLAY) {
    while (accumulator >= STEP) {
      step();
      accumulator -= STEP;
    }
  } else {
    accumulator = 0;
    time += 1 / 60;
  }
  const hover = screen === SCREEN_PLAY && !dialogueActive(state) ? input.hover : null;
  renderer.draw(state, screen, {
    hover,
    hoverItem: input.hoverItem,
    mouse: input.mouse,
    verb: screen === SCREEN_PLAY && !dialogueActive(state) ? input.verb() : null,
    time,
  });
}

function runShot(name) {
  screen = stageShot(name, state);
  state.startedAt = performance.now();
  let painted = 0;
  function paint() {
    step();
    step();
    renderer.draw(state, screen, { hover: null, hoverItem: null, mouse: null, verb: null, time: 3.2 });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

// For play-testing and screenshots: the live state, and the hotspot table.
window.__game = state;
window.__hotspots = () => HOTSPOTS.filter((entry) => hotspotVisible(state, entry.id)).map((entry) => {
  const shape = hotspotShape(state, entry);
  return {
    id: entry.id,
    label: entry.label,
    x: shape.shape === 'circle' ? shape.x : shape.x + shape.w / 2,
    y: shape.shape === 'circle' ? shape.y : shape.y + shape.h / 2,
  };
});

if (shot) runShot(shot);
else {
  announce('The Brass Cuckoo. Click anywhere to begin.');
  requestAnimationFrame(frame);
}
