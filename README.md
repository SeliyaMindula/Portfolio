# Seliya Mindula Kumanayaka — Portfolio

Personal portfolio with two ways to browse the same content:

- **Classic portfolio**: the original fast, scrollable single page (Home, About, Skills, Projects, Qualifications, Contact).
- **Explore in 3D**: a first-person walk through a futuristic developer workspace with six rooms: Welcome, Technical Skills, Experience, Projects, Education and Contact. Through the atrium's south door is the **Waterfall Range**, an outdoor valley with a waterfall, a koi pond, butterflies and wildflower meadows, plus a 45-second target-practice mini game (best score saved in the browser).

Live site: https://seliyamindula.github.io/Portfolio/

## URLs

| URL | Opens |
| --- | --- |
| `/Portfolio/` | Landing screen with the choice of 3D or classic |
| `/Portfolio/#home` (and any section hash such as `#projects`) | Classic portfolio directly, so existing links keep working |
| `/Portfolio/#3d` | 3D workspace. Browsers without WebGL fall back to the classic portfolio |
| `/Portfolio/?debug3d#3d` | 3D workspace with an FPS / draw-call overlay |

## Editing content

All professional information lives in **`src/data/portfolio.js`**, and both modes read from it. Add a project, job, skill group or qualification there and it appears in the classic page **and** as a new station in the 3D world.

Optional project fields are picked up automatically in both places where supported:

- `href`: live demo link.
- `github`: source repository link.
- `image`: an imported screenshot, shown in the 3D project panel.

The CV file is `src/assets/SeliyaCV.pdf`.

## 3D controls

| Desktop | Mobile |
| --- | --- |
| W A S D move, mouse look (pointer lock) | Left joystick to move |
| Shift sprint, ← → turn without a mouse | Drag anywhere to look, Sprint toggle |
| E interact / close panel | Interact button |
| Click, F or Space fire (Waterfall Range game) | Fire button |
| Esc or M pause menu (fast travel, settings, exit) | Menu and Exit 3D buttons |

## Architecture

```
src/
  App.js                          mode switch + fade transitions; 3D code is lazy-loaded
  context/PortfolioModeContext    landing | classic | game, synced with the URL hash
  data/portfolio.js               single source of truth for all content
  components/
    mode/                         ModeLanding (selector), ClassicPortfolio, GameErrorBoundary, WebglNotice
    common/WebGLGuard             hides decorative WebGL effects if WebGL is missing or fails
    game/
      GameExperience.jsx          phase flow (loading, briefing, playing, paused, reading), pointer lock, keys
      GameCanvas.jsx              R3F canvas, adaptive resolution, shader pre-compile, context-loss handling
      FirstPersonController.jsx   movement, look, collisions, interaction targeting
      Environment.jsx             floor, instanced walls and neon trims, lights, environment map
      rooms/                      WelcomeRoom, SkillsRoom, ExperienceRoom, ProjectsRoom, EducationRoom, ContactRoom,
                                  NatureRange (sky, terrain, trees, cliffs, pond, waterfall shaders)
      RangeGame.jsx               target-practice round: targets, hit detection, blaster, tracer, bursts
      ui/                         LoadingScreen, BriefingScreen, GameHUD (+ minimap), PauseMenu,
                                  InteractionPanel, MobileControls
      engine/                     collision, interaction, procedural textures, shared materials, quality presets,
                                  range rules (range.js), synthesised Web Audio sound (audio.js)
      world/                      floor plan (layout.js), data-driven stations (stations.js), outdoor layout (nature.js)
```

Design decisions:

- **No 3D cost for classic visitors.** three.js and the scene are separate chunks downloaded only when "Explore in 3D" is chosen. Hovering the button preloads them.
- **Photo-real nature, streamed in the background.** The valley uses a 1.7 MB pack of CC0 photo-scanned assets in `public/assets/nature/` (see its `CREDITS.md`): Poly Haven rocks, ferns and ground/cliff textures, and ambientCG bark and leaves. It downloads only after 3D mode opens; until then a lightweight procedural version is shown. Koi, butterfly and flower patterns are painted on canvases in the browser.
- **Procedural assets.** Geometry is built from primitives, and signs and screens are painted on canvases at load time, so no model or texture files are downloaded. Readable content opens in HTML panels rather than in 3D textures.
- **Collisions** use a lightweight circle-against-box solver with wall sliding, which is far smaller than a physics engine for a flat floor plan.
- **Performance**: instanced meshes for walls and trims, shared geometries and materials, a static shadow map rendered once, adaptive pixel ratio, render-on-demand while paused, and a lower "Performance" preset that is chosen automatically on phones and low-core devices. Everything is disposed on exit.
- **Accessibility**: keyboard-only play with arrow-key turning, focus-managed dialogs, reduced-motion support (no bobbing or animations), and the classic page is one click away everywhere.

## Development

```bash
npm install
npm start          # http://localhost:3000/Portfolio
npm run test:ci    # unit tests (world layout, collisions, reachability, mode routing, app flow)
npm run build      # production build in build/
```

Use Node 18, 20 or 22, the same versions CI uses.

## Environment variables

None are required. `.env.example` documents optional overrides for the EmailJS contact form IDs. These are EmailJS public identifiers, which are designed to be used in browser code. No secrets are stored in this repository.

## Deployment

**GitHub Pages (current).** Pushing to `main` runs `.github/workflows/node.js.yml`. It builds and tests on Node 18, 20 and 22, then publishes `build/` to the `gh-pages` branch. The `homepage` field in `package.json` keeps assets under `/Portfolio/`. `npm run deploy` (gh-pages) also works for manual deploys.

**Vercel.** Import the repository. `vercel.json` builds with `PUBLIC_URL=/` so assets load from the domain root. Hash-based navigation means no rewrites are needed.
