import * as THREE from 'three';
import { JAGATI_TOP_Y, LANDMARKS, TEMPLE_GROUND_Y } from '../config/constants.js';
import { safeMergeGeometries } from './geomUtils.js';

function createPillarGeometry(height = 3.4, radius = 0.26) {
  const parts = [];
  const base = new THREE.BoxGeometry(radius * 2.5, 0.32, radius * 2.5);
  base.translate(0, 0.16, 0);
  parts.push(base);

  const plinth = new THREE.BoxGeometry(radius * 2.1, 0.22, radius * 2.1);
  plinth.translate(0, 0.43, 0);
  parts.push(plinth);

  const shaft = new THREE.CylinderGeometry(radius * 0.85, radius, height - 1.0, 8);
  shaft.translate(0, 0.54 + (height - 1.0) * 0.5, 0);
  parts.push(shaft);

  const capital = new THREE.BoxGeometry(radius * 2.4, 0.24, radius * 2.4);
  capital.translate(0, height - 0.34, 0);
  parts.push(capital);

  const bracket = new THREE.BoxGeometry(radius * 3.0, 0.2, radius * 3.0);
  bracket.translate(0, height - 0.1, 0);
  parts.push(bracket);

  return safeMergeGeometries(parts);
}

function createNandiMesh(basaltMat, brassMat) {
  const group = new THREE.Group();
  const bodyParts = [];

  // Seated pedestal base
  const ped = new THREE.BoxGeometry(1.45, 0.28, 2.25);
  ped.translate(0, 0.14, 0);
  bodyParts.push(ped);

  // Sculpted reclining torso
  const torso = new THREE.SphereGeometry(0.62, 16, 14);
  torso.scale(0.88, 0.82, 1.48);
  torso.translate(0, 0.68, 0.05);
  bodyParts.push(torso);

  // Sacred hump (Kakud)
  const hump = new THREE.SphereGeometry(0.32, 12, 10);
  hump.scale(0.8, 1.05, 0.9);
  hump.translate(0, 1.15, -0.35);
  bodyParts.push(hump);

  // Neck & proud head facing -Z toward Garbhagriha
  const neck = new THREE.CylinderGeometry(0.28, 0.42, 0.65, 10);
  neck.rotateX(0.35);
  neck.translate(0, 0.96, -0.78);
  bodyParts.push(neck);

  const head = new THREE.SphereGeometry(0.31, 14, 12);
  head.scale(0.85, 0.86, 1.38);
  head.rotateX(0.25);
  head.translate(0, 1.14, -1.08);
  bodyParts.push(head);

  // Folded legs tucked beneath
  for (const sx of [-0.42, 0.42]) {
    const frontLeg = new THREE.CylinderGeometry(0.12, 0.13, 0.72, 8);
    frontLeg.rotateX(Math.PI / 2);
    frontLeg.translate(sx, 0.36, -0.52);
    bodyParts.push(frontLeg);

    const hindLeg = new THREE.CylinderGeometry(0.14, 0.15, 0.76, 8);
    hindLeg.rotateX(Math.PI / 2);
    hindLeg.translate(sx, 0.38, 0.56);
    bodyParts.push(hindLeg);
  }

  // Ears
  for (const sx of [-0.26, 0.26]) {
    const ear = new THREE.ConeGeometry(0.08, 0.25, 6);
    ear.rotateZ(sx > 0 ? -1.1 : 1.1);
    ear.translate(sx, 1.19, -0.95);
    bodyParts.push(ear);
  }

  const nandiMesh = new THREE.Mesh(safeMergeGeometries(bodyParts), basaltMat);
  nandiMesh.castShadow = true;
  nandiMesh.receiveShadow = true;
  group.add(nandiMesh);

  // Curved horns & ceremonial garland
  const hornGeom = new THREE.ConeGeometry(0.055, 0.42, 8);
  for (const sx of [-0.15, 0.15]) {
    const horn = new THREE.Mesh(hornGeom, brassMat);
    horn.position.set(sx, 1.42, -1.04);
    horn.rotation.z = sx > 0 ? -0.35 : 0.35;
    horn.rotation.x = -0.35;
    horn.castShadow = true;
    group.add(horn);
  }

  const garland = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.055, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xe68422, roughness: 0.65 })
  );
  garland.position.set(0, 0.92, -0.74);
  garland.rotation.x = 0.85;
  group.add(garland);

  return group;
}

function createTrishulMesh(brassMat) {
  const parts = [];
  const staff = new THREE.CylinderGeometry(0.032, 0.038, 2.35, 8);
  staff.translate(0, 1.175, 0);
  parts.push(staff);

  const centerProng = new THREE.ConeGeometry(0.055, 0.58, 8);
  centerProng.translate(0, 2.55, 0);
  parts.push(centerProng);

  const crossCurve = new THREE.TorusGeometry(0.24, 0.025, 6, 14, Math.PI);
  crossCurve.rotateZ(Math.PI);
  crossCurve.translate(0, 2.38, 0);
  parts.push(crossCurve);

  for (const sx of [-0.24, 0.24]) {
    const tip = new THREE.ConeGeometry(0.038, 0.34, 7);
    tip.translate(sx, 2.53, 0);
    parts.push(tip);
  }

  // Damaru hourglass drum tied near upper shaft
  const damaruTop = new THREE.ConeGeometry(0.11, 0.14, 10);
  damaruTop.rotateX(Math.PI);
  damaruTop.translate(0.12, 1.92, 0);
  parts.push(damaruTop);
  const damaruBot = new THREE.ConeGeometry(0.11, 0.14, 10);
  damaruBot.translate(0.12, 1.79, 0);
  parts.push(damaruBot);

  const mesh = new THREE.Mesh(safeMergeGeometries(parts), brassMat);
  mesh.castShadow = true;
  return mesh;
}

function createDiyaUnit(brassMat) {
  const group = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.18, 10), brassMat);
  base.position.y = 0.09;
  group.add(base);

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.12, 0.12, 10), brassMat);
  bowl.position.y = 0.22;
  group.add(bowl);

  const flameMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.4, 1.45, 0.35),
    toneMapped: false
  });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.19, 8), flameMat);
  flame.position.y = 0.36;
  flame.visible = false;
  group.add(flame);

  return { group, flame };
}

/**
 * Procedurally constructs the Nagara-style Stone Shiva Temple, Nandi Mandapa,
 * hanging brass Ghanta bell, Garbhagriha sanctum with Shiva Lingam & dynamic ritual props,
 * plus the scenic Hilltop Trishul Shrine.
 */
export function createShivaTemple(scene, textures, spatialHash) {
  const templeGroup = new THREE.Group();
  templeGroup.name = 'ShivaTemple';

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stone.map,
    normalMap: textures.stone.normalMap,
    roughnessMap: textures.stone.roughnessMap,
    roughness: 0.9,
    metalness: 0.04
  });

  const darkStoneMat = new THREE.MeshStandardMaterial({
    map: textures.stone.map,
    normalMap: textures.stone.normalMap,
    color: 0xb2a594,
    roughness: 0.85
  });

  const lingamMat = new THREE.MeshStandardMaterial({
    map: textures.basalt.map,
    normalMap: textures.basalt.normalMap,
    color: 0x535863,
    roughness: 0.44,
    metalness: 0.16
  });

  const nandiBasaltMat = new THREE.MeshStandardMaterial({
    map: textures.basalt.map,
    normalMap: textures.basalt.normalMap,
    color: 0x5d626e,
    roughness: 0.44,
    metalness: 0.14
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9a441,
    roughness: 0.28,
    metalness: 0.86
  });

  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xb8663a,
    roughness: 0.35,
    metalness: 0.78
  });

  // 1. Jagati Platform & Entrance Stairs
  const jagatiParts = [];
  const mainDeck = new THREE.BoxGeometry(17.6, 0.75, 25.2);
  mainDeck.translate(0, TEMPLE_GROUND_Y + 0.225, 0);
  jagatiParts.push(mainDeck);

  // Lower trim molding
  const lowerTrim = new THREE.BoxGeometry(18.2, 0.3, 25.8);
  lowerTrim.translate(0, TEMPLE_GROUND_Y + 0.05, 0);
  jagatiParts.push(lowerTrim);

  // Front steps (+Z: z = 12.6 .. 15.6)
  for (let i = 0; i < 5; i++) {
    const step = new THREE.BoxGeometry(6.4, 0.14, 0.64);
    step.translate(0, TEMPLE_GROUND_Y + 0.07 + i * 0.12, 15.3 - i * 0.6);
    jagatiParts.push(step);
  }
  // Balustrade side walls on front stairs
  for (const sx of [-3.4, 3.4]) {
    const bal = new THREE.BoxGeometry(0.45, 0.72, 3.2);
    bal.translate(sx, TEMPLE_GROUND_Y + 0.36, 14.1);
    jagatiParts.push(bal);
    spatialHash.addBoxCollider(sx - 0.24, sx + 0.24, 12.5, 15.7, 'balustrade');
  }

  // East & West side stairs
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const s = new THREE.BoxGeometry(0.6, 0.15, 4.2);
      s.translate(dir * (10.85 - i * 0.58), TEMPLE_GROUND_Y + 0.08 + i * 0.135, 1.5);
      jagatiParts.push(s);
    }
  }

  const jagatiMesh = new THREE.Mesh(safeMergeGeometries(jagatiParts), stoneMat);
  jagatiMesh.receiveShadow = true;
  jagatiMesh.castShadow = true;
  templeGroup.add(jagatiMesh);

  // 2. Torana Entrance Pillars at front avenue
  const pillarGeom = createPillarGeometry(3.4, 0.26);
  for (const sx of [-3.5, 3.5]) {
    const tp = new THREE.Mesh(pillarGeom, stoneMat);
    tp.position.set(sx, TEMPLE_GROUND_Y, 16.4);
    tp.castShadow = true;
    tp.receiveShadow = true;
    templeGroup.add(tp);
    spatialHash.addCircleCollider(sx, 16.4, 0.35, 'torana-pillar');
  }

  // 3. Nandi Mandapa (z = 7.2)
  const nandiPillarGeom = createPillarGeometry(2.85, 0.22);
  const nandiPillars = [
    [-2.25, 5.0], [2.25, 5.0],
    [-2.25, 9.4], [2.25, 9.4]
  ];
  for (const [px, pz] of nandiPillars) {
    const p = new THREE.Mesh(nandiPillarGeom, stoneMat);
    p.position.set(px, JAGATI_TOP_Y, pz);
    p.castShadow = true;
    p.receiveShadow = true;
    templeGroup.add(p);
    spatialHash.addCircleCollider(px, pz, 0.3, 'nandi-pillar');
  }
  const nandiRoofParts = [];
  const nRoof1 = new THREE.BoxGeometry(5.5, 0.35, 5.4);
  nRoof1.translate(0, JAGATI_TOP_Y + 2.95, 7.2);
  nandiRoofParts.push(nRoof1);
  const nRoof2 = new THREE.ConeGeometry(3.5, 1.5, 4);
  nRoof2.rotateY(Math.PI / 4);
  nRoof2.translate(0, JAGATI_TOP_Y + 3.85, 7.2);
  nandiRoofParts.push(nRoof2);
  const nandiRoofMesh = new THREE.Mesh(safeMergeGeometries(nandiRoofParts), darkStoneMat);
  nandiRoofMesh.castShadow = true;
  templeGroup.add(nandiRoofMesh);

  const nandi = createNandiMesh(nandiBasaltMat, brassMat);
  nandi.position.set(0, JAGATI_TOP_Y, 7.2);
  templeGroup.add(nandi);
  spatialHash.addCircleCollider(0, 7.2, 0.98, 'nandi');

  // 4. Mandapa Pillared Hall (z = -2.6 .. +3.2)
  const mandapaPillars = [
    [-5.0, 3.2], [-2.5, 3.2], [2.5, 3.2], [5.0, 3.2],
    [-5.0, 0.2], [-2.5, 0.2], [2.5, 0.2], [5.0, 0.2],
    [-5.0, -2.6], [5.0, -2.6]
  ];
  for (const [px, pz] of mandapaPillars) {
    const p = new THREE.Mesh(pillarGeom, stoneMat);
    p.position.set(px, JAGATI_TOP_Y, pz);
    p.castShadow = true;
    p.receiveShadow = true;
    templeGroup.add(p);
    spatialHash.addCircleCollider(px, pz, 0.34, 'mandapa-pillar');
  }
  const mandapaRoofParts = [];
  const mSlab = new THREE.BoxGeometry(11.4, 0.42, 7.2);
  mSlab.translate(0, JAGATI_TOP_Y + 3.6, 0.2);
  mandapaRoofParts.push(mSlab);
  const mTier = new THREE.BoxGeometry(8.6, 0.55, 5.2);
  mTier.translate(0, JAGATI_TOP_Y + 4.08, 0.2);
  mandapaRoofParts.push(mTier);
  const mCap = new THREE.ConeGeometry(4.2, 1.7, 4);
  mCap.rotateY(Math.PI / 4);
  mCap.translate(0, JAGATI_TOP_Y + 5.15, 0.2);
  mandapaRoofParts.push(mCap);
  const mandapaRoof = new THREE.Mesh(safeMergeGeometries(mandapaRoofParts), darkStoneMat);
  mandapaRoof.castShadow = true;
  mandapaRoof.receiveShadow = true;
  templeGroup.add(mandapaRoof);

  // Hanging Brass Ghanta (Temple Bell) at Mandapa Entrance
  const ghantaPivot = new THREE.Group();
  ghantaPivot.position.set(0, LANDMARKS.ghanta.y, LANDMARKS.ghanta.z);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 6), brassMat);
  chain.position.y = -0.45;
  ghantaPivot.add(chain);

  const bellProfile = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.12, 0.04),
    new THREE.Vector2(0.16, -0.18),
    new THREE.Vector2(0.24, -0.44),
    new THREE.Vector2(0.32, -0.58),
    new THREE.Vector2(0.27, -0.61),
    new THREE.Vector2(0.19, -0.45)
  ];
  const bellGeom = new THREE.LatheGeometry(bellProfile, 16);
  const bellMesh = new THREE.Mesh(bellGeom, brassMat);
  bellMesh.position.y = -0.88;
  bellMesh.castShadow = true;
  ghantaPivot.add(bellMesh);

  const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), brassMat);
  clapper.position.y = -1.46;
  ghantaPivot.add(clapper);
  templeGroup.add(ghantaPivot);

  let ghantaAngle = 0;
  let ghantaVel = 0;

  // 5. Garbhagriha (Sanctum Sanctorum) Walls & Nagara Shikhara Spire
  const sanctumParts = [];
  const wallH = 3.8;
  const wallCenterY = JAGATI_TOP_Y + wallH * 0.5;

  // West wall (x = -3.5) & East wall (x = +3.5)
  const westWall = new THREE.BoxGeometry(0.8, wallH, 7.2);
  westWall.translate(-3.5, wallCenterY, -6.8);
  sanctumParts.push(westWall);
  spatialHash.addBoxCollider(-3.95, -3.05, -10.5, -3.1, 'sanctum-wall');

  const eastWall = new THREE.BoxGeometry(0.8, wallH, 7.2);
  eastWall.translate(3.5, wallCenterY, -6.8);
  sanctumParts.push(eastWall);
  spatialHash.addBoxCollider(3.05, 3.95, -10.5, -3.1, 'sanctum-wall');

  // North back wall (z = -10.0)
  const northWall = new THREE.BoxGeometry(7.8, wallH, 0.8);
  northWall.translate(0, wallCenterY, -10.0);
  sanctumParts.push(northWall);
  spatialHash.addBoxCollider(-3.95, 3.95, -10.45, -9.55, 'sanctum-wall');

  // South front wall with centered doorway (x in [-1.35, 1.35])
  const southLeft = new THREE.BoxGeometry(2.55, wallH, 0.8);
  southLeft.translate(-2.62, wallCenterY, -3.5);
  sanctumParts.push(southLeft);
  spatialHash.addBoxCollider(-3.95, -1.35, -3.95, -3.05, 'sanctum-wall');

  const southRight = new THREE.BoxGeometry(2.55, wallH, 0.8);
  southRight.translate(2.62, wallCenterY, -3.5);
  sanctumParts.push(southRight);
  spatialHash.addBoxCollider(1.35, 3.95, -3.95, -3.05, 'sanctum-wall');

  const lintel = new THREE.BoxGeometry(2.75, 1.0, 0.9);
  lintel.translate(0, JAGATI_TOP_Y + 3.3, -3.5);
  sanctumParts.push(lintel);

  // Sanctum stone ceiling cap
  const sanctumRoof = new THREE.BoxGeometry(8.2, 0.5, 7.8);
  sanctumRoof.translate(0, JAGATI_TOP_Y + wallH + 0.25, -6.8);
  sanctumParts.push(sanctumRoof);

  // Nagara Shikhara parabolic spire (11 sculpted stone tiers + cardinal Urusringa spirelets)
  const shikharaBaseY = JAGATI_TOP_Y + wallH + 0.5;
  const tiers = 11;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const width = 7.2 * Math.pow(1 - t * 0.72, 0.82);
    const tierH = 0.85;
    const tier = new THREE.BoxGeometry(width, tierH, width);
    tier.translate(0, shikharaBaseY + i * tierH + tierH * 0.5, -6.8);
    sanctumParts.push(tier);

    if (i > 0 && i < 6) {
      const subW = width * 0.35;
      for (const [ox, oz] of [[0, width * 0.45], [0, -width * 0.45], [width * 0.45, 0], [-width * 0.45, 0]]) {
        const uru = new THREE.BoxGeometry(subW, tierH * 0.9, subW);
        uru.translate(ox, shikharaBaseY + i * tierH + tierH * 0.45, -6.8 + oz);
        sanctumParts.push(uru);
      }
    }
  }

  // Ribbed Amalaka stone disc at top of Shikhara
  const amalakaY = shikharaBaseY + tiers * 0.85 + 0.3;
  const amalaka = new THREE.CylinderGeometry(1.55, 1.55, 0.55, 16);
  amalaka.translate(0, amalakaY, -6.8);
  sanctumParts.push(amalaka);

  const sanctumMesh = new THREE.Mesh(safeMergeGeometries(sanctumParts), darkStoneMat);
  sanctumMesh.castShadow = true;
  sanctumMesh.receiveShadow = true;
  templeGroup.add(sanctumMesh);

  // Golden Kalasha Finial crowning the Shikhara
  const kalashaProfile = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.55, 0.08),
    new THREE.Vector2(0.32, 0.4),
    new THREE.Vector2(0.62, 0.78),
    new THREE.Vector2(0.22, 1.15),
    new THREE.Vector2(0.08, 1.65),
    new THREE.Vector2(0.0, 1.85)
  ];
  const kalashaMesh = new THREE.Mesh(new THREE.LatheGeometry(kalashaProfile, 16), brassMat);
  kalashaMesh.position.set(0, amalakaY + 0.25, -6.8);
  kalashaMesh.castShadow = true;
  templeGroup.add(kalashaMesh);

  // 6. Shiva Lingam & Sacred Altar inside Garbhagriha (0, 2.6, -6.8)
  const altarGroup = new THREE.Group();
  altarGroup.position.set(LANDMARKS.lingam.x, LANDMARKS.lingam.y, LANDMARKS.lingam.z);

  // Carved Yoni / Peetham pedestal
  const peethamProfile = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.95, 0.0),
    new THREE.Vector2(0.92, 0.18),
    new THREE.Vector2(0.76, 0.28),
    new THREE.Vector2(0.84, 0.48),
    new THREE.Vector2(0.92, 0.54),
    new THREE.Vector2(0.76, 0.58),
    new THREE.Vector2(0.45, 0.58),
    new THREE.Vector2(0.01, 0.58)
  ];
  const peethamMesh = new THREE.Mesh(new THREE.LatheGeometry(peethamProfile, 24), lingamMat);
  peethamMesh.castShadow = true;
  peethamMesh.receiveShadow = true;
  altarGroup.add(peethamMesh);

  // Pranala drainage spout extending east (+X)
  const pranala = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.28), lingamMat);
  pranala.position.set(0.95, 0.48, 0);
  altarGroup.add(pranala);

  // Sacred Shiva Lingam shaft
  const lingamProfile = [
    new THREE.Vector2(0.01, 0.52),
    new THREE.Vector2(0.36, 0.52),
    new THREE.Vector2(0.35, 1.18),
    new THREE.Vector2(0.31, 1.32),
    new THREE.Vector2(0.21, 1.43),
    new THREE.Vector2(0.0, 1.48)
  ];
  const lingamMesh = new THREE.Mesh(new THREE.LatheGeometry(lingamProfile, 28), lingamMat);
  lingamMesh.castShadow = true;
  lingamMesh.receiveShadow = true;
  altarGroup.add(lingamMesh);

  // Wetness / Abhishekam pool ring inside Yoni basin
  const basinPool = new THREE.Mesh(
    new THREE.RingGeometry(0.35, 0.74, 24),
    new THREE.MeshStandardMaterial({
      color: 0x3b8696,
      roughness: 0.08,
      metalness: 0.45,
      transparent: true,
      opacity: 0
    })
  );
  basinPool.rotation.x = -Math.PI / 2;
  basinPool.position.y = 0.585;
  altarGroup.add(basinPool);

  // Dynamic Tripundra (3 horizontal white vibhuti stripes on Lingam front +Z)
  const tripundraGroup = new THREE.Group();
  const vibhutiMat = new THREE.MeshStandardMaterial({
    color: 0xf4f3ef,
    emissive: 0x222220,
    roughness: 0.92
  });
  for (let i = 0; i < 3; i++) {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.355, 0.015, 6, 18, Math.PI * 0.44),
      vibhutiMat
    );
    band.rotation.x = Math.PI / 2;
    band.rotation.z = Math.PI * 0.28;
    band.position.y = 0.95 + i * 0.07;
    tripundraGroup.add(band);
  }
  const bindu = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), new THREE.MeshStandardMaterial({ color: 0xc9422c }));
  bindu.position.set(0, 1.02, 0.36);
  tripundraGroup.add(bindu);
  tripundraGroup.visible = false;
  altarGroup.add(tripundraGroup);

  // Offered Bilva leaves sitting on top of Lingam
  const offeredBilvaGroup = new THREE.Group();
  const bilvaLeafGeom = new THREE.SphereGeometry(0.11, 7, 6);
  bilvaLeafGeom.scale(0.65, 0.16, 1.35);
  const bilvaOfferedMat = new THREE.MeshStandardMaterial({ color: 0x4db844, roughness: 0.5 });
  for (let i = 0; i < 6; i++) {
    const tri = new THREE.Group();
    for (let k = -1; k <= 1; k++) {
      const lf = new THREE.Mesh(bilvaLeafGeom, bilvaOfferedMat);
      lf.rotation.y = k * 0.78;
      lf.position.set(Math.sin(k * 0.78) * 0.12, 0, -Math.cos(k * 0.78) * 0.13);
      tri.add(lf);
    }
    const a = (i / 6) * Math.PI * 2;
    tri.position.set(Math.cos(a) * 0.1, 1.45 + (i % 2) * 0.02, Math.sin(a) * 0.1);
    tri.rotation.y = a;
    tri.rotation.x = 0.22;
    tri.visible = false;
    offeredBilvaGroup.add(tri);
  }
  altarGroup.add(offeredBilvaGroup);

  // Offered flowers placed around Yoni base
  const offeredFlowersGroup = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const isWhite = i % 2 === 0;
    const fl = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.085, 0),
      new THREE.MeshStandardMaterial({
        color: isWhite ? 0xf7f5ec : 0xf4a328,
        roughness: 0.55
      })
    );
    fl.position.set(Math.cos(a) * 0.62, 0.62, Math.sin(a) * 0.62);
    fl.visible = false;
    offeredFlowersGroup.add(fl);
  }
  altarGroup.add(offeredFlowersGroup);

  // Brass Trishul + Damaru standing in sanctuary
  const sanctumTrishul = createTrishulMesh(brassMat);
  sanctumTrishul.position.set(-1.55, 0, -1.1);
  altarGroup.add(sanctumTrishul);

  // Suspended Copper Galantika water vessel above Lingam
  const galantikaGroup = new THREE.Group();
  galantikaGroup.position.set(0, 2.55, 0);
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), copperMat);
  pot.scale.set(1.1, 0.85, 1.1);
  galantikaGroup.add(pot);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.15, 6), brassMat);
  rod.position.y = 0.62;
  galantikaGroup.add(rod);
  altarGroup.add(galantikaGroup);

  // Eternal Akhand Diyas inside Garbhagriha (always lit at all times, day & night)
  const akhandDiyas = [];
  const akhandSpots = [
    [-1.35, 0, 0.85],
    [1.35, 0, 0.85],
    [-2.35, 1.35, -2.45],
    [2.35, 1.35, -2.45]
  ];
  for (const [ax, ay, az] of akhandSpots) {
    const d = createDiyaUnit(brassMat);
    d.group.position.set(ax, ay, az);
    d.flame.visible = true;
    altarGroup.add(d.group);
    akhandDiyas.push(d.flame);
  }

  // Ceremonial Archana Diyas (ignite when player clicks Light Diyas)
  const diyaLeft = createDiyaUnit(brassMat);
  diyaLeft.group.position.set(-0.82, 0, 1.32);
  altarGroup.add(diyaLeft.group);

  const diyaRight = createDiyaUnit(brassMat);
  diyaRight.group.position.set(0.82, 0, 1.32);
  altarGroup.add(diyaRight.group);

  // Dhoop Incense Holder & Curling Smoke Particles
  const dhoopStand = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.25, 8), brassMat);
  dhoopStand.position.set(1.35, 0.125, -0.45);
  altarGroup.add(dhoopStand);

  const smokeCount = 48;
  const smokeGeom = new THREE.BufferGeometry();
  const smokePos = new Float32Array(smokeCount * 3);
  for (let i = 0; i < smokeCount; i++) {
    smokePos[i * 3] = 1.35;
    smokePos[i * 3 + 1] = 0.35 + (i / smokeCount) * 2.2;
    smokePos[i * 3 + 2] = -0.45;
  }
  smokeGeom.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
  const smokePoints = new THREE.Points(
    smokeGeom,
    new THREE.PointsMaterial({ color: 0xd8dce8, size: 0.16, transparent: true, opacity: 0.32, depthWrite: false })
  );
  smokePoints.visible = false;
  altarGroup.add(smokePoints);

  // Warm Sanctum PointLight (always brightly lit by eternal Akhand Diyas)
  const sanctumLight = new THREE.PointLight(0xffb55c, 8.2, 22, 1.15);
  sanctumLight.position.set(0, 2.35, 0.35);
  altarGroup.add(sanctumLight);

  templeGroup.add(altarGroup);
  spatialHash.addCircleCollider(LANDMARKS.lingam.x, LANDMARKS.lingam.z, 1.05, 'lingam');

  // Courtyard Deepastambhas (stone lamp pillars) + Mandapa Brass Sconce Diyas
  const alwaysOnMandapaFlames = [];
  const courtyardLampFlames = [];
  const sconceSpots = [
    [-4.2, JAGATI_TOP_Y, 11.8, 1.65, false],
    [4.2, JAGATI_TOP_Y, 11.8, 1.65, false],
    [-2.25, JAGATI_TOP_Y, 5.0, 2.1, false],
    [2.25, JAGATI_TOP_Y, 5.0, 2.1, false],
    [-2.5, JAGATI_TOP_Y, 3.2, 2.1, true],
    [2.5, JAGATI_TOP_Y, 3.2, 2.1, true]
  ];
  for (let i = 0; i < sconceSpots.length; i++) {
    const [sx, sy, sz, h, alwaysOn] = sconceSpots[i];
    if (i < 2) {
      // Carved stone Deepastambha pedestals flanking front courtyard steps
      const stambha = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, h, 8), stoneMat);
      stambha.position.set(sx, sy + h * 0.5, sz);
      stambha.castShadow = true;
      templeGroup.add(stambha);
      spatialHash.addCircleCollider(sx, sz, 0.34, 'deepastambha');
    }
    const sconce = createDiyaUnit(brassMat);
    sconce.group.position.set(sx, sy + h, sz);
    sconce.flame.visible = alwaysOn;
    templeGroup.add(sconce.group);
    if (alwaysOn) {
      alwaysOnMandapaFlames.push(sconce.flame);
    } else {
      courtyardLampFlames.push(sconce.flame);
    }
  }

  // Mandapa & Nandi interior light stays softly lit in daytime and deepens at night
  const mandapaNightLight = new THREE.PointLight(0xffb256, 3.4, 24, 1.2);
  mandapaNightLight.position.set(0, JAGATI_TOP_Y + 2.85, 2.4);
  templeGroup.add(mandapaNightLight);

  // 7. Hilltop Trishul Shrine at (-40, -34)
  const hx = LANDMARKS.hilltopShrine.x;
  const hz = LANDMARKS.hilltopShrine.z;
  const hilltopGroup = new THREE.Group();
  hilltopGroup.position.set(hx, 7.6, hz);

  const hillDais = new THREE.Mesh(new THREE.CylinderGeometry(2.95, 3.25, 0.45, 8), darkStoneMat);
  hillDais.position.y = 0.225;
  hillDais.receiveShadow = true;
  hillDais.castShadow = true;
  hilltopGroup.add(hillDais);

  const hillLingam = new THREE.Mesh(new THREE.LatheGeometry(lingamProfile, 20), lingamMat);
  hillLingam.scale.setScalar(0.75);
  hillLingam.position.set(0, 0.15, 0);
  hillLingam.castShadow = true;
  hilltopGroup.add(hillLingam);

  const hillTrishul = createTrishulMesh(brassMat);
  hillTrishul.position.set(-0.9, 0.45, -0.5);
  hilltopGroup.add(hillTrishul);

  const hillDiya = createDiyaUnit(brassMat);
  hillDiya.group.position.set(0.85, 0.45, 0.55);
  hillDiya.flame.visible = true;
  hilltopGroup.add(hillDiya.group);

  templeGroup.add(hilltopGroup);
  spatialHash.addCircleCollider(hx, hz, 0.65, 'hilltop-lingam');

  scene.add(templeGroup);

  return {
    templeGroup,
    lingamMat,
    ringGhanta() {
      ghantaVel = 2.65;
    },
    update(delta, elapsedTime, state, nightFactor = 0) {
      // Damped pendulum swing for Ghanta
      const gravityK = 14.5;
      const damping = 1.45;
      const accel = -gravityK * Math.sin(ghantaAngle) - damping * ghantaVel;
      ghantaVel += accel * delta;
      ghantaAngle += ghantaVel * delta;
      ghantaPivot.rotation.x = ghantaAngle;

      // Wet basalt glossiness during & after Abhishekam
      const wet = state.temple.lingamWetness;
      lingamMat.roughness = 0.56 - wet * 0.48;
      basinPool.material.opacity = wet * 0.85;

      // Dynamic offerings visibility
      tripundraGroup.visible = state.temple.vibhutiApplied;
      for (let i = 0; i < offeredBilvaGroup.children.length; i++) {
        offeredBilvaGroup.children[i].visible = i < state.temple.bilvaOffered;
      }
      for (let i = 0; i < offeredFlowersGroup.children.length; i++) {
        offeredFlowersGroup.children[i].visible = i < state.temple.flowersOffered;
      }

      // Eternal Akhand Diyas inside Garbhagriha flicker continuously
      for (let i = 0; i < akhandDiyas.length; i++) {
        const flick = 0.88 + Math.sin(elapsedTime * 11.5 + i * 1.4) * 0.13;
        akhandDiyas[i].scale.set(1, flick, 1);
      }

      // Ceremonial Sanctuary Diyas & boosted warm sanctum illumination
      const diyasLit = state.temple.diyasLit;
      diyaLeft.flame.visible = diyasLit;
      diyaRight.flame.visible = diyasLit;
      const sanctumPulse = Math.sin(elapsedTime * 9.5) * 0.45;
      if (diyasLit) {
        const flick = 0.88 + Math.sin(elapsedTime * 12.5) * 0.12 + Math.cos(elapsedTime * 19.0) * 0.06;
        diyaLeft.flame.scale.set(1, flick, 1);
        diyaRight.flame.scale.set(1, flick * 0.96, 1);
        sanctumLight.intensity = 11.2 + sanctumPulse;
      } else {
        sanctumLight.intensity = 8.2 + sanctumPulse;
      }

      // Always-on inner Mandapa Diyas + dusk/night Courtyard Deepastambhas
      for (let i = 0; i < alwaysOnMandapaFlames.length; i++) {
        alwaysOnMandapaFlames[i].scale.set(1, 0.9 + Math.sin(elapsedTime * 10 + i * 1.8) * 0.12, 1);
      }
      const showCourtyardLamps = nightFactor > 0.2;
      for (let i = 0; i < courtyardLampFlames.length; i++) {
        const fl = courtyardLampFlames[i];
        fl.visible = showCourtyardLamps;
        if (showCourtyardLamps) {
          fl.scale.set(1, 0.88 + Math.sin(elapsedTime * 12 + i * 1.7) * 0.14, 1);
        }
      }
      mandapaNightLight.intensity =
        3.4 + (showCourtyardLamps ? 2.2 * Math.min(1, nightFactor * 1.3) : 0) + Math.sin(elapsedTime * 8.2) * 0.22;

      // Curling Dhoop smoke
      smokePoints.visible = state.temple.dhoopLit;
      if (state.temple.dhoopLit) {
        const sp = smokeGeom.attributes.position;
        for (let i = 0; i < smokeCount; i++) {
          const t = ((elapsedTime * 0.42 + i / smokeCount) % 1.0);
          const y = 0.32 + t * 2.35;
          const sway = Math.sin(elapsedTime * 1.8 + t * 7.0) * (0.06 + t * 0.25);
          const driftZ = Math.cos(elapsedTime * 1.3 + t * 5.0) * (0.04 + t * 0.16);
          sp.setXYZ(i, 1.35 + sway, y, -0.45 + driftZ);
        }
        sp.needsUpdate = true;
      }
    }
  };
}
