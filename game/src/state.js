// state.js — one run of the pass: movement on keyboard turns, gear gating
// danger, cairn barter, the quest objective, the changed walk home, death.
import { GEAR, TERRAIN } from './catalog.js';
import { buildEncounterOptions, hasGear, resolveEncounterChoice } from './encounter.js';
import { makeRng } from './random.js';
import { MAP_H, MAP_W, changePassForReturn, generatePass } from './world.js';

export { buildEncounterOptions, hasGear };

/** Start a fresh run for a seed. Deterministic. */
export function createRun(seed) {
  const pass = generatePass(seed);
  const start = pass.regions[0].path[0];
  return {
    seed: String(seed), pass, rng: makeRng(`${seed}-run`),
    region: 1, x: start.x + 1, y: start.y,
    hp: 24, maxHp: 24, supplies: 6, salt: 6, turns: 0, marks: 0,
    gear: [], phase: 'outbound', // outbound -> return -> won | dead
    encounter: null, barter: null, outcome: '', curseBurden: false,
    log: [
      `The mountain calls. ${pass.quest.title} — ${pass.quest.goal}`,
      pass.clue,
      'Walk east >. Gear gates danger: find it before you need it.',
    ],
  };
}

export function currentRegion(state) {
  return state.pass.regions[state.region - 1];
}

export function tileAt(state, x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return '#';
  return currentRegion(state).grid[y][x];
}

function say(state, lines) {
  for (const line of lines) state.log.push(line);
  state.log = state.log.slice(-6);
}

function die(state, why) {
  state.hp = 0;
  state.phase = 'dead';
  state.outcome = `Died in Region ${state.region} (${currentRegion(state).name}): ${why}. ` +
    `Quest unfinished: ${state.pass.quest.title}. Death ends the run.`;
  say(state, ['DEATH ENDS THE RUN.', state.outcome]);
}

function hurt(state, amount, why) {
  state.hp -= amount;
  say(state, [`${why}: -${amount} HP (now ${Math.max(0, state.hp)}/${state.maxHp}).`]);
  if (state.hp <= 0) die(state, why);
}

/** Barter offers at a cairn trader: the pass market, three honest trades.
 *  Gating gear (lantern, crampons, cloak) heads the list — the trader sells
 *  the answer to danger still ahead, not just comfort. */
export function buildBarterOffers(state) {
  const wanted = ['lantern', 'crampons', 'cloak', 'smoke', 'rations', 'herbs', 'charm', 'pitons', 'rope']
    .filter((g) => !hasGear(state, g));
  const offers = wanted.slice(0, 3).map((gear, i) => ({
    key: String(i + 1), gear,
    detail: `${GEAR[gear].glyph} ${GEAR[gear].name} — ${GEAR[gear].tag}`,
    costSalt: 3 + i, costSupplies: i === 2 ? 1 : 0,
  }));
  return offers;
}

export function resolveBarterChoice(state, choice) {
  const offers = buildBarterOffers(state);
  const offer = offers[choice];
  if (!offer) { state.barter = null; say(state, ['You leave the cairn trader $ to its stones.']); return; }
  if (state.salt < offer.costSalt || state.supplies < offer.costSupplies) {
    say(state, [`Not enough to trade for ${GEAR[offer.gear].name} (needs ${offer.costSalt} salt).`]);
    return;
  }
  state.salt -= offer.costSalt;
  state.supplies -= offer.costSupplies;
  state.gear.push(offer.gear);
  state.barter = null;
  say(state, [`Barter done: ${GEAR[offer.gear].glyph} ${GEAR[offer.gear].name} is yours (-${offer.costSalt} salt).`]);
}

/** The true clue as the player reads it. A Map Scrap [ sharpens it from
 *  direction+region to the exact end of the exact region. */
export function clueText(state) {
  if (!hasGear(state, 'mapscrap')) return state.pass.clue;
  const quest = state.pass.quest;
  return `${state.pass.clue} Map Scrap [: it waits at the EAST end of Region ${quest.region} — follow the path to its end.`;
}

function completeObjective(state) {
  const quest = state.pass.quest;
  if (quest.kind === 'curse' && !hasGear(state, 'bell')) {
    state.curseBurden = true;
    say(state, ['The curse altar + hums. Without the Silver Bell ! you shoulder the curse burden: -1 HP every 8 turns, carried home. Ring a bell here to break it clean.']);
    return;
  }
  if (state.curseBurden) {
    state.curseBurden = false;
    say(state, ['The Silver Bell ! rings at the altar — the curse burden lifts. No more -1 HP every 8 turns.']);
  }
  state.phase = 'return';
  const changes = changePassForReturn(state.pass);
  say(state, [quest.done, 'THE PASS HAS CHANGED ON THE WAY BACK:', ...changes,
    'Walk WEST < through all 9 regions to the West Gate. Gear and Marks carry over.']);
}

function enterTile(state, x, y) {
  const region = currentRegion(state);
  const tile = tileAt(state, x, y);

  // Region gates: east gate advances, west gate retreats (or wins at home).
  if (tile === '>' && state.region < 9) {
    state.region += 1;
    const entry = currentRegion(state).path[0];
    state.x = entry.x + 1; state.y = entry.y;
    say(state, [`Region ${state.region}/9 — ${currentRegion(state).name}. ${currentRegion(state).hazardNote}`]);
    return;
  }
  if (tile === '<') {
    if (state.region === 1 && state.phase === 'return') {
      state.phase = 'won';
      state.outcome = `HOME. ${state.pass.quest.title} complete in ${state.turns} turns, ` +
        `${state.hp}/${state.maxHp} HP left, ${state.marks} Mountain Marks carried home. ` +
        `The pass changed behind you — and you crossed it twice.`;
      say(state, [state.outcome]);
      return;
    }
    if (state.region > 1) {
      state.region -= 1;
      const path = currentRegion(state).path;
      const entry = path[path.length - 1];
      state.x = entry.x - 1; state.y = entry.y;
      say(state, [`Back west: Region ${state.region}/9 — ${currentRegion(state).name}.`]);
      return;
    }
  }

  state.x = x; state.y = y;

  // Gear pickup.
  const item = region.items.find((i) => i.x === x && i.y === y);
  if (item) {
    region.items = region.items.filter((i) => i !== item);
    if (!hasGear(state, item.gear)) state.gear.push(item.gear);
    say(state, [`Picked up ${GEAR[item.gear].glyph} ${GEAR[item.gear].name}: ${GEAR[item.gear].tag}.`]);
  }

  // Cairn trader opens the barter market.
  if (region.trader && region.trader.x === x && region.trader.y === y) {
    state.barter = region.trader;
    say(state, [`${region.trader.name}: three trades, keys 1-3. Any other key walks away.`]);
    return;
  }

  // Quest objective.
  if (region.objective && region.objective.x === x && region.objective.y === y
      && state.phase === 'outbound') {
    if (state.pass.quest.kind !== 'beast') completeObjective(state);
    else say(state, ['The Summit Beast B fills its lair. Choose: 1 STRIKE, 2 USE GEAR, 3 PARLEY, 4 RETREAT.']);
  }
}

/** Eating and starvation tick on turns: one supply feeds 100 turns of
 *  marching, and with an empty pack the mountain takes -1 HP every 20
 *  turns instead — supplies are a real clock, not decoration. */
function tickSupplies(state) {
  if (state.phase === 'won' || state.phase === 'dead') return;
  if (state.supplies > 0 && state.turns % 100 === 0) {
    state.supplies -= 1;
    say(state, [`You eat on the march (supplies ${state.supplies}).`]);
  } else if (state.supplies === 0 && state.turns % 20 === 0) {
    hurt(state, 1, 'Starving with an empty pack');
  }
}

/** One keyboard turn: move, or resolve an open encounter / barter. */
export function takeTurn(state, action) {
  if (state.phase === 'won' || state.phase === 'dead') return state;

  if (state.encounter) {
    const enemy = state.encounter;
    const choice = ['1', '2', '3', '4'].indexOf(action);
    if (choice >= 0) {
      const wasBeast = enemy.beast;
      say(state, resolveEncounterChoice(state, enemy, choice));
      if (state.retreatTo && state.phase !== 'dead') {
        // Process the tile the retreat landed on: hazard cost, pickup,
        // trader, objective — exactly as if walked onto.
        const { x, y } = state.retreatTo;
        state.retreatTo = null;
        const tile = tileAt(state, x, y);
        const terrain = TERRAIN[tile] || TERRAIN['#'];
        if (terrain.gear && !hasGear(state, terrain.gear)
            && !(tile === '%' && hasGear(state, 'pitons'))) {
          hurt(state, terrain.cost,
            `Retreat lands in ${tile} ${terrain.name} without ${GEAR[terrain.gear].name} (${terrain.costText})`);
        }
        if (state.phase !== 'dead') enterTile(state, x, y);
      }
      if (wasBeast && state.phase === 'outbound' && !state.encounter
          && !currentRegion(state).enemies.includes(enemy)) {
        completeObjective(state);
      }
      tickSupplies(state);
    }
    return state;
  }
  if (state.barter) {
    const choice = ['1', '2', '3'].indexOf(action);
    resolveBarterChoice(state, choice);
    return state;
  }

  const moves = {
    up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
    wait: [0, 0],
  };
  const move = moves[action];
  if (!move) return state;
  const nx = state.x + move[0];
  const ny = state.y + move[1];
  const tile = tileAt(state, nx, ny);
  const terrain = TERRAIN[tile] || TERRAIN['#'];
  if (!terrain.walkable) {
    say(state, [`${tile} ${terrain.name} blocks you.`]);
    return state;
  }

  // Stepping onto a dweller opens the tactical encounter, never auto-combat.
  const enemy = currentRegion(state).enemies.find((e) => e.x === nx && e.y === ny);
  state.turns += 1;
  if (enemy) {
    state.encounter = enemy;
    say(state, [`ENCOUNTER: ${enemy.kind} blocks the path. Four choices, keys 1-4 — read the numbers.`]);
    return state;
  }

  // Hazard gating: the right gear crosses free, the wrong pack pays HP.
  if (terrain.gear && !hasGear(state, terrain.gear)
      && !(tile === '%' && hasGear(state, 'pitons'))) {
    hurt(state, terrain.cost,
      `${tile} ${terrain.name} without ${GEAR[terrain.gear].name} (${terrain.costText})`);
    if (state.phase === 'dead') return state;
  } else if (terrain.gear) {
    say(state, [`${GEAR[terrain.gear].glyph} ${GEAR[terrain.gear].name} carries you over ${tile} ${terrain.name}.`]);
  }

  enterTile(state, nx, ny);

  // Killing cold and the curse burden tick on turns, carried across regions.
  if (currentRegion(state).cold && !hasGear(state, 'cloak') && state.turns % 6 === 0) {
    hurt(state, 1, 'Killing cold without a Wool Cloak ]');
  }
  if (state.curseBurden && state.turns % 8 === 0 && state.phase !== 'dead') {
    hurt(state, 1, 'The curse burden you carry');
  }
  tickSupplies(state);
  return state;
}

/** One-line run summary for tests and the outcome panel. */
export function runSummary(state) {
  return [
    `seed=${state.seed}`, `phase=${state.phase}`, `region=${state.region}/9`,
    `hp=${state.hp}/${state.maxHp}`, `turns=${state.turns}`,
    `gear=${state.gear.join(',')}`, `salt=${state.salt}`,
    `supplies=${state.supplies}`, `marks=${state.marks}`,
    `quest=${state.pass.quest.kind}@${state.pass.quest.region}`,
  ].join(' ');
}
