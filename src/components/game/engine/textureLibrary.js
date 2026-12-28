import { ABOUT_STATS, PROFILE } from "../../../data/portfolio";
import { ROOMS, roomById } from "../world/layout";
import {
  createCanvasTexture,
  paintFloor,
  paintGlow,
  paintHologramTitle,
  paintPanel,
  paintScreen,
  paintSign,
  paintStat,
  waitForFonts,
} from "./textures";

/** World-space size (metres) of each station's display face. Meshes use the same values. */
export const FACE_SIZE = {
  welcome: [1.9, 0.95],
  directory: [1.1, 1.6],
  skillPanel: [2.4, 1.5],
  job: [3.0, 1.8],
  project: [1.7, 1.0],
  projectFeatured: [2.3, 1.3],
  education: [1.0, 0.7],
  contact: [1.8, 1.0],
  cv: [0.9, 1.2],
  stat: [1.3, 1.3],
  welcomeBoard: [3.4, 1.7],
  range: [1.7, 0.9],
  sign: [2.6, 0.65],
};

const hostOf = (href) => {
  if (!href) return "";
  try {
    return new URL(href).host;
  } catch (error) {
    return "";
  }
};

const LEVEL_SCORE = { Advanced: "●●●", Intermediate: "●●○", Beginner: "●○○" };

const stationJob = (station) => {
  const accent = roomById(station.room).accent;
  const { data } = station;

  switch (station.kind) {
    case "welcome":
      return {
        face: "welcome",
        paint: paintPanel,
        props: {
          accent,
          kicker: "Welcome",
          title: PROFILE.name,
          lines: [PROFILE.title],
          footer: "Press E to read my introduction",
        },
      };
    case "directory":
      return {
        face: "directory",
        paint: paintPanel,
        props: {
          accent,
          kicker: "Workspace map",
          title: "Explore",
          lines: ["Skills  ←  west", "Experience  →  east", "Projects  ↑  north", "Waterfall Range  ↓  south", "Education & Contact beyond Projects"],
          footer: "E — open map",
        },
      };
    case "skillPanel":
      return {
        face: "skillPanel",
        paint: paintPanel,
        props: {
          accent,
          kicker: "Technical skills",
          title: data.group.title,
          chips: data.group.skills.map((skill) => `${skill.name} ${LEVEL_SCORE[skill.level] || ""}`.trim()),
        },
      };
    case "job":
      return {
        face: "job",
        paint: paintPanel,
        props: {
          accent,
          kicker: data.job.period,
          title: data.job.title,
          lines: [data.job.subtitle],
          footer: "Press E for details",
        },
      };
    case "project":
      return {
        face: data.featured ? "projectFeatured" : "project",
        paint: paintScreen,
        props: {
          accent,
          title: data.project.title,
          subtitle: data.project.subtitle,
          chips: data.project.tech,
          host: hostOf(data.project.href) || hostOf(data.project.github),
        },
      };
    case "education":
      return {
        face: "education",
        paint: paintPanel,
        props: { accent, kicker: data.item.period, title: data.item.subtitle, lines: [data.item.title] },
      };
    case "contact":
      return {
        face: "contact",
        paint: paintPanel,
        props: {
          accent,
          kicker: "Get in touch",
          title: "Contact",
          lines: data.links.slice(0, 3).map((link) => `${link.label}: ${link.value}`),
        },
      };
    case "range":
      return {
        face: "range",
        paint: paintPanel,
        props: {
          accent,
          kicker: "Mini game",
          title: "Target Range",
          lines: ["Hit the floating targets", "before the timer runs out"],
          footer: "E / Interact to play",
        },
      };
    case "cv":
      return {
        face: "cv",
        paint: paintPanel,
        props: { accent, kicker: "Download", title: "Curriculum Vitae", lines: [PROFILE.fullName], footer: "PDF" },
      };
    default:
      return null;
  }
};

/** Every texture the scene needs, as a list of paint jobs. */
export const buildTextureJobs = (stations, quality) => {
  const scale = quality.textureScale;
  const width = (base) => Math.round(base * scale);
  const welcomeAccent = roomById("welcome").accent;
  const jobs = [
    { key: "floor", w: 256, h: 256, paint: paintFloor, options: { repeat: [24, 17], anisotropy: 8 } },
    { key: "glow", w: 128, h: 128, paint: paintGlow },
    {
      key: "hologram",
      w: width(2048),
      h: width(512),
      paint: paintHologramTitle,
      props: { name: PROFILE.fullName, title: PROFILE.title, accent: welcomeAccent },
    },
    {
      key: "welcomeBoard",
      face: "welcomeBoard",
      paint: paintPanel,
      props: {
        accent: welcomeAccent,
        kicker: "Welcome to my workspace",
        title: "Walk in and explore",
        lines: [
          "Each room holds part of my story.",
          "Look at a glowing display and press E.",
          "Press M or Esc for the menu and fast travel.",
        ],
      },
    },
  ];

  ABOUT_STATS.forEach((stat, index) => {
    jobs.push({
      key: `stat-${index}`,
      face: "stat",
      paint: paintStat,
      props: { title: stat.title, value: stat.value, accent: welcomeAccent },
    });
  });

  ROOMS.forEach((room) => {
    jobs.push({
      key: `sign-${room.id}`,
      face: "sign",
      paint: paintSign,
      props: { kicker: "Next zone", label: room.title, accent: room.accent },
    });
  });
  jobs.push({
    key: "sign-skills-core",
    face: "sign",
    paint: paintSign,
    props: { kicker: "Interactive", label: "Skills Core", accent: roomById("skills").accent },
  });
  jobs.push({
    key: "sign-portal",
    face: "sign",
    paint: paintSign,
    props: { kicker: "Switch view", label: "Classic Portfolio", accent: roomById("contact").accent },
  });

  stations.forEach((station) => {
    const job = stationJob(station);
    if (job) jobs.push({ key: `face-${station.id}`, ...job });
  });

  // Resolve pixel sizes from the face aspect ratio.
  return jobs.map((job) => {
    if (!job.face) return job;
    const [fw, fh] = FACE_SIZE[job.face];
    const w = width(job.face === "sign" ? 1024 : job.face === "stat" ? 512 : 1024);
    return { ...job, w, h: Math.round((w * fh) / fw) };
  });
};

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));

/**
 * Paint all textures a few per frame so the loading bar stays responsive.
 * Returns `{ get(key), dispose() }`.
 */
export const buildTextureLibrary = async (stations, quality, onProgress, isCancelled = () => false) => {
  await waitForFonts();
  const jobs = buildTextureJobs(stations, quality);
  const textures = new Map();
  const dispose = () => textures.forEach((texture) => texture.dispose());

  for (let i = 0; i < jobs.length; i += 1) {
    if (isCancelled()) {
      dispose();
      return null;
    }
    const job = jobs[i];
    textures.set(job.key, createCanvasTexture(job.w, job.h, job.paint, job.props, job.options));
    onProgress((i + 1) / jobs.length);
    if (i % 3 === 2) await nextFrame();
  }

  return { get: (key) => textures.get(key), dispose };
};
