// render.js — everything drawn each frame: the starfield and grid, the arena
// frame, cores, enemies (each kind with its own neon silhouette), bolts,
// bullets, the player's ship, particles, floating text, the HUD (score at the
// top, lives in the corner, wave number, combo meter) and the title / pause /
// game-over overlays. Glow is faked with layered strokes, never shadowBlur,
// so the frame cost stays flat no matter how busy the arena gets.

import { COLORS, FONT, VIEW } from './config.js';
import { drawLabels } from './labels.js';
import { drawChoice } from './upgrades.js';
import { CONTENT_LINE, drawCodex } from './codex.js';

const TAU = Math.PI * 2;

function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function neonPath(ctx, draw, color, coreColor = '#ffffff') {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = 6;
  draw();
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 2;
  draw();
  ctx.stroke();
  if (coreColor) {
    ctx.strokeStyle = coreColor;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 1;
    draw();
    ctx.stroke();
  }
  ctx.restore();
}

function poly(ctx, x, y, radius, sides, rot) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rot + (i / sides) * TAU;
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawBackground(ctx, G) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, COLORS.spaceTop);
  grad.addColorStop(1, COLORS.spaceBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Nebula washes — three soft fields inside the one palette (violet, blue,
  // a whisper of magenta), breathing slowly. Depth without noise: the arena
  // never reads as flat black, and nothing in it fights the neon cast.
  const nebulae = [
    { x: 300, y: 210, r: 350, c: COLORS.nebulaViolet, p: 0 },
    { x: 1010, y: 560, r: 390, c: COLORS.nebulaBlue, p: 2.1 },
    { x: 900, y: 150, r: 270, c: COLORS.nebulaMagenta, p: 4.2 },
    { x: 220, y: 620, r: 300, c: COLORS.nebulaBlue, p: 1.2 },
  ];
  for (const n of nebulae) {
    const a = 0.17 + 0.03 * Math.sin(G.time * 0.24 + n.p);
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, rgba(n.c, a));
    g.addColorStop(1, rgba(n.c, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  // Parallax starfield: two depths drifting against the ship's motion.
  for (const s of G.stars) {
    const tw = 0.55 + 0.45 * Math.sin(G.time * s.tw + s.phase);
    ctx.globalAlpha = s.depth * 0.72 * tw;
    ctx.fillStyle = '#cfc4ff';
    const px = (s.x - G.player.x * s.depth * 0.03 + VIEW.width) % VIEW.width;
    const py = (s.y - G.player.y * s.depth * 0.03 + VIEW.height) % VIEW.height;
    ctx.fillRect(px, py, s.depth * 2.2, s.depth * 2.2);
  }
  ctx.globalAlpha = 1;

  // Perspective-feel grid inside the arena.
  ctx.strokeStyle = COLORS.gridLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const step = 64;
  const drift = (G.time * 6) % step;
  for (let x = VIEW.wall + step - drift; x < VIEW.width - VIEW.wall; x += step) {
    ctx.moveTo(x, VIEW.wall);
    ctx.lineTo(x, VIEW.height - VIEW.wall);
  }
  for (let y = VIEW.wall + step - drift; y < VIEW.height - VIEW.wall; y += step) {
    ctx.moveTo(VIEW.wall, y);
    ctx.lineTo(VIEW.width - VIEW.wall, y);
  }
  ctx.stroke();

  // Arena frame.
  ctx.strokeStyle = COLORS.wall;
  ctx.lineWidth = 3;
  ctx.strokeRect(VIEW.wall, VIEW.wall, VIEW.width - VIEW.wall * 2, VIEW.height - VIEW.wall * 2);
  ctx.strokeStyle = COLORS.wallGlow;
  ctx.globalAlpha = 0.35 + 0.12 * Math.sin(G.time * 2);
  ctx.lineWidth = 1;
  ctx.strokeRect(VIEW.wall - 4, VIEW.wall - 4, VIEW.width - VIEW.wall * 2 + 8, VIEW.height - VIEW.wall * 2 + 8);
  ctx.globalAlpha = 1;
}

function drawCore(ctx, G, c) {
  const blink = c.life < 2.5 && Math.sin(G.time * 16) > 0.2;
  if (blink) return;
  const pulse = 1 + Math.sin(G.time * 5 + c.x) * 0.12;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(G.time * 2.2);
  ctx.scale(pulse, pulse);
  if (c.kind === 'shield') {
    neonPath(ctx, () => poly(ctx, 0, 0, c.radius, 6, 0), COLORS.shield);
    ctx.fillStyle = COLORS.shield;
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, TAU);
    ctx.fill();
  } else {
    neonPath(ctx, () => {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        const r = i % 2 === 0 ? c.radius : c.radius * 0.45;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }, COLORS.core);
  }
  ctx.restore();
}

function drawEnemy(ctx, G, e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  const flash = e.hitFlash > 0.4;
  const color = flash ? '#ffffff' : e.color;

  if (e.kind === 'mite') {
    ctx.rotate(e.t * 2.4 * e.spin);
    neonPath(ctx, () => poly(ctx, 0, 0, e.radius, 3, -Math.PI / 2), color);
  } else if (e.kind === 'dart') {
    ctx.rotate(e.angle);
    if (e.mode === 'aim') {
      // Telegraph: a faint line the length of the coming lunge.
      ctx.save();
      ctx.globalAlpha = 0.25 + 0.2 * Math.sin(G.time * 30);
      ctx.strokeStyle = COLORS.dart;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(230, 0);
      ctx.stroke();
      ctx.restore();
    }
    neonPath(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(e.radius + 5, 0);
      ctx.lineTo(-e.radius, e.radius * 0.72);
      ctx.lineTo(-e.radius * 0.4, 0);
      ctx.lineTo(-e.radius, -e.radius * 0.72);
      ctx.closePath();
    }, e.mode === 'aim' && Math.sin(G.time * 30) > 0 ? '#ffffff' : color);
  } else if (e.kind === 'wisp') {
    neonPath(ctx, () => {
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, e.t * 3, e.t * 3 + TAU * 0.78);
    }, color);
    neonPath(ctx, () => {
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.45, -e.t * 4.4, -e.t * 4.4 + TAU * 0.7);
    }, color);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, 2.6, 0, TAU);
    ctx.fill();
  } else if (e.kind === 'bloom') {
    const pulse = 1 + Math.sin(e.t * 3) * 0.05;
    ctx.scale(pulse, pulse);
    ctx.rotate(e.t * 0.7);
    neonPath(ctx, () => poly(ctx, 0, 0, e.radius, 6, 0), color);
    ctx.rotate(-e.t * 1.3);
    neonPath(ctx, () => poly(ctx, 0, 0, e.radius * 0.55, 5, 0), color, null);
  } else if (e.kind === 'sickle') {
    ctx.rotate(e.angle + Math.PI / 2);
    neonPath(ctx, () => {
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0.5, TAU - 0.5);
      ctx.arc(e.radius * 0.42, 0, e.radius * 0.78, TAU - 0.9, 0.9, true);
      ctx.closePath();
    }, color);
  } else if (e.kind === 'dread') {
    ctx.rotate(e.t * 0.45);
    neonPath(ctx, () => poly(ctx, 0, 0, e.radius, 8, 0), color);
    ctx.rotate(-e.t * 0.9);
    neonPath(ctx, () => poly(ctx, 0, 0, e.radius * 0.62, 4, 0), color, null);
    ctx.rotate(e.t * 0.9);
    ctx.fillStyle = flash ? '#ffffff' : COLORS.enemyBullet;
    ctx.beginPath();
    ctx.arc(0, 0, 7 + Math.sin(G.time * 6) * 1.4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // The Dreadnought carries a health bar; smaller enemies flash instead.
  if (e.kind === 'dread') {
    const w = 110;
    const frac = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = 'rgba(10, 4, 26, 0.7)';
    ctx.fillRect(e.x - w / 2, e.y - e.radius - 22, w, 7);
    ctx.fillStyle = COLORS.dread;
    ctx.fillRect(e.x - w / 2 + 1, e.y - e.radius - 21, (w - 2) * frac, 5);
  }
}

function drawShip(ctx, x, y, angle, scale, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  neonPath(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(17, 0);
    ctx.lineTo(-7, 6);
    ctx.lineTo(-13, 12);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-13, -12);
    ctx.lineTo(-7, -6);
    ctx.closePath();
  }, color);
  ctx.restore();
}

function drawPlayer(ctx, G) {
  const p = G.player;
  if (!p.alive) return;
  // Respawn blink: the ship strobes while invulnerable.
  if (p.shieldT > 0 && Math.sin(G.time * 26) > 0.35) {
    // still draw the wake below, skip the hull this slice
  } else {
    // Engine wake.
    ctx.save();
    for (let i = 0; i < p.trail.length; i++) {
      const t = p.trail[i];
      const f = 1 - i / p.trail.length;
      ctx.globalAlpha = f * 0.16;
      ctx.fillStyle = COLORS.player;
      ctx.beginPath();
      ctx.arc(t.x, t.y, p.radius * f * 0.9, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    drawShip(ctx, p.x, p.y, p.angle, 1, COLORS.player);
    // Engine flame.
    const flick = 6 + Math.sin(G.time * 42) * 2.4 + (p.dashT > 0 ? 9 : 0);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = '#ffb02e';
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(-11, 3.4);
    ctx.lineTo(-11 - flick, 0);
    ctx.lineTo(-11, -3.4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = COLORS.playerCore;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.4, 0, TAU);
    ctx.fill();
  }
  if (p.hasShield) {
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.25 * Math.sin(G.time * 5);
    ctx.strokeStyle = COLORS.shield;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 10, G.time * 1.4, G.time * 1.4 + TAU * 0.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 10, G.time * 1.4 + Math.PI, G.time * 1.4 + Math.PI + TAU * 0.8);
    ctx.stroke();
    ctx.restore();
  }
  if (p.dashT > 0) {
    ctx.save();
    ctx.globalAlpha = 0.3;
    drawShip(ctx, p.x - p.dashDir.x * 22, p.y - p.dashDir.y * 22, p.angle, 1, COLORS.player);
    ctx.restore();
  }
}

function drawParticles(ctx, G) {
  for (const pt of G.particles) {
    const f = pt.life / pt.maxLife;
    if (pt.shape === 'ring') {
      ctx.save();
      ctx.globalAlpha = f * 0.7;
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (1 - f) + 6, 0, TAU);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalAlpha = f;
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      ctx.restore();
    }
  }
  for (const f of G.floaters) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.6);
    ctx.font = `700 ${f.size}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
}

// The ticker: a slim strip along the arena's bottom edge, in the same
// tracked capitals as the rest of the HUD. It carries the game's identity,
// the moment's most useful fact, and the content counts — so any single
// frame of play explains itself without a caption.
const TICKER_TIPS = [
  'GRAZE NEAR MISSES — BONUS SCORE',
  'GOLD CORES PAY 250 × COMBO',
  'EVERY WAVE ENDS IN A PRICED CHOICE',
  'DASH THROUGH FIRE — YOU CANNOT BE HIT',
];

function drawTicker(ctx, G) {
  const y = VIEW.height - VIEW.wall - 25;
  ctx.save();
  ctx.fillStyle = COLORS.hairline;
  ctx.globalAlpha = 0.5;
  ctx.fillRect(VIEW.wall + 16, y - 7, VIEW.width - VIEW.wall * 2 - 32, 1);
  ctx.globalAlpha = 1;
  ctx.font = `600 11px ${FONT}`;
  ctx.letterSpacing = '2px';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('VOIDSTORM — NEON ARENA PROTOCOL', VIEW.wall + 16, y);
  ctx.textAlign = 'right';
  ctx.fillText('6 CLASSES · 8 UPGRADES · COMBO ×9', VIEW.width - VIEW.wall - 16, y);
  ctx.textAlign = 'center';
  const dread = G.enemies.find((e) => e.kind === 'dread');
  if (dread) {
    ctx.fillStyle = COLORS.dread;
    ctx.fillText('DREADNOUGHT ON THE FIELD — GRAZE THE RINGS', VIEW.width / 2, y);
  } else if (G.multiplier >= 5) {
    ctx.fillStyle = COLORS.comboHot;
    ctx.fillText(`COMBO HOT — EVERY KILL PAYS ×${G.multiplier}`, VIEW.width / 2, y);
  } else {
    ctx.fillStyle = COLORS.textDim;
    ctx.fillText(TICKER_TIPS[Math.floor(G.time / 4) % TICKER_TIPS.length], VIEW.width / 2, y);
  }
  ctx.restore();
}

export function drawHUD(ctx, G) {
  ctx.save();
  ctx.textBaseline = 'top';
  // Score, top centre, with the multiplier burning under it.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('S C O R E', VIEW.width / 2, VIEW.wall + 10);
  ctx.fillStyle = COLORS.text;
  ctx.font = '800 40px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(String(G.score).padStart(7, '0'), VIEW.width / 2, VIEW.wall + 26);

  const hot = G.multiplier >= 5;
  ctx.font = '800 21px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = hot ? COLORS.comboHot : COLORS.player;
  ctx.fillText(`COMBO ×${G.multiplier}`, VIEW.width / 2, VIEW.wall + 72);
  // Combo timer bar.
  const bw = 170;
  const frac = Math.max(0, G.comboTimer / (G.mods ? G.mods.comboWindow : 4));
  ctx.fillStyle = 'rgba(160, 140, 255, 0.22)';
  ctx.fillRect(VIEW.width / 2 - bw / 2, VIEW.wall + 100, bw, 5);
  ctx.fillStyle = hot ? COLORS.comboHot : COLORS.player;
  ctx.fillRect(VIEW.width / 2 - bw / 2, VIEW.wall + 100, bw * frac, 5);

  // Lives, top-left corner, as little ships.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('L I V E S', VIEW.wall + 16, VIEW.wall + 10);
  for (let i = 0; i < G.lives; i++) {
    drawShip(ctx, VIEW.wall + 34 + i * 34, VIEW.wall + 48, -Math.PI / 2, 0.82, COLORS.player);
  }
  if (G.player.hasShield) {
    ctx.fillStyle = COLORS.shield;
    ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('◈ SHIELD', VIEW.wall + 16, VIEW.wall + 76);
  }

  // Wave, top-right corner; high score under it.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('W A V E', VIEW.width - VIEW.wall - 16, VIEW.wall + 10);
  ctx.fillStyle = COLORS.text;
  ctx.font = '800 34px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(String(G.wave).padStart(2, '0'), VIEW.width - VIEW.wall - 16, VIEW.wall + 28);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`BEST ${String(Math.max(G.high, G.score)).padStart(7, '0')}`, VIEW.width - VIEW.wall - 16, VIEW.wall + 70);

  if (G.sound.muted) {
    ctx.fillStyle = COLORS.danger;
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('MUTED', VIEW.width - VIEW.wall - 16, VIEW.height - VIEW.wall - 44);
  }
  ctx.restore();
  if (G.state === 'playing' || G.state === 'paused' || G.state === 'choice') drawTicker(ctx, G);
}

function centerText(ctx, text, y, font, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, VIEW.width / 2, y);
  ctx.restore();
}

export function drawBanner(ctx, G) {
  if (G.banner.t <= 0) return;
  const a = Math.min(1, G.banner.t / 0.5, (G.banner.total - G.banner.t) / 0.4 + 0.2);
  centerText(ctx, G.banner.text, VIEW.height * 0.36, '800 64px "Segoe UI", system-ui, sans-serif', COLORS.text, Math.max(0, a));
  if (G.banner.sub) {
    centerText(ctx, G.banner.sub, VIEW.height * 0.36 + 52, '700 22px "Segoe UI", system-ui, sans-serif', G.banner.subColor ?? COLORS.comboHot, Math.max(0, a));
  }
}

export function drawTitle(ctx, G) {
  ctx.fillStyle = 'rgba(5, 2, 16, 0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // The logo, stacked glow passes.
  const bob = Math.sin(G.time * 1.6) * 5;
  for (const [font, color, alpha] of [
    ['900 118px "Segoe UI", system-ui, sans-serif', COLORS.wallGlow, 0.30],
    ['900 118px "Segoe UI", system-ui, sans-serif', COLORS.player, 0.9],
  ]) {
    centerText(ctx, 'VOIDSTORM', 218 + bob, font, color, alpha);
  }
  centerText(ctx, 'N E O N   A R E N A   P R O T O C O L', 292 + bob, '600 21px "Segoe UI", system-ui, sans-serif', COLORS.textDim);
  centerText(ctx, 'One ship. Endless waves. Graze the fire, feed the combo.', 336 + bob, '500 18px "Segoe UI", system-ui, sans-serif', COLORS.text);

  // The big PLAY affordance.
  const pulse = 1 + Math.sin(G.time * 4.4) * 0.035;
  ctx.save();
  ctx.translate(VIEW.width / 2, 448);
  ctx.scale(pulse, pulse);
  ctx.strokeStyle = COLORS.core;
  ctx.lineWidth = 3;
  ctx.fillStyle = 'rgba(255, 215, 94, 0.10)';
  const w = 340;
  const h = 74;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COLORS.core;
  ctx.font = '800 32px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('▶  CLICK TO PLAY', 0, 2);
  ctx.restore();

  centerText(ctx, 'WASD / ARROWS — fly      MOUSE — aim & fire      SPACE — dash (invincible)', 540, '600 17px "Segoe UI", system-ui, sans-serif', COLORS.text);
  centerText(ctx, 'Kills feed the COMBO ×9 · near misses GRAZE for bonus · gold CORES pay out · every 5th wave: DREADNOUGHT', 570, '500 15px "Segoe UI", system-ui, sans-serif', COLORS.textDim);
  ctx.save();
  ctx.letterSpacing = '1.6px';
  centerText(ctx, CONTENT_LINE, 606, '600 13px "Segoe UI", system-ui, sans-serif', COLORS.comboHot, 0.9);
  ctx.restore();
  if (G.high > 0) {
    centerText(ctx, `HIGH SCORE  ${String(G.high).padStart(7, '0')}`, 638, '700 19px "Segoe UI", system-ui, sans-serif', COLORS.comboHot);
  }
  centerText(ctx, 'C — CODEX · P pause · M mute · R instant restart', 672, '500 14px "Segoe UI", system-ui, sans-serif', COLORS.textDim);
}

export function drawPaused(ctx, G) {
  ctx.fillStyle = 'rgba(5, 2, 16, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  centerText(ctx, 'PAUSED', VIEW.height * 0.42, '800 58px "Segoe UI", system-ui, sans-serif', COLORS.text);
  centerText(ctx, 'P or ESC to resume · R to restart the run', VIEW.height * 0.42 + 58, '500 17px "Segoe UI", system-ui, sans-serif', COLORS.textDim);
}

export function drawGameOver(ctx, G) {
  ctx.fillStyle = 'rgba(8, 1, 10, 0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  centerText(ctx, 'GAME OVER', 196, '900 84px "Segoe UI", system-ui, sans-serif', COLORS.danger);
  centerText(ctx, 'FINAL SCORE', 268, '600 16px "Segoe UI", system-ui, sans-serif', COLORS.textDim);
  centerText(ctx, String(G.score).padStart(7, '0'), 312, '800 62px "Segoe UI", system-ui, sans-serif', COLORS.text);
  if (G.score >= G.high && G.score > 0) {
    const flash = Math.sin(G.time * 6) > -0.3;
    if (flash) centerText(ctx, '★ NEW HIGH SCORE ★', 362, '800 21px "Segoe UI", system-ui, sans-serif', COLORS.core);
  }
  const rows = [
    [`WAVE REACHED`, String(G.wave)],
    [`BEST COMBO`, `×${G.stats.bestMultiplier}`],
    [`KILLS`, String(G.stats.kills)],
    [`GRAZES`, String(G.stats.grazes)],
    [`CORES`, String(G.stats.cores)],
    [`UPGRADES TAKEN`, String(G.upgradesTaken.length)],
  ];
  ctx.save();
  ctx.font = '600 19px "Segoe UI", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  rows.forEach(([label, value], i) => {
    const y = 404 + i * 32;
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.textDim;
    ctx.fillText(label, VIEW.width / 2 - 18, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.text;
    ctx.fillText(value, VIEW.width / 2 + 18, y);
  });
  ctx.restore();
  if (G.upgradesTaken.length > 0) {
    centerText(ctx, G.upgradesTaken.join('  ·  '), 606, '600 13.5px "Segoe UI", system-ui, sans-serif', COLORS.shield, 0.85);
  }
  ctx.save();
  ctx.letterSpacing = '1.6px';
  centerText(ctx, CONTENT_LINE, 634, '600 12.5px "Segoe UI", system-ui, sans-serif', COLORS.textDim, 0.95);
  ctx.restore();
  const pulse = 0.65 + 0.35 * Math.sin(G.time * 4.4);
  centerText(ctx, 'PRESS R OR CLICK — INSTANT RETRY · C — CODEX', 672, '800 21px "Segoe UI", system-ui, sans-serif', COLORS.core, pulse);
}

export function drawScene(ctx, G) {
  ctx.save();
  if (G.shake > 0.2) {
    ctx.translate(G.rng.range(-G.shake, G.shake) * 0.5, G.rng.range(-G.shake, G.shake) * 0.5);
  }
  drawBackground(ctx, G);
  for (const c of G.cores) drawCore(ctx, G, c);
  // Enemy bolts under the ships.
  for (const b of G.ebullets) {
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = COLORS.enemyBullet;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius + 4, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffd7e6';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 2, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  for (const e of G.enemies) drawEnemy(ctx, G, e);
  // Player bullets as bright darts.
  for (const b of G.bullets) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(Math.atan2(b.vy, b.vx));
    ctx.fillStyle = COLORS.bullet;
    ctx.globalAlpha = 0.32;
    ctx.fillRect(-12, -4.4, 24, 8.8);
    ctx.globalAlpha = 1;
    ctx.fillRect(-8, -2.1, 16, 4.2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(1, -1, 6, 2);
    ctx.restore();
  }
  drawPlayer(ctx, G);
  drawParticles(ctx, G);
  if (G.state === 'playing' || G.state === 'paused') drawLabels(ctx, G);
  ctx.restore();

  // Damage flash and low-life pulse sit above the world.
  if (G.flashRed > 0) {
    ctx.fillStyle = `rgba(255, 30, 60, ${G.flashRed * 0.28})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  if (G.state === 'playing' && G.lives === 1 && G.player.alive) {
    const a = 0.10 + 0.07 * Math.sin(G.time * 5);
    const grad = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.78);
    grad.addColorStop(0, 'rgba(255,0,40,0)');
    grad.addColorStop(1, `rgba(255,0,40,${a})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  if (G.state === 'playing' || G.state === 'paused' || G.state === 'choice') drawHUD(ctx, G);
  if (G.state === 'playing') drawBanner(ctx, G);
  if (G.state === 'title') drawTitle(ctx, G);
  if (G.state === 'paused') drawPaused(ctx, G);
  if (G.state === 'choice') drawChoice(ctx, G);
  if (G.state === 'codex') drawCodex(ctx, G);
  if (G.state === 'over') {
    drawHUD(ctx, G);
    drawGameOver(ctx, G);
  }
}
