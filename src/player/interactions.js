import * as THREE from 'three';
import { JAGATI_TOP_Y, LANDMARKS } from '../config/constants.js';
import { GAME_MODES } from '../config/state.js';

/**
 * Registers temple, Kund Ghat, Nandi, Ghanta, and meditation dais interactables
 * and manages contextual action prompts + [E] / [M] shortcuts.
 */
export function setupInteractions({
  store,
  spatialHash,
  controller,
  temple,
  waterSystem,
  audio,
  rituals
}) {
  // 1. Kund Ghat: Snana & Fill Kamandalu
  spatialHash.addInteractable({
    id: 'kund-ghat',
    kind: 'snana',
    label: 'Take Snana & Fill Kamandalu',
    x: LANDMARKS.ghatSpot.x,
    z: LANDMARKS.ghatSpot.z,
    radius: 3.4,
    priority: 1,
    onInteract() {
      store.state.inventory.snanaPurified = true;
      store.state.inventory.kamandaluFilled = true;
      store.addShraddha(6);
      waterSystem.triggerSnanaRipple(LANDMARKS.ghatSpot.x + 1.1, LANDMARKS.ghatSpot.z);
      controller.triggerTemporaryPose('PRANAM', 1.2, Math.PI * 0.5);
      audio?.playWaterSplash();
      store.showToast(
        'Snana Complete & Kamandalu Filled',
        'Purified in sacred Kund waters for Jalabhishekam'
      );
      store.emit('inventory');
    }
  });

  // 2. Temple Brass Ghanta (Bell)
  spatialHash.addInteractable({
    id: 'temple-ghanta',
    kind: 'ghanta',
    label: 'Ring Brass Ghanta',
    x: LANDMARKS.ghanta.x,
    z: LANDMARKS.ghanta.z,
    radius: 2.6,
    priority: 1,
    onInteract() {
      temple.ringGhanta();
      audio?.playGhantaBell();
      if (!store.state.temple.ghantaRung) {
        store.state.temple.ghantaRung = true;
        store.addShraddha(5);
      }
      controller.triggerTemporaryPose('PRANAM', 0.9, Math.PI);
      store.showToast('Ghanta Nada', 'Sacred bronze resonance echoes through Tapovan');
      store.emit('temple');
    }
  });

  // 3. Nandi Darshan (peeking between Nandi's horns toward Shiva Lingam)
  spatialHash.addInteractable({
    id: 'nandi-darshan',
    kind: 'nandi',
    label: 'Bow to Nandi (Nandi Darshan)',
    x: LANDMARKS.nandi.x,
    z: LANDMARKS.nandi.z + 1.8,
    radius: 2.6,
    priority: 1,
    onInteract() {
      store.state.temple.nandiDarshan = true;
      store.addShraddha(5);
      audio?.playManjira();
      controller.triggerTemporaryPose('PRANAM', 2.4, Math.PI);
      // Briefly frame camera over Nandi's horns toward the sanctum Lingam
      controller.setCameraOverride(
        new THREE.Vector3(0, JAGATI_TOP_Y + 1.52, LANDMARKS.nandi.z + 0.55),
        new THREE.Vector3(0, JAGATI_TOP_Y + 1.08, LANDMARKS.lingam.z)
      );
      setTimeout(() => {
        if (store.state.mode === GAME_MODES.EXPLORE) {
          controller.setCameraOverride(null);
        }
      }, 2400);
      store.showToast('Nandi Darshan', 'Gaze calmly between Nandi’s horns toward the Sanctum');
      store.emit('temple');
    }
  });

  // 4. Garbhagriha Sanctum Altar (opens contextual puja choices OR enters next recommended ritual)
  spatialHash.addInteractable({
    id: 'sanctum-lingam',
    kind: 'sanctum',
    label: 'Approach Sanctum (Shiva Lingam)',
    x: LANDMARKS.lingam.x,
    z: LANDMARKS.lingam.z + 1.9,
    radius: 2.75,
    priority: 2,
    onInteract() {
      rituals.openSanctumDefaultAction();
    }
  });

  // 5. Banyan Tree Meditation Dais
  spatialHash.addInteractable({
    id: 'banyan-dhyana',
    kind: 'dhyana',
    label: 'Meditate beneath Vatavriksha (Banyan)',
    x: LANDMARKS.banyanGrove.x,
    z: LANDMARKS.banyanGrove.z + 1.9,
    radius: 3.1,
    priority: 1,
    onInteract() {
      rituals.dhyana.enter('Vatavriksha Grove');
    }
  });

  // 6. Hilltop Trishul Shrine
  spatialHash.addInteractable({
    id: 'hilltop-shrine',
    kind: 'dhyana',
    label: 'Pray & Meditate at Hilltop Shrine',
    x: LANDMARKS.hilltopShrine.x,
    z: LANDMARKS.hilltopShrine.z + 1.8,
    radius: 3.2,
    priority: 1,
    onInteract() {
      audio?.playDamaru();
      rituals.dhyana.enter('Hilltop Trishul Shrine');
    }
  });

  function triggerNearest() {
    if (store.state.mode !== GAME_MODES.EXPLORE) return;
    const hit = spatialHash.queryNearestInteractable(controller.position);
    if (hit) {
      hit.item.onInteract(store, audio);
    }
  }

  window.addEventListener('keydown', (e) => {
    if (store.state.mode === GAME_MODES.TITLE) return;
    if (e.code === 'KeyE' && store.state.mode === GAME_MODES.EXPLORE) {
      triggerNearest();
    } else if (e.code === 'KeyM' && store.state.mode === GAME_MODES.EXPLORE) {
      rituals.dhyana.enter('Tapovan Stillness');
    } else if (e.code === 'Escape' && store.state.mode !== GAME_MODES.EXPLORE) {
      rituals.exitActiveRitual();
    }
  });

  return {
    triggerNearest,
    update() {
      if (store.state.mode !== GAME_MODES.EXPLORE) {
        store.state.activePrompt = null;
        return;
      }
      const hit = spatialHash.queryNearestInteractable(controller.position);
      const nextPrompt = hit ? { id: hit.item.id, kind: hit.item.kind, label: hit.item.label } : null;
      const prev = store.state.activePrompt;
      if ((prev?.id || null) !== (nextPrompt?.id || null)) {
        store.state.activePrompt = nextPrompt;
        store.emit('prompt');
      }
    }
  };
}

