// Input only: the mouse and keyboard, translated into game actions. Clicking is
// the whole game: hover a hotspot to see what it does, click to walk there and do
// it; click a satchel item, then a hotspot, to use it. Tab cycles the room for the
// keyboard, Enter acts, Esc puts an item away or closes the dialogue.
import { HOTSPOTS } from './config.js';
import { advanceDialogue, dialogueActive } from './state.js';
import { hotspotShape, hotspotVerb, hotspotVisible } from './story.js';

function contains(shape, x, y) {
  if (shape.shape === 'circle') {
    const dx = x - shape.x;
    const dy = y - shape.y;
    return dx * dx + dy * dy <= shape.r * shape.r;
  }
  return x >= shape.x && x <= shape.x + shape.w && y >= shape.y && y <= shape.y + shape.h;
}

/** The topmost visible hotspot under a logical point, or null. */
export function hotspotAt(state, x, y) {
  for (const hotspot of HOTSPOTS) {
    if (!hotspotVisible(state, hotspot.id)) continue;
    if (contains(hotspotShape(state, hotspot), x, y)) return hotspot;
  }
  return null;
}

/** The satchel slot under a logical point: 'key' | 'moth' | null. */
export function inventoryAt(x, y) {
  if (y < 660 || y > 708) return null;
  if (x >= 120 && x <= 188) return 'key';
  if (x >= 204 && x <= 272) return 'moth';
  return null;
}

export function createInput(canvas, toLogical, handlers) {
  let mouse = null;
  let hover = null;
  let hoverItem = null;
  let tabIndex = -1;

  function updateHover(clientX, clientY) {
    const point = toLogical(clientX, clientY);
    mouse = point;
    const state = handlers.state();
    if (point.y >= 648) {
      hover = null;
      hoverItem = inventoryAt(point.x, point.y);
      return;
    }
    hoverItem = null;
    const found = hotspotAt(state, point.x, point.y);
    hover = found ? found.id : null;
  }

  function verb() {
    const state = handlers.state();
    if (hover) return hotspotVerb(state, hover);
    if (hoverItem && state.inventory.includes(hoverItem)) {
      return state.selected === hoverItem ? 'Put it away' : `Take out the ${hoverItem === 'key' ? 'Brass Key' : 'Moon-Moth'}`;
    }
    return null;
  }

  function clickAt(point) {
    const state = handlers.state();
    if (handlers.screen() === 'title') {
      handlers.begin();
      return;
    }
    if (state.won && !dialogueActive(state)) {
      handlers.restart();
      return;
    }
    if (dialogueActive(state)) {
      advanceDialogue(state);
      return;
    }
    if (point.y >= 648) {
      const item = inventoryAt(point.x, point.y);
      if (item && state.inventory.includes(item)) {
        state.selected = state.selected === item ? null : item;
        handlers.sound('click');
      }
      return;
    }
    const found = hotspotAt(state, point.x, point.y);
    if (found) {
      handlers.act(found);
      return;
    }
    // Clicking the floor: Wren just walks there.
    handlers.walkTo(Math.max(60, Math.min(1220, point.x)));
  }

  canvas.addEventListener('mousemove', (event) => updateHover(event.clientX, event.clientY));
  canvas.addEventListener('mouseleave', () => {
    mouse = null;
    hover = null;
    hoverItem = null;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    const point = toLogical(event.clientX, event.clientY);
    mouse = point;
    clickAt(point);
  });

  document.addEventListener('keydown', (event) => {
    const state = handlers.state();
    if (event.key === 'm' || event.key === 'M') {
      handlers.toggleMute();
      return;
    }
    if (handlers.screen() === 'title') {
      if (event.key === 'Enter' || event.key === ' ') handlers.begin();
      return;
    }
    if (event.key === 'Escape') {
      if (state.selected) state.selected = null;
      else if (dialogueActive(state)) advanceDialogue(state);
      return;
    }
    if (state.won && (event.key === 'r' || event.key === 'R')) {
      handlers.restart();
      return;
    }
    if (dialogueActive(state)) {
      if (event.key === 'Enter' || event.key === ' ') advanceDialogue(state);
      return;
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      const visible = HOTSPOTS.filter((entry) => hotspotVisible(state, entry.id));
      if (visible.length === 0) return;
      tabIndex = (tabIndex + 1) % visible.length;
      const picked = visible[tabIndex];
      hover = picked.id;
      mouse = {
        x: picked.shape === 'circle' ? picked.x : picked.x + picked.w / 2,
        y: picked.shape === 'circle' ? picked.y : picked.y + picked.h / 2,
      };
      return;
    }
    if (event.key === 'Enter' && hover) {
      const found = HOTSPOTS.find((entry) => entry.id === hover);
      if (found) handlers.act(found);
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const direction = event.key === 'ArrowLeft' ? -1 : 1;
      handlers.walkTo(Math.max(60, Math.min(1220, state.wren.x + direction * 90)));
    }
  });

  return {
    get mouse() {
      return mouse;
    },
    get hover() {
      return hover;
    },
    get hoverItem() {
      return hoverItem;
    },
    verb,
    setHover(id) {
      hover = id;
    },
    clearHover() {
      hover = null;
      hoverItem = null;
      tabIndex = -1;
    },
  };
}
