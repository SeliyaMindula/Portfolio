import React, { useEffect, useRef } from "react";
import { useStoreValue } from "../engine/store";
import { ROOMS, WALLS, WORLD, roomById } from "../world/layout";

const MAP_SCALE = 3.4; // pixels per metre

/** Top-down map of the rooms, stations and the player, redrawn ~10×/s. */
const Minimap = ({ playerRef, stations, store, compact }) => {
  const canvasRef = useRef(null);
  const scale = compact ? MAP_SCALE * 0.72 : MAP_SCALE;
  const width = Math.round((WORLD.maxX - WORLD.minX) * scale);
  const height = Math.round((WORLD.maxZ - WORLD.minZ) * scale);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;
    ctx.scale(ratio, ratio);
    const toX = (x) => (x - WORLD.minX) * scale;
    const toY = (z) => (z - WORLD.minZ) * scale;

    const draw = () => {
      const p = playerRef.current;
      const { targetId, zone } = store.get();
      ctx.clearRect(0, 0, width, height);

      ROOMS.forEach((room) => {
        ctx.fillStyle = room.id === zone ? `${room.accent}40` : `${room.accent}14`;
        ctx.fillRect(toX(room.minX), toY(room.minZ), (room.maxX - room.minX) * scale, (room.maxZ - room.minZ) * scale);
      });

      ctx.fillStyle = "rgba(203, 213, 225, 0.75)";
      WALLS.solid.forEach((wall) => {
        ctx.fillRect(toX(wall.cx - wall.sx / 2), toY(wall.cz - wall.sz / 2), Math.max(1, wall.sx * scale), Math.max(1, wall.sz * scale));
      });

      stations.forEach((station) => {
        const accent = roomById(station.room).accent;
        ctx.fillStyle = station.id === targetId ? "#ffffff" : accent;
        ctx.beginPath();
        ctx.arc(toX(station.position[0]), toY(station.position[2]), station.id === targetId ? 3 : 2, 0, Math.PI * 2);
        ctx.fill();
      });

      // Player arrow.
      const px = toX(p.x);
      const py = toY(p.z);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-p.yaw);
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(4.5, 5);
      ctx.lineTo(0, 2.5);
      ctx.lineTo(-4.5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    draw();
    const id = window.setInterval(draw, 100);
    return () => window.clearInterval(id);
  }, [playerRef, stations, store, width, height, scale]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height }}
      className="rounded-xl border border-white/10 bg-[#04060c]/70 backdrop-blur-sm"
      aria-hidden="true"
    />
  );
};

const DebugStats = ({ store }) => {
  const fps = useStoreValue(store, (s) => s.fps);
  const calls = useStoreValue(store, (s) => s.calls);
  const triangles = useStoreValue(store, (s) => s.triangles);
  const dpr = useStoreValue(store, (s) => s.dpr);
  return (
    <p data-testid="debug-stats" className="rounded-lg bg-black/60 px-2 py-1 font-mono text-[11px] text-emerald-300">
      {fps} fps · {calls} calls · {triangles} tris · dpr {dpr}
    </p>
  );
};

/** Countdown, timer, score and combo for the Waterfall Range round. */
const RangeHUD = ({ store }) => {
  const status = useStoreValue(store, (s) => s.rangeStatus);
  const countdown = useStoreValue(store, (s) => s.rangeCountdown);
  const time = useStoreValue(store, (s) => s.rangeTime);
  const score = useStoreValue(store, (s) => s.rangeScore);
  const combo = useStoreValue(store, (s) => s.rangeCombo);
  const hitTick = useStoreValue(store, (s) => s.rangeHitTick);
  const lastPoints = useStoreValue(store, (s) => s.rangeLastPoints);

  if (status === "countdown") {
    return (
      <div className="absolute inset-0 flex items-center justify-center" aria-live="assertive">
        <p key={countdown} data-testid="range-countdown" className="animate-[range-count_0.9s_ease-out_1] text-7xl font-black text-white drop-shadow-[0_0_24px_rgba(74,222,128,0.8)] motion-reduce:animate-none">
          {countdown}
        </p>
      </div>
    );
  }
  if (status !== "running") return null;

  return (
    <>
      <div className="absolute inset-x-0 top-[13.5rem] flex justify-center md:top-4">
        <div data-testid="range-hud" className="flex items-center gap-4 rounded-2xl border border-emerald-300/30 bg-[#04060c]/75 px-5 py-2 backdrop-blur-md">
          <div className="text-center">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-emerald-300">Time</p>
            <p className={`font-mono text-xl font-bold ${time <= 10 ? "text-rose-300" : "text-white"}`}>{time.toFixed(1)}</p>
          </div>
          <div className="h-8 w-px bg-white/10" />
          <div className="text-center">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-emerald-300">Score</p>
            <p data-testid="range-score" className="font-mono text-xl font-bold text-white">{score}</p>
          </div>
          <div className="h-8 w-px bg-white/10" />
          <div className="text-center">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-emerald-300">Combo</p>
            <p className="font-mono text-xl font-bold text-amber-200">×{combo}</p>
          </div>
        </div>
      </div>
      {hitTick > 0 && (
        <p
          key={hitTick}
          className="absolute left-1/2 top-[42%] -translate-x-1/2 animate-[range-pop_0.7s_ease-out_forwards] font-mono text-2xl font-black text-amber-200 drop-shadow motion-reduce:animate-none"
        >
          +{lastPoints}
        </p>
      )}
    </>
  );
};

/** Crosshair, zone label, interaction hint, minimap and corner buttons. */
const GameHUD = ({ store, stations, playerRef, touch, showMinimap, locked, onMenu, onExit, debug, phase }) => {
  const targetId = useStoreValue(store, (s) => s.targetId);
  const zone = useStoreValue(store, (s) => s.zone);
  const rangeStatus = useStoreValue(store, (s) => s.rangeStatus);
  const shooting = rangeStatus === "running" || rangeStatus === "countdown";
  const found = stations.find((station) => station.id === targetId);
  const target = found && !(shooting && found.kind === "range") ? found : null;
  const room = roomById(zone);
  const playing = phase === "playing";
  const hint = target ? (touch ? target.hint.replace("Press E to", "Tap Interact to") : target.hint) : "";

  return (
    <div className="pointer-events-none absolute inset-0 z-30 text-slate-100">
      {playing && <RangeHUD store={store} />}

      {playing && shooting && (
        <div className="absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2" aria-hidden="true">
          <div className="absolute inset-0 rounded-full border-2 border-emerald-200/90" />
          <div className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
          {["left-0 top-1/2 h-0.5 w-2 -translate-y-1/2", "right-0 top-1/2 h-0.5 w-2 -translate-y-1/2", "left-1/2 top-0 h-2 w-0.5 -translate-x-1/2", "left-1/2 bottom-0 h-2 w-0.5 -translate-x-1/2"].map((c) => (
            <span key={c} className={`absolute bg-emerald-200 ${c}`} />
          ))}
        </div>
      )}

      {playing && !shooting && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" aria-hidden="true">
          <div
            className={`rounded-full transition-all duration-150 ${
              target ? "h-5 w-5 border-2 border-indigo-200 bg-indigo-300/20" : "h-1.5 w-1.5 bg-white/90"
            }`}
          />
        </div>
      )}

      <div className="absolute left-4 top-4 flex flex-col items-start gap-2">
        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-[#04060c]/70 px-3 py-1.5 backdrop-blur-sm">
          <span className="h-2 w-2 rounded-full" style={{ background: room?.accent }} />
          <span className="text-xs font-semibold tracking-wide" data-testid="zone-label">
            {room?.title}
          </span>
        </div>
        {showMinimap && <Minimap playerRef={playerRef} stations={stations} store={store} compact={touch} />}
        {debug && <DebugStats store={store} />}
      </div>

      <div className="pointer-events-auto absolute right-4 top-4 flex gap-2">
        <button
          type="button"
          onClick={onMenu}
          className="rounded-full border border-white/15 bg-[#04060c]/70 px-4 py-2 text-xs font-semibold backdrop-blur-sm transition hover:border-white/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
        >
          Menu
        </button>
        <button
          type="button"
          onClick={onExit}
          className="rounded-full border border-white/15 bg-[#04060c]/70 px-4 py-2 text-xs font-semibold backdrop-blur-sm transition hover:border-white/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
        >
          Exit 3D
        </button>
      </div>

      <div className="absolute inset-x-0 bottom-36 flex justify-center px-4 md:bottom-16" aria-live="polite">
        {playing && hint && (
          <p
            data-testid="interaction-hint"
            className="flex items-center gap-2 rounded-full border border-indigo-300/30 bg-[#04060c]/80 px-4 py-2 text-sm font-medium shadow-lg backdrop-blur-md"
          >
            {!touch && (
              <kbd className="rounded-md border border-white/20 bg-white/10 px-1.5 py-0.5 text-xs font-bold">E</kbd>
            )}
            {touch ? hint : hint.replace("Press E to ", "")}
          </p>
        )}
      </div>

      {playing && !touch && !locked && (
        <p className="absolute inset-x-0 top-20 mx-auto w-fit rounded-full bg-[#04060c]/80 px-4 py-2 text-xs text-slate-300">
          Click the scene to look around with the mouse · arrow keys also turn
        </p>
      )}
    </div>
  );
};

export default GameHUD;
