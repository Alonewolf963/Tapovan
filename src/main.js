import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

import { AudioEngine } from './audio/audioEngine.js';
import { AmbientSynth } from './audio/ambientSynth.js';
import { RitualSynth } from './audio/ritualSynth.js';
import { GAME_MODES, GameStateStore } from './config/state.js';
import { SpatialHash2D } from './math/spatialHash.js';
import { createBhaktModel } from './player/bhaktModel.js';
import { BhaktController } from './player/controller.js';
import { setupInteractions } from './player/interactions.js';
import { AbhishekamRitual } from './rituals/abhishekam.js';
import { ArchanaAartiRitual } from './rituals/archanaAarti.js';
import { DhyanaPranayamaRitual } from './rituals/dhyanaPranayama.js';
import { JapaMalaRitual } from './rituals/japaMala.js';
import { createHud } from './ui/hud.js';
import { createRitualOverlays } from './ui/ritualOverlays.js';
import { createForestSystem } from './world/forest.js';
import { SkyAndLighting } from './world/skyAndLighting.js';
import { createShivaTemple } from './world/temple.js';
import { createTerrainMesh } from './world/terrain.js';
import { getTerrainHeight } from './world/terrainMath.js';
import { createProceduralTextures } from './world/textures.js';
import { createWaterSystem } from './world/water.js';

function bootstrap() {
  const store = new GameStateStore();
  const spatialHash = new SpatialHash2D(6);

  // Scene, Camera, Renderer
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.15, 2400);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.58;
  document.getElementById('canvas-container').appendChild(renderer.domElement);

  // Post-processing pipeline (Bloom tuned >1.15 so sky never blooms, only flames/fireflies)
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.36,
    0.35,
    1.15
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  // World Systems (100% procedural)
  const textures = createProceduralTextures();
  const skyAndLighting = new SkyAndLighting(scene, Sky, getTerrainHeight);
  scene.add(createTerrainMesh(textures));
  const waterSystem = createWaterSystem(scene, textures);
  const forestSystem = createForestSystem(scene, textures, spatialHash);
  const templeSystem = createShivaTemple(scene, textures, spatialHash);

  // Shiva Bhakt Character & Third-Person Controller
  const bhaktModel = createBhaktModel();
  scene.add(bhaktModel.root);
  const controller = new BhaktController(bhaktModel, camera, renderer.domElement, spatialHash);

  // Procedural Web Audio Engine
  const audioEngine = new AudioEngine();
  const ambientSynth = new AmbientSynth(audioEngine);
  const ritualSynth = new RitualSynth(audioEngine);

  // Ritual Modules
  const abhishekam = new AbhishekamRitual({ scene, store, controller, model: bhaktModel, ritualSynth });
  const archana = new ArchanaAartiRitual({ scene, store, controller, model: bhaktModel, ritualSynth });
  const japa = new JapaMalaRitual({ store, controller, ritualSynth });
  const dhyana = new DhyanaPranayamaRitual({ scene, store, controller, ritualSynth });

  let hudRef = null;
  const rituals = {
    abhishekam,
    archana,
    japa,
    dhyana,
    openSanctumDefaultAction() {
      const t = store.state.temple;
      if (t.abhishekamProgress < 0.99) abhishekam.enter();
      else if (!t.diyasLit) archana.lightDiyas();
      else if (!t.aartiCompleted) archana.enterAarti();
      else japa.enter();
    },
    exitActiveRitual() {
      const m = store.state.mode;
      if (m === GAME_MODES.ABHISHEKAM) abhishekam.exit();
      else if (m === GAME_MODES.AARTI) archana.exitAarti();
      else if (m === GAME_MODES.JAPA) japa.exit();
      else if (m === GAME_MODES.DHYANA) dhyana.exit();
    }
  };

  const interactions = setupInteractions({
    store,
    spatialHash,
    controller,
    temple: templeSystem,
    waterSystem,
    audio: ritualSynth,
    rituals
  });

  hudRef = createHud({
    store,
    controller,
    interactions,
    rituals,
    audio: audioEngine,
    skyAndLighting,
    onQualityChange(quality) {
      bloomPass.enabled = quality === 'high';
      renderer.setPixelRatio(quality === 'high' ? Math.min(window.devicePixelRatio || 1, 2) : 1);
    },
    onBeginExplore() {
      ambientSynth.start();
      ritualSynth.playGhantaBell();
      store.setMode(GAME_MODES.EXPLORE);
      store.showToast(
        'Welcome to Tapovan',
        'Explore the forest, gather Bilva & flowers, purify at the Kund, and worship at the Shiva Temple'
      );
    }
  });

  createRitualOverlays({ store, rituals });

  // Optional direct-entry query param (e.g., ?mode=explore&kaal=10.5)
  const params = new URLSearchParams(window.location.search);
  const kaalParam = Number(params.get('kaal'));
  if (Number.isFinite(kaalParam) && params.has('kaal')) {
    store.state.timeOfDay = ((kaalParam % 24) + 24) % 24;
  }
  const posParam = params.get('pos');
  if (posParam) {
    const [px, pz] = posParam.split(',').map(Number);
    if (Number.isFinite(px) && Number.isFinite(pz)) {
      controller.placeAndFace(px, pz, 0, -6.8);
    }
  }
  if (params.get('mode') === 'explore') {
    store.setMode(GAME_MODES.EXPLORE);
  }

  // Resize handling
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.setSize(w, h);
  });

  // Main Animation Loop
  const clock = new THREE.Clock();
  let hudTickAccum = 0;

  function animate() {
    requestAnimationFrame(animate);
    const delta = Math.min(0.05, clock.getDelta());
    const elapsedTime = clock.elapsedTime;
    const state = store.state;

    // Gentle time-of-day progression (slightly faster during deep Dhyana)
    if (state.autoCycleTime && state.mode !== GAME_MODES.TITLE) {
      const speedMult = state.mode === GAME_MODES.DHYANA ? 2.8 : 1.0;
      state.timeOfDay = (state.timeOfDay + delta * state.timeSpeed * speedMult) % 24;
    }

    const skyInfo = skyAndLighting.update(state.timeOfDay, elapsedTime, controller.position);
    waterSystem.update(delta, elapsedTime, skyInfo.nightFactor);
    forestSystem.update(delta, elapsedTime, skyInfo.nightFactor);
    templeSystem.update(delta, elapsedTime, state, skyInfo.nightFactor);

    controller.update(delta, elapsedTime, state, skyInfo.nightFactor);
    interactions.update();

    abhishekam.update(delta, elapsedTime);
    archana.update(delta);
    japa.update(delta);
    dhyana.update(delta, elapsedTime);

    ambientSynth.update(delta, controller.position, state, skyInfo.sunElev);

    hudTickAccum += delta;
    if (hudTickAccum >= 0.15) {
      hudTickAccum = 0;
      hudRef.updatePeriodic();
    }

    composer.render();
  }

  animate();
}

bootstrap();

