// The screenshot scenes behind ?shot=cover|talk|music|ending. Each one drives the real
// game state to that moment — the same flags, dialogue and inventory a player would
// have there — so the frame is what the game really looks like, and the same seed
// always gives the same frame.
import { ITEM_KEY, ITEM_MOTH, say } from './state.js';

/**
 * Set `state` to the named scene and return the screen to draw over it.
 * cover: the full game at its best — both satchel items, Bram mid-line, the cuckoo
 *   on the clock, every hotspot in place.
 * talk: the first minutes — Marmalade still on the drawer, Bram telling the tale.
 * music: the music box open, the moth glowing on it, the cuckoo flying down.
 * ending: midnight — the cuckoo home, the town dreaming.
 */
export function stageShot(name, state) {
  // Wren stands clear of the centred dialogue box (x 290..990) in every shot,
  // so the player character is visible in the frame.
  state.wren.x = 220;
  state.wren.face = 1;
  if (name === 'talk') {
    state.wren.x = 240;
    say(state, [
      { speaker: 'Bram', text: 'She only comes down for her own song. The music box is locked, and its key is in the drawer — but Marmalade is asleep on it, and she does not move for royalty, let alone apprentices.' },
    ]);
    state.dialogueShown = state.dialogue[0].text.length;
    state.dialogueDone = true;
    return 'play';
  }
  if (name === 'music') {
    state.catMoved = true;
    state.drawerOpen = true;
    state.hasKey = true;
    state.boxOpen = true;
    state.mothOnBox = true;
    state.cuckooPerch = 'flying';
    state.cuckooFlight = 0.8;
    state.wren.x = 1150;
    state.wren.face = -1;
    say(state, [
      { speaker: 'Narrator', text: 'Down she flutters, down through the lamplight, and lands on the music box with a brass little hop.' },
    ]);
    state.dialogueShown = state.dialogue[0].text.length;
    state.dialogueDone = true;
    return 'play';
  }
  if (name === 'ending') {
    state.catMoved = true;
    state.drawerOpen = true;
    state.hasKey = true;
    state.boxOpen = true;
    state.mothOnBox = true;
    state.cuckooDown = true;
    state.cuckooPerch = 'home';
    state.won = true;
    state.minutesLeft = 0;
    state.clicks = 23;
    state.finishedSeconds = 187;
    state.wren.x = 240;
    state.wren.face = 1;
    say(state, [
      { speaker: 'Bram', text: 'Midnight. The town dreams again. Well done, apprentice.' },
    ]);
    state.dialogueShown = state.dialogue[0].text.length;
    state.dialogueDone = true;
    // The last line is already spoken: show the midnight ending panel over the room.
    state.dialogueIndex = state.dialogue.length;
    return 'play';
  }
  // cover (and any other name): the complete game in one frame.
  state.catMoved = true;
  state.drawerOpen = true;
  state.hasKey = true;
  state.hasMoth = true;
  state.inventory = [ITEM_KEY, ITEM_MOTH];
  state.wren.x = 220;
  state.wren.face = 1;
  say(state, [
    { speaker: 'Bram', text: 'She only answers to her song — and she needs a light to fly by. The key opens the box, Wren. The moth lights it.' },
  ]);
  state.dialogueShown = state.dialogue[0].text.length;
  state.dialogueDone = true;
  return 'play';
}
