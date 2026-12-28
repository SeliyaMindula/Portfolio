import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGame } from "../GameContext";
import { FACE_SIZE } from "../engine/textureLibrary";
import { roomById } from "../world/layout";
import { Console, Floating, GlowFace, Sign, StationGroup, useFocusGlow } from "./parts";

const ACCENT = roomById("contact").accent;

const CvStation = ({ station }) => {
  const { resources } = useGame();
  const { geometries, materials } = resources;
  const [w, h] = FACE_SIZE.cv;
  return (
    <StationGroup station={station}>
      <mesh geometry={geometries.cylinder} material={materials.trim} position={[0, 0.45, 0]} scale={[0.45, 0.9, 0.45]} castShadow />
      <mesh geometry={geometries.plane} material={materials.halo} position={[0, 0.92, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.4, 1.4, 1]} />
      <Floating position={[0, 0, 0]} amplitude={0.05} speed={1.1}>
        <GlowFace id={station.id} faceKey={`face-${station.id}`} size={[w, h]} accent={ACCENT} y={1.75} frame={0.04} />
      </Floating>
    </StationGroup>
  );
};

/** Ring portal back to the classic portfolio. */
const Portal = ({ station }) => {
  const { resources, reducedMotion } = useGame();
  const { geometries } = resources;
  const ring = useMemo(() => resources.accentMaterial(ACCENT, 1), [resources]);
  const inner = useMemo(() => resources.accentMaterial("#fde68a", 0.12), [resources]);
  const spinner = useRef(null);

  useFocusGlow(station.id, (glow) => {
    inner.opacity = 0.12 + glow * 0.25;
  });

  useFrame((state) => {
    if (!reducedMotion && spinner.current) spinner.current.rotation.z = state.clock.elapsedTime * 0.6;
  });

  return (
    <StationGroup station={station}>
      <group position={[0, 1.65, 0]}>
        <mesh geometry={geometries.torus} material={ring} scale={[1.25, 1.25, 1.6]} />
        <group ref={spinner}>
          <mesh geometry={geometries.torus} material={inner} scale={[1.05, 1.05, 4]} rotation={[0, 0, 0.6]} />
        </group>
        <mesh geometry={geometries.cylinder} material={inner} rotation={[Math.PI / 2, 0, 0]} scale={[1.2, 0.02, 1.2]} />
      </group>
      <Sign textureKey="sign-portal" position={[0, 3.35, 0.02]} width={2.4} />
    </StationGroup>
  );
};

const ContactRoom = ({ stations }) => (
  <group>
    {stations.map((station) => {
      if (station.kind === "contact") return <Console key={station.id} station={station} face="contact" />;
      if (station.kind === "cv") return <CvStation key={station.id} station={station} />;
      if (station.kind === "portal") return <Portal key={station.id} station={station} />;
      return null;
    })}
  </group>
);

export default ContactRoom;
