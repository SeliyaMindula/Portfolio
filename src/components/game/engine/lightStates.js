/**
 * Indoor rooms use several coloured point lights; the outdoor range has its
 * own. Every lit pixel pays for every enabled light, so only the set for the
 * area the visitor is in stays enabled. Both shader variants are compiled up
 * front so switching never stutters.
 */
export const INDOOR_LIGHTS = "indoorLights";
export const OUTDOOR_LIGHTS = "outdoorLights";

export const setLightState = (scene, outdoor) => {
  const indoor = scene.getObjectByName(INDOOR_LIGHTS);
  const outside = scene.getObjectByName(OUTDOOR_LIGHTS);
  if (indoor) indoor.visible = !outdoor;
  if (outside) outside.visible = outdoor;
};

export const precompileLightStates = (gl, scene, camera, currentOutdoor) => {
  try {
    setLightState(scene, !currentOutdoor);
    gl.compile(scene, camera);
    setLightState(scene, currentOutdoor);
    gl.compile(scene, camera);
  } catch (error) {
    setLightState(scene, currentOutdoor);
  }
};
