import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  IcosahedronGeometry,
  Matrix4,
  MeshDepthMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  RGBADepthPacking,
  Vector3,
} from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useGame } from "../../GameContext";
import { addWind } from "./wind";
import { precompileLightStates } from "../../engine/lightStates";
import { roomById } from "../../world/layout";
import { BOULDERS, CLIFF_ROCKS, POND, POND_ROCKS, TREES, scatter, seeded, treeScale } from "../../world/nature";

/* ------------------------------------------------------------ utilities */

const placeAll = (mesh, items, place) => {
  const dummy = new Object3D();
  items.forEach((item, i) => {
    dummy.position.set(0, 0, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    place(dummy, item, i);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
};

/* ---------------------------------------------------------------- trees */

/** One broadleaf tree: bark-textured trunk with branches, plus leaf-cluster cards. */
const buildTree = (seed) => {
  const rand = seeded(seed);
  const parts = [];

  const trunkHeight = 3.6 + rand() * 0.8;
  const trunk = new CylinderGeometry(0.13, 0.27, trunkHeight, 12, 12, true);
  trunk.translate(0, trunkHeight / 2, 0);
  const pos = trunk.attributes.position;
  const bendX = (rand() - 0.5) * 0.5;
  const bendZ = (rand() - 0.5) * 0.5;
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i);
    const t = y / trunkHeight;
    const flare = t < 0.12 ? 1 + (0.12 - t) * 3.2 : 1;
    pos.setXYZ(i, pos.getX(i) * flare + bendX * t * t, y, pos.getZ(i) * flare + bendZ * t * t);
  }
  trunk.computeVertexNormals();
  parts.push(trunk);

  const up = new Vector3(0, 1, 0);
  const crown = new Vector3(bendX, trunkHeight + 0.9, bendZ);
  const tips = [];
  const branchCount = 6;
  for (let b = 0; b < branchCount; b += 1) {
    const angle = (b / branchCount) * Math.PI * 2 + rand() * 0.6;
    const startY = trunkHeight * (0.6 + rand() * 0.35);
    const length = 1.4 + rand() * 0.9;
    const dir = new Vector3(Math.cos(angle), 0.75 + rand() * 0.5, Math.sin(angle)).normalize();
    const branch = new CylinderGeometry(0.03, 0.07, length, 6, 1, true);
    branch.translate(0, length / 2, 0);
    const start = new Vector3(bendX * (startY / trunkHeight) ** 2, startY, bendZ * (startY / trunkHeight) ** 2);
    branch.applyMatrix4(
      new Matrix4().compose(start, new Quaternion().setFromUnitVectors(up, dir), new Vector3(1, 1, 1)),
    );
    parts.push(branch);
    tips.push(start.clone().addScaledVector(dir, length));
  }
  const wood = mergeGeometries(parts.map((g) => g.toNonIndexed()));
  parts.forEach((g) => g.dispose());

  // Leaf cards around the crown and the branch tips. Normals point away from
  // the canopy centre, which lights the crown like one soft, leafy volume.
  const cards = [];
  const centre = crown.clone();
  const card = new PlaneGeometry(1.5, 1.5);
  const addCard = (p, scale) => {
    const g = card.clone();
    const q = new Quaternion().setFromAxisAngle(new Vector3(rand(), rand(), rand()).normalize(), rand() * Math.PI * 2);
    g.applyMatrix4(new Matrix4().compose(p, q, new Vector3(scale, scale, scale)));
    const n = g.attributes.normal;
    const gp = g.attributes.position;
    for (let i = 0; i < n.count; i += 1) {
      const v = new Vector3(gp.getX(i), gp.getY(i), gp.getZ(i)).sub(centre).normalize();
      v.y = v.y * 0.7 + 0.3;
      v.normalize();
      n.setXYZ(i, v.x, v.y, v.z);
    }
    cards.push(g);
  };
  for (let i = 0; i < 44; i += 1) {
    const u = rand() * Math.PI * 2;
    const v = Math.acos(2 * rand() - 1);
    const r = 0.55 + rand() * 0.45;
    const p = new Vector3(
      Math.sin(v) * Math.cos(u) * 2.1 * r,
      Math.cos(v) * 1.6 * r,
      Math.sin(v) * Math.sin(u) * 2.1 * r,
    ).add(centre);
    addCard(p, 1.05 + rand() * 0.6);
  }
  tips.forEach((tip) => {
    for (let i = 0; i < 3; i += 1) {
      addCard(
        tip.clone().add(new Vector3((rand() - 0.5) * 0.8, (rand() - 0.3) * 0.6, (rand() - 0.5) * 0.8)),
        0.7 + rand() * 0.4,
      );
    }
  });
  const leaves = mergeGeometries(cards);
  cards.forEach((g) => g.dispose());
  card.dispose();
  return { wood, leaves, height: crown.y + 1.8 };
};

const VARIANTS = 3;

const Trees = ({ assets, wind, shadows }) => {
  const variants = useMemo(() => Array.from({ length: VARIANTS }, (_, i) => buildTree(101 + i * 37)), []);
  const materials = useMemo(() => {
    const bark = new MeshStandardMaterial({
      map: assets.textures.bark,
      normalMap: assets.textures.barkNor,
      roughness: 0.95,
      color: "#cfc3b4",
    });
    const leaves = new MeshStandardMaterial({
      map: assets.textures.leaves,
      alphaTest: 0.42,
      side: DoubleSide,
      roughness: 0.78,
      color: "#9fb28a",
      emissive: "#0b1606",
      emissiveIntensity: 0.35,
    });
    addWind(leaves, wind, { strength: 0.12, height: 8, flutter: 0.025 });
    const leafDepth = new MeshDepthMaterial({
      depthPacking: RGBADepthPacking,
      map: assets.textures.leaves,
      alphaTest: 0.42,
    });
    return { bark, leaves, leafDepth };
  }, [assets, wind]);

  useEffect(
    () => () => {
      variants.forEach((v) => {
        v.wood.dispose();
        v.leaves.dispose();
      });
      Object.values(materials).forEach((m) => m.dispose());
    },
    [variants, materials],
  );

  const groups = useMemo(
    () => Array.from({ length: VARIANTS }, (_, v) => TREES.filter((_, i) => i % VARIANTS === v)),
    [],
  );
  const woodRefs = useRef([]);
  const leafRefs = useRef([]);

  useLayoutEffect(() => {
    groups.forEach((trees, v) => {
      const place = (d, [x, z, s], i) => {
        d.position.set(x, -0.05, z);
        d.rotation.set(0, i * 2.1 + v, 0);
        d.scale.setScalar(treeScale(s));
      };
      placeAll(woodRefs.current[v], trees, place);
      placeAll(leafRefs.current[v], trees, place);
    });
  }, [groups]);

  return groups.map((trees, v) => (
    <group key={v}>
      <instancedMesh
        ref={(el) => (woodRefs.current[v] = el)}
        args={[variants[v].wood, materials.bark, trees.length]}
        castShadow={shadows}
        receiveShadow={shadows}
      />
      <instancedMesh
        ref={(el) => (leafRefs.current[v] = el)}
        args={[variants[v].leaves, materials.leaves, trees.length]}
        customDepthMaterial={materials.leafDepth}
        castShadow={shadows}
      />
    </group>
  ));
};

/* ---------------------------------------------------------------- grass */

/** A single tapered, slightly curved blade with a dark-root → light-tip gradient. */
const bladeGeometry = () => {
  const levels = 4;
  const positions = [];
  const colors = [];
  const indices = [];
  const root = new Color("#2c4119");
  const tip = new Color("#8fa257");
  const c = new Color();
  for (let i = 0; i < levels; i += 1) {
    const t = i / levels;
    const half = 0.5 * (1 - t * 0.85);
    const lean = t * t * 0.18;
    positions.push(-half, t, lean, half, t, lean);
    c.copy(root).lerp(tip, Math.pow(t, 0.8));
    colors.push(c.r, c.g, c.b, c.r, c.g, c.b);
  }
  positions.push(0, 1, 0.22);
  colors.push(tip.r, tip.g, tip.b);
  for (let i = 0; i < levels - 1; i += 1) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const last = (levels - 1) * 2;
  indices.push(last, last + 1, levels * 2);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
};

const Grass = ({ count, wind }) => {
  const ref = useRef(null);
  const geometry = useMemo(() => bladeGeometry(), []);
  const material = useMemo(() => {
    const m = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.9 });
    addWind(m, wind, { strength: 0.14, height: 1, flutter: 0.01 });
    // Light blades like the ground beneath them for a soft, natural look.
    const previous = m.onBeforeCompile;
    m.onBeforeCompile = (shader) => {
      previous(shader);
      shader.vertexShader = shader.vertexShader.replace(
        "#include <beginnormal_vertex>",
        "vec3 objectNormal = vec3(0.0, 1.0, 0.0);",
      );
    };
    return m;
  }, [wind]);
  const blades = useMemo(() => scatter(count, 61, { margin: 0.25 }), [count]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useLayoutEffect(() => {
    const mesh = ref.current;
    const color = new Color();
    placeAll(mesh, blades, (d, [x, z, r], i) => {
      d.position.set(x, 0, z);
      d.rotation.set(0, r * Math.PI * 2 + i, 0);
      const h = 0.16 + (((i * 7919) % 100) / 100) * 0.34;
      d.scale.set(0.03 + r * 0.02, h, 1);
    });
    blades.forEach(([, , r], i) =>
      mesh.setColorAt(i, color.setHSL(0.17 + r * 0.09, 0.28 + r * 0.22, 0.36 + ((i * 31) % 23) / 100)),
    );
    mesh.instanceColor.needsUpdate = true;
  }, [blades]);

  return <instancedMesh ref={ref} args={[geometry, material, blades.length]} receiveShadow />;
};

/* ---------------------------------------------------------------- rocks */

/** Smooth, bumpy boulder for the big cliff faces (textured with triplanar mapping). */
const cliffGeometry = (detail) => {
  let geometry = new IcosahedronGeometry(1, detail);
  geometry.deleteAttribute("normal");
  geometry.deleteAttribute("uv");
  geometry = mergeVertices(geometry);
  const pos = geometry.attributes.position;
  const v = new Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const n =
      Math.sin(v.x * 2.1 + v.y * 1.3) * 0.12 +
      Math.sin(v.z * 3.7 - v.x * 2.2) * 0.07 +
      Math.sin(v.y * 6.3 + v.z * 5.1) * 0.035;
    v.multiplyScalar(1 + n);
    v.y *= 0.78;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
};

/** Rock material with world-space triplanar texturing and moss on upward faces. */
const triplanarRock = (map) => {
  const m = new MeshStandardMaterial({ map, roughness: 0.92, color: "#d6d2c8" });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vTriPos;\nvarying vec3 vTriNormal;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          mat4 triModel = modelMatrix * instanceMatrix;
        #else
          mat4 triModel = modelMatrix;
        #endif
        vTriPos = (triModel * vec4(transformed, 1.0)).xyz;
        vTriNormal = normalize(mat3(triModel) * normal);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vTriPos;\nvarying vec3 vTriNormal;")
      .replace(
        "#include <map_fragment>",
        `vec3 triBlend = pow(abs(vTriNormal), vec3(4.0));
        triBlend /= dot(triBlend, vec3(1.0));
        vec2 s = vec2(0.22);
        vec4 tx = texture2D(map, vTriPos.zy * s);
        vec4 ty = texture2D(map, vTriPos.xz * s);
        vec4 tz = texture2D(map, vTriPos.xy * s);
        vec4 triColor = tx * triBlend.x + ty * triBlend.y + tz * triBlend.z;
        float moss = smoothstep(0.55, 0.9, vTriNormal.y);
        triColor.rgb = mix(triColor.rgb, triColor.rgb * vec3(0.55, 0.8, 0.4), moss * 0.7);
        diffuseColor *= triColor;`,
      );
  };
  m.customProgramCacheKey = () => "triplanar-rock";
  return m;
};

const Rocks = ({ assets, low, shadows }) => {
  const cliffs = useMemo(() => cliffGeometry(low ? 2 : 3), [low]);
  const materials = useMemo(
    () => ({
      cliff: triplanarRock(assets.textures.cliff),
      scanned: new MeshStandardMaterial({
        map: assets.textures.rock,
        normalMap: assets.textures.rockNor,
        roughness: 0.9,
      }),
    }),
    [assets],
  );
  useEffect(
    () => () => {
      cliffs.dispose();
      Object.values(materials).forEach((m) => m.dispose());
    },
    [cliffs, materials],
  );

  // Photogrammetry rocks for everything near the player; cliffs stay procedural.
  const near = useMemo(
    () => [
      ...POND_ROCKS.map(([x, z, s]) => ({ x, y: -0.08, z, s: s * 2.4 })),
      ...BOULDERS.map(([x, z, s]) => ({ x, y: -0.1, z, s: s * 1.7 })),
    ],
    [],
  );
  const byVariant = useMemo(
    () => assets.rocks.map((_, v) => near.filter((_, i) => i % assets.rocks.length === v)),
    [assets, near],
  );

  const cliffRef = useRef(null);
  const rockRefs = useRef([]);
  useLayoutEffect(() => {
    placeAll(cliffRef.current, CLIFF_ROCKS, (d, [x, y, z, s], i) => {
      d.position.set(x, y - 0.2, z);
      d.rotation.set(i * 0.37, i * 1.31, i * 0.23);
      d.scale.set(s * 1.15, s, s * 1.15);
    });
    byVariant.forEach((items, v) => {
      if (!items.length) return;
      placeAll(rockRefs.current[v], items, (d, r, i) => {
        d.position.set(r.x, r.y, r.z);
        d.rotation.set(0, i * 2.4 + v, 0);
        d.scale.setScalar(r.s);
      });
    });
  }, [byVariant]);

  return (
    <>
      <instancedMesh
        ref={cliffRef}
        args={[cliffs, materials.cliff, CLIFF_ROCKS.length]}
        castShadow={shadows}
        receiveShadow={shadows}
      />
      {assets.rocks.map((geometry, v) =>
        byVariant[v].length ? (
          <instancedMesh
            key={v}
            ref={(el) => (rockRefs.current[v] = el)}
            args={[geometry, materials.scanned, byVariant[v].length]}
            castShadow={shadows}
            receiveShadow={shadows}
          />
        ) : null,
      )}
    </>
  );
};

/* ---------------------------------------------------------------- ferns */

const Ferns = ({ assets, count, wind, shadows }) => {
  const material = useMemo(() => {
    const m = new MeshStandardMaterial({
      map: assets.textures.fern,
      normalMap: assets.textures.fernNor,
      side: DoubleSide,
      roughness: 0.8,
    });
    addWind(m, wind, { strength: 0.05, height: 1, flutter: 0.01 });
    return m;
  }, [assets, wind]);
  useEffect(() => () => material.dispose(), [material]);

  // Ferns gather around tree trunks, boulders and the pond edge.
  const spots = useMemo(() => {
    const rand = seeded(303);
    const anchors = [...TREES.map(([x, z]) => [x, z, 1.1]), ...BOULDERS.map(([x, z]) => [x, z, 1.3])];
    const list = [];
    for (let i = 0; i < count; i += 1) {
      const [ax, az, spread] = anchors[i % anchors.length];
      const a = rand() * Math.PI * 2;
      const d = spread * (0.7 + rand() * 0.7);
      const x = ax + Math.cos(a) * d;
      const z = az + Math.sin(a) * d;
      if (Math.hypot(x - POND.x, z - POND.z) < POND.radius + 0.4 || (Math.abs(x) < 1 && z < 16.5)) continue;
      list.push({ x, z, s: 0.8 + rand() * 0.6, r: rand() * Math.PI * 2 });
    }
    return list;
  }, [count]);
  const byVariant = useMemo(
    () => assets.ferns.map((_, v) => spots.filter((_, i) => i % assets.ferns.length === v)),
    [assets, spots],
  );
  const refs = useRef([]);
  useLayoutEffect(() => {
    byVariant.forEach((items, v) => {
      if (!items.length) return;
      placeAll(refs.current[v], items, (d, f) => {
        d.position.set(f.x, 0, f.z);
        d.rotation.set(0, f.r, 0);
        d.scale.setScalar(f.s);
      });
    });
  }, [byVariant]);

  return assets.ferns.map((geometry, v) =>
    byVariant[v].length ? (
      <instancedMesh
        key={v}
        ref={(el) => (refs.current[v] = el)}
        args={[geometry, material, byVariant[v].length]}
        castShadow={shadows}
      />
    ) : null,
  );
};

/* ----------------------------------------------------------------- root */

/**
 * Photo-textured trees, grass, ferns and rocks. Mounted once the CC0 asset
 * pack has downloaded; until then NatureRange shows its lightweight look.
 */
const RealisticNature = ({ assets }) => {
  const { quality, reducedMotion, store } = useGame();
  const { gl, scene, camera } = useThree();
  const low = quality.id === "low";
  const wind = useMemo(() => ({ value: 0 }), []);

  // Shadows are rendered once; refresh them now that new casters exist, and
  // compile the new materials for both light setups to avoid a hitch later.
  useEffect(() => {
    gl.shadowMap.needsUpdate = true;
    precompileLightStates(gl, scene, camera, Boolean(roomById(store.get().zone)?.outdoor));
  }, [gl, scene, camera, store]);

  useFrame((state) => {
    if (!reducedMotion) wind.value = state.clock.elapsedTime;
  });

  return (
    <>
      <Trees assets={assets} wind={wind} shadows={quality.shadows} />
      <Rocks assets={assets} low={low} shadows={quality.shadows} />
      <Grass count={low ? 7000 : 16000} wind={wind} />
      <Ferns assets={assets} count={low ? 18 : 40} wind={wind} shadows={quality.shadows} />
    </>
  );
};

export default RealisticNature;
