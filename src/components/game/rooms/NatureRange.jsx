import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  RingGeometry,
  SphereGeometry,
} from "three";
import { OUTDOOR_LIGHTS } from "../engine/lightStates";
import { loadNatureAssets } from "../engine/natureAssets";
import RealisticNature from "./nature/RealisticNature";
import Wildlife from "./nature/Wildlife";
import { pointsMaterial, pondMaterial, skyMaterial, waterfallGeometry, waterfallMaterial } from "./nature/water";
import { useGame } from "../GameContext";
import {
  BOULDERS,
  CLIFF_ROCKS,
  PATH_STONES,
  POND,
  POND_ROCKS,
  RANGE_BOUNDS,
  SHOOTING_MARK,
  TREES,
  WATERFALL,
  scatter,
  seeded,
} from "../world/nature";
import { Console } from "./parts";

const CENTRE_Z = (RANGE_BOUNDS.minZ + RANGE_BOUNDS.maxZ) / 2;

/* ---------------------------------------------------------------- shaders */

/* ---------------------------------------------------------------- helpers */

/** Low-poly rock: an icosahedron with deterministic per-vertex bumps. */
const rockGeometry = () => {
  const geometry = new IcosahedronGeometry(1, 1);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const bump = 0.82 + 0.3 * Math.abs(Math.sin(x * 4.1 + y * 2.3) * Math.cos(z * 3.7 - y * 1.9));
    pos.setXYZ(i, x * bump, y * bump * 0.8, z * bump);
  }
  geometry.computeVertexNormals();
  return geometry;
};

/** Grass-coloured ground with gentle colour variation baked into vertex colours. */
const terrainGeometry = () => {
  const w = RANGE_BOUNDS.maxX - RANGE_BOUNDS.minX + 1;
  const d = RANGE_BOUNDS.maxZ - RANGE_BOUNDS.minZ + 0.6;
  const geometry = new PlaneGeometry(w, d, 80, 72);
  geometry.rotateX(-Math.PI / 2);
  const pos = geometry.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const rand = seeded(5);
  const a = new Color("#4f8a3a");
  const b = new Color("#7aa64a");
  const dirt = new Color("#8b7a55");
  const mud = new Color("#4a4632");
  const c = new Color();
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i) + CENTRE_Z;
    // Raise the ground near the cliffs so rocks look embedded.
    const edge = Math.min(x - RANGE_BOUNDS.minX, RANGE_BOUNDS.maxX - x, RANGE_BOUNDS.maxZ - z);
    if (edge < 1.2) pos.setY(i, (1.2 - edge) * 0.35);
    c.copy(a).lerp(b, 0.5 + 0.5 * Math.sin(x * 0.7) * Math.cos(z * 0.5) * rand());
    if (Math.abs(x) < 0.8 && z < 16) c.lerp(dirt, 0.55);
    // Dig a bowl under the pond so the water has depth (and room for koi).
    const fromPond = Math.hypot(x - POND.x, z - POND.z);
    if (fromPond < POND.radius + 0.25) {
      const k = 1 - fromPond / (POND.radius + 0.25);
      pos.setY(i, -0.62 * Math.pow(k, 0.55));
      c.lerp(mud, 0.8);
    }
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
};

const placeInstances = (mesh, items, place, colors) => {
  const dummy = new Object3D();
  const color = new Color();
  items.forEach((item, i) => {
    dummy.position.set(0, 0, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    place(dummy, item, i);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    if (colors) mesh.setColorAt(i, color.set(colors(item, i)));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
};

const Instanced = ({ geometry, material, items, place, colors, castShadow, receiveShadow }) => {
  const ref = useRef(null);
  useLayoutEffect(() => {
    placeInstances(ref.current, items, place, colors);
    // `place` and `colors` are static per call site.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, items.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  );
};

/* ------------------------------------------------------------------ scene */

/**
 * Outdoor "Waterfall Range": a daylight clearing with trees, cliffs, a pond
 * and an animated waterfall. Everything is procedural and instanced, so the
 * whole valley costs only a couple of dozen draw calls.
 */
const NatureRange = ({ stations }) => {
  const { quality, reducedMotion, store } = useGame();
  const low = quality.id === "low";
  const consoleStation = stations.find((station) => station.kind === "range");

  // Photo-scanned CC0 assets stream in after the workspace opens; until they
  // arrive (or if they fail) the valley keeps its lightweight low-poly look.
  const [real, setReal] = useState(null);
  useEffect(() => {
    let cancelled = false;
    let loaded = null;
    loadNatureAssets({ anisotropy: low ? 4 : 8, leafSize: low ? 512 : 1024 })
      .then((pack) => {
        loaded = pack;
        if (cancelled) pack.dispose();
        else {
          setReal(pack);
          store.set({ natureReady: true });
        }
      })
      .catch(() => store.set({ natureReady: false }));
    return () => {
      cancelled = true;
      loaded?.dispose();
    };
  }, [low, store]);

  const assets = useMemo(() => {
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    return {
      geometries: {
        sky: new SphereGeometry(58, 32, 16),
        terrain: terrainGeometry(),
        rock: rockGeometry(),
        trunk: new CylinderGeometry(0.12, 0.2, 1.8, 6),
        foliage: new ConeGeometry(1, 1.7, 7),
        blade: new ConeGeometry(0.045, 0.42, 3).translate(0, 0.21, 0),
        flower: new IcosahedronGeometry(0.07, 0),
        stone: new CylinderGeometry(1, 1, 0.06, 7),
        pond: new CircleGeometry(POND.radius, 56),
        pondBed: new CircleGeometry(POND.radius + 0.35, 56),
        fall: waterfallGeometry(WATERFALL.width, WATERFALL.top),
        lantern: new SphereGeometry(0.14, 12, 8),
        post: new CylinderGeometry(0.05, 0.06, 1.4, 6),
        mark: new RingGeometry(0.42, 0.52, 40),
      },
      materials: {
        sky: skyMaterial(),
        terrain: new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }),
        // Used once the photo textures arrive (maps are attached then).
        terrainReal: new MeshStandardMaterial({ color: "#c4cba6", roughness: 1, metalness: 0 }),
        stoneReal: new MeshStandardMaterial({ roughness: 0.9 }),
        rock: new MeshStandardMaterial({ color: "#ffffff", roughness: 0.95, metalness: 0, flatShading: true }),
        trunk: new MeshStandardMaterial({ color: "#6b4a2f", roughness: 0.9 }),
        foliage: new MeshStandardMaterial({
          color: "#ffffff",
          roughness: 0.85,
          flatShading: true,
          emissive: "#0c1c10",
        }),
        grass: new MeshStandardMaterial({ color: "#ffffff", roughness: 1, emissive: "#0a1a08" }),
        flower: new MeshStandardMaterial({ color: "#ffffff", roughness: 0.6, emissive: "#221a22" }),
        pondBed: new MeshStandardMaterial({ color: "#5d6b4e", roughness: 1 }),
        pond: pondMaterial({ x: WATERFALL.x, z: WATERFALL.z - 0.4 }),
        fall: waterfallMaterial(),
        lantern: new MeshStandardMaterial({ color: "#fff1c2", emissive: "#ffcf70", emissiveIntensity: 2.2 }),
        post: new MeshStandardMaterial({ color: "#3b2f25", roughness: 0.8 }),
        mark: new MeshBasicMaterial({ color: "#4ade80", transparent: true, opacity: 0.85, toneMapped: false }),
        mist: pointsMaterial("#f4f9fb", 26, 0, pixelRatio),
        splash: pointsMaterial("#ffffff", 7, 1, pixelRatio, false),
      },
    };
  }, []);

  useEffect(
    () => () => {
      Object.values(assets.geometries).forEach((g) => g.dispose());
      Object.values(assets.materials).forEach((m) => m.dispose());
    },
    [assets],
  );

  const grass = useMemo(() => scatter(low ? 700 : 1600, 11), [low]);
  const rocks = useMemo(
    () => [
      ...CLIFF_ROCKS.map(([x, y, z, s]) => ({ x, y, z, s })),
      ...POND_ROCKS.map(([x, z, s]) => ({ x, y: 0.05, z, s })),
      ...BOULDERS.map(([x, z, s]) => ({ x, y: 0.2, z, s })),
    ],
    [],
  );
  const foliage = useMemo(() => TREES.flatMap(([x, z, s], i) => [0, 1, 2].map((layer) => ({ x, z, s, layer, i }))), []);

  const mist = useMemo(() => {
    const count = low ? 24 : 44;
    const rand = seeded(77);
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      positions.set(
        [WATERFALL.x + (rand() - 0.5) * WATERFALL.width * 1.2, 0.15, WATERFALL.z - 0.3 - rand() * 0.6],
        i * 3,
      );
      seeds[i] = rand();
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    geometry.setAttribute("aSeed", new BufferAttribute(seeds, 1));
    return geometry;
  }, [low]);

  // Spray thrown up where the falls hit the pool.
  const splash = useMemo(() => {
    const count = low ? 60 : 140;
    const rand = seeded(91);
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      positions.set([WATERFALL.x + (rand() - 0.5) * WATERFALL.width, 0.08, WATERFALL.z - 0.15 - rand() * 0.3], i * 3);
      seeds[i] = rand();
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    geometry.setAttribute("aSeed", new BufferAttribute(seeds, 1));
    return geometry;
  }, [low]);

  useEffect(() => () => mist.dispose(), [mist]);
  useEffect(() => () => splash.dispose(), [splash]);

  // Attach the photo textures to the ground and path once they arrive.
  useEffect(() => {
    if (!real) return;
    const { terrainReal, stoneReal } = assets.materials;
    terrainReal.map = real.textures.ground;
    terrainReal.normalMap = real.textures.groundNor;
    stoneReal.map = real.textures.cliff;
    stoneReal.normalMap = real.textures.cliffNor;
    terrainReal.needsUpdate = true;
    stoneReal.needsUpdate = true;
  }, [real, assets]);

  useFrame((state) => {
    if (reducedMotion) return;
    const t = state.clock.elapsedTime;
    const { materials } = assets;
    materials.sky.uniforms.uTime.value = t;
    materials.fall.uniforms.uTime.value = t;
    materials.pond.uniforms.uTime.value = t;
    materials.mist.uniforms.uTime.value = t;
    materials.splash.uniforms.uTime.value = t;
  });

  const { geometries: g, materials: m } = assets;
  const greens = ["#2f6b36", "#3f7d3a", "#2a5e3a", "#4b8a40"];
  const grassColors = ["#5f9a3e", "#78ad48", "#4d8a37", "#8fbf55"];
  const rockColors = ["#7b7f86", "#8a8478", "#6e7178", "#9a958a"];

  return (
    <group>
      <mesh geometry={g.sky} material={m.sky} position={[0, 0, CENTRE_Z]} renderOrder={-1} frustumCulled={false} />

      <mesh
        geometry={g.terrain}
        material={real ? m.terrainReal : m.terrain}
        position={[0, 0.002, CENTRE_Z]}
        receiveShadow={quality.shadows}
      />

      {real && <RealisticNature assets={real} />}

      {!real && (
        <>
          <Instanced
            geometry={g.rock}
            material={m.rock}
            items={rocks}
            castShadow={quality.shadows}
            place={(d, r, i) => {
              d.position.set(r.x, r.y, r.z);
              d.rotation.set(i * 0.7, i * 1.3, i * 0.3);
              d.scale.setScalar(r.s);
            }}
            colors={(_, i) => rockColors[i % rockColors.length]}
          />

          <Instanced
            geometry={g.trunk}
            material={m.trunk}
            items={TREES}
            castShadow={quality.shadows}
            place={(d, [x, z, s]) => {
              d.position.set(x, 0.9 * s, z);
              d.scale.setScalar(s);
            }}
          />
          <Instanced
            geometry={g.foliage}
            material={m.foliage}
            items={foliage}
            castShadow={quality.shadows}
            place={(d, f) => {
              const size = (1.25 - f.layer * 0.28) * f.s;
              d.position.set(f.x, (1.9 + f.layer * 1.05) * f.s, f.z);
              d.rotation.set(0, f.i + f.layer, 0);
              d.scale.set(size, f.s, size);
            }}
            colors={(f) => greens[(f.i + f.layer) % greens.length]}
          />

          <Instanced
            geometry={g.blade}
            material={m.grass}
            items={grass}
            place={(d, [x, z, r]) => {
              d.position.set(x, 0, z);
              d.rotation.set((r - 0.5) * 0.5, r * 6.28, (r - 0.5) * 0.4);
              d.scale.set(1, 0.6 + r * 0.9, 1);
            }}
            colors={(_, i) => grassColors[i % grassColors.length]}
          />
        </>
      )}
      <Instanced
        key={real ? "real-stones" : "basic-stones"}
        geometry={g.stone}
        material={real ? m.stoneReal : m.rock}
        items={PATH_STONES}
        receiveShadow={quality.shadows}
        place={(d, [x, z, s, yaw]) => {
          d.position.set(x, 0.03, z);
          d.rotation.set(0, yaw, 0);
          d.scale.set(s, 1, s * 0.8);
        }}
        colors={(_, i) => rockColors[(i + 1) % rockColors.length]}
      />

      {/* Pond and waterfall */}
      <Wildlife />
      <mesh geometry={g.pond} material={m.pond} rotation={[-Math.PI / 2, 0, 0]} position={[POND.x, 0.05, POND.z]} />
      <mesh
        geometry={g.fall}
        material={m.fall}
        position={[WATERFALL.x, WATERFALL.top / 2 + 0.05, WATERFALL.z]}
        rotation={[0, Math.PI, 0]}
      />
      <points geometry={mist} material={m.mist} frustumCulled={false} />
      <points geometry={splash} material={m.splash} frustumCulled={false} />
      {quality.pointLights && (
        <group name={OUTDOOR_LIGHTS} visible={false}>
          <pointLight
            position={[WATERFALL.x, 1.5, WATERFALL.z - 1.5]}
            color="#a5f3fc"
            intensity={10}
            distance={9}
            decay={1.6}
          />
        </group>
      )}

      {/* Lanterns along the path */}
      {[
        [-1.5, 9.6],
        [1.6, 10.9],
        [-4.9, 11.0],
      ].map(([x, z]) => (
        <group key={`${x}:${z}`} position={[x, 0, z]}>
          <mesh geometry={g.post} material={m.post} position={[0, 0.7, 0]} />
          <mesh geometry={g.lantern} material={m.lantern} position={[0, 1.45, 0]} />
        </group>
      ))}

      {consoleStation && <Console station={consoleStation} face="range" />}

      {/* Shooting mark: rounds start standing here. */}
      <mesh
        geometry={g.mark}
        material={m.mark}
        position={[SHOOTING_MARK.x, 0.03, SHOOTING_MARK.z]}
        rotation={[-Math.PI / 2, 0, 0]}
      />
    </group>
  );
};

export default NatureRange;
