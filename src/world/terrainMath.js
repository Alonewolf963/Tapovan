import {
  JAGATI_TOP_Y,
  LANDMARKS,
  TEMPLE_GROUND_Y,
  WATER_LEVEL
} from '../config/constants.js';
import { clamp, fbm2D, lerp, noise2D, smoothstep } from '../math/noise.js';

const PATH_SEGMENTS = [
  // Main entrance avenue south of temple
  [0, 14, 0, 36],
  // Temple east stairs -> Kund Ghat
  [10, 1.5, 16, -6],
  [16, -6, LANDMARKS.ghatSpot.x, LANDMARKS.ghatSpot.z],
  // Temple west stairs -> Banyan meditation grove
  [-10, 1.5, -20, 11],
  [-20, 11, LANDMARKS.banyanGrove.x, LANDMARKS.banyanGrove.z],
  // Temple north-west trail -> Hilltop Trishul Shrine
  [-10, -4, -24, -18],
  [-24, -18, LANDMARKS.hilltopShrine.x, LANDMARKS.hilltopShrine.z]
];

export function distanceToSegment2D(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) return Math.hypot(wx, wz);
  const t = clamp((wx * vx + wz * vz) / lenSq, 0, 1);
  return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
}

/**
 * Minimum distance in meters from `(x, z)` to any sacred forest footpath.
 */
export function getPathDistance(x, z) {
  let minDist = Infinity;
  for (const [ax, az, bx, bz] of PATH_SEGMENTS) {
    const d = distanceToSegment2D(x, z, ax, az, bx, bz);
    if (d < minDist) minDist = d;
  }
  return minDist;
}

/**
 * Computes organic radius for the Kund basin at `(x, z)` around `kundCenter`.
 */
function getKundLocalShape(x, z) {
  const dx = x - LANDMARKS.kundCenter.x;
  const dz = z - LANDMARKS.kundCenter.z;
  const dist = Math.hypot(dx, dz);
  const angle = Math.atan2(dz, dx);
  const organicRadius =
    LANDMARKS.kundCenter.radius +
    1.7 * Math.sin(angle * 2.0 + 0.6) +
    0.9 * Math.cos(angle * 3.0 - 0.4);
  return { dist, organicRadius };
}

/**
 * Deterministic terrain height (before temple masonry plinths).
 * Shared across terrain mesh generation, tree placement, and physics grounding.
 * @param {number} x
 * @param {number} z
 * @returns {number}
 */
export function getTerrainHeight(x, z) {
  // Base rolling Indian forest foothills
  const broad = fbm2D(x * 0.011 + 3.1, z * 0.011 - 1.7, 4) * 5.2;
  const detail = fbm2D(x * 0.036 - 5.2, z * 0.036 + 8.4, 3) * 1.15;
  let h = 2.35 + broad + detail;

  // Outer forested valley rim hills (r > 100)
  const rWorld = Math.hypot(x, z);
  const rim = smoothstep(102, 185, rWorld);
  h += rim * (11.5 + 3.0 * noise2D(x * 0.02, z * 0.02));

  // Temple clearing plateau around (0, 0)
  const rTemple = Math.hypot(x, z);
  const templeBlend = 1.0 - smoothstep(15.5, 29.0, rTemple);
  h = lerp(h, TEMPLE_GROUND_Y, templeBlend);

  // Sacred Banyan grove clearing (-28, 18)
  const rBanyan = Math.hypot(x - LANDMARKS.banyanGrove.x, z - LANDMARKS.banyanGrove.z);
  const banyanBlend = 1.0 - smoothstep(7.5, 16.0, rBanyan);
  h = lerp(h, 2.35, banyanBlend);

  // Hilltop Trishul Shrine plateau (-40, -34)
  const rHill = Math.hypot(x - LANDMARKS.hilltopShrine.x, z - LANDMARKS.hilltopShrine.z);
  const hillBlend = 1.0 - smoothstep(5.5, 19.0, rHill);
  h = lerp(h, 7.6, hillBlend);

  // Sacred Forest Kund basin (34, -18)
  const { dist: kundDist, organicRadius } = getKundLocalShape(x, z);
  const kundWall = 1.0 - smoothstep(organicRadius - 2.2, organicRadius + 6.5, kundDist);
  const kundCenterDepth = 1.0 - smoothstep(2.0, organicRadius, kundDist);
  const shoreTarget = lerp(1.5, -1.25, kundCenterDepth);
  h = lerp(h, shoreTarget, kundWall);

  // Ghat entrance bank gentle slope on west shore so player can wade in for Snana
  const dGhat = Math.hypot(x - LANDMARKS.ghatSpot.x, z - LANDMARKS.ghatSpot.z);
  const ghatBlend = 1.0 - smoothstep(3.2, 6.8, dGhat);
  const ghatRamp = lerp(0.18, 1.85, smoothstep(LANDMARKS.ghatSpot.x + 2.5, LANDMARKS.ghatSpot.x - 3.5, x));
  h = lerp(h, ghatRamp, ghatBlend * 0.78);

  // Waterfall cliff rising on NE edge of the Kund
  const dWaterfall = Math.hypot(x - LANDMARKS.waterfall.x, z - LANDMARKS.waterfall.z);
  const cliffMask = 1.0 - smoothstep(3.8, 13.5, dWaterfall);
  h += cliffMask * 9.8;

  // Gentle path smoothing so trails feel walkable
  const pathDist = getPathDistance(x, z);
  if (pathDist < 3.6 && kundDist > organicRadius + 1.0) {
    const smoothNeighborhood =
      (fbm2D((x + 2) * 0.011 + 3.1, z * 0.011 - 1.7, 3) * 4.5 + 2.35);
    const pathFactor = (1.0 - smoothstep(1.1, 3.6, pathDist)) * 0.28;
    h = lerp(h, Math.max(h, smoothNeighborhood), pathFactor * 0.15);
  }

  return h;
}

/**
 * Returns true when `(x, z)` lies inside deep Kund water unsuitable for walking.
 */
export function isDeepKundWater(x, z) {
  const { dist, organicRadius } = getKundLocalShape(x, z);
  if (dist > organicRadius + 1.0) return false;
  return getTerrainHeight(x, z) < WATER_LEVEL - 0.55;
}

/**
 * Walkable elevation including temple Jagati deck, stairs, and stone meditation daises.
 * @param {number} x
 * @param {number} z
 * @returns {number}
 */
export function getWalkableHeight(x, z) {
  const baseH = getTerrainHeight(x, z);

  // Temple Jagati main stone deck
  if (Math.abs(x) <= 8.85 && z >= -12.6 && z <= 12.6) {
    return Math.max(baseH, JAGATI_TOP_Y);
  }

  // Front southern entrance steps (+Z)
  if (Math.abs(x) <= 3.25 && z > 12.6 && z <= 15.6) {
    const t = 1.0 - clamp((z - 12.6) / 3.0, 0, 1);
    return Math.max(baseH, lerp(TEMPLE_GROUND_Y, JAGATI_TOP_Y, t));
  }

  // East & West side entrance steps
  if (Math.abs(z - 1.5) <= 2.15 && Math.abs(x) > 8.85 && Math.abs(x) <= 11.15) {
    const t = 1.0 - clamp((Math.abs(x) - 8.85) / 2.3, 0, 1);
    return Math.max(baseH, lerp(TEMPLE_GROUND_Y, JAGATI_TOP_Y, t));
  }

  // Banyan meditation dais
  const rBanyan = Math.hypot(x - LANDMARKS.banyanGrove.x, z - LANDMARKS.banyanGrove.z);
  if (rBanyan <= 3.35) {
    return Math.max(baseH, 2.75);
  }

  // Hilltop Shrine dais
  const rHill = Math.hypot(x - LANDMARKS.hilltopShrine.x, z - LANDMARKS.hilltopShrine.z);
  if (rHill <= 2.95) {
    return Math.max(baseH, 8.05);
  }

  return baseH;
}

/**
 * Computes approximate terrain surface weights for vertex coloring & foliage rules.
 */
export function getSurfaceWeights(x, z, y) {
  const pathDist = getPathDistance(x, z);
  const path = 1.0 - smoothstep(1.15, 2.7, pathDist);
  const sand = (1.0 - smoothstep(WATER_LEVEL - 0.4, WATER_LEVEL + 0.9, y)) * 0.95;

  // Approximate slope via small offset finite difference
  const eps = 0.9;
  const dx = getTerrainHeight(x + eps, z) - getTerrainHeight(x - eps, z);
  const dz = getTerrainHeight(x, z + eps) - getTerrainHeight(x, z - eps);
  const slope = Math.hypot(dx, dz) / (2 * eps);
  const rock = smoothstep(0.45, 0.95, slope);

  const rTemple = Math.hypot(x, z);
  const courtyard = 1.0 - smoothstep(13.5, 19.0, rTemple);

  return { path, sand, rock, courtyard, slope };
}

