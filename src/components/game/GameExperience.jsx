import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PROFILE } from "../../data/portfolio";
import CV from "../../assets/SeliyaCV.pdf";
import { usePortfolioMode } from "../../context/PortfolioModeContext";
import { HALL, PLAYER_SPAWN, buildInteractables } from "./interactables";

const EYE_HEIGHT = 1.6;
const PLAYER_RADIUS = 0.38;

const blocked = (x, z, obstacles) => {
  if (x - PLAYER_RADIUS < HALL.minX || x + PLAYER_RADIUS > HALL.maxX) return true;
  if (z - PLAYER_RADIUS < HALL.minZ || z + PLAYER_RADIUS > HALL.maxZ) return true;
  return obstacles.some(
    (box) => x + PLAYER_RADIUS > box.minX && x - PLAYER_RADIUS < box.maxX && z + PLAYER_RADIUS > box.minZ && z - PLAYER_RADIUS < box.maxZ
  );
};

const Player = ({ paused, obstacles, targets, inputRef, nearestRef, ignoreUnlock }) => {
  const { camera, gl } = useThree();
  const keys = useRef({});
  const yaw = useRef(0);
  const pitch = useRef(0);

  useEffect(() => {
    camera.position.set(PLAYER_SPAWN.x, EYE_HEIGHT, PLAYER_SPAWN.z);
    camera.rotation.order = "YXZ";
  }, [camera]);

  useEffect(() => {
    const down = (event) => {
      keys.current[event.code] = true;
    };
    const up = (event) => {
      keys.current[event.code] = false;
    };
    const look = (event) => {
      if (document.pointerLockElement !== gl.domElement) return;
      yaw.current -= event.movementX * 0.0022;
      pitch.current = Math.max(-1.15, Math.min(1.15, pitch.current - event.movementY * 0.0022));
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("mousemove", look);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("mousemove", look);
    };
  }, [gl]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const look = inputRef.current;
    if (look.lookX || look.lookY) {
      yaw.current -= look.lookX * 0.005;
      pitch.current = Math.max(-1.15, Math.min(1.15, pitch.current - look.lookY * 0.005));
      look.lookX = 0;
      look.lookY = 0;
    }

    camera.rotation.order = "YXZ";
    camera.rotation.y = yaw.current;
    camera.rotation.x = pitch.current;

    if (!paused) {
      let forward = 0;
      let strafe = 0;
      if (keys.current.KeyW || keys.current.ArrowUp) forward += 1;
      if (keys.current.KeyS || keys.current.ArrowDown) forward -= 1;
      if (keys.current.KeyD || keys.current.ArrowRight) strafe += 1;
      if (keys.current.KeyA || keys.current.ArrowLeft) strafe -= 1;
      forward += look.y || 0;
      strafe += look.x || 0;
      const mag = Math.hypot(forward, strafe);
      if (mag > 1) {
        forward /= mag;
        strafe /= mag;
      }
      const sprint = keys.current.ShiftLeft || keys.current.ShiftRight;
      const speed = (sprint ? 6.4 : 3.3) * dt;
      const previous = camera.position.clone();
      if (forward) camera.translateZ(-forward * speed);
      if (strafe) camera.translateX(strafe * speed);
      camera.position.y = EYE_HEIGHT;
      if (blocked(camera.position.x, camera.position.z, obstacles)) {
        camera.position.copy(previous);
        camera.position.y = EYE_HEIGHT;
      }
    } else {
      camera.position.y = EYE_HEIGHT;
    }

    const forwardDir = { x: Math.sin(yaw.current), z: -Math.cos(yaw.current) };
    let best = null;
    let bestDist = 2.6;
    targets.forEach((item) => {
      const dx = item.position[0] - camera.position.x;
      const dz = item.position[2] - camera.position.z;
      const dist = Math.hypot(dx, dz);
      const facing = dx * forwardDir.x + dz * forwardDir.z;
      if (dist < bestDist && facing > 0.35) {
        best = item;
        bestDist = dist;
      }
    });
    nearestRef.current = best;
    ignoreUnlock.current = false;
  });

  return null;
};

const Station = ({ item }) => (
  <group position={item.position}>
    <mesh position={[0, 0, 0]}>
      <boxGeometry args={[1.15, 1.7, 0.08]} />
      <meshStandardMaterial color="#12182b" metalness={0.45} roughness={0.25} emissive="#312e81" emissiveIntensity={0.35} />
    </mesh>
    <mesh position={[0, 0, 0.05]}>
      <planeGeometry args={[0.95, 1.35]} />
      <meshBasicMaterial color="#818cf8" transparent opacity={0.18} />
    </mesh>
  </group>
);

const Hall = () => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -42]}>
      <planeGeometry args={[12, 110]} />
      <meshStandardMaterial color="#0c101c" metalness={0.2} roughness={0.85} />
    </mesh>
    <mesh position={[0, 4.1, -42]}>
      <boxGeometry args={[12, 0.12, 110]} />
      <meshStandardMaterial color="#090d16" />
    </mesh>
    <mesh position={[-6, 2, -42]}>
      <boxGeometry args={[0.2, 4.2, 110]} />
      <meshStandardMaterial color="#141a2b" metalness={0.3} roughness={0.6} />
    </mesh>
    <mesh position={[6, 2, -42]}>
      <boxGeometry args={[0.2, 4.2, 110]} />
      <meshStandardMaterial color="#141a2b" metalness={0.3} roughness={0.6} />
    </mesh>
    {[-10, -30, -50, -70, -88].map((z) => (
      <mesh key={z} position={[0, 3.85, z]}>
        <boxGeometry args={[7, 0.06, 0.18]} />
        <meshStandardMaterial color="#818cf8" emissive="#6366f1" emissiveIntensity={1.4} />
      </mesh>
    ))}
  </group>
);

const Scene = ({ paused, obstacles, targets, inputRef, nearestRef }) => (
  <>
    <color attach="background" args={["#070b14"]} />
    <fog attach="fog" args={["#070b14", 8, 28]} />
    <ambientLight intensity={0.35} />
    <hemisphereLight args={["#c7d2fe", "#0f172a", 0.45]} />
    <pointLight position={[0, 3.2, 4]} intensity={1.1} color="#818cf8" distance={16} />
    <pointLight position={[0, 3.2, -40]} intensity={0.8} color="#8b5cf6" distance={18} />
    <pointLight position={[0, 3.2, -80]} intensity={0.8} color="#6366f1" distance={16} />
    <Hall />
    {targets.map((item) => (
      <Station key={item.id} item={item} />
    ))}
    <Player paused={paused} obstacles={obstacles} targets={targets} inputRef={inputRef} nearestRef={nearestRef} ignoreUnlock={{ current: false }} />
  </>
);

const InfoPanel = ({ item, onClose }) => {
  if (!item) return null;
  const { body } = item;
  return (
    <div className="absolute inset-x-0 bottom-0 z-20 mx-auto w-full max-w-xl p-4 md:bottom-8">
      <div className="rounded-2xl border border-indigo-400/30 bg-[#0b1020]/95 p-5 text-slate-100 shadow-2xl backdrop-blur-md">
        <p className="text-xs uppercase tracking-[0.2em] text-indigo-300">{body.kicker || item.zone}</p>
        <h2 className="mt-1 text-xl font-semibold">{item.title}</h2>
        {body.text && <p className="mt-3 text-sm leading-relaxed text-slate-300">{body.text}</p>}
        {body.lines && (
          <ul className="mt-3 space-y-1 text-sm text-slate-300">
            {body.lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}
        {body.tags && (
          <div className="mt-3 flex flex-wrap gap-2">
            {body.tags.map((tag) => (
              <span key={tag} className="rounded-full bg-indigo-400/10 px-2 py-0.5 text-xs text-indigo-200">
                {tag}
              </span>
            ))}
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-3">
          {body.href && (
            <a href={body.href} target="_blank" rel="noreferrer" className="text-sm font-medium text-indigo-300 underline">
              Open link
            </a>
          )}
          {item.id === "contact" && (
            <a href={CV} download className="text-sm font-medium text-indigo-300 underline">
              Download CV
            </a>
          )}
          {body.links &&
            body.links.map((link) => (
              <a key={link.href} href={link.href} target={link.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="text-sm text-slate-300 underline">
                {link.label}: {link.value}
              </a>
            ))}
          <button type="button" onClick={onClose} className="ml-auto text-sm text-slate-400">
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

const GameExperience = () => {
  const { enterClassic } = usePortfolioMode();
  const targets = useMemo(() => buildInteractables(), []);
  const obstacles = useMemo(() => targets.map((item) => item.obstacle), [targets]);
  const inputRef = useRef({ x: 0, y: 0, lookX: 0, lookY: 0 });
  const nearestRef = useRef(null);
  const ignoreUnlock = useRef(false);
  const [phase, setPhase] = useState("briefing");
  const [active, setActive] = useState(null);
  const [hint, setHint] = useState("");
  const [mobile, setMobile] = useState(false);
  const lookOrigin = useRef(null);

  useEffect(() => {
    const query = window.matchMedia("(pointer: coarse)");
    const update = () => setMobile(query.matches || window.innerWidth < 768);
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      const near = nearestRef.current;
      setHint(phase === "playing" && near ? near.hint : "");
    }, 120);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.code === "KeyE" && phase === "playing" && nearestRef.current) {
        ignoreUnlock.current = true;
        document.exitPointerLock?.();
        setActive(nearestRef.current);
        setPhase("reading");
      }
    };
    const onLock = () => {
      if (ignoreUnlock.current) {
        ignoreUnlock.current = false;
        return;
      }
      if (!document.pointerLockElement && phase === "playing" && !mobile) {
        setPhase("paused");
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerlockchange", onLock);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerlockchange", onLock);
    };
  }, [phase, mobile]);

  const enterPlay = () => {
    setPhase("playing");
    const canvas = document.querySelector("[data-game-canvas] canvas");
    if (!mobile && canvas) canvas.requestPointerLock?.();
  };

  const paused = phase !== "playing";

  return (
    <div className="fixed inset-0 z-[80] bg-[#070b14] text-slate-100">
      <div className="absolute inset-0" data-game-canvas>
        <Canvas
          dpr={[1, 1.5]}
          camera={{ fov: 68, near: 0.1, far: 80, position: [PLAYER_SPAWN.x, EYE_HEIGHT, PLAYER_SPAWN.z] }}
          gl={{ antialias: false, powerPreference: "high-performance" }}
          onPointerDown={() => {
            if (phase === "playing" && !mobile) {
              const canvas = document.querySelector("[data-game-canvas] canvas");
              canvas?.requestPointerLock?.();
            }
          }}
        >
          <Suspense fallback={null}>
            <Scene paused={paused} obstacles={obstacles} targets={targets} inputRef={inputRef} nearestRef={nearestRef} />
          </Suspense>
        </Canvas>
      </div>

      {phase === "playing" && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/80" />
      )}

      <div className="pointer-events-none absolute left-4 top-4 text-xs uppercase tracking-[0.18em] text-indigo-200/80">
        {PROFILE.title}
      </div>
      <button type="button" onClick={enterClassic} className="absolute right-4 top-4 z-30 rounded-full border border-white/20 px-3 py-1.5 text-xs">
        Classic portfolio
      </button>

      {hint && phase === "playing" && (
        <p className="pointer-events-none absolute bottom-24 left-1/2 -translate-x-1/2 rounded-full bg-black/50 px-4 py-2 text-sm">
          {mobile ? hint.replace("Press E", "Tap Interact") : hint}
        </p>
      )}

      {phase === "briefing" && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#070b14]/80 p-6">
          <div className="max-w-md rounded-2xl border border-white/10 bg-[#0b1020] p-6">
            <p className="text-xs uppercase tracking-[0.2em] text-indigo-300">Workspace</p>
            <h1 className="mt-2 text-2xl font-semibold">How to explore</h1>
            <ul className="mt-4 space-y-1 text-sm text-slate-300">
              <li>W A S D — move. Mouse — look.</li>
              <li>Shift — sprint. E — interact. Esc — pause.</li>
              <li>On a phone, use the joystick, drag to look, and tap Interact.</li>
            </ul>
            <button type="button" onClick={enterPlay} className="mt-6 rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-white">
              Enter workspace
            </button>
          </div>
        </div>
      )}

      {phase === "paused" && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-6">
          <div className="rounded-2xl border border-white/10 bg-[#0b1020] p-6 text-center">
            <h2 className="text-xl font-semibold">Paused</h2>
            <div className="mt-4 flex justify-center gap-3">
              <button type="button" onClick={enterPlay} className="rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold">
                Resume
              </button>
              <button type="button" onClick={enterClassic} className="rounded-xl border border-white/20 px-4 py-2 text-sm">
                Exit to classic
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === "reading" && (
        <InfoPanel
          item={active}
          onClose={() => {
            setActive(null);
            setPhase("playing");
          }}
        />
      )}

      {mobile && phase === "playing" && (
        <MobileControls
          inputRef={inputRef}
          lookOrigin={lookOrigin}
          onInteract={() => {
            if (nearestRef.current) {
              setActive(nearestRef.current);
              setPhase("reading");
            }
          }}
        />
      )}
    </div>
  );
};

const MobileControls = ({ inputRef, lookOrigin, onInteract }) => (
  <>
    <div
      className="absolute bottom-6 left-6 z-30 h-28 w-28 rounded-full border border-white/20 bg-white/5"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        const rect = event.currentTarget.getBoundingClientRect();
        const x = (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
        const y = -((event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2));
        inputRef.current.x = Math.max(-1, Math.min(1, x));
        inputRef.current.y = Math.max(-1, Math.min(1, y));
      }}
      onPointerMove={(event) => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
        const rect = event.currentTarget.getBoundingClientRect();
        inputRef.current.x = Math.max(-1, Math.min(1, (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2)));
        inputRef.current.y = Math.max(-1, Math.min(1, -((event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2))));
      }}
      onPointerUp={() => {
        inputRef.current.x = 0;
        inputRef.current.y = 0;
      }}
    />
    <div
      className="absolute inset-0 z-10"
      onPointerDown={(event) => {
        if (event.target !== event.currentTarget) return;
        lookOrigin.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
      }}
      onPointerMove={(event) => {
        if (!lookOrigin.current || lookOrigin.current.id !== event.pointerId) return;
        inputRef.current.lookX += event.movementX || event.clientX - lookOrigin.current.x;
        inputRef.current.lookY += event.movementY || event.clientY - lookOrigin.current.y;
        lookOrigin.current.x = event.clientX;
        lookOrigin.current.y = event.clientY;
      }}
      onPointerUp={() => {
        lookOrigin.current = null;
      }}
    />
    <button type="button" onClick={onInteract} className="absolute bottom-8 right-6 z-30 rounded-full bg-indigo-500 px-5 py-3 text-sm font-semibold">
      Interact
    </button>
  </>
);

export default GameExperience;
