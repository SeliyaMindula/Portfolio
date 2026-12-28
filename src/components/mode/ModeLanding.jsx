import React, { useEffect, useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import CV from "../../assets/SeliyaCV.pdf";
import profileImg from "../../assets/profile.jpg";
import { PROFILE, SOCIAL_LINKS } from "../../data/portfolio";
import { preloadGame, usePortfolioMode } from "../../context/PortfolioModeContext";

const LINK_LABELS = { "uil-linkedin-alt": "LinkedIn", "uil-github-alt": "GitHub", "uil-envelope": "Email" };
const focusRing = "focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#04060c]";

const OptionCard = ({ onClick, onHover, icon, badge, title, text, meta, primary, autoFocus }) => {
  const ref = useRef(null);
  useEffect(() => {
    if (autoFocus) ref.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      onPointerEnter={onHover}
      onFocus={onHover}
      className={`group relative flex h-full flex-col overflow-hidden rounded-3xl border p-6 text-left transition duration-300 hover:-translate-y-1 motion-reduce:hover:translate-y-0 ${focusRing} ${
        primary
          ? "border-indigo-400/40 bg-gradient-to-br from-indigo-500/20 via-violet-500/10 to-transparent hover:border-indigo-300/70 hover:shadow-[0_20px_60px_-20px_rgba(99,102,241,0.7)]"
          : "border-white/10 bg-white/[0.03] hover:border-white/30 hover:bg-white/[0.06]"
      }`}
    >
      <div className="flex items-center justify-between">
        <span
          className={`flex h-12 w-12 items-center justify-center rounded-2xl text-2xl ${
            primary ? "bg-indigo-500 text-white shadow-lg shadow-indigo-500/40" : "bg-white/10 text-slate-100"
          }`}
          aria-hidden="true"
        >
          <i className={`bx ${icon}`} />
        </span>
        <span className="rounded-full border border-white/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
          {badge}
        </span>
      </div>
      <h2 className="mt-5 text-xl font-semibold text-white">{title}</h2>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">{text}</p>
      <p className="mt-5 flex items-center gap-2 text-sm font-semibold text-indigo-300">
        {meta}
        <i className="bx bx-right-arrow-alt text-lg transition-transform group-hover:translate-x-1" aria-hidden="true" />
      </p>
    </button>
  );
};

/** Landing screen: introduction plus the choice between 3D and classic views. */
const ModeLanding = () => {
  const { enterGame, enterClassic, webglError, clearWebglError } = usePortfolioMode();
  const reduced = useReducedMotion();

  useEffect(() => {
    document.title = `${PROFILE.fullName} | ${PROFILE.title}`;
  }, []);

  const rise = (delay) =>
    reduced
      ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.2 } }
      : {
          initial: { opacity: 0, y: 18 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] },
        };

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#04060c] text-slate-100">
      {/* Perspective grid floor + glow, pure CSS (no WebGL on the landing page). */}
      <div className="landing-grid pointer-events-none absolute inset-x-0 bottom-0 h-[55vh]" aria-hidden="true" />
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.32),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(139,92,246,0.18),transparent_50%)]"
        aria-hidden="true"
      />

      <div className="relative mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-4 py-16 sm:px-6">
        <motion.div {...rise(0)} className="flex items-center gap-4">
          <img
            src={profileImg}
            alt={PROFILE.fullName}
            className="h-14 w-14 rounded-2xl border border-white/15 object-cover shadow-lg shadow-indigo-500/20"
          />
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-indigo-300">{PROFILE.title}</p>
        </motion.div>

        <motion.h1 {...rise(0.08)} className="mt-6 text-4xl font-bold tracking-tight text-white sm:text-5xl md:text-6xl">
          {PROFILE.fullName}
        </motion.h1>
        <motion.p {...rise(0.16)} className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 md:text-lg">
          {PROFILE.hero}
        </motion.p>

        <motion.div {...rise(0.26)} className="mt-10 grid gap-4 md:grid-cols-2">
          <OptionCard
            primary
            onClick={enterGame}
            onHover={preloadGame}
            icon="bx-cube-alt"
            badge="Interactive"
            title="Explore in 3D"
            text="Walk through a first-person developer workspace. Each room holds part of my story: skills, experience, projects, education and contact. Then step outside for a target-practice game by a waterfall."
            meta="Enter the workspace"
          />
          <OptionCard
            onClick={enterClassic}
            icon="bx-file"
            badge="Quick read"
            title="View Classic Portfolio"
            text="A fast, scrollable page with everything in one place. Ideal if you're short on time or on a slower device."
            meta="Open the portfolio"
          />
        </motion.div>

        {webglError && (
          <div className="mt-4 flex items-start justify-between gap-4 rounded-2xl border border-amber-300/30 bg-amber-300/10 p-4 text-sm text-amber-100" role="alert">
            <p>{webglError}</p>
            <button type="button" onClick={clearWebglError} className={`shrink-0 underline ${focusRing}`}>
              Dismiss
            </button>
          </div>
        )}

        <motion.div {...rise(0.36)} className="mt-10 flex flex-wrap items-center gap-3 text-sm">
          <a
            href={CV}
            download="Seliya-Mindula-Kumanayaka-CV.pdf"
            className={`inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 font-medium text-slate-200 transition hover:border-white/40 ${focusRing}`}
          >
            <i className="bx bx-download" aria-hidden="true" /> Download CV
          </a>
          {SOCIAL_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              target={link.href.startsWith("http") ? "_blank" : undefined}
              rel="noreferrer"
              aria-label={LINK_LABELS[link.icon] || link.href}
              className={`flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-lg text-slate-300 transition hover:border-white/40 hover:text-white ${focusRing}`}
            >
              <i className={`uil ${link.icon}`} aria-hidden="true" />
            </a>
          ))}
        </motion.div>
      </div>
    </main>
  );
};

export default ModeLanding;
