import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePortfolioMode } from "../../context/PortfolioModeContext";
import GameCanvas from "./GameCanvas";
import { QUALITY_PRESETS, detectQuality, isTouchDevice } from "./engine/quality";
import { createAudio } from "./engine/audio";
import { ROUND_SECONDS, readBest } from "./engine/range";
import { createStore, useStoreValue } from "./engine/store";
import { buildTextureLibrary } from "./engine/textureLibrary";
import BriefingScreen from "./ui/BriefingScreen";
import GameHUD from "./ui/GameHUD";
import InteractionPanel from "./ui/InteractionPanel";
import LoadingScreen from "./ui/LoadingScreen";
import MobileControls from "./ui/MobileControls";
import PauseMenu from "./ui/PauseMenu";
import { SPAWN, roomById } from "./world/layout";
import { SHOOTING_MARK, WATERFALL } from "./world/nature";
import { CONTACT_LINKS, STATIONS } from "./world/stations";

const SETTINGS_KEY = "portfolio3d.settings";
const DEFAULT_SETTINGS = { sensitivity: 1, invertY: false, minimap: true, sound: true, quality: null };

const RANGE_RESET = {
  rangeScore: 0,
  rangeHits: 0,
  rangeShots: 0,
  rangeCombo: 1,
  rangeTime: ROUND_SECONDS,
  rangeCountdown: 3,
  rangeBestNew: false,
};

const readSettings = () => {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(window.localStorage.getItem(SETTINGS_KEY) || "{}") };
  } catch (error) {
    return DEFAULT_SETTINGS;
  }
};

const writeSettings = (settings) => {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (error) {
    // Storage can be unavailable (private mode); settings then last for the session only.
  }
};

const usePrefersReducedMotion = () => {
  const [reduced, setReduced] = useState(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || false);
  useEffect(() => {
    const query = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!query) return undefined;
    const update = () => setReduced(query.matches);
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);
  return reduced;
};

/**
 * 3D mode root. Phases: loading → briefing → playing ⇄ (paused | reading).
 * Loaded lazily, so none of this code or three.js is downloaded until the
 * visitor chooses to explore in 3D.
 */
const GameExperience = () => {
  const { enterClassic } = usePortfolioMode();
  const reducedMotion = usePrefersReducedMotion();
  const touch = useMemo(() => isTouchDevice(), []);
  const debug = useMemo(() => /debug3d/.test(window.location.search + window.location.hash), []);

  const [settings, setSettings] = useState(readSettings);
  const qualityId = settings.quality && QUALITY_PRESETS[settings.quality] ? settings.quality : detectQuality();
  const quality = QUALITY_PRESETS[qualityId];

  const [phase, setPhase] = useState("loading");
  const [progress, setProgress] = useState(0);
  const [library, setLibrary] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState("");

  const store = useMemo(
    () =>
      createStore({
        targetId: null,
        zone: "welcome",
        fps: 0,
        calls: 0,
        triangles: 0,
        dpr: 1,
        // Waterfall Range mini game
        rangeStatus: "idle",
        rangeBest: readBest(),
        rangeHitTick: 0,
        rangeLastPoints: 0,
        ...RANGE_RESET,
      }),
    []
  );
  const phaseRef = useRef(phase);
  const playerRef = useRef({ x: SPAWN.x, z: SPAWN.z, yaw: SPAWN.yaw, pitch: 0, teleport: null });
  const inputRef = useRef({ moveX: 0, moveY: 0, lookX: 0, lookY: 0, sprint: false, fire: 0 });
  const audio = useMemo(() => createAudio(), []);
  const rangeStatus = useStoreValue(store, (s) => s.rangeStatus);
  const settingsRef = useRef(settings);
  const invalidateRef = useRef(() => {});
  const canvasWrapRef = useRef(null);
  const expectUnlock = useRef(false);
  const hasPlayed = useRef(false);

  phaseRef.current = phase;
  settingsRef.current = settings;

  // `?debug3d` only: expose internals for automated browser tests.
  useEffect(() => {
    if (!debug) return undefined;
    window.__portfolio3d = { store, player: playerRef.current, input: inputRef.current };
    return () => {
      delete window.__portfolio3d;
    };
  }, [debug, store]);

  // Paint textures (with real progress), then mount the canvas.
  useEffect(() => {
    let cancelled = false;
    setLibrary(null);
    setPhase("loading");
    setProgress(0);
    buildTextureLibrary(STATIONS, quality, (value) => !cancelled && setProgress(value * 0.85), () => cancelled)
      .then((lib) => {
        if (!cancelled && lib) setLibrary(lib);
      })
      .catch(() => !cancelled && setError("The 3D workspace could not be prepared on this device."));
    return () => {
      cancelled = true;
    };
  }, [quality]);

  useEffect(() => () => library?.dispose(), [library]);

  const onReady = useCallback(() => {
    setProgress(1);
    setPhase(hasPlayed.current ? "paused" : "briefing");
  }, []);

  const onContextLost = useCallback(() => {
    setError("The graphics context was lost. Your device may be low on memory.");
  }, []);

  const canvasElement = () => canvasWrapRef.current?.querySelector("canvas");

  const lockPointer = useCallback(() => {
    if (touch) return;
    const canvas = canvasWrapRef.current?.querySelector("canvas");
    try {
      const request = canvas?.requestPointerLock?.();
      if (request && typeof request.catch === "function") request.catch(() => setLocked(false));
    } catch (err) {
      setLocked(false);
    }
  }, [touch]);

  const unlockPointer = () => {
    if (document.pointerLockElement) {
      expectUnlock.current = true;
      document.exitPointerLock?.();
    }
  };

  const play = useCallback(() => {
    hasPlayed.current = true;
    setPhase("playing");
    lockPointer();
    audio.unlock();
  }, [lockPointer, audio]);

  useEffect(() => audio.setEnabled(settings.sound), [audio, settings.sound]);
  useEffect(() => () => audio.dispose(), [audio]);

  const pause = () => {
    unlockPointer();
    setPhase("paused");
  };

  const exitToClassic = () => {
    unlockPointer();
    enterClassic();
  };

  const travel = (roomId) => {
    const room = roomById(roomId);
    if (!room) return;
    playerRef.current.teleport = { ...room.entry };
    store.set({ zone: roomId, targetId: null });
    setActiveId(null);
    invalidateRef.current();
    play();
  };

  const roundActive = () => ["countdown", "running"].includes(store.get().rangeStatus);

  const startRange = () => {
    store.set({ ...RANGE_RESET, rangeStatus: "countdown" });
    // Step onto the shooting mark so the console does not block the view.
    playerRef.current.teleport = { ...SHOOTING_MARK };
    setActiveId(null);
    play();
  };

  const fire = () => {
    if (phaseRef.current === "playing" && store.get().rangeStatus === "running") inputRef.current.fire += 1;
  };

  const openStation = (station) => {
    if (!station) return;
    if (station.kind === "range" && roundActive()) return;
    if (station.kind === "portal") {
      exitToClassic();
      return;
    }
    unlockPointer();
    inputRef.current.moveX = 0;
    inputRef.current.moveY = 0;
    setActiveId(station.id);
    setPhase("reading");
  };

  const closePanel = () => {
    if (store.get().rangeStatus === "finished") store.set({ rangeStatus: "idle" });
    setActiveId(null);
    play();
  };

  // When a round ends, show the results panel.
  useEffect(() => {
    if (rangeStatus !== "finished") return;
    audio.end();
    if (document.pointerLockElement) {
      expectUnlock.current = true;
      document.exitPointerLock?.();
    }
    setActiveId("range");
    setPhase("reading");
  }, [rangeStatus, audio]);

  // Waterfall ambience: louder the closer the visitor is to the falls.
  useEffect(() => {
    const id = window.setInterval(() => {
      const p = playerRef.current;
      const outdoors = roomById(store.get().zone)?.outdoor;
      const active = phaseRef.current === "playing" || phaseRef.current === "reading";
      const dist = Math.hypot(p.x - WATERFALL.x, p.z - WATERFALL.z);
      audio.setWaterfall(active && outdoors ? 1 - dist / 26 : 0);
    }, 200);
    return () => window.clearInterval(id);
  }, [audio, store]);

  const updateSettings = (patch) => {
    setSettings((current) => {
      const next = { ...current, ...patch };
      writeSettings(next);
      return next;
    });
  };

  // Pointer lock bookkeeping: losing the lock while playing means Esc → pause.
  useEffect(() => {
    const onChange = () => {
      const isLocked = Boolean(document.pointerLockElement);
      setLocked(isLocked);
      if (isLocked) return;
      if (expectUnlock.current) {
        expectUnlock.current = false;
        return;
      }
      if (phaseRef.current === "playing") setPhase("paused");
    };
    const onError = () => setLocked(false);
    const onVisibility = () => {
      if (document.hidden && phaseRef.current === "playing") setPhase("paused");
    };
    document.addEventListener("pointerlockchange", onChange);
    document.addEventListener("pointerlockerror", onError);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("pointerlockchange", onChange);
      document.removeEventListener("pointerlockerror", onError);
      document.removeEventListener("visibilitychange", onVisibility);
      if (document.pointerLockElement) document.exitPointerLock?.();
    };
  }, []);

  // Global shortcuts. Uses the latest handlers via a ref to avoid re-binding each render.
  const handlers = useRef({});
  handlers.current = { openStation, closePanel, pause, play, fire };
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.repeat) return;
      const current = phaseRef.current;
      const h = handlers.current;
      if (event.code === "KeyF" || event.code === "Space") {
        h.fire();
      } else if (event.code === "KeyE") {
        if (current === "playing") {
          const target = STATIONS.find((station) => station.id === store.get().targetId);
          if (target) h.openStation(target);
        } else if (current === "reading") {
          h.closePanel();
        }
      } else if (event.code === "Escape") {
        if (current === "reading") h.closePanel();
        else if (current === "playing") h.pause();
      } else if (event.code === "KeyM") {
        if (current === "playing") h.pause();
        else if (current === "paused") h.play();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [store]);

  // Invalidate after state changes so demand-mode frames show the latest scene.
  useEffect(() => {
    invalidateRef.current();
  }, [phase]);

  const active = STATIONS.find((station) => station.id === activeId);
  const siblings = active ? STATIONS.filter((station) => station.room === active.room && station.kind === active.kind) : [];
  const showHud = phase === "playing" || phase === "reading" || phase === "paused";

  return (
    <div
      className="fixed inset-0 z-[80] overflow-hidden bg-[#04060c] text-slate-100 select-none"
      role="application"
      aria-label="3D portfolio workspace"
    >
      <div
        ref={canvasWrapRef}
        className="absolute inset-0"
        onClick={() => {
          if (phaseRef.current === "playing" && !document.pointerLockElement && canvasElement()) lockPointer();
        }}
        onMouseDown={(event) => {
          if (event.button === 0) fire();
        }}
      >
        {library && !error && (
          <GameCanvas
            key={qualityId}
            library={library}
            quality={quality}
            stations={STATIONS}
            store={store}
            reducedMotion={reducedMotion}
            phase={phase}
            phaseRef={phaseRef}
            inputRef={inputRef}
            playerRef={playerRef}
            settingsRef={settingsRef}
            invalidateRef={invalidateRef}
            sfx={audio}
            debug={debug}
            onReady={onReady}
            onContextLost={onContextLost}
          />
        )}
      </div>

      {showHud && (
        <GameHUD
          store={store}
          stations={STATIONS}
          playerRef={playerRef}
          touch={touch}
          showMinimap={settings.minimap}
          locked={locked}
          phase={phase}
          debug={debug}
          onMenu={() => (phase === "paused" ? play() : pause())}
          onExit={exitToClassic}
        />
      )}

      {touch && phase === "playing" && (
        <MobileControls
          inputRef={inputRef}
          store={store}
          onFire={fire}
          onInteract={() => openStation(STATIONS.find((station) => station.id === store.get().targetId))}
        />
      )}

      {phase === "loading" && !error && (
        <LoadingScreen
          progress={progress}
          label={progress < 0.85 ? "Building the workspace" : "Compiling shaders"}
          onCancel={exitToClassic}
        />
      )}

      {phase === "briefing" && <BriefingScreen touch={touch} onStart={play} onClassic={exitToClassic} />}

      {phase === "paused" && (
        <PauseMenu
          zone={store.get().zone}
          settings={settings}
          qualityId={qualityId}
          onResume={play}
          onTravel={travel}
          onSettings={updateSettings}
          onQuality={(id) => updateSettings({ quality: id })}
          onExit={exitToClassic}
        />
      )}

      {phase === "reading" && active && (
        <InteractionPanel
          station={active}
          siblings={siblings}
          contactLinks={CONTACT_LINKS}
          onSelect={(station) => setActiveId(station.id)}
          onClose={closePanel}
          onTravel={travel}
          onClassic={exitToClassic}
          onStartRange={startRange}
          store={store}
          touch={touch}
        />
      )}

      {error && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#04060c] p-6" role="alert">
          <div className="max-w-md text-center">
            <h2 className="text-xl font-semibold">3D mode is unavailable</h2>
            <p className="mt-2 text-sm text-slate-400">{error} Everything is still available in the classic portfolio.</p>
            <button
              type="button"
              onClick={exitToClassic}
              className="mt-6 rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white"
            >
              Open the classic portfolio
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default GameExperience;
