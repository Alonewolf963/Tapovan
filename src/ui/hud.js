import { getKaalForHour, LANDMARKS, PUJA_STEPS } from '../config/constants.js';
import { GAME_MODES } from '../config/state.js';

function formatTime(hourFloat) {
  const h = Math.floor(((hourFloat % 24) + 24) % 24);
  const m = Math.floor((hourFloat - Math.floor(hourFloat)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function getCompassHint(playerPos) {
  const targets = [
    { name: 'Temple', x: LANDMARKS.templeCenter.x, z: LANDMARKS.templeCenter.z },
    { name: 'Kund', x: LANDMARKS.kundCenter.x, z: LANDMARKS.kundCenter.z },
    { name: 'Banyan', x: LANDMARKS.banyanGrove.x, z: LANDMARKS.banyanGrove.z },
    { name: 'Hilltop', x: LANDMARKS.hilltopShrine.x, z: LANDMARKS.hilltopShrine.z }
  ];
  let nearestOther = targets[0];
  let bestD = Infinity;
  for (const t of targets) {
    const d = Math.hypot(t.x - playerPos.x, t.z - playerPos.z);
    if (d > 8 && d < bestD) {
      bestD = d;
      nearestOther = t;
    }
  }
  const dx = nearestOther.x - playerPos.x;
  const dz = nearestOther.z - playerPos.z;
  const dist = Math.round(Math.hypot(dx, dz));
  // -Z is North, +X is East
  const deg = (Math.atan2(dx, -dz) * 180) / Math.PI;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(((deg % 360) + 360) % 360 / 45) % 8;
  return `${nearestOther.name} ${dist}m ${dirs[idx]}`;
}

/**
 * Coordinates the main HUD: Title overlay, Kaal clock & time presets,
 * Inventory & Shraddha badges, Collapsible Nitya Puja Guide, Sanctum Action Bar,
 * Interaction prompt, and Toast notifications.
 */
export function createHud({ store, controller, interactions, rituals, audio, skyAndLighting, onQualityChange, onBeginExplore }) {
  const el = {
    titleOverlay: document.getElementById('title-overlay'),
    enterBtn: document.getElementById('enter-tapovan-btn'),
    hudRoot: document.getElementById('hud-root'),
    kaalSanskrit: document.getElementById('kaal-sanskrit'),
    kaalName: document.getElementById('kaal-name'),
    kaalClock: document.getElementById('kaal-clock'),
    compassHint: document.getElementById('compass-hint'),
    shraddhaValue: document.getElementById('shraddha-value'),
    invKamandalu: document.getElementById('inv-kamandalu'),
    invBilva: document.getElementById('inv-bilva'),
    invPushpa: document.getElementById('inv-pushpa'),
    invDhoop: document.getElementById('inv-dhoop'),
    guidePanel: document.getElementById('puja-guide-panel'),
    guideList: document.getElementById('puja-guide-list'),
    toggleGuideBtn: document.getElementById('toggle-guide-btn'),
    muteBtn: document.getElementById('mute-btn'),
    qualityBtn: document.getElementById('quality-btn'),
    meditateBtn: document.getElementById('meditate-btn'),
    promptBar: document.getElementById('interaction-prompt'),
    promptText: document.getElementById('interaction-prompt-text'),
    sanctumBar: document.getElementById('sanctum-puja-bar'),
    toastBox: document.getElementById('toast-banner'),
    toastTitle: document.getElementById('toast-title'),
    toastSub: document.getElementById('toast-sub'),
    joyWrap: document.getElementById('mobile-joystick'),
    joyKnob: document.getElementById('mobile-joystick-knob')
  };

  let sanctumMenuPinned = false;

  // Virtual touch joystick for mobile & tablets
  let joyPointerId = null;
  const maxJoyRadius = 38;
  const resetJoystick = () => {
    joyPointerId = null;
    el.joyKnob.style.transform = 'translate(0px, 0px)';
    controller.setTouchMove(0, 0, false);
  };
  const updateJoystick = (clientX, clientY) => {
    const rect = el.joyWrap.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxJoyRadius);
    const angle = Math.atan2(dy, dx);
    const ox = dist > 0.01 ? Math.cos(angle) * clamped : 0;
    const oy = dist > 0.01 ? Math.sin(angle) * clamped : 0;
    el.joyKnob.style.transform = `translate(${ox.toFixed(1)}px, ${oy.toFixed(1)}px)`;
    const normX = ox / maxJoyRadius;
    const normForward = -oy / maxJoyRadius;
    controller.setTouchMove(normX, normForward, clamped > maxJoyRadius * 0.82);
  };

  el.joyWrap.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    joyPointerId = e.pointerId;
    el.joyWrap.setPointerCapture?.(e.pointerId);
    updateJoystick(e.clientX, e.clientY);
  });
  el.joyWrap.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyPointerId) return;
    e.stopPropagation();
    updateJoystick(e.clientX, e.clientY);
  });
  el.joyWrap.addEventListener('pointerup', (e) => {
    if (e.pointerId === joyPointerId) resetJoystick();
  });
  el.joyWrap.addEventListener('pointercancel', (e) => {
    if (e.pointerId === joyPointerId) resetJoystick();
  });

  el.enterBtn.addEventListener('click', () => {
    audio.init();
    onBeginExplore();
  });

  el.muteBtn.addEventListener('click', () => {
    store.state.muted = !store.state.muted;
    audio.setMuted(store.state.muted);
    el.muteBtn.textContent = store.state.muted ? 'Sound: Off' : 'Sound: On';
  });

  el.qualityBtn.addEventListener('click', () => {
    store.state.quality = store.state.quality === 'high' ? 'medium' : 'high';
    skyAndLighting.setShadowQuality(store.state.quality);
    onQualityChange(store.state.quality);
    el.qualityBtn.textContent = store.state.quality === 'high' ? 'FX: High' : 'FX: Med';
  });

  el.toggleGuideBtn.addEventListener('click', () => {
    store.state.showGuide = !store.state.showGuide;
    el.guidePanel.classList.toggle('collapsed', !store.state.showGuide);
    el.toggleGuideBtn.textContent = store.state.showGuide ? 'Hide Guide' : 'Puja Guide';
  });

  el.meditateBtn.addEventListener('click', () => {
    if (store.state.mode === GAME_MODES.EXPLORE) {
      rituals.dhyana.enter('Tapovan Forest');
    }
  });

  // Time-of-day quick preset buttons
  document.querySelectorAll('[data-kaal-hour]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const hour = Number(btn.getAttribute('data-kaal-hour'));
      store.state.timeOfDay = hour;
      store.emit('time');
    });
  });

  el.promptBar.addEventListener('click', () => {
    interactions.triggerNearest();
  });

  // Sanctum Puja Bar buttons
  document.getElementById('btn-abhishekam').addEventListener('click', () => {
    sanctumMenuPinned = false;
    rituals.abhishekam.enter();
  });
  document.getElementById('btn-bilva').addEventListener('click', () => rituals.archana.offerBilva());
  document.getElementById('btn-pushpa').addEventListener('click', () => rituals.archana.offerFlowers());
  document.getElementById('btn-vibhuti').addEventListener('click', () => rituals.archana.applyVibhuti());
  document.getElementById('btn-dhoop').addEventListener('click', () => rituals.archana.lightDhoop());
  document.getElementById('btn-diya').addEventListener('click', () => rituals.archana.lightDiyas());
  document.getElementById('btn-aarti').addEventListener('click', () => {
    sanctumMenuPinned = false;
    rituals.archana.enterAarti();
  });
  document.getElementById('btn-japa').addEventListener('click', () => {
    sanctumMenuPinned = false;
    rituals.japa.enter();
  });

  function renderChecklist() {
    const status = store.getPujaChecklistStatus();
    el.guideList.innerHTML = '';
    for (const step of PUJA_STEPS) {
      const done = Boolean(status[step.id]);
      const li = document.createElement('li');
      li.className = done ? 'done' : '';
      li.innerHTML = `<span class="check-dot">${done ? '✓' : '○'}</span><div><strong>${step.title}</strong><small>${step.detail}</small></div>`;
      el.guideList.appendChild(li);
    }
  }

  function refreshUI() {
    const s = store.state;
    const isTitle = s.mode === GAME_MODES.TITLE;
    el.titleOverlay.classList.toggle('hidden', !isTitle);
    el.hudRoot.classList.toggle('hidden', isTitle);

    el.guidePanel.classList.toggle('collapsed', !s.showGuide);
    el.toggleGuideBtn.textContent = s.showGuide ? 'Hide Guide' : 'Puja Guide';

    const showJoy = s.mode === GAME_MODES.EXPLORE;
    el.joyWrap.classList.toggle('hidden', !showJoy);
    if (!showJoy && joyPointerId !== null) resetJoystick();

    el.shraddhaValue.textContent = String(Math.round(s.shraddha));
    el.invKamandalu.textContent = s.inventory.kamandaluFilled ? 'Filled' : s.inventory.snanaPurified ? 'Purified' : 'Empty';
    el.invKamandalu.classList.toggle('active-pill', s.inventory.kamandaluFilled);
    el.invBilva.textContent = String(s.inventory.bilvaCount);
    el.invPushpa.textContent = String(s.inventory.pushpaCount);
    el.invDhoop.textContent = String(s.inventory.dhoopCount);

    const nearSanctum = s.mode === GAME_MODES.EXPLORE && s.activePrompt?.id === 'sanctum-lingam';
    if (!nearSanctum) sanctumMenuPinned = false;
    el.sanctumBar.classList.toggle('hidden', !(nearSanctum || sanctumMenuPinned));

    const showPrompt = s.mode === GAME_MODES.EXPLORE && Boolean(s.activePrompt);
    el.promptBar.classList.toggle('hidden', !showPrompt);
    if (showPrompt) {
      el.promptText.textContent =
        s.activePrompt.id === 'sanctum-lingam'
          ? '[E] Next Sanctum Ritual (or select below)'
          : `[E] ${s.activePrompt.label}`;
    }

    renderChecklist();
  }

  store.subscribe(() => refreshUI());
  refreshUI();

  return {
    toggleSanctumMenu() {
      sanctumMenuPinned = !sanctumMenuPinned;
      refreshUI();
    },
    updatePeriodic() {
      const s = store.state;
      const kaal = getKaalForHour(s.timeOfDay);
      el.kaalSanskrit.textContent = kaal.sanskrit;
      el.kaalName.textContent = kaal.name;
      el.kaalClock.textContent = formatTime(s.timeOfDay);
      el.compassHint.textContent = getCompassHint(controller.position);

      if (s.statusToast && performance.now() < s.statusToast.expiresAt) {
        el.toastTitle.textContent = s.statusToast.message;
        el.toastSub.textContent = s.statusToast.subtext || '';
        el.toastBox.classList.remove('hidden');
      } else {
        el.toastBox.classList.add('hidden');
      }
    }
  };
}

