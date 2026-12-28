import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

/**
 * Procedural textures painted on 2D canvases. No image files are downloaded,
 * which keeps 3D mode fast to load. In-world text is kept short (titles,
 * labels); the full readable content opens in an HTML panel instead.
 */

const FONT = "Inter, 'Segoe UI', system-ui, sans-serif";

const hexToRgba = (hex, alpha) => {
  const value = hex.replace("#", "");
  const n = parseInt(value.length === 3 ? value.replace(/(.)/g, "$1$1") : value, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};

const roundRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

/** Draw wrapped text and return the y position after the last line. */
const wrapText = (ctx, text, x, y, maxWidth, lineHeight, maxLines = 6) => {
  const words = String(text).split(/\s+/);
  let line = "";
  let lines = 0;
  for (let i = 0; i < words.length; i += 1) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      if (lines === maxLines - 1) {
        let clipped = line;
        while (ctx.measureText(`${clipped}…`).width > maxWidth && clipped.length) clipped = clipped.slice(0, -1);
        ctx.fillText(`${clipped}…`, x, y);
        return y + lineHeight;
      }
      ctx.fillText(line, x, y);
      line = words[i];
      y += lineHeight;
      lines += 1;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
  return y;
};

const drawChips = (ctx, chips, x, y, maxWidth, accent, scale) => {
  ctx.font = `600 ${Math.round(22 * scale)}px ${FONT}`;
  const padX = 16 * scale;
  const h = 40 * scale;
  let cx = x;
  let cy = y;
  chips.forEach((chip) => {
    const w = ctx.measureText(chip).width + padX * 2;
    if (cx + w > x + maxWidth) {
      cx = x;
      cy += h + 10 * scale;
    }
    roundRect(ctx, cx, cy, w, h, h / 2);
    ctx.fillStyle = hexToRgba(accent, 0.16);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(accent, 0.55);
    ctx.lineWidth = 2 * scale;
    ctx.stroke();
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText(chip, cx + padX, cy + h * 0.68);
    cx += w + 10 * scale;
  });
  return cy + h;
};

const glassBackground = (ctx, w, h, accent, scale) => {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#0b1122");
  bg.addColorStop(1, "#060913");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w * 0.85, 0, 0, w * 0.85, 0, w * 0.8);
  glow.addColorStop(0, hexToRgba(accent, 0.28));
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = hexToRgba(accent, 0.7);
  ctx.lineWidth = 4 * scale;
  roundRect(ctx, 6 * scale, 6 * scale, w - 12 * scale, h - 12 * scale, 22 * scale);
  ctx.stroke();
};

/** Information panel: kicker, title, short lines and optional chips. */
export const paintPanel = (ctx, w, h, { kicker, title, lines = [], chips = [], accent, footer }) => {
  const s = w / 1024;
  const pad = 64 * s;
  glassBackground(ctx, w, h, accent, s);

  ctx.fillStyle = accent;
  ctx.font = `700 ${Math.round(24 * s)}px ${FONT}`;
  ctx.fillText(String(kicker || "").toUpperCase(), pad, pad + 20 * s);

  ctx.fillStyle = "#f8fafc";
  ctx.font = `700 ${Math.round(54 * s)}px ${FONT}`;
  let y = wrapText(ctx, title, pad, pad + 92 * s, w - pad * 2, 62 * s, 2);

  y += 12 * s;
  ctx.fillStyle = "#cbd5e1";
  ctx.font = `500 ${Math.round(30 * s)}px ${FONT}`;
  lines.forEach((line) => {
    y = wrapText(ctx, line, pad, y + 10 * s, w - pad * 2, 40 * s, 2);
  });

  if (chips.length) drawChips(ctx, chips, pad, y + 14 * s, w - pad * 2, accent, s);

  if (footer) {
    ctx.fillStyle = hexToRgba(accent, 0.9);
    ctx.font = `600 ${Math.round(24 * s)}px ${FONT}`;
    ctx.fillText(footer, pad, h - pad + 12 * s);
  }
};

/** Monitor screen styled as a browser window with the project's details. */
export const paintScreen = (ctx, w, h, { title, subtitle, chips = [], host, accent }) => {
  const s = w / 1024;
  ctx.fillStyle = "#070b16";
  ctx.fillRect(0, 0, w, h);

  // Browser chrome.
  ctx.fillStyle = "#111827";
  ctx.fillRect(0, 0, w, 64 * s);
  ["#f87171", "#fbbf24", "#34d399"].forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc((34 + i * 30) * s, 32 * s, 9 * s, 0, Math.PI * 2);
    ctx.fill();
  });
  roundRect(ctx, 140 * s, 16 * s, w - 180 * s, 32 * s, 16 * s);
  ctx.fillStyle = "#1f2937";
  ctx.fill();
  ctx.fillStyle = "#94a3b8";
  ctx.font = `500 ${Math.round(18 * s)}px ${FONT}`;
  ctx.fillText(host || "project preview", 160 * s, 38 * s);

  const hero = ctx.createLinearGradient(0, 64 * s, w, h);
  hero.addColorStop(0, hexToRgba(accent, 0.38));
  hero.addColorStop(0.55, "#0b1122");
  hero.addColorStop(1, "#070b16");
  ctx.fillStyle = hero;
  ctx.fillRect(0, 64 * s, w, h - 64 * s);

  // Abstract layout blocks hint at an app UI without faking a screenshot.
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  roundRect(ctx, 60 * s, h - 170 * s, 260 * s, 110 * s, 14 * s);
  ctx.fill();
  roundRect(ctx, 340 * s, h - 170 * s, 260 * s, 110 * s, 14 * s);
  ctx.fill();
  roundRect(ctx, 620 * s, h - 170 * s, w - 680 * s, 110 * s, 14 * s);
  ctx.fill();

  const pad = 60 * s;
  ctx.fillStyle = accent;
  ctx.font = `700 ${Math.round(22 * s)}px ${FONT}`;
  ctx.fillText(String(subtitle || "").toUpperCase(), pad, 130 * s, w - pad * 2);
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 ${Math.round(64 * s)}px ${FONT}`;
  const y = wrapText(ctx, title, pad, 205 * s, w - pad * 2, 70 * s, 2);
  drawChips(ctx, chips.slice(0, 5), pad, y + 4 * s, w - pad * 2, accent, s);
};

/** Wide sign with a small kicker above a large label. */
export const paintSign = (ctx, w, h, { kicker, label, accent, arrow }) => {
  const s = h / 256;
  ctx.clearRect(0, 0, w, h);
  roundRect(ctx, 4 * s, 4 * s, w - 8 * s, h - 8 * s, 28 * s);
  ctx.fillStyle = "rgba(6, 9, 19, 0.82)";
  ctx.fill();
  ctx.strokeStyle = hexToRgba(accent, 0.85);
  ctx.lineWidth = 5 * s;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = hexToRgba(accent, 0.95);
  ctx.font = `700 ${Math.round(34 * s)}px ${FONT}`;
  ctx.fillText(String(kicker || "").toUpperCase(), w / 2, 78 * s);
  ctx.fillStyle = "#f8fafc";
  ctx.font = `800 ${Math.round(82 * s)}px ${FONT}`;
  ctx.fillText(arrow ? `${label}  ${arrow}` : label, w / 2, 178 * s, w - 60 * s);
  ctx.textAlign = "left";
};

/** Big transparent hologram title used for the name banner. */
export const paintHologramTitle = (ctx, w, h, { name, title, accent }) => {
  const s = w / 2048;
  ctx.clearRect(0, 0, w, h);
  ctx.textAlign = "center";
  ctx.shadowColor = accent;
  ctx.shadowBlur = 36 * s;
  ctx.fillStyle = "#eef2ff";
  ctx.font = `800 ${Math.round(150 * s)}px ${FONT}`;
  ctx.fillText(name, w / 2, h * 0.52, w - 80 * s);
  ctx.shadowBlur = 18 * s;
  ctx.fillStyle = accent;
  ctx.font = `700 ${Math.round(64 * s)}px ${FONT}`;
  ctx.fillText(String(title).toUpperCase().split("").join(" "), w / 2, h * 0.86, w - 80 * s);
  ctx.textAlign = "left";
  ctx.shadowBlur = 0;
};

/** Square tile with a value and caption (about stats). */
export const paintStat = (ctx, w, h, { title, value, accent }) => {
  const s = w / 512;
  glassBackground(ctx, w, h, accent, s);
  ctx.textAlign = "center";
  ctx.fillStyle = "#f8fafc";
  ctx.font = `800 ${Math.round(64 * s)}px ${FONT}`;
  wrapText(ctx, value, w / 2, h * 0.48, w - 60 * s, 70 * s, 2);
  ctx.fillStyle = accent;
  ctx.font = `700 ${Math.round(30 * s)}px ${FONT}`;
  ctx.fillText(String(title).toUpperCase(), w / 2, h * 0.84);
  ctx.textAlign = "left";
};

/** Repeating floor tile: dark slab with a faint neon seam. */
export const paintFloor = (ctx, w, h) => {
  ctx.fillStyle = "#0b0f1c";
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.025})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
  ctx.strokeStyle = "rgba(129, 140, 248, 0.28)";
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, w - 2, h - 2);
  ctx.strokeStyle = "rgba(129, 140, 248, 0.08)";
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, h);
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();
};

/** Soft radial glow for additive halo sprites. */
export const paintGlow = (ctx, w, h) => {
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  g.addColorStop(0, "rgba(255,255,255,0.9)");
  g.addColorStop(0.35, "rgba(255,255,255,0.25)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
};

export const createCanvasTexture = (width, height, paint, props, options = {}) => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(16, Math.round(width));
  canvas.height = Math.max(16, Math.round(height));
  const ctx = canvas.getContext("2d");
  paint(ctx, canvas.width, canvas.height, props);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = options.anisotropy || 4;
  if (options.repeat) {
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.repeat.set(options.repeat[0], options.repeat[1]);
  }
  return texture;
};

/** Resolve once the web font is ready so canvases do not paint a fallback font. */
export const waitForFonts = async () => {
  if (!document.fonts?.load) return;
  try {
    await Promise.race([
      Promise.all([document.fonts.load(`700 48px Inter`), document.fonts.load(`800 48px Inter`)]),
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ]);
  } catch (error) {
    // Fall back to system fonts.
  }
};
