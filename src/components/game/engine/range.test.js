import { accuracy, pickTarget, pointsFor, raySphere, spawnInterval, targetLifetime, ROUND_SECONDS } from "./range";
import { NATURE_BOUNDS, POND, TARGET_FIELD, TREES } from "../world/nature";

const origin = { x: 0, y: 1.6, z: 0 };
const forward = { x: 0, y: 0, z: 1 };

describe("range rules", () => {
  it("hits a sphere straight ahead and reports the distance", () => {
    expect(raySphere(origin, forward, { x: 0, y: 1.6, z: 10 }, 0.5)).toBeCloseTo(9.5);
  });

  it("misses a sphere off to the side or behind", () => {
    expect(raySphere(origin, forward, { x: 2, y: 1.6, z: 10 }, 0.5)).toBeNull();
    expect(raySphere(origin, forward, { x: 0, y: 1.6, z: -10 }, 0.5)).toBeNull();
  });

  it("picks the nearest active target and ignores inactive ones", () => {
    const targets = [
      { active: true, x: 0, y: 1.6, z: 12 },
      { active: false, x: 0, y: 1.6, z: 5 },
      { active: true, x: 0, y: 1.6, z: 8 },
    ];
    expect(pickTarget(origin, forward, targets)).toEqual({ index: 2, distance: 7.5 });
  });

  it("scales points with the combo up to the cap", () => {
    expect(pointsFor(1)).toBe(100);
    expect(pointsFor(3)).toBe(300);
    expect(pointsFor(20)).toBe(500);
  });

  it("speeds up as the round goes on", () => {
    expect(spawnInterval(ROUND_SECONDS)).toBeLessThan(spawnInterval(0));
    expect(targetLifetime(ROUND_SECONDS)).toBeLessThan(targetLifetime(0));
  });

  it("computes accuracy safely", () => {
    expect(accuracy(0, 0)).toBe(0);
    expect(accuracy(3, 4)).toBe(75);
  });
});

describe("nature layout", () => {
  it("keeps the target field over open ground in front of the falls", () => {
    expect(TARGET_FIELD.minZ).toBeGreaterThan(16);
    expect(Math.abs(POND.x)).toBeLessThan(TARGET_FIELD.maxX);
  });

  it("gives every tree trunk a collider", () => {
    expect(NATURE_BOUNDS.length).toBeGreaterThanOrEqual(TREES.length);
  });
});

describe("shooting mark", () => {
  it("is open, walkable ground inside the range", () => {
    // eslint-disable-next-line global-require
    const { SHOOTING_MARK } = require("../world/nature");
    // eslint-disable-next-line global-require
    const { DECOR_BOUNDS, PLAYER_RADIUS, WALL_BOUNDS, roomAt } = require("../world/layout");
    // eslint-disable-next-line global-require
    const { STATIONS } = require("../world/stations");
    // eslint-disable-next-line global-require
    const { isBlocked } = require("./collision");
    const solids = [...WALL_BOUNDS, ...DECOR_BOUNDS, ...STATIONS.map((s) => s.obstacle)];
    expect(roomAt(SHOOTING_MARK.x, SHOOTING_MARK.z).id).toBe("range");
    expect(isBlocked(SHOOTING_MARK.x, SHOOTING_MARK.z, PLAYER_RADIUS, solids)).toBe(false);
  });
});

describe("outdoor scenery stays outside the building", () => {
  // eslint-disable-next-line global-require
  const nature = require("../world/nature");

  it("keeps every cliff rock clear of the facade", () => {
    nature.CLIFF_ROCKS.forEach(([x, , z, s]) => {
      const reach = z - nature.ROCK_REACH * s;
      expect({ x, z, clear: reach >= nature.BUILDING_EDGE - 1e-6 }).toEqual({ x, z, clear: true });
    });
  });

  it("keeps every tree canopy clear of the facade", () => {
    nature.TREES.forEach(([x, z, s]) => {
      const reach = z - nature.CANOPY_REACH * nature.treeScale(s);
      expect({ x, z, clear: reach >= nature.BUILDING_EDGE }).toEqual({ x, z, clear: true });
    });
  });
});
