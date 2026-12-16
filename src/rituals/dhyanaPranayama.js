import * as THREE from 'three';
import { GAME_MODES } from '../config/state.js';
import { clamp } from '../math/noise.js';

const INHALE_SEC = 4.0;
const HOLD_SEC = 4.0;
const EXHALE_SEC = 6.0;

/**
 * Interactive Padmasana meditation & 4-4-6 Pranayama breathwork anywhere in Tapovan.
 * Generates golden spiraling Prana aura particles and slow contemplative camera orbit.
 */
export class DhyanaPranayamaRitual {
  constructor({ scene, store, controller, ritualSynth }) {
    this.scene = scene;
    this.store = store;
    this.controller = controller;
    this.synth = ritualSynth;

    this.locationName = 'Tapovan Forest';
    this.holdingBreathKey = false;
    this.autoGuide = false;
    this._orbitAngle = 0;

    // Golden Prana Aura spiral particles
    const count = 90;
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    this.auraData = Array.from({ length: count }, (_, i) => ({
      angle: (i / count) * Math.PI * 6,
      phase: i / count,
      radius: 0.75 + (i % 4) * 0.16
    }));
    this.auraPoints = new THREE.Points(
      geom,
      new THREE.PointsMaterial({
        color: 0xffd578,
        size: 0.095,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.auraPoints.visible = false;
    scene.add(this.auraPoints);
  }

  enter(locationName = 'Tapovan Forest') {
    this.locationName = locationName;
    this.store.setMode(GAME_MODES.DHYANA);
    this.holdingBreathKey = false;
    this.autoGuide = false;
    this._orbitAngle = this.controller.yaw + Math.PI * 0.8;

    const d = this.store.state.dhyana;
    d.breathPhase = 'INHALE';
    d.phaseProgress = 0;

    this.auraPoints.visible = true;
    this.synth?.playManjira();
    this.store.showToast(`Dhyana — ${locationName}`, 'Hold Space / Breath button to Inhale (4s), Hold (4s), Exhale (6s)');
    this.store.emit('ritual');
  }

  exit() {
    this.holdingBreathKey = false;
    this.autoGuide = false;
    this.auraPoints.visible = false;
    this.controller.setCameraOverride(null);
    this.store.setMode(GAME_MODES.EXPLORE);
  }

  setHoldingBreath(active) {
    this.holdingBreathKey = Boolean(active);
  }

  toggleAutoGuide() {
    this.autoGuide = !this.autoGuide;
    this.store.emit('ritual');
  }

  update(delta, elapsedTime) {
    if (this.store.state.mode !== GAME_MODES.DHYANA) return;

    const d = this.store.state.dhyana;
    d.totalMeditatedSec += delta;

    // Breath state machine (4s Inhale -> 4s Kumbhaka Hold -> 6s Exhale)
    if (this.autoGuide) {
      this._advanceAutoBreath(delta, d);
    } else {
      this._advanceManualBreath(delta, d);
    }

    // Update Prana aura spiral around seated Bhakt
    const p = this.controller.position;
    const pos = this.auraPoints.geometry.attributes.position;
    for (let i = 0; i < this.auraData.length; i++) {
      const a = this.auraData[i];
      const t = (elapsedTime * 0.18 + a.phase) % 1;
      const r = a.radius * (1.0 - t * 0.35);
      const ang = a.angle + elapsedTime * 0.55;
      pos.setXYZ(i, p.x + Math.cos(ang) * r, p.y + 0.15 + t * 2.1, p.z + Math.sin(ang) * r);
    }
    pos.needsUpdate = true;
    this.auraPoints.material.opacity = clamp(0.28 + d.stillness * 0.55, 0.25, 0.85);

    // Gentle contemplative orbit camera
    this._orbitAngle += delta * 0.085;
    const dist = 4.4;
    const camPos = new THREE.Vector3(
      p.x + Math.sin(this._orbitAngle) * dist,
      p.y + 1.85,
      p.z + Math.cos(this._orbitAngle) * dist
    );
    const camLook = new THREE.Vector3(p.x, p.y + 0.85, p.z);
    this.controller.setCameraOverride(camPos, camLook);

    this.store.emit('ritual');
  }

  _advanceManualBreath(delta, d) {
    if (d.breathPhase === 'INHALE') {
      if (this.holdingBreathKey) {
        d.phaseProgress = clamp(d.phaseProgress + delta / INHALE_SEC, 0, 1);
        if (d.phaseProgress >= 1) {
          d.breathPhase = 'HOLD';
          d.phaseProgress = 0;
        }
      } else {
        d.phaseProgress = Math.max(0, d.phaseProgress - delta * 0.5);
      }
    } else if (d.breathPhase === 'HOLD') {
      if (this.holdingBreathKey) {
        d.phaseProgress = clamp(d.phaseProgress + delta / HOLD_SEC, 0, 1);
        if (d.phaseProgress >= 1) {
          d.breathPhase = 'EXHALE';
          d.phaseProgress = 0;
        }
      } else {
        // Early gentle release starts exhale smoothly
        d.breathPhase = 'EXHALE';
        d.phaseProgress = 0;
      }
    } else if (d.breathPhase === 'EXHALE') {
      if (!this.holdingBreathKey) {
        d.phaseProgress = clamp(d.phaseProgress + delta / EXHALE_SEC, 0, 1);
        if (d.phaseProgress >= 1) {
          this._completeBreathCycle(d);
        }
      }
    }
  }

  _advanceAutoBreath(delta, d) {
    const dur =
      d.breathPhase === 'INHALE' ? INHALE_SEC : d.breathPhase === 'HOLD' ? HOLD_SEC : EXHALE_SEC;
    d.phaseProgress += delta / dur;
    if (d.phaseProgress >= 1) {
      d.phaseProgress = 0;
      if (d.breathPhase === 'INHALE') d.breathPhase = 'HOLD';
      else if (d.breathPhase === 'HOLD') d.breathPhase = 'EXHALE';
      else this._completeBreathCycle(d);
    }
  }

  _completeBreathCycle(d) {
    d.breathPhase = 'INHALE';
    d.phaseProgress = 0;
    d.breathCycles += 1;
    d.stillness = clamp(d.stillness + 0.2, 0, 1);
    this.store.addShraddha(4);
    this.synth?.playOmChant(2.0);
  }
}

