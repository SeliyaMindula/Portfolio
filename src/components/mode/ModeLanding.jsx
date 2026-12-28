import React from "react";
import { PROFILE } from "../../data/portfolio";
import { usePortfolioMode } from "../../context/PortfolioModeContext";

const ModeLanding = () => {
  const { enterGame, enterClassic, webglError, clearWebglError } = usePortfolioMode();

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#070b14] px-6 text-slate-100">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(99,102,241,0.28),transparent_45%)]" />
      <div className="relative max-w-2xl text-center">
        <p className="text-xs uppercase tracking-[0.28em] text-indigo-300">{PROFILE.title}</p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight md:text-6xl">{PROFILE.fullName}</h1>
        <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-slate-300 md:text-base">{PROFILE.hero}</p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <button type="button" onClick={enterGame} className="rounded-2xl bg-indigo-500 px-6 py-3 text-sm font-semibold text-white">
            Explore in 3D
          </button>
          <button
            type="button"
            onClick={enterClassic}
            className="rounded-2xl border border-white/20 px-6 py-3 text-sm font-semibold text-slate-100"
          >
            View classic portfolio
          </button>
        </div>
        {webglError && (
          <p className="mt-4 text-sm text-amber-300">
            {webglError}{" "}
            <button type="button" onClick={clearWebglError} className="underline">
              Dismiss
            </button>
          </p>
        )}
      </div>
    </main>
  );
};

export default ModeLanding;
