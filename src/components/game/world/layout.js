import { NATURE_BOUNDS } from "./nature";

/**
 * Floor plan of the 3D workspace (metres, top-down, -Z is "north").
 * The Waterfall Range (outdoor, x -12..12, z 8..30) lies south of Welcome.
 *
 *            x=-24      x=-8       x=8       x=24
 *   z=-26  +----------+----------+----------+
 *          | Education| Projects | Contact  |
 *   z=-8   +---[ ]----+---[ ]----+---[ ]----+
 *          |  Skills  [ Welcome  ] Experience|
 *   z=8    +----------+----------+----------+
 *
 * Every room connects to its neighbours through a doorway, so visitors can
 * walk a loop or go straight to the zone they care about.
 */

export const WALL_HEIGHT = 4.6;
export const WALL_THICKNESS = 0.4;
export const DOOR_WIDTH = 3.2;
export const DOOR_HEIGHT = 3.2;
export const EYE_HEIGHT = 1.65;
export const PLAYER_RADIUS = 0.35;

/** Whole walkable world: the building plus the outdoor range to the south. */
export const WORLD = { minX: -24, maxX: 24, minZ: -26, maxZ: 30 };
/** The building, which gets the indoor floor and ceiling. */
export const INDOOR = { minX: -24, maxX: 24, minZ: -26, maxZ: 8 };

export const ROOMS = [
  {
    id: "welcome",
    label: "Welcome",
    title: "Welcome Atrium",
    minX: -8,
    maxX: 8,
    minZ: -8,
    maxZ: 8,
    accent: "#818cf8",
    entry: { x: 0, z: 5.5, yaw: 0 },
  },
  {
    id: "skills",
    label: "Skills",
    title: "Technical Skills Lab",
    minX: -24,
    maxX: -8,
    minZ: -8,
    maxZ: 8,
    accent: "#22d3ee",
    entry: { x: -10.5, z: 0, yaw: Math.PI / 2 },
  },
  {
    id: "experience",
    label: "Experience",
    title: "Experience Gallery",
    minX: 8,
    maxX: 24,
    minZ: -8,
    maxZ: 8,
    accent: "#a78bfa",
    entry: { x: 10.5, z: 0, yaw: -Math.PI / 2 },
  },
  {
    id: "projects",
    label: "Projects",
    title: "Project Studio",
    minX: -8,
    maxX: 8,
    minZ: -26,
    maxZ: -8,
    accent: "#f472b6",
    entry: { x: 0, z: -9.8, yaw: 0 },
  },
  {
    id: "education",
    label: "Education",
    title: "Education Hall",
    minX: -24,
    maxX: -8,
    minZ: -26,
    maxZ: -8,
    accent: "#34d399",
    entry: { x: -15, z: -10.5, yaw: 0.6 },
  },
  {
    id: "contact",
    label: "Contact",
    title: "Contact Terminal",
    minX: 8,
    maxX: 24,
    minZ: -26,
    maxZ: -8,
    accent: "#fbbf24",
    entry: { x: 15, z: -10.5, yaw: -0.6 },
  },
  {
    id: "range",
    label: "Range",
    title: "Waterfall Range",
    minX: -12,
    maxX: 12,
    minZ: 8,
    maxZ: 30,
    accent: "#4ade80",
    outdoor: true,
    entry: { x: 0, z: 10.4, yaw: Math.PI },
  },
];

export const SPAWN = ROOMS[0].entry;

export const roomById = (id) => ROOMS.find((room) => room.id === id);

export const roomAt = (x, z) =>
  ROOMS.find((room) => x >= room.minX && x <= room.maxX && z >= room.minZ && z <= room.maxZ) || null;

/**
 * Wall lines. `axis: "x"` runs along X at z = `at`; `axis: "z"` runs along Z
 * at x = `at`. `doors` lists the centre of each doorway along the line.
 */
const WALL_LINES = [
  { axis: "x", at: 8, from: -24, to: 24, doors: [0] },
  { axis: "x", at: -8, from: -24, to: 24, doors: [-16, 0, 16] },
  { axis: "x", at: -26, from: -24, to: 24, doors: [] },
  { axis: "z", at: -24, from: -26, to: 8, doors: [] },
  { axis: "z", at: -8, from: -26, to: 8, doors: [0, -17] },
  { axis: "z", at: 8, from: -26, to: 8, doors: [0, -17] },
  { axis: "z", at: 24, from: -26, to: 8, doors: [] },
  // Outdoor range: invisible boundaries hidden behind the cliffs.
  { axis: "z", at: -12, from: 8, to: 30, doors: [], hidden: true },
  { axis: "z", at: 12, from: 8, to: 30, doors: [], hidden: true },
  { axis: "x", at: 30, from: -12, to: 12, doors: [], hidden: true },
];

const makeBox = (axis, at, a, b, y0, y1, hidden = false) => {
  const length = b - a;
  const centre = (a + b) / 2;
  const box =
    axis === "x"
      ? { cx: centre, cz: at, sx: length, sz: WALL_THICKNESS }
      : { cx: at, cz: centre, sx: WALL_THICKNESS, sz: length };
  return { ...box, cy: (y0 + y1) / 2, sy: y1 - y0, hidden };
};

export const boxToBounds = (box) => ({
  minX: box.cx - box.sx / 2,
  maxX: box.cx + box.sx / 2,
  minZ: box.cz - box.sz / 2,
  maxZ: box.cz + box.sz / 2,
});

const buildWalls = () => {
  const solid = [];
  const lintels = [];
  const doors = [];
  const pad = WALL_THICKNESS / 2;

  WALL_LINES.forEach((line) => {
    const cuts = [...line.doors].sort((a, b) => a - b);
    let start = line.from - pad;

    cuts.forEach((door) => {
      solid.push(makeBox(line.axis, line.at, start, door - DOOR_WIDTH / 2, 0, WALL_HEIGHT));
      lintels.push(
        makeBox(line.axis, line.at, door - DOOR_WIDTH / 2, door + DOOR_WIDTH / 2, DOOR_HEIGHT, WALL_HEIGHT)
      );
      start = door + DOOR_WIDTH / 2;

      const x = line.axis === "x" ? door : line.at;
      const z = line.axis === "x" ? line.at : door;
      const normal = line.axis === "x" ? { x: 0, z: 1 } : { x: 1, z: 0 };
      const sideA = roomAt(x + normal.x, z + normal.z);
      const sideB = roomAt(x - normal.x, z - normal.z);
      doors.push({ x, z, axis: line.axis, normal, rooms: [sideA.id, sideB.id] });
    });

    solid.push(makeBox(line.axis, line.at, start, line.to + pad, 0, WALL_HEIGHT, Boolean(line.hidden)));
  });

  return { solid, lintels, doors };
};

export const WALLS = buildWalls();

/** Collision bounds for every full-height wall segment. */
export const WALL_BOUNDS = WALLS.solid.map(boxToBounds);

/**
 * Two signs per doorway, one on each face, naming the room on the other side.
 * `rotation` makes the sign's front (+Z local) face into the room it hangs in.
 */
export const DOOR_SIGNS = WALLS.doors.flatMap((door, index) => {
  const offset = WALL_THICKNESS / 2 + 0.03;
  return [
    { side: 1, here: door.rooms[0], there: door.rooms[1] },
    { side: -1, here: door.rooms[1], there: door.rooms[0] },
  ].map(({ side, here, there }) => {
    const nx = door.normal.x * side;
    const nz = door.normal.z * side;
    return {
      id: `door-${index}-${side > 0 ? "a" : "b"}`,
      room: here,
      target: there,
      position: [door.x + nx * offset, (DOOR_HEIGHT + WALL_HEIGHT) / 2, door.z + nz * offset],
      rotation: Math.atan2(nx, nz),
    };
  });
});

/** Decorative glass fins in the atrium: [x, z, yaw]. */
export const WELCOME_FINS = [
  [-6.6, 6.2, 0.5],
  [6.6, 6.2, -0.5],
  [-6.6, -5.8, 0.5],
  [6.6, -5.8, -0.5],
];

const finBounds = ([x, z, yaw]) => {
  const halfX = Math.abs(Math.sin(yaw)) * 0.8 + 0.05;
  const halfZ = Math.abs(Math.cos(yaw)) * 0.8 + 0.05;
  return { minX: x - halfX, maxX: x + halfX, minZ: z - halfZ, maxZ: z + halfZ };
};

/** Solid decoration that is not a station. */
export const DECOR_BOUNDS = [...WELCOME_FINS.map(finBounds), ...NATURE_BOUNDS];
