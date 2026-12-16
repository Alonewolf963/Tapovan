import { LANDMARKS } from '../config/constants.js';
import { clamp } from '../math/noise.js';

/**
 * Procedural Web Audio forest & temple ambient soundscape:
 * - Tanpura Sa-Pa-Sa' drone with subtle Jivari harmonic shimmer
 * - Forest wind gusts through canopy
 * - Spatial sacred Kund brook / waterfall roar
 * - Time-of-day aware forest birds (day) and evening crickets (night)
 */
export class AmbientSynth {
  constructor(engine) {
    this.engine = engine;
    this.started = false;
    this.tanpuraGain = null;
    this.windGain = null;
    this.waterGain = null;
    this._birdTimer = 1.5;
    this._lastSunElev = 0.2;
  }

  start() {
    if (this.started || !this.engine.initialized) return;
    const ctx = this.engine.ctx;

    this._initTanpura(ctx);
    this._initWind(ctx);
    this._initWater(ctx);
    this.started = true;
  }

  _initTanpura(ctx) {
    this.tanpuraGain = ctx.createGain();
    this.tanpuraGain.gain.value = 0.09;
    this.tanpuraGain.connect(this.engine.dryBus);
    this.tanpuraGain.connect(this.engine.reverbNode);

    const rootSa = 130.81; // C3
    const freqs = [rootSa, rootSa * 1.5, rootSa * 2.0, rootSa * 1.003];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = f;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 390 + idx * 75;
      lp.Q.value = 1.6;

      // Subtle breathing LFO per string
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.14 + idx * 0.03;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 65;
      lfo.connect(lfoGain);
      lfoGain.connect(lp.frequency);
      lfo.start();

      const stringGain = ctx.createGain();
      stringGain.gain.value = idx === 3 ? 0.18 : 0.28;

      osc.connect(lp);
      lp.connect(stringGain);
      stringGain.connect(this.tanpuraGain);
      osc.start();
    });
  }

  _initWind(ctx) {
    const src = ctx.createBufferSource();
    src.buffer = this.engine.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 1.8;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.14;

    src.connect(filter);
    filter.connect(this.windGain);
    this.windGain.connect(this.engine.dryBus);
    src.start();
  }

  _initWater(ctx) {
    const src = ctx.createBufferSource();
    src.buffer = this.engine.noiseBuffer;
    src.loop = true;

    const bp1 = ctx.createBiquadFilter();
    bp1.type = 'bandpass';
    bp1.frequency.value = 720;
    bp1.Q.value = 0.9;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.35;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(bp1.frequency);
    lfo.start();

    this.waterGain = ctx.createGain();
    this.waterGain.gain.value = 0.03;

    src.connect(bp1);
    bp1.connect(this.waterGain);
    this.waterGain.connect(this.engine.dryBus);
    src.start();
  }

  _triggerBirdChirp() {
    const ctx = this.engine.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    const base = 1900 + Math.random() * 1400;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.25), now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(base * 0.85, now + 0.16);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.035, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

    osc.connect(g);
    g.connect(this.engine.reverbNode);
    g.connect(this.engine.dryBus);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  _triggerCricketPulse() {
    const ctx = this.engine.ctx;
    const now = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(4200 + Math.random() * 220, t);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.015, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.042);

      osc.connect(g);
      g.connect(this.engine.dryBus);
      osc.start(t);
      osc.stop(t + 0.045);
    }
  }

  update(delta, playerPos, state, sunElev) {
    if (!this.started || !this.engine.initialized) return;
    const ctx = this.engine.ctx;
    const now = ctx.currentTime;
    this._lastSunElev = sunElev;

    // Spatial distance to Temple & Kund
    const dTemple = Math.hypot(playerPos.x, playerPos.z);
    const dWater = Math.hypot(
      playerPos.x - LANDMARKS.kundCenter.x,
      playerPos.z - LANDMARKS.kundCenter.z
    );

    const isMeditative = state.mode === 'JAPA' || state.mode === 'DHYANA' || state.mode === 'AARTI';
    const templeFactor = clamp(1 - dTemple / 34, 0, 1);
    const targetTanpura = isMeditative ? 0.22 : 0.05 + templeFactor * 0.12;
    this.tanpuraGain.gain.setTargetAtTime(targetTanpura, now, 0.4);

    const targetWater = clamp(1 - (dWater - 8) / 38, 0.02, 0.36);
    this.waterGain.gain.setTargetAtTime(targetWater, now, 0.25);

    const targetWind = isMeditative ? 0.06 : 0.15;
    this.windGain.gain.setTargetAtTime(targetWind, now, 0.35);

    // Random forest wildlife
    this._birdTimer -= delta;
    if (this._birdTimer <= 0) {
      if (!this.engine.muted && state.mode !== 'TITLE') {
        if (this._lastSunElev > -0.05) {
          this._triggerBirdChirp();
          this._birdTimer = 1.6 + Math.random() * 3.8;
        } else {
          this._triggerCricketPulse();
          this._birdTimer = 0.8 + Math.random() * 2.2;
        }
      } else {
        this._birdTimer = 2.0;
      }
    }
  }
}

