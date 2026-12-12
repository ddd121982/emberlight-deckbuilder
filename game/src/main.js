// Emberlight's entry point: fit the 1280x720 canvas to the window, build a run
// (or stage a screenshot scene from ?shot=), then loop — update the floating
// numbers and hit flashes, draw the frame, and let the input layer drive it.

import { attachInput } from './input.js';
import { renderGame, VIEW_H, VIEW_W } from './render.js';
import { createRun } from './run.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number.parseInt(params.get('seed') || '7', 10) || 7;

const run = shot ? stageShot(shot) : createRun(seed);
// In a screenshot scene the clock is frozen, so embers and pulses never move.
const frozenNow = 4000;
let hot = [];

/** Fit the 1280x720 canvas into the window, keeping its aspect. */
function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

/** Map a client point to the game's 1280x720 logical coordinates. */
function toLogical(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * VIEW_W,
    y: ((clientY - rect.top) / rect.height) * VIEW_H,
  };
}

attachInput(canvas, run, () => hot, toLogical);

let last = performance.now();
function frame(now) {
  const dt = Math.min(100, now - last);
  last = now;
  if (!shot) {
    // Fade the floating damage numbers and the enemies' hit flashes.
    for (const floater of run.floaters) floater.life -= dt / 900;
    run.floaters = run.floaters.filter((f) => f.life > 0);
    if (run.combat) {
      for (const enemy of run.combat.enemies) {
        enemy.flash = Math.max(0, enemy.flash - dt / 300);
        enemy.shake = Math.max(0, enemy.shake - dt / 250);
      }
    }
  }
  hot = renderGame(ctx, run, shot ? frozenNow : now);
  const screenName = run.screen === 'combat' && run.combat
    ? `Combat, turn ${run.combat.turn}, ${run.combat.energy} energy, ${run.combat.hand.length} cards in hand`
    : run.screen;
  status.textContent = `Emberlight: ${screenName}. Health ${run.hp} of ${run.maxHp}, ${run.gold} gold.`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
