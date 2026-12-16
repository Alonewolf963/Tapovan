import * as THREE from 'three';
import { JAGATI_TOP_Y, LANDMARKS, MANTRAS } from '../config/constants.js';
import { GAME_MODES } from '../config/state.js';

/**
 * Interactive Rudraksha Mala Japa chanting system supporting 12-bead Laghu
 * or 108-bead Purna Mala, Sanskrit Devanagari + IAST syllable highlighting,
 * and synchronized formant "Om" harmonic chants.
 */
export class JapaMalaRitual {
  constructor({ store, controller, ritualSynth }) {
    this.store = store;
    this.controller = controller;
    this.synth = ritualSynth;

    this._chantElapsed = 0;
    this._isChanting = false;
    this._camPos = new THREE.Vector3(1.9, JAGATI_TOP_Y + 1.5, -3.7);
    this._camLook = new THREE.Vector3(0, JAGATI_TOP_Y + 0.95, LANDMARKS.lingam.z + 0.5);
  }

  enter() {
    this.store.setMode(GAME_MODES.JAPA);
    this._isChanting = false;
    this._chantElapsed = 0;
    this.store.state.japa.activeSyllableIndex = -1;

    this.controller.placeAndFace(0, -5.0, LANDMARKS.lingam.x, LANDMARKS.lingam.z);
    this.controller.setCameraOverride(this._camPos, this._camLook);
    this.store.emit('ritual');
  }

  exit() {
    this._isChanting = false;
    this.store.state.japa.activeSyllableIndex = -1;
    this.controller.setCameraOverride(null);
    this.store.setMode(GAME_MODES.EXPLORE);
  }

  setMantra(mantraId) {
    if (!MANTRAS[mantraId]) return;
    this.store.state.japa.mantraId = mantraId;
    this.store.state.japa.activeSyllableIndex = -1;
    this._isChanting = false;
    this.store.emit('ritual');
  }

  toggleTargetBeads() {
    const japa = this.store.state.japa;
    japa.targetBeads = japa.targetBeads === 12 ? 108 : 12;
    japa.beadCount = Math.min(japa.beadCount, japa.targetBeads - 1);
    this.store.emit('ritual');
  }

  /**
   * Advances one Rudraksha bead and triggers a smooth Sanskrit mantra chant cycle.
   */
  chantBead() {
    if (this.store.state.mode !== GAME_MODES.JAPA) return;
    const japa = this.store.state.japa;
    const now = performance.now();
    // Soft cadence gate so chanting remains calm and deliberate
    if (now - japa.lastChantAt < 650) return;

    japa.lastChantAt = now;
    const mantra = MANTRAS[japa.mantraId] || MANTRAS.panchakshari;
    this._isChanting = true;
    this._chantElapsed = 0;
    japa.activeSyllableIndex = 0;

    this.synth?.playOmChant(Math.min(3.5, mantra.chantDuration));

    japa.beadCount += 1;
    this.store.addShraddha(2);

    if (japa.beadCount >= japa.targetBeads) {
      japa.beadCount = 0;
      japa.malasCompleted += 1;
      this.store.addShraddha(15);
      this.synth?.playGhantaBell();
      this.store.showToast(
        `${japa.targetBeads}-Bead Rudraksha Mala Complete!`,
        'Om Namah Shivaya — Inner peace deepens'
      );
    }
    this.store.emit('ritual');
  }

  update(delta) {
    if (this.store.state.mode !== GAME_MODES.JAPA || !this._isChanting) return;
    const japa = this.store.state.japa;
    const mantra = MANTRAS[japa.mantraId] || MANTRAS.panchakshari;
    this._chantElapsed += delta;

    const n = mantra.devanagari.length;
    const progress = this._chantElapsed / mantra.chantDuration;
    if (progress >= 1) {
      this._isChanting = false;
      japa.activeSyllableIndex = -1;
      this.store.emit('ritual');
      return;
    }
    const nextIdx = Math.min(n - 1, Math.floor(progress * n));
    if (nextIdx !== japa.activeSyllableIndex) {
      japa.activeSyllableIndex = nextIdx;
      this.store.emit('ritual');
    }
  }
}

