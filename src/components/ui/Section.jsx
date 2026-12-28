import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import SectionReveal from "../common/SectionReveal";

// `decor` is accepted for backwards compatibility; sections no longer draw decorations.
// eslint-disable-next-line no-unused-vars
export const Section = ({ id, children, className = "", decor }) => (
  <section id={id} className={`relative overflow-hidden py-16 md:py-24 ${className}`}>
    {children}
  </section>
);

export const SectionHeader = ({ title, subtitle }) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <SectionReveal>
      <div className="text-center mb-12 md:mb-16">
        <h2 className="text-2xl md:text-4xl font-bold tracking-tight text-zinc-800 dark:text-slate-100">{title}</h2>
        <span className="block mt-3 text-sm text-zinc-500 dark:text-slate-500 dark:uppercase dark:tracking-widest">
          {subtitle}
        </span>
        <motion.div
          className="w-14 h-1 mx-auto mt-3 rounded-full bg-accent-gradient origin-center"
          initial={{ scaleX: prefersReducedMotion ? 1 : 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
    </SectionReveal>
  );
};

export const Container = ({ children, className = "" }) => (
  <div className={`max-w-5xl mx-auto px-6 md:px-8 ${className}`}>{children}</div>
);
