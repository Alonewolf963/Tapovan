import * as THREE from 'three';
import { clamp, lerp } from '../math/noise.js';

const FIREFLY_VERT = `
uniform float uTime;
uniform float uPixelRatio;
uniform float uSize;
uniform float uNightFactor;
attribute float aScale;
attribute float aPhase;
varying float vAlpha;

void main() {
  vec4 modelPos = modelMatrix * vec4(position, 1.0);
  modelPos.y += sin(uTime * 1.15 + aPhase) * 0.45;
  modelPos.x += cos(uTime * 0.85 + aPhase * 1.3) * 0.35;
  modelPos.z += sin(uTime * 0.72 + aPhase * 0.7) * 0.35;

  vec4 viewPos = viewMatrix * modelPos;
  gl_Position = projectionMatrix * viewPos;
  gl_PointSize = uSize * aScale * uPixelRatio * (1.0 / max(1.0, -viewPos.z));

  float pulse = 0.45 + 0.55 * sin(uTime * 2.6 + aPhase * 3.1);
  vAlpha = pulse * uNightFactor;
}
`;

const FIREFLY_FRAG = `
varying float vAlpha;

void main() {
  if (vAlpha <= 0.01) discard;
  float dist = distance(gl_PointCoord, vec2(0.5));
  float glow = clamp(0.055 / max(0.02, dist) - 0.11, 0.0, 1.0);
  vec3 col = mix(vec3(0.72, 0.95, 0.25), vec3(1.0, 0.85, 0.38), glow);
  gl_FragColor = vec4(col * 1.8, glow * vAlpha);
}
`;

/**
 * Dynamically updates Sky atmospheric scattering, Sun/Moon shadow directional light,
 * Hemisphere ambient light, distance fog, stars, and night fireflies across 24 hours.
 */
export class SkyAndLighting {
  constructor(scene, SkyClass, getTerrainHeightFn) {
    this.scene = scene;
    this.sunDir = new THREE.Vector3(0, 1, 0);

    // Preetham Sky dome
    this.sky = new SkyClass();
    this.sky.scale.setScalar(4500);
    scene.add(this.sky);

    const su = this.sky.material.uniforms;
    su['turbidity'].value = 3.2;
    su['rayleigh'].value = 1.65;
    su['mieCoefficient'].value = 0.0035;
    su['mieDirectionalG'].value = 0.74;

    // Exponential forest haze
    this.fog = new THREE.FogExp2(0x9ab09e, 0.0068);
    scene.fog = this.fog;

    // Main directional light (acts as Sun by day, Moon by night)
    this.mainLight = new THREE.DirectionalLight(0xffe6bd, 2.2);
    this.mainLight.castShadow = true;
    this.mainLight.shadow.mapSize.set(2048, 2048);
    this.mainLight.shadow.camera.near = 2;
    this.mainLight.shadow.camera.far = 140;
    const d = 42;
    this.mainLight.shadow.camera.left = -d;
    this.mainLight.shadow.camera.right = d;
    this.mainLight.shadow.camera.top = d;
    this.mainLight.shadow.camera.bottom = -d;
    this.mainLight.shadow.bias = -0.00045;
    this.mainLight.shadow.normalBias = 0.025;
    scene.add(this.mainLight);
    scene.add(this.mainLight.target);

    // Soft sky-ground fill
    this.hemiLight = new THREE.HemisphereLight(0x99c6e8, 0x3b4a2b, 0.72);
    scene.add(this.hemiLight);

    // Subtle temple sanctum ambient rim
    this.ambientLight = new THREE.AmbientLight(0x3a4a68, 0.35);
    scene.add(this.ambientLight);

    this.stars = this._createStars();
    scene.add(this.stars);

    // Luminous Chandra (Moon) disc visible in the night sky
    this.moon = new THREE.Mesh(
      new THREE.SphereGeometry(28, 16, 12),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1.35, 1.5, 1.85),
        toneMapped: false,
        transparent: true,
        opacity: 0
      })
    );
    scene.add(this.moon);

    this.fireflies = this._createFireflies(getTerrainHeightFn);
    scene.add(this.fireflies);

    this._tmpFog = new THREE.Color();
    this._dawnFog = new THREE.Color(0xdca87c);
    this._dayFog = new THREE.Color(0xa6c4b8);
    this._duskFog = new THREE.Color(0xb67762);
    this._nightFog = new THREE.Color(0x16233b);
  }

  _createStars() {
    const starCount = 1400;
    const geom = new THREE.BufferGeometry();
    const pos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const u = Math.random();
      const v = Math.random() * 0.5 + 0.5; // Upper hemisphere
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const r = 1800;
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = Math.abs(r * Math.cos(phi)) + 40;
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xe6eeff,
      size: 6.5,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    return new THREE.Points(geom, mat);
  }

  _createFireflies(getTerrainHeightFn) {
    const count = 260;
    const geom = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 12 + Math.random() * 76;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = getTerrainHeightFn(x, z) + 0.7 + Math.random() * 2.8;

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      scales[i] = 0.7 + Math.random() * 1.4;
      phases[i] = Math.random() * Math.PI * 2;
    }

    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uSize: { value: 85 },
        uNightFactor: { value: 0 }
      },
      vertexShader: FIREFLY_VERT,
      fragmentShader: FIREFLY_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    return new THREE.Points(geom, mat);
  }

  setShadowQuality(quality) {
    const size = quality === 'high' ? 2048 : 1024;
    if (this.mainLight.shadow.mapSize.x !== size) {
      this.mainLight.shadow.mapSize.set(size, size);
      if (this.mainLight.shadow.map) {
        this.mainLight.shadow.map.dispose();
        this.mainLight.shadow.map = null;
      }
    }
  }

  /**
   * Updates sun/moon orbit, Preetham sky, fog, stars, and fireflies.
   */
  update(timeOfDay, elapsedTime, focusPos) {
    // 6:00 sunrise -> 12:00 zenith -> 18:00 sunset
    const sunAngle = ((timeOfDay - 6) / 24) * Math.PI * 2;
    const sunElev = Math.sin(sunAngle); // -1 .. +1
    const sunHoriz = Math.cos(sunAngle);

    this.sunDir.set(sunHoriz * 0.85, sunElev, -0.52).normalize();
    const skyU = this.sky.material.uniforms;
    skyU['sunPosition'].value.copy(this.sunDir);

    // Adjust Rayleigh & turbidity near horizon for saffron sunrise/sunset
    const horizonGlow = clamp(1.0 - Math.abs(sunElev) * 3.5, 0, 1);
    skyU['turbidity'].value = lerp(2.8, 9.5, horizonGlow);
    skyU['rayleigh'].value = lerp(1.4, 3.2, horizonGlow);

    const isDay = sunElev > -0.04;
    const fx = focusPos ? focusPos.x : 0;
    const fz = focusPos ? focusPos.z : 0;

    if (isDay) {
      const daylight = clamp((sunElev + 0.04) / 0.4, 0, 1);
      this.mainLight.position.set(
        fx + this.sunDir.x * 65,
        Math.max(12, this.sunDir.y * 65),
        fz + this.sunDir.z * 65
      );
      this.mainLight.intensity = lerp(1.9, 3.9, daylight);
      this.mainLight.color.setRGB(
        1.0,
        lerp(0.76, 0.95, daylight),
        lerp(0.55, 0.88, daylight)
      );
      this.hemiLight.intensity = lerp(1.05, 1.45, daylight);
      this.hemiLight.color.setHex(daylight < 0.35 ? 0xf5c89b : 0xa3d4f5);
      this.hemiLight.groundColor.setHex(0x455832);
      this.ambientLight.intensity = 0.28;
    } else {
      // Bright silvery moonlight from opposite arc so forest & temple stay clearly legible
      const moonElev = clamp(-sunElev, 0.25, 1.0);
      this.mainLight.position.set(fx - 26, 48 * moonElev + 18, fz + 24);
      this.mainLight.intensity = 1.65;
      this.mainLight.color.setHex(0xa8c2ff);
      this.hemiLight.intensity = 1.05;
      this.hemiLight.color.setHex(0x5678b8);
      this.hemiLight.groundColor.setHex(0x243129);
      this.ambientLight.intensity = 0.54;
    }

    this.mainLight.target.position.set(fx, 2, fz);
    this.mainLight.target.updateMatrixWorld();

    // Fog color & density shift smoothly by Kaal
    const nightFactor = clamp((-sunElev + 0.08) * 3.0, 0, 1);
    if (sunElev > 0.18) {
      this._tmpFog.copy(this._dayFog);
    } else if (sunElev > -0.08) {
      const isMorning = timeOfDay < 12;
      const warm = isMorning ? this._dawnFog : this._duskFog;
      const t = clamp((sunElev + 0.08) / 0.26, 0, 1);
      this._tmpFog.copy(this._nightFog).lerp(warm, t);
    } else {
      this._tmpFog.copy(this._nightFog);
    }
    this.fog.color.copy(this._tmpFog);
    this.fog.density = lerp(0.0066, 0.0046, nightFactor);

    // Stars, Moon & fireflies
    const starVis = clamp((nightFactor - 0.15) * 1.15, 0, 0.94);
    this.stars.material.opacity = starVis;
    this.stars.rotation.y = elapsedTime * 0.003;

    this.moon.position.set(-420, 460 + clamp(-sunElev, 0, 1) * 280, -820);
    this.moon.material.opacity = starVis;

    const fireflyPresence = clamp(nightFactor + horizonGlow * 0.45, 0, 1);
    this.fireflies.material.uniforms.uTime.value = elapsedTime;
    this.fireflies.material.uniforms.uNightFactor.value = fireflyPresence;

    return { sunElev, nightFactor, horizonGlow };
  }
}

