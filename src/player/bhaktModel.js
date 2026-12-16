import * as THREE from 'three';
import { lerp } from '../math/noise.js';

/**
 * Procedurally articulated 3D Shiva Bhakt devotee wearing traditional saffron/ivory
 * dhoti, angavastram, rudraksha mala, jata bun, and forehead Tripundra,
 * with contextual ritual props (Kamandalu, Aarti Thali, Rudraksha Japa Mala).
 */
export function createBhaktModel() {
  const root = new THREE.Group();
  root.name = 'ShivaBhakt';

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb97c52, roughness: 0.72 });
  const dhotiMat = new THREE.MeshStandardMaterial({ color: 0xf0e7d5, roughness: 0.85 });
  const saffronMat = new THREE.MeshStandardMaterial({ color: 0xd96b27, roughness: 0.8 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1d1a1c, roughness: 0.9 });
  const rudrakshaMat = new THREE.MeshStandardMaterial({ color: 0x5c341d, roughness: 0.78 });
  const vibhutiMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.9 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xdfa844, roughness: 0.28, metalness: 0.86 });

  const hips = new THREE.Group();
  hips.position.y = 0.88;
  root.add(hips);

  // Draped Dhoti lower skirt/waist
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.34, 10), dhotiMat);
  pelvis.position.y = -0.04;
  pelvis.castShadow = true;
  hips.add(pelvis);

  const saffronBelt = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.032, 6, 16), saffronMat);
  saffronBelt.rotation.x = Math.PI / 2;
  saffronBelt.position.y = 0.08;
  hips.add(saffronBelt);

  // Torso
  const torso = new THREE.Group();
  torso.position.y = 0.12;
  hips.add(torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.17, 0.5, 10), skinMat);
  chest.position.y = 0.25;
  chest.castShadow = true;
  torso.add(chest);

  // Diagonal saffron Angavastram shawl across left shoulder
  const shawl = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.045, 6, 16), saffronMat);
  shawl.position.set(0, 0.29, 0);
  shawl.rotation.set(0.35, 0.2, -0.58);
  shawl.scale.set(0.95, 1.25, 0.72);
  torso.add(shawl);

  // Rudraksha Mala necklace
  const neckMala = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 6, 18), rudrakshaMat);
  neckMala.position.set(0, 0.45, 0.05);
  neckMala.rotation.x = 1.15;
  torso.add(neckMala);

  // Head + Jata bun + Tripundra
  const head = new THREE.Group();
  head.position.y = 0.54;
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.12, 8), skinMat);
  neck.position.y = 0.04;
  head.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 12), skinMat);
  skull.scale.set(0.92, 1.05, 0.96);
  skull.position.y = 0.2;
  skull.castShadow = true;
  head.add(skull);

  // Hair cap & Jata topknot bun
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hairMat
  );
  hairCap.position.set(0, 0.21, -0.01);
  hairCap.rotation.x = -0.15;
  head.add(hairCap);

  const jataBun = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), hairMat);
  jataBun.position.set(0, 0.38, -0.05);
  head.add(jataBun);

  // Tripundra on forehead (+Z front)
  for (let i = 0; i < 3; i++) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.01, 0.02), vibhutiMat);
    stripe.position.set(0, 0.235 + i * 0.017, 0.145);
    head.add(stripe);
  }

  // Arms (upper + forearm pivots)
  const buildArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.25, 0.44, 0);
    torso.add(shoulder);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.28, 8), skinMat);
    upper.position.y = -0.13;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.27;
    shoulder.add(elbow);

    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.26, 8), skinMat);
    fore.position.y = -0.12;
    fore.castShadow = true;
    elbow.add(fore);

    const hand = new THREE.Group();
    hand.position.y = -0.25;
    elbow.add(hand);

    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
    hand.add(palm);

    return { shoulder, elbow, hand };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Legs (hip + knee pivots with Dhoti wrap)
  const buildLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.11, -0.06, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.42, 8), dhotiMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.41;
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.045, 0.39, 8), dhotiMat);
    shin.position.y = -0.19;
    shin.castShadow = true;
    knee.add(shin);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045, 0.16), skinMat);
    foot.position.set(0, -0.39, 0.04);
    knee.add(foot);

    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Contextual Hand Props attached to Right Hand
  const kamandaluProp = new THREE.Group();
  const potBody = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), brassMat);
  potBody.scale.set(1, 0.9, 1);
  const potNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.06, 8), brassMat);
  potNeck.position.y = 0.095;
  const potHandle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 6, 12, Math.PI), brassMat);
  potHandle.position.y = 0.11;
  kamandaluProp.add(potBody, potNeck, potHandle);
  kamandaluProp.position.set(0, -0.08, 0.06);
  kamandaluProp.visible = false;
  rightArm.hand.add(kamandaluProp);

  const aartiThaliProp = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.02, 14), brassMat);
  const diyaCup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.03, 0.04, 8), brassMat);
  diyaCup.position.y = 0.025;
  const aartiFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.038, 0.13, 8),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.5, 1.6, 0.45),
      toneMapped: false
    })
  );
  aartiFlame.position.y = 0.1;
  const aartiLight = new THREE.PointLight(0xffad42, 2.8, 7.5, 1.5);
  aartiLight.position.y = 0.15;
  aartiThaliProp.add(plate, diyaCup, aartiFlame, aartiLight);
  aartiThaliProp.position.set(0, 0.03, 0.14);
  aartiThaliProp.visible = false;
  rightArm.hand.add(aartiThaliProp);

  const malaProp = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 6, 16), rudrakshaMat);
  malaProp.position.set(0, -0.03, 0.04);
  malaProp.visible = false;
  rightArm.hand.add(malaProp);

  // Personal Jyoti Deepa (sacred lantern glow carried gently at night so trails remain clear)
  const nightLanternGroup = new THREE.Group();
  nightLanternGroup.position.set(-0.02, -0.02, 0.09);
  const lanternBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.04, 0.045, 8), brassMat);
  const lanternFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.028, 0.085, 6),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.4, 0.35), toneMapped: false })
  );
  lanternFlame.position.y = 0.06;
  nightLanternGroup.add(lanternBowl, lanternFlame);
  nightLanternGroup.visible = false;
  leftArm.hand.add(nightLanternGroup);

  const bhaktNightLight = new THREE.PointLight(0xffb662, 0, 16, 1.35);
  bhaktNightLight.position.set(0, 1.35, 0.35);
  root.add(bhaktNightLight);

  let walkPhase = 0;
  let aartiAngle = 0;
  let pourTilt = 0;

  return {
    root,
    setAartiAngle(rad) {
      aartiAngle = rad;
    },
    setPourActive(active) {
      pourTilt = active ? 1 : 0;
    },
    getKamandaluWorldPos(outVec) {
      kamandaluProp.getWorldPosition(outVec);
      return outVec;
    },
    getAartiFlameWorldPos(outVec) {
      aartiFlame.getWorldPosition(outVec);
      return outVec;
    },
    update(delta, elapsedTime, { speed = 0, pose = 'IDLE', hasKamandalu = false, nightFactor = 0 }) {
      const blend = Math.min(1, delta * 10);

      kamandaluProp.visible = pose === 'POUR' || (pose === 'WALK' || pose === 'IDLE') && hasKamandalu;
      aartiThaliProp.visible = pose === 'AARTI';
      malaProp.visible = pose === 'JAPA';

      const showNightLamp = nightFactor > 0.2 && pose !== 'AARTI';
      nightLanternGroup.visible = showNightLamp;
      bhaktNightLight.intensity = showNightLamp
        ? (1.75 + Math.sin(elapsedTime * 11.5) * 0.14) * Math.min(1, (nightFactor - 0.15) * 1.4)
        : 0;
      if (showNightLamp) {
        lanternFlame.scale.set(1, 0.88 + Math.sin(elapsedTime * 14) * 0.14, 1);
      }

      if (pose === 'AARTI') {
        const flick = 0.9 + Math.sin(elapsedTime * 16) * 0.14;
        aartiFlame.scale.set(1, flick, 1);
        aartiLight.intensity = 2.6 + Math.sin(elapsedTime * 14) * 0.45;
      }

      // Target joint targets
      let hipsY = 0.88;
      let torsoPitch = 0;
      let headPitch = 0;
      let lShX = 0; let lShZ = 0.08; let lElX = -0.15;
      let rShX = 0; let rShZ = -0.08; let rElX = -0.15;
      let lHipX = 0; let lHipZ = 0; let lKneeX = 0;
      let rHipX = 0; let rHipZ = 0; let rKneeX = 0;

      if (pose === 'WALK') {
        walkPhase += delta * Math.max(4.5, speed * 2.1);
        const swing = Math.sin(walkPhase) * Math.min(0.65, speed * 0.13);
        hipsY = 0.88 + Math.abs(Math.cos(walkPhase)) * 0.03;
        torsoPitch = 0.06;
        lHipX = swing;
        rHipX = -swing;
        lKneeX = Math.max(0, -swing * 0.75);
        rKneeX = Math.max(0, swing * 0.75);
        lShX = -swing * 0.75;
        rShX = hasKamandalu ? -0.25 : swing * 0.75;
        rElX = hasKamandalu ? -0.55 : -0.2;
      } else if (pose === 'SIT_PADMASANA' || pose === 'JAPA') {
        // Seated cross-legged Padmasana
        hipsY = 0.25;
        torsoPitch = 0.03 + Math.sin(elapsedTime * 1.4) * 0.015;
        headPitch = pose === 'JAPA' ? 0.12 : 0.05;
        lHipX = -1.38; lHipZ = 0.48; lKneeX = 1.95;
        rHipX = -1.38; rHipZ = -0.48; rKneeX = 1.95;
        lShX = -0.35; lShZ = 0.2; lElX = -0.82;
        rShX = pose === 'JAPA' ? -0.55 : -0.35;
        rShZ = -0.2;
        rElX = pose === 'JAPA' ? -1.05 : -0.82;
      } else if (pose === 'PRANAM') {
        torsoPitch = 0.24;
        headPitch = 0.18;
        lShX = -0.78; lShZ = -0.18; lElX = -1.2;
        rShX = -0.78; rShZ = 0.18; rElX = -1.2;
      } else if (pose === 'POUR') {
        torsoPitch = 0.18 + pourTilt * 0.16;
        headPitch = 0.18;
        lShX = -0.25; lElX = -0.75;
        rShX = -0.95 - pourTilt * 0.35;
        rShZ = 0.12;
        rElX = -0.45;
      } else if (pose === 'AARTI') {
        torsoPitch = 0.05;
        lShX = -0.2; lElX = -0.8;
        rShX = -0.95 + Math.sin(aartiAngle) * 0.24;
        rShZ = -0.15 + Math.cos(aartiAngle) * 0.26;
        rElX = -0.35;
      } else {
        // Serene Idle breathing
        hipsY = 0.88 + Math.sin(elapsedTime * 1.8) * 0.008;
        lShX = Math.sin(elapsedTime * 1.2) * 0.03;
        rShX = hasKamandalu ? -0.22 : -Math.sin(elapsedTime * 1.2) * 0.03;
        rElX = hasKamandalu ? -0.52 : -0.16;
      }

      hips.position.y = lerp(hips.position.y, hipsY, blend);
      torso.rotation.x = lerp(torso.rotation.x, torsoPitch, blend);
      head.rotation.x = lerp(head.rotation.x, headPitch, blend);

      leftArm.shoulder.rotation.x = lerp(leftArm.shoulder.rotation.x, lShX, blend);
      leftArm.shoulder.rotation.z = lerp(leftArm.shoulder.rotation.z, lShZ, blend);
      leftArm.elbow.rotation.x = lerp(leftArm.elbow.rotation.x, lElX, blend);

      rightArm.shoulder.rotation.x = lerp(rightArm.shoulder.rotation.x, rShX, blend);
      rightArm.shoulder.rotation.z = lerp(rightArm.shoulder.rotation.z, rShZ, blend);
      rightArm.elbow.rotation.x = lerp(rightArm.elbow.rotation.x, rElX, blend);

      leftLeg.hip.rotation.x = lerp(leftLeg.hip.rotation.x, lHipX, blend);
      leftLeg.hip.rotation.z = lerp(leftLeg.hip.rotation.z, lHipZ, blend);
      leftLeg.knee.rotation.x = lerp(leftLeg.knee.rotation.x, lKneeX, blend);

      rightLeg.hip.rotation.x = lerp(rightLeg.hip.rotation.x, rHipX, blend);
      rightLeg.hip.rotation.z = lerp(rightLeg.hip.rotation.z, rHipZ, blend);
      rightLeg.knee.rotation.x = lerp(rightLeg.knee.rotation.x, rKneeX, blend);
    }
  };
}

