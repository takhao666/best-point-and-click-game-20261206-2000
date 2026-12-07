// The story: what each hotspot does, what Bram remembers, and how the puzzle solves.
// Every line is original to this game. The chain, in order: wake the cat off the
// drawer, take the brass key, unlock the music box, catch the moon-moth, set the
// moth's light on the box, call the cuckoo down, set her home before midnight.
import { ITEM_KEY, ITEM_MOTH, say } from './state.js';

/** Is a hotspot usable right now? The key only exists once the drawer is open. */
export function hotspotVisible(state, id) {
  if (id === 'key') return state.drawerOpen && !state.hasKey;
  if (id === 'moth') return !state.hasMoth && !state.mothOnBox;
  return true;
}

/** Where the cuckoo is right now: the clock top, mid-flight, the music box, or home. */
export function cuckooPosition(state) {
  if (state.cuckooPerch === 'box') return { x: 1056, y: 344 };
  if (state.cuckooPerch === 'flying') {
    const t = Math.min(1, state.cuckooFlight);
    return {
      x: 640 + (1056 - 640) * t,
      y: 34 + (344 - 34) * t - Math.sin(t * Math.PI) * 150,
    };
  }
  if (state.cuckooPerch === 'home') return { x: 640, y: 150 };
  return { x: 640, y: 34 };
}

/**
 * The shape a hotspot has right now. The cuckoo follows her perch and the cat
 * follows her nap spot, so both move from where the layout table puts them.
 */
export function hotspotShape(state, hotspot) {
  if (hotspot.id === 'cuckoo') {
    const pos = cuckooPosition(state);
    return { shape: 'circle', x: pos.x, y: pos.y, r: 36 };
  }
  if (hotspot.id === 'cat' && state.catMoved) {
    return { shape: 'rect', x: 470, y: 576, w: 120, h: 60 };
  }
  return hotspot;
}

/** The hover label for a hotspot, given what the player holds and has done. */
export function hotspotVerb(state, id) {
  if (state.selected === ITEM_KEY) return useVerb(ITEM_KEY, id);
  if (state.selected === ITEM_MOTH) return useVerb(ITEM_MOTH, id);
  switch (id) {
    case 'bram': return 'Talk to Bram';
    case 'cat': return state.catMoved ? 'Look at Marmalade' : 'Wake Marmalade';
    case 'drawer': return state.drawerOpen ? 'Look in the drawer' : 'Open the drawer';
    case 'key': return 'Take the brass key';
    case 'musicbox': return state.boxOpen ? 'Listen to the music box' : 'Look at the music box';
    case 'moth': return 'Catch the moon-moth';
    case 'cuckoo': return state.cuckooDown ? 'Lift the brass cuckoo' : 'Call the brass cuckoo';
    case 'clock': return 'Look at the great clock';
    case 'window': return 'Look out the window';
    case 'bench': return 'Look at the workbench';
    case 'rug': return 'Look at the rug';
    default: return 'Look';
  }
}

function useVerb(item, id) {
  if (item === ITEM_KEY) {
    if (id === 'musicbox') return 'Unlock the music box';
    return `Try the brass key on ${id}`;
  }
  if (id === 'musicbox') return 'Set the moon-moth on the music box';
  if (id === 'clock' || id === 'cuckoo') return 'Show the moon-moth to the cuckoo';
  return `Try the moon-moth on ${id}`;
}

/** Bram remembers what the player has done: his lines change with the story flags. */
export function bramLines(state) {
  state.bramTalks += 1;
  if (state.won) {
    return [{ speaker: 'Bram', text: 'There she goes. Hear that? The whole town, dreaming at once.' }];
  }
  if (state.cuckooDown) {
    return [
      { speaker: 'Bram', text: 'Quick, Wren — lift her gently. She is warm as a teacup, and twice as shy.' },
      { speaker: 'Wren', text: 'And if she bites?' },
      { speaker: 'Bram', text: 'She is brass. The worst she can do is glare at you in a tasteful way.' },
    ];
  }
  if (state.mothOnBox) {
    return [
      { speaker: 'Bram', text: 'Look at that light. She will come now — she never could resist a bright tune.' },
      { speaker: 'Wren', text: 'Come down, little bird. The song is for you.' },
    ];
  }
  if (state.boxOpen) {
    return [
      { speaker: 'Bram', text: 'The song is too faint, and the dark between the clock and the bench is too wide.' },
      { speaker: 'Bram', text: 'She needs a light to fly by. Something that glows, but does not burn.' },
      { speaker: 'Wren', text: 'Something that glows… the moon-moth at the window?' },
      { speaker: 'Bram', text: 'Now you are thinking like a clockmaker.' },
    ];
  }
  if (state.hasKey) {
    return [
      { speaker: 'Bram', text: 'You found it! The keyhole is shaped like a moth, on the music box.' },
      { speaker: 'Wren', text: 'Why is the keyhole shaped like a moth?' },
      { speaker: 'Bram', text: 'Because the clockmaker who made it loved moths. That was me. I made it.' },
    ];
  }
  if (state.catMoved) {
    return [
      { speaker: 'Bram', text: 'Good — the drawer is yours now. The key is in there, on a nest of old receipts.' },
      { speaker: 'Wren', text: 'Why do you keep a key in a nest of receipts?' },
      { speaker: 'Bram', text: 'Because nobody steals receipts, Wren. Not even Marmalade.' },
    ];
  }
  if (state.bramTalks === 1) {
    return [
      { speaker: 'Bram', text: 'Two minutes to midnight, Wren — and our little brass cuckoo has flown the clock.' },
      { speaker: 'Wren', text: 'She is up there laughing at me, Bram.' },
      { speaker: 'Bram', text: 'She only comes down for her own song. The music box is locked, and its key is in the drawer — but Marmalade is asleep on it, and she does not move for royalty, let alone apprentices.' },
    ];
  }
  return [
    { speaker: 'Bram', text: 'The drawer, Wren. Marmalade first, then the drawer, then the key. In that order. Cats insist on it.' },
  ];
}

function line(speaker, text) {
  return { speaker, text };
}

/**
 * Run what happens when Wren arrives at a hotspot (or uses the selected item on it).
 * Returns 'sound:<name>' hints for the sound layer, or null.
 */
export function activateHotspot(state, id) {
  const selected = state.selected;
  state.selected = null;
  if (selected) return useItemOn(state, selected, id);

  switch (id) {
    case 'bram':
      say(state, bramLines(state));
      return 'talk';
    case 'cat': {
      state.catPokes += 1;
      if (!state.catMoved) {
        state.catMoved = true;
        say(state, [
          line('Narrator', 'Marmalade opens one amber eye, sighs the sigh of the deeply inconvenienced, and pads off to the rug.'),
          line('Bram', 'See? She moves for no one. Except, apparently, you.'),
        ]);
        return 'cat';
      }
      say(state, [line('Narrator', 'Marmalade is dreaming of mice. Loudly. She twitches, and somewhere a mouse is having a terrible night.')]);
      return 'cat';
    }
    case 'drawer': {
      if (!state.catMoved) {
        say(state, [line('Narrator', 'Marmalade is asleep on the drawer. She has claimed it. It is hers now.')]);
        return null;
      }
      if (!state.drawerOpen) {
        state.drawerOpen = true;
        say(state, [line('Narrator', 'The drawer slides open. Inside, on a nest of old receipts: a brass key.')]);
        return 'drawer';
      }
      say(state, [line('Narrator', 'Old receipts, a thimble, and three screws that belong to nothing. The key is already yours.')]);
      return null;
    }
    case 'key': {
      state.hasKey = true;
      state.inventory.push(ITEM_KEY);
      say(state, [line('Narrator', 'Brass key — small, warm, and humming faintly. Taken.')]);
      return 'pickup';
    }
    case 'musicbox': {
      if (state.boxOpen) {
        say(state, [line('Narrator', 'The little tune goes round and round, thin as a memory, waiting for a light to make it brave.')]);
        return 'music';
      }
      say(state, [line('Narrator', 'A music box, lacquered dark as plums. Its lid is locked, and the little keyhole is shaped like a moth.')]);
      return null;
    }
    case 'moth': {
      state.hasMoth = true;
      state.inventory.push(ITEM_MOTH);
      say(state, [
        line('Narrator', 'The moon-moth lands on your finger, cool as moonlight, and folds its wings. It glows, very faintly.'),
        line('Wren', 'Easy now. I only need your light for a minute.'),
      ]);
      return 'pickup';
    }
    case 'window':
      say(state, [line('Narrator', 'Beyond the glass the town sleeps under a fat moon. Something pale flutters against the pane — a moon-moth, drawn to the lamplight.')]);
      return null;
    case 'cuckoo': {
      if (state.cuckooDown) {
        state.won = true;
        state.cuckooPerch = 'home';
        state.minutesLeft = 0;
        say(state, [
          line('Narrator', 'You lift the cuckoo gently — she is warm as a teacup — and set her in her little door.'),
          line('Narrator', 'The clock shudders… and strikes twelve.'),
          line('Bram', 'Midnight. The town dreams again. Well done, apprentice.'),
        ]);
        return 'chime';
      }
      if (state.mothOnBox) {
        state.cuckooDown = true;
        state.cuckooPerch = 'flying';
        state.cuckooFlight = 0;
        say(state, [line('Narrator', 'Down she flutters, down through the lamplight, and lands on the music box with a brass little hop.')]);
        return 'flutter';
      }
      if (state.boxOpen) {
        say(state, [line('Narrator', 'She peers down from the clock, listening. She wants to come — but the dark between the clock and the bench is too wide for her little wings.')]);
        return null;
      }
      say(state, [line('Narrator', 'The brass cuckoo sits on top of the clock, out of reach, and regards you with one bright brass eye. She is not coming down. Not for you. Not for anyone.')]);
      return null;
    }
    case 'clock':
      say(state, state.won
        ? [line('Narrator', 'Midnight, on the nose. The great clock ticks on, content, dreaming along with the town.')]
        : [line('Narrator', 'The great clock reads 11:58. Two minutes of town left un-dreamt.')]);
      return 'tick';
    case 'bench':
      say(state, [line('Narrator', 'Gears, springs and screwdrivers, each in its place. Bram’s bench is the tidiest mess in the town.')]);
      return null;
    case 'rug':
      say(state, [line('Narrator', state.catMoved
        ? 'The rug is warm where Marmalade sleeps. It smells faintly of dust and dreams.'
        : 'A rug, worn soft by a hundred years of apprentices pacing. You are only the latest.')]);
      return null;
    default:
      return null;
  }
}

/** Using an inventory item on a hotspot: the puzzle's real moves, and its refusals. */
function useItemOn(state, item, id) {
  if (item === ITEM_KEY) {
    if (id === 'musicbox') {
      if (state.boxOpen) {
        say(state, [line('Narrator', 'The music box is already open, playing its thin little tune.')]);
        return null;
      }
      state.boxOpen = true;
      state.inventory = state.inventory.filter((held) => held !== ITEM_KEY);
      say(state, [
        line('Narrator', 'The key turns with a soft click. The lid lifts — and the box begins to play, thin as a memory.'),
        line('Narrator', 'The cuckoo leans out of the clock… but the room is too dark for her to fly.'),
      ]);
      return 'music';
    }
    const refusals = {
      drawer: 'The drawer is not locked. It is merely occupied — by a cat, and by receipts.',
      clock: 'The great clock takes a key the size of a dinner plate. This is not that key.',
      cuckoo: 'She is brass, not locked. She is simply stubborn.',
      cat: 'Marmalade opens one eye. You decide, wisely, not to wind the cat.',
      bram: 'Bram pats his pockets. “My keys are all in my head, Wren. Terrible place for them.”',
      window: 'The window does not lock with a key. It locks with a latch, and it is already open.',
    };
    say(state, [line('Narrator', refusals[id] ?? 'The brass key does not fit there.')]);
    return null;
  }
  // The moon-moth.
  if (id === 'musicbox') {
    if (state.mothOnBox) {
      say(state, [line('Narrator', 'The moth is already there, glowing over the keys.')]);
      return null;
    }
    if (!state.boxOpen) {
      say(state, [line('Narrator', 'The music box is shut. The moth needs the open keys to sit on.')]);
      return null;
    }
    state.mothOnBox = true;
    state.inventory = state.inventory.filter((held) => held !== ITEM_MOTH);
    say(state, [
      line('Narrator', 'The moth settles on the music box and opens its wings. Light spills over the keys — and the little tune grows brave and bright.'),
      line('Bram', 'There! Now call her down, Wren.'),
    ]);
    return 'music';
  }
  const refusals = {
    clock: 'The moth will not fly to the dark clock. It wants the music first.',
    cuckoo: 'She watches the moth the way cats watch moths. Best keep it somewhere she can see the light, not the wings.',
    cat: 'Marmalade’s eyes go very wide. You decide not to test her.',
    bram: 'Bram cups the moth gently. “Pretty thing. But she belongs on the music, not on me.”',
    drawer: 'The moth has no interest in drawers. It is a creature of light and music.',
    window: 'The moth came from the window. It is not going back — not while the lamp is on.',
  };
  say(state, [line('Narrator', refusals[id] ?? 'The moth flutters, unconvinced.')]);
  return null;
}
