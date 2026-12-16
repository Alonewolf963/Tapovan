/**
 * Procedural Web Audio ritual & instrument synthesizers:
 * - Bronze temple Ghanta bell (inharmonic partials)
 * - Shankha conch shell drone
 * - Damaru double drum tap
 * - Manjira brass hand cymbals
 * - Jalabhishekam water pour stream
 * - Formant-swept "Om" vocal chanting
 */
export class RitualSynth {
  constructor(engine) {
    this.engine = engine;
    this._pourNodes = null;
  }

  _ready() {
    return this.engine.initialized && this.engine.ctx;
  }

  /**
   * Additive synthesis for bronze temple Ghanta bell using inharmonic partials.
   */
  playGhantaBell() {
    if (!this._ready()) return;
    const ctx = this.engine.ctx;
    const now = ctx.currentTime;
    const baseFreq = 620;
    const partials = [1.0, 2.0, 2.76, 4.07, 5.4, 8.92];
    const decays = [4.4, 3.3, 2.6, 1.9, 1.3, 0.75];

    const out = ctx.createGain();
    out.gain.value = 0.55;
    out.connect(this.engine.dryBus);
    out.connect(this.engine.reverbNode);

    partials.forEach((ratio, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * ratio, now);

      const amp = 0.28 / (idx + 1);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(amp, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, now + decays[idx]);

      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + decays[idx] + 0.05);
    });
  }

  /**
   * Resonant Shankha (conch shell) blow using narrow formant bandpass filtering.
   */
  playShankha(duration = 2.1) {
    if (!this._ready()) return;
    const ctx = this.engine.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(148, now);
    osc.frequency.linearRampToValueAtTime(162, now + 0.35);
    osc.frequency.setValueAtTime(160, now + duration - 0.3);
    osc.frequency.linearRampToValueAtTime(146, now + duration);

    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(325, now);
    formant.Q.value = 14.0;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.45, now + 0.22);
    g.gain.setValueAtTime(0.4, now + duration - 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(formant);
    formant.connect(g);
    g.connect(this.engine.dryBus);
    g.connect(this.engine.reverbNode);

    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  /**
   * Classic double-pulse Damaru hourglass drum tap.
   */
  playDamaru() {
    if (!this._ready()) return;
    const ctx = this.engine.ctx;
    const now = ctx.currentTime;

    [0, 0.14].forEach((offset, i) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(i === 0 ? 310 : 285, t);
      osc.frequency.exponentialRampToValueAtTime(105, t + 0.11);

      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);

      osc.connect(g);
      g.connect(this.engine.dryBus);
      g.connect(this.engine.reverbNode);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  /**
   * Crisp bronze Manjira hand-cymbal shimmer used during Aarti & Darshan.
   */
  playManjira() {
    if (!this._ready()) return;
    const ctx = this.engine.ctx;
    const now = ctx.currentTime;
    const partials = [2380, 3620, 5190];
    partials.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.09 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.55 - idx * 0.1);
      osc.connect(g);
      g.connect(this.engine.reverbNode);
      osc.connect(this.engine.dryBus);
      osc.start(now);
      osc.stop(now + 0.6);
    });
  }

  playGatherChime() {
    if (!this._ready()) return;
    const ctx = this.engine.ctx;
    const now = ctx.currentTime;
    [523.25, 659.25].forEach((freq, idx) => {
      const t = now + idx * 0.07;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(g);
      g.connect(this.engine.reverbNode);
      g.connect(this.engine.dryBus);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  playWaterSplash() {
    if (!this._ready()) return;
    const ctx = this.engine.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.engine.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(380, now + 0.55);
    filter.Q.value = 1.4;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.26, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.engine.dryBus);
    g.connect(this.engine.reverbNode);
    src.start(now);
    src.stop(now + 0.7);
  }

  /**
   * Starts or stops the continuous water pouring stream for Jalabhishekam.
   */
  setWaterPourActive(active) {
    if (!this._ready()) return;
    const ctx = this.engine.ctx;
    const now = ctx.currentTime;

    if (active && !this._pourNodes) {
      const src = ctx.createBufferSource();
      src.buffer = this.engine.noiseBuffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1150;
      filter.Q.value = 1.6;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.setTargetAtTime(0.24, now, 0.08);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.engine.dryBus);
      g.connect(this.engine.reverbNode);
      src.start(now);
      this._pourNodes = { src, g };
    } else if (!active && this._pourNodes) {
      const { src, g } = this._pourNodes;
      g.gain.setTargetAtTime(0.0001, now, 0.08);
      setTimeout(() => {
        try {
          src.stop();
        } catch {
          // ignore if already stopped
        }
      }, 220);
      this._pourNodes = null;
    }
  }

  /**
   * Formant-filtered vocal "Om" resonance sweeping smoothly A -> U -> M.
   */
  playOmChant(durationSec = 2.4) {
    if (!this._ready()) return;
    const ctx = this.engine.ctx;
    const now = ctx.currentTime;

    const glottal = ctx.createOscillator();
    glottal.type = 'sawtooth';
    glottal.frequency.setValueAtTime(130.81, now); // C3 matched to Tanpura Sa

    // Gentle pitch vibrato
    const vib = ctx.createOscillator();
    vib.frequency.value = 4.5;
    const vibGain = ctx.createGain();
    vibGain.gain.value = 1.4;
    vib.connect(vibGain);
    vibGain.connect(glottal.frequency);
    vib.start(now);
    vib.stop(now + durationSec + 0.05);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600, now);
    lp.frequency.exponentialRampToValueAtTime(520, now + durationSec);

    const f1 = ctx.createBiquadFilter();
    f1.type = 'peaking';
    f1.gain.value = 11;
    f1.Q.value = 4.5;
    f1.frequency.setValueAtTime(720, now); // Ah
    f1.frequency.exponentialRampToValueAtTime(410, now + durationSec * 0.45); // Oo
    f1.frequency.exponentialRampToValueAtTime(260, now + durationSec); // Mm

    const f2 = ctx.createBiquadFilter();
    f2.type = 'peaking';
    f2.gain.value = 9;
    f2.Q.value = 4.5;
    f2.frequency.setValueAtTime(1180, now);
    f2.frequency.exponentialRampToValueAtTime(780, now + durationSec * 0.55);
    f2.frequency.exponentialRampToValueAtTime(640, now + durationSec);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.24, now + 0.25);
    env.gain.setValueAtTime(0.21, now + durationSec * 0.7);
    env.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    glottal.connect(lp);
    lp.connect(f1);
    f1.connect(f2);
    f2.connect(env);
    env.connect(this.engine.dryBus);
    env.connect(this.engine.reverbNode);

    glottal.start(now);
    glottal.stop(now + durationSec + 0.05);
  }
}

