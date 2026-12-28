import React, { useMemo } from "react";
import { useGame } from "../GameContext";
import { FACE_SIZE } from "../engine/textureLibrary";
import { roomById } from "../world/layout";
import { Floating, GlowFace, StationGroup, useFocusGlow } from "./parts";

const ACCENT = roomById("education").accent;

/** Graduation cap made from primitives, floating above the pedestal. */
const Cap = ({ material, tassel }) => {
  const { resources } = useGame();
  const { geometries } = resources;
  return (
    <group>
      <mesh geometry={geometries.cylinder} material={material} position={[0, -0.1, 0]} scale={[0.24, 0.18, 0.24]} />
      <mesh geometry={geometries.box} material={material} rotation={[0, Math.PI / 4, 0]} scale={[0.72, 0.035, 0.72]} />
      <mesh geometry={geometries.box} material={tassel} position={[0.3, -0.12, 0]} scale={[0.02, 0.24, 0.02]} />
    </group>
  );
};

const Pedestal = ({ station }) => {
  const { resources } = useGame();
  const { geometries, materials } = resources;
  const [w, h] = FACE_SIZE.education;
  const { width, depth } = station.size;
  const capMaterial = useMemo(() => resources.accentMaterial("#d1fae5", 0.92), [resources]);
  const tassel = useMemo(() => resources.accentMaterial(ACCENT, 1), [resources]);
  const ring = useMemo(() => resources.accentMaterial(ACCENT, 0.5), [resources]);

  useFocusGlow(station.id, (glow) => {
    ring.opacity = 0.5 + glow * 0.5;
  });

  return (
    <StationGroup station={station}>
      <mesh geometry={geometries.box} material={materials.trim} position={[0, 0.5, 0]} scale={[width * 0.85, 1.0, depth * 0.85]} castShadow receiveShadow />
      <GlowFace
        id={station.id}
        faceKey={`face-${station.id}`}
        size={[w, h]}
        accent={ACCENT}
        y={0.56}
        z={(depth * 0.85) / 2 + 0.01}
        frame={0.03}
      />
      <mesh geometry={geometries.torus} material={ring} position={[0, 1.02, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.5, 0.5, 1]} />
      <Floating position={[0, 1.75, 0]} spin={0.5} amplitude={0.07}>
        <Cap material={capMaterial} tassel={tassel} />
      </Floating>
      <mesh geometry={geometries.plane} material={materials.halo} position={[0, 1.04, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.6, 1.6, 1]} />
    </StationGroup>
  );
};

const EducationRoom = ({ stations }) => (
  <group>
    {stations.map((station) => (
      <Pedestal key={station.id} station={station} />
    ))}
  </group>
);

export default EducationRoom;
