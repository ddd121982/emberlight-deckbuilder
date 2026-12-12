// The climb: a branching map of rooms up the lighthouse. Seven floors of nodes plus
// the lamp room at the top. A node links only to the next floor's nearby nodes, so
// the player always sees the road ahead and chooses a path; the run ends at the boss.

import { randInt, shuffle } from './random.js';

export const MAP_ROWS = 7; // floors 0..6, then the boss row
export const NODE_TYPES = { COMBAT: 'combat', ELITE: 'elite', REST: 'rest', SHOP: 'shop', BOSS: 'boss' };

/** Roll a room type for a floor: early floors are fights, rest and shop appear later. */
function rollType(rng, floor) {
  const roll = rng();
  if (floor === 0) return NODE_TYPES.COMBAT;
  if (floor >= 3 && roll < 0.12) return NODE_TYPES.ELITE;
  if (roll < 0.62) return NODE_TYPES.COMBAT;
  if (roll < 0.79) return NODE_TYPES.REST;
  return NODE_TYPES.SHOP;
}

/**
 * Build the map: rows of nodes with x in [0,1] across the screen and links to the
 * next row. Every node has at least one link forward and one link back, so no room
 * is a dead end. Returns { rows: Node[][] } where a node is
 * { id, row, x, type, next: [ids], done }.
 */
export function generateMap(rng) {
  const rows = [];
  for (let row = 0; row < MAP_ROWS; row += 1) {
    const count = row === 0 ? 3 : randInt(rng, 3, 4);
    const nodes = [];
    for (let i = 0; i < count; i += 1) {
      const x = count === 1 ? 0.5 : 0.14 + (0.72 * i) / (count - 1) + (rng() - 0.5) * 0.05;
      nodes.push({ id: `r${row}n${i}`, row, x, type: rollType(rng, row), next: [], done: false });
    }
    rows.push(nodes);
  }
  // The lamp room: one boss node at the top.
  const boss = { id: 'boss', row: MAP_ROWS, x: 0.5, type: NODE_TYPES.BOSS, next: [], done: false };
  rows.push([boss]);

  // Link each row to the next: every node reaches 1-2 nearby nodes, every node in
  // the next row is reachable from at least one node behind it.
  for (let row = 0; row < rows.length - 1; row += 1) {
    const from = rows[row];
    const to = rows[row + 1];
    for (const node of from) {
      const ordered = to.slice().sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      const links = ordered.slice(0, 1 + (rng() < 0.5 ? 1 : 0));
      node.next = links.map((n) => n.id);
    }
    for (const target of to) {
      if (!from.some((n) => n.next.includes(target.id))) {
        const nearest = from.slice().sort((a, b) => Math.abs(a.x - target.x) - Math.abs(b.x - target.x))[0];
        nearest.next.push(target.id);
      }
    }
  }
  return { rows };
}

/** Find a node by id across all rows. */
export function findNode(map, id) {
  for (const row of map.rows) {
    const node = row.find((n) => n.id === id);
    if (node) return node;
  }
  return null;
}

/** The nodes the player may enter next: the unvisited ones of the current row. */
export function availableNodes(map, currentRow) {
  return map.rows[currentRow].filter((n) => !n.done);
}

/** A short label for a room type, shown on the map legend. */
export function typeLabel(type) {
  return { combat: 'Fight', elite: 'Elite', rest: 'Rest', shop: 'Shop', boss: 'Lamp Room' }[type] || type;
}
