import React from "react";

const variants = {
  primary: "bg-accent-gradient text-white shadow-sm hover:shadow-md hover:shadow-indigo-500/25 hover:brightness-110",
  ghost:
    "bg-transparent border border-zinc-300 text-zinc-800 hover:border-indigo-600 hover:text-indigo-700 dark:border-indigo-400/40 dark:text-slate-100 dark:hover:border-indigo-400 dark:hover:text-white",
};

/**
 * Primary/ghost button or link used across the classic portfolio.
 * (Name kept from the earlier magnetic version so callers are unchanged.)
 */
const MagneticButton = ({ variant = "primary", href, download, children, className = "", type = "button", ...props }) => {
  const classes = `relative inline-flex items-center gap-2 px-6 md:px-8 py-3.5 md:py-4 rounded-2xl font-semibold transition duration-200 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-ink-950 ${variants[variant]} ${className}`;

  if (href) {
    return (
      <a href={href} download={download} className={classes} {...props}>
        {children}
      </a>
    );
  }

  return (
    <button type={type} className={classes} {...props}>
      {children}
    </button>
  );
};

export default MagneticButton;
