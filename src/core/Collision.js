import * as THREE from 'three';

// Lightweight AABB world collision + ray-AABB occlusion helpers
export class CollisionWorld {
  constructor() {
    this.boxes = []; // Array of { minX, maxX, minY, maxY, minZ, maxZ, tag }
  }

  clear() {
    this.boxes.length = 0;
  }

  addBox(cx, cy, cz, w, h, d, tag = 'solid') {
    const hw = w * 0.5;
    const hh = h * 0.5;
    const hd = d * 0.5;
    this.boxes.push({
      minX: cx - hw,
      maxX: cx + hw,
      minY: cy - hh,
      maxY: cy + hh,
      minZ: cz - hd,
      maxZ: cz + hd,
      tag
    });
  }

  // Resolve horizontal cylinder/AABB pushout + vertical floor/ceiling for an entity
  // pos is feet position { x, y, z }, vel is { x, y, z }
  moveEntity(pos, vel, radius, height, dt, stepHeight = 0.42) {
    // 1. Horizontal X & Z separately for crisp wall sliding
    pos.x += vel.x * dt;
    this._resolveHorizontal(pos, radius, height, stepHeight, 'x');

    pos.z += vel.z * dt;
    this._resolveHorizontal(pos, radius, height, stepHeight, 'z');

    // 2. Vertical Y
    pos.y += vel.y * dt;
    let grounded = false;

    if (pos.y <= 0) {
      pos.y = 0;
      if (vel.y < 0) vel.y = 0;
      grounded = true;
    }

    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (
        pos.x + radius > b.minX &&
        pos.x - radius < b.maxX &&
        pos.z + radius > b.minZ &&
        pos.z - radius < b.maxZ
      ) {
        // Landing on top of box
        if (vel.y <= 0 && pos.y <= b.maxY && pos.y >= b.maxY - 0.65) {
          pos.y = b.maxY;
          vel.y = 0;
          grounded = true;
        } else if (vel.y > 0 && pos.y + height > b.minY && pos.y < b.minY) {
          pos.y = b.minY - height;
          vel.y = 0;
        }
      }
    }

    return grounded;
  }

  _resolveHorizontal(pos, radius, height, stepHeight, axis) {
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      // Vertical overlap check (allow stepping onto low ledges <= stepHeight)
      if (pos.y + height <= b.minY + 0.02 || pos.y >= b.maxY - 0.02) continue;

      if (
        pos.x + radius > b.minX &&
        pos.x - radius < b.maxX &&
        pos.z + radius > b.minZ &&
        pos.z - radius < b.maxZ
      ) {
        // Step up onto low ramp/curb if feasible
        if (b.maxY - pos.y <= stepHeight && b.maxY - pos.y > 0) {
          pos.y = b.maxY;
          continue;
        }
        if (axis === 'x') {
          const pushLeft = b.minX - (pos.x + radius);
          const pushRight = b.maxX - (pos.x - radius);
          pos.x += Math.abs(pushLeft) < Math.abs(pushRight) ? pushLeft : pushRight;
        } else {
          const pushBack = b.minZ - (pos.z + radius);
          const pushFront = b.maxZ - (pos.z - radius);
          pos.z += Math.abs(pushBack) < Math.abs(pushFront) ? pushBack : pushFront;
        }
      }
    }
  }

  // Returns nearest hit distance along ray, or maxDist if clear
  raycast(origin, dir, maxDist = 200) {
    let closest = maxDist;
    const invX = dir.x !== 0 ? 1 / dir.x : 1e9;
    const invY = dir.y !== 0 ? 1 / dir.y : 1e9;
    const invZ = dir.z !== 0 ? 1 / dir.z : 1e9;

    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      const t1 = (b.minX - origin.x) * invX;
      const t2 = (b.maxX - origin.x) * invX;
      const t3 = (b.minY - origin.y) * invY;
      const t4 = (b.maxY - origin.y) * invY;
      const t5 = (b.minZ - origin.z) * invZ;
      const t6 = (b.maxZ - origin.z) * invZ;

      const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4), Math.min(t5, t6));
      const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4), Math.max(t5, t6));

      if (tmax >= 0 && tmin <= tmax && tmin >= 0 && tmin < closest) {
        closest = tmin;
      }
    }
    return closest;
  }

  hasLineOfSight(from, to) {
    const dir = new THREE.Vector3().subVectors(to, from);
    const dist = dir.length();
    if (dist < 0.01) return true;
    dir.divideScalar(dist);
    const hit = this.raycast(from, dir, dist);
    return hit >= dist - 0.15;
  }

  // Simple point containment check (used for camera lean clipping guard)
  isPointBlocked(pt, pad = 0.22) {
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (
        pt.x > b.minX - pad &&
        pt.x < b.maxX + pad &&
        pt.y > b.minY - pad &&
        pt.y < b.maxY + pad &&
        pt.z > b.minZ - pad &&
        pt.z < b.maxZ + pad
      ) {
        return true;
      }
    }
    return false;
  }
}
