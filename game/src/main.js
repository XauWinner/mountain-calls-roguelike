// main.js — boots When the Mountain Calls in the browser: reads ?seed= and
// ?shot=, wires keyboard turns to the run state, redraws after every turn.
// Fully offline: no network request, no storage, no cookies.
import { attachKeyboard } from './input.js';
import { drawGame, VIEW_H, VIEW_W } from './render.js';
import { applyShotScene } from './shots.js';
import { createRun, runSummary, takeTurn } from './state.js';

const params = new URLSearchParams(window.location.search);
const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

let seed = params.get('seed') || 'MOUNTAIN-1';
let state = createRun(seed);
if (params.get('shot')) applyShotScene(state, params.get('shot'));

function redraw() {
  drawGame(ctx, state);
  status.textContent = runSummary(state);
}

attachKeyboard(
  (action) => { takeTurn(state, action); redraw(); },
  () => {
    seed = `MOUNTAIN-${Math.floor(Math.random() * 90000 + 10000)}`;
    state = createRun(seed);
    redraw();
  },
);

redraw();
