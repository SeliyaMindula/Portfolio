import React, { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  IcosahedronGeometry,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  SRGBColorSpace,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";
import { useGame } from "./GameContext";
import {
  COUNTDOWN_SECONDS,
  FIRE_COOLDOWN,
  MAX_TARGETS,
  ROUND_SECONDS,
  TARGET_RADIUS,
  pickTarget,
  pointsFor,
  spawnInterval,
  targetLifetime,
  writeBest,
} from "./engine/range";
import { TARGET_FIELD, seeded } from "./world/nature";

const BURST_POOL = 90;
const BURST_PER_HIT = 14;
const TRACER_TIME = 0.09;
const HIDDEN = new Object3D();
HIDDEN.scale.setScalar(0);
HIDDEN.updateMatrix();

/** Concentric-ring target face painted once on a canvas. */
const targetTexture = () => {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const rings = ["#ecfeff", "#22d3ee", "#ecfeff", "#4ade80", "#fde047"];
  rings.forEach((color, i) => {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, (size / 2) * (1 - i / rings.length), 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
};

/**
 * Target-practice round: spawns floating training targets over the pond,
 * resolves shots from the crosshair, and drives the blaster, tracer and hit
 * bursts. Round state is shared with the HTML HUD through the store.
 */
const RangeGame = ({ phaseRef, inputRef, sfx }) => {
  const { camera, scene } = useThree();
  const { store, reducedMotion } = useGame();

  const assets = useMemo(() => {
    const texture = targetTexture();
    return {
      texture,
      geometries: {
        face: new PlaneGeometry(TARGET_RADIUS * 2, TARGET_RADIUS * 2),
        ring: new TorusGeometry(TARGET_RADIUS * 1.08, 0.045, 8, 40),
        shard: new IcosahedronGeometry(0.06, 0),
        tracer: new CylinderGeometry(0.012, 0.012, 1, 6).rotateX(Math.PI / 2).translate(0, 0, 0.5),
        body: new BoxGeometry(0.1, 0.12, 0.42),
        grip: new BoxGeometry(0.07, 0.16, 0.09),
        barrel: new CylinderGeometry(0.028, 0.034, 0.3, 12).rotateX(Math.PI / 2),
        strip: new BoxGeometry(0.012, 0.02, 0.32),
        flash: new SphereGeometry(0.06, 10, 8),
      },
      materials: {
        face: new MeshBasicMaterial({ map: texture, side: DoubleSide, transparent: true, toneMapped: false }),
        ring: new MeshBasicMaterial({ color: "#a7f3d0", transparent: true, opacity: 0.85, blending: AdditiveBlending, toneMapped: false }),
        shard: new MeshBasicMaterial({ color: "#ffffff", blending: AdditiveBlending, transparent: true, toneMapped: false }),
        tracer: new MeshBasicMaterial({ color: "#67e8f9", transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false }),
        body: new MeshStandardMaterial({ color: "#1e293b", metalness: 0.7, roughness: 0.3, depthTest: false }),
        barrel: new MeshStandardMaterial({ color: "#334155", metalness: 0.8, roughness: 0.25, depthTest: false }),
        strip: new MeshBasicMaterial({ color: "#4ade80", toneMapped: false, depthTest: false }),
        flash: new MeshBasicMaterial({ color: "#a5f3fc", transparent: true, opacity: 0, blending: AdditiveBlending, depthTest: false, toneMapped: false }),
      },
    };
  }, []);

  useEffect(
    () => () => {
      assets.texture.dispose();
      Object.values(assets.geometries).forEach((g) => g.dispose());
      Object.values(assets.materials).forEach((m) => m.dispose());
    },
    [assets]
  );

  const faceRef = useRef(null);
  const ringRef = useRef(null);
  const shardRef = useRef(null);
  const tracerRef = useRef(null);
  const gunRef = useRef(null);
  const flashRef = useRef(null);
  const muzzleRef = useRef(null);

  const game = useRef({
    status: "idle",
    countdown: 0,
    elapsed: 0,
    spawnTimer: 0,
    cooldown: 0,
    recoil: 0,
    tracer: 0,
    lastSecond: -1,
    rand: seeded(1234),
    targets: Array.from({ length: MAX_TARGETS }, () => ({ active: false, x: 0, y: 0, z: 0 })),
    shards: Array.from({ length: BURST_POOL }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, color: new Color() })),
    nextShard: 0,
  });

  const temp = useMemo(
    () => ({ dummy: new Object3D(), origin: new Vector3(), dir: new Vector3(), end: new Vector3(), muzzle: new Vector3(), color: new Color() }),
    []
  );

  // The blaster rides on the camera, so the camera must be part of the scene graph.
  useEffect(() => {
    const gun = gunRef.current;
    const addedCamera = !camera.parent;
    if (addedCamera) scene.add(camera);
    camera.add(gun);
    return () => {
      camera.remove(gun);
      if (addedCamera) scene.remove(camera);
    };
  }, [camera, scene]);

  useEffect(() => {
    [faceRef, ringRef, shardRef].forEach((ref) => {
      const mesh = ref.current;
      for (let i = 0; i < mesh.count; i += 1) mesh.setMatrixAt(i, HIDDEN.matrix);
      mesh.instanceMatrix.needsUpdate = true;
    });
    const color = new Color("#ffffff");
    for (let i = 0; i < BURST_POOL; i += 1) shardRef.current.setColorAt(i, color);
  }, []);

  const spawnTarget = (g) => {
    const slot = g.targets.find((t) => !t.active);
    if (!slot) return;
    const r = g.rand;
    slot.active = true;
    slot.baseX = TARGET_FIELD.minX + r() * (TARGET_FIELD.maxX - TARGET_FIELD.minX);
    slot.baseY = TARGET_FIELD.minY + r() * (TARGET_FIELD.maxY - TARGET_FIELD.minY);
    slot.z = TARGET_FIELD.minZ + r() * (TARGET_FIELD.maxZ - TARGET_FIELD.minZ);
    slot.phase = r() * Math.PI * 2;
    slot.speed = 0.6 + r() * 1.1;
    slot.amp = 0.4 + r() * 1.4;
    slot.age = 0;
    slot.life = targetLifetime(g.elapsed);
    slot.x = slot.baseX;
    slot.y = slot.baseY;
  };

  const burst = (g, x, y, z) => {
    for (let i = 0; i < BURST_PER_HIT; i += 1) {
      const s = g.shards[g.nextShard];
      g.nextShard = (g.nextShard + 1) % BURST_POOL;
      const a = g.rand() * Math.PI * 2;
      const b = (g.rand() - 0.5) * Math.PI;
      const speed = 2 + g.rand() * 3.5;
      s.life = 0.45 + g.rand() * 0.3;
      s.x = x;
      s.y = y;
      s.z = z;
      s.vx = Math.cos(a) * Math.cos(b) * speed;
      s.vy = Math.sin(b) * speed + 1.5;
      s.vz = Math.sin(a) * Math.cos(b) * speed;
      s.color.set(["#fde047", "#4ade80", "#22d3ee", "#ffffff"][i % 4]);
      shardRef.current.setColorAt(g.shards.indexOf(s), s.color);
    }
    shardRef.current.instanceColor.needsUpdate = true;
  };

  const fire = (g) => {
    const { origin, dir, end, muzzle } = temp;
    camera.getWorldPosition(origin);
    camera.getWorldDirection(dir);
    g.cooldown = FIRE_COOLDOWN;
    g.recoil = 1;
    g.tracer = TRACER_TIME;
    sfx?.shot();

    const hit = pickTarget(origin, dir, g.targets);
    const s = store.get();
    const shots = s.rangeShots + 1;
    if (hit) {
      const target = g.targets[hit.index];
      target.active = false;
      end.copy(dir).multiplyScalar(hit.distance).add(origin);
      burst(g, target.x, target.y, target.z);
      const combo = s.rangeCombo;
      const points = pointsFor(combo);
      sfx?.hit(combo);
      store.set({
        rangeShots: shots,
        rangeHits: s.rangeHits + 1,
        rangeScore: s.rangeScore + points,
        rangeCombo: Math.min(combo + 1, 5),
        rangeLastPoints: points,
        rangeHitTick: s.rangeHitTick + 1,
      });
    } else {
      end.copy(dir).multiplyScalar(40).add(origin);
      store.set({ rangeShots: shots, rangeCombo: 1 });
    }

    // Tracer from the muzzle to the impact point.
    muzzleRef.current.getWorldPosition(muzzle);
    const tracer = tracerRef.current;
    tracer.position.copy(muzzle);
    tracer.lookAt(end);
    tracer.scale.set(1, 1, muzzle.distanceTo(end));
  };

  useFrame((_, delta) => {
    const g = game.current;
    const dt = Math.min(delta, 0.1);
    const s = store.get();
    const input = inputRef.current;
    const playing = phaseRef.current === "playing";

    // React to status changes requested by the HTML layer (start / reset).
    if (s.rangeStatus !== g.status) {
      g.status = s.rangeStatus;
      if (g.status === "countdown") {
        g.countdown = COUNTDOWN_SECONDS;
        g.elapsed = 0;
        g.spawnTimer = 0.2;
        g.lastSecond = -1;
      }
      if (g.status !== "running") g.targets.forEach((t) => (t.active = false));
    }

    const armed = g.status === "countdown" || g.status === "running";
    gunRef.current.visible = armed;

    if (playing && g.status === "countdown") {
      g.countdown -= dt;
      const shown = Math.max(1, Math.ceil(g.countdown));
      if (s.rangeCountdown !== shown) store.set({ rangeCountdown: shown });
      if (g.countdown <= 0) {
        store.set({ rangeStatus: "running", rangeCountdown: 0, rangeTime: ROUND_SECONDS });
        g.status = "running";
      }
    } else if (playing && g.status === "running") {
      g.elapsed += dt;
      const timeLeft = Math.max(0, ROUND_SECONDS - g.elapsed);
      const tenth = Math.ceil(timeLeft * 10) / 10;
      if (tenth !== s.rangeTime) store.set({ rangeTime: tenth });

      g.spawnTimer -= dt;
      if (g.spawnTimer <= 0) {
        spawnTarget(g);
        g.spawnTimer = spawnInterval(g.elapsed);
      }

      g.targets.forEach((t) => {
        if (!t.active) return;
        t.age += dt;
        if (t.age > t.life) {
          t.active = false;
          return;
        }
        const wobble = reducedMotion ? 0 : 1;
        t.x = t.baseX + Math.sin(t.age * t.speed + t.phase) * t.amp * wobble;
        t.y = t.baseY + Math.sin(t.age * t.speed * 1.7 + t.phase) * 0.25 * wobble;
      });

      if (timeLeft <= 0) {
        const best = Math.max(s.rangeBest, s.rangeScore);
        if (s.rangeScore > s.rangeBest) writeBest(s.rangeScore);
        store.set({ rangeStatus: "finished", rangeTime: 0, rangeBest: best, rangeBestNew: s.rangeScore > s.rangeBest && s.rangeScore > 0 });
        g.status = "finished";
        g.targets.forEach((t) => (t.active = false));
      }
    }

    // Firing.
    g.cooldown = Math.max(0, g.cooldown - dt);
    if (input.fire > 0) {
      if (playing && g.status === "running" && g.cooldown === 0) fire(g);
      input.fire = 0;
    }

    if (window.__portfolio3d) {
      window.__portfolio3d.targets = g.targets;
      window.__portfolio3d.scene = scene;
    }

    // Targets → instanced billboards facing the camera.
    const { dummy } = temp;
    const face = faceRef.current;
    const ring = ringRef.current;
    g.targets.forEach((t, i) => {
      if (!t.active) {
        face.setMatrixAt(i, HIDDEN.matrix);
        ring.setMatrixAt(i, HIDDEN.matrix);
        return;
      }
      const grow = Math.min(1, t.age / 0.22);
      const shrink = Math.min(1, (t.life - t.age) / 0.3);
      const scale = Math.max(0.001, Math.min(grow, shrink));
      dummy.position.set(t.x, t.y, t.z);
      dummy.lookAt(camera.position);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      face.setMatrixAt(i, dummy.matrix);
      ring.setMatrixAt(i, dummy.matrix);
    });
    face.instanceMatrix.needsUpdate = true;
    ring.instanceMatrix.needsUpdate = true;

    // Burst shards.
    const shardMesh = shardRef.current;
    let anyShard = false;
    g.shards.forEach((p, i) => {
      if (p.life <= 0) return;
      anyShard = true;
      p.life -= dt;
      p.vy -= 9 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.life <= 0) {
        shardMesh.setMatrixAt(i, HIDDEN.matrix);
        return;
      }
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.life * 9, p.life * 7, 0);
      dummy.scale.setScalar(Math.min(1, p.life * 2.2));
      dummy.updateMatrix();
      shardMesh.setMatrixAt(i, dummy.matrix);
    });
    if (anyShard) shardMesh.instanceMatrix.needsUpdate = true;

    // Tracer, muzzle flash and recoil.
    g.tracer = Math.max(0, g.tracer - dt);
    assets.materials.tracer.opacity = g.tracer > 0 ? (g.tracer / TRACER_TIME) * 0.9 : 0;
    assets.materials.flash.opacity = g.recoil > 0.6 ? (g.recoil - 0.6) * 2.4 : 0;
    g.recoil = Math.max(0, g.recoil - dt * 7);
    const kick = reducedMotion ? 0 : g.recoil;
    gunRef.current.position.set(0.17, -0.15 + kick * 0.01, -0.36 + kick * 0.03);
    gunRef.current.rotation.set(kick * 0.1, 0.06, 0);
    gunRef.current.scale.setScalar(0.46);
    flashRef.current.scale.setScalar(0.6 + g.recoil);
  });

  const { geometries: geo, materials: mat } = assets;

  return (
    <>
      <instancedMesh ref={faceRef} args={[geo.face, mat.face, MAX_TARGETS]} frustumCulled={false} />
      <instancedMesh ref={ringRef} args={[geo.ring, mat.ring, MAX_TARGETS]} frustumCulled={false} />
      <instancedMesh ref={shardRef} args={[geo.shard, mat.shard, BURST_POOL]} frustumCulled={false} />
      <mesh ref={tracerRef} geometry={geo.tracer} material={mat.tracer} frustumCulled={false} />

      {/* First-person blaster, attached to the camera in an effect. Drawn on top of the world. */}
      <group ref={gunRef} visible={false}>
        <mesh geometry={geo.grip} material={mat.body} position={[0, -0.1, 0.1]} rotation={[0.35, 0, 0]} renderOrder={1000} />
        <mesh geometry={geo.body} material={mat.body} renderOrder={1001} />
        <mesh geometry={geo.barrel} material={mat.barrel} position={[0, 0.01, -0.33]} renderOrder={1002} />
        <mesh geometry={geo.strip} material={mat.strip} position={[0.052, 0.02, -0.02]} renderOrder={1003} />
        <mesh geometry={geo.strip} material={mat.strip} position={[-0.052, 0.02, -0.02]} renderOrder={1003} />
        <group ref={muzzleRef} position={[0, 0.01, -0.5]}>
          <mesh ref={flashRef} geometry={geo.flash} material={mat.flash} renderOrder={1004} />
        </group>
      </group>
    </>
  );
};

export default RangeGame;
