// labels.js — enemy intent labels. The threats that matter carry a small
// tracked name + state line over their hull — "DART — LOCKING ON · dash
// through it" — so danger is readable before it lands, in the same type and
// colour language as the HUD. Which enemies earn a label is a composition
// decision, not a data dump: the Dreadnought and telegraphing Darts always,
// Blooms always (they split), Wisps and Sickles when close, Mites only when
// nearly on top of the ship, and never more than LABELS.maxShown at once.

import { COLORS, FONT, LABELS, VIEW } from './config.js';

// The intent line for one enemy, or null when it should stay unlabelled.
export function intentFor(G, e) {
  const p = G.player;
  const dist = Math.hypot(e.x - p.x, e.y - p.y);
  const metres = Math.max(1, Math.round(dist / 24));
  switch (e.kind) {
    case 'dread': {
      const charging = e.burstT < 0.7;
      return {
        name: 'DREADNOUGHT VEX',
        line: charging ? `“CHARGING BARRAGE” · ${metres} m` : `“RADIAL BARRAGE” · ${metres} m`,
        hint: 'graze the rings, burn it between barrages',
        priority: 5,
      };
    }
    case 'dart': {
      if (e.mode === 'aim') return { name: 'DART', line: `LOCKING ON · ${metres} m`, hint: 'dash through the lunge line', priority: 4 };
      if (e.mode === 'lunge') return { name: 'DART', line: 'LUNGING', hint: '', priority: 4 };
      return null;
    }
    case 'bloom':
      return { name: 'BLOOM', line: 'ARMOURED · SPLITS ×3', hint: 'pop it at range, never overhead', priority: 3 };
    case 'sickle':
      if (dist < LABELS.sickleRange) return { name: 'SICKLE', line: 'WEAVING', hint: 'aim centre-mass — the sway is a sine', priority: 2 };
      return null;
    case 'wisp':
      if (dist < LABELS.wispRange) return { name: 'WISP', line: 'ORBITING IN', hint: 'lead your shots along its orbit', priority: 2 };
      return null;
    case 'mite':
      if (dist < LABELS.miteRange) return { name: 'MITE', line: 'SWARMING', hint: '', priority: 1 };
      return null;
    default:
      return null;
  }
}

// Pick the labelled few, highest priority first, nearest first within a tier.
export function labelledEnemies(G) {
  const tagged = [];
  for (const e of G.enemies) {
    const intent = intentFor(G, e);
    if (intent) tagged.push({ e, intent, d2: (e.x - G.player.x) ** 2 + (e.y - G.player.y) ** 2 });
  }
  tagged.sort((a, b) => b.intent.priority - a.intent.priority || a.d2 - b.d2);
  return tagged.slice(0, LABELS.maxShown);
}

function drawLabel(ctx, e, intent) {
  const name = intent.name;
  const line = intent.line;
  const hint = intent.hint;
  ctx.save();
  ctx.font = `700 11px ${FONT}`;
  ctx.letterSpacing = '1.6px';
  const wName = ctx.measureText(name).width;
  ctx.font = `600 10px ${FONT}`;
  ctx.letterSpacing = '1.1px';
  const wLine = ctx.measureText(line).width;
  ctx.font = `500 9.5px ${FONT}`;
  ctx.letterSpacing = '0.6px';
  const wHint = hint ? ctx.measureText(hint).width : 0;
  const w = Math.max(wName, wLine, wHint) + 18;
  const h = hint ? 40 : 29;

  let x = e.x - w / 2;
  x = Math.max(VIEW.wall + 4, Math.min(VIEW.width - VIEW.wall - 4 - w, x));
  let y = e.y - e.radius - h - 12;
  if (y < VIEW.wall + 4) y = e.y + e.radius + 12; // flip under a wall-hugging threat

  ctx.fillStyle = COLORS.panel;
  ctx.strokeStyle = e.color;
  ctx.globalAlpha = 0.92;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.fill();
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `700 11px ${FONT}`;
  ctx.letterSpacing = '1.6px';
  ctx.fillStyle = e.color;
  ctx.fillText(name, x + w / 2, y + 5);
  ctx.font = `600 10px ${FONT}`;
  ctx.letterSpacing = '1.1px';
  ctx.fillStyle = COLORS.text;
  ctx.fillText(line, x + w / 2, y + 18);
  if (hint) {
    ctx.font = `500 9.5px ${FONT}`;
    ctx.letterSpacing = '0.6px';
    ctx.fillStyle = COLORS.textDim;
    ctx.fillText(hint, x + w / 2, y + 30);
  }
  ctx.restore();
}

export function drawLabels(ctx, G) {
  for (const { e, intent } of labelledEnemies(G)) drawLabel(ctx, e, intent);
}
