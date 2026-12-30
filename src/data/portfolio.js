export const PROFILE = {
  name: "Seliya Kumanayaka",
  fullName: "Seliya Mindula Kumanayaka",
  title: "Software Engineer",
  portfolioUrl: "https://seliyamindula.github.io/Portfolio/",
  hero:
    "Full-Stack Software Engineer with 4+ years of experience building scalable web and mobile applications using React, React Native, Expo, Node.js, NestJS, and MongoDB — from concept to production on AWS and modern cloud platforms.",
  intro:
    "Full-Stack Software Engineer with 4+ years of experience designing and building scalable web and mobile applications using React, React Native, Expo, TypeScript, Node.js, NestJS, and MongoDB. Experienced in cross-platform mobile development, system architecture, RESTful API integration, and cloud deployments on AWS and modern hosting platforms. Strong focus on performance optimization, maintainability, and delivering production-ready solutions from concept to deployment across web and mobile.",
};

export const NAV_LINKS = [
  { href: "#home", label: "Home", icon: "uil-estate" },
  { href: "#about", label: "About", icon: "uil-user" },
  { href: "#skills", label: "Skills", icon: "uil-file-alt" },
  { href: "#projects", label: "Projects", icon: "uil-apps" },
  { href: "#qualifications", label: "Qualifications", icon: "uil-scenery" },
  { href: "#contact", label: "Contact", icon: "uil-message" },
];

export const SOCIAL_LINKS = [
  {
    href: "https://www.linkedin.com/in/seliya-kumanayaka-9610911b9/",
    icon: "uil-linkedin-alt",
  },
  { href: "https://github.com/SeliyaMindula", icon: "uil-github-alt" },
  { href: "mailto:Seliyakumanayaka18@gmail.com", icon: "uil-envelope" },
];

export const ABOUT_STATS = [
  { icon: "bx-award", title: "Experience", value: "4+ Years Working" },
  { icon: "bx-briefcase-alt", title: "Completed", value: "15+ Projects" },
  { icon: "bx-cloud", title: "Cloud", value: "AWS & Azure" },
];

/**
 * Projects shown in both modes. Optional fields are picked up automatically:
 * `href` (live demo), `github` (source repository URL) and `image`
 * (an imported screenshot, e.g. `import shot from "../assets/shot.png"`).
 */
export const PROJECTS = [
  {
    title: "WebPulses AI",
    subtitle: "AI-Powered Website Analysis Platform",
    description:
      "Built a full-stack SaaS platform for website performance analysis and diagnostics with Next.js frontend and Node.js/NestJS backend — integrating SEO checks, performance insights, and technical diagnostics, deployed on Vercel and Render.",
    tech: ["Next.js", "Node.js", "NestJS", "Vercel", "Render"],
    href: "https://www.webpulsesai.com/",
    featured: true,
  },
  {
    title: "Digitized.lk",
    subtitle: "Multi-Tenant NFC Business Card SaaS Platform",
    description:
      "Personally designed and built a multi-tenant SaaS for NFC-based digital business cards with subdomain tenancy (*.connect.digitized.lk), organization-scoped isolation, subscription tiers, middleware-based tenant resolution, and NFC/QR digital identity sharing.",
    tech: ["React", "Vite", "NestJS", "MongoDB", "AWS"],
  },
  {
    title: "General Election 2025 Results",
    subtitle: "Swarnavahini — Real-Time Live Platform",
    description:
      "Contributed to a high-traffic real-time election results platform with live data visualization and result aggregation during nationwide election coverage.",
    tech: ["Next.js", "Node.js", "NestJS", "Real-Time Data"],
  },
  {
    title: "NFC + QR Event Check-in",
    subtitle: "DS College Award Ceremony MVP",
    description:
      "Built a browser-based event invitation and multi-scene attendance system using NFC and QR with admin dashboard, CSV guest upload, RSVP invite links, real-time scene check-in, NextAuth role-based access, and attendance reporting with CSV export.",
    tech: ["Next.js", "MongoDB Atlas", "NextAuth", "Vercel"],
  },
  {
    title: "Dinosaur Explorer",
    subtitle: "Cinematic 3D Encyclopedia & First-Person Prehistoric World",
    description:
      "Built a cinematic dinosaur encyclopedia covering 70 sourced species with credited Wikimedia Commons imagery, URL-synced search and filters, interactive animated 3D model viewers, and a to-scale compare tool for up to 4 species — plus a first-person Prehistoric World (desktop and touch controls, dinosaur behaviour AI, ambient audio) tuned with chunked culling, draw distances and adaptive quality.",
    tech: ["React", "TypeScript", "three.js", "React Three Fiber", "MUI", "GitHub Pages"],
    href: "https://seliyamindula.github.io/Dinosaur-Explorer/",
  },
  {
    title: "Mangaly",
    subtitle: "Digital Wedding Invitation Studio",
    description:
      "Built a JSON-driven wedding invitation platform where each wedding is one shareable link: four cinematic templates (intro video, wax-seal envelope reveal, night-sky and velvet covers), background music, a live countdown, add-to-calendar (ICS and Google), venue maps, photo galleries, and an RSVP that writes to Google Sheets through Apps Script — plus an editorial marketing site with live template demos and rich WhatsApp link previews.",
    tech: ["React", "TypeScript", "Vite", "Framer Motion", "Vitest", "Vercel"],
    href: "https://wedding-invitation-psi-fawn.vercel.app/",
  },
];

export const SKILL_GROUPS = [
  {
    title: "Frontend Development",
    skills: [
      { name: "React.js", level: "Advanced" },
      { name: "Next.js", level: "Advanced" },
      { name: "Angular", level: "Advanced" },
      { name: "Vue.js", level: "Intermediate" },
      { name: "TypeScript / JavaScript", level: "Advanced" },
      { name: "HTML5 / CSS3 / TailwindCSS", level: "Advanced" },
    ],
  },
  {
    title: "Backend Development",
    skills: [
      { name: "Node.js", level: "Advanced" },
      { name: "NestJS", level: "Advanced" },
      { name: "REST APIs", level: "Advanced" },
      { name: "PHP", level: "Intermediate" },
      { name: "Java", level: "Intermediate" },
      { name: "C# / C++", level: "Intermediate" },
    ],
  },
  {
    title: "Databases",
    skills: [
      { name: "MongoDB", level: "Advanced" },
      { name: "MySQL", level: "Intermediate" },
      { name: "PostgreSQL", level: "Intermediate" },
      { name: "Redis", level: "Intermediate" },
    ],
  },
  {
    title: "Cloud & DevOps",
    skills: [
      { name: "AWS (EC2, S3, Lambda, CloudWatch, IAM)", level: "Advanced" },
      { name: "Azure", level: "Intermediate" },
      { name: "Docker", level: "Intermediate" },
      { name: "CI/CD Pipelines", level: "Advanced" },
      { name: "Vercel / Render", level: "Advanced" },
      { name: "Git / GitHub / GitLab", level: "Advanced" },
    ],
  },
  {
    title: "Mobile Development",
    skills: [
      { name: "React Native", level: "Advanced" },
      { name: "Expo", level: "Advanced" },
      { name: "TypeScript", level: "Advanced" },
      { name: "Cross-Platform UI", level: "Advanced" },
      { name: "REST API Integration", level: "Advanced" },
      { name: "Performance Optimization", level: "Advanced" },
    ],
  },
];

export const EDUCATION = [
  {
    title: "Sri Lanka Institute of Information Technology",
    subtitle: "BSc. Special (Hons) – Information Technology",
    period: "2019 - 2023",
    align: "right",
  },
  {
    title: "Matara Central College",
    subtitle: "GCE Advanced Level",
    period: "2016 - 2018",
    align: "left",
  },
];

export const EXPERIENCE = [
  {
    title: "Equitymatch",
    subtitle: "Software Engineer",
    period: "Jun 2024 - Present",
    align: "right",
    description:
      "Developing and maintaining a cross-platform mobile application with React Native, Expo, and TypeScript while building scalable web features. Collaborating with cross-functional teams to improve performance, integrate RESTful APIs, and deliver reliable production-ready experiences across mobile and backend systems.",
  },
  {
    title: "Yara Technologies (Pvt) Ltd",
    subtitle: "Associate Software Engineer",
    period: "Oct 2022 - Nov 2023",
    align: "left",
  },
  {
    title: "Bluechip Technologies Asia (Pvt) Ltd",
    subtitle: "Internship",
    period: "Jul 2021 - Jan 2022",
    align: "right",
  },
];

export const CONTACT_CARDS = [
  {
    icon: "bx-mail-send",
    title: "Email",
    value: "Seliyakumanayaka18@gmail.com",
    href: "mailto:Seliyakumanayaka18@gmail.com",
  },
  {
    icon: "bxl-whatsapp",
    title: "Whatsapp",
    value: "071-3515771",
    href: "https://api.whatsapp.com/send?phone=0713515771&text=Hello, more information!",
    external: true,
  },
  {
    icon: "bxl-linkedin",
    title: "LinkedIn",
    value: "Seliya Kumanayaka",
    href: "https://www.linkedin.com/in/seliya-kumanayaka-9610911b9/",
    external: true,
  },
];

export const FOOTER_LINKS = [
  { href: "#about", label: "About" },
  { href: "#projects", label: "Projects" },
  { href: "#qualifications", label: "Qualifications" },
  { href: "#skills", label: "Skills" },
];

export const FOOTER_SOCIAL = [
  {
    href: "https://www.linkedin.com/in/seliya-kumanayaka-9610911b9/",
    icon: "bxl-linkedin",
  },
  { href: "https://github.com/SeliyaMindula", icon: "bxl-github" },
  { href: "mailto:Seliyakumanayaka18@gmail.com", icon: "bx-mail-send" },
];
