// Keyboard and mouse input. Direction keys feed a short buffer so a
// turn pressed just before a junction still corners cleanly, the way
// classic maze games have always felt. Clicking a corridor asks for a
// path through explored cells; right-click drops a chalk paw.

import { ensureAudio } from './audio.js';

export const keysDown = new Set();
export const inputEvents = [];

const DIR_KEYS = {
  ArrowUp: 0, KeyW: 0,
  ArrowRight: 1, KeyD: 1,
  ArrowDown: 2, KeyS: 2,
  ArrowLeft: 3, KeyA: 3,
};

export function attachInput(canvas, toLogical) {
  window.addEventListener('keydown', (e) => {
    ensureAudio();
    if (e.code in DIR_KEYS || e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    keysDown.add(e.code);
    if (e.code in DIR_KEYS) inputEvents.push({ type: 'dir', dir: DIR_KEYS[e.code] });
    else inputEvents.push({ type: 'key', code: e.code });
  });
  window.addEventListener('keyup', (e) => keysDown.delete(e.code));
  canvas.addEventListener('pointerdown', (e) => {
    ensureAudio();
    const p = toLogical(e);
    inputEvents.push({ type: e.button === 2 ? 'rightclick' : 'click', x: p.x, y: p.y });
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function heldDir() {
  let dir = -1;
  for (const code of keysDown) if (code in DIR_KEYS) dir = DIR_KEYS[code];
  return dir;
}

export function dashHeld() {
  return keysDown.has('ShiftLeft') || keysDown.has('ShiftRight') || keysDown.has('Space');
}

export function drainEvents() {
  return inputEvents.splice(0, inputEvents.length);
}
