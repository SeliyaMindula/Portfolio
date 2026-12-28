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

/** Crosshair, zone label, interaction hint, minimap and corner buttons. */
const GameHUD = ({ store, stations, playerRef, touch, showMinimap, locked, onMenu, onExit, debug, phase }) => {
  const targetId = useStoreValue(store, (s) => s.targetId);
  const zone = useStoreValue(store, (s) => s.zone);
  const target = stations.find((station) => station.id === targetId);
  const room = roomById(zone);
  const playing = phase === "playing";
  const hint = target ? (touch ? target.hint.replace("Press E to", "Tap Interact to") : target.hint) : "";

  return (
    <div className="pointer-events-none absolute inset-0 z-30 text-slate-100">
      {playing && (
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
