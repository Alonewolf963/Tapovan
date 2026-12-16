/**
 * Master Web Audio API routing graph with a procedurally synthesized
 * stone-temple stereo reverb impulse response and graceful browser autoplay unlock.
 */

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.dryBus = null;
    this.reverbNode = null;
    this.reverbGain = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.initialized = false;
  }

  /**
   * Initializes AudioContext on first user gesture. Safe to call repeatedly.
   */
  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return true;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.25;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.72;

    this.dryBus = ctx.createGain();
    this.dryBus.gain.value = 1.0;

    // Synthesize stereo temple hall impulse response (2.3s decaying filtered noise)
    this.reverbNode = ctx.createConvolver();
    this.reverbNode.buffer = this._createTempleImpulse(ctx, 2.35, 3.1);

    this.reverbGain = ctx.createGain();
    this.reverbGain.gain.value = 0.42;

    this.dryBus.connect(compressor);
    this.reverbNode.connect(this.reverbGain);
    this.reverbGain.connect(compressor);
    compressor.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    this.noiseBuffer = this._createNoiseBuffer(ctx, 3.0);
    this.initialized = true;
    return true;
  }

  _createTempleImpulse(ctx, durationSec, decayRate) {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const white = Math.random() * 2 - 1;
        // Gentle lowpass smoothing inside IR for warm stone resonance
        prev = prev * 0.55 + white * 0.45;
        data[i] = prev * Math.pow(1 - t, decayRate);
      }
    }
    return impulse;
  }

  _createNoiseBuffer(ctx, seconds) {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Pink-ish weighted noise
    let b0 = 0; let b1 = 0; let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.96300 * b1 + white * 0.296516;
      b2 = 0.57000 * b2 + white * 1.052691;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.1848) * 0.22));
    }
    return buffer;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.72, now, 0.06);
  }
}

