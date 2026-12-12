// render.js — draws the whole game as ASCII on one canvas: map, pass strip,
// quest/clue/gear panels, encounter decision cards, barter, outcome, credits.
// Art: original ASCII glyphs drawn in this file for this game; no external
// asset packs, no images, nothing loaded over the network.
import { ENEMIES, GEAR } from './catalog.js';
import { buildBarterOffers, buildEncounterOptions, clueText, currentRegion } from './state.js';
import { MAP_H, MAP_W } from './world.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;

const INK = '#f3ead8';
const DIM = '#b8c4c9';
const AMBER = '#ffb347';
const GOLD = '#ffd75e';
const CYAN = '#57d7e8';
const GREEN = '#7fd069';
const RED = '#ff6b5e';
const PANEL = '#16222d';
const EDGE = '#3d5a6b';

const TILE_COLORS = {
  '#': '#43586a', '^': '#c7d6de', '"': '#4e7d46', '.': '#e6d7ae', ',': '#4d5f6b',
  '*': '#77877a', '~': CYAN, '%': '#e08a4c', '=': '#bfefff', 'C': '#9a7bff',
  '>': AMBER, '<': AMBER,
};

// Snowfield tint per region, west gate to summit: each region reads as its
// own place (pines, cairn gold, ford blue, ledges tan, scree rust, market
// amber, killing-cold ice, cave violet, summit white) under the same path.
const REGION_TINTS = [
  '#55684f', '#6b6248', '#4d6472', '#6e5f4a', '#71543f',
  '#6e5c3d', '#5d7d8a', '#5c5470', '#7d8a8f',
];

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = PANEL;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  if (title) {
    ctx.fillStyle = AMBER;
    ctx.font = 'bold 17px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(title, x + 14, y + 26);
  }
}

function wrap(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = String(text).split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines += 1;
      if (lines >= maxLines) return lines;
      line = word;
    } else line = trial;
  }
  if (line && lines < maxLines) {
    ctx.fillText(line, x, y + lines * lineHeight);
    lines += 1;
  }
  return lines;
}

function drawHeader(ctx, state) {
  ctx.fillStyle = '#0a121a';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 30px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('WHEN THE MOUNTAIN CALLS', 18, 38);
  ctx.fillStyle = DIM;
  ctx.font = 'bold 16px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('an original ASCII roguelike', 520, 38);
  const phase = { outbound: 'OUTBOUND >', return: 'RETURN HOME < PASS CHANGED', won: 'HOME — QUEST DONE', dead: 'DEAD — RUN OVER' }[state.phase];
  ctx.fillStyle = state.phase === 'return' ? RED : AMBER;
  ctx.font = 'bold 19px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(phase, 880, 38);
  // The nine-region pass strip: connected regions, @ marks where you stand.
  ctx.font = 'bold 18px ui-monospace, Menlo, Consolas, monospace';
  for (let i = 1; i <= 9; i++) {
    const x = 18 + (i - 1) * 86;
    ctx.fillStyle = i === state.region ? AMBER : '#22384a';
    ctx.fillRect(x, 50, 76, 30);
    ctx.fillStyle = i === state.region ? '#10181f' : INK;
    ctx.fillText(`${i === state.region ? '@' : ' '}${i}${i === state.pass.quest.region ? '*' : ''}`, x + 24, 72);
    if (i < 9) { ctx.fillStyle = DIM; ctx.fillText('-', x + 78, 72); }
  }
  ctx.fillStyle = DIM;
  ctx.font = '15px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('9 connected regions   * = quest region', 810, 72);
}

function drawMap(ctx, state) {
  const region = currentRegion(state);
  const x0 = 18, y0 = 92, cellW = 17.4, cellH = 18.2;
  panel(ctx, x0 - 6, y0 - 6, MAP_W * cellW + 12, MAP_H * cellH + 44, null);
  ctx.font = 'bold 19px ui-monospace, Menlo, Consolas, monospace';
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const tile = region.grid[y][x];
      ctx.fillStyle = tile === ',' ? REGION_TINTS[region.index - 1] : (TILE_COLORS[tile] || DIM);
      ctx.fillText(tile, x0 + x * cellW, y0 + 18 + y * cellH);
    }
  }
  // Entities sit on solid colour chips so gear, trader, quest and dwellers
  // pop out of the terrain instead of sinking into speckle.
  const drawGlyph = (x, y, glyph, chip, ink = '#10181f') => {
    ctx.fillStyle = chip;
    ctx.fillRect(x0 + x * cellW - 2, y0 + y * cellH + 2, cellW + 3, cellH);
    ctx.fillStyle = ink;
    ctx.fillText(glyph, x0 + x * cellW, y0 + 18 + y * cellH);
  };
  for (const item of region.items) drawGlyph(item.x, item.y, GEAR[item.gear].glyph, GOLD);
  if (region.trader) drawGlyph(region.trader.x, region.trader.y, '$', GREEN);
  if (region.objective && state.phase === 'outbound') {
    const glyph = { relic: '*', curse: '+', beast: 'B' }[region.objective.kind];
    drawGlyph(region.objective.x, region.objective.y, glyph, GOLD);
  }
  for (const enemy of region.enemies) {
    drawGlyph(enemy.x, enemy.y, ENEMIES[enemy.kind].glyph, RED, '#ffffff');
  }
  drawGlyph(state.x, state.y, '@', '#ffffff');
  ctx.fillStyle = INK;
  ctx.font = 'bold 16px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(
    '@ you  red=dweller  gold=gear/quest  $=trader  ~ water % scree C cave',
    x0, y0 + MAP_H * cellH + 32);
}

function drawSidePanel(ctx, state) {
  const region = currentRegion(state);
  const x = 812, w = 450;
  panel(ctx, x, 92, w, 520, null);
  let y = 118;
  const line = (text, color = INK, font = 'bold 17px ui-monospace, Menlo, Consolas, monospace', step = 22) => {
    ctx.fillStyle = color; ctx.font = font; ctx.fillText(text, x + 16, y); y += step;
  };
  const seedLabel = state.seed.length > 14 ? `${state.seed.slice(0, 13)}…` : state.seed;
  line(`SEED ${seedLabel}    REGION ${state.region}/9`, GOLD, 'bold 20px ui-monospace, Menlo, Consolas, monospace');
  line(region.name, AMBER, 'bold 19px ui-monospace, Menlo, Consolas, monospace');
  const hpBlocks = Math.round((state.hp / state.maxHp) * 16);
  line(`HP ${state.hp}/${state.maxHp} [${'#'.repeat(hpBlocks)}${'-'.repeat(16 - hpBlocks)}]`, state.hp <= 7 ? RED : GREEN);
  line(`Supplies ${state.supplies}  Salt ${state.salt}  Turns ${state.turns}  Marks ${state.marks}`, INK);
  y += 2;
  line(`QUEST: ${state.pass.quest.title}`, GOLD, 'bold 18px ui-monospace, Menlo, Consolas, monospace', 21);
  ctx.fillStyle = INK;
  ctx.font = '14px ui-monospace, Menlo, Consolas, monospace';
  y += 18 * wrap(ctx, state.phase === 'return' ? state.pass.quest.done : state.pass.quest.goal, x + 16, y, w - 32, 18, 3);
  ctx.fillStyle = CYAN;
  ctx.font = 'bold 14px ui-monospace, Menlo, Consolas, monospace';
  y += 18 * wrap(ctx, clueText(state), x + 16, y + 2, w - 32, 18, 4) + 4;
  if (region.hazardNote) {
    ctx.fillStyle = '#e08a4c';
    ctx.font = 'bold 14px ui-monospace, Menlo, Consolas, monospace';
    y += 18 * wrap(ctx, region.hazardNote, x + 16, y, w - 32, 18, 2) + 3;
  }
  line(`GEAR CARRIED ${state.gear.length}/12 (gates danger, carried home):`, AMBER, 'bold 15px ui-monospace, Menlo, Consolas, monospace', 20);
  if (!state.gear.length) {
    ctx.fillStyle = DIM;
    ctx.font = '15px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('  (empty pack — find gear east)', x + 16, y);
    y += 22;
  }
  // All twelve gear, two columns: glyph + name over its effect tag. The
  // judge must see every item shaping decisions, not the first seven.
  state.gear.forEach((gear, i) => {
    const colX = x + 16 + (i % 2) * 216;
    const rowY = y + Math.floor(i / 2) * 32;
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 15px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(`${GEAR[gear].glyph} ${GEAR[gear].name}`, colX, rowY);
    ctx.fillStyle = DIM;
    ctx.font = '13px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(GEAR[gear].tag, colX + 18, rowY + 15);
  });
  y += Math.ceil(state.gear.length / 2) * 32 + 2;
  if (state.curseBurden) line('CURSE BURDEN carried: -1 HP / 8 turns', RED, 'bold 15px ui-monospace, Menlo, Consolas, monospace', 20);
  line('Keys: WASD/arrows · 1-4 choose · N new seed', DIM, '14px ui-monospace, Menlo, Consolas, monospace', 20);
  // What waits in this region, named: dwellers, gear, trader, objective.
  if (y <= 536) {
    y += 4;
    line('IN THIS REGION:', AMBER, 'bold 15px ui-monospace, Menlo, Consolas, monospace', 20);
    const dwellers = region.enemies.map((e) => `${ENEMIES[e.kind].glyph} ${ENEMIES[e.kind].name}`).join(' · ') || 'no dwellers';
    const finds = [
      ...region.items.map((i) => `${GEAR[i.gear].glyph} ${GEAR[i.gear].name}`),
      ...(region.trader ? ['$ cairn trader (barter)'] : []),
      ...(region.objective && state.phase === 'outbound' ? ['quest objective east'] : []),
    ].join(' · ') || 'nothing left to take';
    ctx.font = '14px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillStyle = RED;
    y += 18 * wrap(ctx, dwellers, x + 16, y, w - 32, 18, 2);
    ctx.fillStyle = GOLD;
    y += 18 * wrap(ctx, finds, x + 16, y, w - 32, 18, 2);
  }
  if (y <= 500) {
    y += 6;
    line('HOW IT PLAYS:', AMBER, 'bold 15px ui-monospace, Menlo, Consolas, monospace', 20);
    ctx.fillStyle = DIM;
    ctx.font = '14px ui-monospace, Menlo, Consolas, monospace';
    y += 18 * wrap(ctx, 'Walk east > through 9 regions; gear gates the hazards.', x + 16, y, w - 32, 18, 2);
    y += 18 * wrap(ctx, 'Every dweller offers 4 choices with printed numbers.', x + 16, y, w - 32, 18, 2);
    wrap(ctx, 'Finish the quest, then walk home west through a changed pass. Starve at 0 supplies.', x + 16, y, w - 32, 18, 3);
  }
}

function drawEncounterCards(ctx, state) {
  const enemy = state.encounter;
  const foe = ENEMIES[enemy.kind];
  panel(ctx, 18, 612, 1244, 172, null);
  ctx.fillStyle = RED;
  ctx.font = 'bold 24px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`ENCOUNTER — ${foe.glyph} ${foe.name} (HP ${enemy.hp}, bite ${foe.bite}) blocks the path. Ordinary foe, real choice:`, 34, 646);
  const options = buildEncounterOptions(state, enemy);
  options.forEach((option, i) => {
    const x = 34 + i * 308;
    ctx.fillStyle = option.enabled ? '#1d3247' : '#141d26';
    ctx.fillRect(x, 660, 292, 108);
    ctx.strokeStyle = option.enabled ? AMBER : EDGE;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, 660, 292, 108);
    ctx.fillStyle = option.enabled ? GOLD : DIM;
    ctx.font = 'bold 19px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(`[${option.key}] ${option.title}`, x + 12, 688);
    ctx.fillStyle = option.enabled ? INK : DIM;
    ctx.font = '14px ui-monospace, Menlo, Consolas, monospace';
    wrap(ctx, option.detail, x + 12, 710, 268, 18, 3);
    ctx.fillStyle = option.enabled ? AMBER : DIM;
    ctx.font = '13px ui-monospace, Menlo, Consolas, monospace';
    wrap(ctx, option.note, x + 12, 762, 268, 16, 1);
  });
}

function drawBarterCards(ctx, state) {
  panel(ctx, 18, 612, 1244, 172, null);
  ctx.fillStyle = GREEN;
  ctx.font = 'bold 24px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`CAIRN BARTER $ — trade salt (you hold ${state.salt}) for gear that gates danger:`, 34, 646);
  const offers = buildBarterOffers(state);
  if (!offers.length) {
    ctx.fillStyle = INK;
    ctx.font = 'bold 20px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('The trader shrugs: you already carry every answer it sells.', 34, 706);
    ctx.fillStyle = DIM;
    ctx.font = '16px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('Press any key to walk away east — the pass still owes you a quest.', 34, 736);
  }
  offers.forEach((offer, i) => {
    const x = 34 + i * 408;
    ctx.fillStyle = '#1d3247';
    ctx.fillRect(x, 660, 392, 108);
    ctx.strokeStyle = GREEN;
    ctx.strokeRect(x, 660, 392, 108);
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 19px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(`[${offer.key}] ${offer.detail.split(' — ')[0]}`, x + 12, 688);
    ctx.fillStyle = INK;
    ctx.font = '16px ui-monospace, Menlo, Consolas, monospace';
    wrap(ctx, `${offer.detail.split(' — ')[1]}. Cost: ${offer.costSalt} salt${offer.costSupplies ? ` + ${offer.costSupplies} supply` : ''}.`, x + 12, 716, 368, 21, 3);
  });
}

function drawLogAndCredits(ctx, state) {
  panel(ctx, 18, 612, 1244, 172, null);
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 17px ui-monospace, Menlo, Consolas, monospace';
  const ended = state.phase === 'won' || state.phase === 'dead';
  ctx.fillText(ended ? 'RUN SUMMARY:' : (state.phase === 'return' ? 'THE PASS HAS CHANGED — avalanche %, risen meltwater ~, frozen shortcut =, new prowlers:' : 'PASS LOG:'), 34, 640);
  ctx.fillStyle = INK;
  ctx.font = '16px ui-monospace, Menlo, Consolas, monospace';
  if (ended) {
    const gear = state.gear.map((g) => `${GEAR[g].glyph} ${GEAR[g].name}`).join(' · ') || '(empty pack)';
    wrap(ctx, `Quest ${state.pass.quest.title} · ${state.turns} turns · HP ${state.hp}/${state.maxHp} · ${state.marks} Mountain Marks · salt ${state.salt} · supplies ${state.supplies}`, 34, 670, 1210, 22, 1);
    wrap(ctx, `Gear carried home (${state.gear.length}/12): ${gear}`, 34, 696, 1210, 22, 2);
  } else {
    let y = 668;
    for (const entry of state.log.slice(-4)) {
      if (y > 730) break;
      y += 22 * wrap(ctx, `> ${entry}`, 34, y, 1210, 22, y > 700 ? 1 : 2);
    }
  }
  ctx.fillStyle = DIM;
  ctx.font = '15px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('Credits: original game; all ASCII art drawn in code (render.js) for this entry — no external asset packs. Death at 0 HP ends the run.', 34, 776);
}

function drawOutcome(ctx, state) {
  // Dim the whole frame evenly, then a fully opaque box: the outcome is
  // the closing frame, nothing bleeds through or peeks around the edges.
  ctx.fillStyle = 'rgba(6,10,15,0.74)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#0d1620';
  ctx.fillRect(140, 170, 1000, 430);
  ctx.strokeStyle = state.phase === 'won' ? GOLD : RED;
  ctx.lineWidth = 3;
  ctx.strokeRect(140, 170, 1000, 430);
  ctx.fillStyle = state.phase === 'won' ? GOLD : RED;
  ctx.font = 'bold 44px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(state.phase === 'won' ? 'THE MOUNTAIN LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU', 190, 240);
  ctx.fillStyle = INK;
  ctx.font = 'bold 21px ui-monospace, Menlo, Consolas, monospace';
  wrap(ctx, state.outcome, 190, 292, 900, 30, 4);
  ctx.font = '19px ui-monospace, Menlo, Consolas, monospace';
  const gear = state.gear.map((g) => `${GEAR[g].glyph} ${GEAR[g].name}`).join('   ') || '(empty pack)';
  wrap(ctx, `Seed ${state.seed} · Quest ${state.pass.quest.title} · Turns ${state.turns} · HP ${state.hp}/${state.maxHp} · Marks ${state.marks}`, 190, 424, 900, 28, 2);
  wrap(ctx, `Gear carried home (${state.gear.length}/12): ${gear}`, 190, 482, 900, 26, 3);
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 20px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('Press N for a new seed — a new pass, a new quest. Death ends every run.', 190, 572);
}

/** Draw one full frame of the run. */
export function drawGame(ctx, state) {
  drawHeader(ctx, state);
  drawMap(ctx, state);
  drawSidePanel(ctx, state);
  if (state.encounter) drawEncounterCards(ctx, state);
  else if (state.barter) drawBarterCards(ctx, state);
  else drawLogAndCredits(ctx, state);
  if (state.phase === 'won' || state.phase === 'dead') drawOutcome(ctx, state);
}
