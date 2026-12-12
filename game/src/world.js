// world.js — builds the seeded mountain pass: nine connected regions,
// exactly one quest, one true clue, gear placed before the danger it gates.
import { ENEMIES, QUESTS, REGION_NAMES } from './catalog.js';
import { hashSeed, makeRng } from './random.js';

export const MAP_W = 44;
export const MAP_H = 26;

/** Which quest this seed sets, and in which region it waits. */
export function questForSeed(seed) {
  const h = hashSeed(seed);
  const kind = ['relic', 'curse', 'beast'][h % 3];
  const region = 7 + (Math.floor(h / 3) % 3); // regions 7, 8 or 9
  return { kind, region, ...QUESTS[kind] };
}

function blankRegion(rng, index) {
  // Each region has its own dominant ground character so the nine regions
  // read differently at a glance; speckle stays sparse so the path, gear
  // and landmarks carry the frame instead of noise.
  const pineChance = index === 0 ? 0.10 : 0.05;
  const shrineChance = index === 1 || index === 8 ? 0.08 : 0.03;
  const grid = [];
  for (let y = 0; y < MAP_H; y++) {
    const row = [];
    for (let x = 0; x < MAP_W; x++) {
      if (x === 0 || y === 0 || x === MAP_W - 1 || y === MAP_H - 1) row.push(rng.chance(0.6) ? '#' : '^');
      else if (rng.chance(pineChance)) row.push('"');
      else if (rng.chance(0.025)) row.push('#');
      else if (rng.chance(shrineChance)) row.push('*');
      else row.push(',');
    }
    grid.push(row);
  }
  // Carve the winding pass path from the west gate to the east gate.
  let y = Math.floor(MAP_H / 2);
  const path = [];
  for (let x = 1; x < MAP_W - 1; x++) {
    grid[y][x] = '.';
    path.push({ x, y });
    if (rng.chance(0.45)) {
      const step = rng.chance(0.5) ? -1 : 1;
      const ny = Math.max(3, Math.min(MAP_H - 4, y + step));
      grid[ny][x] = '.';
      y = ny;
    }
  }
  grid[path[0].y][0] = '<';
  grid[path[path.length - 1].y][MAP_W - 1] = '>';
  return { grid, path };
}

function paintBand(region, rng, glyph, bridgeGlyph) {
  // A hazard band across the whole region, with one honest crossing.
  const x = rng.int(18, 27);
  const bridgeY = rng.int(5, MAP_H - 6);
  for (let y = 1; y < MAP_H - 1; y++) {
    region.grid[y][x] = y === bridgeY ? bridgeGlyph : glyph;
    if (rng.chance(0.5)) region.grid[y][x + 1] = y === bridgeY ? '.' : glyph;
  }
  return { x, bridgeY };
}

function freeTileNear(region, rng, nearX) {
  for (let tries = 0; tries < 80; tries++) {
    const x = rng.int(Math.max(2, nearX - 6), Math.min(MAP_W - 3, nearX + 6));
    const y = rng.int(3, MAP_H - 4);
    if (region.grid[y][x] === ',' || region.grid[y][x] === '.') return { x, y };
  }
  return { x: 4, y: 4 };
}

/** Generate the whole pass for a seed. Pure and deterministic. */
export function generatePass(seed) {
  const rng = makeRng(seed);
  const quest = questForSeed(seed);
  const regions = REGION_NAMES.map((name, i) => {
    const { grid, path } = blankRegion(rng, i);
    return {
      index: i + 1, name, grid, path,
      items: [], enemies: [], trader: null, objective: null,
      cold: i + 1 >= 7, changed: false, hazardNote: '',
    };
  });

  // Hazards gate the deep pass; the gear that answers them lies earlier.
  const ford = paintBand(regions[2], rng, '~', '=');
  regions[2].hazardNote = 'Meltwater ~ : Rope ( crosses anywhere, bridge = is narrow.';
  const scree = paintBand(regions[4], rng, '%', '.');
  regions[4].hazardNote = 'Scree % : Crampons } or slip for -2 HP.';
  const cave = paintBand(regions[7], rng, 'C', 'C');
  regions[7].hazardNote = 'Dark cave C : Lantern : or grope for -2 HP.';
  regions[6].hazardNote = 'Killing cold: Wool Cloak ] or -1 HP every 6 turns.';
  void ford; void scree; void cave;

  // Gear placement: the answer always lies west of its danger.
  const placements = [
    [1, 'rations'], [2, 'rope'], [2, 'charm'], [3, 'axe'],
    [4, 'crampons'], [5, 'cloak'], [5, 'smoke'], [6, 'lantern'],
    [6, 'pitons'], [6, 'herbs'], [7, 'bell'], [3, 'mapscrap'],
  ];
  for (const [regionNo, gear] of placements) {
    const region = regions[regionNo - 1];
    region.items.push({ ...freeTileNear(region, rng, 10 + regionNo * 2), gear });
  }

  // Cairn traders: the barter market of the pass (regions 3 and 6).
  regions[2].trader = { ...freeTileNear(regions[2], rng, 8), name: 'Cairn Trader $' };
  regions[5].trader = { ...freeTileNear(regions[5], rng, 8), name: 'Cairn Market $' };

  // Ordinary dwellers, deeper regions mean worse numbers.
  const kindsByDepth = [
    [], ['goat', 'raven'], ['lynx', 'goat'], ['bandit', 'lynx'],
    ['wolf', 'raven'], ['bandit', 'wolf'], ['wraith', 'wolf'],
    ['bear', 'wraith'], ['troll', 'wraith'],
  ];
  regions.forEach((region, i) => {
    if (i === 0) return;
    const count = i >= 6 ? 3 : 2;
    for (let n = 0; n < count; n++) {
      const kind = rng.pick(kindsByDepth[i]);
      const spot = freeTileNear(region, rng, 12 + n * 10);
      region.enemies.push({ ...spot, kind, hp: ENEMIES[kind].hp, homeX: spot.x, homeY: spot.y });
    }
  });

  // The quest objective waits in its region, east of the path's middle.
  const questRegion = regions[quest.region - 1];
  const spot = freeTileNear(questRegion, rng, MAP_W - 10);
  questRegion.objective = { ...spot, kind: quest.kind };
  if (quest.kind === 'beast') {
    questRegion.enemies.push({ ...spot, kind: 'bear', hp: 20, homeX: spot.x, homeY: spot.y, beast: true });
  }

  // The one true clue: it always points the right way, by construction.
  const hazardWord = quest.region >= 8 ? 'past the dark cave C' : 'past the killing cold';
  const clue = `TRUE CLUE: the ${quest.kind} lies EAST in Region ${quest.region} (${REGION_NAMES[quest.region - 1]}), ${hazardWord}.`;

  return { seed: String(seed), quest, clue, regions };
}

/** Mutate the pass for the walk home: avalanche, risen water, new prowlers,
 *  and one frozen shortcut. Deterministic for the seed. */
export function changePassForReturn(pass) {
  const rng = makeRng(`${pass.seed}-return`);
  const changes = [];
  for (const region of pass.regions) {
    region.changed = true;
    // Avalanche rubble buries stretches of the old path.
    for (const tile of region.path) {
      if (tile.x > 6 && tile.x < MAP_W - 7 && rng.chance(0.16)) {
        region.grid[tile.y][tile.x] = '%';
      }
    }
    // Meltwater rises wherever it already ran.
    for (let y = 1; y < MAP_H - 1; y++) {
      for (let x = 1; x < MAP_W - 2; x++) {
        if (region.grid[y][x] === '~' && region.grid[y][x + 1] === ',') {
          region.grid[y][x + 1] = '~';
        }
      }
    }
    // A frozen shortcut (=) opens along the north wall.
    for (let x = 4; x < MAP_W - 4; x++) {
      if (region.grid[2][x] === ',' || region.grid[2][x] === '"') region.grid[2][x] = '=';
    }
    // Fresh prowlers move in behind you.
    if (region.index >= 2 && region.index <= 8) {
      const kind = rng.pick(['wolf', 'lynx', 'bandit', 'raven']);
      const spot = freeTileNear(region, rng, 22);
      region.enemies.push({ ...spot, kind, hp: ENEMIES[kind].hp, homeX: spot.x, homeY: spot.y, returnSpawn: true });
    }
  }
  changes.push('Avalanche % buried the old path — Pitons i / Crampons } climb it.');
  changes.push('Meltwater ~ rose one tile wider. A frozen shortcut = opened north.');
  changes.push('New prowlers hunt the pass behind you. Wind: cloak ] or bleed HP.');
  return changes;
}

/** Compact fingerprint of a pass, for determinism checks. */
export function passFingerprint(pass) {
  const parts = [pass.seed, pass.quest.kind, String(pass.quest.region), pass.clue];
  for (const region of pass.regions) {
    parts.push(region.grid.map((row) => row.join('')).join('/'));
    parts.push(region.items.map((i) => `${i.gear}@${i.x},${i.y}`).join(' '));
    parts.push(region.enemies.map((e) => `${e.kind}@${e.x},${e.y}`).join(' '));
  }
  return parts.join('|');
}
