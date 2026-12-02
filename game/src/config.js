// config.js — every tuning number and the neon palette for VOIDSTORM live here,
// so the feel of the game can be balanced from one place.

export const VIEW = {
  width: 1280,
  height: 800,
  wall: 26, // thickness of the arena frame the action stays inside
};

export const PLAYER = {
  radius: 13,
  speed: 335,
  fireInterval: 0.115, // seconds between shots while the mouse is held
  bulletSpeed: 800,
  bulletRadius: 4,
  bulletLife: 0.9,
  dashTime: 0.16,
  dashSpeed: 1180,
  dashCooldown: 1.5,
  respawnShield: 2.2, // seconds of blinking invulnerability after a death
  startLives: 3,
};

export const COMBO = {
  window: 4.0, // seconds to land the next kill before the multiplier cools
  killsPerStep: 5, // kills that raise the multiplier by one
  maxMultiplier: 9,
  grazeRadius: 30, // an enemy this close but not touching pays a graze bonus
  grazeScore: 25,
};

export const SCORE = {
  mite: 50,
  dart: 80,
  wisp: 90,
  bloom: 120,
  sickle: 110,
  dread: 1500,
  core: 250, // a picked-up energy core, before the multiplier
  waveClear: 200, // per wave number, paid when a wave is cleared
};

export const WAVES = {
  firstDelay: 0.7, // pause before wave 1 spawns
  betweenTime: 2.0, // banner time between waves
  spawnGapMin: 0.45,
  spawnGapMax: 1.05,
  eliteEvery: 5, // every Nth wave is led by a Dreadnought
};

// One type family for the whole game — world, HUD, labels, dilemma and codex
// all speak in it, with tracked capitals for headings so every screen reads
// as one composed piece rather than stacked widgets.
export const FONT = '"Segoe UI", system-ui, sans-serif';

// Enemy intent labels: small tracked name + state lines floated over the
// threats that matter, so danger is readable before it lands.
export const LABELS = {
  maxShown: 6, // more than this turns information into noise
  wispRange: 380, // orbiters/weavers label when this close to the ship
  sickleRange: 380,
  miteRange: 210, // mites label only when nearly on top of the ship
};

// High-contrast neon on deep space: the eye should land on the nearest threat.
export const COLORS = {
  panel: 'rgba(7, 3, 20, 0.78)', // dilemma / codex / label backing
  hairline: 'rgba(157, 143, 208, 0.4)', // one-rule dividers in the UI screens
  nebulaViolet: '#3b1166',
  nebulaBlue: '#0d2b52',
  nebulaMagenta: '#420f38',
  spaceTop: '#070312',
  spaceBottom: '#1a0740',
  gridLine: 'rgba(96, 64, 190, 0.21)',
  gridGlow: 'rgba(140, 90, 255, 0.05)',
  wall: '#3b2a72',
  wallGlow: '#8a5cff',
  player: '#54f7ff',
  playerCore: '#eaffff',
  bullet: '#aefcff',
  enemyBullet: '#ff5d8f',
  mite: '#ff4fd8',
  dart: '#ff9f2e',
  wisp: '#37e0ff',
  bloom: '#5dff7a',
  sickle: '#ffe93d',
  dread: '#b26bff',
  core: '#ffd75e',
  shield: '#7dffce',
  text: '#f2ecff',
  textDim: '#9d8fd0',
  danger: '#ff3b5c',
  comboHot: '#ffb02e',
};
