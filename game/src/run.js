// Emberlight's run: the whole game state and its rules. One run is a climb up the
// lighthouse map; each room is a fight, a rest, a shop or the boss. Combat is
// turn-based cards: draw a hand, spend energy, watch the enemies' intents, end the
// turn and take what they telegraphed.

import { makeRng, randInt, shuffle, pick } from './random.js';
import { CARD_DEFS, cardStats, makeCard, rollRewardCards, startingDeck } from './cards.js';
import { chooseIntent, makeEnemy, rollEncounter } from './enemies.js';
import { availableNodes, findNode, generateMap, NODE_TYPES } from './mapgen.js';

export const SCREENS = {
  TITLE: 'title', MAP: 'map', COMBAT: 'combat', REWARD: 'reward',
  REST: 'rest', SHOP: 'shop', VICTORY: 'victory', DEFEAT: 'defeat',
};

const HAND_SIZE = 5;
const MAX_ENERGY = 3;
const START_HP = 64;

/** A fresh run: full health, the starting deck, a new map, on the title screen. */
export function createRun(seed) {
  const rng = makeRng(seed);
  return {
    seed,
    rng,
    screen: SCREENS.TITLE,
    hp: START_HP,
    maxHp: START_HP,
    gold: 0,
    floor: 0,
    deck: startingDeck(),
    map: generateMap(rng),
    currentRow: 0,
    currentNode: null,
    combat: null,
    reward: null,
    shop: null,
    restChoice: null,
    weak: 0,
    message: '',
    messageUntil: 0,
    stats: { combatsWon: 0, cardsPlayed: 0, damageDealt: 0, turns: 0, goldEarned: 0 },
    floaters: [],
    log: [],
  };
}

/** Begin the climb: leave the title screen for the map. */
export function startGame(run) {
  run.screen = SCREENS.MAP;
  run.log.push('The climb begins.');
}

/** Show a short toast line (drawn at the top of the screen). */
export function say(run, text) {
  run.message = text;
  run.messageUntil = Date.now() + 2600;
}

export function addFloater(run, target, text, color) {
  run.floaters.push({ target, text, color, life: 1 });
}

/** Enter a map node the player clicked; only the current row's nodes are open. */
export function enterNode(run, nodeId) {
  const node = findNode(run.map, nodeId);
  if (!node || node.row !== run.currentRow || node.done) return false;
  node.done = true;
  run.currentNode = node;
  run.floor = node.row;
  if (node.type === NODE_TYPES.COMBAT || node.type === NODE_TYPES.ELITE || node.type === NODE_TYPES.BOSS) {
    startCombat(run, node);
  } else if (node.type === NODE_TYPES.REST) {
    run.screen = SCREENS.REST;
    run.restChoice = null;
  } else if (node.type === NODE_TYPES.SHOP) {
    openShop(run);
  }
  return true;
}

/** Set up a fight: shuffle the deck into a draw pile, deal a hand, roll intents. */
export function startCombat(run, node) {
  const elite = node.type === NODE_TYPES.ELITE;
  const boss = node.type === NODE_TYPES.BOSS;
  const enemies = rollEncounter(run.rng, node.row, elite, boss);
  for (const enemy of enemies) enemy.intent = chooseIntent(run.rng, enemy);
  run.combat = {
    enemies,
    drawPile: shuffle(run.rng, run.deck),
    discardPile: [],
    exhaustPile: [],
    hand: [],
    energy: MAX_ENERGY,
    maxEnergy: MAX_ENERGY,
    turn: 1,
    selected: -1,
    boss,
    elite,
    node,
  };
  run.screen = SCREENS.COMBAT;
  run.weak = 0;
  drawCards(run, HAND_SIZE);
  run.log.push(`A fight begins: ${enemies.map((e) => e.name).join(', ')}.`);
}

/** Draw `count` cards, reshuffling the discard pile when the draw pile runs out. */
export function drawCards(run, count) {
  const c = run.combat;
  for (let i = 0; i < count; i += 1) {
    if (c.drawPile.length === 0) {
      if (c.discardPile.length === 0) return;
      c.drawPile = shuffle(run.rng, c.discardPile);
      c.discardPile = [];
    }
    c.hand.push(c.drawPile.pop());
  }
}

function dealDamageToEnemy(run, enemy, amount, opts = {}) {
  const weakPenalty = run.weak > 0 ? 0.75 : 1;
  let damage = Math.max(0, Math.floor(amount * weakPenalty));
  if (opts.bonusVsBurn && enemy.burn > 0) damage += opts.bonusVsBurn;
  const blocked = Math.min(enemy.block, damage);
  enemy.block -= blocked;
  const dealt = damage - blocked;
  enemy.hp -= dealt;
  enemy.flash = 1;
  enemy.shake = 1;
  run.stats.damageDealt += dealt;
  addFloater(run, enemy, dealt > 0 ? `-${dealt}` : 'Blocked', dealt > 0 ? '#ffd166' : '#9fb4d8');
  return dealt;
}

function dealDamageToPlayer(run, amount) {
  const blocked = Math.min(run.playerBlock || 0, amount);
  run.playerBlock = (run.playerBlock || 0) - blocked;
  const dealt = amount - blocked;
  run.hp -= dealt;
  addFloater(run, 'player', dealt > 0 ? `-${dealt}` : 'Blocked', dealt > 0 ? '#ff6b5e' : '#9fb4d8');
  return dealt;
}

/** Play the card at `handIndex` against `enemyIndex` (-1 for self / all cards). */
export function playCard(run, handIndex, enemyIndex = -1) {
  const c = run.combat;
  if (!c || handIndex < 0 || handIndex >= c.hand.length) return false;
  const card = c.hand[handIndex];
  const stats = cardStats(card);
  if (stats.cost > c.energy) {
    say(run, 'Not enough energy.');
    return false;
  }
  const targetEnemy = stats.target === 'enemy' ? c.enemies[enemyIndex] : null;
  if (stats.target === 'enemy' && (!targetEnemy || targetEnemy.hp <= 0)) {
    say(run, 'Pick a living enemy first.');
    return false;
  }
  c.energy -= stats.cost;
  c.hand.splice(handIndex, 1);
  c.discardPile.push(card);
  run.stats.cardsPlayed += 1;
  const fx = stats.effect;
  if (fx.damage && targetEnemy) dealDamageToEnemy(run, targetEnemy, fx.damage, { bonusVsBurn: fx.bonusVsBurn });
  if (fx.damageAll) {
    for (const enemy of c.enemies) if (enemy.hp > 0) dealDamageToEnemy(run, enemy, fx.damageAll);
  }
  if (fx.block) {
    run.playerBlock = (run.playerBlock || 0) + fx.block;
    addFloater(run, 'player', `+${fx.block} Block`, '#7dd3fc');
  }
  if (fx.burn && targetEnemy) {
    targetEnemy.burn += fx.burn;
    addFloater(run, targetEnemy, `Burn ${fx.burn}`, '#ff9f43');
  }
  if (fx.burnAll) {
    for (const enemy of c.enemies) if (enemy.hp > 0) { enemy.burn += fx.burnAll; addFloater(run, enemy, `Burn ${fx.burnAll}`, '#ff9f43'); }
  }
  if (fx.weak && targetEnemy) {
    targetEnemy.weak += fx.weak;
    addFloater(run, targetEnemy, `Weak ${fx.weak}`, '#c084fc');
  }
  if (fx.draw) drawCards(run, fx.draw);
  if (fx.energy) c.energy += fx.energy;
  if (fx.heal) {
    run.hp = Math.min(run.maxHp, run.hp + fx.heal);
    addFloater(run, 'player', `+${fx.heal} HP`, '#4ade80');
  }
  c.selected = -1;
  checkCombatEnd(run);
  return true;
}

/** End the player's turn: discard the hand, run every enemy's intent, draw anew. */
export function endTurn(run) {
  const c = run.combat;
  if (!c) return;
  c.discardPile.push(...c.hand);
  c.hand = [];
  run.playerBlock = 0;
  // Enemies act in order: burn ticks first, then the telegraphed intent.
  for (const enemy of c.enemies) {
    if (enemy.hp <= 0) continue;
    if (enemy.burn > 0) {
      enemy.hp -= enemy.burn;
      addFloater(run, enemy, `-${enemy.burn} Burn`, '#ff9f43');
      enemy.flash = 1;
    }
    const intent = enemy.intent;
    if (!intent) continue;
    const enemyWeak = enemy.weak > 0 ? 0.75 : 1;
    if (intent.kind === 'attack') dealDamageToPlayer(run, Math.floor(intent.value * enemyWeak));
    if (intent.kind === 'strike') {
      dealDamageToPlayer(run, Math.floor(intent.value * enemyWeak));
      enemy.block += intent.block;
    }
    if (intent.kind === 'block') enemy.block += intent.value;
    if (intent.kind === 'buff') enemy.strength += intent.value;
    if (intent.kind === 'weaken') {
      run.weak += intent.value;
      addFloater(run, 'player', `Weak ${intent.value}`, '#c084fc');
    }
    if (enemy.weak > 0) enemy.weak -= 1;
  }
  if (run.hp <= 0) {
    run.screen = SCREENS.DEFEAT;
    run.combat = null;
    return;
  }
  // Remove the fallen, roll fresh intents, start the next turn.
  c.enemies = c.enemies.filter((e) => e.hp > 0);
  for (const enemy of c.enemies) enemy.intent = chooseIntent(run.rng, enemy);
  c.turn += 1;
  run.stats.turns += 1;
  if (run.weak > 0) run.weak -= 1;
  c.energy = c.maxEnergy;
  drawCards(run, HAND_SIZE);
  checkCombatEnd(run);
}

function checkCombatEnd(run) {
  const c = run.combat;
  if (!c) return;
  if (c.enemies.every((e) => e.hp <= 0)) {
    run.stats.combatsWon += 1;
    run.playerBlock = 0;
    run.weak = 0;
    const gold = c.enemies.reduce((sum, e) => sum + e.gold, 0) + (c.elite ? 12 : 0);
    if (c.boss) {
      run.screen = SCREENS.VICTORY;
      run.combat = null;
      return;
    }
    run.gold += gold;
    run.stats.goldEarned += gold;
    run.reward = { cards: rollRewardCards(run.rng, 3), gold, fromElite: c.elite };
    run.combat = null;
    run.screen = SCREENS.REWARD;
  }
  if (run.hp <= 0) {
    run.screen = SCREENS.DEFEAT;
    run.combat = null;
  }
}

/** Take a reward card (or -1 to skip), then back to the map. */
export function chooseReward(run, index) {
  if (!run.reward) return;
  if (index >= 0 && index < run.reward.cards.length) {
    run.deck.push(run.reward.cards[index]);
    run.log.push(`Added ${CARD_DEFS[run.reward.cards[index].id].name} to the deck.`);
  }
  run.reward = null;
  advanceRow(run);
}

/** Move on to the next row of the map after a room resolves. */
export function advanceRow(run) {
  run.currentRow += 1;
  run.screen = SCREENS.MAP;
}

/** Rest: heal 30% of max HP, or upgrade one random card in the deck. */
export function restHeal(run) {
  const healed = Math.floor(run.maxHp * 0.3);
  run.hp = Math.min(run.maxHp, run.hp + healed);
  run.restChoice = 'heal';
  run.log.push(`Rested by the hearth: +${healed} HP.`);
  advanceRow(run);
}

export function restUpgrade(run) {
  const plain = run.deck.filter((card) => !card.upgraded);
  if (plain.length === 0) {
    say(run, 'Every card is already upgraded.');
    return;
  }
  const card = pick(run.rng, plain);
  card.upgraded = true;
  run.restChoice = 'upgrade';
  run.log.push(`Upgraded ${CARD_DEFS[card.id].name}.`);
  advanceRow(run);
}

/** Open the shop: three cards for sale, a removal service and a healing draught. */
export function openShop(run) {
  const cards = rollRewardCards(run.rng, 3).map((card) => ({
    card,
    price: 30 + randInt(run.rng, 0, 25),
  }));
  run.shop = { cards, removeCost: 45, healCost: 30, removed: false };
  run.screen = SCREENS.SHOP;
}

export function shopBuy(run, index) {
  const shop = run.shop;
  if (!shop || index < 0 || index >= shop.cards.length) return;
  const offer = shop.cards[index];
  if (run.gold < offer.price) {
    say(run, 'Not enough gold.');
    return;
  }
  run.gold -= offer.price;
  run.deck.push(offer.card);
  shop.cards.splice(index, 1);
  run.log.push(`Bought ${CARD_DEFS[offer.card.id].name} for ${offer.price} gold.`);
}

export function shopRemove(run, deckIndex) {
  const shop = run.shop;
  if (!shop || shop.removed) return;
  if (run.gold < shop.removeCost) {
    say(run, 'Not enough gold.');
    return;
  }
  if (deckIndex < 0 || deckIndex >= run.deck.length) return;
  run.gold -= shop.removeCost;
  const removed = run.deck.splice(deckIndex, 1)[0];
  shop.removed = true;
  run.log.push(`Removed ${CARD_DEFS[removed.id].name} from the deck.`);
}

export function shopHeal(run) {
  const shop = run.shop;
  if (!shop || run.hp >= run.maxHp) return;
  if (run.gold < shop.healCost) {
    say(run, 'Not enough gold.');
    return;
  }
  run.gold -= shop.healCost;
  run.hp = Math.min(run.maxHp, run.hp + 15);
  run.log.push('Drank a healing draught: +15 HP.');
}

export function leaveShop(run) {
  run.shop = null;
  advanceRow(run);
}

/** Back to the title screen for a fresh run (same seed keeps the same map). */
export function restartRun(run) {
  const fresh = createRun(run.seed);
  Object.keys(run).forEach((key) => delete run[key]);
  Object.assign(run, fresh);
}

/** How many cards the player owns, for the deck pile shown on screen. */
export function deckCount(run) {
  return run.deck.length;
}
