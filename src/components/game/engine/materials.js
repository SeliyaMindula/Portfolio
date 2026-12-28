import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  IcosahedronGeometry,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  TorusGeometry,
} from "three";

/**
 * Shared geometries and materials. Reusing them keeps GPU memory and
 * shader programs to a minimum; `dispose()` frees everything when the
 * visitor leaves 3D mode.
 */
export const createResources = (textures) => {
  const materials = {
    wall: new MeshStandardMaterial({ color: "#10162a", roughness: 0.72, metalness: 0.22 }),
    floor: new MeshStandardMaterial({
      color: "#ffffff",
      map: textures.get("floor"),
      roughness: 0.38,
      metalness: 0.55,
    }),
    ceiling: new MeshStandardMaterial({ color: "#070a13", roughness: 0.9, metalness: 0.1 }),
    trim: new MeshStandardMaterial({ color: "#1a2139", roughness: 0.35, metalness: 0.7 }),
    desk: new MeshStandardMaterial({ color: "#131a2e", roughness: 0.3, metalness: 0.6 }),
    deskTop: new MeshStandardMaterial({ color: "#1f2945", roughness: 0.18, metalness: 0.45 }),
    dark: new MeshStandardMaterial({ color: "#05070d", roughness: 0.5, metalness: 0.4 }),
    glass: new MeshStandardMaterial({
      color: "#a5b4fc",
      roughness: 0.05,
      metalness: 0.9,
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
      side: DoubleSide,
    }),
    neon: new MeshBasicMaterial({ color: "#ffffff", toneMapped: false }),
    halo: new MeshBasicMaterial({
      map: textures.get("glow"),
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  };

  const geometries = {
    box: new BoxGeometry(1, 1, 1),
    plane: new PlaneGeometry(1, 1),
    cylinder: new CylinderGeometry(1, 1, 1, 40),
    torus: new TorusGeometry(1, 0.035, 12, 96),
    icosa: new IcosahedronGeometry(1, 0),
    octa: new OctahedronGeometry(1, 0),
  };

  const cache = new Map();
  const extra = [];

  /** Basic (unlit) material showing a texture, cached by key. */
  const faceMaterial = (key, { transparent = false, opacity = 1 } = {}) => {
    const id = `face:${key}:${transparent}:${opacity}`;
    if (!cache.has(id)) {
      cache.set(
        id,
        new MeshBasicMaterial({
          map: textures.get(key),
          transparent,
          opacity,
          toneMapped: false,
          depthWrite: !transparent,
        })
      );
    }
    return cache.get(id);
  };

  /** Fresh accent material for effects that animate per station. */
  const accentMaterial = (color, opacity = 1) => {
    const material = new MeshBasicMaterial({
      color: new Color(color),
      transparent: opacity < 1,
      opacity,
      toneMapped: false,
      depthWrite: opacity >= 1,
    });
    extra.push(material);
    return material;
  };

  const dispose = () => {
    Object.values(materials).forEach((material) => material.dispose());
    Object.values(geometries).forEach((geometry) => geometry.dispose());
    cache.forEach((material) => material.dispose());
    extra.forEach((material) => material.dispose());
  };

  return { materials, geometries, faceMaterial, accentMaterial, textures, dispose };
};
