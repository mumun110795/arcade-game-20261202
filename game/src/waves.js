// waves.js — the wave director. It builds each wave's spawn queue from the
// wave number (new enemy kinds arrive on a schedule, mixes get denser and
// faster), trickles enemies in from the arena walls, and declares the wave
// clear when the queue and the arena are both empty.

import { WAVES } from './config.js';
import { edgeSpawnPoint, makeEnemy } from './entities.js';

// Which kinds may appear from which wave on, and their draw weights.
const ROSTER = [
  { kind: 'mite', from: 1, weight: 10 },
  { kind: 'dart', from: 2, weight: 5 },
  { kind: 'wisp', from: 3, weight: 5 },
  { kind: 'bloom', from: 4, weight: 3 },
  { kind: 'sickle', from: 6, weight: 5 },
];

export class WaveDirector {
  constructor() {
    this.phase = 'idle'; // idle -> banner -> spawning -> active -> (next banner)
    this.timer = 0;
    this.queue = [];
    this.spawnT = 0;
  }

  begin(G) {
    this.phase = 'banner';
    this.timer = WAVES.firstDelay;
  }

  buildQueue(G) {
    const n = G.wave;
    const count = Math.min(10 + n * 3, 46);
    const kinds = ROSTER.filter((r) => n >= r.from);
    const bag = [];
    for (const r of kinds) for (let i = 0; i < r.weight; i++) bag.push(r.kind);
    this.queue = [];
    if (n % WAVES.eliteEvery === 0) this.queue.push('dread');
    for (let i = 0; i < count; i++) this.queue.push(G.rng.pick(bag));
    // Shuffle so kinds interleave instead of arriving in blocks.
    for (let i = this.queue.length - 1; i > 0; i--) {
      const j = G.rng.int(0, i);
      [this.queue[i], this.queue[j]] = [this.queue[j], this.queue[i]];
    }
    // ...but the Dreadnought leads its wave.
    const di = this.queue.indexOf('dread');
    if (di > 0) {
      this.queue.splice(di, 1);
      this.queue.unshift('dread');
    }
  }

  update(G, dt) {
    if (this.phase === 'banner') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.buildQueue(G);
        this.phase = 'spawning';
        this.spawnT = 0;
        // AEGIS PROTOCOL: the wave opens with a shield already up.
        if (G.mods && G.mods.aegis && G.player.alive) G.player.hasShield = true;
      }
      return;
    }
    if (this.phase === 'spawning' || this.phase === 'active') {
      if (this.queue.length > 0) {
        this.phase = 'spawning';
        this.spawnT -= dt;
        if (this.spawnT <= 0) {
          this.spawnT = G.rng.range(WAVES.spawnGapMin, WAVES.spawnGapMax) * Math.max(0.45, 1 - G.wave * 0.03);
          const kind = this.queue.shift();
          const at = edgeSpawnPoint(G);
          G.enemies.push(makeEnemy(G, kind, at.x, at.y));
        }
      } else {
        this.phase = 'active';
        if (G.enemies.length === 0 && G.state === 'playing') {
          G.events.push({ type: 'waveClear' });
          this.phase = 'banner';
          this.timer = WAVES.betweenTime;
        }
      }
    }
  }
}
