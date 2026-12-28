import React from "react";

/**
 * Full-screen loader for 3D mode. Kept free of three.js imports so it can
 * render instantly while the 3D bundle downloads. Pass `progress` (0..1)
 * for a determinate bar, or omit it for an indeterminate one.
 */
const LoadingScreen = ({ progress, label = "Loading 3D workspace", onCancel }) => {
  const determinate = typeof progress === "number";
  const percent = determinate ? Math.round(progress * 100) : null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#04060c] px-6 text-slate-100"
      role="status"
      aria-live="polite"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(99,102,241,0.18),transparent_60%)]" />
      <div className="relative w-full max-w-sm text-center">
        <div className="mx-auto mb-6 h-14 w-14 animate-spin rounded-full border-2 border-indigo-400/20 border-t-indigo-300 motion-reduce:animate-none" />
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-indigo-300">Entering 3D mode</p>
        <h2 className="mt-2 text-lg font-semibold">{label}</h2>
        <div
          className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-white/10"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={determinate ? percent : undefined}
          aria-label={label}
        >
          {determinate ? (
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-400 to-violet-400 transition-[width] duration-200"
              style={{ width: `${Math.max(4, percent)}%` }}
            />
          ) : (
            <div className="h-full w-full animate-shimmer rounded-full bg-gradient-to-r from-transparent via-indigo-300 to-transparent bg-[length:200%_100%] motion-reduce:animate-none" />
          )}
        </div>
        <p className="mt-2 text-xs text-slate-400">{determinate ? `${percent}%` : "Downloading the 3D engine…"}</p>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="mt-6 rounded-full border border-white/15 px-4 py-2 text-xs font-medium text-slate-300 transition hover:border-white/40 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
          >
            View the classic portfolio instead
          </button>
        )}
      </div>
    </div>
  );
};

export default LoadingScreen;
