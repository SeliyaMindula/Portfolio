/**
 * Shader patches shared by the outdoor vegetation and wildlife.
 */

/**
 * Gentle wind sway. Displacement grows with the vertex height (or is applied
 * fully with `tip: true`, for flower heads sitting on top of a stem), and is
 * phased by each instance's world position so neighbours move together.
 */
export const addWind = (material, wind, { strength, height = 1, flutter = 0, tip = false, chain }) => {
  material.onBeforeCompile = (shader) => {
    chain?.(shader);
    shader.uniforms.uWind = wind;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uWind;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 windBase = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        #else
          vec3 windBase = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        #endif
        float windH = ${tip ? "1.0" : `clamp(position.y / ${height.toFixed(2)}, 0.0, 1.0)`};
        float windW = sin(uWind * 1.3 + windBase.x * 0.35 + windBase.z * 0.25) * 0.6 + sin(uWind * 2.7 + windBase.z * 0.5) * 0.4;
        float windF = sin(uWind * 6.0 + position.x * 4.0 + position.z * 3.0) * ${flutter.toFixed(3)};
        transformed.x += (windW * ${strength.toFixed(3)} + windF) * windH * windH;
        transformed.z += (windW * ${(strength * 0.6).toFixed(3)} + windF) * windH * windH;`,
      );
  };
  material.customProgramCacheKey = () => `wind-${strength}-${height}-${flutter}-${tip}-${chain ? "c" : ""}`;
};

/** Select an atlas cell per instance via an `aCell` instanced attribute. */
export const atlasCells = (cells) => (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute float aCell;")
    .replace(
      "#include <uv_vertex>",
      `#include <uv_vertex>\n#ifdef USE_MAP\n  vMapUv = vec2((vMapUv.x + aCell) / ${cells.toFixed(1)}, vMapUv.y);\n#endif`,
    );
};
