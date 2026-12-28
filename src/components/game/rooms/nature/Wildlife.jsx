import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  InstancedBufferAttribute,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  SphereGeometry,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useGame } from "../../GameContext";
import { BUILDING_EDGE, POND, RANGE_BOUNDS, seeded } from "../../world/nature";
import {
  BUTTERFLY_VARIANTS,
  FLOWER_VARIANTS,
  KOI_VARIANTS,
  paintButterflyAtlas,
  paintFlowerAtlas,
  paintKoiAtlas,
} from "./paint";
import { addWind, atlasCells } from "./wind";

const KOI_DEPTH = -0.24;

/* ------------------------------------------------------------ placement */

const inPond = (x, z, margin) => Math.hypot(x - POND.x, z - POND.z) < POND.radius + margin;
const onPath = (x, z) => Math.abs(x) < 1.1 && z < 16.6;
const inBounds = (x, z) =>
  x > RANGE_BOUNDS.minX + 0.6 &&
  x < RANGE_BOUNDS.maxX - 0.6 &&
  z > RANGE_BOUNDS.minZ + 0.6 &&
  z < RANGE_BOUNDS.maxZ - 1;

/** Meadow patches: clusters along the edges, around the pond and between trees. */
export const FLOWER_PATCHES = [
  [-8.5, 10.6],
  [-6.2, 15.0],
  [-9.6, 18.8],
  [-7.2, 24.6],
  [-3.6, 27.8],
  [3.8, 27.9],
  [7.4, 23.4],
  [9.2, 19.6],
  [6.4, 15.6],
  [8.8, 11.4],
  [-5.6, 21.4],
  [5.8, 18.0],
  [3.2, 11.2],
  [-3.4, 10.0],
];

const flowerSpots = (count) => {
  const rand = seeded(4242);
  const spots = [];
  let guard = 0;
  while (spots.length < count && guard < count * 10) {
    guard += 1;
    const [cx, cz] = FLOWER_PATCHES[spots.length % FLOWER_PATCHES.length];
    const r = Math.sqrt(rand()) * 1.7;
    const a = rand() * Math.PI * 2;
    const x = cx + Math.cos(a) * r;
    const z = cz + Math.sin(a) * r;
    if (inPond(x, z, 0.5) || onPath(x, z) || !inBounds(x, z)) continue;
    spots.push({
      x,
      z,
      kind: Math.floor(rand() * FLOWER_VARIANTS),
      h: 0.26 + rand() * 0.22,
      s: 0.07 + rand() * 0.05,
      r: rand(),
    });
  }
  return spots;
};

const withCells = (geometry, cells) => {
  geometry.setAttribute("aCell", new InstancedBufferAttribute(new Float32Array(cells), 1));
  return geometry;
};

/* -------------------------------------------------------------- flowers */

const Flowers = ({ count, wind, texture }) => {
  const spots = useMemo(() => flowerSpots(count), [count]);
  const headRef = useRef(null);
  const stemRef = useRef(null);

  const geometries = useMemo(() => {
    const head = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    withCells(
      head,
      spots.map((s) => s.kind),
    );
    const a = new PlaneGeometry(0.012, 1).translate(0, 0.5, 0);
    const b = a.clone().rotateY(Math.PI / 2);
    const stem = mergeGeometries([a, b]);
    a.dispose();
    b.dispose();
    return { head, stem };
  }, [spots]);

  const materials = useMemo(() => {
    const head = new MeshStandardMaterial({ map: texture, alphaTest: 0.5, side: DoubleSide, roughness: 0.65 });
    addWind(head, wind, { strength: 0.06, tip: true, chain: atlasCells(FLOWER_VARIANTS) });
    const stem = new MeshStandardMaterial({ color: "#4f7a2c", side: DoubleSide, roughness: 0.9 });
    addWind(stem, wind, { strength: 0.06, height: 1 });
    return { head, stem };
  }, [texture, wind]);

  useEffect(
    () => () => {
      Object.values(geometries).forEach((g) => g.dispose());
      Object.values(materials).forEach((m) => m.dispose());
    },
    [geometries, materials],
  );

  useLayoutEffect(() => {
    const dummy = new Object3D();
    spots.forEach((s, i) => {
      dummy.position.set(s.x, 0, s.z);
      dummy.rotation.set(0, s.r * 6.28, 0);
      dummy.scale.set(1, s.h, 1);
      dummy.updateMatrix();
      stemRef.current.setMatrixAt(i, dummy.matrix);
      dummy.position.set(s.x, s.h, s.z);
      dummy.rotation.set((s.r - 0.5) * 1.5, s.r * 12.0, (((s.r * 7.3) % 1) - 0.5) * 1.2);
      dummy.scale.setScalar(s.s * 2);
      dummy.updateMatrix();
      headRef.current.setMatrixAt(i, dummy.matrix);
    });
    [headRef, stemRef].forEach((ref) => {
      ref.current.instanceMatrix.needsUpdate = true;
      ref.current.computeBoundingSphere();
    });
  }, [spots]);

  return (
    <>
      <instancedMesh ref={stemRef} args={[geometries.stem, materials.stem, spots.length]} />
      <instancedMesh ref={headRef} args={[geometries.head, materials.head, spots.length]} />
    </>
  );
};

/* ------------------------------------------------------------------ koi */

/** Koi body (tapered ellipsoid) plus horizontal tail and pectoral fins. `aTail` drives the swim wiggle. */
const koiGeometry = () => {
  const body = new SphereGeometry(1, 20, 12).rotateX(Math.PI / 2);
  const pos = body.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const z = pos.getZ(i);
    const taper = z < 0 ? 1 + z * 0.55 : 1 - z * 0.15;
    pos.setXYZ(i, pos.getX(i) * 0.075 * taper, pos.getY(i) * 0.05 * taper, z * 0.28);
  }
  body.computeVertexNormals();

  // Fins sample the translucent strip at the bottom of each atlas cell.
  const fin = (points) => {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(points.flat()), 3));
    g.setAttribute("normal", new BufferAttribute(new Float32Array(points.flatMap(() => [0, 1, 0])), 3));
    g.setAttribute("uv", new BufferAttribute(new Float32Array(points.flatMap(() => [0.5, 0.04])), 2));
    g.setIndex(points.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]);
    return g;
  };
  const tail = fin([
    [0, 0, -0.24],
    [-0.11, 0.005, -0.42],
    [0, 0, -0.36],
    [0.11, 0.005, -0.42],
  ]);
  const pecL = fin([
    [-0.06, -0.01, 0.12],
    [-0.13, -0.01, 0.04],
    [-0.05, -0.01, 0.06],
  ]);
  const pecR = fin([
    [0.06, -0.01, 0.12],
    [0.05, -0.01, 0.06],
    [0.13, -0.01, 0.04],
  ]);
  const geometry = mergeGeometries([
    body.toNonIndexed(),
    tail.toNonIndexed(),
    pecL.toNonIndexed(),
    pecR.toNonIndexed(),
  ]);
  [body, tail, pecL, pecR].forEach((g) => g.dispose());
  const p = geometry.attributes.position;
  const tailAmount = new Float32Array(p.count);
  for (let i = 0; i < p.count; i += 1) tailAmount[i] = Math.min(1, Math.max(0, -p.getZ(i) / 0.42));
  geometry.setAttribute("aTail", new BufferAttribute(tailAmount, 1));
  return geometry;
};

const Koi = ({ count, time, texture }) => {
  const ref = useRef(null);
  const { reducedMotion } = useGame();
  const fish = useMemo(() => {
    const rand = seeded(919);
    return Array.from({ length: count }, (_, i) => ({
      radius: 1.0 + rand() * 2.2,
      speed: (0.16 + rand() * 0.14) * (i % 2 ? 1 : -1),
      phase: rand() * Math.PI * 2,
      wobble: 0.3 + rand() * 0.5,
      cx: POND.x + (rand() - 0.5) * 1.2,
      cz: POND.z + (rand() - 0.5) * 1.2 - 0.4,
      cell: i % KOI_VARIANTS,
      size: 1.1 + rand() * 0.45,
    }));
  }, [count]);

  const geometry = useMemo(
    () =>
      withCells(
        koiGeometry(),
        fish.map((f) => f.cell),
      ),
    [fish],
  );
  const material = useMemo(() => {
    const m = new MeshStandardMaterial({
      map: texture,
      roughness: 0.35,
      metalness: 0.05,
      side: DoubleSide,
      emissive: "#ffffff",
      emissiveMap: texture,
      emissiveIntensity: 0.35,
    });
    m.onBeforeCompile = (shader) => {
      atlasCells(KOI_VARIANTS)(shader);
      shader.uniforms.uTime = time;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;\nattribute float aTail;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          float koiPhase = instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 1.7;
          transformed.x += sin(uTime * 6.5 + koiPhase - position.z * 11.0) * 0.045 * aTail * aTail;`,
        );
    };
    m.customProgramCacheKey = () => "koi";
    return m;
  }, [texture, time]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  const dummy = useMemo(() => new Object3D(), []);
  const place = (t) => {
    const mesh = ref.current;
    if (!mesh) return;
    fish.forEach((f, i) => {
      const a = f.phase + t * f.speed;
      const r = f.radius + Math.sin(a * 2.0 + f.phase) * f.wobble;
      const x = f.cx + Math.cos(a) * r;
      const z = f.cz + Math.sin(a) * r * 0.85;
      // Heading follows the direction of travel (tangent of the loop).
      const ahead = a + Math.sign(f.speed) * 0.05;
      const ra = f.radius + Math.sin(ahead * 2.0 + f.phase) * f.wobble;
      const nx = f.cx + Math.cos(ahead) * ra;
      const nz = f.cz + Math.sin(ahead) * ra * 0.85;
      dummy.position.set(x, KOI_DEPTH + Math.sin(t * 0.7 + i) * 0.03, z);
      dummy.rotation.set(0, Math.atan2(nx - x, nz - z), 0);
      dummy.scale.setScalar(f.size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };

  useLayoutEffect(() => {
    place(0);
    ref.current.computeBoundingSphere();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fish]);

  useFrame((state) => {
    if (!reducedMotion) place(state.clock.elapsedTime);
  });

  return <instancedMesh ref={ref} args={[geometry, material, fish.length]} frustumCulled={false} />;
};

/* ----------------------------------------------------------- butterflies */

/** Two hinged wings; `aSide` (-1 left, +1 right) drives the flap in the shader. */
const butterflyGeometry = () => {
  const w = 0.085;
  const h = 0.085;
  const positions = [
    // right wing: u = 0 at the body
    0,
    0,
    -h / 2,
    w,
    0,
    -h / 2,
    w,
    0,
    h / 2,
    0,
    0,
    h / 2,
    // left wing (mirrored)
    0,
    0,
    -h / 2,
    -w,
    0,
    -h / 2,
    -w,
    0,
    h / 2,
    0,
    0,
    h / 2,
  ];
  const uvs = [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1];
  const side = [1, 1, 1, 1, -1, -1, -1, -1];
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(side.flatMap(() => [0, 1, 0])), 3));
  g.setAttribute("aSide", new BufferAttribute(new Float32Array(side), 1));
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6]);
  return g;
};

const Butterflies = ({ count, time, texture }) => {
  const ref = useRef(null);
  const { reducedMotion } = useGame();
  const flock = useMemo(() => {
    const rand = seeded(1717);
    return Array.from({ length: count }, (_, i) => {
      const [cx, cz] = FLOWER_PATCHES[(i * 3) % FLOWER_PATCHES.length];
      return {
        cx,
        cz,
        rx: 1.0 + rand() * 1.6,
        rz: 0.8 + rand() * 1.4,
        fx: 0.18 + rand() * 0.2,
        fz: 0.22 + rand() * 0.2,
        fy: 0.6 + rand() * 0.5,
        phase: rand() * 10,
        height: 0.8 + rand() * 0.8,
        cell: i % BUTTERFLY_VARIANTS,
        size: 1.5 + rand() * 0.6,
      };
    });
  }, [count]);

  const geometry = useMemo(
    () =>
      withCells(
        butterflyGeometry(),
        flock.map((b) => b.cell),
      ),
    [flock],
  );
  const material = useMemo(() => {
    const m = new MeshStandardMaterial({ map: texture, alphaTest: 0.5, side: DoubleSide, roughness: 0.6 });
    m.onBeforeCompile = (shader) => {
      atlasCells(BUTTERFLY_VARIANTS)(shader);
      shader.uniforms.uTime = time;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;\nattribute float aSide;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          float flapPhase = instanceMatrix[3].x * 5.3 + instanceMatrix[3].z * 3.7;
          float flap = (sin(uTime * 13.0 + flapPhase) * 0.5 + 0.5) * 1.25 + 0.1;
          float reach = abs(transformed.x);
          transformed.x = sign(transformed.x) * reach * cos(flap);
          transformed.y += reach * sin(flap);`,
        );
    };
    m.customProgramCacheKey = () => "butterfly";
    return m;
  }, [texture, time]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  const dummy = useMemo(() => new Object3D(), []);
  // Clamped to the valley so a butterfly never drifts through the building wall.
  const pathAt = (b, t) => ({
    x: Math.min(RANGE_BOUNDS.maxX - 0.6, Math.max(RANGE_BOUNDS.minX + 0.6, b.cx + Math.sin(t * b.fx + b.phase) * b.rx)),
    y: b.height + Math.sin(t * b.fy + b.phase * 2) * 0.25 + Math.sin(t * 3.1 + b.phase) * 0.05,
    z: Math.min(RANGE_BOUNDS.maxZ - 1, Math.max(BUILDING_EDGE + 0.6, b.cz + Math.cos(t * b.fz + b.phase * 1.3) * b.rz)),
  });
  const place = (t) => {
    const mesh = ref.current;
    if (!mesh) return;
    flock.forEach((b, i) => {
      const p = pathAt(b, t);
      const n = pathAt(b, t + 0.05);
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, Math.atan2(n.x - p.x, n.z - p.z), (n.x - p.x) * 4);
      dummy.scale.setScalar(b.size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };

  useLayoutEffect(() => {
    place(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flock]);

  useFrame((state) => {
    if (!reducedMotion) place(state.clock.elapsedTime);
  });

  return <instancedMesh ref={ref} args={[geometry, material, flock.length]} frustumCulled={false} />;
};

/* ----------------------------------------------------------------- root */

/** Koi in the pond, butterflies over the meadow and patches of wildflowers. */
const Wildlife = () => {
  const { quality, reducedMotion } = useGame();
  const low = quality.id === "low";
  const time = useMemo(() => ({ value: 0 }), []);
  const textures = useMemo(
    () => ({ koi: paintKoiAtlas(), butterfly: paintButterflyAtlas(), flower: paintFlowerAtlas() }),
    [],
  );
  useEffect(() => () => Object.values(textures).forEach((t) => t.dispose()), [textures]);

  useFrame((state) => {
    if (!reducedMotion) time.value = state.clock.elapsedTime;
  });

  return (
    <>
      <Flowers count={low ? 520 : 1300} wind={time} texture={textures.flower} />
      <Koi count={9} time={time} texture={textures.koi} />
      <Butterflies count={low ? 8 : 14} time={time} texture={textures.butterfly} />
    </>
  );
};

export default Wildlife;
