/**
 * Layout data for the outdoor "Waterfall Range" south of the Welcome Atrium.
 * Pure data (no three.js) so collisions can be unit tested.
 *
 *   z=8   building facade with the doorway from the atrium
 *         ┌──────────────── grass, path, console ───────────────┐
 *   z~16  │ trees           shooting area                 trees │
 *   z~24  │            pond (targets float above it)            │
 *   z=30  └───────────── cliff + waterfall ───────────────────┘
 */

export const RANGE_BOUNDS = { minX: -12, maxX: 12, minZ: 8, maxZ: 30 };

export const POND = { x: 0, z: 24.4, radius: 4.7 };
export const WATERFALL = { x: 0, z: 29.5, width: 3.4, top: 8.4 };

/** Where training targets may appear (over the pond, in front of the falls). */
export const TARGET_FIELD = { minX: -7, maxX: 7, minZ: 18.5, maxZ: 27.5, minY: 1.3, maxY: 4.4 };

/** Deterministic pseudo-random generator so the scene looks the same on every visit. */
export const seeded = (seed) => {
  let value = seed % 2147483647;
  if (value <= 0) value += 2147483646;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
};

/** [x, z, scale] */
export const TREES = [
  [-10.6, 13.0, 1.1],
  [-8.7, 12.6, 0.9],
  [-10.8, 14.8, 1.25],
  [-9.0, 17.4, 1.0],
  [-10.6, 20.1, 1.3],
  [-8.4, 22.7, 0.95],
  [-10.2, 25.5, 1.2],
  [-7.6, 27.8, 1.05],
  [10.4, 12.8, 1.0],
  [8.8, 13.6, 1.2],
  [10.7, 16.1, 0.95],
  [9.0, 18.9, 1.15],
  [10.5, 21.7, 1.3],
  [8.2, 24.7, 1.0],
  [10.4, 27.1, 1.2],
  [7.4, 28.4, 0.9],
  [-5.6, 28.9, 1.1],
  [5.8, 29.0, 1.0],
];

/** Free-standing boulders inside the walkable area: [x, z, scale]. */
export const BOULDERS = [
  [-6.4, 19.2, 0.9],
  [6.8, 20.2, 1.1],
  [-4.4, 16.2, 0.55],
  [5.2, 15.4, 0.65],
];

/** Outer face of the building's south wall; nothing outdoors may reach past it. */
export const BUILDING_EDGE = 8.25;
/** Rock radius per unit scale, including surface bumps and the cliff's 1.15 x/z stretch. */
export const ROCK_REACH = 1.42;
/** Tree canopy reach per unit of the realistic trees' instance scale. */
export const CANOPY_REACH = 3.7;
export const treeScale = (s) => 0.85 + s * 0.35;

/** Cliff rocks around the edge (outside or on the invisible boundary): [x, y, z, scale]. */
export const CLIFF_ROCKS = (() => {
  const rand = seeded(42);
  const rocks = [];
  const add = (x, z, layers, outward) => {
    for (let layer = 0; layer < layers; layer += 1) {
      const rz = z + (rand() - 0.5) * 0.8 + outward[1] * layer * 0.35;
      // Rocks near the building facade (z = 8) must not poke into the rooms behind it.
      const clearance = (rz - BUILDING_EDGE - 0.4) / ROCK_REACH;
      const scale = Math.min(1.5 + rand() * 1.1 - layer * 0.12, clearance);
      const rx = x + (rand() - 0.5) * 0.8 + outward[0] * layer * 0.35;
      const ry = layer * 2.1 + rand() * 0.5;
      if (scale >= 0.45) rocks.push([rx, ry, rz, scale]);
    }
  };
  for (let z = 9; z <= 30; z += 1.9) {
    add(-13.1, z, 3, [-1, 0]);
    add(13.1, z, 3, [1, 0]);
  }
  for (let x = -12; x <= 12; x += 1.8) {
    // Leave a recess behind the waterfall so the water sheet stays visible.
    const recess = Math.abs(x - WATERFALL.x) < 2.4 ? 1.3 : 0;
    add(x, 31.1 + recess, 4, [0, 1]);
  }
  return rocks;
})();

/** Rocks ringing the pond: [x, z, scale]. */
export const POND_ROCKS = (() => {
  const rand = seeded(7);
  return Array.from({ length: 16 }, (_, i) => {
    const angle = (i / 16) * Math.PI * 2 + rand() * 0.2;
    const r = POND.radius + 0.15 + rand() * 0.25;
    return [POND.x + Math.cos(angle) * r, POND.z + Math.sin(angle) * r, 0.35 + rand() * 0.35];
  });
})();

/** Stepping stones from the doorway into the clearing: [x, z, scale, yaw]. */
export const PATH_STONES = (() => {
  const rand = seeded(99);
  const stones = [];
  for (let z = 8.6; z < 16; z += 0.78) {
    stones.push([(rand() - 0.5) * 0.5, z, 0.45 + rand() * 0.2, rand() * Math.PI]);
  }
  return stones;
})();

const inPond = (x, z, margin = 0) => Math.hypot(x - POND.x, z - POND.z) < POND.radius + margin;
const onPath = (x, z) => Math.abs(x) < 0.9 && z < 16.4;

/** Random scatter points for grass, flowers and fireflies, avoiding pond and path. */
export const scatter = (count, seed, { margin = 0.6, avoidPath = true } = {}) => {
  const rand = seeded(seed);
  const points = [];
  let guard = 0;
  while (points.length < count && guard < count * 20) {
    guard += 1;
    const x = RANGE_BOUNDS.minX + 0.4 + rand() * (RANGE_BOUNDS.maxX - RANGE_BOUNDS.minX - 0.8);
    const z = RANGE_BOUNDS.minZ + 0.4 + rand() * (RANGE_BOUNDS.maxZ - RANGE_BOUNDS.minZ - 1.2);
    if (inPond(x, z, margin)) continue;
    if (avoidPath && onPath(x, z)) continue;
    points.push([x, z, rand()]);
  }
  return points;
};

const box = (x, z, hx, hz) => ({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz });

/** Solid bounds in the range: pond (as an octagon of boxes), tree trunks and boulders. */
export const NATURE_BOUNDS = (() => {
  const r = POND.radius + 0.35;
  return [
    box(POND.x, POND.z, r * 0.95, r * 0.4),
    box(POND.x, POND.z, r * 0.72, r * 0.72),
    box(POND.x, POND.z, r * 0.4, r * 0.95),
    ...TREES.map(([x, z, s]) => box(x, z, 0.32 * s, 0.32 * s)),
    ...BOULDERS.map(([x, z, s]) => box(x, z, 0.75 * s, 0.75 * s)),
  ];
})();

/** Marked spot with a clear view of the target field; rounds start here. */
export const SHOOTING_MARK = { x: 0.3, z: 12.2, yaw: Math.PI };
