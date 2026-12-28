import React, { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, Object3D } from "three";
import { useGame } from "../GameContext";
import { FACE_SIZE } from "../engine/textureLibrary";
import { roomById } from "../world/layout";

/** Many boxes in one draw call. Each box: { cx, cy, cz, sx, sy, sz, ry? }. */
export const InstancedBoxes = ({ boxes, material, colors, castShadow = false, receiveShadow = false }) => {
  const ref = useRef(null);
  const { resources } = useGame();

  useLayoutEffect(() => {
    const mesh = ref.current;
    const dummy = new Object3D();
    const color = new Color();
    boxes.forEach((box, i) => {
      dummy.position.set(box.cx, box.cy, box.cz);
      dummy.rotation.set(0, box.ry || 0, 0);
      dummy.scale.set(box.sx, box.sy, box.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (colors) mesh.setColorAt(i, color.set(colors[i]));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [boxes, colors]);

  return (
    <instancedMesh
      ref={ref}
      args={[resources.geometries.box, material, boxes.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  );
};

/**
 * Animated focus value (0..1) for a station: rises while the player is
 * looking at it. Read inside useFrame, so it never re-renders React.
 */
export const useFocusGlow = (id, apply) => {
  const { store } = useGame();
  const value = useRef(0);
  useFrame((_, delta) => {
    const target = store.get().targetId === id ? 1 : 0;
    const next = value.current + (target - value.current) * Math.min(1, delta * 8);
    if (Math.abs(next - value.current) > 0.0005) {
      value.current = next;
      apply(next);
    }
  });
};

/** Placement wrapper: position on the floor and yaw so local +Z is the front. */
export const StationGroup = ({ station, children }) => (
  <group position={station.position} rotation={[0, station.rotation, 0]}>
    {children}
  </group>
);

/** A textured display face with a glowing frame that brightens on focus. */
export const GlowFace = ({ id, faceKey, size, accent, y, z = 0, tilt = 0, frame = 0.06, transparent = false }) => {
  const { resources } = useGame();
  const [w, h] = size;
  const frameMaterial = useMemo(() => resources.accentMaterial(accent, 0.35), [resources, accent]);
  const haloMaterial = useMemo(() => {
    const material = resources.materials.halo.clone();
    material.color = new Color(accent);
    material.opacity = 0;
    return material;
  }, [resources, accent]);

  useLayoutEffect(() => () => haloMaterial.dispose(), [haloMaterial]);

  useFocusGlow(id, (glow) => {
    frameMaterial.opacity = 0.35 + glow * 0.65;
    haloMaterial.opacity = glow * 0.55;
  });

  return (
    <group position={[0, y, z]} rotation={[tilt, 0, 0]}>
      <mesh
        geometry={resources.geometries.plane}
        material={haloMaterial}
        position={[0, 0, -0.03]}
        scale={[w * 1.5, h * 1.7, 1]}
      />
      <mesh geometry={resources.geometries.plane} material={frameMaterial} position={[0, 0, -0.01]} scale={[w + frame, h + frame, 1]} />
      <mesh
        geometry={resources.geometries.plane}
        material={resources.faceMaterial(faceKey, { transparent })}
        scale={[w, h, 1]}
      />
    </group>
  );
};

/** Wall-mounted information board with a floor light strip beneath it. */
export const WallPanel = ({ station, face, y = 1.75 }) => {
  const { resources } = useGame();
  const accent = roomById(station.room).accent;
  const [w, h] = FACE_SIZE[face];
  const strip = useMemo(() => resources.accentMaterial(accent, 1), [resources, accent]);

  return (
    <StationGroup station={station}>
      <mesh
        geometry={resources.geometries.box}
        material={resources.materials.trim}
        position={[0, y, -0.2]}
        scale={[w + 0.24, h + 0.24, 0.08]}
      />
      <GlowFace id={station.id} faceKey={`face-${station.id}`} size={[w, h]} accent={accent} y={y} z={-0.14} />
      <mesh geometry={resources.geometries.box} material={strip} position={[0, 0.015, 0]} scale={[w, 0.03, 0.08]} />
      <mesh
        geometry={resources.geometries.plane}
        material={resources.materials.halo}
        position={[0, 0.02, 0.05]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[w * 1.2, 1.2, 1]}
      />
    </StationGroup>
  );
};

/** Sloped console with a screen on top (welcome desk, contact terminal). */
export const Console = ({ station, face }) => {
  const { resources } = useGame();
  const accent = roomById(station.room).accent;
  const [w, h] = FACE_SIZE[face];
  const { width, depth } = station.size;
  const strip = useMemo(() => resources.accentMaterial(accent, 1), [resources, accent]);

  return (
    <StationGroup station={station}>
      <mesh
        geometry={resources.geometries.box}
        material={resources.materials.desk}
        position={[0, 0.45, 0]}
        scale={[width, 0.9, depth]}
        castShadow
        receiveShadow
      />
      <mesh geometry={resources.geometries.box} material={strip} position={[0, 0.9, depth / 2 - 0.02]} scale={[width, 0.025, 0.03]} />
      <mesh geometry={resources.geometries.box} material={strip} position={[0, 0.06, depth / 2 + 0.01]} scale={[width * 0.96, 0.02, 0.02]} />
      <mesh
        geometry={resources.geometries.box}
        material={resources.materials.trim}
        position={[0, 1.38, -0.12]}
        rotation={[-0.32, 0, 0]}
        scale={[w + 0.12, h + 0.12, 0.06]}
        castShadow
      />
      <GlowFace id={station.id} faceKey={`face-${station.id}`} size={[w, h]} accent={accent} y={1.38} z={-0.08} tilt={-0.32} />
    </StationGroup>
  );
};

/** Floating, gently bobbing group (disabled for reduced motion). */
export const Floating = ({ children, speed = 1, amplitude = 0.08, spin = 0, offset = 0, ...props }) => {
  const ref = useRef(null);
  const { reducedMotion } = useGame();
  useFrame((state) => {
    if (reducedMotion || !ref.current) return;
    const t = state.clock.elapsedTime * speed + offset;
    ref.current.position.y = Math.sin(t) * amplitude;
    if (spin) ref.current.rotation.y = t * spin;
  });
  return (
    <group {...props}>
      <group ref={ref}>{children}</group>
    </group>
  );
};

/** Sign hanging over a doorway or above an object. */
export const Sign = ({ textureKey, position, rotation = 0, width = FACE_SIZE.sign[0] }) => {
  const { resources } = useGame();
  const [w, h] = FACE_SIZE.sign;
  const scale = width / w;
  return (
    <mesh
      geometry={resources.geometries.plane}
      material={resources.faceMaterial(textureKey, { transparent: true })}
      position={position}
      rotation={[0, rotation, 0]}
      scale={[w * scale, h * scale, 1]}
    />
  );
};

