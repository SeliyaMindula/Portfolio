import React, { useMemo } from "react";
import { useGame } from "../GameContext";
import { FACE_SIZE } from "../engine/textureLibrary";
import { roomById } from "../world/layout";
import { GlowFace, StationGroup } from "./parts";

const ACCENT = roomById("projects").accent;

/** Developer desk with a monitor showing the project. */
const ProjectDesk = ({ station }) => {
  const { resources } = useGame();
  const { geometries, materials } = resources;
  const featured = station.data.featured;
  const face = featured ? "projectFeatured" : "project";
  const [w, h] = FACE_SIZE[face];
  const { width, depth } = station.size;
  const strip = useMemo(() => resources.accentMaterial(featured ? "#fde68a" : ACCENT, 1), [resources, featured]);
  const screenY = featured ? 1.62 : 1.45;

  return (
    <StationGroup station={station}>
      {/* Desk */}
      <mesh geometry={geometries.box} material={materials.deskTop} position={[0, 0.76, 0]} scale={[width, 0.05, depth]} castShadow receiveShadow />
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          geometry={geometries.box}
          material={materials.desk}
          position={[side * (width / 2 - 0.06), 0.37, 0]}
          scale={[0.06, 0.74, depth * 0.9]}
          castShadow
        />
      ))}
      <mesh geometry={geometries.box} material={strip} position={[0, 0.735, depth / 2 - 0.01]} scale={[width, 0.012, 0.02]} />
      {/* Keyboard */}
      <mesh geometry={geometries.box} material={materials.dark} position={[0, 0.8, 0.18]} scale={[0.7, 0.025, 0.22]} />
      {/* Monitor stand */}
      <mesh geometry={geometries.box} material={materials.trim} position={[0, 0.79, -0.25]} scale={[0.4, 0.02, 0.22]} />
      <mesh geometry={geometries.box} material={materials.trim} position={[0, (0.8 + screenY) / 2, -0.3]} scale={[0.07, screenY - 0.8, 0.05]} />
      {/* Monitor */}
      <mesh
        geometry={geometries.box}
        material={materials.dark}
        position={[0, screenY, -0.27]}
        scale={[w + 0.08, h + 0.08, 0.04]}
        castShadow
      />
      <GlowFace id={station.id} faceKey={`face-${station.id}`} size={[w, h]} accent={featured ? "#fde68a" : ACCENT} y={screenY} z={-0.245} frame={0.03} />
    </StationGroup>
  );
};

const ProjectsRoom = ({ stations }) => (
  <group>
    {stations.map((station) => (
      <ProjectDesk key={station.id} station={station} />
    ))}
  </group>
);

export default ProjectsRoom;
