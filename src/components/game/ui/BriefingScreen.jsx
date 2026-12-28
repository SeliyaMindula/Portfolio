import React, { useEffect, useRef } from "react";
import { PROFILE } from "../../../data/portfolio";

const Key = ({ children, wide }) => (
  <kbd
    className={`inline-flex h-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-xs font-semibold text-slate-100 shadow-[inset_0_-2px_0_rgba(255,255,255,0.08)] ${
      wide ? "px-3" : "w-9"
    }`}
  >
    {children}
  </kbd>
);

const Row = ({ keys, label }) => (
  <li className="flex items-center justify-between gap-4 py-1.5">
    <span className="flex flex-wrap gap-1.5">{keys}</span>
    <span className="text-right text-sm text-slate-300">{label}</span>
  </li>
);

/** Controls explainer shown before the visitor enters the world. */
const BriefingScreen = ({ touch, onStart, onClassic }) => {
  const startRef = useRef(null);
  useEffect(() => startRef.current?.focus(), []);

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center overflow-y-auto bg-[#04060c]/70 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="briefing-title"
        className="w-full max-w-lg rounded-3xl border border-white/10 bg-[#0a0f1f]/90 p-6 shadow-2xl shadow-indigo-950/50 md:p-8"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-indigo-300">{PROFILE.fullName}</p>
        <h1 id="briefing-title" className="mt-2 text-2xl font-semibold md:text-3xl">
          Welcome to my 3D workspace
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          Walk through six rooms covering my skills, experience, projects, education and contact details, then step
          outside to the Waterfall Range for a quick target-practice game. Glowing displays are interactive.
        </p>

        {touch ? (
          <ul className="mt-6 divide-y divide-white/5">
            <Row keys={<Key wide>Left thumb</Key>} label="Joystick to move" />
            <Row keys={<Key wide>Drag</Key>} label="Look around" />
            <Row keys={<Key wide>Interact</Key>} label="Open the display you face" />
            <Row keys={<Key wide>Fire</Key>} label="Shoot in the Waterfall Range game" />
            <Row keys={<Key wide>Menu</Key>} label="Fast travel and settings" />
          </ul>
        ) : (
          <ul className="mt-6 divide-y divide-white/5">
            <Row
              keys={
                <>
                  <Key>W</Key>
                  <Key>A</Key>
                  <Key>S</Key>
                  <Key>D</Key>
                </>
              }
              label="Move"
            />
            <Row keys={<Key wide>Mouse</Key>} label="Look around" />
            <Row keys={<Key>E</Key>} label="Interact" />
            <Row keys={<Key wide>Shift</Key>} label="Sprint" />
            <Row
              keys={
                <>
                  <Key wide>Click</Key>
                  <Key>F</Key>
                </>
              }
              label="Fire (in the Waterfall Range game)"
            />
            <Row
              keys={
                <>
                  <Key wide>Esc</Key>
                  <Key>M</Key>
                </>
              }
              label="Pause, settings, fast travel"
            />
            <Row
              keys={
                <>
                  <Key>←</Key>
                  <Key>→</Key>
                </>
              }
              label="Turn without a mouse"
            />
          </ul>
        )}

        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <button
            ref={startRef}
            type="button"
            onClick={onStart}
            className="flex-1 rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-200"
          >
            Enter workspace
          </button>
          <button
            type="button"
            onClick={onClassic}
            className="rounded-2xl border border-white/15 px-5 py-3.5 text-sm font-medium text-slate-200 transition hover:border-white/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-200"
          >
            Classic portfolio
          </button>
        </div>
        {!touch && (
          <p className="mt-4 text-center text-xs text-slate-500">Your mouse pointer will be captured. Press Esc to release it.</p>
        )}
      </div>
    </div>
  );
};

export default BriefingScreen;
