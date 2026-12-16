import * as THREE from 'three';
import { LANDMARKS, WORLD_RADIUS } from '../config/constants.js';
import { clamp, lerp } from '../math/noise.js';
import { getWalkableHeight, isDeepKundWater } from '../world/terrainMath.js';

function lerpAngle(current, target, t) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * t;
}

/**
 * Third-person Shiva Bhakt movement, collision resolution, and orbit/ritual camera controller.
 */
export class BhaktController {
  constructor(bhaktModel, camera, domElement, spatialHash) {
    this.model = bhaktModel;
    this.camera = camera;
    this.domElement = domElement;
    this.spatialHash = spatialHash;

    this.position = new THREE.Vector3(
      LANDMARKS.playerSpawn.x,
      getWalkableHeight(LANDMARKS.playerSpawn.x, LANDMARKS.playerSpawn.z),
      LANDMARKS.playerSpawn.z
    );
    this.yaw = Math.PI; // Facing -Z toward Temple entrance
    this.speed = 0;

    // Orbit camera state
    this.camYaw = 0; // 0 => camera sits +Z looking toward -Z
    this.camPitch = 0.28;
    this.camDist = 6.2;
    this._camTarget = new THREE.Vector3();
    this._camPos = new THREE.Vector3(0, 5.2, 29.0);
    this._camLook = new THREE.Vector3(0, 3.2, 16.0);

    // Ritual camera override
    this.cameraOverride = null; // { pos: THREE.Vector3, lookAt: THREE.Vector3 }
    this.temporaryPose = null;
    this.temporaryPoseTimer = 0;

    this._keys = new Set();
    this._touchMove = { x: 0, y: 0, sprint: false };
    this._activePointers = new Map();
    this._pinchDist = null;
    this._dragging = false;
    this._lastPointer = { x: 0, y: 0 };

    this._bindInputs();
  }

  setTouchMove(right, forward, sprint = false) {
    this._touchMove.x = clamp(right, -1, 1);
    this._touchMove.y = clamp(forward, -1, 1);
    this._touchMove.sprint = Boolean(sprint);
  }

  _bindInputs() {
    window.addEventListener('keydown', (e) => {
      this._keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this._keys.delete(e.code);
    });

    this.domElement.addEventListener('pointerdown', (e) => {
      this._activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this._activePointers.size === 1 && (e.button === 0 || e.button === 2 || e.pointerType === 'touch')) {
        this._dragging = true;
        this._lastPointer.x = e.clientX;
        this._lastPointer.y = e.clientY;
      } else if (this._activePointers.size === 2) {
        this._dragging = false;
        const pts = Array.from(this._activePointers.values());
        this._pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    });

    const releasePointer = (e) => {
      this._activePointers.delete(e.pointerId);
      if (this._activePointers.size < 2) {
        this._pinchDist = null;
      }
      if (this._activePointers.size === 0) {
        this._dragging = false;
      } else if (this._activePointers.size === 1) {
        const remaining = Array.from(this._activePointers.values())[0];
        this._dragging = true;
        this._lastPointer.x = remaining.x;
        this._lastPointer.y = remaining.y;
      }
    };
    window.addEventListener('pointerup', releasePointer);
    window.addEventListener('pointercancel', releasePointer);

    window.addEventListener('pointermove', (e) => {
      if (this._activePointers.has(e.pointerId)) {
        this._activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (this.cameraOverride) return;

      if (this._activePointers.size === 2 && this._pinchDist !== null) {
        const pts = Array.from(this._activePointers.values());
        const nextDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const deltaDist = nextDist - this._pinchDist;
        this._pinchDist = nextDist;
        this.camDist = clamp(this.camDist - deltaDist * 0.025, 3.2, 14.5);
        return;
      }

      if (!this._dragging) return;
      const dx = e.clientX - this._lastPointer.x;
      const dy = e.clientY - this._lastPointer.y;
      this._lastPointer.x = e.clientX;
      this._lastPointer.y = e.clientY;
      this.camYaw -= dx * 0.006;
      this.camPitch = clamp(this.camPitch + dy * 0.005, -0.15, 1.08);
    });

    this.domElement.addEventListener('wheel', (e) => {
      if (this.cameraOverride) return;
      this.camDist = clamp(this.camDist + e.deltaY * 0.004, 3.2, 14.5);
    }, { passive: true });
    this.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  triggerTemporaryPose(poseName, durationSec = 1.4, targetYaw = null) {
    this.temporaryPose = poseName;
    this.temporaryPoseTimer = durationSec;
    if (targetYaw !== null) {
      this.yaw = targetYaw;
    }
  }

  placeAndFace(x, z, faceX, faceZ) {
    this.position.set(x, getWalkableHeight(x, z), z);
    this.yaw = Math.atan2(faceX - x, faceZ - z);
    this.model.root.position.copy(this.position);
    this.model.root.rotation.y = this.yaw;
  }

  setCameraOverride(pos, lookAt) {
    if (!pos || !lookAt) {
      this.cameraOverride = null;
      return;
    }
    this.cameraOverride = {
      pos: pos.clone(),
      lookAt: lookAt.clone()
    };
  }

  update(delta, elapsedTime, state, nightFactor = 0) {
    const canMove = state.mode === 'EXPLORE';

    // Keyboard camera orbit support (Q/C)
    if (canMove) {
      if (this._keys.has('KeyQ')) this.camYaw += delta * 1.7;
      if (this._keys.has('KeyC')) this.camYaw -= delta * 1.7;
    }

    let moveForward = canMove ? this._touchMove.y : 0;
    let moveRight = canMove ? this._touchMove.x : 0;
    if (canMove) {
      if (this._keys.has('KeyW') || this._keys.has('ArrowUp')) moveForward += 1;
      if (this._keys.has('KeyS') || this._keys.has('ArrowDown')) moveForward -= 1;
      if (this._keys.has('KeyD') || this._keys.has('ArrowRight')) moveRight += 1;
      if (this._keys.has('KeyA') || this._keys.has('ArrowLeft')) moveRight -= 1;
    }

    const rawMag = Math.hypot(moveForward, moveRight);
    const inputMag = Math.min(1, rawMag);
    const isRunning =
      this._keys.has('ShiftLeft') || this._keys.has('ShiftRight') || this._touchMove.sprint;
    const maxSpeed = isRunning ? 6.4 : 3.85 * Math.max(0.45, inputMag);

    if (rawMag > 0.06 && canMove) {
      const nf = moveForward / rawMag;
      const nr = moveRight / rawMag;

      // Forward direction on XZ plane from camera yaw
      const fwdX = -Math.sin(this.camYaw);
      const fwdZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);

      const dirX = fwdX * nf + rightX * nr;
      const dirZ = fwdZ * nf + rightZ * nr;

      this.speed = lerp(this.speed, maxSpeed, Math.min(1, delta * 9));
      const nextPos = {
        x: this.position.x + dirX * this.speed * delta,
        z: this.position.z + dirZ * this.speed * delta
      };

      // Keep inside sacred forest bounds & shallow shore
      const distOrigin = Math.hypot(nextPos.x, nextPos.z);
      if (distOrigin > WORLD_RADIUS - 8) {
        const s = (WORLD_RADIUS - 8) / distOrigin;
        nextPos.x *= s;
        nextPos.z *= s;
      }

      this.spatialHash.resolveCollisions(nextPos, 0.45);

      if (isDeepKundWater(nextPos.x, nextPos.z)) {
        // Gently stay at the shallow wading edge
        nextPos.x = this.position.x;
        nextPos.z = this.position.z;
      }

      this.position.x = nextPos.x;
      this.position.z = nextPos.z;
      const targetY = getWalkableHeight(this.position.x, this.position.z);
      this.position.y = lerp(this.position.y, targetY, Math.min(1, delta * 14));

      const targetYaw = Math.atan2(dirX, dirZ);
      this.yaw = lerpAngle(this.yaw, targetYaw, Math.min(1, delta * 11));
    } else {
      this.speed = lerp(this.speed, 0, Math.min(1, delta * 12));
      const targetY = getWalkableHeight(this.position.x, this.position.z);
      this.position.y = lerp(this.position.y, targetY, Math.min(1, delta * 12));
    }

    this.model.root.position.copy(this.position);
    this.model.root.rotation.y = this.yaw;

    // Resolve character animation pose
    if (this.temporaryPoseTimer > 0) {
      this.temporaryPoseTimer -= delta;
      if (this.temporaryPoseTimer <= 0) this.temporaryPose = null;
    }

    let pose = 'IDLE';
    if (state.mode === 'ABHISHEKAM') pose = 'POUR';
    else if (state.mode === 'AARTI') pose = 'AARTI';
    else if (state.mode === 'JAPA') pose = 'JAPA';
    else if (state.mode === 'DHYANA') pose = 'SIT_PADMASANA';
    else if (this.temporaryPose) pose = this.temporaryPose;
    else if (this.speed > 0.35) pose = 'WALK';

    this.model.update(delta, elapsedTime, {
      speed: this.speed,
      pose,
      hasKamandalu: state.inventory.kamandaluFilled,
      nightFactor
    });

    // Camera update
    const camSmooth = Math.min(1, delta * 6.5);
    if (this.cameraOverride) {
      this._camPos.lerp(this.cameraOverride.pos, camSmooth);
      this._camLook.lerp(this.cameraOverride.lookAt, camSmooth);
    } else if (state.mode === 'TITLE') {
      // Majestic sweeping opening view framing Nandi, Shikhara, and forest
      const orbitA = elapsedTime * 0.08;
      const desiredPos = new THREE.Vector3(
        Math.sin(orbitA) * 10.5,
        7.2 + Math.sin(orbitA * 0.7) * 0.8,
        21.5
      );
      const desiredLook = new THREE.Vector3(0, 4.8, -2.5);
      this._camPos.lerp(desiredPos, Math.min(1, delta * 2.5));
      this._camLook.lerp(desiredLook, Math.min(1, delta * 2.5));
    } else {
      const targetLook = this._camTarget.set(this.position.x, this.position.y + 1.35, this.position.z);
      const horiz = Math.cos(this.camPitch) * this.camDist;
      const vert = Math.sin(this.camPitch) * this.camDist;
      const desiredPos = new THREE.Vector3(
        targetLook.x + Math.sin(this.camYaw) * horiz,
        targetLook.y + vert,
        targetLook.z + Math.cos(this.camYaw) * horiz
      );

      // Prevent camera from dipping below terrain/Jagati
      const groundAtCam = getWalkableHeight(desiredPos.x, desiredPos.z);
      if (desiredPos.y < groundAtCam + 0.65) {
        desiredPos.y = groundAtCam + 0.65;
      }

      // Prevent camera clipping above Garbhagriha ceiling when inside sanctum
      if (Math.abs(this.position.x) < 3.6 && this.position.z < -2.8 && this.position.z > -10.5) {
        desiredPos.y = Math.min(desiredPos.y, 5.65);
        desiredPos.z = Math.max(desiredPos.z, -3.2);
      }

      this._camPos.lerp(desiredPos, Math.min(1, delta * 10));
      this._camLook.lerp(targetLook, Math.min(1, delta * 12));
    }

    this.camera.position.copy(this._camPos);
    this.camera.lookAt(this._camLook);
  }
}

