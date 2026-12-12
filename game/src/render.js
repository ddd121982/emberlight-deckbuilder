// Emberlight's rendering: every screen drawn on one canvas — title, map, combat,
// reward, rest, shop, victory and defeat — in a night-and-flame palette. The
// renderer also records the clickable regions (`hot`) the input layer uses, so
// what you see is exactly what you can click.

import { cardStats } from './cards.js';
import { SCREENS } from './run.js';
import { typeLabel } from './mapgen.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

const INK = '#f3e9d2';
const DIM = '#b8a98a';
const AMBER = '#ffb347';
const FLAME = '#ff7a2f';
const TEAL = '#4fd1c5';
const RED = '#ff6b5e';
const PANEL = 'rgba(20, 16, 36, 0.92)';
const PANEL_LINE = '#5a4a7a';

/** Round a rectangle path (no Path2D.roundRect reliance). */
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = '600', font = 'Georgia, serif') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxW, size, color, lineH = 20) {
  ctx.fillStyle = color;
  ctx.font = `500 ${size}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  const startY = y - ((lines.length - 1) * lineH) / 2;
  lines.forEach((l, i) => ctx.fillText(l, x, startY + i * lineH));
}

/** The night sky: gradient, stars and drifting embers, same seed every time. */
function drawBackground(ctx, W, H, now, seed) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0e0a1e');
  g.addColorStop(0.55, '#1b1233');
  g.addColorStop(1, '#2a1a2e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Stars, fixed by seed.
  let s = seed * 2654435761;
  const star = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 90; i += 1) {
    const x = star() * W;
    const y = star() * H * 0.6;
    const r = 0.6 + star() * 1.4;
    ctx.globalAlpha = 0.25 + star() * 0.6;
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Drifting embers rising from the bottom.
  for (let i = 0; i < 26; i += 1) {
    const x = ((i * 137.5 + seed * 31) % W);
    const speed = 12 + (i % 5) * 5;
    const y = H - (((now / 1000) * speed + i * 53) % (H + 40)) + 20;
    ctx.globalAlpha = 0.35 + (i % 3) * 0.15;
    ctx.fillStyle = i % 4 === 0 ? AMBER : FLAME;
    ctx.beginPath();
    ctx.arc(x, y, 1.6 + (i % 3) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** A lighthouse silhouette for the title screen and the map's edge. */
function drawLighthouse(ctx, x, baseY, scale, glow) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#0a0716';
  ctx.beginPath();
  ctx.moveTo(-34, 0);
  ctx.lineTo(-22, -190);
  ctx.lineTo(22, -190);
  ctx.lineTo(34, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#17102a';
  ctx.fillRect(-26, -150, 52, 8);
  ctx.fillRect(-26, -100, 52, 8);
  ctx.fillRect(-26, -50, 52, 8);
  // Lamp room.
  ctx.fillStyle = '#17102a';
  ctx.fillRect(-18, -216, 36, 26);
  if (glow) {
    const g = ctx.createRadialGradient(0, -203, 2, 0, -203, 90);
    g.addColorStop(0, 'rgba(255, 190, 90, 0.95)');
    g.addColorStop(0.4, 'rgba(255, 140, 50, 0.35)');
    g.addColorStop(1, 'rgba(255, 140, 50, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -203, 90, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(-13, -212, 26, 18);
  ctx.fillStyle = '#0a0716';
  ctx.beginPath();
  ctx.moveTo(-22, -216);
  ctx.lineTo(0, -232);
  ctx.lineTo(22, -216);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The top bar: health, gold, floor and deck size — always visible on a run. */
function drawTopBar(ctx, run, W) {
  ctx.fillStyle = 'rgba(10, 7, 22, 0.75)';
  ctx.fillRect(0, 0, W, 46);
  ctx.fillStyle = PANEL_LINE;
  ctx.fillRect(0, 46, W, 1);
  // Health.
  text(ctx, '❤', 30, 24, 18, RED, 'center');
  const bw = 190;
  ctx.fillStyle = '#3a1520';
  roundRect(ctx, 48, 13, bw, 20, 6);
  ctx.fill();
  ctx.fillStyle = '#d6455a';
  const hpW = Math.max(0, (run.hp / run.maxHp) * bw);
  if (hpW > 0) {
    roundRect(ctx, 48, 13, hpW, 20, 6);
    ctx.fill();
  }
  text(ctx, `${Math.max(0, run.hp)} / ${run.maxHp}`, 48 + bw / 2, 24, 14, '#fff', 'center', '700');
  if ((run.playerBlock || 0) > 0) text(ctx, `🛡 ${run.playerBlock}`, 268, 24, 15, '#7dd3fc', 'left', '700');
  text(ctx, `◆ ${run.gold} gold`, 420, 24, 16, '#ffd166', 'left', '700');
  text(ctx, `Floor ${run.floor + 1} of 8 · The Haunted Lighthouse`, W / 2 + 60, 24, 15, DIM, 'center');
  text(ctx, `Deck: ${run.deck.length} cards`, W - 24, 24, 15, INK, 'right');
  if (run.weak > 0) text(ctx, `Weak ${run.weak}`, W - 170, 24, 14, '#c084fc', 'right', '700');
}

/** A small pile of cards with a count — the draw pile and the discard pile. */
function drawPile(ctx, x, y, count, label, hot, id) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#2c2140';
  roundRect(ctx, -34, -44, 68, 88, 8);
  ctx.fill();
  ctx.strokeStyle = PANEL_LINE;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#3d2d5c';
  roundRect(ctx, -28, -38, 56, 76, 6);
  ctx.fill();
  text(ctx, `${count}`, 0, 2, 26, INK, 'center', '800');
  text(ctx, label, 0, -58, 13, DIM, 'center');
  ctx.restore();
  if (hot) hot.push({ x: x - 34, y: y - 44, w: 68, h: 88, id, data: label });
}

/** One card, drawn at (x, y) as its top-left corner. */
export function drawCard(ctx, card, x, y, w, h, opts = {}) {
  const stats = cardStats(card);
  const hovered = opts.hovered;
  const selected = opts.selected;
  const cy = y - (hovered || selected ? 18 : 0);
  ctx.save();
  ctx.translate(0, selected ? -14 : 0);
  // Card body.
  const body = ctx.createLinearGradient(x, cy, x, cy + h);
  body.addColorStop(0, stats.type === 'attack' ? '#3a1f1a' : '#1d2b3a');
  body.addColorStop(1, '#241a33');
  ctx.fillStyle = body;
  roundRect(ctx, x, cy, w, h, 10);
  ctx.fill();
  ctx.lineWidth = selected ? 3 : 2;
  ctx.strokeStyle = selected ? AMBER : hovered ? '#8a76b8' : PANEL_LINE;
  ctx.stroke();
  // Cost orb.
  ctx.fillStyle = '#0e2a4a';
  ctx.beginPath();
  ctx.arc(x + 20, cy + 20, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, `${stats.cost}`, x + 20, cy + 21, 17, '#fff', 'center', '800');
  // Name.
  text(ctx, stats.name, x + w / 2, cy + 20, 13, INK, 'center', '700');
  if (card.upgraded) text(ctx, '+', x + w - 16, cy + 20, 16, AMBER, 'center', '800');
  // Art panel.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, x + 10, cy + 42, w - 20, 74, 8);
  ctx.fill();
  drawCardArt(ctx, stats.art, x + w / 2, cy + 79, 30);
  // Rules text.
  wrapText(ctx, stats.text, x + w / 2, cy + 148, w - 20, 13, '#e8dcc0', 17);
  text(ctx, stats.type === 'attack' ? 'ATTACK' : 'SKILL', x + w / 2, cy + h - 14, 11, DIM, 'center', '700');
  ctx.restore();
  return { x, y: cy, w, h };
}

/** The little glyph in a card's art panel, drawn per art key. */
function drawCardArt(ctx, art, cx, cy, s) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const flame = () => {
    ctx.fillStyle = FLAME;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.quadraticCurveTo(s * 0.8, -s * 0.2, s * 0.45, s * 0.5);
    ctx.quadraticCurveTo(s * 0.2, s * 0.85, 0, s * 0.7);
    ctx.quadraticCurveTo(-s * 0.3, s * 0.85, -s * 0.45, s * 0.5);
    ctx.quadraticCurveTo(-s * 0.8, -s * 0.2, 0, -s);
    ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.3);
    ctx.quadraticCurveTo(s * 0.35, s * 0.2, 0, s * 0.55);
    ctx.quadraticCurveTo(-s * 0.35, s * 0.2, 0, -s * 0.3);
    ctx.fill();
  };
  if (art === 'slash' || art === 'burst' || art === 'shard') {
    ctx.strokeStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(-s * 0.7, s * 0.6);
    ctx.lineTo(s * 0.7, -s * 0.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.2, -s * 0.7);
    ctx.lineTo(s * 0.8, -s * 0.7);
    ctx.stroke();
    if (art === 'burst') flame();
    if (art === 'shard') {
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.8);
      ctx.lineTo(s * 0.5, 0);
      ctx.lineTo(0, s * 0.8);
      ctx.lineTo(-s * 0.5, 0);
      ctx.closePath();
      ctx.fill();
    }
  } else if (art === 'shield' || art === 'wall') {
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.8);
    ctx.lineTo(s * 0.7, -s * 0.4);
    ctx.lineTo(s * 0.7, s * 0.2);
    ctx.quadraticCurveTo(s * 0.7, s * 0.7, 0, s * 0.9);
    ctx.quadraticCurveTo(-s * 0.7, s * 0.7, -s * 0.7, s * 0.2);
    ctx.lineTo(-s * 0.7, -s * 0.4);
    ctx.closePath();
    ctx.fill();
    if (art === 'wall') flame();
  } else if (art === 'bite' || art === 'drop' || art === 'kindle') {
    flame();
  } else if (art === 'fan' || art === 'wild') {
    for (let i = -1; i <= 1; i += 1) {
      ctx.save();
      ctx.translate(i * s * 0.5, 6);
      ctx.rotate(i * 0.35);
      flame();
      ctx.restore();
    }
  } else if (art === 'smoke') {
    ctx.strokeStyle = '#b8a98a';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(-s * 0.4 + i * s * 0.4, s * 0.3 - i * s * 0.3, s * 0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (art === 'coals') {
    ctx.fillStyle = '#ff9f43';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(-s * 0.45 + i * s * 0.45, s * 0.25, s * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
    flame();
  } else if (art === 'feed' || art === 'surge') {
    ctx.strokeStyle = AMBER;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.8);
    ctx.lineTo(-s * 0.4, -s * 0.1);
    ctx.lineTo(-s * 0.1, -s * 0.1);
    ctx.lineTo(-s * 0.2, s * 0.7);
    ctx.lineTo(s * 0.3, -s * 0.2);
    ctx.lineTo(s * 0.05, -s * 0.2);
    ctx.lineTo(s * 0.35, -s * 0.8);
    ctx.closePath();
    ctx.stroke();
  } else if (art === 'lure') {
    ctx.strokeStyle = '#c084fc';
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.2, s * 0.55, s * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, s * 0.35, s * 0.55, s * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (art === 'feather') {
    ctx.strokeStyle = '#4ade80';
    ctx.beginPath();
    ctx.moveTo(0, s * 0.8);
    ctx.quadraticCurveTo(s * 0.7, 0, 0, -s * 0.8);
    ctx.quadraticCurveTo(-s * 0.7, 0, 0, s * 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

/** Enemy creature art, drawn per art key, with a hit flash when hurt. */
function drawEnemyArt(ctx, art, cx, cy, s, flash) {
  ctx.save();
  ctx.translate(cx, cy);
  if (flash > 0) ctx.globalAlpha = 0.6 + flash * 0.4;
  ctx.lineWidth = 3;
  if (art === 'sprite') {
    ctx.fillStyle = '#c084fc';
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e9d5ff';
    ctx.beginPath();
    ctx.arc(-s * 0.15, -s * 0.1, s * 0.09, 0, Math.PI * 2);
    ctx.arc(s * 0.15, -s * 0.1, s * 0.09, 0, Math.PI * 2);
    ctx.fill();
  } else if (art === 'moth') {
    ctx.fillStyle = '#8a6d3b';
    ctx.beginPath();
    ctx.ellipse(-s * 0.45, -s * 0.1, s * 0.5, s * 0.32, -0.5, 0, Math.PI * 2);
    ctx.ellipse(s * 0.45, -s * 0.1, s * 0.5, s * 0.32, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3b2f1d';
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.18, s * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (art === 'wisp') {
    ctx.fillStyle = FLAME;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.8);
    ctx.quadraticCurveTo(s * 0.6, 0, s * 0.3, s * 0.5);
    ctx.quadraticCurveTo(0, s * 0.8, -s * 0.3, s * 0.5);
    ctx.quadraticCurveTo(-s * 0.6, 0, 0, -s * 0.8);
    ctx.fill();
    ctx.fillStyle = '#fff7d6';
    ctx.beginPath();
    ctx.arc(-s * 0.12, -s * 0.1, s * 0.08, 0, Math.PI * 2);
    ctx.arc(s * 0.12, -s * 0.1, s * 0.08, 0, Math.PI * 2);
    ctx.fill();
  } else if (art === 'rat') {
    ctx.fillStyle = '#6b7280';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.1, s * 0.55, s * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(s * 0.5, -s * 0.2, s * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(s * 0.35, -s * 0.45, s * 0.14, 0, Math.PI * 2);
    ctx.arc(s * 0.65, -s * 0.45, s * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9ca3af';
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, s * 0.2);
    ctx.quadraticCurveTo(-s * 1.1, s * 0.4, -s * 0.9, s * 0.8);
    ctx.stroke();
  } else if (art === 'hound') {
    ctx.fillStyle = '#4c3a5e';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.15, s * 0.6, s * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(s * 0.55, -s * 0.25, s * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(s * 0.35, -s * 0.5);
    ctx.lineTo(s * 0.45, -s * 0.85);
    ctx.lineTo(s * 0.6, -s * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c084fc';
    ctx.beginPath();
    ctx.arc(s * 0.62, -s * 0.3, s * 0.06, 0, Math.PI * 2);
    ctx.fill();
  } else if (art === 'wraith') {
    ctx.fillStyle = '#7dd3fc';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.9);
    ctx.quadraticCurveTo(s * 0.6, -s * 0.7, s * 0.55, 0);
    ctx.quadraticCurveTo(s * 0.5, s * 0.6, s * 0.3, s * 0.85);
    ctx.lineTo(0, s * 0.6);
    ctx.lineTo(-s * 0.3, s * 0.85);
    ctx.quadraticCurveTo(-s * 0.5, s * 0.6, -s * 0.55, 0);
    ctx.quadraticCurveTo(-s * 0.6, -s * 0.7, 0, -s * 0.9);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0e0a1e';
    ctx.beginPath();
    ctx.arc(-s * 0.15, -s * 0.35, s * 0.08, 0, Math.PI * 2);
    ctx.arc(s * 0.15, -s * 0.35, s * 0.08, 0, Math.PI * 2);
    ctx.fill();
  } else if (art === 'keeper') {
    ctx.fillStyle = '#1f1530';
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.55, s * 0.85);
    ctx.lineTo(-s * 0.55, s * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2c2140';
    ctx.beginPath();
    ctx.arc(0, -s * 0.55, s * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0e0a1e';
    ctx.beginPath();
    ctx.arc(0, -s * 0.55, s * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(s * 0.62, s * 0.1, s * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The intent bubble above an enemy: what it will do next turn, with its number. */
function drawIntent(ctx, enemy, cx, cy, hot, index) {
  const intent = enemy.intent;
  if (!intent) return;
  const label = intent.label;
  ctx.font = '700 15px Georgia, serif';
  const w = Math.max(96, ctx.measureText(label).width + 52);
  ctx.fillStyle = 'rgba(10, 7, 22, 0.9)';
  roundRect(ctx, cx - w / 2, cy - 20, w, 40, 12);
  ctx.fill();
  ctx.strokeStyle = intent.kind === 'attack' || intent.kind === 'strike' ? RED : intent.kind === 'buff' ? AMBER : TEAL;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Icon.
  const ix = cx - w / 2 + 22;
  ctx.save();
  ctx.translate(ix, cy);
  ctx.lineWidth = 2.5;
  if (intent.kind === 'attack' || intent.kind === 'strike') {
    ctx.strokeStyle = RED;
    ctx.beginPath();
    ctx.moveTo(-7, 8);
    ctx.lineTo(8, -7);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(2, -9);
    ctx.lineTo(9, -9);
    ctx.lineTo(9, -2);
    ctx.stroke();
  } else if (intent.kind === 'block') {
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(8, -5);
    ctx.lineTo(8, 2);
    ctx.quadraticCurveTo(8, 8, 0, 10);
    ctx.quadraticCurveTo(-8, 8, -8, 2);
    ctx.lineTo(-8, -5);
    ctx.closePath();
    ctx.fill();
  } else if (intent.kind === 'buff') {
    ctx.strokeStyle = AMBER;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(8, 2);
    ctx.lineTo(-8, 2);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(0, 4);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#c084fc';
    ctx.beginPath();
    ctx.moveTo(-8, -7);
    ctx.lineTo(0, 9);
    ctx.lineTo(8, -7);
    ctx.stroke();
  }
  ctx.restore();
  text(ctx, label, cx + 14, cy + 1, 15, INK, 'center', '700');
  if (hot) hot.push({ x: cx - w / 2, y: cy - 20, w, h: 40, id: 'intent', data: index });
}

/** Enemy slots across the combat arena, shared by art, bars and floaters. */
export function enemySlots(count, W) {
  const slots = [];
  const gap = Math.min(300, (W - 360) / Math.max(1, count));
  const startX = W / 2 - ((count - 1) * gap) / 2;
  for (let i = 0; i < count; i += 1) slots.push({ x: startX + i * gap, y: 300 });
  return slots;
}

/** The lantern-keeper the player plays: a hooded figure with a lantern. */
function drawKeeper(ctx, x, y, s, block) {
  ctx.save();
  ctx.translate(x, y);
  const g = ctx.createRadialGradient(0, -s * 0.4, 4, 0, -s * 0.4, s * 1.6);
  g.addColorStop(0, 'rgba(255, 190, 90, 0.28)');
  g.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, -s * 0.4, s * 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2c2140';
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(s * 0.5, s * 0.8);
  ctx.lineTo(-s * 0.5, s * 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3d2d5c';
  ctx.beginPath();
  ctx.arc(0, -s * 0.62, s * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#141024';
  ctx.beginPath();
  ctx.arc(0, -s * 0.6, s * 0.19, 0, Math.PI * 2);
  ctx.fill();
  // Lantern in hand.
  ctx.strokeStyle = '#8a76b8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(s * 0.3, -s * 0.1);
  ctx.lineTo(s * 0.62, -s * 0.15);
  ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(s * 0.66, 0, s * 0.13, 0, Math.PI * 2);
  ctx.fill();
  if (block > 0) {
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.arc(0, -s * 0.1, s * 0.95, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawButton(ctx, x, y, w, h, label, hot, id, opts = {}) {
  ctx.fillStyle = opts.disabled ? '#2a2338' : opts.accent ? '#7a3b12' : '#2c2140';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = opts.accent ? AMBER : PANEL_LINE;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 17, opts.disabled ? DIM : INK, 'center', '700');
  if (hot && !opts.disabled) hot.push({ x, y, w, h, id, data: opts.data });
}

/** The map: branching rooms up the lighthouse, current row lit, road ahead shown. */
function drawMapScreen(ctx, run, W, H, hot, now) {
  drawTopBar(ctx, run, W);
  text(ctx, 'THE CLIMB', W / 2, 86, 30, INK, 'center', '800');
  text(ctx, 'Choose your next room — the lamp room waits at the top.', W / 2, 118, 16, DIM, 'center');
  const top = 160;
  const bottom = H - 110;
  const rows = run.map.rows;
  const rowY = (row) => bottom - (row / (rows.length - 1)) * (bottom - top);
  // Links.
  ctx.strokeStyle = 'rgba(138, 118, 184, 0.55)';
  ctx.lineWidth = 2;
  for (const row of rows) {
    for (const node of row) {
      for (const nextId of node.next) {
        const target = rows.flat().find((n) => n.id === nextId);
        if (!target) continue;
        ctx.beginPath();
        ctx.moveTo(node.x * W, rowY(node.row));
        ctx.lineTo(target.x * W, rowY(target.row));
        ctx.stroke();
      }
    }
  }
  // Nodes.
  for (const row of rows) {
    for (const node of row) {
      const x = node.x * W;
      const y = rowY(node.row);
      const isCurrent = node.row === run.currentRow && !node.done;
      const isDone = node.done;
      const r = node.type === 'boss' ? 30 : 22;
      if (isCurrent) {
        ctx.fillStyle = 'rgba(255, 179, 71, 0.25)';
        ctx.beginPath();
        ctx.arc(x, y, r + 12 + Math.sin(now / 300) * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = node.type === 'boss' ? '#7a3b12' : node.type === 'elite' ? '#4c1d95' : node.type === 'rest' ? '#14532d' : node.type === 'shop' ? '#713f12' : '#3a1520';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isDone ? '#555' : isCurrent ? AMBER : PANEL_LINE;
      ctx.lineWidth = isCurrent ? 3 : 2;
      ctx.stroke();
      const glyph = { combat: '⚔', elite: '☠', rest: '✦', shop: '◆', boss: '♛' }[node.type];
      text(ctx, glyph, x, y + 1, node.type === 'boss' ? 26 : 20, isDone ? '#777' : '#fff', 'center', '700');
      text(ctx, typeLabel(node.type), x, y + r + 14, 12, isDone ? '#666' : DIM, 'center');
      if (isCurrent) hot.push({ x: x - r, y: y - r, w: r * 2, h: r * 2, id: 'node', data: node.id });
    }
  }
  // Legend.
  const legend = ['⚔ Fight', '☠ Elite', '✦ Rest', '◆ Shop', '♛ Lamp Room — Boss'];
  text(ctx, legend.join('    '), W / 2, H - 48, 15, DIM, 'center');
  text(ctx, `Deck: ${run.deck.length} cards · Click a glowing room to enter it`, W / 2, H - 24, 14, INK, 'center');
  // Lighthouse on the side.
  drawLighthouse(ctx, 90, H - 40, 0.55, false);
  drawLighthouse(ctx, W - 90, H - 40, 0.55, true);
}

/** Combat: enemies with intents, the keeper, the hand, energy and the piles. */
function drawCombatScreen(ctx, run, W, H, hot, now) {
  const c = run.combat;
  drawTopBar(ctx, run, W);
  const slots = enemySlots(c.enemies.length, W);
  // Enemies.
  c.enemies.forEach((enemy, i) => {
    const slot = slots[i];
    const shakeX = enemy.shake > 0 ? Math.sin(now / 40) * 4 * enemy.shake : 0;
    drawIntent(ctx, enemy, slot.x, 108, hot, i);
    drawEnemyArt(ctx, enemy.art, slot.x + shakeX, slot.y, enemy.boss ? 62 : 48, enemy.flash);
    // Name and HP bar.
    text(ctx, enemy.name, slot.x, slot.y + 78, 16, INK, 'center', '700');
    const bw = 150;
    ctx.fillStyle = '#3a1520';
    roundRect(ctx, slot.x - bw / 2, slot.y + 92, bw, 14, 5);
    ctx.fill();
    ctx.fillStyle = '#d6455a';
    const hpW = Math.max(0, (enemy.hp / enemy.maxHp) * bw);
    if (hpW > 0) {
      roundRect(ctx, slot.x - bw / 2, slot.y + 92, hpW, 14, 5);
      ctx.fill();
    }
    text(ctx, `${Math.max(0, enemy.hp)} / ${enemy.maxHp}`, slot.x, slot.y + 99, 11, '#fff', 'center', '700');
    // Block and status badges.
    let badgeY = slot.y + 122;
    if (enemy.block > 0) {
      text(ctx, `🛡 ${enemy.block}`, slot.x, badgeY, 14, '#7dd3fc', 'center', '700');
      badgeY += 20;
    }
    const statuses = [];
    if (enemy.burn > 0) statuses.push(`Burn ${enemy.burn}`);
    if (enemy.weak > 0) statuses.push(`Weak ${enemy.weak}`);
    if (enemy.strength > 0) statuses.push(`Str +${enemy.strength}`);
    if (statuses.length) text(ctx, statuses.join(' · '), slot.x, badgeY, 13, '#ff9f43', 'center', '700');
    hot.push({ x: slot.x - 70, y: slot.y - 70, w: 140, h: 150, id: 'enemy', data: i });
  });
  // The keeper.
  const kx = W / 2;
  const ky = 452;
  drawKeeper(ctx, kx, ky, 46, run.playerBlock || 0);
  text(ctx, 'Wren, Lantern-Keeper', kx, ky + 52, 14, DIM, 'center');
  // Energy orb.
  const ex = 110;
  const ey = H - 170;
  ctx.fillStyle = '#0e2a4a';
  ctx.beginPath();
  ctx.arc(ex, ey, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, `${c.energy}`, ex, ey + 1, 30, '#fff', 'center', '800');
  text(ctx, `/${c.maxEnergy} ENERGY`, ex, ey + 48, 12, '#7dd3fc', 'center', '700');
  // Draw and discard piles.
  drawPile(ctx, 110, H - 48, c.drawPile.length, 'Draw pile', hot, 'draw-pile');
  drawPile(ctx, W - 110, H - 48, c.discardPile.length, 'Discard', hot, 'discard-pile');
  // End Turn button.
  drawButton(ctx, W - 210, H - 172, 170, 48, c.energy > 0 ? 'End Turn  (E)' : 'End Turn  (E)', hot, 'end-turn', { accent: true });
  text(ctx, `Turn ${c.turn}`, W - 125, H - 192, 13, DIM, 'center');
  // Hand of cards, fanned across the bottom centre. The hovered or selected card
  // is drawn last so it sits on top of its neighbours, fully readable.
  const cw = 148;
  const ch = 200;
  const n = c.hand.length;
  const step = cw - 20;
  const totalW = n * step + 20;
  let hx = (W - totalW) / 2;
  const hy = H - ch - 8;
  let active = -1;
  c.hand.forEach((card, i) => {
    if (i === run.hoverCard || c.selected === i) {
      active = i;
      hx += step;
      return;
    }
    const rect = drawCard(ctx, card, hx, hy, cw, ch, {});
    hot.push({ x: rect.x, y: rect.y - 14, w: rect.w, h: rect.h + 14, id: 'card', data: i });
    hx += step;
  });
  if (active >= 0) {
    const card = c.hand[active];
    const ax = (W - totalW) / 2 + active * step;
    const rect = drawCard(ctx, card, ax, hy, cw, ch, { hovered: run.hoverCard === active, selected: c.selected === active });
    hot.push({ x: rect.x, y: rect.y - 14, w: rect.w, h: rect.h + 14, id: 'card', data: active });
  }
  if (c.selected >= 0) {
    const card = c.hand[c.selected];
    if (card && cardStats(card).target === 'enemy') {
      text(ctx, `Playing ${cardStats(card).name} — click an enemy`, W / 2, 170, 16, AMBER, 'center', '700');
    }
  }
  // Floaters.
  drawFloaters(ctx, run, W, slots);
}

function drawFloaters(ctx, run, W, slots) {
  for (const f of run.floaters) {
    let fx = W / 2;
    let fy = 430;
    if (f.target === 'player') {
      fx = W / 2;
      fy = 440;
    } else if (typeof f.target === 'object') {
      const idx = run.combat ? run.combat.enemies.indexOf(f.target) : -1;
      if (idx >= 0 && slots[idx]) {
        fx = slots[idx].x;
        fy = slots[idx].y - 60;
      }
    }
    ctx.globalAlpha = Math.max(0, f.life);
    text(ctx, f.text, fx, fy - (1 - f.life) * 46, 20, f.color, 'center', '800');
    ctx.globalAlpha = 1;
  }
}

/** After a fight: pick one of three cards, or skip, and take the gold. */
function drawRewardScreen(ctx, run, W, H, hot) {
  drawTopBar(ctx, run, W);
  const r = run.reward;
  text(ctx, 'THE ROOM IS QUIET', W / 2, 110, 32, INK, 'center', '800');
  text(ctx, `You found ${r.gold} gold among the ashes. Choose a card to add to your deck:`, W / 2, 150, 17, DIM, 'center');
  const cw = 170;
  const ch = 228;
  const gap = 40;
  const totalW = 3 * cw + 2 * gap;
  let x = (W - totalW) / 2;
  r.cards.forEach((card, i) => {
    const hovered = run.hoverCard === i;
    const rect = drawCard(ctx, card, x, 220, cw, ch, { hovered });
    hot.push({ x: rect.x, y: rect.y, w: rect.w, h: rect.h, id: 'reward-card', data: i });
    x += cw + gap;
  });
  drawButton(ctx, W / 2 - 90, 520, 180, 48, 'Skip', hot, 'reward-skip', {});
  text(ctx, `Deck: ${run.deck.length} cards`, W / 2, 600, 15, DIM, 'center');
}

/** Rest: heal by the hearth, or upgrade a card at the workbench. */
function drawRestScreen(ctx, run, W, H, hot) {
  drawTopBar(ctx, run, W);
  text(ctx, 'A QUIET LANDING', W / 2, 110, 32, INK, 'center', '800');
  text(ctx, 'A hearth burns here, and a workbench waits. Choose one:', W / 2, 150, 17, DIM, 'center');
  const bw = 300;
  const bh = 190;
  const y = 250;
  // Heal panel.
  ctx.fillStyle = PANEL;
  roundRect(ctx, W / 2 - bw - 30, y, bw, bh, 14);
  ctx.fill();
  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, '✦  Rest by the Hearth', W / 2 - bw / 2 - 30, y + 40, 20, INK, 'center', '700');
  wrapText(ctx, `Heal ${Math.floor(run.maxHp * 0.3)} HP. Your keeper sleeps while the lamp hums.`, W / 2 - bw / 2 - 30, y + 100, bw - 40, 15, DIM, 21);
  drawButton(ctx, W / 2 - bw / 2 - 30 - 80, y + 140, 160, 40, 'Rest', hot, 'rest-heal', {});
  // Upgrade panel.
  ctx.fillStyle = PANEL;
  roundRect(ctx, W / 2 + 30, y, bw, bh, 14);
  ctx.fill();
  ctx.strokeStyle = AMBER;
  ctx.stroke();
  text(ctx, '⚒  Upgrade a Card', W / 2 + bw / 2 + 30, y + 40, 20, INK, 'center', '700');
  wrapText(ctx, 'Sharpen one random card in your deck. A stronger flame climbs further.', W / 2 + bw / 2 + 30, y + 100, bw - 40, 15, DIM, 21);
  drawButton(ctx, W / 2 + bw / 2 + 30 - 80, y + 140, 160, 40, 'Upgrade', hot, 'rest-upgrade', {});
}

/** Shop: buy cards, remove a card, or drink a healing draught. */
function drawShopScreen(ctx, run, W, H, hot) {
  drawTopBar(ctx, run, W);
  const shop = run.shop;
  text(ctx, 'THE PEDDLER’S NOOK', W / 2, 100, 30, INK, 'center', '800');
  text(ctx, `A peddler sells flame-charms here. Your gold: ◆ ${run.gold}`, W / 2, 136, 16, '#ffd166', 'center');
  const cw = 160;
  const ch = 216;
  const gap = 30;
  const totalW = 3 * cw + 2 * gap;
  let x = (W - totalW) / 2;
  shop.cards.forEach((offer, i) => {
    const hovered = run.hoverCard === i;
    const rect = drawCard(ctx, offer.card, x, 190, cw, ch, { hovered });
    hot.push({ x: rect.x, y: rect.y, w: rect.w, h: rect.h, id: 'shop-card', data: i });
    text(ctx, `◆ ${offer.price}`, x + cw / 2, 190 + ch + 24, 16, run.gold >= offer.price ? '#ffd166' : RED, 'center', '700');
    x += cw + gap;
  });
  // Services row.
  const sy = 500;
  drawButton(ctx, W / 2 - 330, sy, 300, 52, `Remove a card — ◆ ${shop.removeCost}`, hot, 'shop-remove', { disabled: shop.removed || run.gold < shop.removeCost });
  drawButton(ctx, W / 2 + 30, sy, 300, 52, `Healing draught +15 HP — ◆ ${shop.healCost}`, hot, 'shop-heal', { disabled: run.hp >= run.maxHp || run.gold < shop.healCost });
  if (shop.removed) text(ctx, 'One card removed. The peddler pockets the ash.', W / 2, sy + 78, 14, DIM, 'center');
  else if (run.shopRemoving) {
    text(ctx, 'Click a card in your deck below to remove it:', W / 2, sy + 78, 14, AMBER, 'center', '700');
    // Deck chips.
    const chips = run.deck.slice(0, 12);
    let cx = (W - chips.length * 96) / 2;
    chips.forEach((card, i) => {
      const stats = cardStats(card);
      ctx.fillStyle = '#2c2140';
      roundRect(ctx, cx, sy + 100, 88, 30, 8);
      ctx.fill();
      ctx.strokeStyle = PANEL_LINE;
      ctx.stroke();
      text(ctx, stats.name, cx + 44, sy + 116, 11, INK, 'center', '700');
      hot.push({ x: cx, y: sy + 100, w: 88, h: 30, id: 'shop-remove-card', data: i });
      cx += 96;
    });
  }
  drawButton(ctx, W / 2 - 90, H - 70, 180, 48, 'Leave the shop', hot, 'shop-leave', { accent: true });
}

/** Title screen: the lighthouse, the promise, and how to play. */
function drawTitleScreen(ctx, run, W, H, hot, now) {
  drawLighthouse(ctx, W / 2, H - 60, 1.5, true);
  // Title block over the dark sky.
  ctx.fillStyle = 'rgba(10, 7, 22, 0.55)';
  ctx.fillRect(0, 0, W, 300);
  text(ctx, 'EMBERLIGHT', W / 2, 120, 72, '#ffd98a', 'center', '800');
  text(ctx, 'A lantern-keeper climbs the haunted lighthouse', W / 2, 180, 22, INK, 'center');
  text(ctx, 'Build your deck of flame. Read every intent. Relight the great lamp.', W / 2, 214, 17, DIM, 'center');
  // How to play panel.
  ctx.fillStyle = PANEL;
  roundRect(ctx, W / 2 - 330, 260, 660, 150, 14);
  ctx.fill();
  ctx.strokeStyle = PANEL_LINE;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'HOW TO PLAY', W / 2, 288, 15, AMBER, 'center', '800');
  const lines = [
    'Click a glowing room on the map to enter it.',
    'Play cards with the mouse (or keys 1–7). Cards cost energy — you get 3 each turn.',
    'Enemies show their intent above them: attack, block, buff or weaken. Plan around it.',
    'Win fights to add cards to your deck. Beat the Hollow Keeper in the lamp room.',
  ];
  lines.forEach((line, i) => text(ctx, line, W / 2, 318 + i * 22, 15, INK, 'center'));
  const pulse = 0.65 + Math.sin(now / 400) * 0.35;
  ctx.globalAlpha = pulse;
  text(ctx, '— Click anywhere or press Enter to begin —', W / 2, 460, 19, '#ffd98a', 'center', '700');
  ctx.globalAlpha = 1;
  text(ctx, 'A roguelike deckbuilder · every run a new map · keyboard + mouse', W / 2, H - 30, 14, DIM, 'center');
  hot.push({ x: 0, y: 0, w: W, h: H, id: 'title-start', data: 0 });
}

/** Victory and defeat: the run's story, told with its numbers. */
function drawEndScreen(ctx, run, W, H, hot, victory) {
  drawTopBar(ctx, run, W);
  drawLighthouse(ctx, W / 2, H - 40, 1.1, victory);
  text(ctx, victory ? 'THE LAMP IS LIT' : 'THE LIGHT GOES OUT', W / 2, 150, 46, victory ? '#ffd98a' : RED, 'center', '800');
  text(ctx, victory
    ? 'Wren relights the great lamp. Dawn breaks over the sea — the lighthouse is hers again.'
    : 'The dark closes in on the stairs. The lamp stays cold… this time.', W / 2, 205, 18, INK, 'center');
  const s = run.stats;
  const lines = [
    `Rooms cleared: ${s.combatsWon}`,
    `Cards played: ${s.cardsPlayed}`,
    `Damage dealt: ${s.damageDealt}`,
    `Turns taken: ${s.turns}`,
    `Gold earned: ${s.goldEarned}`,
    `Deck size: ${run.deck.length} cards`,
  ];
  ctx.fillStyle = PANEL;
  roundRect(ctx, W / 2 - 220, 250, 440, 40 + lines.length * 30, 14);
  ctx.fill();
  ctx.strokeStyle = PANEL_LINE;
  ctx.lineWidth = 2;
  ctx.stroke();
  lines.forEach((line, i) => text(ctx, line, W / 2, 285 + i * 30, 16, INK, 'center'));
  drawButton(ctx, W / 2 - 110, 560, 220, 52, 'Climb again  (R)', hot, 'restart', { accent: true });
}

/** Draw the current screen; returns the clickable regions for this frame. */
export function renderGame(ctx, run, now) {
  const W = VIEW_W;
  const H = VIEW_H;
  const hot = [];
  ctx.clearRect(0, 0, W, H);
  drawBackground(ctx, W, H, now, run.seed);
  if (run.screen === SCREENS.TITLE) drawTitleScreen(ctx, run, W, H, hot, now);
  else if (run.screen === SCREENS.MAP) drawMapScreen(ctx, run, W, H, hot, now);
  else if (run.screen === SCREENS.COMBAT) drawCombatScreen(ctx, run, W, H, hot, now);
  else if (run.screen === SCREENS.REWARD) drawRewardScreen(ctx, run, W, H, hot);
  else if (run.screen === SCREENS.REST) drawRestScreen(ctx, run, W, H, hot);
  else if (run.screen === SCREENS.SHOP) drawShopScreen(ctx, run, W, H, hot);
  else if (run.screen === SCREENS.VICTORY) drawEndScreen(ctx, run, W, H, hot, true);
  else if (run.screen === SCREENS.DEFEAT) drawEndScreen(ctx, run, W, H, hot, false);
  // Toast message.
  if (run.message && Date.now() < run.messageUntil) {
    ctx.font = '700 16px Georgia, serif';
    const w = ctx.measureText(run.message).width + 36;
    ctx.fillStyle = 'rgba(10, 7, 22, 0.9)';
    roundRect(ctx, W / 2 - w / 2, 56, w, 36, 10);
    ctx.fill();
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, run.message, W / 2, 75, 16, INK, 'center', '700');
  }
  return hot;
}
