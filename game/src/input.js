// input.js — keyboard turns only: arrows / WASD / HJKL move, 1-4 choose
// in encounters and barter, . waits, N starts a new seed.

const KEY_ACTIONS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right',
  k: 'up', j: 'down', h: 'left', l: 'right',
  '.': 'wait', ' ': 'wait',
  1: '1', 2: '2', 3: '3', 4: '4',
};

/** Attach keyboard control. onAction(action) runs one turn; onNewSeed()
 *  restarts with a fresh seed. Returns a detach function. */
export function attachKeyboard(onAction, onNewSeed) {
  const handler = (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === 'n') { onNewSeed(); return; }
    const action = KEY_ACTIONS[key];
    if (!action) return;
    event.preventDefault();
    onAction(action);
  };
  window.addEventListener('keydown', handler);
  return () => window.removeEventListener('keydown', handler);
}
