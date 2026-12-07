// Drawing only: the game's state in, pixels out. The painted workshop backdrop is
// rendered once to an offscreen canvas; each frame paints the backdrop, then the
// living things (cuckoo, cat, Bram, Wren, moth), then the dialogue and inventory.
// The 1280x720 playfield is scaled to fit the window and centred.
import { FIELD, FLOOR_Y, PALETTE, FONT, UI_FONT, HOTSPOTS } from './config.js';
import { currentLine, dialogueActive, objective, ITEM_KEY, ITEM_MOTH } from './state.js';
import { hotspotShape } from './story.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';

/** Deterministic random for the painted texture, so every load looks the same. */
function mulberry32(seed) {
  let value = seed;
  return function random() {
    value |= 0;
    value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundRect(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

function wrapText(context, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (context.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const backdrop = document.createElement('canvas');
  backdrop.width = FIELD.width;
  backdrop.height = FIELD.height;
  paintBackdrop(backdrop.getContext('2d'));

  // Dust motes drifting in the lamplight, seeded so screenshots are repeatable.
  const motes = [];
  const random = mulberry32(20261206);
  for (let i = 0; i < 46; i += 1) {
    motes.push({
      x: random() * FIELD.width,
      y: random() * 560,
      r: 0.8 + random() * 1.8,
      speed: 4 + random() * 9,
      phase: random() * Math.PI * 2,
    });
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) * (canvas.width / rect.width) - view.x) / view.scale,
      y: ((clientY - rect.top) * (canvas.height / rect.height) - view.y) / view.scale,
    };
  }

  function text(value, x, y, size, color, align, font = FONT) {
    context.font = `${size}px ${font}`;
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  // ---- the living things ----

  function drawCuckoo(state, time) {
    let x = 640;
    let y = 34;
    if (state.cuckooPerch === 'box') {
      x = 1056;
      y = 344;
    } else if (state.cuckooPerch === 'flying') {
      const t = Math.min(1, state.cuckooFlight);
      x = 640 + (1056 - 640) * t;
      y = 34 + (344 - 34) * t - Math.sin(t * Math.PI) * 150;
    } else if (state.cuckooPerch === 'home') {
      // She sits in her little door in the clock face, just her head and beak out.
      x = 640;
      y = 150;
    }
    const bob = state.cuckooPerch === 'clock' ? Math.sin(time * 2.2) * 2 : 0;
    const flap = state.cuckooPerch === 'flying' ? Math.sin(time * 26) * 14 : Math.sin(time * 2.2) * 3;
    context.save();
    context.translate(x, y + bob);
    if (state.cuckooPerch === 'home') {
      // Head only, peeking from the clock's little door.
      context.fillStyle = PALETTE.brassDark;
      context.beginPath();
      context.arc(0, 0, 16, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.brass;
      context.beginPath();
      context.arc(0, -2, 13, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#2a1a12';
      context.beginPath();
      context.arc(5, -5, 2.4, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.brassDark;
      context.beginPath();
      context.moveTo(12, -2);
      context.lineTo(24, 1);
      context.lineTo(12, 5);
      context.closePath();
      context.fill();
      context.restore();
      return;
    }
    // Tail.
    context.fillStyle = PALETTE.brassDark;
    context.beginPath();
    context.moveTo(-14, 6);
    context.lineTo(-30, 16);
    context.lineTo(-12, 18);
    context.closePath();
    context.fill();
    // Wings.
    context.fillStyle = PALETTE.brassDark;
    context.beginPath();
    context.ellipse(-4, -2 + flap * 0.4, 16, Math.max(1, 8 + flap), -0.5, 0, Math.PI * 2);
    context.fill();
    // Body: a brass teardrop.
    const body = context.createLinearGradient(0, -18, 0, 14);
    body.addColorStop(0, '#f2c94c');
    body.addColorStop(1, PALETTE.brassDark);
    context.fillStyle = body;
    context.beginPath();
    context.ellipse(0, 0, 15, 17, 0, 0, Math.PI * 2);
    context.fill();
    // Head, eye, beak.
    context.fillStyle = '#f2c94c';
    context.beginPath();
    context.arc(8, -14, 9, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#2a1a12';
    context.beginPath();
    context.arc(11, -16, 2.2, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.brassDark;
    context.beginPath();
    context.moveTo(16, -14);
    context.lineTo(26, -11);
    context.lineTo(16, -9);
    context.closePath();
    context.fill();
    // Little crown of three brass pins.
    context.strokeStyle = PALETTE.brassDark;
    context.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      context.beginPath();
      context.moveTo(8 + i * 5, -22);
      context.lineTo(8 + i * 6, -29);
      context.stroke();
    }
    context.restore();
  }

  function drawMoth(state, time, where) {
    let x = 268;
    let y = 316;
    let glow = 0.35;
    if (where === 'box') {
      x = 1030;
      y = 356;
      glow = 0.9;
    } else if (where === 'inventory') {
      return; // The inventory strip draws its own moth icon.
    }
    const flutter = Math.sin(time * 9) * 0.25;
    context.save();
    context.translate(x, y);
    // Glow halo.
    const halo = context.createRadialGradient(0, 0, 2, 0, 0, 34);
    halo.addColorStop(0, `rgba(233, 228, 245, ${0.55 * glow})`);
    halo.addColorStop(1, 'rgba(233, 228, 245, 0)');
    context.fillStyle = halo;
    context.beginPath();
    context.arc(0, 0, 34, 0, Math.PI * 2);
    context.fill();
    // Wings: two pale fans held up and out, not flat — a moth, not a moustache.
    context.fillStyle = PALETTE.mothWing;
    context.save();
    context.rotate(-0.85 - flutter);
    context.beginPath();
    context.ellipse(-5, -9, 7, 12, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
    context.save();
    context.rotate(0.85 + flutter);
    context.beginPath();
    context.ellipse(5, -9, 7, 12, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // Lower wings, smaller.
    context.fillStyle = 'rgba(233, 228, 245, 0.85)';
    context.beginPath();
    context.ellipse(-8, 3, 6, 5, -0.5, 0, Math.PI * 2);
    context.ellipse(8, 3, 6, 5, 0.5, 0, Math.PI * 2);
    context.fill();
    // Body and antennae.
    context.fillStyle = '#6b5a8a';
    context.beginPath();
    context.ellipse(0, 2, 3.5, 8, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#6b5a8a';
    context.lineWidth = 1.4;
    context.beginPath();
    context.moveTo(-2, -5);
    context.quadraticCurveTo(-7, -14, -11, -12);
    context.moveTo(2, -5);
    context.quadraticCurveTo(7, -14, 11, -12);
    context.stroke();
    context.restore();
  }

  function drawCat(state, time) {
    const onRug = state.catMoved;
    const x = onRug ? 530 : 880;
    const y = onRug ? 606 : 470;
    const tail = Math.sin(time * 1.4) * 6;
    context.save();
    context.translate(x, y);
    // Tail.
    context.strokeStyle = PALETTE.catOrange;
    context.lineWidth = 9;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(-42, 4);
    context.quadraticCurveTo(-62, -6 + tail, -52, -20 + tail);
    context.stroke();
    // Curled body.
    const body = context.createLinearGradient(0, -22, 0, 12);
    body.addColorStop(0, '#e08a3a');
    body.addColorStop(1, '#b45a1a');
    context.fillStyle = body;
    context.beginPath();
    context.ellipse(0, 0, 46, 20, 0, 0, Math.PI * 2);
    context.fill();
    // Stripes.
    context.strokeStyle = 'rgba(120, 60, 10, 0.5)';
    context.lineWidth = 3;
    for (let i = -2; i <= 2; i += 1) {
      context.beginPath();
      context.moveTo(i * 14, -16);
      context.lineTo(i * 14 + 4, -6);
      context.stroke();
    }
    // Head, ears, closed eye.
    context.fillStyle = '#e08a3a';
    context.beginPath();
    context.arc(38, -12, 15, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.moveTo(28, -22);
    context.lineTo(32, -32);
    context.lineTo(38, -23);
    context.closePath();
    context.moveTo(42, -24);
    context.lineTo(48, -33);
    context.lineTo(52, -23);
    context.closePath();
    context.fill();
    context.strokeStyle = '#5a2c08';
    context.lineWidth = 1.6;
    context.beginPath();
    context.arc(42, -12, 4, Math.PI * 0.15, Math.PI * 0.85);
    context.stroke();
    // Sleeping "z".
    if (!onRug || Math.sin(time * 0.8) > -0.2) {
      context.fillStyle = 'rgba(243, 234, 214, 0.85)';
      context.font = 'bold 15px Georgia, serif';
      context.textAlign = 'left';
      const z = Math.sin(time * 0.8) * 6;
      context.fillText('z', 58, -30 + z);
      context.fillText('z', 68, -42 + z);
    }
    context.restore();
  }

  function drawBram(time) {
    const sway = Math.sin(time * 0.9) * 2;
    const x = 764 + sway;
    const y = FLOOR_Y;
    context.save();
    context.translate(x, y);
    // Lantern glow in his left hand.
    const glow = context.createRadialGradient(-58, -180, 4, -58, -180, 90);
    glow.addColorStop(0, 'rgba(242, 201, 76, 0.28)');
    glow.addColorStop(1, 'rgba(242, 201, 76, 0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(-58, -180, 90, 0, Math.PI * 2);
    context.fill();
    // Long coat.
    context.fillStyle = PALETTE.bramCoat;
    context.beginPath();
    context.moveTo(-26, -196);
    context.quadraticCurveTo(-34, -120, -30, 0);
    context.lineTo(30, 0);
    context.quadraticCurveTo(34, -120, 26, -196);
    context.closePath();
    context.fill();
    // Coat trim and buttons.
    context.strokeStyle = 'rgba(217, 164, 65, 0.7)';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, -190);
    context.lineTo(0, -8);
    context.stroke();
    context.fillStyle = PALETTE.brass;
    for (let i = 0; i < 4; i += 1) {
      context.beginPath();
      context.arc(0, -160 + i * 36, 3, 0, Math.PI * 2);
      context.fill();
    }
    // Arms: one holds the lantern out.
    context.strokeStyle = PALETTE.bramCoat;
    context.lineWidth = 13;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(-22, -180);
    context.quadraticCurveTo(-44, -160, -56, -168);
    context.stroke();
    context.beginPath();
    context.moveTo(22, -180);
    context.quadraticCurveTo(34, -140, 26, -110);
    context.stroke();
    // Lantern.
    context.fillStyle = '#2a1a12';
    context.fillRect(-66, -196, 18, 26);
    context.fillStyle = '#f2c94c';
    context.fillRect(-63, -192, 12, 18);
    context.fillStyle = '#2a1a12';
    context.fillRect(-68, -200, 22, 5);
    // Head and cap.
    context.fillStyle = '#d9a583';
    context.beginPath();
    context.arc(0, -222, 21, 0, Math.PI * 2);
    context.fill();
    // White beard.
    context.fillStyle = PALETTE.bramBeard;
    context.beginPath();
    context.moveTo(-18, -214);
    context.quadraticCurveTo(-16, -176, 0, -168);
    context.quadraticCurveTo(16, -176, 18, -214);
    context.quadraticCurveTo(0, -204, -18, -214);
    context.closePath();
    context.fill();
    // Spectacles.
    context.strokeStyle = '#2a1a12';
    context.lineWidth = 1.6;
    context.beginPath();
    context.arc(-8, -224, 6, 0, Math.PI * 2);
    context.arc(8, -224, 6, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(-2, -224);
    context.lineTo(2, -224);
    context.stroke();
    // Cap.
    context.fillStyle = '#3a2c22';
    context.beginPath();
    context.arc(0, -236, 20, Math.PI, 0);
    context.fill();
    context.fillRect(-21, -238, 42, 6);
    context.restore();
  }

  function drawWren(state, time) {
    const wren = state.wren;
    const bob = wren.walking ? Math.abs(Math.sin(time * 11)) * 4 : Math.sin(time * 1.6) * 1.2;
    const legSwing = wren.walking ? Math.sin(time * 11) * 10 : 0;
    const x = wren.x;
    const y = wren.y - bob;
    context.save();
    context.translate(x, y);
    context.scale(wren.face, 1);
    // Legs.
    context.strokeStyle = '#3a2c22';
    context.lineWidth = 6;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(-4, -34);
    context.lineTo(-4 + legSwing, 0);
    context.moveTo(4, -34);
    context.lineTo(4 - legSwing, 0);
    context.stroke();
    // Tunic.
    context.fillStyle = PALETTE.wrenTunic;
    context.beginPath();
    context.moveTo(-13, -72);
    context.quadraticCurveTo(-16, -40, -12, -32);
    context.lineTo(12, -32);
    context.quadraticCurveTo(16, -40, 13, -72);
    context.closePath();
    context.fill();
    // Belt.
    context.fillStyle = PALETTE.brass;
    context.fillRect(-12, -40, 24, 4);
    // Red scarf: the silhouette that reads at a glance.
    context.fillStyle = PALETTE.wrenScarf;
    context.beginPath();
    context.moveTo(-12, -74);
    context.quadraticCurveTo(0, -66, 12, -74);
    context.lineTo(10, -64);
    context.quadraticCurveTo(0, -58, -10, -64);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(6, -66);
    context.quadraticCurveTo(20, -58, 16, -44 + Math.sin(time * 3) * 3);
    context.lineTo(10, -46);
    context.quadraticCurveTo(12, -58, 2, -62);
    context.closePath();
    context.fill();
    // Head, hair bun, cap.
    context.fillStyle = '#e8b48c';
    context.beginPath();
    context.arc(0, -82, 12, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#4a2c17';
    context.beginPath();
    context.arc(-3, -86, 11, Math.PI * 0.9, Math.PI * 1.9);
    context.fill();
    context.beginPath();
    context.arc(-11, -92, 5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.wrenScarf;
    context.beginPath();
    context.arc(0, -90, 12, Math.PI * 1.05, Math.PI * 1.95);
    context.fill();
    context.restore();
  }

  function drawMusicBox(state, time) {
    const x = 1056;
    const y = 440;
    context.save();
    context.translate(x, y);
    // Body.
    const body = context.createLinearGradient(0, -58, 0, 0);
    body.addColorStop(0, '#4a1e2e');
    body.addColorStop(1, '#2a1018');
    context.fillStyle = body;
    roundRect(context, -78, -58, 156, 58, 6);
    context.fill();
    context.strokeStyle = PALETTE.brass;
    context.lineWidth = 2;
    roundRect(context, -78, -58, 156, 58, 6);
    context.stroke();
    // Lid: closed, or open and leaning back on its hinge.
    if (state.boxOpen) {
      context.save();
      context.translate(-72, -56);
      context.rotate(-1.15);
      context.fillStyle = '#3a1622';
      roundRect(context, 0, -9, 104, 18, 5);
      context.fill();
      context.strokeStyle = PALETTE.brass;
      context.lineWidth = 2;
      roundRect(context, 0, -9, 104, 18, 5);
      context.stroke();
      context.fillStyle = PALETTE.brass;
      context.fillRect(0, -4, 104, 2);
      context.restore();
      // The little brass cylinder and keys, turning.
      context.fillStyle = PALETTE.brass;
      context.fillRect(-40, -52, 80, 10);
      for (let i = 0; i < 9; i += 1) {
        const lift = Math.sin(time * 6 + i * 1.3) * 2;
        context.fillRect(-36 + i * 9, -62 + lift, 5, 10);
      }
    } else {
      context.fillStyle = '#3a1622';
      roundRect(context, -78, -66, 156, 12, 4);
      context.fill();
      context.strokeStyle = PALETTE.brass;
      roundRect(context, -78, -66, 156, 12, 4);
      context.stroke();
      // Moth-shaped keyhole.
      context.fillStyle = PALETTE.brass;
      context.beginPath();
      context.arc(0, -52, 4, 0, Math.PI * 2);
      context.fill();
      context.fillRect(-2, -50, 4, 8);
    }
    context.restore();
  }

  function drawDrawer(state) {
    const x = 885;
    const y = 560;
    context.save();
    context.translate(x, y);
    context.fillStyle = PALETTE.cabinet;
    roundRect(context, -85, -60, 170, 120, 6);
    context.fill();
    context.strokeStyle = '#2a1a10';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-85, -8);
    context.lineTo(85, -8);
    context.stroke();
    // The drawer front, pulled open when the cat has moved.
    if (state.drawerOpen) {
      context.fillStyle = '#241408';
      context.fillRect(-65, -56, 130, 44);
      context.fillStyle = '#5b3a1e';
      context.fillRect(-65, -14, 130, 12);
      if (!state.hasKey) {
        // The brass key, waiting in the drawer.
        context.save();
        context.translate(0, -34);
        context.rotate(-0.5);
        context.strokeStyle = PALETTE.brass;
        context.lineWidth = 3.4;
        context.beginPath();
        context.arc(-8, 0, 6, 0, Math.PI * 2);
        context.stroke();
        context.beginPath();
        context.moveTo(-2, 0);
        context.lineTo(14, 0);
        context.moveTo(10, 0);
        context.lineTo(10, 5);
        context.moveTo(14, 0);
        context.lineTo(14, 5);
        context.stroke();
        context.restore();
      }
    } else {
      context.fillStyle = '#5b3a1e';
      roundRect(context, -65, -52, 130, 44, 4);
      context.fill();
      context.fillStyle = PALETTE.brass;
      context.beginPath();
      context.arc(0, -30, 5, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function drawClock(state, time) {
    const cx = 640;
    const cy = 168;
    // Pendulum behind the face, swinging.
    const swing = Math.sin(time * 1.8) * 0.16;
    context.save();
    context.translate(cx, cy + 118);
    context.rotate(swing);
    context.strokeStyle = PALETTE.brassDark;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(0, 74);
    context.stroke();
    context.fillStyle = PALETTE.brass;
    context.beginPath();
    context.arc(0, 82, 14, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // Hands: 11:58, or midnight when won.
    const minute = state.won ? 0 : 58;
    const hour = state.won ? 0 : 11 + 58 / 60;
    const minuteAngle = (minute / 60) * Math.PI * 2 - Math.PI / 2;
    const hourAngle = ((hour % 12) / 12) * Math.PI * 2 - Math.PI / 2;
    context.save();
    context.translate(cx, cy);
    context.strokeStyle = PALETTE.clockHand;
    context.lineCap = 'round';
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(Math.cos(hourAngle) * 62, Math.sin(hourAngle) * 62);
    context.stroke();
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(Math.cos(minuteAngle) * 92, Math.sin(minuteAngle) * 92);
    context.stroke();
    context.fillStyle = PALETTE.brass;
    context.beginPath();
    context.arc(0, 0, 8, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawInventory(state, hoverItem) {
    const y = 648;
    context.fillStyle = PALETTE.inventory;
    context.fillRect(0, y, FIELD.width, FIELD.height - y);
    context.fillStyle = PALETTE.inventoryEdge;
    context.fillRect(0, y, FIELD.width, 3);
    text('Satchel', 24, y + 46, 17, PALETTE.muted, 'left', UI_FONT);
    const slots = [ITEM_KEY, ITEM_MOTH];
    slots.forEach((itemId, index) => {
      const x = 120 + index * 84;
      const held = state.inventory.includes(itemId);
      const selected = state.selected === itemId;
      context.fillStyle = selected ? '#3a2a1a' : '#241722';
      roundRect(context, x, y + 12, 68, 48, 8);
      context.fill();
      context.strokeStyle = selected ? PALETTE.brass : '#4a3542';
      context.lineWidth = selected ? 2.5 : 1.5;
      roundRect(context, x, y + 12, 68, 48, 8);
      context.stroke();
      if (!held) {
        text('· · ·', x + 34, y + 42, 15, '#5a4450', 'center', UI_FONT);
        return;
      }
      if (itemId === ITEM_KEY) drawKeyIcon(x + 34, y + 36);
      else drawMothIcon(x + 34, y + 36);
      if (hoverItem === itemId || selected) {
        text(itemId === ITEM_KEY ? 'Brass Key' : 'Moon-Moth', x + 34, y + 70, 12, PALETTE.text, 'center', UI_FONT);
      }
    });
    const hint = state.selected
      ? `Holding the ${state.selected === ITEM_KEY ? 'Brass Key' : 'Moon-Moth'} — click something to use it. Esc to put it away.`
      : 'Click an object to pick it up. Click a satchel item, then something in the room, to use it.';
    text(hint, FIELD.width - 24, y + 46, 14, PALETTE.muted, 'right', UI_FONT);
  }

  function drawKeyIcon(x, y) {
    context.save();
    context.translate(x, y);
    context.rotate(-0.4);
    context.strokeStyle = PALETTE.brass;
    context.lineWidth = 3.4;
    context.lineCap = 'round';
    context.beginPath();
    context.arc(-10, 0, 7, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(-3, 0);
    context.lineTo(16, 0);
    context.moveTo(11, 0);
    context.lineTo(11, 6);
    context.moveTo(16, 0);
    context.lineTo(16, 6);
    context.stroke();
    context.restore();
  }

  function drawMothIcon(x, y) {
    context.save();
    context.translate(x, y);
    const halo = context.createRadialGradient(0, 0, 2, 0, 0, 22);
    halo.addColorStop(0, 'rgba(233, 228, 245, 0.5)');
    halo.addColorStop(1, 'rgba(233, 228, 245, 0)');
    context.fillStyle = halo;
    context.beginPath();
    context.arc(0, 0, 22, 0, Math.PI * 2);
    context.fill();
    // Wings held up and out, body upright between them.
    context.fillStyle = PALETTE.mothWing;
    context.save();
    context.rotate(-0.8);
    context.beginPath();
    context.ellipse(-4, -7, 5, 9, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
    context.save();
    context.rotate(0.8);
    context.beginPath();
    context.ellipse(4, -7, 5, 9, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
    context.fillStyle = '#6b5a8a';
    context.beginPath();
    context.ellipse(0, 3, 3, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawDialogue(state) {
    const line = currentLine(state);
    if (!line) return;
    // Narrow and centred, so the room — and Wren — stay visible beside it.
    const x = 290;
    const y = 492;
    const w = 700;
    const h = 140;
    context.fillStyle = 'rgba(20, 12, 18, 0.92)';
    roundRect(context, x, y, w, h, 12);
    context.fill();
    context.strokeStyle = PALETTE.dialogueEdge;
    context.lineWidth = 2;
    roundRect(context, x, y, w, h, 12);
    context.stroke();
    const speakerColor = line.speaker === 'Bram' ? '#f2c94c' : line.speaker === 'Wren' ? '#e08a6a' : '#c9b48f';
    text(line.speaker, x + 28, y + 34, 16, speakerColor, 'left', UI_FONT);
    const shown = line.text.slice(0, state.dialogueShown);
    context.font = `20px ${FONT}`;
    context.fillStyle = PALETTE.text;
    context.textAlign = 'left';
    context.textBaseline = 'alphabetic';
    const lines = wrapText(context, shown, w - 56);
    lines.forEach((row, index) => {
      context.fillText(row, x + 28, y + 64 + index * 26);
    });
    if (state.dialogueDone) {
      text('click to continue ▾', x + w - 24, y + h - 16, 13, PALETTE.muted, 'right', UI_FONT);
    }
  }

  function drawHover(state, hover) {
    if (!hover) return;
    const hotspot = HOTSPOTS.find((entry) => entry.id === hover);
    if (!hotspot) return;
    const shape = hotspotShape(state, hotspot);
    context.save();
    context.strokeStyle = PALETTE.hotGlow;
    context.fillStyle = 'rgba(217, 164, 65, 0.08)';
    context.lineWidth = 2.5;
    if (shape.shape === 'circle') {
      context.beginPath();
      context.arc(shape.x, shape.y, shape.r + 4, 0, Math.PI * 2);
      context.fill();
      context.stroke();
    } else {
      roundRect(context, shape.x - 4, shape.y - 4, shape.w + 8, shape.h + 8, 10);
      context.fill();
      context.stroke();
    }
    context.restore();
  }

  function drawCursor(mouse, verb) {
    if (!mouse) return;
    context.save();
    context.translate(mouse.x, mouse.y);
    // A small brass pointer.
    context.fillStyle = '#f2c94c';
    context.strokeStyle = '#2a1a12';
    context.lineWidth = 1.6;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(0, 18);
    context.lineTo(5, 13);
    context.lineTo(9, 20);
    context.lineTo(12, 18);
    context.lineTo(8, 11);
    context.lineTo(14, 11);
    context.closePath();
    context.fill();
    context.stroke();
    if (verb) {
      context.font = `14px ${UI_FONT}`;
      const width = context.measureText(verb).width;
      const labelX = 16;
      const labelY = -26;
      context.fillStyle = 'rgba(20, 12, 18, 0.92)';
      roundRect(context, labelX, labelY - 14, width + 16, 22, 6);
      context.fill();
      context.strokeStyle = PALETTE.brass;
      context.lineWidth = 1;
      roundRect(context, labelX, labelY - 14, width + 16, 22, 6);
      context.stroke();
      context.fillStyle = PALETTE.text;
      context.textAlign = 'left';
      context.textBaseline = 'alphabetic';
      context.fillText(verb, labelX + 8, labelY + 2);
    }
    context.restore();
  }

  function drawTitle(state) {
    context.fillStyle = 'rgba(16, 8, 14, 0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const panel = { x: 290, y: 150, w: 700, h: 400 };
    context.fillStyle = '#241722';
    roundRect(context, panel.x, panel.y, panel.w, panel.h, 16);
    context.fill();
    context.strokeStyle = PALETTE.brass;
    context.lineWidth = 2.5;
    roundRect(context, panel.x, panel.y, panel.w, panel.h, 16);
    context.stroke();
    text('THE BRASS CUCKOO', FIELD.width / 2, panel.y + 96, 54, '#f2c94c', 'center');
    text('a point-and-click tale in one room, at two minutes to midnight', FIELD.width / 2, panel.y + 140, 19, PALETTE.muted, 'center');
    const lines = [
      'The brass cuckoo has flown out of the great clock.',
      'Talk to Bram. Mind the cat. Find the key.',
      'Wake the music box — and give the little bird a light to fly by.',
    ];
    lines.forEach((row, index) => {
      text(row, FIELD.width / 2, panel.y + 200 + index * 32, 20, PALETTE.text, 'center');
    });
    text('Click anywhere to begin', FIELD.width / 2, panel.y + 336, 22, '#f2c94c', 'center');
    text('Mouse to point and click · Tab cycles the room · M mutes · Esc puts things away', FIELD.width / 2, panel.y + 372, 14, PALETTE.muted, 'center', UI_FONT);
  }

  function drawEnding(state) {
    context.fillStyle = 'rgba(16, 8, 14, 0.66)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const panel = { x: 340, y: 170, w: 600, h: 330 };
    context.fillStyle = '#241722';
    roundRect(context, panel.x, panel.y, panel.w, panel.h, 16);
    context.fill();
    context.strokeStyle = PALETTE.brass;
    context.lineWidth = 2.5;
    roundRect(context, panel.x, panel.y, panel.w, panel.h, 16);
    context.stroke();
    text('MIDNIGHT', FIELD.width / 2, panel.y + 84, 48, '#f2c94c', 'center');
    text('The brass cuckoo is home. The town dreams again.', FIELD.width / 2, panel.y + 132, 20, PALETTE.text, 'center');
    const minutes = Math.floor(state.finishedSeconds / 60);
    const seconds = Math.floor(state.finishedSeconds % 60);
    const timeText = `${minutes}:${String(seconds).padStart(2, '0')}`;
    text(`Solved in ${timeText} · ${state.clicks} clicks`, FIELD.width / 2, panel.y + 186, 18, PALETTE.muted, 'center');
    const best = state.bestSeconds;
    if (best) {
      const bestMinutes = Math.floor(best / 60);
      const bestSeconds = Math.floor(best % 60);
      text(`Your fastest: ${bestMinutes}:${String(bestSeconds).padStart(2, '0')}`, FIELD.width / 2, panel.y + 220, 16, PALETTE.muted, 'center');
    }
    text('Click or press R to play again', FIELD.width / 2, panel.y + 282, 20, '#f2c94c', 'center');
  }

  /** Paint one frame. `ui` carries the hovered hotspot id, the mouse, and the time. */
  function draw(state, screen, ui) {
    const { hover, mouse, time } = ui;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.drawImage(backdrop, 0, 0);
    // Moonlight from the window, breathing almost imperceptibly.
    const shaft = context.createLinearGradient(180, 90, 480, 600);
    const shaftAlpha = 0.05 + Math.sin(time * 0.5) * 0.012;
    shaft.addColorStop(0, `rgba(180, 200, 255, ${shaftAlpha})`);
    shaft.addColorStop(1, 'rgba(180, 200, 255, 0)');
    context.fillStyle = shaft;
    context.beginPath();
    context.moveTo(120, 90);
    context.lineTo(300, 90);
    context.lineTo(520, 600);
    context.lineTo(280, 600);
    context.closePath();
    context.fill();
    // Dust motes.
    context.fillStyle = 'rgba(243, 234, 214, 0.5)';
    for (const mote of motes) {
      const drift = Math.sin(time * 0.3 + mote.phase) * 8;
      context.beginPath();
      context.arc(mote.x + drift, mote.y + Math.sin(time * 0.2 + mote.phase) * 5, mote.r, 0, Math.PI * 2);
      context.fill();
    }
    drawClock(state, time);
    drawDrawer(state);
    drawMusicBox(state, time);
    if (state.mothOnBox) drawMoth(state, time, 'box');
    else if (!state.hasMoth) drawMoth(state, time, 'sill');
    drawCat(state, time);
    drawBram(time);
    drawCuckoo(state, time);
    drawWren(state, time);
    drawHover(state, hover);
    // Objective and clock, top of the frame.
    text(`◆ ${objective(state)}`, 24, 30, 16, PALETTE.muted, 'left', UI_FONT);
    text(state.won ? '12:00 AM' : '11:58 PM', FIELD.width - 24, 30, 16, PALETTE.muted, 'right', UI_FONT);
    drawInventory(state, ui.hoverItem);
    drawDialogue(state);
    if (screen === SCREEN_TITLE) drawTitle(state);
    else if (state.won && !dialogueActive(state)) drawEnding(state);
    drawCursor(mouse, ui.verb);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical, resize };
}

// ---- the painted backdrop, rendered once ----

function paintBackdrop(context) {
  const random = mulberry32(7);
  // Wall.
  const wall = context.createLinearGradient(0, 0, 0, 560);
  wall.addColorStop(0, PALETTE.wallTop);
  wall.addColorStop(1, PALETTE.wallBottom);
  context.fillStyle = wall;
  context.fillRect(0, 0, FIELD.width, 560);
  // Wallpaper speckle.
  for (let i = 0; i < 900; i += 1) {
    context.fillStyle = `rgba(0, 0, 0, ${0.02 + random() * 0.04})`;
    context.fillRect(random() * FIELD.width, random() * 560, 2, 2);
  }
  // Framed moth prints on the wall.
  for (const [fx, label] of [[420, 'MOTH'], [880, 'GEAR']]) {
    context.fillStyle = '#1d1218';
    context.fillRect(fx - 34, 96, 68, 84);
    context.strokeStyle = PALETTE.brassDark;
    context.lineWidth = 3;
    context.strokeRect(fx - 34, 96, 68, 84);
    context.fillStyle = '#c9b48f';
    context.font = '11px system-ui, sans-serif';
    context.textAlign = 'center';
    context.fillText(label, fx, 168);
    context.strokeStyle = '#c9b48f';
    context.lineWidth = 1.4;
    context.beginPath();
    context.arc(fx, 132, 12, 0, Math.PI * 2);
    context.stroke();
  }
  // Window: night sky, moon, stars, frame, sill.
  const sky = context.createLinearGradient(70, 70, 70, 330);
  sky.addColorStop(0, '#141a38');
  sky.addColorStop(1, PALETTE.windowNight);
  context.fillStyle = sky;
  context.fillRect(70, 70, 230, 260);
  for (let i = 0; i < 26; i += 1) {
    context.fillStyle = `rgba(243, 234, 214, ${0.4 + random() * 0.5})`;
    const sx = 80 + random() * 210;
    const sy = 80 + random() * 200;
    context.fillRect(sx, sy, 2, 2);
  }
  context.fillStyle = PALETTE.moon;
  context.beginPath();
  context.arc(240, 130, 30, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = 'rgba(180, 160, 120, 0.5)';
  context.beginPath();
  context.arc(230, 122, 7, 0, Math.PI * 2);
  context.arc(250, 140, 5, 0, Math.PI * 2);
  context.fill();
  // Rooftops and a sleepy chimney.
  context.fillStyle = '#0e1226';
  context.beginPath();
  context.moveTo(70, 330);
  context.lineTo(150, 270);
  context.lineTo(230, 330);
  context.closePath();
  context.fill();
  context.beginPath();
  context.moveTo(190, 330);
  context.lineTo(260, 285);
  context.lineTo(300, 330);
  context.closePath();
  context.fill();
  context.fillRect(268, 250, 14, 40);
  context.fillStyle = '#5b3a1e';
  context.strokeStyle = '#2a1a10';
  context.lineWidth = 8;
  context.strokeRect(70, 70, 230, 260);
  context.beginPath();
  context.moveTo(185, 70);
  context.lineTo(185, 330);
  context.moveTo(70, 200);
  context.lineTo(300, 200);
  context.stroke();
  context.fillStyle = '#6b4423';
  context.fillRect(58, 330, 254, 16);
  // The great clock: wooden case, brass ring, painted face.
  const caseGrad = context.createLinearGradient(520, 40, 760, 300);
  caseGrad.addColorStop(0, '#6b4423');
  caseGrad.addColorStop(1, PALETTE.clockWood);
  context.fillStyle = caseGrad;
  context.beginPath();
  context.arc(640, 168, 128, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = '#2a1a10';
  context.lineWidth = 4;
  context.beginPath();
  context.arc(640, 168, 128, 0, Math.PI * 2);
  context.stroke();
  context.fillStyle = PALETTE.clockFace;
  context.beginPath();
  context.arc(640, 168, 108, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = PALETTE.brass;
  context.lineWidth = 5;
  context.beginPath();
  context.arc(640, 168, 108, 0, Math.PI * 2);
  context.stroke();
  // Numerals and ticks.
  context.fillStyle = PALETTE.clockHand;
  context.font = 'bold 22px Georgia, serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const numerals = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  numerals.forEach((numeral, index) => {
    const angle = (index / 12) * Math.PI * 2 - Math.PI / 2;
    context.fillText(numeral, 640 + Math.cos(angle) * 84, 168 + Math.sin(angle) * 84);
  });
  // The cuckoo's little door, shut for now.
  context.fillStyle = '#5b3a1e';
  context.beginPath();
  context.arc(640, 150, 20, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = PALETTE.brassDark;
  context.lineWidth = 2;
  context.beginPath();
  context.arc(640, 150, 20, 0, Math.PI * 2);
  context.stroke();
  // Clock case below the face, with the pendulum window.
  context.fillStyle = caseGrad;
  roundRect(context, 596, 290, 88, 190, 10);
  context.fill();
  context.strokeStyle = '#2a1a10';
  roundRect(context, 596, 290, 88, 190, 10);
  context.stroke();
  context.fillStyle = '#1d1218';
  roundRect(context, 612, 306, 56, 158, 8);
  context.fill();
  // Hanging lamp, left of the clock.
  context.strokeStyle = '#2a1a10';
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(420, 0);
  context.lineTo(420, 78);
  context.stroke();
  const lampGlow = context.createRadialGradient(420, 110, 4, 420, 110, 120);
  lampGlow.addColorStop(0, 'rgba(242, 201, 76, 0.30)');
  lampGlow.addColorStop(1, 'rgba(242, 201, 76, 0)');
  context.fillStyle = lampGlow;
  context.beginPath();
  context.arc(420, 110, 120, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#2a1a12';
  context.beginPath();
  context.moveTo(396, 96);
  context.lineTo(444, 96);
  context.lineTo(436, 128);
  context.lineTo(404, 128);
  context.closePath();
  context.fill();
  context.fillStyle = '#f2c94c';
  context.beginPath();
  context.arc(420, 112, 9, 0, Math.PI * 2);
  context.fill();
  // Shelf with jars, right wall.
  context.fillStyle = '#5b3a1e';
  context.fillRect(980, 250, 260, 12);
  const jarColors = ['#7a5a8a', '#4a7a5a', '#8a6a3a', '#5a7a8a'];
  jarColors.forEach((color, index) => {
    const jx = 1000 + index * 58;
    context.fillStyle = color;
    roundRect(context, jx, 206, 34, 44, 6);
    context.fill();
    context.fillStyle = 'rgba(243, 234, 214, 0.35)';
    context.fillRect(jx + 6, 214, 8, 28);
    context.fillStyle = '#2a1a10';
    context.fillRect(jx + 4, 200, 26, 8);
  });
  // Workbench.
  context.fillStyle = PALETTE.bench;
  context.fillRect(880, 440, 360, 24);
  context.fillStyle = PALETTE.benchTop;
  context.fillRect(880, 440, 360, 8);
  context.fillStyle = '#4a2c17';
  context.fillRect(900, 464, 18, 156);
  context.fillRect(1202, 464, 18, 156);
  // Tools scattered on the bench.
  context.strokeStyle = '#c9b48f';
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(1140, 436);
  context.lineTo(1180, 424);
  context.stroke();
  context.fillStyle = '#8a8a8a';
  context.beginPath();
  context.arc(1184, 423, 6, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#5a7a8a';
  context.beginPath();
  context.arc(1160, 430, 8, 0, Math.PI * 2);
  context.fill();
  // Wainscot and floor.
  context.fillStyle = PALETTE.wainscot;
  context.fillRect(0, 480, FIELD.width, 80);
  context.fillStyle = '#6b4423';
  context.fillRect(0, 480, FIELD.width, 6);
  const floor = context.createLinearGradient(0, 560, 0, 648);
  floor.addColorStop(0, PALETTE.floorTop);
  floor.addColorStop(1, PALETTE.floorBottom);
  context.fillStyle = floor;
  context.fillRect(0, 560, FIELD.width, 88);
  context.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  context.lineWidth = 2;
  for (let y = 584; y < 648; y += 22) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(FIELD.width, y);
    context.stroke();
  }
  // Rug.
  context.fillStyle = PALETTE.rug;
  roundRect(context, 360, 596, 440, 52, 10);
  context.fill();
  context.strokeStyle = PALETTE.rugTrim;
  context.lineWidth = 3;
  roundRect(context, 372, 604, 416, 36, 8);
  context.stroke();
  context.fillStyle = 'rgba(217, 164, 65, 0.6)';
  context.beginPath();
  context.arc(580, 622, 8, 0, Math.PI * 2);
  context.fill();
  // Vignette: the room's corners fall into lamplit dark.
  const vignette = context.createRadialGradient(640, 330, 240, 640, 330, 720);
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(1, 'rgba(10, 4, 8, 0.42)');
  context.fillStyle = vignette;
  context.fillRect(0, 0, FIELD.width, FIELD.height);
}
