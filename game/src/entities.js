// entities.js — the things that live in the arena: the player's ship, bullets,
// five enemy kinds plus the Dreadnought elite, enemy bolts, energy cores,
// particles and floating score text. Factories and per-kind movement live here;
// what happens when things touch is collisions.js, and how they look is
// render.js. Everything is a plain object in an array on the game state G.

import { COLORS, COMBO, PLAYER, SCORE, VIEW } from './config.js';

export function makePlayer() {
  return {
    x: VIEW.width / 2,
    y: VIEW.height / 2,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    radius: PLAYER.radius,
    fireCd: 0,
    dashT: 0,
    dashCd: 0,
    shieldT: 0, // invulnerability timer (respawn / shield pickup use separate flag)
    hasShield: false,
    alive: true,
    trail: [], // recent positions, drawn as a fading engine wake
  };
}

export function makeBullet(x, y, angle, dmg = 1) {
  return {
    x,
    y,
    vx: Math.cos(angle) * PLAYER.bulletSpeed,
    vy: Math.sin(angle) * PLAYER.bulletSpeed,
    radius: PLAYER.bulletRadius,
    life: PLAYER.bulletLife,
    dmg, // hull points per hit — GLASS CANNON raises it
  };
}

export function makeEnemyBolt(x, y, angle, speed) {
  return {
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: 5,
    life: 5.5,
    grazed: false,
  };
}

// A spawn point just inside a random wall, never close to the player.
export function edgeSpawnPoint(G) {
  const m = VIEW.wall + 34;
  for (let tries = 0; tries < 12; tries++) {
    const side = G.rng.int(0, 3);
    let x;
    let y;
    if (side === 0) { x = G.rng.range(m, VIEW.width - m); y = m; }
    else if (side === 1) { x = G.rng.range(m, VIEW.width - m); y = VIEW.height - m; }
    else if (side === 2) { x = m; y = G.rng.range(m, VIEW.height - m); }
    else { x = VIEW.width - m; y = G.rng.range(m, VIEW.height - m); }
    const dx = x - G.player.x;
    const dy = y - G.player.y;
    if (dx * dx + dy * dy > 280 * 280 || tries === 11) return { x, y };
  }
  return { x: m, y: m };
}

const ENEMY_BASE = {
  mite: { hp: 1, radius: 13, speed: 118, score: SCORE.mite, color: COLORS.mite },
  dart: { hp: 2, radius: 12, speed: 92, score: SCORE.dart, color: COLORS.dart },
  wisp: { hp: 2, radius: 12, speed: 132, score: SCORE.wisp, color: COLORS.wisp },
  bloom: { hp: 5, radius: 24, speed: 52, score: SCORE.bloom, color: COLORS.bloom },
  sickle: { hp: 3, radius: 13, speed: 148, score: SCORE.sickle, color: COLORS.sickle },
  dread: { hp: 90, radius: 46, speed: 46, score: SCORE.dread, color: COLORS.dread },
};

export function makeEnemy(G, kind, x, y) {
  const base = ENEMY_BASE[kind];
  const speedScale = 1 + (G.wave - 1) * 0.045;
  const e = {
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    hp: base.hp,
    maxHp: base.hp,
    radius: base.radius,
    speed: base.speed * speedScale * G.rng.range(0.9, 1.1),
    score: base.score,
    color: base.color,
    angle: G.rng.angle(),
    spin: G.rng.range(-1.6, 1.6),
    t: 0,
    phase: G.rng.range(0, Math.PI * 2),
    mode: 'stalk', // dart: stalk -> aim -> lunge -> rest; dread reuses timers below
    modeT: G.rng.range(0.5, 1.1),
    lockAngle: 0,
    burstT: 2.4, // dread radial-burst timer
    spawnT: 4.0, // dread mite-spawn timer
    hitFlash: 0,
    grazeCd: 0,
    wobbleSeed: G.rng.range(0, 100),
  };
  if (kind === 'dread') {
    e.hp = e.maxHp = Math.round(base.hp * (1 + (G.wave / 5 - 1) * 0.6));
  }
  return e;
}

function steer(e, tx, ty, speed, dt, turn) {
  const dx = tx - e.x;
  const dy = ty - e.y;
  const d = Math.hypot(dx, dy) || 1;
  const want = Math.atan2(dy, dx);
  let diff = want - e.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  e.angle += Math.max(-turn * dt, Math.min(turn * dt, diff));
  e.vx = Math.cos(e.angle) * speed;
  e.vy = Math.sin(e.angle) * speed;
}

export function updatePlayer(G, dt) {
  const p = G.player;
  const input = G.input;
  if (!p.alive) return;
  p.fireCd -= dt;
  p.dashCd -= dt;
  p.shieldT -= dt;

  let mv = G.botMove ?? input.moveVector();
  if (input.touchMove) {
    const dx = input.touchMove.x - p.x;
    const dy = input.touchMove.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 12) mv = { x: dx / d, y: dy / d };
  }

  const dashing = p.dashT > 0;
  if (input.wasPressed('Space') || input.wasPressed('ShiftLeft') || input.wasPressed('ShiftRight')) {
    if (p.dashCd <= 0 && !dashing) {
      p.dashT = PLAYER.dashTime;
      p.dashCd = PLAYER.dashCooldown;
      p.dashDir = mv.x !== 0 || mv.y !== 0 ? { ...mv } : { x: Math.cos(p.angle), y: Math.sin(p.angle) };
      G.sound.dash();
      burst(G, p.x, p.y, COLORS.player, 10, 190, 0.3, 2.4);
    }
  }
  if (dashing) {
    p.dashT -= dt;
    p.vx = p.dashDir.x * PLAYER.dashSpeed;
    p.vy = p.dashDir.y * PLAYER.dashSpeed;
  } else {
    const accel = 2400;
    const topSpeed = PLAYER.speed * (G.mods ? G.mods.speed : 1);
    p.vx += (mv.x * topSpeed - p.vx) * Math.min(1, (accel / PLAYER.speed) * dt);
    p.vy += (mv.y * topSpeed - p.vy) * Math.min(1, (accel / PLAYER.speed) * dt);
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const m = VIEW.wall + p.radius + 2;
  p.x = Math.max(m, Math.min(VIEW.width - m, p.x));
  p.y = Math.max(m, Math.min(VIEW.height - m, p.y));

  // Aim at the mouse; while dashing, keep the dash facing.
  if (!dashing) p.angle = Math.atan2(input.mouse.y - p.y, input.mouse.x - p.x);

  // Engine wake for the renderer.
  p.trail.unshift({ x: p.x, y: p.y });
  if (p.trail.length > 18) p.trail.pop();

  // Fire while the mouse (or aiming touch) is held.
  if (input.mouse.down && p.fireCd <= 0) {
    p.fireCd = PLAYER.fireInterval * (G.mods ? G.mods.fireRate : 1);
    const spread = G.rng.range(-0.018, 0.018);
    const a = p.angle + spread;
    const bx = p.x + Math.cos(p.angle) * (p.radius + 6);
    const by = p.y + Math.sin(p.angle) * (p.radius + 6);
    G.bullets.push(makeBullet(bx, by, a, G.mods ? G.mods.damage : 1));
    G.stats.shotsFired++;
    G.sound.shoot();
    burst(G, bx, by, COLORS.bullet, 2, 90, 0.12, 1.6);
  }
}

export function updateBullets(G, dt) {
  for (const b of G.bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
  }
  G.bullets = G.bullets.filter(
    (b) => b.life > 0 && b.x > VIEW.wall - 8 && b.x < VIEW.width - VIEW.wall + 8 && b.y > VIEW.wall - 8 && b.y < VIEW.height - VIEW.wall + 8,
  );
  for (const b of G.ebullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
  }
  G.ebullets = G.ebullets.filter(
    (b) => b.life > 0 && b.x > VIEW.wall - 14 && b.x < VIEW.width - VIEW.wall + 14 && b.y > VIEW.wall - 14 && b.y < VIEW.height - VIEW.wall + 14,
  );
}

export function updateEnemies(G, dt) {
  const p = G.player;
  for (const e of G.enemies) {
    e.t += dt;
    e.hitFlash = Math.max(0, e.hitFlash - dt * 6);
    e.grazeCd = Math.max(0, e.grazeCd - dt);
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;

    if (e.kind === 'mite') {
      steer(e, p.x, p.y, e.speed, dt, 3.4);
    } else if (e.kind === 'dart') {
      e.modeT -= dt;
      if (e.mode === 'stalk') {
        steer(e, p.x, p.y, e.speed, dt, 2.6);
        if (e.modeT <= 0 && dist < 430) { e.mode = 'aim'; e.modeT = 0.45; }
      } else if (e.mode === 'aim') {
        e.vx *= 0.86;
        e.vy *= 0.86;
        e.lockAngle = Math.atan2(dy, dx);
        e.angle = e.lockAngle;
        if (e.modeT <= 0) { e.mode = 'lunge'; e.modeT = 0.5; G.sound.enemyHit(); }
      } else if (e.mode === 'lunge') {
        e.vx = Math.cos(e.lockAngle) * 560;
        e.vy = Math.sin(e.lockAngle) * 560;
        if (e.modeT <= 0) { e.mode = 'rest'; e.modeT = 0.65; }
      } else {
        e.vx *= 0.9;
        e.vy *= 0.9;
        if (e.modeT <= 0) { e.mode = 'stalk'; e.modeT = G.rng.range(0.4, 0.9); }
      }
    } else if (e.kind === 'wisp') {
      e.phase += dt * 1.7;
      const orbitR = Math.max(120, 300 - e.t * 9);
      const tx = p.x + Math.cos(e.phase) * orbitR;
      const ty = p.y + Math.sin(e.phase) * orbitR;
      steer(e, tx, ty, e.speed, dt, 4.2);
    } else if (e.kind === 'bloom') {
      steer(e, p.x, p.y, e.speed, dt, 1.8);
    } else if (e.kind === 'sickle') {
      const sway = Math.sin(e.t * 5.2 + e.wobbleSeed) * 130;
      const tx = p.x + (-dy / dist) * sway;
      const ty = p.y + (dx / dist) * sway;
      steer(e, tx, ty, e.speed, dt, 3.6);
    } else if (e.kind === 'dread') {
      // Hold a menacing range, strafe slowly, and pressure with radial bursts.
      const wantDist = 330;
      const radial = dist > wantDist + 30 ? 1 : dist < wantDist - 30 ? -1 : 0;
      const tx = p.x + (dx / dist) * -radial * 160 + (-dy / dist) * Math.sin(e.t * 0.5) * 120;
      const ty = p.y + (dy / dist) * -radial * 160 + (dx / dist) * Math.sin(e.t * 0.5) * 120;
      steer(e, tx, ty, e.speed, dt, 1.6);
      e.burstT -= dt;
      if (e.burstT <= 0 && dist < 560) {
        e.burstT = Math.max(1.5, 2.3 - G.wave * 0.05);
        const n = 14;
        const off = G.rng.angle();
        for (let i = 0; i < n; i++) {
          G.ebullets.push(makeEnemyBolt(e.x, e.y, off + (i / n) * Math.PI * 2, 168));
        }
        burst(G, e.x, e.y, COLORS.enemyBullet, 12, 150, 0.3, 2.2);
      }
      e.spawnT -= dt;
      if (e.spawnT <= 0) {
        e.spawnT = 5.0;
        if (G.enemies.length < 42) {
          for (let i = 0; i < 2; i++) {
            const a = G.rng.angle();
            G.enemies.push(makeEnemy(G, 'mite', e.x + Math.cos(a) * 60, e.y + Math.sin(a) * 60));
          }
        }
      }
    }

    e.x += e.vx * dt;
    e.y += e.vy * dt;
    const m = VIEW.wall + e.radius * 0.6;
    e.x = Math.max(m, Math.min(VIEW.width - m, e.x));
    e.y = Math.max(m, Math.min(VIEW.height - m, e.y));
  }
  // Gentle separation so packs read as individuals, not one blob.
  const list = G.enemies;
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const rr = a.radius + b.radius;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0.01 && d2 < rr * rr) {
        const d = Math.sqrt(d2);
        const push = ((rr - d) / d) * 0.5 * Math.min(1, dt * 8);
        a.x -= dx * push * 0.5;
        a.y -= dy * push * 0.5;
        b.x += dx * push * 0.5;
        b.y += dy * push * 0.5;
      }
    }
  }
}

export function makeCore(x, y, kind) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    radius: kind === 'shield' ? 11 : 8,
    kind, // 'core' pays points, 'shield' grants a one-hit shield
    t: 0,
    life: 9,
  };
}

export function updateCores(G, dt) {
  const p = G.player;
  for (const c of G.cores) {
    c.t += dt;
    c.life -= dt;
    const dx = p.x - c.x;
    const dy = p.y - c.y;
    const d = Math.hypot(dx, dy) || 1;
    const magnetR = G.mods ? G.mods.magnetR : 170;
    if (p.alive && d < magnetR) {
      const pull = 620 * (1 - d / magnetR) + 60;
      c.vx += (dx / d) * pull * dt * 4;
      c.vy += (dy / d) * pull * dt * 4;
    }
    c.vx *= 0.92;
    c.vy *= 0.92;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
  }
  G.cores = G.cores.filter((c) => c.life > 0);
}

export function burst(G, x, y, color, count, speed, life, size) {
  for (let i = 0; i < count; i++) {
    if (G.particles.length > 560) return;
    const a = G.rng.angle();
    const s = G.rng.range(speed * 0.25, speed);
    G.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: G.rng.range(life * 0.5, life),
      maxLife: life,
      size: G.rng.range(size * 0.5, size * 1.4),
      color,
      shape: 'spark',
    });
  }
}

export function ringPulse(G, x, y, color, maxRadius = 90) {
  G.particles.push({
    x, y, vx: 0, vy: 0, life: 0.34, maxLife: 0.34, size: maxRadius, color, shape: 'ring',
  });
}

export function floater(G, x, y, text, color, size = 17) {
  G.floaters.push({ x, y, vy: -56, life: 0.9, maxLife: 0.9, text, color, size });
}

export function updateParticles(G, dt) {
  for (const pt of G.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.90;
    pt.vy *= 0.90;
  }
  G.particles = G.particles.filter((pt) => pt.life > 0);
  for (const f of G.floaters) {
    f.life -= dt;
    f.y += f.vy * dt;
    f.vy *= 0.94;
  }
  G.floaters = G.floaters.filter((f) => f.life > 0);
}

export { COMBO };
