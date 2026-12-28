import React, { useEffect, useRef } from "react";
import { QUALITY_PRESETS } from "../engine/quality";
import { ROOMS } from "../world/layout";

const sectionTitle = "text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400";
const focusRing = "focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300";

/** Pause menu: resume, fast travel, settings, exit. */
const PauseMenu = ({ zone, settings, qualityId, onResume, onTravel, onSettings, onQuality, onExit }) => {
  const resumeRef = useRef(null);
  useEffect(() => resumeRef.current?.focus(), []);

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center overflow-y-auto bg-[#04060c]/70 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
        className="my-auto w-full max-w-xl rounded-3xl border border-white/10 bg-[#0a0f1f]/95 p-6 shadow-2xl md:p-8"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 id="pause-title" className="text-2xl font-semibold">
            Paused
          </h2>
          <button
            ref={resumeRef}
            type="button"
            onClick={onResume}
            className={`rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-2.5 text-sm font-semibold text-white ${focusRing}`}
          >
            Resume
          </button>
        </div>

        <p className={`${sectionTitle} mt-6`}>Fast travel</p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {ROOMS.map((room) => (
            <button
              key={room.id}
              type="button"
              onClick={() => onTravel(room.id)}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition hover:bg-white/5 ${focusRing} ${
                room.id === zone ? "border-white/30 bg-white/5" : "border-white/10"
              }`}
            >
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: room.accent }} />
              {room.label}
            </button>
          ))}
        </div>

        <p className={`${sectionTitle} mt-6`}>Settings</p>
        <div className="mt-3 space-y-4 text-sm">
          <label className="flex items-center justify-between gap-4">
            <span className="text-slate-300">Look sensitivity</span>
            <input
              type="range"
              min="0.4"
              max="2"
              step="0.1"
              value={settings.sensitivity}
              onChange={(event) => onSettings({ sensitivity: Number(event.target.value) })}
              className="w-40 accent-indigo-400"
            />
          </label>
          <label className="flex items-center justify-between gap-4">
            <span className="text-slate-300">Invert vertical look</span>
            <input
              type="checkbox"
              checked={settings.invertY}
              onChange={(event) => onSettings({ invertY: event.target.checked })}
              className="h-4 w-4 accent-indigo-400"
            />
          </label>
          <label className="flex items-center justify-between gap-4">
            <span className="text-slate-300">Sound</span>
            <input
              type="checkbox"
              checked={settings.sound}
              onChange={(event) => onSettings({ sound: event.target.checked })}
              className="h-4 w-4 accent-indigo-400"
            />
          </label>
          <label className="flex items-center justify-between gap-4">
            <span className="text-slate-300">Show minimap</span>
            <input
              type="checkbox"
              checked={settings.minimap}
              onChange={(event) => onSettings({ minimap: event.target.checked })}
              className="h-4 w-4 accent-indigo-400"
            />
          </label>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-300">Graphics</span>
            <div className="flex gap-1 rounded-xl border border-white/10 p-1" role="radiogroup" aria-label="Graphics quality">
              {Object.values(QUALITY_PRESETS).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  role="radio"
                  aria-checked={qualityId === preset.id}
                  onClick={() => onQuality(preset.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${focusRing} ${
                    qualityId === preset.id ? "bg-indigo-500 text-white" : "text-slate-300 hover:bg-white/5"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
          <p className="text-xs text-slate-500">WASD move · Mouse look · E interact · Shift sprint · Click/F fire</p>
          <button
            type="button"
            onClick={onExit}
            className={`rounded-xl border border-white/15 px-4 py-2 text-sm font-medium transition hover:border-white/40 ${focusRing}`}
          >
            Exit to classic portfolio
          </button>
        </div>
      </div>
    </div>
  );
};

export default PauseMenu;
