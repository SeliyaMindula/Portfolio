import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  BackSide,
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
  ShaderMaterial,
  SphereGeometry,
} from "three";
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

const NOISE = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
`;

const skyMaterial = () =>
  new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 top = vec3(0.27, 0.5, 0.82);
        vec3 horizon = vec3(0.99, 0.86, 0.68);
        vec3 below = vec3(0.62, 0.7, 0.66);
        vec3 col = h > 0.0 ? mix(horizon, top, pow(h, 0.5)) : mix(horizon, below, min(1.0, -h * 3.0));
        vec3 sunDir = normalize(vec3(0.45, 0.3, 1.0));
        float s = max(dot(d, sunDir), 0.0);
        col += vec3(1.0, 0.9, 0.7) * pow(s, 400.0) * 2.0 + vec3(1.0, 0.78, 0.55) * pow(s, 10.0) * 0.3;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

const waterfallMaterial = () =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      ${NOISE}
      void main() {
        float flow = uTime * 1.7;
        float streak = noise(vec2(vUv.x * 16.0, vUv.y * 3.0 + flow)) * 0.6 + noise(vec2(vUv.x * 42.0, vUv.y * 7.0 + flow * 1.6)) * 0.4;
        vec3 deep = vec3(0.42, 0.68, 0.82);
        vec3 white = vec3(0.94, 0.98, 1.0);
        vec3 col = mix(deep, white, smoothstep(0.35, 0.85, streak));
        float edge = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        float foam = smoothstep(0.18, 0.0, vUv.y);
        col = mix(col, white, foam * 0.85);
        float lip = smoothstep(1.0, 0.94, vUv.y);
        gl_FragColor = vec4(col, edge * lip * (0.72 + 0.28 * streak));
      }
    `,
  });

const pondMaterial = (fallUv) =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: { uTime: { value: 0 }, uFall: { value: fallUv } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uFall;
      varying vec2 vUv;
      ${NOISE}
      void main() {
        vec2 p = vUv - 0.5;
        float r = length(p) * 2.0;
        float n = noise(vUv * 14.0 + vec2(uTime * 0.15, uTime * 0.1));
        vec3 deep = vec3(0.04, 0.26, 0.34);
        vec3 shallow = vec3(0.22, 0.58, 0.6);
        vec3 col = mix(deep, shallow, smoothstep(0.15, 1.0, r));
        col += (n - 0.5) * 0.08;
        col = mix(col, vec3(0.82, 0.9, 0.95), 0.22 * smoothstep(0.62, 1.0, n));
        float df = length(vUv - uFall);
        float rings = 0.5 + 0.5 * sin(df * 90.0 - uTime * 7.0);
        float foam = smoothstep(0.26, 0.0, df) * (0.55 + 0.45 * rings);
        col = mix(col, vec3(0.96, 0.99, 1.0), foam);
        float alpha = 0.92 * smoothstep(1.0, 0.95, r);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

/** Soft round points: mist rising at the falls, or fireflies drifting. */
const pointsMaterial = (color, size, mode, pixelRatio) =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new Color(color) },
      uSize: { value: size * pixelRatio },
      uMode: { value: mode },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform float uSize;
      uniform float uMode;
      varying float vFade;
      void main() {
        vec3 p = position;
        if (uMode < 0.5) {
          float t = fract(uTime * (0.12 + aSeed * 0.1) + aSeed);
          p.y += t * 3.2;
          p.x += sin(t * 6.0 + aSeed * 10.0) * 0.35;
          p.z -= t * 1.2;
          vFade = sin(t * 3.14159);
        } else {
          p.x += sin(uTime * 0.4 + aSeed * 20.0) * 0.8;
          p.y += sin(uTime * 0.7 + aSeed * 13.0) * 0.4;
          p.z += cos(uTime * 0.35 + aSeed * 17.0) * 0.8;
          vFade = 0.45 + 0.55 * sin(uTime * 2.0 + aSeed * 30.0);
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uSize * (8.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vFade;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vFade;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });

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
  const geometry = new PlaneGeometry(w, d, 48, 44);
  geometry.rotateX(-Math.PI / 2);
  const pos = geometry.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const rand = seeded(5);
  const a = new Color("#4f8a3a");
  const b = new Color("#7aa64a");
  const dirt = new Color("#8b7a55");
  const c = new Color();
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i) + CENTRE_Z;
    // Raise the ground near the cliffs so rocks look embedded.
    const edge = Math.min(x - RANGE_BOUNDS.minX, RANGE_BOUNDS.maxX - x, RANGE_BOUNDS.maxZ - z);
    if (edge < 1.2) pos.setY(i, (1.2 - edge) * 0.35);
    c.copy(a).lerp(b, 0.5 + 0.5 * Math.sin(x * 0.7) * Math.cos(z * 0.5) * rand());
    if (Math.abs(x) < 0.8 && z < 16) c.lerp(dirt, 0.55);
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
  const { quality, reducedMotion } = useGame();
  const low = quality.id === "low";
  const consoleStation = stations.find((station) => station.kind === "range");

  const assets = useMemo(() => {
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const fallUv = { x: 0.5, y: 0.5 - Math.min(WATERFALL.z - POND.z, POND.radius * 0.95) / (POND.radius * 2) };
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
        fall: new PlaneGeometry(WATERFALL.width, WATERFALL.top, 1, 1),
        lantern: new SphereGeometry(0.14, 12, 8),
        post: new CylinderGeometry(0.05, 0.06, 1.4, 6),
        mark: new RingGeometry(0.42, 0.52, 40),
      },
      materials: {
        sky: skyMaterial(),
        terrain: new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }),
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
        pond: pondMaterial(fallUv),
        fall: waterfallMaterial(),
        lantern: new MeshStandardMaterial({ color: "#fff1c2", emissive: "#ffcf70", emissiveIntensity: 2.2 }),
        post: new MeshStandardMaterial({ color: "#3b2f25", roughness: 0.8 }),
        mark: new MeshBasicMaterial({ color: "#4ade80", transparent: true, opacity: 0.85, toneMapped: false }),
        mist: pointsMaterial("#eaf6ff", 16, 0, pixelRatio),
        fireflies: pointsMaterial("#e6ff8a", 2.6, 1, pixelRatio),
      },
    };
  }, []);

  useEffect(
    () => () => {
      Object.values(assets.geometries).forEach((g) => g.dispose());
      Object.values(assets.materials).forEach((m) => m.dispose());
    },
    [assets]
  );

  const grass = useMemo(() => scatter(low ? 700 : 1600, 11), [low]);
  const flowers = useMemo(() => scatter(low ? 70 : 170, 23), [low]);
  const rocks = useMemo(
    () => [
      ...CLIFF_ROCKS.map(([x, y, z, s]) => ({ x, y, z, s })),
      ...POND_ROCKS.map(([x, z, s]) => ({ x, y: 0.05, z, s })),
      ...BOULDERS.map(([x, z, s]) => ({ x, y: 0.2, z, s })),
    ],
    []
  );
  const foliage = useMemo(
    () => TREES.flatMap(([x, z, s], i) => [0, 1, 2].map((layer) => ({ x, z, s, layer, i }))),
    []
  );

  const mist = useMemo(() => {
    const count = low ? 24 : 44;
    const rand = seeded(77);
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      positions.set([WATERFALL.x + (rand() - 0.5) * WATERFALL.width * 1.2, 0.15, WATERFALL.z - 0.3 - rand() * 0.6], i * 3);
      seeds[i] = rand();
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    geometry.setAttribute("aSeed", new BufferAttribute(seeds, 1));
    return geometry;
  }, [low]);

  const fireflies = useMemo(() => {
    const points = scatter(low ? 26 : 56, 31, { margin: -2, avoidPath: false });
    const positions = new Float32Array(points.length * 3);
    const seeds = new Float32Array(points.length);
    points.forEach(([x, z, r], i) => {
      positions.set([x, 0.6 + r * 2.4, z], i * 3);
      seeds[i] = r;
    });
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    geometry.setAttribute("aSeed", new BufferAttribute(seeds, 1));
    return geometry;
  }, [low]);

  useEffect(() => () => mist.dispose(), [mist]);
  useEffect(() => () => fireflies.dispose(), [fireflies]);

  useFrame((state) => {
    if (reducedMotion) return;
    const t = state.clock.elapsedTime;
    const { materials } = assets;
    materials.fall.uniforms.uTime.value = t;
    materials.pond.uniforms.uTime.value = t;
    materials.mist.uniforms.uTime.value = t;
    materials.fireflies.uniforms.uTime.value = t;
  });

  const { geometries: g, materials: m } = assets;
  const greens = ["#2f6b36", "#3f7d3a", "#2a5e3a", "#4b8a40"];
  const grassColors = ["#5f9a3e", "#78ad48", "#4d8a37", "#8fbf55"];
  const flowerColors = ["#f9a8d4", "#fde68a", "#ffffff", "#c4b5fd", "#fca5a5"];
  const rockColors = ["#7b7f86", "#8a8478", "#6e7178", "#9a958a"];

  return (
    <group>
      <mesh geometry={g.sky} material={m.sky} position={[0, 0, CENTRE_Z]} renderOrder={-1} frustumCulled={false} />

      <mesh geometry={g.terrain} material={m.terrain} position={[0, 0.002, CENTRE_Z]} receiveShadow={quality.shadows} />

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
      <Instanced
        geometry={g.flower}
        material={m.flower}
        items={flowers}
        place={(d, [x, z, r]) => {
          d.position.set(x, 0.18 + r * 0.16, z);
          d.scale.setScalar(0.8 + r * 0.6);
        }}
        colors={(_, i) => flowerColors[i % flowerColors.length]}
      />
      <Instanced
        geometry={g.stone}
        material={m.rock}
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
      <mesh geometry={g.pondBed} material={m.pondBed} rotation={[-Math.PI / 2, 0, 0]} position={[POND.x, 0.012, POND.z]} />
      <mesh geometry={g.pond} material={m.pond} rotation={[-Math.PI / 2, 0, 0]} position={[POND.x, 0.05, POND.z]} />
      <mesh
        geometry={g.fall}
        material={m.fall}
        position={[WATERFALL.x, WATERFALL.top / 2 + 0.05, WATERFALL.z]}
        rotation={[0, Math.PI, 0]}
      />
      <points geometry={mist} material={m.mist} frustumCulled={false} />
      <points geometry={fireflies} material={m.fireflies} frustumCulled={false} />
      {quality.pointLights && (
        <pointLight position={[WATERFALL.x, 1.5, WATERFALL.z - 1.5]} color="#a5f3fc" intensity={14} distance={9} decay={1.6} />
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
      <mesh geometry={g.mark} material={m.mark} position={[SHOOTING_MARK.x, 0.03, SHOOTING_MARK.z]} rotation={[-Math.PI / 2, 0, 0]} />
    </group>
  );
};

export default NatureRange;
