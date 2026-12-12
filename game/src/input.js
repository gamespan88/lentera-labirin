// input.js — keyboard (WASD/arrows, C chalk, F flare, R restart, Enter next)
// and click-to-walk. Held directions are exposed so movement stays continuous.
const KEY_DIRS = {
  arrowup: 'up', w: 'up', arrowright: 'right', d: 'right',
  arrowdown: 'down', s: 'down', arrowleft: 'left', a: 'left',
};
export function createInput(canvas, handlers) {
  const held = [];
  window.addEventListener('keydown', (event) => {
    const k = event.key.toLowerCase();
    if (KEY_DIRS[k]) {
      event.preventDefault();
      if (!held.includes(KEY_DIRS[k])) held.push(KEY_DIRS[k]);
      handlers.onDirection(KEY_DIRS[k]);
    } else if (k === 'c') handlers.onChalk();
    else if (k === 'f') handlers.onFlare();
    else if (k === 'r') handlers.onRestart();
    else if (k === 'enter' || k === ' ') { event.preventDefault(); handlers.onConfirm(); }
    handlers.onAnyKey();
  });
  window.addEventListener('keyup', (event) => {
    const dir = KEY_DIRS[event.key.toLowerCase()];
    const i = held.indexOf(dir);
    if (i >= 0) held.splice(i, 1);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    handlers.onAnyKey();
    handlers.onClick(x, y);
  });
  return { heldDirection: () => held[held.length - 1] || null };
}
