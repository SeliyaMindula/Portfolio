import React, { useMemo } from "react";
import { ABOUT_STATS } from "../../../data/portfolio";
import { useGame } from "../GameContext";
import { FACE_SIZE } from "../engine/textureLibrary";
import { WELCOME_FINS, roomById } from "../world/layout";
import { Console, Floating, GlowFace, StationGroup } from "./parts";

const ACCENT = roomById("welcome").accent;

const Directory = ({ station }) => {
  const { resources } = useGame();
  const [w, h] = FACE_SIZE.directory;
  return (
    <StationGroup station={station}>
      <mesh
        geometry={resources.geometries.box}
        material={resources.materials.trim}
        position={[0, 1.2, -0.08]}
        scale={[w + 0.2, 2.4, 0.18]}
        castShadow
      />
      <GlowFace id={station.id} faceKey={`face-${station.id}`} size={[w, h]} accent={ACCENT} y={1.35} z={0.02} />
    </StationGroup>
  );
};

/** Name hologram, about stats and welcome board around the reception desk. */
const WelcomeRoom = ({ stations }) => {
  const { resources } = useGame();
  const { geometries, materials } = resources;
  const desk = stations.find((station) => station.kind === "welcome");
  const directory = stations.find((station) => station.kind === "directory");
  const ring = useMemo(() => resources.accentMaterial(ACCENT, 0.55), [resources]);
  const [statW, statH] = FACE_SIZE.stat;
  const [boardW, boardH] = FACE_SIZE.welcomeBoard;
  const statX = ABOUT_STATS.map((_, i) => -6.1 + i * (statW + 0.25));

  return (
    <group>
      {desk && <Console station={desk} face="welcome" />}
      {directory && <Directory station={directory} />}

      {/* Floating name hologram above the desk. */}
      <Floating position={[0, 3.62, -1.6]} amplitude={0.04} speed={0.8}>
        <mesh
          geometry={geometries.plane}
          material={resources.faceMaterial("hologram", { transparent: true })}
          scale={[4.6, 1.15, 1]}
        />
      </Floating>

      {/* Emitter ring on the floor around the desk. */}
      <mesh geometry={geometries.torus} material={ring} position={[0, 0.02, -1.2]} rotation={[Math.PI / 2, 0, 0]} scale={[2.2, 2.2, 1]} />
      <mesh
        geometry={geometries.plane}
        material={materials.halo}
        position={[0, 0.03, -1.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[5, 5, 1]}
      />

      {/* About stats on the north wall, left of the Projects doorway. */}
      {ABOUT_STATS.map((stat, index) => (
        <group key={stat.title} position={[statX[index], 0, -7.76]}>
          <GlowFace
            id={`stat-${index}`}
            faceKey={`stat-${index}`}
            size={[statW, statH]}
            accent={ACCENT}
            y={1.75}
          />
        </group>
      ))}

      {/* Welcome board, right of the Projects doorway. */}
      <group position={[4.55, 0, -7.76]}>
        <GlowFace id="welcome-board" faceKey="welcomeBoard" size={[boardW, boardH]} accent={ACCENT} y={1.8} />
      </group>

      {/* Glass fins framing the atrium. */}
      {WELCOME_FINS.map(([x, z, yaw]) => (
        <group key={`${x}:${z}`} position={[x, 0, z]} rotation={[0, yaw, 0]}>
          <mesh geometry={geometries.box} material={materials.glass} position={[0, 1.6, 0]} scale={[0.04, 3.2, 1.6]} />
          <mesh geometry={geometries.box} material={materials.neon} position={[0, 3.22, 0]} scale={[0.05, 0.03, 1.6]} />
        </group>
      ))}
    </group>
  );
};

export default WelcomeRoom;
