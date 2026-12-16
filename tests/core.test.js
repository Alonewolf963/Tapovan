import { getKaalForHour, JAGATI_TOP_Y, LANDMARKS, MANTRAS, TEMPLE_GROUND_Y, WATER_LEVEL } from '../src/config/constants.js';
import { GAME_MODES, GameStateStore } from '../src/config/state.js';
import { createRng, fbm2D, noise2D, noise3D } from '../src/math/noise.js';
import { SpatialHash2D } from '../src/math/spatialHash.js';
import { getTerrainHeight, getWalkableHeight, isDeepKundWater } from '../src/world/terrainMath.js';

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function assertClose(actual, expected, eps, msg) {
  if (Math.abs(actual - expected) > eps) {
    throw new Error(`${msg} (expected ${expected} ± ${eps}, got ${actual})`);
  }
}

export function runCoreTests() {
  const tests = [];
  const test = (name, fn) => tests.push({ name, fn });

  test('Mulberry32 PRNG is deterministic and bounded [0, 1)', () => {
    const a = createRng(108);
    const b = createRng(108);
    for (let i = 0; i < 20; i++) {
      const va = a();
      const vb = b();
      assert(va === vb, 'PRNG outputs diverged for identical seeds');
      assert(va >= 0 && va < 1, `PRNG out of range: ${va}`);
    }
  });

  test('2D/3D noise and fBm stay bounded in [-1, 1]', () => {
    for (let i = -10; i <= 10; i++) {
      const n2 = noise2D(i * 0.37, i * -0.51);
      const n3 = noise3D(i * 0.21, i * 0.43, i * -0.19);
      const f = fbm2D(i * 0.15, i * 0.25, 4);
      assert(n2 >= -1 && n2 <= 1, `noise2D out of range: ${n2}`);
      assert(n3 >= -1 && n3 <= 1, `noise3D out of range: ${n3}`);
      assert(f >= -1 && f <= 1, `fbm2D out of range: ${f}`);
    }
  });

  test('Terrain flattens temple clearing and Jagati plinth accurately', () => {
    assertClose(getTerrainHeight(0, 0), TEMPLE_GROUND_Y, 0.05, 'Temple plateau center height');
    assertClose(getTerrainHeight(12, 10), TEMPLE_GROUND_Y, 0.15, 'Courtyard ground height');
    assertClose(getWalkableHeight(0, 0), JAGATI_TOP_Y, 0.01, 'Jagati deck elevation');
    assertClose(getWalkableHeight(0, -6.8), JAGATI_TOP_Y, 0.01, 'Garbhagriha deck elevation');

    // Front stair ramp rises monotonically from z=15.4 -> z=12.7
    const hBottom = getWalkableHeight(0, 15.4);
    const hMid = getWalkableHeight(0, 14.0);
    const hTop = getWalkableHeight(0, 12.7);
    assert(hBottom < hMid && hMid < hTop, `Stairs not rising monotonically: ${hBottom}, ${hMid}, ${hTop}`);
  });

  test('Sacred Kund basin is deep at center and walkable at Ghat shore', () => {
    const centerY = getTerrainHeight(LANDMARKS.kundCenter.x, LANDMARKS.kundCenter.z);
    assert(centerY < WATER_LEVEL - 0.8, `Kund center not submerged: ${centerY}`);
    assert(isDeepKundWater(LANDMARKS.kundCenter.x, LANDMARKS.kundCenter.z), 'Kund center should block deep wading');
    assert(!isDeepKundWater(LANDMARKS.ghatSpot.x - 1.5, LANDMARKS.ghatSpot.z), 'Ghat entrance step must stay walkable');
  });

  test('SpatialHash2D resolves circle & box colliders and finds nearest interactables', () => {
    const hash = new SpatialHash2D(6);
    hash.addCircleCollider(5, 5, 1.0, 'pillar');
    hash.addBoxCollider(-2, 2, -5, -4, 'wall');

    const p1 = { x: 5.4, z: 5.0 };
    hash.resolveCollisions(p1, 0.5);
    assert(Math.hypot(p1.x - 5, p1.z - 5) >= 1.49, 'Failed to push out of circle collider');

    const p2 = { x: 0, z: -3.8 };
    hash.resolveCollisions(p2, 0.45);
    assert(p2.z >= -3.56, `Failed to push out of box wall: z=${p2.z}`);

    hash.addInteractable({ id: 'bell', x: 1, z: 1, radius: 3, priority: 1 });
    hash.addInteractable({ id: 'far', x: 20, z: 20, radius: 3, priority: 1 });
    const nearest = hash.queryNearestInteractable({ x: 1.5, z: 1.2 });
    assert(nearest && nearest.item.id === 'bell', 'Nearest interactable lookup failed');
  });

  test('GameStateStore transitions, Shraddha clamping, and Nitya Puja checklist', () => {
    const store = new GameStateStore();
    store.setMode(GAME_MODES.EXPLORE);
    assert(store.state.mode === GAME_MODES.EXPLORE, 'Mode transition failed');

    store.addShraddha(200);
    assert(store.state.shraddha === 108, 'Shraddha should clamp at 108');

    const s = store.state;
    s.inventory.snanaPurified = true;
    s.inventory.kamandaluFilled = true;
    s.inventory.bilvaCount = 3;
    s.inventory.pushpaCount = 2;
    s.temple.ghantaRung = true;
    s.temple.nandiDarshan = true;
    s.temple.abhishekamProgress = 1;
    s.temple.bilvaOffered = 1;
    s.temple.vibhutiApplied = true;
    s.temple.diyasLit = true;
    s.temple.aartiCompleted = true;
    s.japa.malasCompleted = 1;
    s.dhyana.breathCycles = 1;

    const checklist = store.getPujaChecklistStatus();
    for (const [k, v] of Object.entries(checklist)) {
      assert(v === true, `Checklist item ${k} expected true`);
    }
  });

  test('Kaal phases cover 24 hours and Mantra syllable arrays align', () => {
    for (let h = 0; h < 24; h += 0.5) {
      const kaal = getKaalForHour(h);
      assert(kaal && kaal.name && kaal.sanskrit, `Missing Kaal at hour ${h}`);
    }
    for (const m of Object.values(MANTRAS)) {
      assert(
        m.devanagari.length === m.iast.length && m.devanagari.length > 0,
        `Mantra ${m.id} syllable mismatch`
      );
    }
  });

  const results = [];
  let passed = 0;
  let failed = 0;
  for (const t of tests) {
    try {
      t.fn();
      passed += 1;
      results.push({ name: t.name, ok: true });
    } catch (err) {
      failed += 1;
      results.push({ name: t.name, ok: false, error: err.message });
    }
  }

  return { passed, failed, total: tests.length, results };
}

