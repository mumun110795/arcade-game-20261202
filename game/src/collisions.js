// collisions.js — what happens when things touch: bullets into enemies,
// enemies and their bolts into the player, cores into the player, and grazes
// (near misses that pay bonus score, so daring flying is rewarded). Kills pay
// score through the combo multiplier and can drop cores or split a Bloom.

import { COLORS, COMBO, SCORE } from './config.js';
import { burst, floater, makeCore, makeEnemy, ringPulse } from './entities.js';

function dist2(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}

// The combo window the run currently lives by (COMBO SURGE / ION THRUSTERS
// move it); falls back to the tuned default before mods exist.
function comboWindow(G) {
  return G.mods ? G.mods.comboWindow : COMBO.window;
}

// Award base points through the current multiplier and the run's score
// modifier (FIELD REPAIR and AEGIS tax it); returns what was paid.
export function awardScore(G, base) {
  const paid = Math.round(base * G.multiplier * (G.mods ? G.mods.scoreMul : 1));
  G.score += paid;
  return paid;
}

function killEnemy(G, e) {
  G.comboKills++;
  G.comboTimer = comboWindow(G);
  G.stats.kills++;
  const paid = awardScore(G, e.score);
  const big = e.kind === 'bloom' || e.kind === 'dread';
  burst(G, e.x, e.y, e.color, big ? 42 : 18, big ? 340 : 250, 0.55, 3);
  burst(G, e.x, e.y, COLORS.text, 6, 180, 0.3, 2);
  if (big) ringPulse(G, e.x, e.y, e.color, e.kind === 'dread' ? 170 : 90);
  floater(G, e.x, e.y - 14, `+${paid}`, e.color, big ? 24 : 16);
  G.sound.enemyDie(big);
  if (e.kind === 'dread') {
    G.shake = Math.min(22, G.shake + 16);
    G.events.push({ type: 'dreadDown' });
  }
  if (e.kind === 'bloom') {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + G.rng.range(-0.3, 0.3);
      const m = makeEnemy(G, 'mite', e.x + Math.cos(a) * 20, e.y + Math.sin(a) * 20);
      m.vx = Math.cos(a) * 190;
      m.vy = Math.sin(a) * 190;
      G.enemies.push(m);
    }
  }
  // Drops: cores are common enough to chase, shields are rare saves.
  const roll = G.rng.next();
  if (roll < 0.11) G.cores.push(makeCore(e.x, e.y, 'core'));
  else if (roll < 0.135 && !G.player.hasShield) G.cores.push(makeCore(e.x, e.y, 'shield'));
}

function damagePlayer(G) {
  const p = G.player;
  if (p.hasShield) {
    p.hasShield = false;
    p.shieldT = 1.3;
    burst(G, p.x, p.y, COLORS.shield, 26, 300, 0.5, 3);
    ringPulse(G, p.x, p.y, COLORS.shield, 80);
    floater(G, p.x, p.y - 26, 'SHIELD DOWN', COLORS.shield, 18);
    G.sound.dash();
    G.sound.enemyHit();
    // A spent shield also clears the bolts around the ship — a fair save.
    G.ebullets = [];
    return;
  }
  G.lives--;
  G.stats.deaths++;
  burst(G, p.x, p.y, COLORS.player, 46, 380, 0.7, 3.4);
  burst(G, p.x, p.y, COLORS.danger, 24, 260, 0.6, 3);
  ringPulse(G, p.x, p.y, COLORS.danger, 120);
  G.sound.playerDown();
  G.shake = Math.min(24, G.shake + 15);
  G.flashRed = 0.55;
  G.slowmo = 0.55;
  G.multiplier = 1;
  G.comboKills = 0;
  G.comboTimer = 0;
  G.ebullets = []; // a death clears enemy bolts: the next life starts fair
  p.alive = false;
  G.events.push({ type: 'playerDown' });
}

export function resolveCollisions(G) {
  const p = G.player;

  // Player bullets into enemies.
  for (const b of G.bullets) {
    if (b.life <= 0) continue;
    for (const e of G.enemies) {
      if (e.hp <= 0) continue;
      const rr = e.radius + b.radius;
      if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
        b.life = 0;
        e.hp -= b.dmg ?? 1;
        e.hitFlash = 1;
        burst(G, b.x, b.y, e.color, 4, 170, 0.22, 2);
        if (e.hp <= 0) killEnemy(G, e);
        else G.sound.enemyHit();
        break;
      }
    }
  }
  G.bullets = G.bullets.filter((b) => b.life > 0);
  G.enemies = G.enemies.filter((e) => e.hp > 0);

  if (!p.alive || G.state !== 'playing') return;

  const invulnerable = p.shieldT > 0 || p.dashT > 0;

  // Enemy bodies into the player, and body grazes.
  for (const e of G.enemies) {
    const rr = e.radius + p.radius;
    const d2 = dist2(p.x, p.y, e.x, e.y);
    if (d2 < rr * rr) {
      if (!invulnerable) {
        damagePlayer(G);
        return;
      }
    } else if (!invulnerable && e.grazeCd <= 0) {
      const gr = rr + COMBO.grazeRadius;
      if (d2 < gr * gr) {
        e.grazeCd = 1.4;
        registerGraze(G, e.x, e.y);
      }
    }
  }

  // Enemy bolts into the player, and bolt grazes.
  for (const b of G.ebullets) {
    const rr = b.radius + p.radius - 2;
    const d2 = dist2(p.x, p.y, b.x, b.y);
    if (d2 < rr * rr) {
      b.life = 0;
      if (!invulnerable) {
        damagePlayer(G);
      }
      G.ebullets = G.ebullets.filter((x) => x.life > 0);
      return;
    }
    if (!invulnerable && !b.grazed) {
      const gr = rr + COMBO.grazeRadius;
      if (d2 < gr * gr) {
        b.grazed = true;
        registerGraze(G, b.x, b.y);
      }
    }
  }
  G.ebullets = G.ebullets.filter((b) => b.life > 0);

  // Cores into the player.
  for (const c of G.cores) {
    const rr = c.radius + p.radius + 6;
    if (dist2(p.x, p.y, c.x, c.y) < rr * rr) {
      c.life = 0;
      if (c.kind === 'shield') {
        p.hasShield = true;
        G.sound.shieldUp();
        floater(G, p.x, p.y - 26, 'SHIELD UP', COLORS.shield, 19);
        ringPulse(G, p.x, p.y, COLORS.shield, 70);
      } else {
        const paid = awardScore(G, SCORE.core * (G.mods ? G.mods.coreMul : 1));
        G.comboTimer = comboWindow(G);
        G.stats.cores++;
        G.sound.pickup();
        floater(G, c.x, c.y - 12, `CORE +${paid}`, COLORS.core, 17);
        burst(G, c.x, c.y, COLORS.core, 10, 170, 0.3, 2.2);
      }
    }
  }
  G.cores = G.cores.filter((c) => c.life > 0);
}

function registerGraze(G, x, y) {
  const paid = awardScore(G, COMBO.grazeScore * (G.mods ? G.mods.grazeMul : 1));
  G.comboTimer = Math.min(comboWindow(G), G.comboTimer + 0.35);
  G.stats.grazes++;
  floater(G, x, y - 16, `GRAZE +${paid}`, COLORS.comboHot, 14);
  G.sound.graze();
}
