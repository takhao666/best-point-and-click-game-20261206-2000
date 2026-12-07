// The game's state: flags the story sets, the inventory, Wren's walk, the dialogue
// queue and the clock. Nothing here knows how anything is drawn or clicked.
import { FLOOR_Y } from './config.js';

export const ITEM_KEY = 'key';
export const ITEM_MOTH = 'moth';

export const ITEMS = {
  [ITEM_KEY]: { id: ITEM_KEY, name: 'Brass Key', blurb: 'Small, warm, humming faintly.' },
  [ITEM_MOTH]: { id: ITEM_MOTH, name: 'Moon-Moth', blurb: 'Cool as moonlight. It glows.' },
};

/** A fresh game: 11:58, the cuckoo out of the clock, nothing solved yet. */
export function createState() {
  return {
    // Story flags, in the order the puzzle solves them.
    catMoved: false,
    drawerOpen: false,
    hasKey: false,
    boxOpen: false,
    hasMoth: false,
    mothOnBox: false,
    cuckooDown: false,
    won: false,
    // How many times the player has talked to Bram; he remembers.
    bramTalks: 0,
    catPokes: 0,
    // The cuckoo's perch: 'clock' | 'flying' | 'box' | 'home'. Flying is animated.
    cuckooPerch: 'clock',
    cuckooFlight: 0,
    // Wren, the apprentice the player moves.
    wren: { x: 220, y: FLOOR_Y, targetX: null, walking: false, face: 1, bob: 0 },
    // What the player is doing right now: null, or { kind: 'walk-to', hotspot, after }.
    pending: null,
    // Inventory: item ids in the order taken. The selected item, if any.
    inventory: [],
    selected: null,
    // Dialogue: a queue of { speaker, text } lines; the current line types out.
    dialogue: [],
    dialogueIndex: 0,
    dialogueShown: 0,
    dialogueDone: false,
    // Clock hands: minutes to midnight (2 at the start, 0 when won).
    minutesLeft: 2,
    // Run stats for the ending screen.
    clicks: 0,
    startedAt: 0,
    finishedSeconds: 0,
    bestSeconds: 0,
    muted: false,
  };
}

/** The current objective line, from the story flags. */
export function objective(state) {
  if (state.won) return 'Midnight. The town dreams again.';
  if (state.cuckooDown) return 'Set the brass cuckoo home in her clock.';
  if (state.mothOnBox) return 'Call the cuckoo down from the clock.';
  if (state.boxOpen) return 'Find a light for the cuckoo to fly by.';
  if (state.hasKey) return 'Unlock the music box on the workbench.';
  if (state.drawerOpen) return 'Take the brass key from the drawer.';
  if (state.catMoved) return 'Open the drawer under the sleeping cat’s spot.';
  return 'Coax the brass cuckoo home before midnight.';
}

/** Is the dialogue box currently showing a line? */
export function dialogueActive(state) {
  return state.dialogue.length > 0 && state.dialogueIndex < state.dialogue.length;
}

/** The line being shown now, or null. */
export function currentLine(state) {
  return dialogueActive(state) ? state.dialogue[state.dialogueIndex] : null;
}

/** Queue lines to say, replacing anything still showing. */
export function say(state, lines) {
  state.dialogue = lines;
  state.dialogueIndex = 0;
  state.dialogueShown = 0;
  state.dialogueDone = false;
}

/** Advance the dialogue: finish typing the line, or move to the next one. */
export function advanceDialogue(state) {
  const line = currentLine(state);
  if (!line) return;
  if (!state.dialogueDone) {
    state.dialogueShown = line.text.length;
    state.dialogueDone = true;
    return;
  }
  state.dialogueIndex += 1;
  state.dialogueShown = 0;
  state.dialogueDone = false;
}
