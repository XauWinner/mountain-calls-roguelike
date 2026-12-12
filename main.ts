// main.ts — hand-in program for When the Mountain Calls (Node 22, stdlib only).
// Copies game/ (static, offline) and screenshots/ beside this file into
// /output and writes /output/dossier.json with make.fun's vendored game
// library, unchanged. Runs twice byte-identical: no clock, no randomness.
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The sealed gate's caps: dossier text 160 KiB, at most 4 screenshots of
// at most 256 KiB, game/ at most 993 entries and 48 MiB, paths <= 1000 B.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Guard the sealed gate locally: refuse early, with the measured number,
 *  rather than hand in a dossier the gate would reject. */
function preflightGate(): string[] {
  const problems: string[] = [];
  if (!existsSync(join(here, 'game', 'index.html'))) {
    problems.push('game/index.html is missing');
  }
  const shotsDir = join(here, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort()
    : [];
  if (shots.length < 3 || shots.length > 4) {
    problems.push(`screenshots/ holds ${shots.length} images (gate: 3 to 4)`);
  }
  for (const name of shots) {
    const bytes = statSync(join(shotsDir, name)).size;
    if (bytes > 262144) problems.push(`screenshots/${name} is ${bytes} bytes (gate: max 262144)`);
    if (!/\.(png|jpe?g)$/i.test(name)) problems.push(`screenshots/${name} is not PNG/JPEG`);
  }
  return problems;
}

function handInGame(): void {
  const problems = preflightGate();
  if (problems.length > 0) {
    for (const problem of problems) console.error(`main.ts: gate guard: ${problem}`);
    process.exitCode = 1;
    return;
  }
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}

handInGame();
