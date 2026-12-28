/** Rendering presets. "low" targets phones and integrated GPUs. */
export const QUALITY_PRESETS = {
  high: {
    id: "high",
    label: "High",
    dpr: [1, 1.75],
    antialias: true,
    shadows: true,
    pointLights: true,
    textureScale: 1,
    floatingObjects: 26,
  },
  low: {
    id: "low",
    label: "Performance",
    dpr: [0.7, 1.25],
    antialias: false,
    shadows: false,
    pointLights: false,
    textureScale: 0.6,
    floatingObjects: 12,
  },
};

export const isTouchDevice = () =>
  typeof window !== "undefined" &&
  (window.matchMedia?.("(pointer: coarse)").matches || navigator.maxTouchPoints > 1) &&
  !window.matchMedia?.("(pointer: fine)").matches;

export const detectQuality = () => {
  if (typeof window === "undefined") return "low";
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 8;
  if (isTouchDevice() || cores <= 4 || memory <= 4) return "low";
  return "high";
};
