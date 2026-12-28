import React, { useMemo } from "react";
import { useGame } from "../GameContext";
import { roomById } from "../world/layout";
import { WallPanel } from "./parts";

const ACCENT = roomById("experience").accent;

/** Career boards on the east wall plus a glowing floor timeline linking them. */
const ExperienceRoom = ({ stations }) => {
  const { resources } = useGame();
  const { geometries, materials } = resources;
  const line = useMemo(() => resources.accentMaterial(ACCENT, 1), [resources]);
  const node = useMemo(() => resources.accentMaterial("#ede9fe", 1), [resources]);
  const zs = stations.map((station) => station.position[2]);
  const minZ = Math.min(...zs) - 1.5;
  const maxZ = Math.max(...zs) + 1.5;

  return (
    <group>
      {stations.map((station) => (
        <WallPanel key={station.id} station={station} face="job" />
      ))}

      <mesh geometry={geometries.box} material={line} position={[21.6, 0.012, (minZ + maxZ) / 2]} scale={[0.06, 0.02, maxZ - minZ]} />
      {stations.map((station) => (
        <group key={`node-${station.id}`} position={[21.6, 0, station.position[2]]}>
          <mesh geometry={geometries.cylinder} material={node} position={[0, 0.02, 0]} scale={[0.16, 0.03, 0.16]} />
          <mesh geometry={geometries.box} material={line} position={[0.9, 0.012, 0]} scale={[1.8, 0.02, 0.04]} />
          <mesh
            geometry={geometries.plane}
            material={materials.halo}
            position={[0, 0.03, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={[1.1, 1.1, 1]}
          />
        </group>
      ))}
    </group>
  );
};

export default ExperienceRoom;
