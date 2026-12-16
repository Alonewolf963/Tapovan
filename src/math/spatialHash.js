/**
 * 2D spatial hash grid for fast O(1) circle/AABB obstacle collisions
 * and proximity interaction queries across the forest and temple.
 */

export class SpatialHash2D {
  constructor(cellSize = 6) {
    this.cellSize = cellSize;
    this._colliderCells = new Map();
    this._colliders = [];
    this._interactables = [];
  }

  _key(cx, cz) {
    return `${cx},${cz}`;
  }

  _cellBounds(minX, maxX, minZ, maxZ) {
    const cs = this.cellSize;
    return {
      x0: Math.floor(minX / cs),
      x1: Math.floor(maxX / cs),
      z0: Math.floor(minZ / cs),
      z1: Math.floor(maxZ / cs)
    };
  }

  /**
   * Registers a circular static obstacle (e.g., tree trunk, pillar, boulder).
   */
  addCircleCollider(x, z, radius, tag = 'obstacle') {
    const item = { kind: 'circle', x, z, radius, tag };
    this._colliders.push(item);
    const b = this._cellBounds(x - radius, x + radius, z - radius, z + radius);
    for (let cx = b.x0; cx <= b.x1; cx++) {
      for (let cz = b.z0; cz <= b.z1; cz++) {
        const k = this._key(cx, cz);
        let list = this._colliderCells.get(k);
        if (!list) {
          list = [];
          this._colliderCells.set(k, list);
        }
        list.push(item);
      }
    }
    return item;
  }

  /**
   * Registers an axis-aligned rectangular static obstacle (e.g., temple walls).
   */
  addBoxCollider(minX, maxX, minZ, maxZ, tag = 'wall') {
    const item = { kind: 'box', minX, maxX, minZ, maxZ, tag };
    this._colliders.push(item);
    const b = this._cellBounds(minX, maxX, minZ, maxZ);
    for (let cx = b.x0; cx <= b.x1; cx++) {
      for (let cz = b.z0; cz <= b.z1; cz++) {
        const k = this._key(cx, cz);
        let list = this._colliderCells.get(k);
        if (!list) {
          list = [];
          this._colliderCells.set(k, list);
        }
        list.push(item);
      }
    }
    return item;
  }

  /**
   * Pushes a moving entity circle (x, z, radius) cleanly out of nearby colliders.
   * Performs two solver passes for smooth corner sliding.
   * @param {{ x: number, z: number }} pos
   * @param {number} radius
   */
  resolveCollisions(pos, radius = 0.45) {
    const checked = new Set();
    for (let pass = 0; pass < 2; pass++) {
      checked.clear();
      const b = this._cellBounds(pos.x - radius - 1, pos.x + radius + 1, pos.z - radius - 1, pos.z + radius + 1);
      for (let cx = b.x0; cx <= b.x1; cx++) {
        for (let cz = b.z0; cz <= b.z1; cz++) {
          const list = this._colliderCells.get(this._key(cx, cz));
          if (!list) continue;
          for (const col of list) {
            if (checked.has(col)) continue;
            checked.add(col);
            if (col.kind === 'circle') {
              this._resolveCircle(pos, radius, col);
            } else {
              this._resolveBox(pos, radius, col);
            }
          }
        }
      }
    }
  }

  _resolveCircle(pos, radius, col) {
    const dx = pos.x - col.x;
    const dz = pos.z - col.z;
    const minDist = radius + col.radius;
    const distSq = dx * dx + dz * dz;
    if (distSq >= minDist * minDist) return;

    const dist = Math.sqrt(distSq);
    if (dist < 1e-5) {
      pos.z += minDist;
      return;
    }
    const push = minDist - dist;
    pos.x += (dx / dist) * push;
    pos.z += (dz / dist) * push;
  }

  _resolveBox(pos, radius, box) {
    const closestX = Math.max(box.minX, Math.min(pos.x, box.maxX));
    const closestZ = Math.max(box.minZ, Math.min(pos.z, box.maxZ));
    const dx = pos.x - closestX;
    const dz = pos.z - closestZ;
    const distSq = dx * dx + dz * dz;
    if (distSq >= radius * radius) return;

    if (distSq > 1e-6) {
      const dist = Math.sqrt(distSq);
      const push = radius - dist;
      pos.x += (dx / dist) * push;
      pos.z += (dz / dist) * push;
      return;
    }

    // Center is inside box; push out via nearest edge
    const left = Math.abs(pos.x - box.minX);
    const right = Math.abs(box.maxX - pos.x);
    const top = Math.abs(pos.z - box.minZ);
    const bottom = Math.abs(box.maxZ - pos.z);
    const minEdge = Math.min(left, right, top, bottom);
    if (minEdge === left) pos.x = box.minX - radius;
    else if (minEdge === right) pos.x = box.maxX + radius;
    else if (minEdge === top) pos.z = box.minZ - radius;
    else pos.z = box.maxZ + radius;
  }

  /**
   * Registers an interactive zone or collectible item.
   */
  addInteractable(interactable) {
    this._interactables.push(interactable);
    return interactable;
  }

  getInteractables() {
    return this._interactables;
  }

  /**
   * Finds the nearest active interactable within range of `pos`.
   */
  queryNearestInteractable(pos) {
    let best = null;
    let bestScore = Infinity;

    for (const item of this._interactables) {
      if (item.enabled && !item.enabled()) continue;
      const dx = pos.x - item.x;
      const dz = pos.z - item.z;
      const dist = Math.hypot(dx, dz);
      const radius = item.radius ?? 2.6;
      if (dist <= radius) {
        const priorityBias = item.priority ?? 0;
        const score = dist - priorityBias * 0.5;
        if (score < bestScore) {
          bestScore = score;
          best = { item, dist };
        }
      }
    }
    return best;
  }
}

