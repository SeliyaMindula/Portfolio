import { CanvasTexture, SRGBColorSpace } from "three";
import { seeded } from "../../world/nature";

/**
 * Canvas-painted atlases for koi, butterflies and flowers. Painting them in
 * the browser keeps the download at zero while giving each species its own
 * recognisable pattern. Every atlas is a row of square cells.
 */

const makeCanvas = (w, h) => {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext("2d") };
};

const toTexture = (canvas) => {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
};

const blob = (ctx, x, y, r, rand) => {
  ctx.beginPath();
  const n = 9;
  for (let i = 0; i <= n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (0.7 + rand() * 0.5);
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr * 0.8;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
};

/**
 * Koi skins: kohaku (white/red), sanke (white/red/black), ogon (orange).
 * Each cell is wrapped around a fish body: u = around, v = head → tail.
 */
export const KOI_VARIANTS = 3;
export const paintKoiAtlas = () => {
  const cell = 256;
  const { canvas, ctx } = makeCanvas(cell * KOI_VARIANTS, cell);
  const rand = seeded(808);
  const variants = [
    { base: "#f6f1e7", spots: ["#d42a12", "#e0381a"], black: 0, many: 11 },
    { base: "#f3efe6", spots: ["#cc2e14"], black: 7, many: 8 },
    { base: "#f27d16", spots: ["#f9a640", "#d9600f"], black: 0, many: 6 },
  ];
  variants.forEach((v, i) => {
    const x0 = i * cell;
    ctx.fillStyle = v.base;
    ctx.fillRect(x0, 0, cell, cell);
    // Back (u near 0.5) carries the pattern; the belly stays pale.
    for (let s = 0; s < v.many; s += 1) {
      ctx.fillStyle = v.spots[s % v.spots.length];
      blob(ctx, x0 + cell * (0.28 + rand() * 0.44), cell * (0.1 + rand() * 0.72), cell * (0.1 + rand() * 0.1), rand);
    }
    ctx.fillStyle = "#151515";
    for (let s = 0; s < v.black; s += 1)
      blob(ctx, x0 + cell * (0.3 + rand() * 0.4), cell * (0.2 + rand() * 0.65), cell * 0.04, rand);
    // Soft scale shimmer.
    ctx.globalAlpha = 0.08;
    ctx.strokeStyle = "#ffffff";
    for (let y = 8; y < cell; y += 10) {
      for (let x = 6; x < cell; x += 12) {
        ctx.beginPath();
        ctx.arc(x0 + x + (y % 20 ? 6 : 0), y, 5, Math.PI * 0.1, Math.PI * 0.9);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    // Pale belly.
    const belly = ctx.createLinearGradient(x0, 0, x0 + cell, 0);
    belly.addColorStop(0, "rgba(250,246,240,0.85)");
    belly.addColorStop(0.22, "rgba(250,246,240,0)");
    belly.addColorStop(0.78, "rgba(250,246,240,0)");
    belly.addColorStop(1, "rgba(250,246,240,0.85)");
    ctx.fillStyle = belly;
    ctx.fillRect(x0, 0, cell, cell);
    // Fin cell strip at the bottom: translucent white with orange rays.
    ctx.fillStyle = i === 2 ? "rgba(250,170,80,0.9)" : "rgba(245,240,232,0.9)";
    ctx.fillRect(x0, cell * 0.9, cell, cell * 0.1);
  });
  return toTexture(canvas);
};

/** Butterfly wings (one wing per cell, body edge on the left): monarch, morpho, swallowtail, cabbage white. */
export const BUTTERFLY_VARIANTS = 4;
export const paintButterflyAtlas = () => {
  const cell = 256;
  const { canvas, ctx } = makeCanvas(cell * BUTTERFLY_VARIANTS, cell);
  const species = [
    { fill: "#f08a1c", edge: "#1a1208", vein: "#1a1208", dots: "#ffffff" },
    { fill: "#2f7de1", edge: "#0b1530", vein: "#123a7a", dots: "#cfe6ff" },
    { fill: "#f6dd5a", edge: "#1d1a10", vein: "#2a2410", dots: "#f6dd5a" },
    { fill: "#f7f5ee", edge: "#9aa0a0", vein: "#c9c9c0", dots: "#3a3a3a" },
  ];
  species.forEach((sp, i) => {
    const x0 = i * cell;
    ctx.save();
    ctx.translate(x0, 0);
    const wing = new Path2D();
    // Forewing (top) and hindwing (bottom), hinged at x = 0.
    wing.moveTo(4, cell * 0.5);
    wing.bezierCurveTo(cell * 0.2, cell * 0.02, cell * 0.85, cell * 0.0, cell * 0.95, cell * 0.2);
    wing.bezierCurveTo(cell * 0.9, cell * 0.38, cell * 0.6, cell * 0.48, cell * 0.45, cell * 0.5);
    wing.bezierCurveTo(cell * 0.75, cell * 0.6, cell * 0.8, cell * 0.85, cell * 0.55, cell * 0.97);
    wing.bezierCurveTo(cell * 0.35, cell * 1.0, cell * 0.12, cell * 0.8, 4, cell * 0.5);
    ctx.fillStyle = sp.fill;
    ctx.fill(wing);
    ctx.clip(wing);
    ctx.strokeStyle = sp.vein;
    ctx.lineWidth = 4;
    for (let v = 0; v < 7; v += 1) {
      const a = -1.2 + v * 0.4;
      ctx.beginPath();
      ctx.moveTo(4, cell * 0.5);
      ctx.quadraticCurveTo(
        cell * 0.4 * Math.cos(a),
        cell * 0.5 + cell * 0.3 * Math.sin(a),
        cell * Math.cos(a),
        cell * 0.5 + cell * 0.6 * Math.sin(a),
      );
      ctx.stroke();
    }
    ctx.lineWidth = cell * 0.09;
    ctx.strokeStyle = sp.edge;
    ctx.stroke(wing);
    ctx.fillStyle = sp.dots;
    for (let d = 0; d < 9; d += 1) {
      const a = -1.1 + d * 0.27;
      ctx.beginPath();
      ctx.arc(
        cell * 0.5 + Math.cos(a) * cell * 0.4,
        cell * 0.5 + Math.sin(a) * cell * 0.42,
        cell * 0.018,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.restore();
  });
  return toTexture(canvas);
};

/** Flower heads seen from above: daisy, poppy, cornflower, cosmos. */
export const FLOWER_VARIANTS = 4;
export const paintFlowerAtlas = () => {
  const cell = 256;
  const { canvas, ctx } = makeCanvas(cell * FLOWER_VARIANTS, cell);
  const rand = seeded(55);
  const kinds = [
    { petals: 16, length: 0.46, width: 0.09, color: "#fbfbf6", shade: "#dcdccf", centre: "#f2b51c", centreR: 0.13 },
    { petals: 5, length: 0.44, width: 0.3, color: "#e0261b", shade: "#a8160f", centre: "#1c1410", centreR: 0.1 },
    { petals: 10, length: 0.44, width: 0.13, color: "#4c74e0", shade: "#2c4cb0", centre: "#2b2f6e", centreR: 0.1 },
    { petals: 8, length: 0.45, width: 0.2, color: "#f08ac0", shade: "#d0609c", centre: "#f6c13a", centreR: 0.1 },
  ];
  kinds.forEach((k, i) => {
    const cx = i * cell + cell / 2;
    const cy = cell / 2;
    for (let p = 0; p < k.petals; p += 1) {
      const a = (p / k.petals) * Math.PI * 2 + rand() * 0.15;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      const g = ctx.createLinearGradient(0, 0, cell * k.length, 0);
      g.addColorStop(0, k.shade);
      g.addColorStop(0.35, k.color);
      g.addColorStop(1, k.color);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(
        cell * k.length * 0.5,
        0,
        cell * k.length * 0.5,
        cell * k.width * 0.5 * (0.85 + rand() * 0.3),
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = k.centre;
    ctx.beginPath();
    ctx.arc(cx, cy, cell * k.centreR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.25)";
    for (let d = 0; d < 30; d += 1) {
      const a = rand() * Math.PI * 2;
      const r = rand() * cell * k.centreR * 0.8;
      ctx.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2, 2);
    }
  });
  return toTexture(canvas);
};
