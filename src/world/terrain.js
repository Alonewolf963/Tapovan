import * as THREE from 'three';
import { TERRAIN_SEGMENTS, TERRAIN_SIZE } from '../config/constants.js';
import { lerp, noise2D } from '../math/noise.js';
import { getSurfaceWeights, getTerrainHeight } from './terrainMath.js';

/**
 * Builds the procedural displaced terrain mesh with blended forest floor,
 * moss, ochre footpath, shoreline sand, and cliff rock vertex colors.
 */
export function createTerrainMesh(textures) {
  const geometry = new THREE.PlaneGeometry(
    TERRAIN_SIZE,
    TERRAIN_SIZE,
    TERRAIN_SEGMENTS,
    TERRAIN_SEGMENTS
  );
  geometry.rotateX(-Math.PI / 2);

  const posAttr = geometry.attributes.position;
  const count = posAttr.count;
  const colors = new Float32Array(count * 3);

  const grassA = new THREE.Color(0x3a5f2b);
  const grassB = new THREE.Color(0x4c7432);
  const courtyardMoss = new THREE.Color(0x6c7c48);
  const pathCol = new THREE.Color(0x8e6f49);
  const sandCol = new THREE.Color(0xa68e66);
  const rockCol = new THREE.Color(0x635d56);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = getTerrainHeight(x, z);
    posAttr.setY(i, y);

    const w = getSurfaceWeights(x, z, y);
    const patch = noise2D(x * 0.045, z * 0.045) * 0.5 + 0.5;
    tmpCol.copy(grassA).lerp(grassB, patch);

    if (w.courtyard > 0.01) {
      tmpCol.lerp(courtyardMoss, w.courtyard * 0.65);
    }
    if (w.path > 0.01) {
      tmpCol.lerp(pathCol, w.path * 0.85);
    }
    if (w.sand > 0.01) {
      tmpCol.lerp(sandCol, w.sand);
    }
    if (w.rock > 0.01) {
      tmpCol.lerp(rockCol, w.rock);
    }

    // Slight darkening near steep slopes / forest hollows
    const shade = lerp(0.82, 1.04, patch);
    colors[i * 3] = tmpCol.r * shade;
    colors[i * 3 + 1] = tmpCol.g * shade;
    colors[i * 3 + 2] = tmpCol.b * shade;
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: textures.ground.map,
    normalMap: textures.ground.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.94,
    metalness: 0.02
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.name = 'TapovanTerrain';
  return mesh;
}

