/**
 * 2D collision helpers for the first-person walker.
 *
 * The world is a flat floor, so collision runs on the XZ plane only:
 * the player is a circle and every solid object is an axis-aligned box
 * `{ minX, maxX, minZ, maxZ }`. This is far cheaper than a physics engine
 * and gives smooth sliding along walls.
 */

const EPSILON = 1e-6;

/** Push a circle out of one box. Returns the corrected centre or null if no overlap. */
const pushOut = (x, z, radius, box) => {
  const closestX = Math.max(box.minX, Math.min(x, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
  const dx = x - closestX;
  const dz = z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) return null;

  if (distSq > EPSILON) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    return { x: x + (dx / dist) * push, z: z + (dz / dist) * push };
  }

  // Centre is inside the box: leave through the nearest face.
  const exits = [
    { d: x - box.minX, x: box.minX - radius, z },
    { d: box.maxX - x, x: box.maxX + radius, z },
    { d: z - box.minZ, x, z: box.minZ - radius },
    { d: box.maxZ - z, x, z: box.maxZ + radius },
  ];
  exits.sort((a, b) => a.d - b.d);
  return { x: exits[0].x, z: exits[0].z };
};

export const circleHitsBox = (x, z, radius, box) => pushOut(x, z, radius, box) !== null;

export const isBlocked = (x, z, radius, boxes) => boxes.some((box) => circleHitsBox(x, z, radius, box));

/**
 * Move a circle by (dx, dz) and resolve collisions so it slides along
 * surfaces instead of stopping dead. Large steps are sub-divided so a fast
 * frame cannot tunnel through a thin wall.
 */
export const moveWithCollisions = (x, z, dx, dz, radius, boxes) => {
  const length = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(length / (radius * 0.5)));
  let px = x;
  let pz = z;

  for (let step = 0; step < steps; step += 1) {
    px += dx / steps;
    pz += dz / steps;
    for (let pass = 0; pass < 3; pass += 1) {
      let moved = false;
      for (let i = 0; i < boxes.length; i += 1) {
        const fix = pushOut(px, pz, radius, boxes[i]);
        if (fix) {
          px = fix.x;
          pz = fix.z;
          moved = true;
        }
      }
      if (!moved) break;
    }
  }

  return { x: px, z: pz };
};

/** True when the segment from (x1, z1) to (x2, z2) crosses the box (slab test). */
export const segmentHitsBox = (x1, z1, x2, z2, box) => {
  let tMin = 0;
  let tMax = 1;
  const dx = x2 - x1;
  const dz = z2 - z1;
  const axes = [
    [dx, x1, box.minX, box.maxX],
    [dz, z1, box.minZ, box.maxZ],
  ];

  for (let i = 0; i < axes.length; i += 1) {
    const [d, origin, min, max] = axes[i];
    if (Math.abs(d) < EPSILON) {
      if (origin < min || origin > max) return false;
    } else {
      let t1 = (min - origin) / d;
      let t2 = (max - origin) / d;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return false;
    }
  }
  return true;
};

export const hasLineOfSight = (x1, z1, x2, z2, blockers) =>
  !blockers.some((box) => segmentHitsBox(x1, z1, x2, z2, box));

/** Axis-aligned footprint of a w×d rectangle centred at (x, z) and rotated by `rotation` around Y. */
export const footprint = (x, z, rotation, width, depth, padding = 0) => {
  const c = Math.abs(Math.cos(rotation));
  const s = Math.abs(Math.sin(rotation));
  const halfX = (width / 2) * c + (depth / 2) * s + padding;
  const halfZ = (width / 2) * s + (depth / 2) * c + padding;
  return { minX: x - halfX, maxX: x + halfX, minZ: z - halfZ, maxZ: z + halfZ };
};
