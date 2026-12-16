import * as THREE from 'three';
import { JAGATI_TOP_Y, LANDMARKS } from '../config/constants.js';
import { GAME_MODES } from '../config/state.js';
import { clamp } from '../math/noise.js';

/**
 * Handles Panchopachara offerings (Bilva Patra, Pushpa, Vibhuti Tripundra, Dhoop, Diya)
 * and interactive clockwise circular Aarti flame waving around the Shiva Lingam.
 */
export class ArchanaAartiRitual {
  constructor({ scene, store, controller, model, ritualSynth }) {
    this.scene = scene;
    this.store = store;
    this.controller = controller;
    this.model = model;
    this.synth = ritualSynth;

    this.aartiAngle = 0;
    this.aartiAccumulatedRad = 0;
    this.targetRad = Math.PI * 6; // 3 full clockwise circles
    this.autoSweeping = false;
    this._lastPointerAngle = null;
    this._lastQuarterTick = 0;

    this._camPos = new THREE.Vector3(1.15, JAGATI_TOP_Y + 1.65, -3.95);
    this._camLook = new THREE.Vector3(0, JAGATI_TOP_Y + 1.15, LANDMARKS.lingam.z);

    // Glowing camphor Aarti ember trail
    const sparkCount = 36;
    const sparkGeom = new THREE.BufferGeometry();
    sparkGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sparkCount * 3), 3));
    this.sparks = Array.from({ length: sparkCount }, () => ({ x: 0, y: -50, z: 0, life: 0 }));
    this._sparkCursor = 0;
    this.sparkPoints = new THREE.Points(
      sparkGeom,
      new THREE.PointsMaterial({ color: 0xffc55c, size: 0.08, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending })
    );
    this.sparkPoints.visible = false;
    scene.add(this.sparkPoints);
  }

  offerBilva() {
    const { inventory, temple } = this.store.state;
    if (inventory.bilvaCount > 0) {
      inventory.bilvaCount -= 1;
    }
    temple.bilvaOffered = Math.min(6, temple.bilvaOffered + 1);
    this.store.addShraddha(4);
    this.synth?.playGatherChime();
    this.controller.triggerTemporaryPose('PRANAM', 0.9, Math.PI);
    this.store.showToast('Bilva Patra Offered', 'Tridalam Trigunakaram — Three-lobed leaf placed atop the Lingam');
    this.store.emit('temple');
    this.store.emit('inventory');
  }

  offerFlowers() {
    const { inventory, temple } = this.store.state;
    if (inventory.pushpaCount > 0) {
      inventory.pushpaCount -= 1;
    }
    temple.flowersOffered = Math.min(8, temple.flowersOffered + 2);
    this.store.addShraddha(4);
    this.synth?.playGatherChime();
    this.controller.triggerTemporaryPose('PRANAM', 0.9, Math.PI);
    this.store.showToast('Pushpa Archana', 'Fresh forest blossoms adorn the sacred Peetham');
    this.store.emit('temple');
    this.store.emit('inventory');
  }

  applyVibhuti() {
    const { temple } = this.store.state;
    temple.vibhutiApplied = true;
    this.store.addShraddha(5);
    this.synth?.playDamaru();
    this.controller.triggerTemporaryPose('PRANAM', 1.0, Math.PI);
    this.store.showToast('Tripundra Applied', 'Three sacred Vibhuti ash lines gleam upon the Lingam');
    this.store.emit('temple');
  }

  lightDhoop() {
    const { inventory, temple } = this.store.state;
    if (inventory.dhoopCount > 0) inventory.dhoopCount -= 1;
    temple.dhoopLit = true;
    this.store.addShraddha(5);
    this.synth?.playManjira();
    this.store.showToast('Dhoop Lit', 'Fragrant forest resin smoke spirals gently upward');
    this.store.emit('temple');
    this.store.emit('inventory');
  }

  lightDiyas() {
    this.store.state.temple.diyasLit = true;
    this.store.addShraddha(6);
    this.synth?.playManjira();
    this.store.showToast('Deepam Darshayami', 'Sanctuary brass Diyas illuminate the Garbhagriha');
    this.store.emit('temple');
  }

  enterAarti() {
    this.store.setMode(GAME_MODES.AARTI);
    this.aartiAngle = 0;
    this.aartiAccumulatedRad = 0;
    this._lastPointerAngle = null;
    this._lastQuarterTick = 0;
    this.autoSweeping = false;
    this.sparkPoints.visible = true;

    this.controller.placeAndFace(0, -5.15, LANDMARKS.lingam.x, LANDMARKS.lingam.z);
    this.controller.setCameraOverride(this._camPos, this._camLook);
    this.synth?.playManjira();
    this.store.emit('ritual');
  }

  exitAarti() {
    this.autoSweeping = false;
    this.sparkPoints.visible = false;
    this.controller.setCameraOverride(null);
    this.store.setMode(GAME_MODES.EXPLORE);
  }

  setAutoSweep(active) {
    this.autoSweeping = Boolean(active);
  }

  /**
   * Feeds normalized screen pointer coordinates centered on the Aarti Mandala ring.
   */
  handlePointerMove(clientX, clientY, centerX, centerY) {
    if (this.store.state.mode !== GAME_MODES.AARTI) return;
    const dx = clientX - centerX;
    const dy = clientY - centerY;
    if (Math.hypot(dx, dy) < 16) return;

    const angle = Math.atan2(dy, dx);
    if (this._lastPointerAngle !== null) {
      let diff = angle - this._lastPointerAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) < 0.85) {
        this._advanceSweep(Math.abs(diff));
      }
    }
    this._lastPointerAngle = angle;
  }

  _advanceSweep(deltaRad) {
    this.aartiAngle += deltaRad;
    this.aartiAccumulatedRad = clamp(this.aartiAccumulatedRad + deltaRad, 0, this.targetRad);
    this.model.setAartiAngle(this.aartiAngle);

    const quarterIndex = Math.floor(this.aartiAccumulatedRad / (Math.PI * 0.5));
    if (quarterIndex > this._lastQuarterTick) {
      this._lastQuarterTick = quarterIndex;
      this.synth?.playManjira();
    }

    // Spawn warm ember spark at current thali flame position
    const flamePos = new THREE.Vector3();
    this.model.getAartiFlameWorldPos(flamePos);
    const s = this.sparks[this._sparkCursor];
    s.x = flamePos.x;
    s.y = flamePos.y;
    s.z = flamePos.z;
    s.life = 1.0;
    this._sparkCursor = (this._sparkCursor + 1) % this.sparks.length;

    this.store.emit('ritual');

    if (this.aartiAccumulatedRad >= this.targetRad && !this.store.state.temple.aartiCompleted) {
      this.store.state.temple.aartiCompleted = true;
      this.store.state.temple.diyasLit = true;
      this.store.addShraddha(14);
      this.synth?.playShankha(2.2);
      this.synth?.playGhantaBell();
      this.store.showToast('Karpura Gauram — Aarti Complete', 'May the sacred camphor light dispel all darkness');
      this.store.emit('temple');
    }
  }

  getProgress() {
    return clamp(this.aartiAccumulatedRad / this.targetRad, 0, 1);
  }

  update(delta) {
    if (this.store.state.mode !== GAME_MODES.AARTI) return;

    if (this.autoSweeping) {
      this._advanceSweep(delta * 2.75);
    }

    const posAttr = this.sparkPoints.geometry.attributes.position;
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      if (s.life > 0) {
        s.life = Math.max(0, s.life - delta * 1.6);
        s.y += delta * 0.32;
        posAttr.setXYZ(i, s.x, s.y, s.z);
      } else {
        posAttr.setXYZ(i, 0, -50, 0);
      }
    }
    posAttr.needsUpdate = true;
  }
}

