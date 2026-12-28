import React, { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { GameContext } from "./GameContext";
import Environment from "./Environment";
import FirstPersonController from "./FirstPersonController";
import { createResources } from "./engine/materials";
import ContactRoom from "./rooms/ContactRoom";
import EducationRoom from "./rooms/EducationRoom";
import ExperienceRoom from "./rooms/ExperienceRoom";
import ProjectsRoom from "./rooms/ProjectsRoom";
import SkillsRoom from "./rooms/SkillsRoom";
import WelcomeRoom from "./rooms/WelcomeRoom";
import NatureRange from "./rooms/NatureRange";
import RangeGame from "./RangeGame";
import { precompileLightStates } from "./engine/lightStates";
import { DECOR_BOUNDS, EYE_HEIGHT, WALL_BOUNDS, roomById } from "./world/layout";

const ROOM_COMPONENTS = {
  welcome: WelcomeRoom,
  skills: SkillsRoom,
  experience: ExperienceRoom,
  projects: ProjectsRoom,
  education: EducationRoom,
  contact: ContactRoom,
  range: NatureRange,
};

/**
 * Lowers the pixel ratio when the frame rate drops and raises it again
 * when there is headroom, so slower devices stay smooth.
 */
const AdaptiveResolution = ({ range, store }) => {
  const setDpr = useThree((state) => state.setDpr);
  const stats = useRef(null);

  useEffect(() => {
    const max = Math.min(window.devicePixelRatio || 1, range[1]);
    stats.current = { frames: 0, time: 0, dpr: max, max, good: 0 };
    setDpr(max);
    store.set({ dpr: max });
  }, [range, setDpr, store]);

  useFrame((_, delta) => {
    const s = stats.current;
    if (!s || delta > 0.25) return;
    s.frames += 1;
    s.time += delta;
    if (s.time < 1.5) return;
    const fps = s.frames / s.time;
    s.frames = 0;
    s.time = 0;
    if (fps < 45 && s.dpr > range[0]) {
      s.dpr = Math.max(range[0], s.dpr - 0.25);
      s.good = 0;
      setDpr(s.dpr);
    } else if (fps > 57 && s.dpr < s.max) {
      s.good += 1;
      if (s.good >= 3) {
        s.dpr = Math.min(s.max, s.dpr + 0.25);
        s.good = 0;
        setDpr(s.dpr);
      }
    }
    store.set({ fps: Math.round(fps), dpr: s.dpr });
  });

  return null;
};

/** Pre-compiles shaders, renders the static shadow map once, then reports ready. */
const ReadySignal = ({ onReady, store }) => {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    let frame = 0;
    // Compile shaders for both the indoor and outdoor light setups.
    precompileLightStates(gl, scene, camera, Boolean(roomById(store.get().zone)?.outdoor));
    gl.shadowMap.needsUpdate = true;
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => onReady());
    });
    return () => cancelAnimationFrame(frame);
  }, [gl, scene, camera, onReady, store]);
  return null;
};

/** Draw-call counter for `?debug3d` sessions. */
const RenderStats = ({ store }) => {
  const gl = useThree((state) => state.gl);
  const timer = useRef(0);
  useFrame((_, delta) => {
    timer.current += delta;
    if (timer.current < 0.5) return;
    timer.current = 0;
    store.set({ calls: gl.info.render.calls, triangles: gl.info.render.triangles });
  });
  return null;
};

/**
 * Reports a lost WebGL context while the scene is mounted. The listener is
 * removed before R3F tears the renderer down, so a normal exit (which
 * deliberately loses the context) is not reported as an error.
 */
const ContextLossWatcher = ({ onContextLost }) => {
  const gl = useThree((state) => state.gl);
  useEffect(() => {
    const canvas = gl.domElement;
    const onLost = (event) => {
      event.preventDefault();
      onContextLost();
    };
    canvas.addEventListener("webglcontextlost", onLost);
    return () => canvas.removeEventListener("webglcontextlost", onLost);
  }, [gl, onContextLost]);
  return null;
};

/**
 * Keeps a comfortable horizontal field of view on portrait screens, where a
 * fixed vertical FOV would feel like looking through a letterbox.
 */
const ResponsiveFov = () => {
  const camera = useThree((state) => state.camera);
  const aspect = useThree((state) => state.size.width / Math.max(1, state.size.height));
  useEffect(() => {
    const base = 72;
    const minHorizontal = (68 * Math.PI) / 180;
    const vertical = 2 * Math.atan(Math.tan(minHorizontal / 2) / aspect) * (180 / Math.PI);
    camera.fov = Math.min(100, Math.max(base, vertical));
    camera.updateProjectionMatrix();
  }, [camera, aspect]);
  return null;
};

/** Exposes R3F's invalidate so the overlay can request frames in demand mode. */
const InvalidateBridge = ({ invalidateRef }) => {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    invalidateRef.current = invalidate;
  }, [invalidate, invalidateRef]);
  return null;
};

const GameCanvas = ({
  library,
  quality,
  stations,
  store,
  reducedMotion,
  phase,
  phaseRef,
  inputRef,
  playerRef,
  settingsRef,
  invalidateRef,
  sfx,
  debug,
  onReady,
  onContextLost,
}) => {
  const resources = useMemo(() => createResources(library), [library]);
  useEffect(() => () => resources.dispose(), [resources]);

  const context = useMemo(
    () => ({ resources, store, quality, reducedMotion }),
    [resources, store, quality, reducedMotion]
  );
  const colliders = useMemo(
    () => [...WALL_BOUNDS, ...DECOR_BOUNDS, ...stations.map((station) => station.obstacle)],
    [stations]
  );
  const byRoom = useMemo(() => {
    const groups = {};
    stations.forEach((station) => {
      groups[station.room] = groups[station.room] || [];
      groups[station.room].push(station);
    });
    return groups;
  }, [stations]);

  const active = phase === "playing" || phase === "briefing" || phase === "loading";
  const p = playerRef.current;

  return (
    <Canvas
      frameloop={active ? "always" : "demand"}
      dpr={quality.dpr}
      shadows={quality.shadows ? "soft" : false}
      gl={{ antialias: quality.antialias, powerPreference: "high-performance", stencil: false }}
      camera={{ fov: 72, near: 0.12, far: 130, position: [p.x, EYE_HEIGHT, p.z] }}
      onCreated={({ gl }) => {
        gl.toneMappingExposure = 1.05;
      }}
      aria-hidden="true"
    >
      <GameContext.Provider value={context}>
        <Environment />
        {Object.entries(ROOM_COMPONENTS).map(([room, Room]) => (
          <Room key={room} stations={byRoom[room] || []} />
        ))}
        <FirstPersonController
          stations={stations}
          colliders={colliders}
          blockers={WALL_BOUNDS}
          phaseRef={phaseRef}
          inputRef={inputRef}
          playerRef={playerRef}
          settingsRef={settingsRef}
        />
        <RangeGame phaseRef={phaseRef} inputRef={inputRef} sfx={sfx} />
        <AdaptiveResolution range={quality.dpr} store={store} />
        <InvalidateBridge invalidateRef={invalidateRef} />
        <ResponsiveFov />
        <ContextLossWatcher onContextLost={onContextLost} />
        {debug && <RenderStats store={store} />}
        <ReadySignal onReady={onReady} store={store} />
      </GameContext.Provider>
    </Canvas>
  );
};

export default React.memo(GameCanvas);
