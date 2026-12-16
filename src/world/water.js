import * as THREE from 'three';
import { LANDMARKS, WATER_LEVEL } from '../config/constants.js';
import { createRng } from '../math/noise.js';

const WATERFALL_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const WATERFALL_FRAG = `
uniform float uTime;
varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

void main() {
  vec2 flowUv = vec2(vUv.x * 5.0, vUv.y * 4.5 + uTime * 2.2);
  float streak = vnoise(flowUv) * 0.65 + vnoise(flowUv * 2.3 + vec2(0.0, uTime * 1.5)) * 0.35;
  float edgeFade = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
  float bottomFoam = smoothstep(0.0, 0.25, 1.0 - vUv.y);
  vec3 waterCol = mix(vec3(0.32, 0.64, 0.72), vec3(0.92, 0.97, 1.0), clamp(streak + (1.0 - bottomFoam) * 0.55, 0.0, 1.0));
  float alpha = edgeFade * clamp(0.42 + streak * 0.48, 0.2, 0.9);
  gl_FragColor = vec4(waterCol, alpha);
}
`;

function createLotusMesh(scale = 1) {
  const group = new THREE.Group();
  const padGeom = new THREE.CylinderGeometry(0.42 * scale, 0.42 * scale, 0.02, 14, 1, false, 0.2, Math.PI * 1.85);
  const padMat = new THREE.MeshStandardMaterial({ color: 0x2f6b32, roughness: 0.75 });
  const pad = new THREE.Mesh(padGeom, padMat);
  group.add(pad);

  const petalGeom = new THREE.ConeGeometry(0.08 * scale, 0.22 * scale, 5);
  petalGeom.translate(0, 0.09 * scale, 0);
  const petalMat = new THREE.MeshStandardMaterial({
    color: 0xf4a8c4,
    emissive: 0x260813,
    roughness: 0.45
  });

  for (let ring = 0; ring < 2; ring++) {
    const n = ring === 0 ? 7 : 5;
    const tilt = ring === 0 ? 0.95 : 0.48;
    for (let i = 0; i < n; i++) {
      const p = new THREE.Mesh(petalGeom, petalMat);
      const a = (i / n) * Math.PI * 2 + ring * 0.4;
      p.rotation.y = a;
      p.rotation.x = tilt;
      p.position.y = 0.02;
      group.add(p);
    }
  }

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.06 * scale, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xf6c945, roughness: 0.5 })
  );
  core.position.y = 0.06 * scale;
  group.add(core);
  return group;
}

/**
 * Creates the sacred forest Kund surface, stone Ghat steps, waterfall cascade + mist,
 * floating lotus blossoms, and expanding Snana water ripple rings.
 */
export function createWaterSystem(scene, textures) {
  const group = new THREE.Group();
  group.name = 'SacredKund';

  // Kund water plane
  const waterNormalA = textures.waterNormal;
  const waterNormalB = textures.waterNormal.clone();
  waterNormalB.needsUpdate = true;
  waterNormalB.repeat.set(6, 6);

  const waterGeom = new THREE.CircleGeometry(LANDMARKS.kundCenter.radius + 3.2, 48);
  waterGeom.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x235f63,
    normalMap: waterNormalA,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.14,
    metalness: 0.35,
    transparent: true,
    opacity: 0.86
  });
  const waterMesh = new THREE.Mesh(waterGeom, waterMat);
  waterMesh.position.set(LANDMARKS.kundCenter.x, WATER_LEVEL, LANDMARKS.kundCenter.z);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // Stone Ghat steps descending into west bank of the Kund
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stone.map,
    normalMap: textures.stone.normalMap,
    roughness: 0.88
  });
  const ghatGroup = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.36, 5.2), stoneMat);
    step.position.set(
      LANDMARKS.ghatSpot.x - 2.3 + i * 0.72,
      1.75 - i * 0.28,
      LANDMARKS.ghatSpot.z
    );
    step.castShadow = true;
    step.receiveShadow = true;
    ghatGroup.add(step);
  }
  // Small carved Ghat pillar marker
  const ghatPost = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 1.4, 8), stoneMat);
  ghatPost.position.set(LANDMARKS.ghatSpot.x - 2.3, 2.35, LANDMARKS.ghatSpot.z - 2.7);
  ghatPost.castShadow = true;
  ghatGroup.add(ghatPost);
  group.add(ghatGroup);

  // Waterfall sheet descending from cliff into the Kund
  const wfGeom = new THREE.PlaneGeometry(4.4, 10.6, 12, 20);
  const wfPos = wfGeom.attributes.position;
  for (let i = 0; i < wfPos.count; i++) {
    const yNorm = Math.max(0, 0.5 - wfPos.getY(i) / 10.6); // 0 top .. 1 bottom
    const curveZ = Math.pow(yNorm, 1.45) * 3.1;
    wfPos.setZ(i, curveZ);
  }
  wfGeom.computeVertexNormals();
  const wfMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: WATERFALL_VERT,
    fragmentShader: WATERFALL_FRAG,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const wfMesh = new THREE.Mesh(wfGeom, wfMat);
  wfMesh.position.set(LANDMARKS.waterfall.x - 1.5, 5.7, LANDMARKS.waterfall.z + 1.5);
  wfMesh.rotation.y = -Math.PI * 0.75;
  group.add(wfMesh);

  // Waterfall mist particles at pool impact
  const mistCount = 90;
  const mistGeom = new THREE.BufferGeometry();
  const mistPos = new Float32Array(mistCount * 3);
  const mistData = [];
  const rng = createRng(909);
  for (let i = 0; i < mistCount; i++) {
    const a = rng() * Math.PI * 2;
    const r = rng() * 3.2;
    const x = LANDMARKS.waterfall.x - 3.6 + Math.cos(a) * r;
    const z = LANDMARKS.waterfall.z + 3.6 + Math.sin(a) * r;
    const y = WATER_LEVEL + rng() * 2.2;
    mistPos[i * 3] = x;
    mistPos[i * 3 + 1] = y;
    mistPos[i * 3 + 2] = z;
    mistData.push({ baseX: x, baseZ: z, speed: 0.7 + rng() * 0.9, phase: rng() * 5 });
  }
  mistGeom.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
  const mistMat = new THREE.PointsMaterial({
    color: 0xd9f0f4,
    size: 0.85,
    transparent: true,
    opacity: 0.34,
    depthWrite: false
  });
  const mistPoints = new THREE.Points(mistGeom, mistMat);
  group.add(mistPoints);

  // Lotuses floating on the Kund
  const lotuses = [];
  for (let i = 0; i < 16; i++) {
    const a = rng() * Math.PI * 2;
    const r = 2.5 + rng() * (LANDMARKS.kundCenter.radius - 4.2);
    const lx = LANDMARKS.kundCenter.x + Math.cos(a) * r;
    const lz = LANDMARKS.kundCenter.z + Math.sin(a) * r;
    const lotus = createLotusMesh(0.85 + rng() * 0.45);
    lotus.position.set(lx, WATER_LEVEL + 0.02, lz);
    lotus.rotation.y = rng() * Math.PI * 2;
    group.add(lotus);
    lotuses.push({ mesh: lotus, phase: rng() * Math.PI * 2 });
  }

  // Floating evening Diyas on the Kund surface
  const kundDiyas = [];
  const diyaBowlMat = new THREE.MeshStandardMaterial({ color: 0xa65f32, roughness: 0.85 });
  const diyaFlameMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.4, 1.45, 0.35),
    toneMapped: false
  });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.35;
    const r = 3.6 + (i % 3) * 2.1;
    const dx = LANDMARKS.kundCenter.x + Math.cos(a) * r;
    const dz = LANDMARKS.kundCenter.z + Math.sin(a) * r;
    const dGroup = new THREE.Group();
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.09, 0.08, 8), diyaBowlMat);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 6), diyaFlameMat);
    fl.position.y = 0.11;
    dGroup.add(bowl, fl);
    dGroup.position.set(dx, WATER_LEVEL + 0.03, dz);
    dGroup.visible = false;
    group.add(dGroup);
    kundDiyas.push({ mesh: dGroup, flame: fl, phase: i * 1.1 });
  }

  // Snana ripple ring mesh
  const rippleGeom = new THREE.RingGeometry(0.35, 0.55, 32);
  rippleGeom.rotateX(-Math.PI / 2);
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xcff5ff,
    transparent: true,
    opacity: 0,
    depthWrite: false
  });
  const rippleRing = new THREE.Mesh(rippleGeom, rippleMat);
  rippleRing.position.y = WATER_LEVEL + 0.03;
  group.add(rippleRing);

  let rippleTimer = -1;

  scene.add(group);

  return {
    group,
    triggerSnanaRipple(x, z) {
      rippleRing.position.set(x, WATER_LEVEL + 0.04, z);
      rippleTimer = 0;
    },
    update(delta, elapsedTime, nightFactor = 0) {
      waterNormalA.offset.set(elapsedTime * 0.018, elapsedTime * 0.012);
      wfMat.uniforms.uTime.value = elapsedTime;

      const showDiyas = nightFactor > 0.2;
      for (const kd of kundDiyas) {
        kd.mesh.visible = showDiyas;
        if (showDiyas) {
          kd.mesh.position.y = WATER_LEVEL + 0.03 + Math.sin(elapsedTime * 1.5 + kd.phase) * 0.018;
          kd.flame.scale.set(1, 0.88 + Math.sin(elapsedTime * 13 + kd.phase) * 0.14, 1);
        }
      }

      const posAttr = mistGeom.attributes.position;
      for (let i = 0; i < mistCount; i++) {
        const md = mistData[i];
        const yCycle = ((elapsedTime * md.speed + md.phase) % 2.4);
        posAttr.setY(i, WATER_LEVEL + 0.1 + yCycle);
      }
      posAttr.needsUpdate = true;

      for (const l of lotuses) {
        l.mesh.position.y = WATER_LEVEL + 0.02 + Math.sin(elapsedTime * 1.4 + l.phase) * 0.015;
        l.mesh.rotation.z = Math.sin(elapsedTime * 0.9 + l.phase) * 0.04;
      }

      if (rippleTimer >= 0) {
        rippleTimer += delta;
        const t = rippleTimer / 1.8;
        if (t >= 1) {
          rippleTimer = -1;
          rippleMat.opacity = 0;
        } else {
          const s = 1 + t * 5.2;
          rippleRing.scale.set(s, 1, s);
          rippleMat.opacity = (1 - t) * 0.72;
        }
      }
    }
  };
}

