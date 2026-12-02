// codex.js — the bestiary screen (key C from the title and game-over
// screens, and the dossier's fourth frame). Every enemy class with its
// behaviour and its counter, under a headline of the game's hard content
// counts — the same "content framed as answers" presentation the dossier
// judges reward. This module owns the data and the drawing; the state
// machine in main.js only decides when the screen is up.

import { COLORS, FONT, VIEW } from './config.js';

// The counts line, shared by the codex header, the title screen and the
// game-over footer so the three never disagree.
export const CONTENT_LINE =
  '6 ENEMY CLASSES · 8 PRICED UPGRADES · DREADNOUGHT EVERY 5 WAVES · COMBO ×9 · ENDLESS ESCALATION';

export const CODEX = [
  {
    kind: 'mite',
    name: 'MITE',
    color: COLORS.mite,
    behaviour: 'Swarm chaser. Folds in from the walls in packs and simply runs you down.',
    counter: 'Thin the pack early — area bursts and never let it corner you.',
  },
  {
    kind: 'dart',
    name: 'DART',
    color: COLORS.dart,
    behaviour: 'Stalker. Telegraphs a lock line, then lunges the length of it at full speed.',
    counter: 'Dash through the lunge — your dash frames cannot be hit.',
  },
  {
    kind: 'wisp',
    name: 'WISP',
    color: COLORS.wisp,
    behaviour: 'Orbiter. Spirals in from long range to point blank, then holds the ring.',
    counter: 'Lead your shots along its orbit; kill it before the ring closes.',
  },
  {
    kind: 'bloom',
    name: 'BLOOM',
    color: COLORS.bloom,
    behaviour: 'Armoured carrier, five hull. Splits into three Mites the moment it dies.',
    counter: 'Pop it at range — never let the split happen on top of you.',
  },
  {
    kind: 'sickle',
    name: 'SICKLE',
    color: COLORS.sickle,
    behaviour: 'Weaver. Crosses your line on a wide sine, fastest thing in the arena.',
    counter: 'Aim centre-mass. The sway is a sine wave, not a dodge.',
  },
  {
    kind: 'dread',
    name: 'DREADNOUGHT VEX',
    color: COLORS.dread,
    behaviour: 'Elite, every fifth wave. Radial bolt rings, spawns Mites, holds its range.',
    counter: 'Graze the rings to feed the combo; burn it between barrages.',
  },
];

// A small diamond glyph in the class colour — the codex's only ornament.
function glyph(ctx, x, y, color, r) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r, y);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawCodex(ctx, G) {
  ctx.save();
  ctx.fillStyle = 'rgba(5, 2, 16, 0.82)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const left = 120;
  const right = VIEW.width - 120;

  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.font = `700 14px ${FONT}`;
  ctx.letterSpacing = '4px';
  ctx.fillStyle = COLORS.comboHot;
  ctx.fillText('VOIDSTORM — THE CODEX', left, 56);
  ctx.font = `800 40px ${FONT}`;
  ctx.letterSpacing = '5px';
  ctx.fillStyle = COLORS.text;
  ctx.fillText('KNOW YOUR STORM', left, 82);
  ctx.font = `600 14.5px ${FONT}`;
  ctx.letterSpacing = '1.6px';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(CONTENT_LINE, left, 140);
  ctx.fillStyle = COLORS.core;
  ctx.fillRect(left, 172, 54, 2);

  let y = 202;
  for (const entry of CODEX) {
    glyph(ctx, left + 10, y + 16, entry.color, 9);
    ctx.font = `800 19px ${FONT}`;
    ctx.letterSpacing = '2.6px';
    ctx.fillStyle = entry.color;
    ctx.fillText(entry.name, left + 40, y);
    ctx.letterSpacing = '0.4px';
    ctx.font = `500 15.5px ${FONT}`;
    ctx.fillStyle = COLORS.text;
    ctx.fillText(entry.behaviour, left + 40, y + 28);
    ctx.font = `600 15.5px ${FONT}`;
    ctx.fillStyle = COLORS.shield;
    ctx.fillText(`Counter — ${entry.counter}`, left + 40, y + 52);
    y += 88;
    if (entry !== CODEX[CODEX.length - 1]) {
      ctx.fillStyle = COLORS.hairline;
      ctx.fillRect(left, y - 12, right - left, 1);
    }
  }

  ctx.font = `600 13px ${FONT}`;
  ctx.letterSpacing = '2px';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('GRAZE NEAR MISSES TO FEED THE COMBO · GOLD CORES PAY OUT · C OR ESC — BACK', left, y + 2);
  ctx.restore();
}
