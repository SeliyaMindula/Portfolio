import React, { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, Object3D } from "three";
import { useGame } from "../GameContext";
import { roomById } from "../world/layout";
import { Floating, Sign, StationGroup, WallPanel, useFocusGlow } from "./parts";

const ACCENT = roomById("skills").accent;
const PALETTE = ["#22d3ee", "#818cf8", "#a78bfa", "#38bdf8", "#f0abfc"];

/** Technology "orbitals": one instanced mesh orbiting the skills core. */
const Orbitals = ({ count }) => {
  const ref = useRef(null);
  const { resources, reducedMotion } = useGame();
  // Unlit white tinted per instance, so each orbital glows in its palette colour.
  const material = useMemo(() => resources.accentMaterial("#ffffff", 0.85), [resources]);

  const orbits = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        radius: 1.25 + (i % 3) * 0.38,
        height: 1.5 + ((i * 7) % 10) * 0.16,
        speed: 0.25 + ((i * 13) % 7) * 0.05,
        phase: (i / count) * Math.PI * 2,
        size: 0.07 + ((i * 5) % 4) * 0.025,
      })),
    [count]
  );

  const dummy = useMemo(() => new Object3D(), []);

  const place = (time) => {
    const mesh = ref.current;
    if (!mesh) return;
    orbits.forEach((orbit, i) => {
      const angle = orbit.phase + time * orbit.speed;
      dummy.position.set(Math.cos(angle) * orbit.radius, orbit.height + Math.sin(time + i) * 0.08, Math.sin(angle) * orbit.radius);
      dummy.rotation.set(time * 0.6 + i, time * 0.4 + i, 0);
      dummy.scale.setScalar(orbit.size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };

  useLayoutEffect(() => {
    const color = new Color();
    orbits.forEach((_, i) => ref.current.setColorAt(i, color.set(PALETTE[i % PALETTE.length])));
    ref.current.instanceColor.needsUpdate = true;
    place(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orbits]);

  useFrame((state) => {
    if (!reducedMotion) place(state.clock.elapsedTime);
  });

  return <instancedMesh ref={ref} args={[resources.geometries.icosa, material, count]} frustumCulled={false} />;
};

const SkillsCore = ({ station }) => {
  const { resources, quality } = useGame();
  const { geometries, materials } = resources;
  const crystal = useMemo(() => resources.accentMaterial(ACCENT, 0.9), [resources]);
  const wire = useMemo(() => {
    const m = resources.accentMaterial("#e0f2fe", 0.5);
    m.wireframe = true;
    return m;
  }, [resources]);

  useFocusGlow(station.id, (glow) => {
    crystal.opacity = 0.75 + glow * 0.25;
    wire.opacity = 0.35 + glow * 0.6;
  });

  return (
    <StationGroup station={station}>
      <mesh geometry={geometries.cylinder} material={materials.trim} position={[0, 0.35, 0]} scale={[0.85, 0.7, 0.85]} castShadow receiveShadow />
      <mesh geometry={geometries.torus} material={crystal} position={[0, 0.72, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.86, 0.86, 1]} />
      <Floating position={[0, 2.1, 0]} spin={0.35} amplitude={0.1} speed={0.9}>
        <mesh geometry={geometries.icosa} material={crystal} scale={0.42} />
        <mesh geometry={geometries.icosa} material={wire} scale={0.62} />
      </Floating>
      <mesh geometry={geometries.plane} material={materials.halo} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[4.2, 4.2, 1]} />
      <Orbitals count={quality.floatingObjects} />
      <Sign textureKey="sign-skills-core" position={[0, 3.75, 0]} width={2.1} />
    </StationGroup>
  );
};

const SkillsRoom = ({ stations }) => (
  <group>
    {stations.map((station) =>
      station.kind === "skillCore" ? (
        <SkillsCore key={station.id} station={station} />
      ) : (
        <WallPanel key={station.id} station={station} face="skillPanel" />
      )
    )}
  </group>
);

export default SkillsRoom;
