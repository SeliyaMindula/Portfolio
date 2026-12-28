import React, { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Color, PMREMGenerator } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { useGame } from "./GameContext";
import { InstancedBoxes, Sign } from "./rooms/parts";
import { INDOOR_LIGHTS, setLightState } from "./engine/lightStates";
import {
  DOOR_HEIGHT,
  DOOR_SIGNS,
  DOOR_WIDTH,
  ROOMS,
  WALLS,
  WALL_HEIGHT,
  WALL_THICKNESS,
  INDOOR,
  roomAt,
  roomById,
} from "./world/layout";

// Indoor floor/ceiling stop at the facade (z = 8) so they never overlap the outdoor terrain.
const FLOOR_MIN_Z = INDOOR.minZ - 0.5;
const WORLD_W = INDOOR.maxX - INDOOR.minX + 1;
const WORLD_D = INDOOR.maxZ - FLOOR_MIN_Z;
const CENTER_X = (INDOOR.minX + INDOOR.maxX) / 2;
const CENTER_Z = (FLOOR_MIN_Z + INDOOR.maxZ) / 2;

const INDOOR_FOG = { color: new Color("#04060c"), near: 16, far: 42, env: 0.28 };
const OUTDOOR_FOG = { color: new Color("#cfdbe0"), near: 25, far: 85, env: 0.55 };

// Light levels inside the building vs. under the open sky.
const LIGHTS = {
  sun: { indoor: { color: new Color("#dfe4ff"), scale: 1 }, outdoor: { color: new Color("#fff0d6"), scale: 4.2 } },
  hemi: {
    indoor: { sky: new Color("#b9c4ff"), ground: new Color("#0b0f1c"), scale: 1 },
    outdoor: { sky: new Color("#cfe3ff"), ground: new Color("#5b6b3c"), scale: 1.6 },
  },
};

/**
 * Blends fog and ambient reflections between the dark building and the
 * daylight Waterfall Range as the visitor walks between them.
 */
const AtmosphereBlend = () => {
  const { scene, gl } = useThree();
  const { store } = useGame();
  const blend = useRef(roomById(store.get().zone)?.outdoor ? 1 : 0);
  const applied = useRef(false);
  const color = useMemo(() => new Color(), []);
  const lights = useRef(null);
  const lastOutdoor = useRef(null);
  useFrame((_, delta) => {
    const target = roomById(store.get().zone)?.outdoor ? 1 : 0;
    if (lastOutdoor.current !== target) {
      lastOutdoor.current = target;
      setLightState(scene, target === 1);
    }
    const t = blend.current + (target - blend.current) * Math.min(1, delta * 2.5);
    if (applied.current && Math.abs(t - blend.current) < 0.0005) return;
    applied.current = true;
    blend.current = t;
    if (!lights.current) {
      const sun = scene.getObjectByName("sun");
      const hemi = scene.getObjectByName("hemi");
      lights.current = sun && hemi ? { sun, hemi, sunBase: sun.intensity, hemiBase: hemi.intensity } : null;
      // The sun's aim target must live in the scene or its world matrix is never updated.
      if (sun && !sun.target.parent) {
        scene.add(sun.target);
        sun.target.updateMatrixWorld();
        gl.shadowMap.needsUpdate = true;
      }
    }
    const l = lights.current;
    if (l) {
      l.sun.intensity = l.sunBase * (LIGHTS.sun.indoor.scale + (LIGHTS.sun.outdoor.scale - LIGHTS.sun.indoor.scale) * t);
      l.sun.color.copy(LIGHTS.sun.indoor.color).lerp(LIGHTS.sun.outdoor.color, t);
      l.hemi.intensity = l.hemiBase * (LIGHTS.hemi.indoor.scale + (LIGHTS.hemi.outdoor.scale - LIGHTS.hemi.indoor.scale) * t);
      l.hemi.color.copy(LIGHTS.hemi.indoor.sky).lerp(LIGHTS.hemi.outdoor.sky, t);
      l.hemi.groundColor.copy(LIGHTS.hemi.indoor.ground).lerp(LIGHTS.hemi.outdoor.ground, t);
    }
    if (scene.fog) {
      scene.fog.color.copy(color.copy(INDOOR_FOG.color).lerp(OUTDOOR_FOG.color, t));
      scene.fog.near = INDOOR_FOG.near + (OUTDOOR_FOG.near - INDOOR_FOG.near) * t;
      scene.fog.far = INDOOR_FOG.far + (OUTDOOR_FOG.far - INDOOR_FOG.far) * t;
    }
    scene.environmentIntensity = INDOOR_FOG.env + (OUTDOOR_FOG.env - INDOOR_FOG.env) * t;
  });
  return null;
};

/** Image-based lighting from three's procedural studio room (no HDR download). */
const SceneSetup = ({ quality }) => {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = pmrem.fromScene(room, 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.28;
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    return () => {
      scene.environment = null;
      target.dispose();
      pmrem.dispose();
      room.traverse((child) => {
        child.geometry?.dispose?.();
        child.material?.dispose?.();
      });
    };
  }, [gl, scene, quality]);

  return (
    <>
      <color attach="background" args={["#04060c"]} />
      <fog attach="fog" args={["#04060c", 16, 42]} />
      <AtmosphereBlend />
    </>
  );
};

const Lighting = ({ quality }) => (
  <>
    <ambientLight intensity={quality.pointLights ? 0.22 : 0.5} />
    <hemisphereLight name="hemi" args={["#b9c4ff", "#0b0f1c", quality.pointLights ? 0.55 : 1.1]} />
    <directionalLight
      name="sun"
      position={[14, 30, 22]}
      intensity={quality.pointLights ? 0.55 : 0.8}
      color="#dfe4ff"
      castShadow={quality.shadows}
      shadow-mapSize={[2048, 2048]}
      shadow-bias={-0.0004}
      shadow-normalBias={0.03}
      shadow-camera-left={-34}
      shadow-camera-right={34}
      shadow-camera-top={34}
      shadow-camera-bottom={-34}
      shadow-camera-near={1}
      shadow-camera-far={90}
    >
      <object3D attach="target" position={[0, 0, 2]} />
    </directionalLight>
    {quality.pointLights && (
      <group name={INDOOR_LIGHTS}>
        {ROOMS.filter((room) => !room.outdoor).map((room) => (
          <pointLight
            key={room.id}
            position={[(room.minX + room.maxX) / 2, WALL_HEIGHT - 0.6, (room.minZ + room.maxZ) / 2]}
            color={room.accent}
            intensity={26}
            distance={11}
            decay={1.8}
          />
        ))}
      </group>
    )}
  </>
);

/** Neon baseboards on both faces of each wall, tinted by the room they face. */
const useTrimBoxes = () =>
  useMemo(() => {
    const boxes = [];
    const colors = [];
    const offset = WALL_THICKNESS / 2 + 0.012;
    // Room boundaries a single wall segment can span; trims are split there.
    const cutsX = [-12, -8, 8, 12];
    const cutsZ = [-8];
    const pad = WALL_THICKNESS / 2;

    WALLS.solid.forEach((wall) => {
      if (wall.hidden) return;
      const alongX = wall.sx > wall.sz;
      const centre = alongX ? wall.cx : wall.cz;
      const half = (alongX ? wall.sx : wall.sz) / 2;
      const start = centre - half + pad;
      const end = centre + half - pad;
      const points = [start, ...(alongX ? cutsX : cutsZ).filter((c) => c > start && c < end), end];

      for (let i = 0; i < points.length - 1; i += 1) {
        const a = points[i] + (i > 0 ? pad : 0);
        const b = points[i + 1] - (i < points.length - 2 ? pad : 0);
        const length = b - a;
        if (length <= 0.05) continue;
        const mid = (a + b) / 2;

        [1, -1].forEach((side) => {
          const nx = alongX ? 0 : side;
          const nz = alongX ? side : 0;
          const cx = (alongX ? mid : wall.cx) + nx * offset;
          const cz = (alongX ? wall.cz : mid) + nz * offset;
          const room = roomAt(cx + nx * 0.5, cz + nz * 0.5);
          if (!room) return;
          [0.06, WALL_HEIGHT - 0.08].forEach((y) => {
            boxes.push({
              cx,
              cy: y,
              cz,
              sx: alongX ? length : 0.02,
              sy: y < 1 ? 0.07 : 0.06,
              sz: alongX ? 0.02 : length,
            });
            colors.push(room.accent);
          });
        });
      }
    });
    return { boxes, colors };
  }, []);

/** Glowing frames around each doorway. */
const useDoorFrames = () =>
  useMemo(() => {
    const boxes = [];
    const depth = WALL_THICKNESS + 0.06;
    const bar = 0.07;
    // Frames sit mostly inside the opening and only `embed` into the wall, so
    // none of their faces coincide with a wall or lintel face (z-fighting,
    // which shows as flickering stripes, especially on mobile GPUs).
    const embed = 0.015;
    const postHeight = DOOR_HEIGHT - 0.002;
    WALLS.doors.forEach((door) => {
      const alongX = door.axis === "x";
      [-1, 1].forEach((side) => {
        const offset = side * (DOOR_WIDTH / 2 - bar / 2 + embed);
        boxes.push({
          cx: door.x + (alongX ? offset : 0),
          cy: 0.002 + postHeight / 2,
          cz: door.z + (alongX ? 0 : offset),
          sx: alongX ? bar : depth,
          sy: postHeight,
          sz: alongX ? depth : bar,
        });
      });
      boxes.push({
        cx: door.x,
        cy: DOOR_HEIGHT - bar / 2 + embed,
        cz: door.z,
        sx: alongX ? DOOR_WIDTH + embed * 2 : depth,
        sy: bar,
        sz: alongX ? depth : DOOR_WIDTH + embed * 2,
      });
    });
    return boxes;
  }, []);

/** Long light panels on the ceiling of each room. */
const useCeilingLights = () =>
  useMemo(() => {
    const boxes = [];
    const colors = [];
    ROOMS.filter((room) => !room.outdoor).forEach((room) => {
      const cx = (room.minX + room.maxX) / 2;
      const cz = (room.minZ + room.maxZ) / 2;
      const depth = room.maxZ - room.minZ - 4;
      [-3.2, 0, 3.2].forEach((dx) => {
        boxes.push({ cx: cx + dx, cy: WALL_HEIGHT - 0.03, cz, sx: 0.16, sy: 0.04, sz: depth });
        colors.push(dx === 0 ? "#e0e7ff" : room.accent);
      });
    });
    return { boxes, colors };
  }, []);

const Environment = () => {
  const { resources, quality } = useGame();
  const { materials, geometries } = resources;
  const walls = useMemo(() => [...WALLS.solid.filter((wall) => !wall.hidden), ...WALLS.lintels], []);
  const trims = useTrimBoxes();
  const frames = useDoorFrames();
  const frameColors = useMemo(() => frames.map(() => "#c7d2fe"), [frames]);
  const ceiling = useCeilingLights();

  return (
    <group>
      <SceneSetup quality={quality} />
      <Lighting quality={quality} />

      <mesh
        geometry={geometries.plane}
        material={materials.floor}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[CENTER_X, 0, CENTER_Z]}
        scale={[WORLD_W, WORLD_D, 1]}
        receiveShadow={quality.shadows}
      />
      <mesh
        geometry={geometries.plane}
        material={materials.ceiling}
        rotation={[Math.PI / 2, 0, 0]}
        position={[CENTER_X, WALL_HEIGHT, CENTER_Z]}
        scale={[WORLD_W, WORLD_D, 1]}
        // The roof blocks the sun, so outdoor trees never cast shadows inside.
        castShadow={quality.shadows}
      />

      <InstancedBoxes boxes={walls} material={materials.wall} receiveShadow={quality.shadows} castShadow={quality.shadows} />
      <InstancedBoxes boxes={trims.boxes} colors={trims.colors} material={materials.neon} />
      <InstancedBoxes boxes={frames} colors={frameColors} material={materials.neon} />
      <InstancedBoxes boxes={ceiling.boxes} colors={ceiling.colors} material={materials.neon} />

      {DOOR_SIGNS.map((sign) => (
        <Sign key={sign.id} textureKey={`sign-${sign.target}`} position={sign.position} rotation={sign.rotation} width={2.3} />
      ))}
    </group>
  );
};

export default Environment;
