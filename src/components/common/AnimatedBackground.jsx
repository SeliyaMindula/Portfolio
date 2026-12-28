import React from "react";

/**
 * Soft static gradient behind the hero in dark mode (light mode stays flat).
 */
const AnimatedBackground = ({ className = "" }) => (
  <div aria-hidden className={`pointer-events-none absolute inset-0 hidden overflow-hidden dark:block ${className}`}>
    <div className="absolute -right-20 -top-20 h-[520px] w-[520px] rounded-full bg-indigo-500/10 blur-[90px]" />
    <div className="absolute -left-16 bottom-0 h-[420px] w-[420px] rounded-full bg-violet-500/10 blur-[90px]" />
    <div className="absolute inset-0 bg-mesh-gradient opacity-50" />
  </div>
);

export default AnimatedBackground;
