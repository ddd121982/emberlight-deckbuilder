// Emberlight's input: mouse clicks on the regions the renderer reports, and the
// keyboard (1-7 play cards, E ends the turn, Enter starts, R restarts). Hovering a
// card lifts it; clicking a card that needs a target selects it, then an enemy.

import { cardStats } from './cards.js';
import {
  chooseReward, endTurn, enterNode, leaveShop, playCard, restHeal, restUpgrade,
  restartRun, say, shopBuy, shopHeal, shopRemove, startGame,
} from './run.js';

/** The region under (x, y) in logical coordinates, topmost last. */
function hitAt(hot, x, y) {
  for (let i = hot.length - 1; i >= 0; i -= 1) {
    const r = hot[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r;
  }
  return null;
}

/** Handle one click on a region. */
export function handleClick(run, region) {
  if (!region) return;
  const c = run.combat;
  switch (region.id) {
    case 'title-start':
      startGame(run);
      return;
    case 'node':
      enterNode(run, region.data);
      return;
    case 'card': {
      if (!c) return;
      const card = c.hand[region.data];
      if (!card) return;
      const stats = cardStats(card);
      if (c.selected === region.data) {
        c.selected = -1;
        return;
      }
      if (stats.target === 'enemy') {
        c.selected = region.data;
      } else {
        playCard(run, region.data, -1);
      }
      return;
    }
    case 'enemy': {
      if (!c) return;
      if (c.selected >= 0) playCard(run, c.selected, region.data);
      return;
    }
    case 'end-turn':
      endTurn(run);
      return;
    case 'reward-card':
      chooseReward(run, region.data);
      return;
    case 'reward-skip':
      chooseReward(run, -1);
      return;
    case 'rest-heal':
      restHeal(run);
      return;
    case 'rest-upgrade':
      restUpgrade(run);
      return;
    case 'shop-card':
      shopBuy(run, region.data);
      return;
    case 'shop-remove':
      run.shopRemoving = true;
      say(run, 'Click a card below to remove it from your deck.');
      return;
    case 'shop-remove-card':
      shopRemove(run, region.data);
      run.shopRemoving = false;
      return;
    case 'shop-heal':
      shopHeal(run);
      return;
    case 'shop-leave':
      leaveShop(run);
      return;
    case 'restart':
      restartRun(run);
      return;
    case 'draw-pile':
      say(run, `Draw pile: ${c ? c.drawPile.length : 0} cards left.`);
      return;
    case 'discard-pile':
      say(run, `Discard pile: ${c ? c.discardPile.length : 0} cards spent.`);
      return;
    case 'intent': {
      if (c && c.enemies[region.data]) say(run, `${c.enemies[region.data].name} plans: ${c.enemies[region.data].intent.label}.`);
      return;
    }
    default:
      return;
  }
}

/** Handle one key press. */
export function handleKey(run, key) {
  const k = key.toLowerCase();
  if (run.screen === 'title' && (k === 'enter' || k === ' ')) {
    startGame(run);
    return;
  }
  if ((run.screen === 'victory' || run.screen === 'defeat') && k === 'r') {
    restartRun(run);
    return;
  }
  if (run.screen !== 'combat' || !run.combat) return;
  const c = run.combat;
  if (k === 'e' || k === ' ') {
    endTurn(run);
    return;
  }
  if (k === 'escape') {
    c.selected = -1;
    return;
  }
  const digit = Number.parseInt(k, 10);
  if (digit >= 1 && digit <= c.hand.length) {
    const index = digit - 1;
    const card = c.hand[index];
    if (!card) return;
    const stats = cardStats(card);
    if (c.selected === index) {
      c.selected = -1;
    } else if (stats.target === 'enemy') {
      c.selected = index;
    } else {
      playCard(run, index, -1);
    }
  }
}

/**
 * Wire mouse and keyboard to a canvas. `getHot` returns the current frame's
 * clickable regions; `toLogical` maps a client point to 1280x720 coordinates.
 */
export function attachInput(canvas, run, getHot, toLogical) {
  canvas.addEventListener('mousemove', (event) => {
    const { x, y } = toLogical(event.clientX, event.clientY);
    const region = hitAt(getHot(), x, y);
    run.hoverCard = region && (region.id === 'card' || region.id === 'reward-card' || region.id === 'shop-card')
      ? region.data
      : -1;
    canvas.style.cursor = region ? 'pointer' : 'default';
  });
  canvas.addEventListener('mouseleave', () => {
    run.hoverCard = -1;
  });
  canvas.addEventListener('click', (event) => {
    const { x, y } = toLogical(event.clientX, event.clientY);
    handleClick(run, hitAt(getHot(), x, y));
  });
  window.addEventListener('keydown', (event) => {
    if (event.key === ' ' || event.key.startsWith('Arrow')) event.preventDefault();
    handleKey(run, event.key);
  });
}
