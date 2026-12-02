// main.js — VOIDSTORM's entry point: builds the game state, runs the frame
// loop, and owns the state machine (title -> playing <-> paused -> game over)
// plus the glue the other modules deliberately leave here: combo timing, wave
// flow, respawns, banners and the high score.

import { COMBO, PLAYER, SCORE, VIEW, WAVES } from './config.js';
import { Rng, seedFromClock } from './random.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import {
  burst,
  floater,
  makePlayer,
  updateBullets,
  updateCores,
  updateEnemies,
  updateParticles,
  updatePlayer,
} from './entities.js';
import { WaveDirector } from './waves.js';
import { resolveCollisions } from './collisions.js';
import { drawScene } from './render.js';
import { botPilot, flourishShot, poseShot } from './shots.js';
import { applyUpgrade, choiceCards, freshMods, rollOffer } from './upgrades.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const HIGH_KEY = 'voidstorm-high-score';

function loadHigh() {
  try {
    return Number(localStorage.getItem(HIGH_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveHigh(value) {
  try {
    localStorage.setItem(HIGH_KEY, String(value));
  } catch {
    // Private modes and locked-down hosts: the run simply is not remembered.
  }
}

function makeStars(rng) {
  const stars = [];
  for (let i = 0; i < 235; i++) {
    stars.push({
      x: rng.range(0, VIEW.width),
      y: rng.range(0, VIEW.height),
      depth: rng.range(0.25, 1),
      tw: rng.range(0.6, 2.4),
      phase: rng.range(0, Math.PI * 2),
    });
  }
  return stars;
}

function freshState(seed, shared = null) {
  const rng = new Rng(seed);
  return {
    rng,
    input: shared?.input ?? new Input(canvas, VIEW),
    sound: shared?.sound ?? new SoundBank(),
    state: 'title',
    time: 0,
    score: 0,
    high: loadHigh(),
    lives: PLAYER.startLives,
    maxLives: PLAYER.startLives,
    mods: freshMods(), // the dilemma's priced upgrades live here
    upgradesTaken: [],
    choice: null, // the open between-wave offer, while state === 'choice'
    codexFrom: null, // where to return when the codex closes
    wave: 1,
    multiplier: 1,
    comboKills: 0,
    comboTimer: 0,
    player: makePlayer(),
    bullets: [],
    ebullets: [],
    enemies: [],
    particles: [],
    floaters: [],
    cores: [],
    stars: makeStars(rng),
    director: new WaveDirector(),
    banner: { text: '', sub: '', subColor: null, t: 0, total: 0 },
    events: [],
    shake: 0,
    flashRed: 0,
    slowmo: 0,
    respawnT: 0,
    overT: 0, // time since game over, gates the retry click
    botMove: null,
    stats: { kills: 0, grazes: 0, cores: 0, deaths: 0, shotsFired: 0, bestMultiplier: 1, upgrades: 0 },
  };
}

let G = freshState(seedFromClock());

function showBanner(text, sub = '', subColor = null, seconds = 2.0) {
  G.banner = { text, sub, subColor, t: seconds, total: seconds };
}

function startRun() {
  const high = Math.max(G.high, G.score);
  G = freshState(seedFromClock(), { input: G.input, sound: G.sound });
  G.high = high;
  G.state = 'playing';
  G.director.begin(G);
  showBanner('WAVE 1', 'SURVIVE THE STORM', null, WAVES.firstDelay + 1.3);
  G.sound.ensure();
  G.sound.startMusic();
  G.sound.waveHorn();
}

function gameOver() {
  G.state = 'over';
  G.overT = 0;
  if (G.score > G.high) {
    G.high = G.score;
    saveHigh(G.high);
  }
  G.sound.gameOver();
  G.sound.stopMusic();
}

function processEvents() {
  for (const ev of G.events) {
    if (ev.type === 'playerDown') {
      if (G.lives <= 0) {
        gameOver();
      } else {
        G.respawnT = 1.15;
      }
    } else if (ev.type === 'waveClear') {
      const bonus = SCORE.waveClear * G.wave;
      G.score += bonus;
      // The storm pauses and names its price: two upgrades, pick one. The
      // next wave's banner is shown when the choice is made (pickChoice).
      G.choice = rollOffer(G, G.wave, bonus);
      G.wave++;
      G.state = 'choice';
      G.sound.waveHorn();
    } else if (ev.type === 'dreadDown') {
      floater(G, G.player.x, G.player.y - 44, 'DREADNOUGHT DOWN', '#b26bff', 24);
      G.slowmo = Math.max(G.slowmo, 0.35);
    }
  }
  G.events.length = 0;
}

// A dilemma answered: apply the priced upgrade, then open the next wave.
function pickChoice(index) {
  if (!G.choice || !G.choice.options[index]) return;
  applyUpgrade(G, G.choice.options[index]);
  G.choice = null;
  G.state = 'playing';
  const elite = G.wave % WAVES.eliteEvery === 0;
  showBanner(
    `WAVE ${G.wave}`,
    elite ? '⚠ DREADNOUGHT INBOUND ⚠' : 'THE PRICE IS PAID — FLY',
    elite ? '#ff5d8f' : null,
    WAVES.betweenTime + 0.6,
  );
  G.sound.uiClick();
}

function updateCombo(dt) {
  if (G.comboTimer > 0) {
    G.comboTimer -= dt;
    if (G.comboTimer <= 0) {
      G.comboTimer = 0;
      G.comboKills = 0;
    }
  }
  G.multiplier = Math.min(COMBO.maxMultiplier, 1 + Math.floor(G.comboKills / COMBO.killsPerStep));
  G.stats.bestMultiplier = Math.max(G.stats.bestMultiplier, G.multiplier);
}

function updatePlaying(dt) {
  G.director.update(G, dt);
  updatePlayer(G, dt);
  updateBullets(G, dt);
  updateEnemies(G, dt);
  updateCores(G, dt);
  resolveCollisions(G);
  updateCombo(dt);
  if (G.banner.t > 0) G.banner.t -= dt;

  // Respawn: a short beat of wreckage, then the next ship drops in shielded.
  if (!G.player.alive && G.state === 'playing' && G.lives > 0) {
    G.respawnT -= dt;
    if (G.respawnT <= 0) {
      const p = G.player;
      p.x = VIEW.width / 2;
      p.y = VIEW.height / 2;
      p.vx = 0;
      p.vy = 0;
      p.alive = true;
      p.shieldT = PLAYER.respawnShield;
      // Clear a fair pocket around the drop point.
      G.enemies = G.enemies.filter((e) => {
        const d2 = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
        if (d2 < 170 * 170) {
          burst(G, e.x, e.y, e.color, 8, 200, 0.4, 2.4);
          return false;
        }
        return true;
      });
    }
  }
}

function update(dt) {
  G.time += dt;
  G.shake = Math.max(0, G.shake - dt * 26);
  G.flashRed = Math.max(0, G.flashRed - dt * 1.4);
  const input = G.input;

  if (input.wasPressed('KeyM')) {
    G.sound.ensure();
    G.sound.setMuted(!G.sound.muted);
  }

  if (G.state === 'title') {
    updateParticles(G, dt);
    if (input.wasPressed('KeyC')) {
      G.state = 'codex';
      G.codexFrom = 'title';
      G.sound.ensure();
      G.sound.uiClick();
    } else if (input.clicked || input.wasPressed('Enter') || input.wasPressed('Space')) startRun();
  } else if (G.state === 'choice') {
    updateParticles(G, dt);
    if (input.wasPressed('KeyR')) {
      startRun();
    } else {
      let pick = -1;
      if (input.wasPressed('Digit1') || input.wasPressed('Numpad1')) pick = 0;
      if (input.wasPressed('Digit2') || input.wasPressed('Numpad2')) pick = 1;
      if (pick < 0 && input.clicked) {
        const { x: mx, y: my } = input.mouse;
        choiceCards().forEach((card, i) => {
          if (mx >= card.x && mx <= card.x + card.w && my >= card.y && my <= card.y + card.h) pick = i;
        });
      }
      if (pick >= 0) pickChoice(pick);
    }
  } else if (G.state === 'codex') {
    updateParticles(G, dt);
    if (input.wasPressed('KeyC') || input.wasPressed('Escape') || input.clicked) {
      G.state = G.codexFrom ?? 'title';
      G.codexFrom = null;
      G.sound.uiClick();
    }
  } else if (G.state === 'playing') {
    if (input.wasPressed('KeyP') || input.wasPressed('Escape')) {
      G.state = 'paused';
      G.sound.stopMusic();
    } else if (input.wasPressed('KeyR')) {
      startRun();
    } else {
      updatePlaying(dt);
    }
    updateParticles(G, dt);
  } else if (G.state === 'paused') {
    if (input.wasPressed('KeyP') || input.wasPressed('Escape')) {
      G.state = 'playing';
      G.sound.ensure();
      G.sound.startMusic();
    } else if (input.wasPressed('KeyR')) {
      startRun();
    }
  } else if (G.state === 'over') {
    G.overT += dt;
    updateParticles(G, dt);
    if (input.wasPressed('KeyC')) {
      G.state = 'codex';
      G.codexFrom = 'over';
      G.sound.uiClick();
    } else if (G.overT > 0.6 && (input.wasPressed('KeyR') || input.clicked)) startRun();
  }

  processEvents();
  input.endFrame();
}

// --- Boot: a ?shot= URL poses a deterministic scene for the maker's
// screenshots instead of starting the interactive loop.
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
if (shotName) {
  const seed = Number(params.get('seed')) || 7;
  G = freshState(seed);
  const pose = poseShot(G, shotName);
  if (pose) {
    const step = 1 / 60;
    const runFrames = (count) => {
      for (let i = 0; i < count; i++) {
        G.time += step;
        if (pose.pilot) botPilot(G, step);
        if (G.state === 'playing') {
          updatePlayer(G, step);
          updateBullets(G, step);
          updateEnemies(G, step);
          updateCores(G, step);
          resolveCollisions(G);
          updateCombo(step);
        }
        updateParticles(G, step);
        processEvents();
        G.input.endFrame();
      }
    };
    runFrames(pose.frames);
    const extra = flourishShot(G, shotName);
    if (extra > 0) runFrames(extra);
    drawScene(ctx, G);
    window.__shotReady = true;
  }
} else {
  window.addEventListener('pointerdown', () => G.sound.ensure(), { passive: true });
  window.addEventListener('keydown', () => G.sound.ensure());
  let last = performance.now();
  function frame(now) {
    let dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (G.slowmo > 0) {
      G.slowmo -= dt;
      dt *= 0.35;
    }
    update(dt);
    drawScene(ctx, G);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
