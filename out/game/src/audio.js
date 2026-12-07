// Sound for The Clockmaker's Last Letter.
// Everything is synthesised with WebAudio: no audio files, no network.
// A soft tick-tock underlies the game; bells, clicks and chimes are built
// from detuned sine partials so they ring like small brass.

export const SOUND = {
  CLICK: 'click',
  PICKUP: 'pickup',
  USE: 'use',
  ERROR: 'error',
  SUCCESS: 'success',
  STEP: 'step',
  MEOW: 'meow',
  BELL: 'bell',
  CHIME: 'chime',
};

const NOTE = {
  c4: 261.63, d4: 293.66, e4: 329.63, g4: 392.0,
  a4: 440.0, c5: 523.25, e5: 659.25, g5: 783.99, b5: 987.77,
};

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.tickTimer = null;
    this.tickOn = false;
    this.chimeCount = 0;
  }

  /** Create the context on the first user gesture; safe to call any time. */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.02);
    }
  }

  /** A single tone with a natural decay; partials make it ring. */
  tone(freq, when, dur, vol, type = 'sine', partials = null) {
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
    if (partials) {
      for (const [ratio, pvol] of partials) {
        const o2 = this.ctx.createOscillator();
        const g2 = this.ctx.createGain();
        o2.type = 'sine';
        o2.frequency.setValueAtTime(freq * ratio, t0);
        g2.gain.setValueAtTime(0, t0);
        g2.gain.linearRampToValueAtTime(vol * pvol, t0 + 0.01);
        g2.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.7);
        o2.connect(g2);
        g2.connect(this.master);
        o2.start(t0);
        o2.stop(t0 + dur + 0.05);
      }
    }
  }

  /** A brass bell: a low fundamental with bright inharmonic partials. */
  bell(freq, vol = 0.5, dur = 3.2) {
    this.tone(freq, 0, dur, vol, 'sine', [[2.02, 0.55], [2.94, 0.28], [4.4, 0.12]]);
  }

  play(name, arg) {
    if (!this.ensure()) return;
    switch (name) {
      case SOUND.CLICK:
        this.tone(660, 0, 0.07, 0.16, 'triangle');
        break;
      case SOUND.STEP:
        this.tone(190, 0, 0.05, 0.07, 'triangle');
        break;
      case SOUND.PICKUP:
        this.tone(NOTE.e5, 0, 0.16, 0.22, 'triangle');
        this.tone(NOTE.g5, 0.09, 0.22, 0.2, 'triangle');
        break;
      case SOUND.USE:
        this.tone(NOTE.c5, 0, 0.14, 0.2, 'triangle');
        this.tone(NOTE.e5, 0.08, 0.14, 0.18, 'triangle');
        this.tone(NOTE.g5, 0.16, 0.24, 0.2, 'triangle');
        break;
      case SOUND.ERROR:
        this.tone(140, 0, 0.18, 0.16, 'sawtooth');
        this.tone(110, 0.1, 0.2, 0.14, 'sawtooth');
        break;
      case SOUND.SUCCESS:
        this.tone(NOTE.c5, 0, 0.3, 0.22, 'sine', [[2, 0.3]]);
        this.tone(NOTE.e5, 0.1, 0.3, 0.22, 'sine', [[2, 0.3]]);
        this.tone(NOTE.g5, 0.2, 0.5, 0.24, 'sine', [[2, 0.3]]);
        break;
      case SOUND.MEOW:
        if (!this.ctx) break;
        {
          const t0 = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(620, t0);
          osc.frequency.linearRampToValueAtTime(880, t0 + 0.16);
          osc.frequency.linearRampToValueAtTime(540, t0 + 0.42);
          gain.gain.setValueAtTime(0, t0);
          gain.gain.linearRampToValueAtTime(0.1, t0 + 0.05);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.45);
          osc.connect(gain);
          gain.connect(this.master);
          osc.start(t0);
          osc.stop(t0 + 0.5);
        }
        break;
      case SOUND.BELL:
        this.bell(arg ?? 392, 0.5, 3.0);
        break;
      case SOUND.CHIME:
        this.bell(523.25, 0.4, 2.4);
        this.bell(659.25, 0.3, 2.0);
        break;
      default:
        break;
    }
  }

  /** Strike the midnight bell `count` times, then one low closing bell. */
  midnightBells(count = 12) {
    if (!this.ensure()) return;
    for (let i = 0; i < count; i += 1) {
      const when = i * 1.02;
      setTimeout(() => this.bell(392, 0.55, 3.4), when * 1000);
      setTimeout(() => this.bell(261.63, 0.35, 3.0), when * 1000 + 120);
    }
    setTimeout(() => this.bell(196, 0.5, 5.0), count * 1.02 * 1000 + 400);
    this.chimeCount = count;
  }

  /** The workshop tick-tock: a soft alternating tick every half second. */
  startTickTock() {
    if (this.tickOn || !this.ensure()) return;
    this.tickOn = true;
    let high = false;
    this.tickTimer = setInterval(() => {
      if (this.muted || !this.ctx) return;
      high = !high;
      this.tone(high ? 1180 : 920, 0, 0.045, 0.045, 'square');
    }, 500);
  }

  stopTickTock() {
    this.tickOn = false;
    if (this.tickTimer) clearInterval(this.tickTimer);
    this.tickTimer = null;
  }
}
