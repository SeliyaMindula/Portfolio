import {
  CONTACT_CARDS,
  EDUCATION,
  EXPERIENCE,
  PROFILE,
  PROJECTS,
  SKILL_GROUPS,
  SOCIAL_LINKS,
} from "../../data/portfolio";

const panel = (id, zone, x, z, title, hint, body) => ({
  id,
  zone,
  position: [x, 1.45, z],
  title,
  hint,
  body,
  obstacle: { minX: x - 0.7, maxX: x + 0.7, minZ: z - 0.25, maxZ: z + 0.25 },
});

export const PLAYER_SPAWN = { x: 0, y: 1.6, z: 8 };

export const HALL = {
  minX: -5.6,
  maxX: 5.6,
  minZ: -96,
  maxZ: 10,
};

/**
 * Gallery stations built only from existing portfolio data.
 * Responsibilities are omitted when the source record has none.
 */
export const buildInteractables = () => {
  const items = [
    panel( "welcome", "Welcome", 0, 2, PROFILE.fullName, "Press E to read the introduction", {
      kicker: PROFILE.title,
      text: PROFILE.intro,
    }),
  ];

  SKILL_GROUPS.forEach((group, index) => {
    items.push(
      panel(
        `skill-${index}`,
        "Skills",
        -4.4,
        -4 - index * 4,
        group.title,
        "Press E to view skills",
        {
          kicker: "Technical skills",
          lines: group.skills.map((skill) => `${skill.name} — ${skill.level}`),
        }
      )
    );
  });

  EXPERIENCE.forEach((job, index) => {
    const lines = [job.subtitle, job.period];
    if (job.description) lines.push(job.description);
    items.push(
      panel(
        `job-${index}`,
        "Experience",
        4.4,
        -28 - index * 4.5,
        job.title,
        "Press E to explore this role",
        { kicker: "Experience", lines }
      )
    );
  });

  PROJECTS.forEach((project, index) => {
    const col = index % 2 === 0 ? -4.4 : 4.4;
    const row = -46 - Math.floor(index / 2) * 5;
    items.push(
      panel(
        `project-${index}`,
        "Projects",
        col,
        row,
        project.title,
        "Press E to open this project",
        {
          kicker: project.subtitle,
          text: project.description,
          tags: project.tech,
          href: project.href || null,
        }
      )
    );
  });

  EDUCATION.forEach((item, index) => {
    items.push(
      panel(
        `edu-${index}`,
        "Education",
        -4.4,
        -68 - index * 4.5,
        item.title,
        "Press E to view this qualification",
        { kicker: "Education", lines: [item.subtitle, item.period] }
      )
    );
  });

  items.push(
    panel("contact", "Contact", 0, -86, "Contact", "Press E to view contact links", {
      kicker: "Get in touch",
      links: [
        ...CONTACT_CARDS.map((card) => ({
          label: card.title,
          value: card.value,
          href: card.href,
        })),
        ...SOCIAL_LINKS.filter((link) => link.href.includes("github")).map((link) => ({
          label: "GitHub",
          value: "SeliyaMindula",
          href: link.href,
        })),
      ],
    })
  );

  return items;
};

export const hasWebGL = () => {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch (error) {
    return false;
  }
};
