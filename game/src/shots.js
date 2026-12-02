// shots.js — deterministic scenes for the maker's screenshots. Opening the
// game with ?shot=<name>&seed=<n> poses a real game state and flies the ship
// with the bot pilot below for a moment so the frozen frame is genuine
// gameplay: real bullets, real particles, real HUD, real intent labels. A
// short "flourish" then lands one last burst of action on the frozen frame —
// a kill explosion, a Dreadnought's radial ring — so the still reads at full
// intensity.
//
// The four dossier scenes follow the pitch arc the survival study found:
// (1) a mid-action cover with the elite already on the field, (2) the boss
// spectacle, (3) the between-wave dilemma with its priced numbers, (4) the
// codex with the content counts. The title screen is deliberately NOT a
// dossier frame — it stays in the game, not in the pitch.

import { COLORS, VIEW } from './config.js';
import { burst, floater, makeCore, makeEnemy, makeEnemyBolt, ringPulse } from './entities.js';
import { UPGRADES, choiceCards } from './upgrades.js';

function place(G, kind, x, y) {
  const e = makeEnemy(G, kind, x, y);
  e.t = G.rng.range(0, 6);
  G.enemies.push(e);
  return e;
}

// A bot that aims at the nearest enemy and strafes around the arena centre:
// good enough to make posed action frames honest.
export function botPilot(G, dt) {
  const p = G.player;
  let target = null;
  let best = Infinity;
  for (const e of G.enemies) {
    const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (d < best) {
      best = d;
      target = e;
    }
  }
  if (target) {
    const lead = 0.12;
    G.input.mouse.x = target.x + target.vx * lead;
    G.input.mouse.y = target.y + target.vy * lead;
    G.input.mouse.down = true;
  }
  // Orbit the centre, leaning away from the nearest threat.
  const cx = VIEW.width / 2;
  const cy = VIEW.height / 2;
  const orbitA = Math.atan2(p.y - cy, p.x - cx) + dt * 0.55;
  let mx = cx + Math.cos(orbitA) * 300 - p.x;
  let my = cy + Math.sin(orbitA) * 210 - p.y;
  if (target) {
    const dx = p.x - target.x;
    const dy = p.y - target.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 190) {
      mx += (dx / d) * 260;
      my += (dy / d) * 260;
    }
  }
  const m = Math.hypot(mx, my) || 1;
  G.botMove = { x: mx / m, y: my / m };
}

export function poseShot(G, name) {
  if (name === 'title') {
    G.state = 'title';
    G.high = 184520;
    // A calm decorative ring of the cast, drifting behind the logo; the ship
    // waits down in the corner so it never crosses the PLAY button.
    place(G, 'wisp', 210, 180);
    place(G, 'mite', 1080, 160);
    place(G, 'bloom', 1120, 620);
    place(G, 'sickle', 170, 630);
    place(G, 'dart', 640, 120);
    G.player.x = 168;
    G.player.y = 688;
    G.player.angle = -0.5;
    return { frames: 2 };
  }
  if (name === 'action') {
    // THE COVER — wave 5, the first Dreadnought wave, caught mid-chaos: the
    // elite is already on the field, a Dart is locking on, and the swarm is
    // closing from every side. Nothing in the frame is empty for long.
    G.state = 'playing';
    G.wave = 5;
    G.score = 88270;
    G.high = 184520;
    G.lives = 3;
    G.multiplier = 7;
    G.comboKills = 32;
    G.comboTimer = 3.4;
    G.stats.bestMultiplier = 7;
    G.player.x = 452;
    G.player.y = 486;
    const dread = place(G, 'dread', 935, 285);
    dread.hp = Math.round(dread.maxHp * 0.8);
    dread.burstT = 99; // its ring is fired by the flourish, right on cue
    place(G, 'mite', 838, 428);
    place(G, 'mite', 872, 512);
    place(G, 'mite', 776, 348);
    place(G, 'mite', 986, 560);
    place(G, 'mite', 268, 330);
    place(G, 'mite', 322, 618);
    place(G, 'mite', 610, 668);
    place(G, 'wisp', 296, 226);
    place(G, 'wisp', 1052, 622);
    place(G, 'wisp', 668, 612);
    place(G, 'bloom', 1080, 470);
    place(G, 'bloom', 168, 148);
    const dart = place(G, 'dart', 946, 652);
    dart.mode = 'aim';
    dart.modeT = 0.42;
    place(G, 'dart', 148, 452);
    place(G, 'sickle', 232, 540);
    place(G, 'sickle', 1102, 208);
    G.cores.push(makeCore(604, 322, 'core'));
    G.cores.push(makeCore(768, 566, 'core'));
    G.cores.push(makeCore(392, 196, 'core'));
    G.cores.push(makeCore(1010, 400, 'shield'));
    return { frames: 66, pilot: true };
  }
  if (name === 'boss') {
    // THE SPECTACLE — wave 10, the second Dreadnought, mid-barrage: its bolt
    // ring is already out, the ship is shielded on its last life, combo ×9.
    G.state = 'playing';
    G.wave = 10;
    G.score = 346820;
    G.high = 346820;
    G.lives = 1;
    G.multiplier = 9;
    G.comboKills = 44;
    G.comboTimer = 3.1;
    G.stats.bestMultiplier = 9;
    G.player.x = 408;
    G.player.y = 528;
    G.player.hasShield = true;
    const dread = place(G, 'dread', 856, 318);
    dread.hp = Math.round(dread.maxHp * 0.55);
    dread.burstT = 0.45; // a ring leaves early in the posed run, on its own
    place(G, 'mite', 692, 528);
    place(G, 'mite', 1062, 528);
    place(G, 'mite', 618, 168);
    place(G, 'mite', 246, 648);
    place(G, 'mite', 1128, 138);
    place(G, 'mite', 540, 690);
    place(G, 'sickle', 236, 296);
    place(G, 'sickle', 1092, 664);
    place(G, 'wisp', 566, 138);
    place(G, 'wisp', 330, 470);
    place(G, 'wisp', 1080, 180);
    place(G, 'bloom', 156, 470);
    place(G, 'dart', 706, 696);
    place(G, 'mite', 1140, 430);
    G.cores.push(makeCore(664, 424, 'core'));
    G.cores.push(makeCore(980, 620, 'core'));
    return { frames: 84, pilot: true };
  }
  if (name === 'choice') {
    // THE DILEMMA — wave 4 just cleared, the storm holds its breath over two
    // priced upgrades. The offer is fixed so the frame is deterministic:
    // OVERDRIVE against HULL PLATING, the classic speed-for-hull trade.
    G.state = 'choice';
    G.wave = 5;
    G.score = 89070;
    G.high = 184520;
    G.lives = 2;
    G.multiplier = 3;
    G.comboKills = 12;
    G.comboTimer = 2.2;
    G.stats.bestMultiplier = 7;
    G.player.x = 640;
    G.player.y = 452;
    const byId = (id) => UPGRADES.find((u) => u.id === id);
    G.choice = { wave: 4, bonus: 800, options: [byId('overdrive'), byId('plating')] };
    const card = choiceCards()[0];
    G.input.mouse.x = card.x + card.w / 2;
    G.input.mouse.y = card.y + card.h / 2;
    burst(G, 330, 240, COLORS.wisp, 16, 200, 1.1, 2.6);
    burst(G, 950, 560, COLORS.mite, 16, 200, 1.1, 2.6);
    return { frames: 30 };
  }
  if (name === 'codex') {
    // THE CONTENT — the bestiary over a dimmed arena, the cast drifting
    // behind it exactly as they do behind the title.
    G.state = 'codex';
    G.codexFrom = 'title';
    G.high = 184520;
    place(G, 'wisp', 210, 180);
    place(G, 'mite', 1080, 160);
    place(G, 'bloom', 1120, 620);
    place(G, 'sickle', 170, 630);
    place(G, 'dart', 640, 120);
    G.player.x = 168;
    G.player.y = 688;
    G.player.angle = -0.5;
    return { frames: 2 };
  }
  if (name === 'over') {
    G.state = 'over';
    G.wave = 11;
    G.score = 246810;
    G.high = 246810;
    G.lives = 0;
    G.multiplier = 1;
    G.stats.kills = 312;
    G.stats.grazes = 48;
    G.stats.cores = 17;
    G.stats.deaths = 3;
    G.stats.bestMultiplier = 9;
    G.upgradesTaken = ['OVERDRIVE', 'COMBO SURGE', 'AEGIS PROTOCOL'];
    G.stats.upgrades = 3;
    G.player.alive = false;
    place(G, 'mite', 300, 260);
    place(G, 'wisp', 980, 240);
    place(G, 'bloom', 1020, 580);
    place(G, 'sickle', 250, 590);
    place(G, 'dread', 640, 150);
    burst(G, VIEW.width / 2, VIEW.height / 2, COLORS.player, 30, 300, 1.4, 3);
    burst(G, VIEW.width / 2, VIEW.height / 2, COLORS.danger, 18, 220, 1.2, 3);
    return { frames: 26 };
  }
  return null;
}

// One last beat of action applied after the posed simulation, simulated for a
// few more frames by main.js before the still is taken. Returns how many
// extra frames to run, or 0 when the scene needs none.
export function flourishShot(G, name) {
  if (name === 'action') {
    const victims = G.enemies.filter((e) => e.kind === 'mite').slice(0, 2);
    for (const e of victims) {
      burst(G, e.x, e.y, e.color, 22, 280, 0.6, 3);
      ringPulse(G, e.x, e.y, e.color, 70);
    }
    // Computed, not claimed: a Mite kill pays its base 50 through the LIVE
    // combo multiplier, and the floater prints exactly that arithmetic.
    if (victims[0]) floater(G, victims[0].x - 10, victims[0].y + 44, `×${G.multiplier} KILL +${50 * G.multiplier}`, COLORS.mite, 17);
    if (victims[1]) floater(G, victims[1].x, victims[1].y - 20, '+350', COLORS.text, 15);
    const dread = G.enemies.find((e) => e.kind === 'dread');
    if (dread) {
      const n = 14;
      const off = 0.4;
      for (let i = 0; i < n; i++) {
        G.ebullets.push(makeEnemyBolt(dread.x, dread.y, off + (i / n) * Math.PI * 2, 168));
      }
      burst(G, dread.x, dread.y, COLORS.enemyBullet, 12, 150, 0.3, 2.2);
    }
    // Graze is something that happens at the SHIP, so its floater rides the
    // ship too — clear of every enemy label wherever the cast has drifted.
    floater(G, G.player.x + 36, G.player.y + 42, 'GRAZE +175', COLORS.comboHot, 15);
    // The ship caught mid-dash, afterimage and all.
    const p = G.player;
    p.dashT = 0.16;
    p.dashDir = { x: 0.83, y: -0.55 };
    // Two-way fight: the cover also shows OUR hull taking a hit — a bolt has
    // just landed, the screen carries the damage flash and the loss is
    // floated as a headline number, not hidden in the lives icons.
    G.flashRed = 0.3;
    burst(G, p.x - 14, p.y + 10, COLORS.danger, 14, 200, 0.5, 2.4);
    floater(G, p.x - 64, p.y - 34, '−1 HULL', COLORS.danger, 18);
    return 6;
  }
  if (name === 'boss') {
    const dread = G.enemies.find((e) => e.kind === 'dread');
    if (dread) {
      const n = 14;
      const off = 0.9;
      for (let i = 0; i < n; i++) {
        G.ebullets.push(makeEnemyBolt(dread.x, dread.y, off + (i / n) * Math.PI * 2, 168));
      }
      burst(G, dread.x, dread.y, COLORS.enemyBullet, 12, 150, 0.3, 2.2);
    }
    const victim = G.enemies.find((e) => e.kind === 'mite');
    if (victim) {
      burst(G, victim.x, victim.y, victim.color, 22, 280, 0.6, 3);
      ringPulse(G, victim.x, victim.y, victim.color, 80);
      floater(G, victim.x, victim.y - 20, '+1080', victim.color, 19);
    }
    return 16;
  }
  return 0;
}
