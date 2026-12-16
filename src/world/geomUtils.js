import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Safely merges heterogeneous BufferGeometries (Box, Cylinder, Lathe, Sphere, etc.)
 * by converting all inputs to non-indexed geometries with matching position, normal,
 * and uv attributes before calling BufferGeometryUtils.mergeGeometries.
 * @param {THREE.BufferGeometry[]} geometries
 * @returns {THREE.BufferGeometry}
 */
export function safeMergeGeometries(geometries) {
  const normalized = [];
  for (const g of geometries) {
    const geom = g.index ? g.toNonIndexed() : g.clone();
    if (!geom.getAttribute('normal')) {
      geom.computeVertexNormals();
    }
    if (!geom.getAttribute('uv')) {
      const count = geom.getAttribute('position').count;
      geom.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    // Strip extra attributes like vertex colors unless uniformly present
    for (const key of Object.keys(geom.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        geom.deleteAttribute(key);
      }
    }
    normalized.push(geom);
  }
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  if (!merged) {
    throw new Error('safeMergeGeometries failed to merge geometries');
  }
  return merged;
}

