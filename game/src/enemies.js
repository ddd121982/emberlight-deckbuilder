// Emberlight's enemies: what haunts each floor of the lighthouse, and what each
// one plans to do next. An enemy's intent is always shown before it acts, so the
// player can plan around it. Burn ticks at the start of the enemy's turn.

import { pick, randInt } from './random.js';

// intent kinds: attack (a number), block (gain block), buff (gain strength),
// weaken (apply Weak to the player), strike (attack + gain block).
export const ENEMY_DEFS = {
  'dust-sprite': {
    name: 'Dust Sprite', hp: 15, art: 'sprite', gold: [8, 12],
    moves: [
      { kind: 'attack', value: 4 },
      { kind: 'attack', value: 5 },
      { kind: 'block', value: 6 },
    ],
  },
  'soot-moth': {
    name: 'Soot Moth', hp: 24, art: 'moth', gold: [10, 15],
    moves: [
      { kind: 'attack', value: 6 },
      { kind: 'block', value: 8 },
      { kind: 'attack', value: 8 },
      { kind: 'weaken', value: 1 },
    ],
  },
  'candle-wisp': {
    name: 'Candle Wisp', hp: 18, art: 'wisp', gold: [10, 14],
    moves: [
      { kind: 'attack', value: 5 },
      { kind: 'buff', value: 2 },
      { kind: 'attack', value: 7 },
    ],
  },
  'ash-rat': {
    name: 'Ash Rat', hp: 30, art: 'rat', gold: [12, 17],
    moves: [
      { kind: 'attack', value: 7 },
      { kind: 'strike', value: 5, block: 7 },
      { kind: 'attack', value: 9 },
    ],
  },
  'gloom-hound': {
    name: 'Gloom Hound', hp: 34, art: 'hound', gold: [13, 18],
    moves: [
      { kind: 'attack', value: 8 },
      { kind: 'attack', value: 6 },
      { kind: 'weaken', value: 1 },
      { kind: 'block', value: 10 },
    ],
  },
  'mirror-wraith': {
    name: 'Mirror Wraith', hp: 52, art: 'wraith', elite: true, gold: [28, 34],
    moves: [
      { kind: 'attack', value: 10 },
      { kind: 'strike', value: 7, block: 8 },
      { kind: 'weaken', value: 2 },
      { kind: 'attack', value: 12 },
    ],
  },
  'hollow-keeper': {
    name: 'The Hollow Keeper', hp: 84, art: 'keeper', boss: true, gold: [0, 0],
    moves: [
      { kind: 'attack', value: 12 },
      { kind: 'strike', value: 8, block: 10 },
      { kind: 'buff', value: 3 },
      { kind: 'attack', value: 15 },
      { kind: 'weaken', value: 1 },
    ],
  },
};

export const FLOOR_POOLS = {
  early: ['dust-sprite', 'soot-moth', 'candle-wisp'],
  mid: ['soot-moth', 'ash-rat', 'gloom-hound', 'candle-wisp'],
  late: ['ash-rat', 'gloom-hound', 'soot-moth'],
};

/** Build a live enemy from its definition, rolling its hit points. */
export function makeEnemy(rng, id) {
  const def = ENEMY_DEFS[id];
  const hp = def.hp + randInt(rng, 0, 4);
  return {
    id, name: def.name, art: def.art, hp, maxHp: hp,
    block: 0, strength: 0, burn: 0, weak: 0,
    elite: Boolean(def.elite), boss: Boolean(def.boss),
    gold: randInt(rng, def.gold[0], def.gold[1]),
    intent: null, moveIndex: Math.floor(rng() * def.moves.length),
    flash: 0, shake: 0,
  };
}

/** Choose the enemy's next intent from its move list, cycling so it telegraphs. */
export function chooseIntent(rng, enemy) {
  const def = ENEMY_DEFS[enemy.id];
  const move = def.moves[enemy.moveIndex % def.moves.length];
  enemy.moveIndex += 1;
  const strength = enemy.strength;
  if (move.kind === 'attack') return { kind: 'attack', value: move.value + strength, label: `Attack ${move.value + strength}` };
  if (move.kind === 'strike') return { kind: 'strike', value: move.value + strength, block: move.block, label: `Attack ${move.value + strength} · Block ${move.block}` };
  if (move.kind === 'block') return { kind: 'block', value: move.block, label: `Block ${move.block}` };
  if (move.kind === 'buff') return { kind: 'buff', value: move.value, label: `Strength +${move.value}` };
  return { kind: 'weaken', value: move.value, label: `Weaken ${move.value}` };
}

/** Pick the enemy group for a combat node on `floor` (0-based). */
export function rollEncounter(rng, floor, elite = false, boss = false) {
  if (boss) return [makeEnemy(rng, 'hollow-keeper')];
  if (elite) return [makeEnemy(rng, 'mirror-wraith'), makeEnemy(rng, pick(rng, FLOOR_POOLS.early))];
  const pool = floor < 2 ? FLOOR_POOLS.early : floor < 5 ? FLOOR_POOLS.mid : FLOOR_POOLS.late;
  const first = makeEnemy(rng, pick(rng, pool));
  if (rng() < 0.55) return [first, makeEnemy(rng, pick(rng, pool))];
  return [first];
}
