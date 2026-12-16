import * as THREE from 'three';
import { JAGATI_TOP_Y, LANDMARKS } from '../config/constants.js';
import { GAME_MODES } from '../config/state.js';
import { clamp } from '../math/noise.js';

/**
 * Interactive Jalabhishekam ritual: pouring sacred water smoothly over the Shiva Lingam
 * with an animated curved water stream, splash droplets, and wet basalt shader feedback.
 */
export class AbhishekamRitual {
  constructor({ scene, store, controller, model, ritualSynth }) {
    this.scene = scene;
    this.store = store;
    this.controller = controller;
    this.model = model;
    this.synth = ritualSynth;

    this.isPouring = false;
    this._completedToastShown = false;
    this._camPos = new THREE.Vector3(1.55, JAGATI_TOP_Y + 1.62, -4.25);
    this._camLook = new THREE.Vector3(0, JAGATI_TOP_Y + 1.05, LANDMARKS.lingam.z);
    this._potWorld = new THREE.Vector3();

    // Water stream tube & splash particles
    this.streamMat = new THREE.MeshStandardMaterial({
      color: 0x9ce8ff,
      emissive: 0x163d4d,
      roughness: 0.08,
      metalness: 0.25,
      transparent: true,
      opacity: 0.8
    });
    this.streamMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.streamMat);
    this.streamMesh.visible = false;
    scene.add(this.streamMesh);

    const dropCount = 48;
    const dropGeom = new THREE.BufferGeometry();
    dropGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dropCount * 3), 3));
    this.dropData = Array.from({ length: dropCount }, (_, i) => ({
      angle: (i / dropCount) * Math.PI * 2,
      speed: 0.8 + (i % 5) * 0.22,
      phase: (i * 0.37) % 1
    }));
    this.dropPoints = new THREE.Points(
      dropGeom,
      new THREE.PointsMaterial({ color: 0xbaf2ff, size: 0.09, transparent: true, opacity: 0.78 })
    );
    this.dropPoints.visible = false;
    scene.add(this.dropPoints);
  }

  enter() {
    this.store.setMode(GAME_MODES.ABHISHEKAM);
    this.isPouring = false;
    this._completedToastShown = this.store.state.temple.abhishekamProgress >= 0.99;

    this.controller.placeAndFace(0, -5.2, LANDMARKS.lingam.x, LANDMARKS.lingam.z);
    this.controller.setCameraOverride(this._camPos, this._camLook);

    if (!this.store.state.inventory.kamandaluFilled) {
      this.store.showToast(
        'Using Sanctuary Copper Kalasha',
        'Hold Space or Pour button (fill Kamandalu at Kund Ghat anytime for Snana blessing)'
      );
    }
    this.store.emit('ritual');
  }

  exit() {
    this.setPouring(false);
    this.streamMesh.visible = false;
    this.dropPoints.visible = false;
    this.controller.setCameraOverride(null);
    this.store.setMode(GAME_MODES.EXPLORE);
  }

  setPouring(active) {
    this.isPouring = Boolean(active) && this.store.state.mode === GAME_MODES.ABHISHEKAM;
    this.model.setPourActive(this.isPouring);
    this.synth?.setWaterPourActive(this.isPouring);
  }

  update(delta, elapsedTime) {
    if (this.store.state.mode !== GAME_MODES.ABHISHEKAM) {
      if (this.streamMesh.visible) {
        this.streamMesh.visible = false;
        this.dropPoints.visible = false;
      }
      return;
    }

    this.streamMesh.visible = this.isPouring;
    this.dropPoints.visible = this.isPouring;

    if (!this.isPouring) return;

    // Update curved stream from Kamandalu to Lingam crest
    this.model.getKamandaluWorldPos(this._potWorld);
    const start = this._potWorld.clone().add(new THREE.Vector3(0, -0.02, -0.08));
    const end = new THREE.Vector3(0, JAGATI_TOP_Y + 1.44, LANDMARKS.lingam.z + 0.04);
    const mid = start.clone().lerp(end, 0.45);
    mid.y += 0.16;

    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const nextGeom = new THREE.TubeGeometry(curve, 12, 0.028, 6, false);
    this.streamMesh.geometry.dispose();
    this.streamMesh.geometry = nextGeom;

    // Splash mist droplets cascading around Lingam & Peetham
    const pos = this.dropPoints.geometry.attributes.position;
    for (let i = 0; i < this.dropData.length; i++) {
      const d = this.dropData[i];
      const t = (elapsedTime * d.speed + d.phase) % 1;
      const r = 0.06 + t * 0.42;
      const y = JAGATI_TOP_Y + 1.46 - t * 0.88;
      pos.setXYZ(i, Math.cos(d.angle + elapsedTime) * r, y, LANDMARKS.lingam.z + Math.sin(d.angle + elapsedTime) * r);
    }
    pos.needsUpdate = true;

    const temple = this.store.state.temple;
    temple.lingamWetness = clamp(temple.lingamWetness + delta * 0.35, 0, 1);

    if (temple.abhishekamProgress < 1) {
      temple.abhishekamProgress = clamp(temple.abhishekamProgress + delta * 0.18, 0, 1);
      this.store.emit('ritual');

      if (temple.abhishekamProgress >= 0.99 && !this._completedToastShown) {
        this._completedToastShown = true;
        this.store.state.inventory.kamandaluFilled = false;
        this.store.addShraddha(12);
        this.synth?.playShankha(2.0);
        this.store.showToast('Jalabhishekam Complete', 'Om Namah Shivaya — The Shiva Lingam glistens with sacred water');
        this.store.emit('temple');
        this.store.emit('inventory');
      }
    }
  }
}

