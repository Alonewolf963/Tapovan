import { MANTRAS } from '../config/constants.js';
import { GAME_MODES } from '../config/state.js';

/**
 * Manages the interactive ritual overlays (Abhishekam pour meter, Aarti mandala ring,
 * Rudraksha Mala SVG Japa counter, and 4-4-6 Pranayama Dhyana breath lotus).
 */
export function createRitualOverlays({ store, rituals }) {
  const panels = {
    [GAME_MODES.ABHISHEKAM]: document.getElementById('overlay-abhishekam'),
    [GAME_MODES.AARTI]: document.getElementById('overlay-aarti'),
    [GAME_MODES.JAPA]: document.getElementById('overlay-japa'),
    [GAME_MODES.DHYANA]: document.getElementById('overlay-dhyana')
  };

  // Abhishekam elements
  const abhiFill = document.getElementById('abhishekam-progress-fill');
  const abhiPct = document.getElementById('abhishekam-pct');
  const abhiPourBtn = document.getElementById('abhishekam-pour-btn');

  // Aarti elements
  const aartiRing = document.getElementById('aarti-mandala-ring');
  const aartiFill = document.getElementById('aarti-progress-fill');
  const aartiPct = document.getElementById('aarti-pct');
  const aartiAutoBtn = document.getElementById('aarti-auto-btn');

  // Japa elements
  const malaSvg = document.getElementById('mala-ring-svg');
  const malaCounter = document.getElementById('mala-counter-label');
  const malaCompletedEl = document.getElementById('malas-completed-label');
  const mantraDevEl = document.getElementById('mantra-devanagari');
  const mantraIastEl = document.getElementById('mantra-iast');
  const mantraMeaningEl = document.getElementById('mantra-meaning');
  const japaChantBtn = document.getElementById('japa-chant-btn');
  const japaModeBtn = document.getElementById('japa-mode-btn');

  // Dhyana elements
  const dhyanaTitle = document.getElementById('dhyana-location-title');
  const breathRing = document.getElementById('pranayama-breath-circle');
  const breathPhaseEl = document.getElementById('pranayama-phase-label');
  const breathStatsEl = document.getElementById('pranayama-stats');
  const breathHoldBtn = document.getElementById('pranayama-hold-btn');
  const breathAutoBtn = document.getElementById('pranayama-auto-btn');

  // Exit buttons
  document.querySelectorAll('[data-exit-ritual]').forEach((btn) => {
    btn.addEventListener('click', () => rituals.exitActiveRitual());
  });

  // Abhishekam hold-to-pour bindings
  const startPour = () => rituals.abhishekam.setPouring(true);
  const stopPour = () => rituals.abhishekam.setPouring(false);
  abhiPourBtn.addEventListener('pointerdown', startPour);
  window.addEventListener('pointerup', stopPour);

  // Aarti circular pointer tracking + accessible auto-sweep button
  aartiRing.addEventListener('pointermove', (e) => {
    const rect = aartiRing.getBoundingClientRect();
    rituals.archana.handlePointerMove(
      e.clientX,
      e.clientY,
      rect.left + rect.width * 0.5,
      rect.top + rect.height * 0.5
    );
  });
  aartiAutoBtn.addEventListener('pointerdown', () => rituals.archana.setAutoSweep(true));
  window.addEventListener('pointerup', () => rituals.archana.setAutoSweep(false));

  // Japa controls
  document.querySelectorAll('[data-mantra-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      rituals.japa.setMantra(btn.getAttribute('data-mantra-id'));
    });
  });
  japaChantBtn.addEventListener('click', () => rituals.japa.chantBead());
  japaModeBtn.addEventListener('click', () => rituals.japa.toggleTargetBeads());

  // Dhyana controls
  breathHoldBtn.addEventListener('pointerdown', () => rituals.dhyana.setHoldingBreath(true));
  window.addEventListener('pointerup', () => rituals.dhyana.setHoldingBreath(false));
  breathAutoBtn.addEventListener('click', () => rituals.dhyana.toggleAutoGuide());

  // Keyboard bindings shared across active rituals (Space)
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Space') return;
    const mode = store.state.mode;
    if (mode === GAME_MODES.ABHISHEKAM) {
      e.preventDefault();
      rituals.abhishekam.setPouring(true);
    } else if (mode === GAME_MODES.AARTI) {
      e.preventDefault();
      rituals.archana.setAutoSweep(true);
    } else if (mode === GAME_MODES.JAPA && !e.repeat) {
      e.preventDefault();
      rituals.japa.chantBead();
    } else if (mode === GAME_MODES.DHYANA) {
      e.preventDefault();
      rituals.dhyana.setHoldingBreath(true);
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code !== 'Space') return;
    if (store.state.mode === GAME_MODES.ABHISHEKAM) rituals.abhishekam.setPouring(false);
    if (store.state.mode === GAME_MODES.AARTI) rituals.archana.setAutoSweep(false);
    if (store.state.mode === GAME_MODES.DHYANA) rituals.dhyana.setHoldingBreath(false);
  });

  function renderMalaSvg(totalBeads, currentCount) {
    const cx = 110;
    const cy = 110;
    const r = 86;
    const displayCount = totalBeads === 12 ? 12 : 36; // Visual ring scaled cleanly for 108 mode
    const activeRingIdx =
      totalBeads === 12 ? currentCount : Math.floor((currentCount / 108) * displayCount);

    let beadsHtml = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="rgba(218,165,78,0.28)" stroke-width="2" />`;
    // Meru crown bead at top (12 o'clock)
    beadsHtml += `<circle cx="${cx}" cy="${cy - r}" r="8" fill="#e7b24b" stroke="#fff2c8" stroke-width="1.5" />`;

    for (let i = 1; i <= displayCount; i++) {
      const angle = (i / (displayCount + 1)) * Math.PI * 2 - Math.PI / 2;
      const bx = cx + Math.cos(angle) * r;
      const by = cy + Math.sin(angle) * r;
      const lit = i <= activeRingIdx;
      const radius = lit ? 5.2 : 4.2;
      const fill = lit ? '#f2a649' : '#6c3e24';
      const stroke = lit ? '#ffe6ae' : '#9c6842';
      beadsHtml += `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="1" />`;
    }
    malaSvg.innerHTML = beadsHtml;
  }

  function renderOverlays() {
    const s = store.state;
    for (const [modeKey, panel] of Object.entries(panels)) {
      panel.classList.toggle('hidden', s.mode !== modeKey);
    }

    if (s.mode === GAME_MODES.ABHISHEKAM) {
      const pct = Math.round(s.temple.abhishekamProgress * 100);
      abhiFill.style.width = `${pct}%`;
      abhiPct.textContent = `${pct}%`;
    } else if (s.mode === GAME_MODES.AARTI) {
      const pct = Math.round(rituals.archana.getProgress() * 100);
      aartiFill.style.width = `${pct}%`;
      aartiPct.textContent = `${pct}%`;
    } else if (s.mode === GAME_MODES.JAPA) {
      const j = s.japa;
      const mantra = MANTRAS[j.mantraId] || MANTRAS.panchakshari;
      malaCounter.textContent = `${j.beadCount} / ${j.targetBeads}`;
      malaCompletedEl.textContent = `Malas: ${j.malasCompleted}`;
      japaModeBtn.textContent = j.targetBeads === 12 ? 'Switch to 108-Bead Purna' : 'Switch to 12-Bead Laghu';

      document.querySelectorAll('[data-mantra-id]').forEach((b) => {
        b.classList.toggle('active-pill', b.getAttribute('data-mantra-id') === j.mantraId);
      });

      mantraDevEl.innerHTML = mantra.devanagari
        .map((syl, idx) => `<span class="${idx === j.activeSyllableIndex ? 'lit-syl' : ''}">${syl}</span>`)
        .join(' ');
      mantraIastEl.innerHTML = mantra.iast
        .map((syl, idx) => `<span class="${idx === j.activeSyllableIndex ? 'lit-syl' : ''}">${syl}</span>`)
        .join(' ');
      mantraMeaningEl.textContent = mantra.meaning;
      renderMalaSvg(j.targetBeads, j.beadCount);
    } else if (s.mode === GAME_MODES.DHYANA) {
      const d = s.dhyana;
      dhyanaTitle.textContent = `Dhyana • ${rituals.dhyana.locationName}`;
      let scale = 1.0;
      let label = 'Inhale Steadily (4s)';
      if (d.breathPhase === 'INHALE') {
        scale = 0.68 + d.phaseProgress * 0.56;
        label = rituals.dhyana.autoGuide ? 'Inhale Deeply… (4s)' : 'Hold Space / Button to Inhale (4s)';
      } else if (d.breathPhase === 'HOLD') {
        scale = 1.24;
        label = 'Kumbhaka — Hold Gently (4s)';
      } else {
        scale = 1.24 - d.phaseProgress * 0.56;
        label = rituals.dhyana.autoGuide ? 'Exhale Softly… (6s)' : 'Release to Exhale (6s)';
      }
      breathRing.style.transform = `scale(${scale.toFixed(3)})`;
      breathPhaseEl.textContent = label;
      breathStatsEl.textContent = `Cycles: ${d.breathCycles} • Stillness: ${Math.round(d.stillness * 100)}%`;
      breathAutoBtn.textContent = rituals.dhyana.autoGuide ? 'Auto-Guide: On' : 'Auto-Guide: Off';
    }
  }

  store.subscribe(() => renderOverlays());
  renderOverlays();
}

