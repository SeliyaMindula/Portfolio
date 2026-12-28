import { CanvasTexture, ImageLoader, RepeatWrapping, SRGBColorSpace, TextureLoader } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

/**
 * Photo-scanned CC0 assets for the Waterfall Range (see
 * public/assets/nature/CREDITS.md). About 2 MB in total, fetched in the
 * background after 3D mode opens so they never delay the loading screen.
 */

const BASE = `${process.env.PUBLIC_URL || ""}/assets/nature/`;

const loadImage = (name) => new ImageLoader().loadAsync(BASE + name);

const loadTexture = async (name, { color = false, repeat = null, anisotropy = 8 } = {}) => {
  const texture = await new TextureLoader().loadAsync(BASE + name);
  if (color) texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  if (repeat) texture.repeat.set(repeat[0], repeat[1]);
  texture.anisotropy = anisotropy;
  return texture;
};

/** All mesh geometries in a glTF, each centred on X/Z, resting on y = 0, and scaled to 1 m across. */
const loadGeometries = async (name) => {
  const gltf = await new GLTFLoader().loadAsync(BASE + name);
  const geometries = [];
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((child) => {
    // Skip the set's low-detail duplicates, which use a different UV layout.
    if (!child.isMesh || /^low/i.test(child.name)) return;
    const geometry = child.geometry.clone();
    geometry.applyMatrix4(child.matrixWorld);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    const size = Math.max(box.max.x - box.min.x, box.max.z - box.min.z, box.max.y - box.min.y);
    geometry.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
    geometry.scale(1 / size, 1 / size, 1 / size);
    geometry.computeBoundingSphere();
    geometries.push(geometry);
    child.geometry.dispose();
  });
  return geometries;
};

/** Find each separate leaf in the atlas by scanning for empty columns in the alpha. */
const findLeafRegions = (alpha, width, height) => {
  const filled = new Array(width).fill(false);
  for (let x = 0; x < width; x += 1) {
    for (let y = 0; y < height; y += 2) {
      if (alpha[(y * width + x) * 4] > 120) {
        filled[x] = true;
        break;
      }
    }
  }
  const regions = [];
  let start = -1;
  for (let x = 0; x <= width; x += 1) {
    if (x < width && filled[x]) {
      if (start < 0) start = x;
    } else if (start >= 0) {
      if (x - start > 40) {
        let top = height;
        let bottom = 0;
        for (let y = 0; y < height; y += 1) {
          for (let xx = start; xx < x; xx += 2) {
            if (alpha[(y * width + xx) * 4] > 120) {
              top = Math.min(top, y);
              bottom = Math.max(bottom, y);
              break;
            }
          }
        }
        regions.push({ x: start, y: top, w: x - start, h: bottom - top + 1 });
      }
      start = -1;
    }
  }
  return regions;
};

/**
 * Composite photo leaves (colour + opacity maps) into a dense leafy-branch
 * card with transparency. Tree canopies are built from many of these cards.
 */
const buildLeafClusterTexture = (colorImg, alphaImg, size) => {
  const w = colorImg.width;
  const h = colorImg.height;
  const atlas = document.createElement("canvas");
  atlas.width = w;
  atlas.height = h;
  const actx = atlas.getContext("2d");
  actx.drawImage(alphaImg, 0, 0, w, h);
  const alpha = actx.getImageData(0, 0, w, h).data;
  actx.clearRect(0, 0, w, h);
  actx.drawImage(colorImg, 0, 0, w, h);
  const image = actx.getImageData(0, 0, w, h);
  for (let i = 0; i < image.data.length; i += 4) image.data[i + 3] = alpha[i];
  actx.putImageData(image, 0, 0);

  // Single leaves only (skip the multi-leaf sprig, which is the widest region).
  let regions = findLeafRegions(alpha, w, h);
  if (regions.length > 1) {
    const widest = regions.reduce((a, b) => (b.w > a.w ? b : a));
    regions = regions.filter((r) => r !== widest);
  }
  if (!regions.length) regions = [{ x: 0, y: 0, w, h }];

  // Darker copy for leaves deeper in the cluster.
  const shade = document.createElement("canvas");
  shade.width = w;
  shade.height = h;
  const sctx = shade.getContext("2d");
  const dark = new ImageData(new Uint8ClampedArray(image.data), w, h);
  for (let i = 0; i < dark.data.length; i += 4) {
    dark.data[i] *= 0.62;
    dark.data[i + 1] *= 0.7;
    dark.data[i + 2] *= 0.55;
  }
  sctx.putImageData(dark, 0, 0);

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  let seed = 17;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const twigs = Array.from({ length: 6 }, (_, i) => ({
    angle: -Math.PI / 2 + (i - 2.5) * 0.42 + (rand() - 0.5) * 0.2,
    length: size * (0.34 + rand() * 0.14),
  }));
  const ox = size / 2;
  const oy = size * 0.96;

  // Twigs.
  ctx.lineCap = "round";
  twigs.forEach((twig) => {
    ctx.strokeStyle = "#4a3a28";
    ctx.lineWidth = size * 0.008;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ox + Math.cos(twig.angle) * twig.length, oy + Math.sin(twig.angle) * twig.length);
    ctx.stroke();
  });

  // Leaves along each twig: back layer darker, front layer lit.
  [shade, atlas].forEach((source, layer) => {
    twigs.forEach((twig) => {
      const count = 14;
      for (let i = 0; i < count; i += 1) {
        const t = 0.15 + (i / count) * 0.9;
        const px = ox + Math.cos(twig.angle) * twig.length * t;
        const py = oy + Math.sin(twig.angle) * twig.length * t;
        const side = i % 2 === 0 ? 1 : -1;
        const dir = twig.angle + side * (0.75 + rand() * 0.6) + (layer ? 0.15 : -0.1);
        const r = regions[Math.floor(rand() * regions.length)];
        const leafH = size * (0.1 + rand() * 0.06) * (1 - t * 0.25);
        const leafW = (leafH * r.w) / r.h;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(dir + Math.PI / 2);
        ctx.drawImage(source, r.x, r.y, r.w, r.h, -leafW / 2, -leafH, leafW, leafH);
        ctx.restore();
      }
    });
  });

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
};

export const loadNatureAssets = async ({ anisotropy = 8, leafSize = 1024 } = {}) => {
  const [
    ground,
    groundNor,
    bark,
    barkNor,
    rock,
    rockNor,
    cliff,
    cliffNor,
    fern,
    fernNor,
    leafColor,
    leafAlpha,
    rocks,
    ferns,
  ] = await Promise.all([
    loadTexture("ground_diff.jpg", { color: true, repeat: [7, 6.5], anisotropy }),
    loadTexture("ground_nor.jpg", { repeat: [7, 6.5], anisotropy }),
    loadTexture("bark_diff.jpg", { color: true, repeat: [2, 3], anisotropy }),
    loadTexture("bark_nor.jpg", { repeat: [2, 3], anisotropy }),
    loadTexture("rock_diff.jpg", { color: true, anisotropy }),
    loadTexture("rock_nor.jpg", { anisotropy }),
    loadTexture("cliff_diff.jpg", { color: true, anisotropy }),
    loadTexture("cliff_nor.jpg", { anisotropy }),
    loadTexture("fern_diff.jpg", { color: true, anisotropy }),
    loadTexture("fern_nor.jpg", { anisotropy }),
    loadImage("leaves_color.jpg"),
    loadImage("leaves_alpha.jpg"),
    loadGeometries("rocks.gltf"),
    loadGeometries("fern.gltf"),
  ]);

  const leaves = buildLeafClusterTexture(leafColor, leafAlpha, leafSize);
  const textures = { ground, groundNor, bark, barkNor, rock, rockNor, cliff, cliffNor, fern, fernNor, leaves };

  return {
    textures,
    rocks,
    ferns,
    dispose: () => {
      Object.values(textures).forEach((t) => t.dispose());
      [...rocks, ...ferns].forEach((g) => g.dispose());
    },
  };
};
