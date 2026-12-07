// Shared Organic World-Space Wind System for Watercolor Trees & Bushes.
// Replaces synchronized global 10s loops with incommensurate traveling wave fronts,
// predominant world wind direction + cubic per-tree angular eddies, and zero extra draw calls.
import * as THREE from 'three';

export const DEFAULT_WIND = {
  directionDeg: 22,
  speed: 1.0,
  variation: 1.0,
};

/**
 * Converts a compass/plan angle (degrees) into a gently meandering 2D unit wind vector on XZ.
 */
export function windAngleToVec2(deg, simTime = 0, out = new THREE.Vector2()) {
  const rad = THREE.MathUtils.degToRad(deg ?? DEFAULT_WIND.directionDeg);
  const meander = Math.sin(simTime * 0.11) * 0.14 + Math.sin(simTime * 0.047) * 0.08;
  const a = rad + meander;
  out.set(Math.cos(a), Math.sin(a));
  return out;
}

/**
 * Shared GLSL vertex block providing per-tree world-space asynchronous wind evaluation.
 * Declares: uSimTime, uWindDir, uWindVariation, uSwayLag, uWindSpeed.
 * Do NOT redeclare those uniforms in shaders that embed WIND_GLSL_VERTEX.
 */
export const WIND_GLSL_VERTEX = /* glsl */ `
uniform float uSimTime;
uniform vec2 uWindDir;
uniform float uWindVariation;
uniform float uSwayLag;
uniform float uWindSpeed;

float wHash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

struct TreeWind {
  vec2 localDir;
  float trunkBend;
  float canopyBend;
  float boughDroop;
  float gust;
  float flutter;
  float timeOffset;
  float seed;
};

float evalWindWave(vec2 treeXZ, float t, float r1, float r2, float r3, float r4, out float outGust) {
  vec2 mainDir = length(uWindDir) > 1e-4 ? normalize(uWindDir) : vec2(0.927, 0.375);
  vec2 perpDir = vec2(-mainDir.y, mainDir.x);
  float along = dot(treeXZ, mainDir);
  float across = dot(treeXZ, perpDir);

  float f1 = sin(along * 0.34 - t * 0.73 + sin(across * 0.23 + t * 0.29) * 1.45);
  float f2 = sin(along * 0.61 + across * 0.29 - t * 1.19 + r1 * 2.1);
  float f3 = sin(along * 0.17 - across * 0.21 - t * 0.31 + sin(t * 0.13 + across * 0.11) * 2.1);

  float treePulse = 0.5 + 0.5 * sin(t * (0.41 + r3 * 0.33) + r1 * 29.7 + sin(t * (0.19 + r4 * 0.14) + r2 * 17.3) * 2.4);
  float pulseMix = mix(0.75, 0.35 + 0.85 * treePulse, clamp(uWindVariation, 0.0, 1.5));
  float regional = clamp(0.36 + 0.34 * f1 + 0.20 * f2 + 0.16 * f3, 0.0, 1.25);
  outGust = clamp(pow(regional * pulseMix, 1.38) * 1.25, 0.0, 1.45);

  float natFreq = 0.82 + r3 * 0.68;
  float ambient = sin(t * natFreq + r1 * 6.28318 + sin(t * 0.37 + r2 * 9.1) * 0.9) * 0.13;
  float rebound = sin(t * natFreq * 2.13 + r4 * 6.28318) * outGust * 0.20;
  return ambient + outGust * 0.96 + rebound;
}

TreeWind evalTreeWind(mat4 mMat) {
  vec2 treeXZ = mMat[3].xz;
  vec2 qPos = floor(treeXZ * 16.0 + 0.5);
  float r1 = wHash21(qPos);
  float r2 = wHash21(qPos + vec2(17.3, 43.1));
  float r3 = wHash21(qPos + vec2(59.7, 11.9));
  float r4 = wHash21(qPos + vec2(97.1, 71.3));

  vec2 mainDir = length(uWindDir) > 1e-4 ? normalize(uWindDir) : vec2(0.927, 0.375);
  float t = uSimTime * max(0.05, uWindSpeed);

  float u = r2 * 2.0 - 1.0;
  float eddy = sin(t * (0.27 + r3 * 0.19) + r1 * 6.28318) * 0.15 * uWindVariation;
  float devAng = (u * 0.20 + u * u * u * 0.65) * uWindVariation + eddy;
  float cd = cos(devAng);
  float sd = sin(devAng);
  vec2 worldDir = vec2(mainDir.x * cd - mainDir.y * sd, mainDir.x * sd + mainDir.y * cd);

  vec2 mx = vec2(mMat[0].x, mMat[0].z);
  vec2 mz = vec2(mMat[2].x, mMat[2].z);
  vec2 localDir = vec2(
    dot(worldDir, mx / max(length(mx), 1e-4)),
    dot(worldDir, mz / max(length(mz), 1e-4))
  );

  float gust = 0.0;
  float lagGust = 0.0;
  float trunkBend = evalWindWave(treeXZ, t, r1, r2, r3, r4, gust);
  float canopyBend = evalWindWave(treeXZ, t - 0.24 * uSwayLag, r1, r2, r3, r4, lagGust) * 1.15;
  float boughDroop = lagGust * 0.92 + sin(t * (1.5 + r3 * 0.8) + r4 * 5.0) * lagGust * 0.16;
  float flutter = 0.14 + gust * 1.08 + abs(canopyBend - trunkBend) * 1.45;
  float timeOffset = fract(r1 * 13.7 + r4 * 7.3) * 10.0;
  float seed = r1 * 6.28318 + r3 * 13.1;

  return TreeWind(localDir, trunkBend, canopyBend, boughDroop, gust, flutter, timeOffset, seed);
}
`;

export const CUTOUT_GLSL_FRAGMENT = /* glsl */ `
uniform vec3 uCutoutCenter;
uniform vec4 uCutoutParams; // x: enabled (0..1), y: radius, z: feather, w: keepOpacity

float cutoutIgn(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

void applyTreeCutout(vec3 worldPos, inout vec3 col) {
  if (uCutoutParams.x < 0.5) return;
  vec3 ray = uCutoutCenter - cameraPosition;
  float rayLen = length(ray);
  if (rayLen < 1.1) return;
  vec3 rayDir = ray / rayLen;
  vec3 toFrag = worldPos - cameraPosition;
  float proj = dot(toFrag, rayDir);
  if (proj <= 0.25 || proj >= rayLen - 0.14) return;
  float perp = length(toFrag - rayDir * proj);
  float rad = uCutoutParams.y;
  float feather = max(0.05, uCutoutParams.z);
  if (perp > rad + feather) return;
  float wob = sin(worldPos.x * 7.3 + worldPos.z * 6.1) * 0.06 + cos(worldPos.y * 8.5 - worldPos.x * 5.2) * 0.04;
  float d = perp + wob;
  float mask = 1.0 - smoothstep(rad - feather, rad + feather, d);
  float cutProb = mask * (1.0 - uCutoutParams.w);
  if (cutProb > 0.01 && cutoutIgn(gl_FragCoord.xy) < cutProb) discard;
  float rim = smoothstep(rad - feather * 0.8, rad, d) * (1.0 - smoothstep(rad, rad + feather, d));
  col = mix(col, col * 1.14 + vec3(0.03, 0.04, 0.02), rim * 0.35);
}
`;

