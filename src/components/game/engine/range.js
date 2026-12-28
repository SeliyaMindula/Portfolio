/**
 * Pure rules for the Waterfall Range target-practice mini game.
 * Rendering lives in RangeGame.jsx; this module has no three.js imports so it
 * can be unit tested.
 */

export const ROUND_SECONDS = 45;
export const COUNTDOWN_SECONDS = 3;
export const TARGET_RADIUS = 0.5;
export const MAX_TARGETS = 6;
export const FIRE_COOLDOWN = 0.16;
export const BASE_POINTS = 100;
export const MAX_COMBO = 5;
export const BEST_KEY = "portfolio3d.rangeBest";

/**
 * Distance along a ray to a sphere, or null when it misses.
 * `dir` must be normalised.
 */
export const raySphere = (origin, dir, centre, radius) => {
  const ox = origin.x - centre.x;
  const oy = origin.y - centre.y;
  const oz = origin.z - centre.z;
  const b = ox * dir.x + oy * dir.y + oz * dir.z;
  const c = ox * ox + oy * oy + oz * oz - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  if (t >= 0) return t;
  const t2 = -b + Math.sqrt(disc);
  return t2 >= 0 ? t2 : null;
};

/** Closest active target hit by the ray: `{ index, distance }` or null. */
export const pickTarget = (origin, dir, targets, radius = TARGET_RADIUS) => {
  let best = null;
  targets.forEach((target, index) => {
    if (!target.active) return;
    const distance = raySphere(origin, dir, target, radius);
    if (distance !== null && (!best || distance < best.distance)) best = { index, distance };
  });
  return best;
};

/** Points for a hit at the given combo (combo starts at 1). */
export const pointsFor = (combo) => BASE_POINTS * Math.min(Math.max(combo, 1), MAX_COMBO);

/** Seconds between spawns: starts relaxed and speeds up as the round goes on. */
export const spawnInterval = (elapsed) => Math.max(0.45, 1.1 - (elapsed / ROUND_SECONDS) * 0.6);

/** How long a target stays before vanishing. Shorter later in the round. */
export const targetLifetime = (elapsed) => Math.max(1.8, 3.6 - (elapsed / ROUND_SECONDS) * 1.6);

export const accuracy = (hits, shots) => (shots ? Math.round((hits / shots) * 100) : 0);

export const readBest = () => {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch (error) {
    return 0;
  }
};

export const writeBest = (score) => {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch (error) {
    // Storage unavailable: best score lasts for this visit only.
  }
};
