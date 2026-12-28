import { hasLineOfSight } from "./collision";

export const INTERACT_DISTANCE = 3.2;
const MIN_FACING = Math.cos((55 * Math.PI) / 180);

/** Horizontal look direction for a camera yaw (yaw 0 looks toward -Z). */
export const forwardFromYaw = (yaw) => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });

/**
 * Pick the station the player is looking at: close enough, roughly in front
 * of the camera, and not hidden behind a wall.
 */
export const findTarget = (stations, x, z, yaw, walls, maxDistance = INTERACT_DISTANCE) => {
  const forward = forwardFromYaw(yaw);
  let best = null;
  let bestScore = Infinity;

  for (let i = 0; i < stations.length; i += 1) {
    const station = stations[i];
    const [fx, fz] = station.focus;
    const dx = fx - x;
    const dz = fz - z;
    const dist = Math.hypot(dx, dz);
    if (dist > maxDistance) continue;

    const facing = dist < 0.001 ? 1 : (dx * forward.x + dz * forward.z) / dist;
    if (facing < MIN_FACING) continue;
    if (!hasLineOfSight(x, z, fx, fz, walls)) continue;

    // Prefer what is closest to the centre of the view, then what is nearest.
    const score = dist * (2.2 - facing);
    if (score < bestScore) {
      bestScore = score;
      best = station;
    }
  }

  return best;
};
