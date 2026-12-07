// Every tuning number, colour and layout position for The Brass Cuckoo in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The floor line Wren walks on. */
export const FLOOR_Y = 600;
/** The simulation's fixed step, in seconds. */
export const STEP = 1 / 60;

export const WREN = { speed: 270, height: 92 };

export const PALETTE = {
  backdrop: '#171019',
  wallTop: '#3a2333',
  wallBottom: '#2a1a26',
  wainscot: '#4a2f22',
  floorTop: '#5a3d28',
  floorBottom: '#3c2718',
  rug: '#7a2e2e',
  rugTrim: '#d9a441',
  clockWood: '#5b3a1e',
  clockFace: '#f3e6c8',
  clockHand: '#2a1a12',
  brass: '#d9a441',
  brassDark: '#9a6f1f',
  bench: '#6b4423',
  benchTop: '#8a5a30',
  cabinet: '#4a2c17',
  windowNight: '#1c2340',
  moon: '#f6ead0',
  text: '#f3ead6',
  muted: '#c9b48f',
  dialoguePanel: '#241722',
  dialogueEdge: '#d9a441',
  inventory: '#1d1218',
  inventoryEdge: '#5a3d28',
  hotGlow: 'rgba(217, 164, 65, 0.55)',
  wrenScarf: '#c0392b',
  wrenTunic: '#2e6f6a',
  bramCoat: '#2f4f6e',
  bramBeard: '#e8e2d4',
  catOrange: '#d97b2e',
  mothWing: '#e9e4f5',
};

export const FONT = 'Georgia, "Times New Roman", serif';
export const UI_FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best (fastest) finish is kept between visits (this browser only). */
export const BEST_KEY = 'brass-cuckoo.best-seconds';

/**
 * Hotspot rectangles in logical coordinates, and where Wren stands to use them.
 * Order matters: the first hotspot whose shape contains the click wins, so small
 * things (moth, key, cuckoo) are listed before the big thing they sit on.
 */
export const HOTSPOTS = [
  { id: 'cuckoo', label: 'the brass cuckoo', shape: 'circle', x: 640, y: 34, r: 36, standX: 640 },
  { id: 'moth', label: 'the moon-moth', shape: 'circle', x: 268, y: 316, r: 26, standX: 250 },
  { id: 'key', label: 'the brass key', shape: 'circle', x: 885, y: 548, r: 22, standX: 885 },
  { id: 'clock', label: 'the great clock', shape: 'circle', x: 640, y: 168, r: 126, standX: 640 },
  { id: 'window', label: 'the window', shape: 'rect', x: 70, y: 70, w: 230, h: 260, standX: 220 },
  { id: 'bram', label: 'Bram the clockmaker', shape: 'rect', x: 712, y: 296, w: 104, h: 304, standX: 700 },
  { id: 'cat', label: 'Marmalade the cat', shape: 'rect', x: 816, y: 436, w: 128, h: 74, standX: 880 },
  { id: 'drawer', label: 'the drawer', shape: 'rect', x: 800, y: 500, w: 170, h: 120, standX: 885 },
  { id: 'musicbox', label: 'the music box', shape: 'rect', x: 972, y: 372, w: 168, h: 84, standX: 1010 },
  { id: 'bench', label: 'the workbench', shape: 'rect', x: 880, y: 440, w: 360, h: 180, standX: 1010 },
  { id: 'rug', label: 'the rug', shape: 'rect', x: 360, y: 596, w: 440, h: 52, standX: 580 },
];
