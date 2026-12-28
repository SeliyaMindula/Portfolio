import { AdditiveBlending, BackSide, Color, NormalBlending, PlaneGeometry, ShaderMaterial, Vector2 } from "three";

/**
 * Water and sky shaders for the Waterfall Range. Shared GLSL keeps the sky
 * seen directly and the sky reflected in the pond consistent.
 */

const NOISE = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
    return v;
  }
`;

const SKY = /* glsl */ `
  const vec3 SUN_DIR = vec3(0.40, 0.42, 0.81);
  vec3 skyColor(vec3 d, float time) {
    float h = d.y;
    vec3 zenith = vec3(0.22, 0.45, 0.80);
    vec3 horizon = vec3(0.86, 0.88, 0.86);
    vec3 col = h > 0.0 ? mix(horizon, zenith, pow(h, 0.45)) : mix(horizon, vec3(0.55, 0.6, 0.55), min(1.0, -h * 3.0));
    // Soft drifting clouds on a dome.
    if (h > 0.02) {
      vec2 uv = d.xz / (h + 0.25) * 1.6 + vec2(time * 0.006, time * 0.002);
      float c = smoothstep(0.52, 0.85, fbm(uv * 1.3));
      col = mix(col, vec3(0.97, 0.97, 0.98), c * smoothstep(0.02, 0.25, h) * 0.85);
    }
    float s = max(dot(d, SUN_DIR), 0.0);
    col += vec3(1.0, 0.93, 0.78) * (pow(s, 900.0) * 6.0 + pow(s, 12.0) * 0.22);
    return col;
  }
`;

export const skyMaterial = () =>
  new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vDir;
      ${NOISE}
      ${SKY}
      void main() { gl_FragColor = vec4(skyColor(normalize(vDir), uTime), 1.0); }
    `,
  });

export const pondMaterial = (fall) =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: { uTime: { value: 0 }, uFall: { value: new Vector2(fall.x, fall.z) } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uFall;
      varying vec2 vUv;
      varying vec3 vWorld;
      ${NOISE}
      ${SKY}
      float heightAt(vec2 q) {
        return noise(q * 1.4 + vec2(uTime * 0.22, uTime * 0.15)) * 0.6 + noise(q * 3.3 - vec2(uTime * 0.31, -uTime * 0.2)) * 0.4;
      }
      void main() {
        vec2 p = vWorld.xz;
        float r = length(vUv - 0.5) * 2.0;
        vec2 e = vec2(0.06, 0.0);
        float hx = heightAt(p + e.xy) - heightAt(p - e.xy);
        float hz = heightAt(p + e.yx) - heightAt(p - e.yx);
        vec2 toFall = p - uFall;
        float d = length(toFall);
        float ring = sin(d * 8.0 - uTime * 6.0) * exp(-d * 0.55);
        vec2 ripple = toFall / max(d, 0.001) * ring * 0.35;
        vec3 n = normalize(vec3(-hx * 1.6 - ripple.x, 1.0, -hz * 1.6 - ripple.y));

        vec3 v = normalize(cameraPosition - vWorld);
        float fres = 0.03 + 0.97 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
        vec3 refl = reflect(-v, n);
        refl.y = abs(refl.y);
        vec3 sky = skyColor(refl, uTime);

        vec3 deep = vec3(0.015, 0.09, 0.09);
        vec3 shallow = vec3(0.12, 0.27, 0.2);
        vec3 col = mix(deep, shallow, smoothstep(0.55, 1.0, r));
        col = mix(col, sky, clamp(fres, 0.0, 1.0) * 0.9);
        float spec = pow(max(dot(refl, SUN_DIR), 0.0), 380.0);
        col += vec3(1.0, 0.95, 0.85) * spec * 4.0;

        float churn = smoothstep(1.9, 0.0, d) * (0.55 + 0.45 * noise(p * 7.0 + uTime * 2.5));
        float shore = smoothstep(0.9, 1.0, r) * noise(p * 9.0 + uTime * 0.6) * 0.5;
        col = mix(col, vec3(0.93, 0.96, 0.97), clamp(churn + shore, 0.0, 1.0));
        // Partly see-through (koi and the pond bed show), more mirror-like at grazing angles.
        float alpha = mix(0.58, 0.97, clamp(fres * 1.4 + churn * 0.6, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha * smoothstep(1.0, 0.975, r));
      }
    `,
  });

/** Curved sheet: pushed out at the lip, widening slightly towards the pool. */
export const waterfallGeometry = (width, height) => {
  const geometry = new PlaneGeometry(width, height, 12, 40);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = (y + height / 2) / height; // 0 at the pool, 1 at the lip
    pos.setX(i, x * (1.12 - t * 0.22));
    pos.setZ(i, Math.pow(t, 2.2) * 0.9 + Math.cos((x / width) * Math.PI) * 0.12);
  }
  geometry.computeVertexNormals();
  return geometry;
};

export const waterfallMaterial = () =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      ${NOISE}
      void main() {
        // Water speeds up as it falls, so streaks stretch and move faster lower down.
        float fall = 1.0 - vUv.y;
        float flow = uTime * (0.8 + fall * 1.4);
        float s1 = noise(vec2(vUv.x * 9.0, vUv.y * 0.55 + flow * 0.5));
        float s2 = noise(vec2(vUv.x * 19.0 + 7.0, vUv.y * 0.9 + flow * 0.7));
        float s3 = noise(vec2(vUv.x * 40.0 + 3.0, vUv.y * 1.6 + flow * 0.95));
        float streak = s1 * 0.45 + s2 * 0.35 + s3 * 0.2;

        vec3 body = vec3(0.40, 0.52, 0.54);
        vec3 white = vec3(0.93, 0.96, 0.98);
        vec3 col = mix(body, white, smoothstep(0.32, 0.78, streak));
        col *= 0.9 + 0.1 * smoothstep(0.9, 1.0, vUv.y);

        float foam = smoothstep(0.22, 0.0, vUv.y) * (0.65 + 0.35 * noise(vec2(vUv.x * 18.0, vUv.y * 12.0 - uTime * 3.0)));
        col = mix(col, white, foam);

        float edgeNoise = noise(vec2(vUv.y * 6.0 - uTime * 1.5, vUv.x * 3.0)) * 0.12;
        float edge = smoothstep(0.0, 0.16 + edgeNoise, vUv.x) * smoothstep(1.0, 0.84 - edgeNoise, vUv.x);
        float lip = smoothstep(1.0, 0.96, vUv.y);
        float alpha = edge * lip * clamp(0.5 + streak * 0.5 + foam * 0.4, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

/**
 * Soft round points. mode 0: mist rising off the pool. mode 1: fast splash
 * spray thrown up where the water lands.
 */
export const pointsMaterial = (color, size, mode, pixelRatio, additive = true) =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: additive ? AdditiveBlending : NormalBlending,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new Color(color) },
      uSize: { value: size * pixelRatio },
      uMode: { value: mode },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform float uSize;
      uniform float uMode;
      varying float vFade;
      void main() {
        vec3 p = position;
        if (uMode < 0.5) {
          float t = fract(uTime * (0.08 + aSeed * 0.06) + aSeed);
          p.y += t * 3.6;
          p.x += sin(t * 5.0 + aSeed * 10.0) * 0.6;
          p.z -= t * 1.6;
          vFade = sin(t * 3.14159) * 0.6;
        } else {
          float t = fract(uTime * (0.9 + aSeed * 0.7) + aSeed * 3.0);
          float a = aSeed * 40.0;
          p.x += cos(a) * t * 0.9;
          p.z -= abs(sin(a)) * t * 0.9;
          p.y += t * 1.9 - t * t * 2.2;
          vFade = (1.0 - t);
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uSize * (8.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vFade;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(uColor, smoothstep(0.5, 0.0, d) * vFade);
      }
    `,
  });
