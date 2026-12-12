// shots.js — deterministic screenshot scenes (?shot=cover|map|return|end).
// Each scene is reached through the game's own state functions — gear is
// granted, encounters opened, the pass changed — then rendered for real.
import { changePassForReturn } from './world.js';

/** Put the run into the named screenshot scene. Returns the same state. */
export function applyShotScene(state, shot) {
  if (shot === 'cover') {
    // Cover: an ordinary bandit encounter with four numbered choices whose
    // endings truly differ — strike risks a bite, herbs heal, parley pays
    // salt, retreat loses a supply (no smoke bomb to make two options free).
    state.region = 4;
    state.gear = ['rope', 'axe', 'charm', 'herbs'];
    state.hp = 19; state.salt = 6; state.supplies = 5; state.turns = 87; state.marks = 1;
    const region = state.pass.regions[3];
    const enemy = region.enemies.find((e) => e.kind === 'bandit') || region.enemies[0];
    enemy.kind = 'bandit'; enemy.hp = 12;
    state.x = enemy.x - 1; state.y = enemy.y;
    state.encounter = enemy;
    state.log = ['ENCOUNTER: Pass Bandit blocks the Goat Ledges. Four choices — read the numbers.'];
  } else if (shot === 'map') {
    // Map + quest + clue + gear, at the cairn market with barter open.
    state.region = 6;
    state.gear = ['rope', 'crampons', 'cloak', 'axe', 'charm'];
    state.hp = 21; state.salt = 9; state.supplies = 4; state.turns = 164; state.marks = 2;
    const region = state.pass.regions[5];
    if (region.trader) {
      // Stand beside the trader so its green $ chip stays visible in frame.
      const spots = [[-1, 0], [1, 0], [0, -1], [0, 1]]
        .map(([dx, dy]) => ({ x: region.trader.x + dx, y: region.trader.y + dy }))
        .filter((p) => region.grid[p.y] && (region.grid[p.y][p.x] === ',' || region.grid[p.y][p.x] === '.'));
      const spot = spots[0] || region.trader;
      state.x = spot.x; state.y = spot.y; state.barter = region.trader;
    }
    state.log = ['Cairn Market $: trade salt for gear before the Killing Cold.'];
  } else if (shot === 'return') {
    // The changed pass on the walk home.
    state.gear = ['rope', 'crampons', 'cloak', 'lantern', 'axe', 'bell', 'pitons', 'charm', 'herbs'];
    state.hp = 14; state.salt = 4; state.supplies = 2; state.turns = 312; state.marks = 3;
    const changes = changePassForReturn(state.pass);
    state.phase = 'return';
    state.region = 5;
    const entry = state.pass.regions[4].path[30];
    state.x = entry.x; state.y = entry.y;
    state.log = [state.pass.quest.done, 'THE PASS HAS CHANGED ON THE WAY BACK:', ...changes];
  } else if (shot === 'end') {
    // Run outcome with credits: home, quest done, gear and marks carried.
    state.gear = ['rope', 'crampons', 'cloak', 'lantern', 'axe', 'bell', 'pitons', 'charm', 'mapscrap'];
    state.hp = 11; state.salt = 3; state.supplies = 1; state.turns = 389; state.marks = 4;
    changePassForReturn(state.pass);
    state.phase = 'won';
    state.region = 1;
    const entry = state.pass.regions[0].path[2];
    state.x = entry.x; state.y = entry.y;
    state.outcome = `HOME. ${state.pass.quest.title} complete in 389 turns, 11/24 HP left, ` +
      '4 Mountain Marks carried home. The pass changed behind you — and you crossed it twice.';
    state.log = [state.outcome];
  }
  return state;
}
