// audio.js — every sound in VOIDSTORM is synthesised with WebAudio: no audio
// files, nothing to load. Short oscillator/noise voices make the effects, and a
// lookahead scheduler loops a dark synthwave bass-and-arpeggio pattern under
// the action. The context is created lazily on the first user gesture, as
// browsers require; until then every call is a silent no-op.

const MUSIC = {
  bpm: 112,
  // A minor drive: root notes of the bass line, one per bar (Hz).
  bassRoots: [55.0, 55.0, 43.65, 49.0], // A1 A1 F1 G1
  // Arpeggio notes per bar, semitone offsets from the bar's chord root (A3 base).
  arpBase: 220.0,
  arpSteps: [0, 3, 7, 12, 7, 3, 12, 15],
  arpChords: [0, 0, -4, -2], // semitone shift of the arp per bar
};

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicBus = null;
    this.muted = false;
    this._musicTimer = null;
    this._nextNoteTime = 0;
    this._step = 0;
  }

  // Create (or resume) the context. Call from any click / key handler.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = 0.34;
    this.musicBus.connect(this.master);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.02);
    }
  }

  _tone({ type = 'square', from = 440, to = null, dur = 0.1, vol = 0.2, bus = null, delay = 0 }) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(bus ?? this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise({ dur = 0.2, vol = 0.25, from = 3000, to = 300, delay = 0 }) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const frames = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, frames, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(from, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  shoot() {
    this._tone({ type: 'square', from: 880 + Math.random() * 120, to: 240, dur: 0.07, vol: 0.055 });
  }

  enemyHit() {
    this._tone({ type: 'triangle', from: 300, to: 160, dur: 0.05, vol: 0.07 });
  }

  enemyDie(big = false) {
    this._noise({ dur: big ? 0.4 : 0.18, vol: big ? 0.4 : 0.2, from: 2600, to: 160 });
    this._tone({ type: 'sine', from: big ? 220 : 340, to: 40, dur: big ? 0.38 : 0.18, vol: big ? 0.35 : 0.18 });
  }

  playerDown() {
    this._noise({ dur: 0.55, vol: 0.5, from: 3400, to: 90 });
    this._tone({ type: 'sawtooth', from: 420, to: 30, dur: 0.55, vol: 0.4 });
  }

  dash() {
    this._noise({ dur: 0.16, vol: 0.16, from: 500, to: 3800 });
  }

  pickup() {
    this._tone({ type: 'sine', from: 660, dur: 0.08, vol: 0.16 });
    this._tone({ type: 'sine', from: 990, dur: 0.12, vol: 0.16, delay: 0.06 });
  }

  shieldUp() {
    this._tone({ type: 'triangle', from: 520, to: 780, dur: 0.14, vol: 0.18 });
  }

  graze() {
    this._tone({ type: 'sine', from: 1500, to: 1900, dur: 0.05, vol: 0.05 });
  }

  waveHorn() {
    this._tone({ type: 'sawtooth', from: 110, to: 220, dur: 0.28, vol: 0.16 });
    this._tone({ type: 'sawtooth', from: 165, to: 330, dur: 0.28, vol: 0.1, delay: 0.02 });
  }

  gameOver() {
    const notes = [392, 311, 233, 155];
    notes.forEach((f, i) => this._tone({ type: 'triangle', from: f, dur: 0.3, vol: 0.22, delay: i * 0.17 }));
  }

  uiClick() {
    this._tone({ type: 'sine', from: 740, to: 990, dur: 0.06, vol: 0.12 });
  }

  startMusic() {
    if (!this.ctx || this._musicTimer !== null) return;
    this._step = 0;
    this._nextNoteTime = this.ctx.currentTime + 0.06;
    this._musicTimer = window.setInterval(() => this._scheduleMusic(), 40);
  }

  stopMusic() {
    if (this._musicTimer !== null) {
      window.clearInterval(this._musicTimer);
      this._musicTimer = null;
    }
  }

  _scheduleMusic() {
    if (!this.ctx) return;
    const stepDur = 60 / MUSIC.bpm / 2; // eighth notes
    while (this._nextNoteTime < this.ctx.currentTime + 0.14) {
      this._playStep(this._step, this._nextNoteTime);
      this._nextNoteTime += stepDur;
      this._step++;
    }
  }

  _playStep(step, t0) {
    const stepsPerBar = 8;
    const bar = Math.floor(step / stepsPerBar) % MUSIC.bassRoots.length;
    const inBar = step % stepsPerBar;
    const delay = Math.max(0, t0 - this.ctx.currentTime);
    // Bass pulse on every eighth, accenting the bar's first step.
    this._tone({
      type: 'sawtooth',
      from: MUSIC.bassRoots[bar] * (inBar % 2 === 0 ? 1 : 2),
      dur: 0.16,
      vol: inBar === 0 ? 0.30 : 0.17,
      bus: this.musicBus,
      delay,
    });
    // Sparkle arpeggio an octave-plus up, quieter, off the beat's back half.
    const semi = MUSIC.arpSteps[inBar] + MUSIC.arpChords[bar];
    const freq = MUSIC.arpBase * Math.pow(2, semi / 12);
    this._tone({ type: 'triangle', from: freq, dur: 0.11, vol: 0.075, bus: this.musicBus, delay });
  }
}
