import React from "react";
import { usePortfolioMode } from "../../context/PortfolioModeContext";

/** Shown in classic mode when a visitor tries 3D mode on a browser without WebGL. */
const WebglNotice = () => {
  const { webglError, clearWebglError } = usePortfolioMode();
  if (!webglError) return null;
  return (
    <div
      role="alert"
      className="fixed inset-x-4 top-20 z-[60] mx-auto flex max-w-lg items-start gap-3 rounded-2xl border border-amber-400/40 bg-white/95 p-4 text-sm text-zinc-800 shadow-xl backdrop-blur dark:bg-ink-900/95 dark:text-slate-100"
    >
      <i className="bx bx-info-circle mt-0.5 text-lg text-amber-500" aria-hidden="true" />
      <p className="flex-1">{webglError}</p>
      <button type="button" onClick={clearWebglError} className="font-semibold underline">
        OK
      </button>
    </div>
  );
};

export default WebglNotice;
