// Every tuning number, name and colour in one place. The playfield is a fixed
// 1280x800 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.
export const COLS = 63;
export const ROWS = 30;
export const REGION_W = 21;
export const REGION_H = 10;

// Region names, row-major, 1 to 9.
export const REGIONS = [
  'Base Camp', 'Pinewood', 'Wolf Den',
  'Icefall', 'Old Shrine', 'The Crag',
  'Old Mine', 'Storm Ridge', 'The Summit',
];

export const QUESTS = {
  relic: {
    id: 'relic',
    name: 'Recover the Sun Relic',
    goal: 'Bring the Sun Relic back to Base Camp.',
    targetGlyph: '$',
    targetName: 'Sun Relic',
    doneLine: 'RELIC TAKEN — the Sun Relic is yours.',
  },
  curse: {
    id: 'curse',
    name: 'Break the Mountain Curse',
    goal: 'Break the curse at the Summit altar.',
    targetGlyph: 'A',
    targetName: 'Cursed Altar',
    doneLine: 'CURSE BROKEN — the altar goes dark.',
  },
  beast: {
    id: 'beast',
    name: 'Drive Out the Beast',
    goal: 'Drive the Mountain Beast from the Summit.',
    targetGlyph: 'X',
    targetName: 'Mountain Beast',
    doneLine: 'BEAST DRIVEN OUT — the Summit is quiet.',
  },
};

// Gear: what it is, where the seed hides it, and what danger it opens.
export const GEAR = {
  rope: { name: 'Rope', glyph: '!', verb: 'cross the south chasm into the Summit' },
  crampons: { name: 'Crampons', glyph: '!', verb: 'cross the west ice bridge into the Summit' },
  torch: { name: 'Torch', glyph: '!', verb: 'burn brambles and scare wolves' },
  lantern: { name: 'Lantern', glyph: '!', verb: 'see in the dark Old Mine' },
  sword: { name: 'Mountain Sword', glyph: '!', verb: 'strike for 7 instead of 4' },
};

export const PLAYER = { hp: 30, stamina: 10, strike: 5, swordStrike: 8 };

export const ENEMIES = {
  wolf: { glyph: 'W', name: 'Wolf', hp: 8, dmg: 2, color: '#e5534b' },
  brigand: { glyph: 'B', name: 'Brigand', hp: 10, dmg: 3, color: '#f08c3c' },
  wraith: { glyph: 'R', name: 'Rock Wraith', hp: 12, dmg: 4, color: '#b678f0' },
  beast: { glyph: 'X', name: 'Mountain Beast', hp: 20, dmg: 4, color: '#ff4d6d' },
};

export const PALETTE = {
  backdrop: '#0d0f14',
  panel: '#161a24',
  panelLine: '#2a3040',
  text: '#e8e4d8',
  muted: '#8b93a3',
  accent: '#f2c94c',
  player: '#ffd94d',
  floor: '#9aa3b2',
  floorDark: '#4a5160',
  wall: '#6b7280',
  ice: '#7fd4e8',
  chasm: '#3a2a4a',
  bramble: '#7fae5a',
  clue: '#7fd4e8',
  gear: '#4fc3f7',
  relic: '#ffd94d',
  enemy: '#e5534b',
  good: '#7ddc8a',
  bad: '#ff6b6b',
  banner: '#ffb347',
};

export const FONT = '"Courier New", ui-monospace, Menlo, monospace';

/** Local-storage key for the best run (this browser only). */
export const BEST_KEY = 'mountain-calls.best';
