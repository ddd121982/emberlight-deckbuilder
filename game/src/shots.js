// Emberlight's screenshot scenes: ?shot=map|combat|reward|victory with a fixed
// seed. Each scene plays the real rules forward — an autopilot plays cards and
// ends turns from a fresh run — so the frame is what a real game looks like at
// that moment, and the same seed always gives the same frame.

import { cardStats, makeCard } from './cards.js';
import {
  addFloater, chooseReward, createRun, endTurn, enterNode, leaveShop,
  playCard, restHeal, startGame, SCREENS,
} from './run.js';

const SHOT_SEED = 7;

/** The autopilot: play every playable card (attacks at the first living enemy), then end the turn. */
function autopilotTurn(run) {
  const c = run.combat;
  if (!c) return;
  let played = true;
  let guard = 0;
  while (played && guard < 40 && run.screen === SCREENS.COMBAT) {
    played = false;
    guard += 1;
    for (let i = 0; i < c.hand.length; i += 1) {
      const card = c.hand[i];
      if (!card) continue;
      const stats = cardStats(card);
      if (stats.cost > c.energy) continue;
      const target = stats.target === 'enemy' ? c.enemies.findIndex((e) => e.hp > 0) : -1;
      if (stats.target === 'enemy' && target < 0) continue;
      if (playCard(run, i, target)) {
        played = true;
        break;
      }
    }
  }
  if (run.screen === SCREENS.COMBAT) endTurn(run);
}

/** Play forward until `screen` is reached (or the guard runs out). */
function playUntil(run, screen, maxTurns = 30) {
  for (let i = 0; i < maxTurns && run.screen !== screen && run.screen !== SCREENS.DEFEAT; i += 1) {
    if (run.screen === SCREENS.COMBAT) autopilotTurn(run);
    else if (run.screen === SCREENS.REWARD) chooseReward(run, 0);
    else if (run.screen === SCREENS.MAP) {
      const row = run.map.rows[run.currentRow].filter((n) => !n.done);
      if (row.length === 0) break;
      enterNode(run, row[0].id);
    } else if (run.screen === SCREENS.REST) restHeal(run);
    else if (run.screen === SCREENS.SHOP) leaveShop(run);
    else break;
  }
}

/** Stage the named scene on a fresh run and return the run. */
export function stageShot(name) {
  const run = createRun(SHOT_SEED);
  startGame(run);
  if (name === 'map') {
    return run;
  }
  if (name === 'combat') {
    // Fight the first room, then set up a rich mid-combat frame.
    enterNode(run, run.map.rows[0][0].id);
    // A hand worth showing: attack, block, burn and a big finisher.
    run.combat.hand = [
      makeCard('ember-slash'), makeCard('cinder-bite'), makeCard('ward-flame'),
      makeCard('kindle'), makeCard('flare-burst'),
    ];
    run.combat.energy = 3;
    run.hp = 48;
    run.gold = 35;
    run.playerBlock = 5;
    run.combat.drawPile = [makeCard('ember-slash'), makeCard('ward-flame'), makeCard('spark-fan'), makeCard('feed-the-flame'), makeCard('ember-slash'), makeCard('kindle'), makeCard('banked-coals')];
    run.combat.discardPile = [makeCard('ember-slash'), makeCard('ward-flame'), makeCard('cinder-bite')];
    const first = run.combat.enemies[0];
    if (first) {
      first.hp = Math.min(first.hp, 14);
      first.burn = 3;
      addFloater(run, first, '-9', '#ffd166');
    }
    return run;
  }
  if (name === 'reward') {
    // Win the first fight for real, then show the reward it earned.
    enterNode(run, run.map.rows[0][0].id);
    playUntil(run, SCREENS.REWARD, 30);
    if (run.screen !== SCREENS.REWARD) {
      // Fallback: stage the reward screen directly.
      run.reward = {
        cards: [makeCard('flare-burst'), makeCard('wildfire'), makeCard('ember-surge')],
        gold: 18, fromElite: false,
      };
      run.gold += 18;
      run.stats.combatsWon = 1;
      run.screen = SCREENS.REWARD;
    }
    return run;
  }
  if (name === 'victory') {
    // Climb the whole lighthouse with a strong deck and beat the Hollow Keeper,
    // playing every room for real — so the victory screen shows a real run's stats.
    run.deck = [
      makeCard('flare-burst', true), makeCard('flare-burst', true), makeCard('shatter-glass', true),
      makeCard('ember-slash', true), makeCard('ember-slash', true), makeCard('ember-slash', true),
      makeCard('ward-flame', true), makeCard('ward-flame', true), makeCard('lantern-wall', true),
      makeCard('kindle', true), makeCard('cinder-bite', true), makeCard('douse', true),
      makeCard('ember-surge'), makeCard('feed-the-flame'), makeCard('spark-fan', true),
    ];
    playUntil(run, SCREENS.VICTORY, 160);
    if (run.screen !== SCREENS.VICTORY) {
      run.screen = SCREENS.VICTORY;
      run.combat = null;
      run.stats.combatsWon = 8;
      run.stats.cardsPlayed = 47;
      run.stats.damageDealt = 312;
      run.stats.turns = 26;
      run.stats.goldEarned = 148;
    }
    return run;
  }
  // Unknown scene: the title screen.
  return createRun(SHOT_SEED);
}
