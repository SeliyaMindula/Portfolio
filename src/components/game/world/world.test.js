import { EDUCATION, EXPERIENCE, PROJECTS, SKILL_GROUPS } from "../../../data/portfolio";
import { isBlocked, moveWithCollisions } from "../engine/collision";
import { findTarget } from "../engine/interaction";
import { DECOR_BOUNDS, PLAYER_RADIUS, ROOMS, SPAWN, WALL_BOUNDS, WALLS, WORLD, roomAt } from "./layout";
import { STATIONS } from "./stations";

const colliders = [...WALL_BOUNDS, ...DECOR_BOUNDS, ...STATIONS.map((station) => station.obstacle)];

/** Flood-fill the walkable floor on a 0.25 m grid starting at the spawn point. */
const reachableCells = () => {
  const step = 0.25;
  const key = (x, z) => `${x.toFixed(2)},${z.toFixed(2)}`;
  const seen = new Set();
  const cells = [];
  const start = { x: Math.round(SPAWN.x / step) * step, z: Math.round(SPAWN.z / step) * step };
  const queue = [start];
  seen.add(key(start.x, start.z));

  while (queue.length) {
    const cell = queue.shift();
    cells.push(cell);
    [
      [step, 0],
      [-step, 0],
      [0, step],
      [0, -step],
    ].forEach(([dx, dz]) => {
      const x = cell.x + dx;
      const z = cell.z + dz;
      const id = key(x, z);
      if (seen.has(id)) return;
      if (x < WORLD.minX || x > WORLD.maxX || z < WORLD.minZ || z > WORLD.maxZ) return;
      seen.add(id);
      if (!isBlocked(x, z, PLAYER_RADIUS, colliders)) queue.push({ x, z });
    });
  }
  return cells;
};

describe("3D world layout", () => {
  it("spawns the player on open floor inside the welcome room", () => {
    expect(isBlocked(SPAWN.x, SPAWN.z, PLAYER_RADIUS, colliders)).toBe(false);
    expect(roomAt(SPAWN.x, SPAWN.z).id).toBe("welcome");
  });

  it("builds walls with eight doorways", () => {
    expect(WALLS.doors).toHaveLength(8);
    expect(WALLS.lintels).toHaveLength(8);
  });

  it("represents every portfolio record as a station", () => {
    const count = (prefix) => STATIONS.filter((station) => station.id.startsWith(prefix)).length;
    expect(count("project-")).toBe(PROJECTS.length);
    expect(count("job-")).toBe(EXPERIENCE.length);
    expect(count("edu-")).toBe(EDUCATION.length);
    expect(count("skill-")).toBe(SKILL_GROUPS.length);
    ["welcome", "directory", "skills-core", "contact", "cv", "portal", "range"].forEach((id) =>
      expect(STATIONS.some((station) => station.id === id)).toBe(true)
    );
  });

  it("keeps every station inside its room and clear of the walls", () => {
    STATIONS.forEach((station) => {
      const [x, , z] = station.position;
      expect(roomAt(x, z)?.id).toBe(station.room);
      const { obstacle } = station;
      WALL_BOUNDS.forEach((wall) => {
        const overlaps =
          obstacle.minX < wall.maxX - 0.08 &&
          obstacle.maxX > wall.minX + 0.08 &&
          obstacle.minZ < wall.maxZ - 0.08 &&
          obstacle.maxZ > wall.minZ + 0.08;
        expect({ id: station.id, overlaps }).toEqual({ id: station.id, overlaps: false });
      });
    });
  });

  it("lets the player walk from the spawn into every room", () => {
    const cells = reachableCells();
    ROOMS.forEach((room) => {
      const inside = cells.some(
        (cell) => cell.x > room.minX + 1 && cell.x < room.maxX - 1 && cell.z > room.minZ + 1 && cell.z < room.maxZ - 1
      );
      expect({ room: room.id, inside }).toEqual({ room: room.id, inside: true });
      expect(isBlocked(room.entry.x, room.entry.z, PLAYER_RADIUS, colliders)).toBe(false);
    });
  });

  it("makes every station interactable from some reachable spot", () => {
    const cells = reachableCells();
    STATIONS.forEach((station) => {
      const [fx, fz] = station.focus;
      const usable = cells.some((cell) => {
        const yaw = Math.atan2(-(fx - cell.x), -(fz - cell.z));
        return findTarget([station], cell.x, cell.z, yaw, WALL_BOUNDS) === station;
      });
      expect({ id: station.id, usable }).toEqual({ id: station.id, usable: true });
    });
  });
});

describe("collision", () => {
  const wall = { minX: -1, maxX: 1, minZ: -0.2, maxZ: 0.2 };

  it("stops the player at a wall", () => {
    const end = moveWithCollisions(0, 2, 0, -5, 0.35, [wall]);
    expect(end.z).toBeGreaterThanOrEqual(0.2 + 0.35 - 1e-6);
  });

  it("slides along a wall when moving diagonally", () => {
    const end = moveWithCollisions(0, 1, 1, -1, 0.35, [wall]);
    expect(end.x).toBeGreaterThan(0.5);
    expect(end.z).toBeGreaterThanOrEqual(0.55 - 1e-6);
  });

  it("does not tunnel through a thin wall in one large step", () => {
    const end = moveWithCollisions(0, 2, 0, -40, 0.35, [wall]);
    expect(end.z).toBeGreaterThan(0);
  });
});

describe("interaction targeting", () => {
  const target = { id: "t", focus: [0, -2] };

  it("targets a station in front and within range", () => {
    expect(findTarget([target], 0, 0, 0, [])).toBe(target);
  });

  it("ignores stations behind the player", () => {
    expect(findTarget([target], 0, 0, Math.PI, [])).toBeNull();
  });

  it("ignores stations behind a wall", () => {
    expect(findTarget([target], 0, 0, 0, [{ minX: -1, maxX: 1, minZ: -1.2, maxZ: -0.8 }])).toBeNull();
  });
});
