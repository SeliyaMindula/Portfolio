import React from "react";

/**
 * Clean card surface for the classic portfolio: white in light mode, subtle
 * glass in dark mode, with a gentle lift on hover. `tilt` and `glow` are
 * accepted for backwards compatibility and ignored.
 */
// eslint-disable-next-line no-unused-vars
const GlassCard = ({ children, className = "", tilt, glow, ...props }) => (
  <div
    className={`relative rounded-2xl border border-black/10 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:hover:translate-y-0 dark:border-white/10 dark:bg-white/[0.04] dark:shadow-none dark:hover:border-indigo-400/40 ${className}`}
    {...props}
  >
    {children}
  </div>
);

export default GlassCard;
