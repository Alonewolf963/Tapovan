import * as THREE from 'three';
import { LANDMARKS, WORLD_RADIUS } from '../config/constants.js';
import { createRng, noise2D, noise3D } from '../math/noise.js';
import { safeMergeGeometries } from './geomUtils.js';
import { getPathDistance, getTerrainHeight, getSurfaceWeights } from './terrainMath.js';

/**
 * Injects gentle world-space wind sway into a MeshStandardMaterial via onBeforeCompile.
 */
function attachWindShader(material, windUniforms, strength = 0.2, heightPivot = 0.0) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.vertexShader =
      `uniform float uTime;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        vec3 transformed = vec3(position);
        #ifdef USE_INSTANCING
          vec4 wPos = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #else
          vec4 wPos = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #endif
        float hFac = max(0.0, position.y - ${heightPivot.toFixed(2)});
        float wave = sin(uTime * 1.65 + wPos.x * 0.28 + wPos.z * 0.24);
        float gust = cos(uTime * 0.9 + wPos.x * 0.14 - wPos.z * 0.19);
        transformed.x += wave * ${strength.toFixed(3)} * hFac * hFac;
        transformed.z += gust * ${(strength * 0.55).toFixed(3)} * hFac * hFac;
        `
      );
  };
}

function buildSalBlueprints() {
  const trunkParts = [];
  const trunk = new THREE.CylinderGeometry(0.18, 0.36, 5.8, 7, 3);
  trunk.translate(0, 2.9, 0);
  trunkParts.push(trunk);

  const b1 = new THREE.CylinderGeometry(0.08, 0.14, 2.1, 6);
  b1.rotateZ(0.55);
  b1.translate(-0.75, 4.9, 0.1);
  trunkParts.push(b1);

  const b2 = new THREE.CylinderGeometry(0.07, 0.13, 1.9, 6);
  b2.rotateZ(-0.5);
  b2.rotateX(0.35);
  b2.translate(0.7, 5.1, -0.2);
  trunkParts.push(b2);

  const crownParts = [];
  const lobes = [
    { x: 0, y: 6.4, z: 0, rx: 2.3, ry: 1.75, rz: 2.3 },
    { x: -1.1, y: 5.5, z: 0.45, rx: 1.45, ry: 1.25, rz: 1.45 },
    { x: 1.05, y: 5.7, z: -0.4, rx: 1.5, ry: 1.25, rz: 1.5 },
    { x: 0.15, y: 7.7, z: 0.2, rx: 1.55, ry: 1.35, rz: 1.55 }
  ];
  for (const l of lobes) {
    const g = new THREE.IcosahedronGeometry(1, 1);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n = 1 + noise3D(vx * 1.9 + l.x, vy * 1.9 + l.y, vz * 1.9 + l.z) * 0.18;
      pos.setXYZ(i, vx * l.rx * n + l.x, vy * l.ry * n + l.y, vz * l.rz * n + l.z);
    }
    g.computeVertexNormals();
    crownParts.push(g);
  }

  return {
    trunkGeom: safeMergeGeometries(trunkParts),
    crownGeom: safeMergeGeometries(crownParts)
  };
}

function buildBilvaBlueprints() {
  const trunkParts = [];
  const mainTrunk = new THREE.CylinderGeometry(0.16, 0.3, 3.6, 7);
  mainTrunk.translate(0, 1.8, 0);
  trunkParts.push(mainTrunk);

  const forkA = new THREE.CylinderGeometry(0.09, 0.15, 2.2, 6);
  forkA.rotateZ(0.45);
  forkA.translate(-0.6, 3.7, 0.2);
  trunkParts.push(forkA);

  const forkB = new THREE.CylinderGeometry(0.09, 0.15, 2.3, 6);
  forkB.rotateZ(-0.42);
  forkB.rotateX(-0.25);
  forkB.translate(0.55, 3.8, -0.2);
  trunkParts.push(forkB);

  const crownParts = [];
  const puffs = [
    { x: -0.9, y: 4.9, z: 0.3, r: 1.45 },
    { x: 0.9, y: 5.0, z: -0.25, r: 1.5 },
    { x: 0, y: 5.75, z: 0.1, r: 1.65 }
  ];
  for (const p of puffs) {
    const g = new THREE.IcosahedronGeometry(p.r, 1);
    g.scale(1.15, 0.78, 1.15);
    g.translate(p.x, p.y, p.z);
    crownParts.push(g);
  }
  return {
    trunkGeom: safeMergeGeometries(trunkParts),
    crownGeom: safeMergeGeometries(crownParts)
  };
}

function buildBambooBlueprints() {
  const stalkParts = [];
  const leafParts = [];
  const offsets = [
    [0, 0, 0.05],
    [0.32, 0.18, -0.06],
    [-0.28, 0.24, 0.07],
    [0.12, -0.32, -0.04]
  ];
  for (const [ox, oz, tilt] of offsets) {
    const h = 6.2 + Math.abs(ox) * 3.0;
    const stalk = new THREE.CylinderGeometry(0.055, 0.08, h, 5);
    stalk.rotateZ(tilt);
    stalk.translate(ox, h * 0.5, oz);
    stalkParts.push(stalk);

    const tuft = new THREE.ConeGeometry(0.95, 2.2, 5);
    tuft.translate(ox - tilt * 1.4, h - 0.5, oz);
    leafParts.push(tuft);
  }
  return {
    stalkGeom: safeMergeGeometries(stalkParts),
    leafGeom: safeMergeGeometries(leafParts)
  };
}

function buildSacredBanyan(textures, windUniforms, spatialHash) {
  const bx = LANDMARKS.banyanGrove.x;
  const bz = LANDMARKS.banyanGrove.z;
  const baseY = getTerrainHeight(bx, bz);
  const group = new THREE.Group();
  group.position.set(bx, baseY, bz);

  // Carved stone meditation dais under the Banyan
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stone.map,
    normalMap: textures.stone.normalMap,
    roughness: 0.85
  });
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(3.35, 3.6, 0.45, 8), stoneMat);
  dais.position.y = 0.22;
  dais.receiveShadow = true;
  dais.castShadow = true;
  group.add(dais);

  // Kusha woven meditation mat offset slightly south of trunk
  const matMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.05, 0.85),
    new THREE.MeshStandardMaterial({ color: 0xb88b4a, roughness: 0.92 })
  );
  matMesh.position.set(0, 0.47, 1.9);
  matMesh.receiveShadow = true;
  group.add(matMesh);

  // Gnarled Banyan trunks, branches & hanging prop roots
  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.bark.map,
    normalMap: textures.bark.normalMap,
    color: 0x8b735a,
    roughness: 0.92
  });
  const woodParts = [];
  const mainTrunk = new THREE.CylinderGeometry(0.72, 1.15, 5.4, 9);
  mainTrunk.translate(0, 2.9, -0.35);
  woodParts.push(mainTrunk);

  const branchAngles = [0, 1.1, 2.2, 3.4, 4.7, 5.5];
  for (const a of branchAngles) {
    const limb = new THREE.CylinderGeometry(0.24, 0.45, 6.2, 7);
    limb.rotateZ(Math.PI * 0.34);
    limb.rotateY(a);
    limb.translate(Math.cos(a) * 2.5, 5.1, Math.sin(a) * 2.5 - 0.35);
    woodParts.push(limb);

    // Hanging aerial prop root
    const rootLen = 4.6;
    const root = new THREE.CylinderGeometry(0.05, 0.08, rootLen, 5);
    const rx = Math.cos(a) * 4.3;
    const rz = Math.sin(a) * 4.3 - 0.35;
    root.translate(rx, rootLen * 0.5 + 0.1, rz);
    woodParts.push(root);
    spatialHash.addCircleCollider(bx + rx, bz + rz, 0.22, 'banyan-root');
  }
  spatialHash.addCircleCollider(bx, bz - 0.35, 1.05, 'banyan-trunk');

  const woodMesh = new THREE.Mesh(safeMergeGeometries(woodParts), barkMat);
  woodMesh.castShadow = true;
  woodMesh.receiveShadow = true;
  group.add(woodMesh);

  // Broad majestic canopy
  const canopyParts = [];
  const mainCrown = new THREE.IcosahedronGeometry(5.6, 2);
  mainCrown.scale(1.35, 0.55, 1.35);
  mainCrown.translate(0, 7.6, -0.2);
  canopyParts.push(mainCrown);

  for (const a of branchAngles) {
    const sub = new THREE.IcosahedronGeometry(2.9, 1);
    sub.scale(1.2, 0.68, 1.2);
    sub.translate(Math.cos(a) * 4.3, 6.5, Math.sin(a) * 4.3 - 0.2);
    canopyParts.push(sub);
  }
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x2c6628,
    roughness: 0.84
  });
  attachWindShader(canopyMat, windUniforms, 0.012, 4.5);
  const canopyMesh = new THREE.Mesh(safeMergeGeometries(canopyParts), canopyMat);
  canopyMesh.castShadow = true;
  canopyMesh.receiveShadow = true;
  group.add(canopyMesh);

  return group;
}

function createBilvaOfferingCluster() {
  const group = new THREE.Group();
  const leafGeom = new THREE.SphereGeometry(0.14, 7, 6);
  leafGeom.scale(0.65, 0.16, 1.35);
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x52b847,
    emissive: 0x163812,
    roughness: 0.52
  });

  // Classic trifoliate 3-lobed Bilva Patra
  const angles = [0, -0.82, 0.82];
  for (let i = 0; i < 3; i++) {
    const l = new THREE.Mesh(leafGeom, leafMat);
    l.rotation.y = angles[i];
    l.position.set(Math.sin(angles[i]) * 0.16, 0.25, -Math.cos(angles[i]) * 0.18);
    group.add(l);
  }

  const glowRing = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.36, 16),
    new THREE.MeshBasicMaterial({
      color: 0x8ef06e,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide
    })
  );
  glowRing.rotation.x = -Math.PI / 2;
  glowRing.position.y = 0.04;
  group.add(glowRing);
  return group;
}

function createPushpaCluster(isWhiteDhatura) {
  const group = new THREE.Group();
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.05, 0.38, 5),
    new THREE.MeshStandardMaterial({ color: 0x2f6a28, roughness: 0.85 })
  );
  stem.position.y = 0.19;
  group.add(stem);

  const flowerMat = new THREE.MeshStandardMaterial({
    color: isWhiteDhatura ? 0xf7f5ea : 0xf4a328,
    emissive: isWhiteDhatura ? 0x242620 : 0x3b1a02,
    roughness: 0.48
  });

  const bloomPositions = [
    [0, 0.42, 0],
    [-0.14, 0.34, 0.1],
    [0.14, 0.35, -0.09]
  ];
  for (const [x, y, z] of bloomPositions) {
    const bloom = new THREE.Mesh(
      isWhiteDhatura
        ? new THREE.ConeGeometry(0.11, 0.22, 6, 1, true)
        : new THREE.DodecahedronGeometry(0.11, 0),
      flowerMat
    );
    if (isWhiteDhatura) {
      bloom.rotation.x = Math.PI;
      flowerMat.side = THREE.DoubleSide;
    }
    bloom.position.set(x, y, z);
    group.add(bloom);
  }
  return group;
}

function createDhoopResinCluster() {
  const group = new THREE.Group();
  const resinMat = new THREE.MeshStandardMaterial({
    color: 0xd98a2b,
    emissive: 0x5c2b05,
    roughness: 0.38
  });
  for (let i = 0; i < 3; i++) {
    const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11 - i * 0.02, 0), resinMat);
    chunk.position.set((i - 1) * 0.12, 0.1, (i % 2) * 0.08);
    group.add(chunk);
  }
  return group;
}

/**
 * Generates the large sacred Indian forest (Sal/Deodar, Bilva, Bamboo, Hero Banyan,
 * wind-swaying undergrowth grass, boulders, path diya lamps, and gatherable offerings).
 */
export function createForestSystem(scene, textures, spatialHash) {
  const forestGroup = new THREE.Group();
  forestGroup.name = 'TapovanForest';

  const windUniforms = { uTime: { value: 0 } };
  const rng = createRng(10877);

  // Materials
  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.bark.map,
    normalMap: textures.bark.normalMap,
    roughness: 0.92
  });
  const salLeafMat = new THREE.MeshStandardMaterial({
    color: 0x2e642b,
    roughness: 0.85
  });
  attachWindShader(salLeafMat, windUniforms, 0.018, 3.8);

  const bilvaLeafMat = new THREE.MeshStandardMaterial({
    color: 0x3d7d34,
    roughness: 0.8
  });
  attachWindShader(bilvaLeafMat, windUniforms, 0.022, 3.0);

  const bambooStalkMat = new THREE.MeshStandardMaterial({
    color: 0x6f8c3d,
    roughness: 0.65
  });
  const bambooLeafMat = new THREE.MeshStandardMaterial({
    color: 0x4b8736,
    roughness: 0.78
  });
  attachWindShader(bambooLeafMat, windUniforms, 0.032, 4.0);

  // Hero Sacred Vatavriksha Banyan
  forestGroup.add(buildSacredBanyan(textures, windUniforms, spatialHash));

  // Helper to check if a tree placement keeps clear of temple, paths, water, and shrines
  const canPlaceTree = (x, z, minPath = 3.6) => {
    if (Math.hypot(x, z) < 17.8) return false; // Temple clearing
    if (Math.hypot(x - LANDMARKS.kundCenter.x, z - LANDMARKS.kundCenter.z) < LANDMARKS.kundCenter.radius + 3.8) {
      return false; // Kund basin
    }
    if (Math.hypot(x - LANDMARKS.banyanGrove.x, z - LANDMARKS.banyanGrove.z) < 9.5) return false;
    if (Math.hypot(x - LANDMARKS.hilltopShrine.x, z - LANDMARKS.hilltopShrine.z) < 6.5) return false;
    if (getPathDistance(x, z) < minPath) return false;
    const { slope } = getSurfaceWeights(x, z, getTerrainHeight(x, z));
    if (slope > 0.72) return false;
    return true;
  };

  // 1. Sal / Deodar canopy forest
  const salTransforms = [];
  for (let i = 0; i < 1600 && salTransforms.length < 820; i++) {
    const angle = rng() * Math.PI * 2;
    const radius = 18 + Math.sqrt(rng()) * (WORLD_RADIUS - 18);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (!canPlaceTree(x, z, 3.6)) continue;

    const y = getTerrainHeight(x, z) - 0.15;
    const scale = 0.8 + rng() * 0.75;
    salTransforms.push({ x, y, z, scale, rotY: rng() * Math.PI * 2, shade: 0.8 + rng() * 0.35 });
    spatialHash.addCircleCollider(x, z, 0.38 * scale, 'sal-tree');
  }

  const salBP = buildSalBlueprints();
  const salTrunks = new THREE.InstancedMesh(salBP.trunkGeom, barkMat, salTransforms.length);
  const salCrowns = new THREE.InstancedMesh(salBP.crownGeom, salLeafMat, salTransforms.length);
  salTrunks.castShadow = true;
  salTrunks.receiveShadow = true;
  salCrowns.castShadow = true;
  salCrowns.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  salTransforms.forEach((t, idx) => {
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(0, t.rotY, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    salTrunks.setMatrixAt(idx, dummy.matrix);
    salCrowns.setMatrixAt(idx, dummy.matrix);
    tint.setRGB(t.shade * 0.9, t.shade, t.shade * 0.88);
    salCrowns.setColorAt(idx, tint);
  });
  salTrunks.instanceMatrix.needsUpdate = true;
  salCrowns.instanceMatrix.needsUpdate = true;
  if (salCrowns.instanceColor) salCrowns.instanceColor.needsUpdate = true;
  forestGroup.add(salTrunks, salCrowns);

  // 2. Sacred Bilva trees (including two curated Sthala Vriksha beside courtyard)
  const bilvaTransforms = [
    { x: -13.5, z: 8.5, scale: 1.08, rotY: 0.5 },
    { x: 13.8, z: 9.2, scale: 1.05, rotY: 2.1 }
  ];
  for (const b of bilvaTransforms) {
    b.y = getTerrainHeight(b.x, b.z) - 0.1;
    spatialHash.addCircleCollider(b.x, b.z, 0.36, 'bilva-tree');
  }
  for (let i = 0; i < 450 && bilvaTransforms.length < 105; i++) {
    const angle = rng() * Math.PI * 2;
    const radius = 19 + rng() * 92;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (!canPlaceTree(x, z, 3.8)) continue;
    const y = getTerrainHeight(x, z) - 0.1;
    const scale = 0.85 + rng() * 0.45;
    bilvaTransforms.push({ x, y, z, scale, rotY: rng() * Math.PI * 2 });
    spatialHash.addCircleCollider(x, z, 0.34 * scale, 'bilva-tree');
  }

  const bilvaBP = buildBilvaBlueprints();
  const bilvaTrunks = new THREE.InstancedMesh(bilvaBP.trunkGeom, barkMat, bilvaTransforms.length);
  const bilvaCrowns = new THREE.InstancedMesh(bilvaBP.crownGeom, bilvaLeafMat, bilvaTransforms.length);
  bilvaTrunks.castShadow = true;
  bilvaCrowns.castShadow = true;
  bilvaCrowns.receiveShadow = true;
  bilvaTransforms.forEach((t, idx) => {
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(0, t.rotY, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    bilvaTrunks.setMatrixAt(idx, dummy.matrix);
    bilvaCrowns.setMatrixAt(idx, dummy.matrix);
  });
  bilvaTrunks.instanceMatrix.needsUpdate = true;
  bilvaCrowns.instanceMatrix.needsUpdate = true;
  forestGroup.add(bilvaTrunks, bilvaCrowns);

  // 3. Bamboo clumps especially near Kund & east valleys
  const bambooTransforms = [];
  for (let i = 0; i < 360 && bambooTransforms.length < 150; i++) {
    const angle = rng() * Math.PI * 2;
    const radius = 20 + rng() * 88;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (!canPlaceTree(x, z, 3.4)) continue;
    bambooTransforms.push({
      x,
      y: getTerrainHeight(x, z) - 0.1,
      z,
      scale: 0.78 + rng() * 0.48,
      rotY: rng() * Math.PI * 2
    });
    spatialHash.addCircleCollider(x, z, 0.45, 'bamboo');
  }
  const bambooBP = buildBambooBlueprints();
  const bambooStalks = new THREE.InstancedMesh(bambooBP.stalkGeom, bambooStalkMat, bambooTransforms.length);
  const bambooLeaves = new THREE.InstancedMesh(bambooBP.leafGeom, bambooLeafMat, bambooTransforms.length);
  bambooStalks.castShadow = true;
  bambooLeaves.castShadow = true;
  bambooTransforms.forEach((t, idx) => {
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(0, t.rotY, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    bambooStalks.setMatrixAt(idx, dummy.matrix);
    bambooLeaves.setMatrixAt(idx, dummy.matrix);
  });
  bambooStalks.instanceMatrix.needsUpdate = true;
  bambooLeaves.instanceMatrix.needsUpdate = true;
  forestGroup.add(bambooStalks, bambooLeaves);

  // 4. Moss-covered Forest Boulders
  const rockGeom = new THREE.IcosahedronGeometry(1.0, 1);
  const rPos = rockGeom.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const vx = rPos.getX(i);
    const vy = rPos.getY(i);
    const vz = rPos.getZ(i);
    const n = 1 + noise3D(vx * 2.1, vy * 2.1, vz * 2.1) * 0.25;
    rPos.setXYZ(i, vx * n, vy * n * 0.72, vz * n);
  }
  rockGeom.computeVertexNormals();
  const rockMat = new THREE.MeshStandardMaterial({
    normalMap: textures.ground.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: 0x5c6455,
    roughness: 0.93
  });
  const rockTransforms = [];
  for (let i = 0; i < 420 && rockTransforms.length < 220; i++) {
    const angle = rng() * Math.PI * 2;
    const radius = 21 + rng() * 115;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (getPathDistance(x, z) < 4.5) continue;
    if (Math.hypot(x - LANDMARKS.kundCenter.x, z - LANDMARKS.kundCenter.z) < LANDMARKS.kundCenter.radius - 0.5) continue;
    const scale = 0.65 + rng() * 1.6;
    rockTransforms.push({
      x,
      y: getTerrainHeight(x, z) + scale * 0.2,
      z,
      scale,
      rotY: rng() * Math.PI * 2
    });
    if (scale > 0.95) {
      spatialHash.addCircleCollider(x, z, scale * 0.78, 'boulder');
    }
  }
  const rocksInst = new THREE.InstancedMesh(rockGeom, rockMat, rockTransforms.length);
  rocksInst.castShadow = true;
  rocksInst.receiveShadow = true;
  rockTransforms.forEach((t, idx) => {
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(0, t.rotY, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    rocksInst.setMatrixAt(idx, dummy.matrix);
  });
  rocksInst.instanceMatrix.needsUpdate = true;
  forestGroup.add(rocksInst);

  // 5. Wind-Swaying Forest Grass Tufts (single InstancedMesh)
  const grassBlade = new THREE.ConeGeometry(0.05, 0.65, 3, 2);
  grassBlade.translate(0, 0.32, 0);
  const gLeft = grassBlade.clone();
  gLeft.rotateZ(0.28);
  gLeft.translate(-0.08, 0, 0.04);
  const gRight = grassBlade.clone();
  gRight.rotateZ(-0.26);
  gRight.translate(0.08, 0, -0.04);
  const grassTuftGeom = safeMergeGeometries([grassBlade, gLeft, gRight]);
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x4b7b32,
    roughness: 0.88,
    side: THREE.DoubleSide
  });
  attachWindShader(grassMat, windUniforms, 0.24, 0.0);

  const grassTransforms = [];
  for (let i = 0; i < 7500 && grassTransforms.length < 3800; i++) {
    const angle = rng() * Math.PI * 2;
    const radius = 17.5 + Math.sqrt(rng()) * 105;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (getPathDistance(x, z) < 2.2) continue;
    const y = getTerrainHeight(x, z);
    if (y < 0.7) continue; // Not underwater
    grassTransforms.push({ x, y, z, scale: 0.65 + rng() * 0.85, rotY: rng() * Math.PI * 2 });
  }
  const grassInst = new THREE.InstancedMesh(grassTuftGeom, grassMat, grassTransforms.length);
  grassTransforms.forEach((t, idx) => {
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(0, t.rotY, 0);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    grassInst.setMatrixAt(idx, dummy.matrix);
  });
  grassInst.instanceMatrix.needsUpdate = true;
  forestGroup.add(grassInst);

  // 6. Gatherable Sacred Offerings (Bilva Patra, Pushpa flowers, Dhoop resin)
  const collectibles = [];
  const registerOffering = (kind, label, x, z, meshFactory, onCollect) => {
    const y = getTerrainHeight(x, z);
    const mesh = meshFactory();
    mesh.position.set(x, y, z);
    forestGroup.add(mesh);

    const item = {
      id: `${kind}-${collectibles.length}`,
      kind,
      label,
      x,
      y,
      z,
      radius: 2.3,
      mesh,
      respawnTimer: 0,
      enabled: () => mesh.visible,
      onInteract(store, audio) {
        mesh.visible = false;
        item.respawnTimer = 28; // Gentle forest replenishment
        onCollect(store, audio);
      }
    };
    collectibles.push(item);
    spatialHash.addInteractable(item);
  };

  // Curated Bilva Patra spots near the two courtyard Bilva trees + forest groves
  const bilvaSpots = [
    [-12.2, 9.8], [12.6, 10.2], [-15.2, 6.2], [15.4, 7.0],
    [18.5, -3.5], [14.0, -12.0], [-18.5, 13.5], [-24.0, 24.0],
    [26.0, 12.0], [-14.0, -16.0], [-30.0, -12.0], [8.0, 24.0]
  ];
  for (const [bx, bz] of bilvaSpots) {
    registerOffering('bilva', 'Gather Bilva Patra', bx, bz, createBilvaOfferingCluster, (store, audio) => {
      store.state.inventory.bilvaCount += 3;
      store.addShraddha(3);
      audio?.playGatherChime();
      store.showToast('Gathered 3 Bilva Patra', 'Sacred trifoliate leaves for Lord Shiva');
      store.emit('inventory');
    });
  }

  // Pushpa (Dhatura & Marigold) around Kund, paths & glades
  const flowerSpots = [
    [17.5, -13.5, true], [23.2, -23.0, false], [19.0, -22.0, true],
    [-11.5, 16.5, false], [11.5, 16.5, true], [-22.0, 15.0, true],
    [-33.0, 22.0, false], [28.0, -4.0, true], [-28.0, -24.0, false],
    [12.0, -24.0, true], [-6.5, 27.5, false], [6.5, 27.5, true]
  ];
  for (const [fx, fz, isWhite] of flowerSpots) {
    registerOffering(
      'pushpa',
      isWhite ? 'Gather Dhatura Pushpa' : 'Gather Marigold Pushpa',
      fx,
      fz,
      () => createPushpaCluster(isWhite),
      (store, audio) => {
        store.state.inventory.pushpaCount += 2;
        store.addShraddha(3);
        audio?.playGatherChime();
        store.showToast('Gathered Sacred Pushpa', 'Fresh forest blossoms for Archana');
        store.emit('inventory');
      }
    );
  }

  // Dhoop resin near Banyan and elder trees
  const dhoopSpots = [
    [-25.5, 15.0], [-31.5, 16.5], [16.5, 14.5], [-19.5, -14.0],
    [-36.5, -30.5], [30.0, 16.0]
  ];
  for (const [dx, dz] of dhoopSpots) {
    registerOffering('dhoop', 'Gather Forest Dhoop Resin', dx, dz, createDhoopResinCluster, (store, audio) => {
      store.state.inventory.dhoopCount += 1;
      store.addShraddha(3);
      audio?.playGatherChime();
      store.showToast('Gathered Natural Dhoop', 'Fragrant resin for temple incense');
      store.emit('inventory');
    });
  }

  // 7. Stone Path Deepa Posts (light up automatically at dusk/night) + Landmark Night Lamps
  const pathLanterns = [];
  const lanternCoords = [
    [-4.2, 16.5], [4.2, 16.5], [-4.2, 24.5], [4.2, 24.5],
    [14.2, -2.5], [18.2, -13.5], [LANDMARKS.ghatSpot.x - 2.3, LANDMARKS.ghatSpot.z + 2.7],
    [-15.0, 6.0], [-23.5, 14.5], [LANDMARKS.banyanGrove.x - 2.2, LANDMARKS.banyanGrove.z + 2.6]
  ];
  const postMat = new THREE.MeshStandardMaterial({
    map: textures.stone.map,
    normalMap: textures.stone.normalMap,
    roughness: 0.88
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.2, 1.35, 0.3),
    toneMapped: false
  });
  for (const [lx, lz] of lanternCoords) {
    const ly = getTerrainHeight(lx, lz);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.35, 6), postMat);
    post.position.set(lx, ly + 0.65, lz);
    post.castShadow = true;
    forestGroup.add(post);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 6), flameMat.clone());
    flame.position.set(lx, ly + 1.42, lz);
    flame.visible = false;
    forestGroup.add(flame);
    pathLanterns.push(flame);
    spatialHash.addCircleCollider(lx, lz, 0.28, 'lantern-post');
  }

  const kundGhatLight = new THREE.PointLight(0xffb454, 0, 22, 1.35);
  kundGhatLight.position.set(LANDMARKS.ghatSpot.x - 0.5, 4.1, LANDMARKS.ghatSpot.z);
  forestGroup.add(kundGhatLight);

  const banyanDaisLight = new THREE.PointLight(0xffad4a, 0, 19, 1.35);
  banyanDaisLight.position.set(LANDMARKS.banyanGrove.x, 4.6, LANDMARKS.banyanGrove.z + 1.6);
  forestGroup.add(banyanDaisLight);

  // 8. Drifting Golden-Green Falling Forest Leaves
  const leafParticleCount = 160;
  const leafPGeom = new THREE.BufferGeometry();
  const leafPPos = new Float32Array(leafParticleCount * 3);
  const leafData = [];
  for (let i = 0; i < leafParticleCount; i++) {
    const x = (rng() - 0.5) * 90;
    const z = (rng() - 0.5) * 90;
    const y = getTerrainHeight(x, z) + 2 + rng() * 8;
    leafPPos[i * 3] = x;
    leafPPos[i * 3 + 1] = y;
    leafPPos[i * 3 + 2] = z;
    leafData.push({ baseX: x, baseZ: z, minY: getTerrainHeight(x, z) + 0.2, phase: rng() * 6.28, speed: 0.35 + rng() * 0.4 });
  }
  leafPGeom.setAttribute('position', new THREE.BufferAttribute(leafPPos, 3));
  const fallingLeaves = new THREE.Points(
    leafPGeom,
    new THREE.PointsMaterial({ color: 0xa4c95e, size: 0.19, transparent: true, opacity: 0.72 })
  );
  forestGroup.add(fallingLeaves);

  scene.add(forestGroup);

  return {
    forestGroup,
    update(delta, elapsedTime, nightFactor) {
      windUniforms.uTime.value = elapsedTime;

      for (const item of collectibles) {
        if (!item.mesh.visible) {
          item.respawnTimer -= delta;
          if (item.respawnTimer <= 0) {
            item.mesh.visible = true;
          }
        } else {
          item.mesh.rotation.y = elapsedTime * 0.5 + item.x;
        }
      }

      const showLanterns = nightFactor > 0.22;
      for (let i = 0; i < pathLanterns.length; i++) {
        const fl = pathLanterns[i];
        fl.visible = showLanterns;
        if (showLanterns) {
          const flick = 0.85 + Math.sin(elapsedTime * 11 + i * 1.9) * 0.15;
          fl.scale.set(1, flick, 1);
        }
      }
      const landmarkLightIntensity = showLanterns ? 3.2 * Math.min(1, nightFactor * 1.3) : 0;
      kundGhatLight.intensity = landmarkLightIntensity;
      banyanDaisLight.intensity = landmarkLightIntensity * 0.9;

      const lp = leafPGeom.attributes.position;
      for (let i = 0; i < leafParticleCount; i++) {
        const d = leafData[i];
        let y = lp.getY(i) - delta * d.speed;
        if (y < d.minY) y = d.minY + 8.5;
        lp.setXYZ(
          i,
          d.baseX + Math.sin(elapsedTime * 0.7 + d.phase) * 0.9,
          y,
          d.baseZ + Math.cos(elapsedTime * 0.6 + d.phase) * 0.9
        );
      }
      lp.needsUpdate = true;
    }
  };
}

