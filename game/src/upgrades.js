// upgrades.js — the between-wave dilemma. Clearing a wave pauses the storm
// and offers two upgrades from the pool below; every one of them is a priced
// choice, a real gain bought with a real cost, and the card shows the trade
// in before -> after numbers computed from the run's current state. Picking
// applies the effect to G.mods, which the engine reads every frame (fire
// interval, bullet damage, ship speed, score multiplier, combo window, graze
// value, core magnet and value, wave-start shield). This module owns the
// pool, the offer roll, the application, the card layout shared by input
// and rendering, and the drawing of the choice screen itself.

import { COLORS, COMBO, FONT, PLAYER, VIEW } from './config.js';
import { CONTENT_LINE } from './codex.js';

// The run's modifier state, reset with every fresh run.
export function freshMods() {
  return {
    fireRate: 1, // multiplier on PLAYER.fireInterval (lower is faster)
    damage: 1, // hull points per bullet hit
    speed: 1, // multiplier on PLAYER.speed
    scoreMul: 1, // multiplier on every score award
    comboWindow: COMBO.window, // seconds to keep the combo alive
    grazeMul: 1, // multiplier on the graze bonus
    magnetR: 170, // core attraction radius, px
    coreMul: 1, // multiplier on a core's payout
    aegis: false, // true: a shield is granted at every wave start
  };
}

const sec = (v) => `${v.toFixed(2).replace(/0$/, '')}s`;
const mul = (v) => `×${v.toFixed(2).replace(/0$/, '')}`;

// Each entry: availability gate, the two printed lines (gain and cost, with
// numbers from the run as it stands), and the effect itself.
export const UPGRADES = [
  {
    id: 'overdrive',
    name: 'OVERDRIVE',
    available: (G) => G.maxLives > 1,
    lines: (G) => ({
      gain: `FIRE INTERVAL ${sec(PLAYER.fireInterval * G.mods.fireRate)} → ${sec(PLAYER.fireInterval * G.mods.fireRate * 0.6)}`,
      cost: `MAX LIVES ${G.maxLives} → ${G.maxLives - 1}`,
    }),
    apply: (G) => {
      G.mods.fireRate *= 0.6;
      G.maxLives -= 1;
      G.lives = Math.min(G.lives, G.maxLives);
    },
  },
  {
    id: 'plating',
    name: 'HULL PLATING',
    available: () => true,
    lines: (G) => ({
      gain: `MAX LIVES ${G.maxLives} → ${G.maxLives + 1} · +1 LIFE NOW`,
      cost: `SPEED ${Math.round(PLAYER.speed * G.mods.speed)} → ${Math.round(PLAYER.speed * G.mods.speed * 0.9)}`,
    }),
    apply: (G) => {
      G.maxLives += 1;
      G.lives += 1;
      G.mods.speed *= 0.9;
    },
  },
  {
    id: 'glasscannon',
    name: 'GLASS CANNON',
    available: (G) => G.maxLives > 1 && G.mods.damage < 3,
    lines: (G) => ({
      gain: `DAMAGE PER HIT ${G.mods.damage} → ${G.mods.damage + 1}`,
      cost: `MAX LIVES ${G.maxLives} → ${G.maxLives - 1}`,
    }),
    apply: (G) => {
      G.mods.damage += 1;
      G.maxLives -= 1;
      G.lives = Math.min(G.lives, G.maxLives);
    },
  },
  {
    id: 'repair',
    name: 'FIELD REPAIR',
    available: (G) => G.lives < G.maxLives,
    lines: (G) => ({
      gain: `LIVES ${G.lives} → ${G.lives + 1} NOW`,
      cost: `ALL SCORE ${mul(G.mods.scoreMul)} → ${mul(G.mods.scoreMul * 0.85)}`,
    }),
    apply: (G) => {
      G.lives = Math.min(G.maxLives, G.lives + 1);
      G.mods.scoreMul *= 0.85;
    },
  },
  {
    id: 'thrusters',
    name: 'ION THRUSTERS',
    available: () => true,
    lines: (G) => ({
      gain: `SPEED ${Math.round(PLAYER.speed * G.mods.speed)} → ${Math.round(PLAYER.speed * G.mods.speed * 1.18)}`,
      cost: `COMBO WINDOW ${sec(G.mods.comboWindow)} → ${sec(G.mods.comboWindow * 0.75)}`,
    }),
    apply: (G) => {
      G.mods.speed *= 1.18;
      G.mods.comboWindow *= 0.75;
    },
  },
  {
    id: 'magnet',
    name: 'CORE MAGNET',
    available: (G) => G.mods.magnetR < 300,
    lines: (G) => ({
      gain: `CORE MAGNET ${G.mods.magnetR} → 300 PX · CORE VALUE ${mul(G.mods.coreMul)} → ${mul(G.mods.coreMul * 1.5)}`,
      cost: `FIRE INTERVAL ${sec(PLAYER.fireInterval * G.mods.fireRate)} → ${sec(PLAYER.fireInterval * G.mods.fireRate * 1.1)}`,
    }),
    apply: (G) => {
      G.mods.magnetR = 300;
      G.mods.coreMul *= 1.5;
      G.mods.fireRate *= 1.1;
    },
  },
  {
    id: 'surge',
    name: 'COMBO SURGE',
    available: () => true,
    lines: (G) => ({
      gain: `COMBO WINDOW ${sec(G.mods.comboWindow)} → ${sec(G.mods.comboWindow * 1.5)} · GRAZE ${mul(G.mods.grazeMul)} → ${mul(G.mods.grazeMul * 2)}`,
      cost: `SPEED ${Math.round(PLAYER.speed * G.mods.speed)} → ${Math.round(PLAYER.speed * G.mods.speed * 0.85)}`,
    }),
    apply: (G) => {
      G.mods.comboWindow *= 1.5;
      G.mods.grazeMul *= 2;
      G.mods.speed *= 0.85;
    },
  },
  {
    id: 'aegis',
    name: 'AEGIS PROTOCOL',
    available: (G) => !G.mods.aegis,
    lines: (G) => ({
      gain: 'SHIELD GRANTED AT EVERY WAVE START',
      cost: `ALL SCORE ${mul(G.mods.scoreMul)} → ${mul(G.mods.scoreMul * 0.8)}`,
    }),
    apply: (G) => {
      G.mods.aegis = true;
      G.mods.scoreMul *= 0.8;
    },
  },
];

// Roll two distinct, currently-available upgrades for the cleared wave.
// The offer remembers which wave was cleared and the bonus it paid, so the
// choice screen can headline both.
export function rollOffer(G, clearedWave, bonus) {
  const pool = UPGRADES.filter((u) => u.available(G));
  const first = pool[G.rng.int(0, pool.length - 1)];
  const rest = pool.filter((u) => u.id !== first.id);
  const second = rest[G.rng.int(0, rest.length - 1)];
  return { wave: clearedWave, bonus, options: [first, second] };
}

export function applyUpgrade(G, upgrade) {
  upgrade.apply(G);
  G.upgradesTaken.push(upgrade.name);
  G.stats.upgrades = G.upgradesTaken.length;
}

// Card geometry, shared by the renderer and the click hit-test in main.js.
export function choiceCards() {
  const w = 472;
  const h = 252;
  const gap = 36;
  const y = 316;
  const x0 = VIEW.width / 2 - w - gap / 2;
  return [
    { x: x0, y, w, h },
    { x: VIEW.width / 2 + gap / 2, y, w, h },
  ];
}

function drawCard(ctx, G, card, upgrade, keyLabel, hover) {
  const { gain, cost } = upgrade.lines(G);
  ctx.save();
  ctx.fillStyle = COLORS.panel;
  ctx.strokeStyle = hover ? COLORS.core : COLORS.hairline;
  ctx.lineWidth = hover ? 2 : 1;
  ctx.beginPath();
  ctx.roundRect(card.x, card.y, card.w, card.h, 10);
  ctx.fill();
  ctx.stroke();
  // A single gold rule under the name: the gain is bought, the cost is due.
  ctx.fillStyle = COLORS.core;
  ctx.fillRect(card.x + 30, card.y + 74, 54, 2);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `800 25px ${FONT}`;
  ctx.letterSpacing = '3px';
  ctx.fillStyle = COLORS.text;
  ctx.fillText(upgrade.name, card.x + 30, card.y + 30);
  ctx.letterSpacing = '0.8px';
  ctx.font = `600 16.5px ${FONT}`;
  ctx.fillStyle = COLORS.shield;
  ctx.fillText(gain, card.x + 30, card.y + 102);
  ctx.font = `600 16.5px ${FONT}`;
  ctx.fillStyle = COLORS.danger;
  ctx.fillText(cost, card.x + 30, card.y + 134);
  ctx.font = `700 14px ${FONT}`;
  ctx.letterSpacing = '2px';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(`PRESS ${keyLabel}  ·  OR CLICK`, card.x + 30, card.y + card.h - 42);
  ctx.restore();
}

export function drawChoice(ctx, G) {
  ctx.save();
  ctx.fillStyle = 'rgba(5, 2, 16, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `700 15px ${FONT}`;
  ctx.letterSpacing = '4px';
  ctx.fillStyle = COLORS.comboHot;
  ctx.fillText(`WAVE ${G.choice.wave} CLEAR  ·  +${G.choice.bonus}`, VIEW.width / 2, 168);
  ctx.font = `800 44px ${FONT}`;
  ctx.letterSpacing = '5px';
  ctx.fillStyle = COLORS.text;
  ctx.fillText('CHOOSE ONE', VIEW.width / 2, 198);
  ctx.font = `500 16px ${FONT}`;
  ctx.letterSpacing = '1px';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('Every gift in the storm is priced. Both numbers are real.', VIEW.width / 2, 262);
  const cards = choiceCards();
  const mx = G.input.mouse.x;
  const my = G.input.mouse.y;
  G.choice.options.forEach((upgrade, i) => {
    const card = cards[i];
    const hover = mx >= card.x && mx <= card.x + card.w && my >= card.y && my <= card.y + card.h;
    drawCard(ctx, G, card, upgrade, i === 0 ? '[ 1 ]' : '[ 2 ]', hover);
  });
  ctx.font = `600 13px ${FONT}`;
  ctx.letterSpacing = '1.8px';
  ctx.fillStyle = COLORS.comboHot;
  ctx.fillText(CONTENT_LINE, VIEW.width / 2, 606);
  ctx.font = `600 12px ${FONT}`;
  ctx.letterSpacing = '2px';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('THE STORM DOES NOT WAIT — BUT IT LETS YOU CHOOSE', VIEW.width / 2, 636);
  ctx.restore();
}
