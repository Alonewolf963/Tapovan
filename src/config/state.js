/**
 * Reactive centralized game state for Tapovan.
 * Keeps all exploration, inventory, temple ritual, Japa, and Dhyana progress
 * decoupled from rendering and audio modules.
 */

export const GAME_MODES = {
  TITLE: 'TITLE',
  EXPLORE: 'EXPLORE',
  ABHISHEKAM: 'ABHISHEKAM',
  AARTI: 'AARTI',
  JAPA: 'JAPA',
  DHYANA: 'DHYANA'
};

export function createInitialState() {
  return {
    mode: GAME_MODES.TITLE,
    timeOfDay: 6.55, // Golden morning sunlight filtering through Tapovan
    timeSpeed: 0.045, // ~9 real minutes per full 24h cycle
    autoCycleTime: true,
    shraddha: 12,
    showGuide: typeof window !== 'undefined' ? window.innerWidth > 820 : true,
    muted: false,
    quality: 'high', // 'high' | 'medium'
    inventory: {
      snanaPurified: false,
      kamandaluFilled: false,
      bilvaCount: 0,
      pushpaCount: 0,
      dhoopCount: 0
    },
    temple: {
      ghantaRung: false,
      nandiDarshan: false,
      abhishekamProgress: 0, // 0..1
      lingamWetness: 0, // 0..1
      bilvaOffered: 0,
      flowersOffered: 0,
      vibhutiApplied: false,
      dhoopLit: false,
      diyasLit: false,
      aartiCompleted: false
    },
    japa: {
      mantraId: 'panchakshari',
      beadCount: 0,
      targetBeads: 12, // 12 (Laghu) or 108 (Purna)
      malasCompleted: 0,
      activeSyllableIndex: -1,
      lastChantAt: 0
    },
    dhyana: {
      breathPhase: 'INHALE', // 'INHALE' | 'HOLD' | 'EXHALE'
      phaseProgress: 0,
      breathCycles: 0,
      totalMeditatedSec: 0,
      stillness: 0
    },
    statusToast: null,
    activePrompt: null
  };
}

export class GameStateStore {
  constructor(initial = createInitialState()) {
    this.state = initial;
    this._listeners = new Set();
  }

  /**
   * Subscribe to state updates. Returns an unsubscribe function.
   * @param {(state: ReturnType<createInitialState>, event?: string) => void} listener
   */
  subscribe(listener) {
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  /**
   * Notify all listeners of a state change.
   * @param {string} [event]
   */
  emit(event = 'update') {
    for (const fn of this._listeners) {
      fn(this.state, event);
    }
  }

  setMode(mode) {
    if (this.state.mode === mode) return;
    this.state.mode = mode;
    this.emit('mode');
  }

  addShraddha(amount) {
    this.state.shraddha = Math.min(108, Math.max(0, this.state.shraddha + amount));
    this.emit('shraddha');
  }

  showToast(message, subtext = '', durationMs = 3600) {
    this.state.statusToast = {
      message,
      subtext,
      expiresAt: performance.now() + durationMs
    };
    this.emit('toast');
  }

  /**
   * Checks high-level Nitya Puja step completion flags for the optional guide.
   */
  getPujaChecklistStatus() {
    const { inventory, temple, japa, dhyana } = this.state;
    return {
      snana: inventory.snanaPurified && inventory.kamandaluFilled,
      gather: inventory.bilvaCount + temple.bilvaOffered > 0 && inventory.pushpaCount + temple.flowersOffered > 0,
      ghanta: temple.ghantaRung && temple.nandiDarshan,
      abhishekam: temple.abhishekamProgress >= 0.99,
      archana:
        temple.bilvaOffered > 0 &&
        temple.vibhutiApplied &&
        temple.diyasLit &&
        temple.aartiCompleted,
      japa: japa.malasCompleted > 0 || japa.beadCount >= 5,
      dhyana: dhyana.breathCycles >= 1 || dhyana.totalMeditatedSec >= 14
    };
  }
}

