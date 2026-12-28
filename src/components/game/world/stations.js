import {
  ABOUT_STATS,
  CONTACT_CARDS,
  EDUCATION,
  EXPERIENCE,
  PROFILE,
  PROJECTS,
  SKILL_GROUPS,
  SOCIAL_LINKS,
} from "../../../data/portfolio";
import { footprint } from "../engine/collision";

/**
 * Interactive stations, generated only from the shared portfolio data in
 * src/data/portfolio.js. Nothing here is hard-coded content: adding a project,
 * job or skill group to the data file adds a station to the 3D world.
 *
 * Every station's model is built facing local +Z; `rotation` turns that front
 * toward the walking space. `focus` is the floor point in front of it that the
 * interaction check measures distance to.
 */

const EAST = -Math.PI / 2; // front faces -X (mounted on an east wall)
const WEST = Math.PI / 2; // front faces +X (mounted on a west wall)
const SOUTH = Math.PI; // front faces -Z (mounted on a south wall)
const NORTH = 0; // front faces +Z (mounted on a north wall)

const KIND_SIZE = {
  welcome: { width: 2.2, depth: 1.0 },
  directory: { width: 1.3, depth: 0.5 },
  skillCore: { width: 2.0, depth: 2.0 },
  skillPanel: { width: 2.6, depth: 0.5 },
  job: { width: 3.2, depth: 0.5 },
  project: { width: 2.3, depth: 1.0 },
  education: { width: 1.3, depth: 1.3 },
  contact: { width: 2.0, depth: 1.0 },
  cv: { width: 1.4, depth: 0.9 },
  portal: { width: 3.0, depth: 0.6 },
  range: { width: 1.9, depth: 0.9 },
};

const station = (config) => {
  const { kind, x, z, rotation } = config;
  const size = KIND_SIZE[kind];
  const frontReach = size.depth / 2 + 0.25;
  return {
    ...config,
    size,
    position: [x, 0, z],
    obstacle: footprint(x, z, rotation, size.width, size.depth, 0.05),
    focus: [x + Math.sin(rotation) * frontReach, z + Math.cos(rotation) * frontReach],
  };
};

/** Evenly spread `count` items between `from` and `to`. */
const spread = (count, from, to) => {
  if (count <= 1) return [(from + to) / 2];
  return Array.from({ length: count }, (_, i) => from + ((to - from) * i) / (count - 1));
};

const github = SOCIAL_LINKS.find((link) => link.href.includes("github.com"));
const linkedin = SOCIAL_LINKS.find((link) => link.href.includes("linkedin.com"));
const email = SOCIAL_LINKS.find((link) => link.href.startsWith("mailto:"));

export const CONTACT_LINKS = [
  ...CONTACT_CARDS.map((card) => ({
    id: card.title.toLowerCase(),
    label: card.title,
    value: card.value,
    href: card.href,
    external: Boolean(card.external),
  })),
  ...(github
    ? [
        {
          id: "github",
          label: "GitHub",
          value: github.href.replace(/^https?:\/\/(www\.)?/, ""),
          href: github.href,
          external: true,
        },
      ]
    : []),
  ...(PROFILE.portfolioUrl
    ? [
        {
          id: "portfolio",
          label: "Portfolio",
          value: PROFILE.portfolioUrl.replace(/^https?:\/\//, "").replace(/\/$/, ""),
          href: PROFILE.portfolioUrl,
          external: true,
        },
      ]
    : []),
];

const buildWelcome = () => [
  station({
    id: "welcome",
    kind: "welcome",
    room: "welcome",
    x: 0,
    z: -1.2,
    rotation: NORTH,
    title: PROFILE.fullName,
    hint: "Press E to read my introduction",
    data: { profile: PROFILE, stats: ABOUT_STATS },
  }),
  station({
    id: "directory",
    kind: "directory",
    room: "welcome",
    x: -5.4,
    z: 3.4,
    rotation: Math.atan2(5.4, 2.1),
    title: "Workspace map",
    hint: "Press E to open the workspace map",
    data: {},
  }),
];

const buildSkills = () => {
  const core = station({
    id: "skills-core",
    kind: "skillCore",
    room: "skills",
    x: -16,
    z: 0,
    rotation: WEST,
    title: "Technical skills",
    hint: "Press E to see all my technical skills",
    data: { groups: SKILL_GROUPS },
  });

  const westSlots = spread(Math.min(SKILL_GROUPS.length, 3), 4.5, -4.5).map((z) => ({
    x: -23.55,
    z,
    rotation: WEST,
  }));
  const southSlots = spread(Math.max(SKILL_GROUPS.length - 3, 0), -20, -12).map((x) => ({
    x,
    z: 7.55,
    rotation: SOUTH,
  }));
  const slots = [...westSlots, ...(SKILL_GROUPS.length > 3 ? southSlots : [])];

  const panels = SKILL_GROUPS.slice(0, slots.length).map((group, index) =>
    station({
      id: `skill-${index}`,
      kind: "skillPanel",
      room: "skills",
      ...slots[index],
      title: group.title,
      hint: `Press E to view ${group.title.toLowerCase()} skills`,
      data: { group },
    })
  );

  return [core, ...panels];
};

const buildExperience = () =>
  spread(EXPERIENCE.length, 4.6, -4.6).map((z, index) => {
    const job = EXPERIENCE[index];
    return station({
      id: `job-${index}`,
      kind: "job",
      room: "experience",
      x: 23.55,
      z,
      rotation: EAST,
      title: job.title,
      hint: `Press E to explore my role at ${job.title}`,
      data: { job, index },
    });
  });

const PROJECT_SLOTS = [
  { x: 0, z: -24.6, rotation: NORTH },
  { x: -4.9, z: -24.6, rotation: NORTH },
  { x: 4.9, z: -24.6, rotation: NORTH },
  { x: -4.4, z: -12.6, rotation: NORTH },
  { x: 4.4, z: -12.6, rotation: NORTH },
  { x: -7.1, z: -22, rotation: WEST },
  { x: 7.1, z: -22, rotation: EAST },
  { x: -7.1, z: -12, rotation: WEST },
  { x: 7.1, z: -12, rotation: EAST },
];

const buildProjects = () => {
  const ordered = [
    ...PROJECTS.filter((project) => project.featured),
    ...PROJECTS.filter((project) => !project.featured),
  ];
  return ordered.slice(0, PROJECT_SLOTS.length).map((project, index) =>
    station({
      id: `project-${PROJECTS.indexOf(project)}`,
      kind: "project",
      room: "projects",
      ...PROJECT_SLOTS[index],
      title: project.title,
      hint: `Press E to open ${project.title}`,
      data: { project, featured: Boolean(project.featured) },
    })
  );
};

const buildEducation = () =>
  spread(EDUCATION.length, -13.5, -20.5).map((z, index) =>
    station({
      id: `edu-${index}`,
      kind: "education",
      room: "education",
      x: -21.6,
      z,
      rotation: WEST,
      title: EDUCATION[index].title,
      hint: "Press E to view this qualification",
      data: { item: EDUCATION[index] },
    })
  );

const buildContact = () => [
  station({
    id: "contact",
    kind: "contact",
    room: "contact",
    x: 21.4,
    z: -19,
    rotation: EAST,
    title: "Get in touch",
    hint: "Press E to view my contact details",
    data: { links: CONTACT_LINKS, email, linkedin },
  }),
  station({
    id: "cv",
    kind: "cv",
    room: "contact",
    x: 21.6,
    z: -13.6,
    rotation: EAST,
    title: "Curriculum vitae",
    hint: "Press E to download my CV",
    data: {},
  }),
  station({
    id: "portal",
    kind: "portal",
    room: "contact",
    x: 15.5,
    z: -25.45,
    rotation: NORTH,
    title: "Classic portfolio",
    hint: "Press E to switch to the classic portfolio",
    data: {},
  }),
];

// Console that starts the target-practice mini game. Faces the doorway, so a
// visitor reading it is already looking out over the target field.
const buildRange = () => [
  station({
    id: "range",
    kind: "range",
    room: "range",
    x: -2.6,
    z: 13.2,
    rotation: Math.PI,
    title: "Waterfall Target Range",
    hint: "Press E to play the target range",
    data: {},
  }),
];

export const buildStations = () => [
  ...buildWelcome(),
  ...buildSkills(),
  ...buildExperience(),
  ...buildProjects(),
  ...buildEducation(),
  ...buildContact(),
  ...buildRange(),
];

export const STATIONS = buildStations();
