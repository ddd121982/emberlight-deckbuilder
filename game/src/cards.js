// Emberlight's cards: every card the lantern-keeper can hold. A card definition is
// data only — cost, type, what it does — and `playCard` in run.js turns the numbers
// into combat. Upgrading a card improves its numbers; `upgraded` is shown on the card.

import { shuffle } from './random.js';

export const CARD_TYPES = { ATTACK: 'attack', SKILL: 'skill' };

// effect: { damage, damageAll, block, draw, energy, burn, burnAll, weak, heal,
//           bonusVsBurn, hits }
// target: 'enemy' | 'all' | 'self' — who the card acts on.
export const CARD_DEFS = {
  'ember-slash': {
    name: 'Ember Slash', cost: 1, type: CARD_TYPES.ATTACK, target: 'enemy',
    text: 'Deal 6 damage.', art: 'slash',
    effect: { damage: 6 },
    up: { damage: 9, text: 'Deal 9 damage.' },
  },
  'flare-burst': {
    name: 'Flare Burst', cost: 2, type: CARD_TYPES.ATTACK, target: 'enemy',
    text: 'Deal 10 damage.', art: 'burst',
    effect: { damage: 10 },
    up: { damage: 14, text: 'Deal 14 damage.' },
  },
  'shatter-glass': {
    name: 'Shatterglass', cost: 2, type: CARD_TYPES.ATTACK, target: 'enemy',
    text: 'Deal 13 damage.', art: 'shard',
    effect: { damage: 13 },
    up: { damage: 18, text: 'Deal 18 damage.' },
  },
  'cinder-bite': {
    name: 'Cinder Bite', cost: 1, type: CARD_TYPES.ATTACK, target: 'enemy',
    text: 'Deal 4 damage. Apply 2 Burn.', art: 'bite',
    effect: { damage: 4, burn: 2 },
    up: { damage: 6, burn: 3, text: 'Deal 6 damage. Apply 3 Burn.' },
  },
  'douse': {
    name: 'Douse', cost: 1, type: CARD_TYPES.ATTACK, target: 'enemy',
    text: 'Deal 7 damage. +7 more if the enemy is Burning.', art: 'drop',
    effect: { damage: 7, bonusVsBurn: 7 },
    up: { damage: 10, bonusVsBurn: 10, text: 'Deal 10 damage. +10 more if the enemy is Burning.' },
  },
  'spark-fan': {
    name: 'Spark Fan', cost: 1, type: CARD_TYPES.ATTACK, target: 'all',
    text: 'Deal 3 damage to ALL enemies.', art: 'fan',
    effect: { damageAll: 3 },
    up: { damageAll: 5, text: 'Deal 5 damage to ALL enemies.' },
  },
  'wildfire': {
    name: 'Wildfire', cost: 2, type: CARD_TYPES.ATTACK, target: 'all',
    text: 'Deal 5 damage and 2 Burn to ALL enemies.', art: 'wild',
    effect: { damageAll: 5, burnAll: 2 },
    up: { damageAll: 8, burnAll: 3, text: 'Deal 8 damage and 3 Burn to ALL enemies.' },
  },
  'ward-flame': {
    name: 'Ward Flame', cost: 1, type: CARD_TYPES.SKILL, target: 'self',
    text: 'Gain 6 Block.', art: 'shield',
    effect: { block: 6 },
    up: { block: 9, text: 'Gain 9 Block.' },
  },
  'lantern-wall': {
    name: 'Lantern Wall', cost: 2, type: CARD_TYPES.SKILL, target: 'self',
    text: 'Gain 12 Block.', art: 'wall',
    effect: { block: 12 },
    up: { block: 16, text: 'Gain 16 Block.' },
  },
  'banked-coals': {
    name: 'Banked Coals', cost: 1, type: CARD_TYPES.SKILL, target: 'self',
    text: 'Gain 8 Block.', art: 'coals',
    effect: { block: 8 },
    up: { block: 11, text: 'Gain 11 Block.' },
  },
  'smoke-veil': {
    name: 'Smoke Veil', cost: 1, type: CARD_TYPES.SKILL, target: 'self',
    text: 'Gain 5 Block. Draw 1 card.', art: 'smoke',
    effect: { block: 5, draw: 1 },
    up: { block: 8, draw: 1, text: 'Gain 8 Block. Draw 1 card.' },
  },
  'kindle': {
    name: 'Kindle', cost: 1, type: CARD_TYPES.SKILL, target: 'enemy',
    text: 'Apply 4 Burn.', art: 'kindle',
    effect: { burn: 4 },
    up: { burn: 6, text: 'Apply 6 Burn.' },
  },
  'feed-the-flame': {
    name: 'Feed the Flame', cost: 0, type: CARD_TYPES.SKILL, target: 'self',
    text: 'Draw 2 cards.', art: 'feed',
    effect: { draw: 2 },
    up: { draw: 3, text: 'Draw 3 cards.' },
  },
  'ember-surge': {
    name: 'Ember Surge', cost: 1, type: CARD_TYPES.SKILL, target: 'self',
    text: 'Gain 2 Energy.', art: 'surge',
    effect: { energy: 2 },
    up: { energy: 2, cost: 0, text: 'Gain 2 Energy.' },
  },
  'moth-lure': {
    name: 'Moth Lure', cost: 0, type: CARD_TYPES.SKILL, target: 'enemy',
    text: 'Apply 2 Weak to an enemy.', art: 'lure',
    effect: { weak: 2 },
    up: { weak: 3, text: 'Apply 3 Weak to an enemy.' },
  },
  'phoenix-feather': {
    name: 'Phoenix Feather', cost: 2, type: CARD_TYPES.SKILL, target: 'self',
    text: 'Heal 6 HP. Draw 1 card.', art: 'feather',
    effect: { heal: 6, draw: 1 },
    up: { heal: 10, draw: 1, text: 'Heal 10 HP. Draw 1 card.' },
  },
};

export const ALL_CARD_IDS = Object.keys(CARD_DEFS);

/** A fresh card instance: { id, upgraded } — instances live in the deck. */
export function makeCard(id, upgraded = false) {
  return { id, upgraded };
}

/** The numbers and text a card instance actually has (upgraded or not). */
export function cardStats(card) {
  const def = CARD_DEFS[card.id];
  const up = card.upgraded ? def.up : {};
  return {
    name: def.name,
    cost: up.cost !== undefined ? up.cost : def.cost,
    type: def.type,
    target: def.target,
    text: up.text !== undefined ? up.text : def.text,
    art: def.art,
    effect: { ...def.effect, ...Object.fromEntries(Object.entries(up).filter(([k]) => k !== 'text' && k !== 'cost')) },
  };
}

/** The keeper's starting deck: 4 slashes, 3 wards, 2 kindles, 1 bite. */
export function startingDeck() {
  return [
    makeCard('ember-slash'), makeCard('ember-slash'), makeCard('ember-slash'), makeCard('ember-slash'),
    makeCard('ward-flame'), makeCard('ward-flame'), makeCard('ward-flame'),
    makeCard('kindle'), makeCard('kindle'),
    makeCard('cinder-bite'),
  ];
}

/** Three different reward-card offers, drawn from the whole pool. */
export function rollRewardCards(rng, count = 3) {
  const pool = shuffle(rng, ALL_CARD_IDS);
  return pool.slice(0, count).map((id) => makeCard(id));
}
