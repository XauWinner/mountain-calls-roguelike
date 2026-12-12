// encounter.js — the heart of the game: every ordinary encounter offers
// four real tactical choices with printed numbers, and each choice ends
// the encounter differently. No bump-to-attack.
import { ENEMIES, GEAR, TERRAIN } from './catalog.js';

export function hasGear(state, gear) {
  return state.gear.includes(gear);
}

/** Damage range of a STRIKE right now (the Ice Axe visibly changes it). */
export function strikeRange(state) {
  const bonus = hasGear(state, 'axe') ? 3 : 0;
  return { low: 4 + bonus, high: 7 + bonus };
}

/** Salt a PARLEY costs right now (the Salt Charm visibly halves it). */
export function parleyCost(state, enemy) {
  const base = ENEMIES[enemy.kind].parleySalt;
  return hasGear(state, 'charm') ? Math.ceil(base / 2) : base;
}

/** The gear answer to this enemy, if the pack holds one. */
export function gearAnswer(state, enemy) {
  if (enemy.beast && hasGear(state, 'bell')) return 'bell';
  if (enemy.kind === 'wraith' && hasGear(state, 'bell')) return 'bell';
  if (hasGear(state, 'smoke')) return 'smoke';
  if (hasGear(state, 'rations') && state.hp <= state.maxHp - 6) return 'rations';
  if (hasGear(state, 'herbs')) return 'herbs';
  return null;
}

/** Build the four option cards the player reads before choosing. */
export function buildEncounterOptions(state, enemy) {
  const foe = ENEMIES[enemy.kind];
  const strike = strikeRange(state);
  const cost = parleyCost(state, enemy);
  const answer = gearAnswer(state, enemy);
  const gearText = {
    bell: 'Ring the Silver Bell ! — it flees, no damage, bell kept.',
    smoke: 'Throw the Smoke Bomb ? — slip past free, bomb spent.',
    rations: 'Eat Trail Rations o — heal 8 HP, it watches, then leaves.',
    herbs: 'Offer the Herb Bundle , — it calms, you heal 4 HP, herbs spent.',
  }[answer] || 'No gear answers this one — find smoke, herbs or a bell.';
  return [
    {
      key: '1', title: 'STRIKE',
      detail: `Deal ${strike.low}-${strike.high} dmg. If it lives (HP ${enemy.hp}), it bites for ${foe.bite}.`,
      note: hasGear(state, 'axe') ? 'Ice Axe / included (+3).' : 'No axe: bare hands and a knife.',
      enabled: true,
    },
    {
      key: '2', title: answer ? `USE ${GEAR[answer].name.toUpperCase()}` : 'USE GEAR',
      detail: gearText,
      note: answer ? GEAR[answer].tag : 'Gear gates danger — carry an answer.',
      enabled: Boolean(answer),
    },
    {
      key: '3', title: 'PARLEY',
      detail: `Pay ${cost} salt (you hold ${state.salt}). It wants ${foe.wants}; it leaves, telling the way.`,
      note: hasGear(state, 'charm') ? 'Salt Charm & halves the toll.' : 'A Salt Charm & would halve this.',
      enabled: state.salt >= cost,
    },
    {
      key: '4', title: 'RETREAT',
      detail: hasGear(state, 'smoke')
        ? 'Fall back west. Smoke ? covers you: no supply lost, it keeps the path.'
        : 'Fall back west, lose 1 supply, it keeps the path and your shortcut.',
      note: 'Safe HP, costly journey.',
      enabled: true,
    },
  ];
}

function removeEnemy(state, enemy) {
  const region = state.pass.regions[state.region - 1];
  region.enemies = region.enemies.filter((e) => e !== enemy);
}

/** A walkable tile west of the enemy to retreat onto — never inside rock,
 *  pine or peak, never onto a gate or another dweller. Prefers about four
 *  tiles west on the enemy's row, then searches outward; falls back to the
 *  tile the player already stands on. */
function retreatTile(state, enemy) {
  const region = state.pass.regions[state.region - 1];
  const grid = region.grid;
  const open = (x, y) => {
    if (x < 1 || y < 1 || x >= grid[0].length - 1 || y >= grid.length - 1) return false;
    const tile = grid[y][x];
    if (!TERRAIN[tile] || !TERRAIN[tile].walkable) return false;
    if (tile === '<' || tile === '>') return false;
    return !region.enemies.some((e) => e !== enemy && e.x === x && e.y === y);
  };
  for (let back = 4; back <= 9; back++) {
    for (const dy of [0, -1, 1, -2, 2, -3, 3]) {
      if (open(enemy.x - back, enemy.y + dy)) return { x: enemy.x - back, y: enemy.y + dy };
    }
  }
  for (let radius = 1; radius <= 6; radius++) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= 0; dx++) {
        if (open(state.x + dx, state.y + dy)) return { x: state.x + dx, y: state.y + dy };
      }
    }
  }
  return { x: state.x, y: state.y };
}

function hurt(state, amount, why, lines) {
  state.hp -= amount;
  lines.push(`${why}: -${amount} HP (now ${Math.max(0, state.hp)}/${state.maxHp}).`);
}

/** Resolve one chosen option (0..3). Returns log lines; mutates state. */
export function resolveEncounterChoice(state, enemy, choice) {
  const foe = ENEMIES[enemy.kind];
  const lines = [];
  const options = buildEncounterOptions(state, enemy);
  if (!options[choice] || !options[choice].enabled) {
    return [`That choice is not open to you. Read the cards: 1-4.`];
  }
  state.turns += 1;

  if (choice === 0) { // STRIKE
    const { low, high } = strikeRange(state);
    const damage = state.rng.int(low, high);
    enemy.hp -= damage;
    lines.push(`You strike the ${foe.name} for ${damage} (its HP ${Math.max(0, enemy.hp)}).`);
    if (enemy.hp <= 0) {
      removeEnemy(state, enemy);
      state.salt += 2;
      state.supplies += 1;
      state.marks += 1;
      lines.push(`It falls. +2 salt and +1 supply from its cache, +1 Mountain Mark (carried home).`);
      state.encounter = null;
    } else {
      hurt(state, foe.bite, `The ${foe.name} bites back`, lines);
    }
  } else if (choice === 1) { // USE GEAR
    const answer = gearAnswer(state, enemy);
    if (answer === 'bell') {
      lines.push(`The Silver Bell ! rings. The ${foe.name} flees into the pines.`);
    } else if (answer === 'rations') {
      state.gear = state.gear.filter((g) => g !== 'rations');
      state.hp = Math.min(state.maxHp, state.hp + 8);
      lines.push(`You eat Trail Rations o (+8 HP, now ${state.hp}). It leaves, unimpressed.`);
    } else if (answer === 'herbs') {
      state.gear = state.gear.filter((g) => g !== 'herbs');
      state.hp = Math.min(state.maxHp, state.hp + 4);
      lines.push(`The Herb Bundle , calms the ${foe.name}; you bind your wounds (+4 HP, now ${state.hp}). It leaves in peace.`);
    } else {
      state.gear = state.gear.filter((g) => g !== answer);
      lines.push(`You use the ${GEAR[answer].name}. The ${foe.name} is gone; the path is yours.`);
    }
    removeEnemy(state, enemy);
    state.encounter = null;
  } else if (choice === 2) { // PARLEY
    const cost = parleyCost(state, enemy);
    state.salt -= cost;
    removeEnemy(state, enemy);
    state.encounter = null;
    lines.push(`You pay ${cost} salt. The ${foe.name} bows out: "${state.pass.clue}"`);
  } else { // RETREAT
    if (!hasGear(state, 'smoke')) {
      state.supplies = Math.max(0, state.supplies - 1);
      lines.push(`You fall back west, dropping 1 supply (${state.supplies} left). It keeps the path.`);
    } else {
      lines.push(`Smoke covers your retreat west. No supply lost; it keeps the path.`);
    }
    const landing = retreatTile(state, enemy);
    state.x = landing.x;
    state.y = landing.y;
    state.retreatTo = landing; // state.js processes the landing tile
    state.encounter = null;
  }

  if (state.hp <= 0) {
    state.hp = 0;
    state.phase = 'dead';
    state.outcome = `Died in Region ${state.region} (${state.pass.regions[state.region - 1].name}), ` +
      `quest unfinished: ${state.pass.quest.title}. The mountain keeps the rest.`;
    lines.push('DEATH ENDS THE RUN.');
  }
  return lines;
}
