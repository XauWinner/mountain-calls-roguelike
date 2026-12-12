// catalog.js — every named thing in the pass: gear, beasts, regions, quests.
// Glyphs are original ASCII art drawn for this game; each entry says what it
// does so the encounter cards and gear panel can print real numbers.

/** Gear the adventurer can find, buy at a cairn, and carry home again. */
export const GEAR = {
  rope:      { glyph: '(', name: 'Coil of Rope',    tag: 'cross meltwater ~ safely' },
  crampons:  { glyph: '}', name: 'Iron Crampons',   tag: 'cross scree % safely' },
  cloak:     { glyph: ']', name: 'Wool Cloak',      tag: 'stops killing-cold drain' },
  lantern:   { glyph: ':', name: 'Storm Lantern',   tag: 'cross dark cave C safely' },
  axe:       { glyph: '/', name: 'Ice Axe',         tag: 'STRIKE +3 damage' },
  charm:     { glyph: '&', name: 'Salt Charm',      tag: 'PARLEY costs half' },
  rations:   { glyph: 'o', name: 'Trail Rations',   tag: 'heal 8 HP in encounter' },
  smoke:     { glyph: '?', name: 'Smoke Bomb',      tag: 'RETREAT free' },
  bell:      { glyph: '!', name: 'Silver Bell',     tag: 'breaks curse, beast flees' },
  pitons:    { glyph: 'i', name: 'Iron Pitons',     tag: 'climb avalanche %' },
  herbs:     { glyph: ',', name: 'Herb Bundle',     tag: 'calm dweller, heal 4' },
  mapscrap:  { glyph: '[', name: 'Map Scrap',       tag: 'clue: exact region' },
};

/** Ordinary pass-dwellers. Every one of them offers the same four-way
 *  tactical choice; their numbers are what make the choice real. */
export const ENEMIES = {
  lynx:   { glyph: 'l', name: 'Snow Lynx',    hp: 9,  bite: 3, parleySalt: 2, wants: 'salt and a wide berth' },
  goat:   { glyph: 'g', name: 'Rock Goat',    hp: 7,  bite: 2, parleySalt: 1, wants: 'a handful of trail food' },
  bandit: { glyph: 'b', name: 'Pass Bandit',  hp: 12, bite: 4, parleySalt: 4, wants: 'a toll, paid in salt' },
  raven:  { glyph: 'r', name: 'Raven Thief',  hp: 6,  bite: 2, parleySalt: 2, wants: 'something shiny' },
  wolf:   { glyph: 'w', name: 'Frost Wolf',   hp: 11, bite: 4, parleySalt: 3, wants: 'meat, not a fight' },
  wraith: { glyph: 'W', name: 'Ice Wraith',   hp: 13, bite: 5, parleySalt: 5, wants: 'a bell rung, or warmth' },
  bear:   { glyph: 'B', name: 'Cave Bear',    hp: 16, bite: 6, parleySalt: 4, wants: 'to be left asleep' },
  troll:  { glyph: 'T', name: 'Stone Troll',  hp: 18, bite: 6, parleySalt: 6, wants: 'a riddle and a toll' },
};

/** The nine connected regions of the pass, west gate to summit shrine. */
export const REGION_NAMES = [
  'West Gate Pines', 'Cairn of True Clues', 'Meltwater Ford',
  'Goat Ledges', 'Scree Stair', 'Cairn Market',
  'Killing Cold', 'Dark Cave Mouth', 'Summit Shrine',
];

/** The three quests a seed can set; exactly one per seed. */
export const QUESTS = {
  relic: {
    title: 'RECOVER THE RELIC',
    goal: 'Take the Sun Relic * from its shrine, then walk home west.',
    done: 'Relic in your pack. The pass knows. Go home.',
  },
  curse: {
    title: 'BREAK THE CURSE',
    goal: 'Ring the Silver Bell ! at the curse altar +, then walk home.',
    done: 'The curse is broken. The pass is angry. Go home.',
  },
  beast: {
    title: 'DRIVE OUT THE BEAST',
    goal: 'Face the Summit Beast B in its lair and drive it out, then home.',
    done: 'The beast is driven out. The pass stirs. Go home.',
  },
};

/** Terrain glyphs and what they cost to cross without the right gear. */
export const TERRAIN = {
  '#': { name: 'rock wall', walkable: false },
  '^': { name: 'peak', walkable: false },
  '"': { name: 'pine', walkable: false },
  '.': { name: 'pass path', walkable: true },
  ',': { name: 'snowfield', walkable: true },
  '*': { name: 'shrine snow', walkable: true },
  '~': { name: 'meltwater', walkable: true, gear: 'rope', cost: 3, costText: '-3 HP, swept back' },
  '%': { name: 'scree', walkable: true, gear: 'crampons', cost: 2, costText: '-2 HP, you slip' },
  '=': { name: 'ice bridge', walkable: true },
  'C': { name: 'dark cave', walkable: true, gear: 'lantern', cost: 2, costText: '-2 HP in the dark' },
  '>': { name: 'east gate', walkable: true },
  '<': { name: 'west gate', walkable: true },
};
