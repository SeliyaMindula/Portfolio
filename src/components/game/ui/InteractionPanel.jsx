import React, { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import CV from "../../../assets/SeliyaCV.pdf";
import { ROUND_SECONDS, accuracy } from "../engine/range";
import { ROOMS, roomById } from "../world/layout";

const CV_FILE_NAME = "Seliya-Mindula-Kumanayaka-CV.pdf";
const chip = "rounded-full border px-2.5 py-1 text-xs font-medium";
const focusRing = "focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300";
const primaryBtn = `inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 ${focusRing}`;
const ghostBtn = `inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm font-medium text-slate-100 transition hover:border-white/40 ${focusRing}`;

const LEVEL_WIDTH = { Advanced: "100%", Intermediate: "66%", Beginner: "33%" };

const Chips = ({ items, accent }) => (
  <ul className="mt-3 flex flex-wrap gap-2" aria-label="Technologies">
    {items.map((item) => (
      <li key={item} className={chip} style={{ borderColor: `${accent}55`, background: `${accent}14`, color: "#e2e8f0" }}>
        {item}
      </li>
    ))}
  </ul>
);

const SkillList = ({ skills, accent }) => (
  <ul className="mt-4 space-y-3">
    {skills.map((skill) => (
      <li key={skill.name}>
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-slate-100">{skill.name}</span>
          <span className="text-xs text-slate-400">{skill.level}</span>
        </div>
        <div className="mt-1.5 h-1 rounded-full bg-white/10">
          <div className="h-full rounded-full" style={{ width: LEVEL_WIDTH[skill.level] || "50%", background: accent }} />
        </div>
      </li>
    ))}
  </ul>
);

const CvButtons = () => (
  <div className="flex flex-wrap gap-3">
    <a href={CV} download={CV_FILE_NAME} className={primaryBtn}>
      <i className="bx bx-download text-base" aria-hidden="true" /> Download CV
    </a>
    <a href={CV} target="_blank" rel="noreferrer" className={ghostBtn}>
      <i className="bx bx-show text-base" aria-hidden="true" /> Open in new tab
    </a>
  </div>
);

const ContactList = ({ links }) => {
  const [copied, setCopied] = useState(false);
  const email = links.find((link) => link.href.startsWith("mailto:"));

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(email.value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch (error) {
      setCopied(false);
    }
  };

  return (
    <>
      <ul className="mt-4 space-y-2">
        {links.map((link) => (
          <li key={link.id}>
            <a
              href={link.href}
              target={link.external ? "_blank" : undefined}
              rel="noreferrer"
              className={`flex items-center justify-between gap-3 rounded-xl border border-white/10 px-4 py-3 transition hover:border-white/30 hover:bg-white/5 ${focusRing}`}
            >
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">{link.label}</span>
              <span className="truncate text-sm text-slate-100">{link.value}</span>
            </a>
          </li>
        ))}
      </ul>
      {email && navigator.clipboard && (
        <button type="button" onClick={copyEmail} className={`${ghostBtn} mt-3`}>
          <i className={`bx ${copied ? "bx-check" : "bx-copy"} text-base`} aria-hidden="true" />
          {copied ? "Email copied" : "Copy email address"}
        </button>
      )}
    </>
  );
};

/** Rules, start button and (after a round) results for the target range. */
const RangeBody = ({ store, touch, onStartRange, accent }) => {
  const s = store.get();
  const finished = s.rangeStatus === "finished";
  return (
    <>
      {finished ? (
        <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4" data-testid="range-results">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Round complete</p>
          <p className="mt-1 font-mono text-4xl font-black text-white">{s.rangeScore}</p>
          {s.rangeBestNew && <p className="mt-1 text-sm font-semibold text-amber-200">New best score!</p>}
          <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
            {[
              ["Hits", s.rangeHits],
              ["Accuracy", `${accuracy(s.rangeHits, s.rangeShots)}%`],
              ["Best", s.rangeBest],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-white/10 p-2">
                <dt className="text-[11px] uppercase tracking-wider text-slate-400">{label}</dt>
                <dd className="mt-0.5 font-mono text-lg font-bold" style={{ color: accent }}>
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ) : (
        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          Training targets float up over the pond. Hit as many as you can in {ROUND_SECONDS} seconds. Consecutive hits
          build a combo worth up to ×5 points; a miss resets it.
        </p>
      )}
      <ul className="mt-4 space-y-1.5 text-sm text-slate-400">
        {touch ? (
          <>
            <li>Drag to aim with the centre crosshair.</li>
            <li>Tap the Fire button to shoot.</li>
          </>
        ) : (
          <>
            <li>Aim with the mouse (or arrow keys).</li>
            <li>Click, F or Space to fire.</li>
          </>
        )}
      </ul>
      {!finished && s.rangeBest > 0 && (
        <p className="mt-3 text-sm text-slate-400">
          Your best: <span className="font-mono font-semibold text-slate-100">{s.rangeBest}</span>
        </p>
      )}
      <div className="mt-6">
        <button type="button" onClick={onStartRange} className={primaryBtn} data-testid="range-start">
          <i className="bx bx-target-lock text-base" aria-hidden="true" /> {finished ? "Play again" : "Start round"}
        </button>
      </div>
    </>
  );
};

/** Body content for each kind of station. */
const PanelBody = ({ station, accent, onTravel, onClassic, contactLinks, store, touch, onStartRange }) => {
  const { data } = station;

  switch (station.kind) {
    case "welcome":
      return (
        <>
          <p className="mt-3 text-base text-slate-200">
            Welcome to my workspace. Walk through the rooms to explore my skills, experience, projects and
            education, or switch to the classic portfolio at any time.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-slate-400">{data.profile.intro}</p>
          <dl className="mt-5 grid grid-cols-3 gap-2">
            {data.stats.map((stat) => (
              <div key={stat.title} className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-center">
                <dt className="text-[11px] uppercase tracking-wider text-slate-400">{stat.title}</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-100">{stat.value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href={CV} download={CV_FILE_NAME} className={primaryBtn}>
              <i className="bx bx-download text-base" aria-hidden="true" /> Download CV
            </a>
            <button type="button" onClick={() => onTravel("contact")} className={ghostBtn}>
              Go to contact
            </button>
          </div>
        </>
      );
    case "directory":
      return (
        <>
          <p className="mt-3 text-sm text-slate-400">Jump straight to any room.</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {ROOMS.map((room) => (
              <button
                key={room.id}
                type="button"
                onClick={() => onTravel(room.id)}
                className={`flex items-center gap-2 rounded-xl border border-white/10 px-3 py-3 text-left text-sm transition hover:bg-white/5 ${focusRing}`}
              >
                <span className="h-2 w-2 rounded-full" style={{ background: room.accent }} />
                {room.title}
              </button>
            ))}
          </div>
          <button type="button" onClick={onClassic} className={`${ghostBtn} mt-4`}>
            Open the classic portfolio
          </button>
        </>
      );
    case "skillCore":
      return (
        <div className="mt-2 space-y-6">
          {data.groups.map((group) => (
            <section key={group.title}>
              <h3 className="text-sm font-semibold text-slate-100">{group.title}</h3>
              <Chips items={group.skills.map((skill) => skill.name)} accent={accent} />
            </section>
          ))}
        </div>
      );
    case "skillPanel":
      return <SkillList skills={data.group.skills} accent={accent} />;
    case "job":
      return (
        <>
          <p className="mt-2 text-base font-medium text-slate-200">{data.job.subtitle}</p>
          <p className="mt-1 text-sm text-slate-400">{data.job.period}</p>
          {data.job.description && <p className="mt-4 text-sm leading-relaxed text-slate-300">{data.job.description}</p>}
          {data.job.responsibilities?.length > 0 && (
            <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm text-slate-300">
              {data.job.responsibilities.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
          {data.job.tech?.length > 0 && <Chips items={data.job.tech} accent={accent} />}
        </>
      );
    case "project": {
      const { project } = data;
      return (
        <>
          {project.image && (
            <img
              src={project.image}
              alt={`${project.title} preview`}
              className="mt-4 aspect-video w-full rounded-xl border border-white/10 object-cover"
              loading="lazy"
            />
          )}
          <p className="mt-2 text-sm font-medium" style={{ color: accent }}>
            {project.subtitle}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">{project.description}</p>
          <Chips items={project.tech} accent={accent} />
          {(project.href || project.github) && (
            <div className="mt-6 flex flex-wrap gap-3">
              {project.href && (
                <a href={project.href} target="_blank" rel="noreferrer" className={primaryBtn}>
                  <i className="bx bx-link-external text-base" aria-hidden="true" /> Live demo
                </a>
              )}
              {project.github && (
                <a href={project.github} target="_blank" rel="noreferrer" className={ghostBtn}>
                  <i className="bx bxl-github text-base" aria-hidden="true" /> Source code
                </a>
              )}
            </div>
          )}
        </>
      );
    }
    case "education":
      return (
        <>
          <p className="mt-2 text-base font-medium text-slate-200">{data.item.subtitle}</p>
          <p className="mt-1 text-sm text-slate-400">{data.item.period}</p>
        </>
      );
    case "contact":
      return (
        <>
          <p className="mt-2 text-sm text-slate-400">Choose whichever way suits you best.</p>
          <ContactList links={contactLinks} />
          <div className="mt-5">
            <CvButtons />
          </div>
        </>
      );
    case "range":
      return <RangeBody store={store} touch={touch} onStartRange={onStartRange} accent={accent} />;
    case "cv":
      return (
        <>
          <p className="mt-2 mb-5 text-sm text-slate-400">My full CV as a PDF.</p>
          <CvButtons />
        </>
      );
    default:
      return null;
  }
};

const KICKERS = {
  welcome: (station) => station.data.profile.title,
  directory: () => "Workspace map",
  skillCore: () => "Technical skills",
  skillPanel: () => "Technical skills",
  job: () => "Professional experience",
  project: (station) => (station.data.featured ? "Featured project" : "Project"),
  education: () => "Education",
  contact: () => "Contact",
  cv: () => "Curriculum vitae",
  range: () => "Mini game",
};

/**
 * Readable HTML panel over the 3D scene. Side drawer on desktop, bottom
 * sheet on phones. Esc or E closes it; arrow buttons browse siblings.
 */
const InteractionPanel = ({ station, siblings, onSelect, onClose, onTravel, onClassic, contactLinks, store, touch, onStartRange }) => {
  const closeRef = useRef(null);
  const reduced = useReducedMotion();
  const accent = roomById(station.room).accent;
  const index = siblings.findIndex((item) => item.id === station.id);

  useEffect(() => {
    closeRef.current?.focus();
  }, [station.id]);

  const motionProps = reduced
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.15 } }
    : {
        initial: { opacity: 0, x: 40 },
        animate: { opacity: 1, x: 0 },
        transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] },
      };

  return (
    <div className="absolute inset-0 z-40 flex items-end justify-end bg-[#04060c]/40 md:items-stretch" onClick={onClose}>
      <motion.aside
        key={station.id}
        {...motionProps}
        role="dialog"
        aria-modal="true"
        aria-labelledby="panel-title"
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[85vh] w-full flex-col rounded-t-3xl border border-white/10 bg-[#090e1d]/95 text-slate-100 shadow-2xl backdrop-blur-xl md:m-4 md:max-h-none md:w-[440px] md:rounded-3xl"
        style={{ boxShadow: `0 0 60px -20px ${accent}` }}
      >
        <div className="h-1 w-full rounded-t-3xl" style={{ background: `linear-gradient(90deg, ${accent}, transparent)` }} />
        <div className="flex items-start justify-between gap-4 px-6 pt-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em]" style={{ color: accent }}>
              {KICKERS[station.kind]?.(station)}
            </p>
            <h2 id="panel-title" className="mt-1 text-2xl font-semibold leading-tight">
              {station.title}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className={`shrink-0 rounded-full border border-white/15 p-2 text-slate-300 transition hover:border-white/40 hover:text-white ${focusRing}`}
          >
            <i className="bx bx-x text-xl leading-none" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
          <PanelBody
            station={station}
            accent={accent}
            onTravel={onTravel}
            onClassic={onClassic}
            contactLinks={contactLinks}
            store={store}
            touch={touch}
            onStartRange={onStartRange}
          />
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-white/10 px-6 py-3 text-xs text-slate-400">
          <span className="hidden md:inline">
            <kbd className="rounded border border-white/20 px-1">Esc</kbd> or <kbd className="rounded border border-white/20 px-1">E</kbd> to
            return
          </span>
          {siblings.length > 1 && (
            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSelect(siblings[(index - 1 + siblings.length) % siblings.length])}
                className={`rounded-lg border border-white/10 px-3 py-1.5 hover:border-white/30 ${focusRing}`}
                aria-label="Previous item"
              >
                ← Prev
              </button>
              <span>
                {index + 1} / {siblings.length}
              </span>
              <button
                type="button"
                onClick={() => onSelect(siblings[(index + 1) % siblings.length])}
                className={`rounded-lg border border-white/10 px-3 py-1.5 hover:border-white/30 ${focusRing}`}
                aria-label="Next item"
              >
                Next →
              </button>
            </div>
          )}
        </div>
      </motion.aside>
    </div>
  );
};

export default InteractionPanel;
