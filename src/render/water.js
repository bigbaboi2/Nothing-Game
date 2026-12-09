// Living Watercolor Water & Planar Reflection pass (GLSL + uniforms + planar reflector).
// Replaces baked paper/tile water masks with smooth procedural signed-distance water masks.
import * as THREE from 'three';
import { CONFIG, TILE_SIZE } from '../core/config.js';
import { MODELS } from '../core/models.js';
import { BIOMES } from '../core/biomes.js';

const NB = BIOMES.length;

export const WATER_DEFAULTS = {
  enabled: true,
  shoreBlur: 0.16,
  ripple: 0.95,
  reflection: 0.88,
  caustic: 0.08,
  floaters: 1,
  flow: 0.17,
  streak: 0.58,
  mirror: {
    enabled: true,
    scale: 0.5,
    maxWidth: 1024,
    strength: 0.92,
    gain: 0.88,
    tint: 0.58,
    distort: 0.017,
    ice: 0.34,
    band: 0.22,
    clip: 0.03,
    night: 0.62,
    include: ['watercolor-forest', 'persona-konoha', 'life'],
    exclude: ['life_soft'],
    traveller: 'persona-konoha',
    travellerReach: 1.4,
    travellerMeshes: 12,
    travellerInstead: [],
    minQuality: 'med',
  },
  palette: {
    heartland: ['#68bfb0', '#1d8a87', '#efe4c4', '#dc9440'],
    desert: ['#72c2aa', '#1f887f', '#f4e0b4', '#c9c06a'],
    snow: ['#b6c9df', '#8ba4c5', '#f3f7fc', '#f2f6fb'],
    blossom: ['#70c2b0', '#208882', '#f5e4d0', '#f4a3b3'],
    pinewood: ['#549587', '#1c5a58', '#cbc09a', '#c7933d'],
  },
};

export function waterConfig() {
  return { ...WATER_DEFAULTS, ...((CONFIG.book && CONFIG.book.water) || {}) };
}

/** Water kind: 0 none, 1 pond, 2 river N-S, 3 corner, 4 bridge E-W, 5 source, 6 frozen_pond, 7 desert_oasis. */
export function waterKind(id) {
  const m = MODELS[id];
  if (!m || !m.tags || !m.tags.includes('water')) return { kind: 0, disc: null };
  const W = CONFIG.world || {};
  const pd = W.ponds && W.ponds[id];
  if (id === 'frozen_pond') return { kind: 6, disc: pd || [0.08, 0.2, 0.56] };
  if (id === 'desert_oasis') return { kind: 7, disc: pd || [0.12, 0.16, 0.48] };
  if (pd) return { kind: 1, disc: pd };
  if (id === 'pond') return { kind: 1, disc: [0, 0, W.pondRadius || 0.62] };
  const s = m.sockets || {};
  const r = (k) => s[k] === 'river';
  const n = ['n', 'e', 's', 'w'].filter(r).length;
  if (n === 1) return { kind: 5, disc: null };
  if (r('n') && r('s')) return { kind: 2, disc: null };
  if (r('e') && r('w')) return { kind: 4, disc: null };
  if (r('n') && r('e')) return { kind: 3, disc: null };
  return { kind: 2, disc: null };
}

export function waterUniforms() {
  const w = waterConfig();
  const pal = [];
  const c = new THREE.Color();
  for (let b = 0; b < NB; b++) {
    const p = (w.palette && w.palette[BIOMES[b]]) || WATER_DEFAULTS.palette[BIOMES[b]] || WATER_DEFAULTS.palette.heartland;
    for (let i = 0; i < 4; i++) {
      c.set(p[i]);
      pal.push(new THREE.Vector3(c.r, c.g, c.b));
    }
  }
  const on = w.enabled !== false ? 1 : 0;
  return {
    uWat: { value: new THREE.Vector4(0, w.ripple * on, w.reflection, w.floaters) },
    uWat2: { value: new THREE.Vector4(w.flow, w.caustic, w.streak, on) },
    uWatPal: { value: pal },
  };
}

export function waterGLSL() {
  return /* glsl */ `
uniform vec4 uWat;    // x: time (s), y: ripple opacity, z: reflection, w: floaters
uniform vec4 uWat2;   // x: flow speed, y: caustic, z: night streak, w: enabled
uniform vec3 uWatPal[${NB * 4}];
float gWatGlow;
uniform sampler2D uReflTex;
uniform vec4 uRefl;
uniform vec4 uRefl2;
varying vec4 vReflP;
vec4 gWatRefl;
vec3 gWatCol;
float gWatNight = 0.0;
#define WKF(n) (0.02454369 * float(n))
float wHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float wNoise(vec2 x, float f) {
  vec2 q = x * f; vec2 i = floor(q); vec2 u = q - i; u = u * u * (3.0 - 2.0 * u); float P = 256.0 * f;
  return mix(mix(wHash(mod(i, P)), wHash(mod(i + vec2(1.0, 0.0), P)), u.x), mix(wHash(mod(i + vec2(0.0, 1.0), P)), wHash(mod(i + vec2(1.0, 1.0), P)), u.x), u.y);
}
float wFbm(vec2 x) {
  return 0.56 * wNoise(x, 0.5) + 0.30 * wNoise(x + vec2(17.3, 9.1), 1.0) + 0.14 * wNoise(x + vec2(-5.4, 23.7), 2.5);
}
float wLens(vec2 c, float L, float th, float aa) {
  float d = c.x / L; float k = max(1.0 - d * d, 0.0);
  return (1.0 - smoothstep(th * k - aa, th * k + aa, abs(c.y))) * smoothstep(0.0, 0.3, k);
}
float wRiverDash(vec2 sc, int ph, float aa, float sg) {
  const float PER = 0.5; const float RH = 0.105;
  float r; float cy;
  if (ph == 0) { r = floor(sc.y / RH + 0.5); cy = sc.y - r * RH; r = abs(r); }
  else { r = floor(abs(sc.y) / RH); cy = abs(sc.y) - (r + 0.5) * RH; }
  float sx = sc.x + 0.5 * PER * mod(r, 2.0);
  float cx = (fract(sx / PER) - 0.5) * PER;
  float dh = wHash(vec2(mod(floor(sx / PER), 4.0) + 0.5, r + 7.0 * float(ph)));
  float L = 0.11 + 0.1 * fract(dh * 7.1);
  return step(0.4, dh) * wLens(vec2(cx, cy), L, 0.0115 * (1.0 + 0.62 * sg * cx / L), aa);
}
vec2 wPad(vec2 c, float r, float turn, float aa) {
  float len = length(c);
  float ang = atan(c.y, c.x) + turn;
  float notch = smoothstep(0.26, 0.34, abs(mod(ang, 6.2832) - 3.1416));
  float cov = (1.0 - smoothstep(r - aa, r + aa, len)) * max(notch, 1.0 - smoothstep(r * 0.12, r * 0.3, len));
  float rim = smoothstep(r - 0.009 - aa, r - 0.009 + aa, len);
  float vein = (1.0 - smoothstep(0.1, 0.22, abs(sin(ang * 3.5)))) * smoothstep(r * 0.2, r * 0.45, len) * 0.45;
  return vec2(cov, max(rim, vein));
}
`;
}

export const WATER_GLOW_GLSL = /* glsl */ `
if (gWatGlow > 0.0 && uPaperPoolCol.w > 0.0) {
  float nk = clamp(uPaperPoolCol.r * 1.2, 0.0, 1.0);
  gWatNight = nk;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.42, 0.52, 0.7), gWatGlow * nk);
  float wg = 0.0;
  for (int i = 0; i < 6; i++) {
    vec4 pp = uPaperPool[i];
    vec2 dl = vPaperW.xz - pp.xz;
    float sx = dl.x + 0.035 * sin(dl.y * 38.0 - uWat.x * 2.0);
    wg += pp.w * exp(-sx * sx / 0.007) * smoothstep(0.05, 0.3, dl.y) * (1.0 - smoothstep(0.6, 2.1, dl.y)) * (0.55 + 0.45 * sin(dl.y * 64.0 + uWat.x * 1.7));
  }
  totalEmissiveRadiance += gWatGlow * wg * uWat2.z * uPaperPoolCol.rgb;
}`;

export const WATER_MIRROR_GLSL = /* glsl */ `
if (uRefl.x > 0.0 && gWatRefl.z > 0.003) {
  float rwi = 1.0 / max(vReflP.w, 1e-3);
  vec2 ruv = vReflP.xy * rwi + gWatRefl.xy * uRefl.y * rwi;
  vec4 rc = texture2D(uReflTex, ruv);
  if (gWatRefl.w > 0.5) {
    vec2 bs = vec2(uRefl2.w, uRefl2.w * 1.7);
    rc = rc * 0.2 + 0.1 * (texture2D(uReflTex, ruv + bs * vec2(1.0, 0.4)) + texture2D(uReflTex, ruv + bs * vec2(-1.0, -0.4)) + texture2D(uReflTex, ruv + bs * vec2(-0.4, 1.0)) + texture2D(uReflTex, ruv + bs * vec2(0.4, -1.0))
       + texture2D(uReflTex, ruv + bs * vec2(2.0, -0.6)) + texture2D(uReflTex, ruv + bs * vec2(-2.0, 0.6)) + texture2D(uReflTex, ruv + bs * vec2(0.6, 2.0)) + texture2D(uReflTex, ruv + bs * vec2(-0.6, -2.0)));
  }
  vec2 re = smoothstep(vec2(0.0), vec2(0.03), ruv) * (1.0 - smoothstep(vec2(0.97), vec2(1.0), ruv));
  float rcov = clamp(rc.a, 0.0, 1.0) * gWatRefl.z * re.x * re.y;
  float rk = rcov * mix(uRefl.x, uRefl2.x, gWatRefl.w);
  vec3 rcol = rc.rgb / max(rc.a, 0.05);
  float rmx = max(gWatCol.r, max(gWatCol.g, gWatCol.b));
  vec3 rtint = mix(vec3(1.0), gWatCol / max(rmx, 0.05), uRefl.z);
  float rhot = smoothstep(0.9, 2.2, max(rcol.r, max(rcol.g, rcol.b)));
  rcol *= mix(rtint * uRefl.w * mix(vec3(1.0), vec3(0.55, 0.66, 0.82), gWatNight), vec3(uRefl2.z), rhot);
  rk = max(rk, rhot * rcov * mix(1.0, min(1.0, uRefl2.x * 1.5), gWatRefl.w));
  diffuseColor.rgb *= 1.0 - rk;
  totalEmissiveRadiance += rk * rcol;
  if (gWatNight > 0.05 && gWatRefl.w < 0.5) {
    float sk = 0.0;
    for (int i = 1; i <= 4; i++) {
      vec2 su = ruv + vec2(0.0025 * sin(gl_FragCoord.y * 0.21 + uWat.x * 2.0 + float(i)), 0.011 * float(i));
      vec4 s4 = texture2D(uReflTex, su);
      vec3 sc4 = s4.rgb / max(s4.a, 0.05);
      sk += smoothstep(0.95, 2.2, max(sc4.r, max(sc4.g, sc4.b))) * clamp(s4.a, 0.0, 1.0) * (1.0 - 0.2 * float(i));
    }
    float brk = 0.45 + 0.55 * smoothstep(-0.3, 0.6, sin(gl_FragCoord.y * 0.75 + uWat.x * 1.7 + 3.0 * sin(gl_FragCoord.x * 0.05)));
    totalEmissiveRadiance += gWatRefl.z * gWatNight * sk * brk * 0.42 * vec3(1.0, 0.72, 0.38);
  }
}`;

const _placeholder = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
_placeholder.needsUpdate = true;
export const REFLECT = {
  uniforms: {
    uReflTex: { value: _placeholder },
    uReflMat: { value: new THREE.Matrix4() },
    uRefl: { value: new THREE.Vector4(0, 0, 0, 1) },
    uRefl2: { value: new THREE.Vector4(0.3, 1, 1, 0.004) },
  },
  cells: new Float32Array(512),
  count: 0,
  active: false,
  calls: 0,
  target: null,
};

const _R = {
  cam: null, frustum: new THREE.Frustum(), pv: new THREE.Matrix4(), sphere: new THREE.Sphere(new THREE.Vector3(), 1.5),
  camPos: new THREE.Vector3(), rot: new THREE.Matrix4(), look: new THREE.Vector3(), up: new THREE.Vector3(),
  plane: new THREE.Plane(), clip: new THREE.Vector4(), q: new THREE.Vector4(), clear: new THREE.Color(), hidden: [], frames: 0,
  bias: new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1),
};
const QRANK = { low: 0, med: 1, high: 2 };

/** Planar mirror pass for watercolor trees, wooden bridges, Konoha, and sky life. */
export function renderReflection(renderer, scene, camera, width, height, quality = 'high', force = false) {
  const w = waterConfig();
  const m = { ...WATER_DEFAULTS.mirror, ...(w.mirror || {}) };
  const U = REFLECT.uniforms;
  REFLECT.active = false;
  REFLECT.calls = 0;
  U.uRefl.value.x = 0;
  _R.frames++;
  if (w.enabled === false || m.enabled === false || REFLECT.count === 0 || (!force && _R.frames < 3)) return;
  if ((QRANK[quality] ?? 2) < (QRANK[m.minQuality] ?? 1) || !camera.isPerspectiveCamera) return;
  camera.updateMatrixWorld();
  _R.camPos.setFromMatrixPosition(camera.matrixWorld);
  if (_R.camPos.y <= m.clip + 0.05) return;
  _R.pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  _R.frustum.setFromProjectionMatrix(_R.pv);
  let seen = false;
  for (let i = 0; i < REFLECT.count && !seen; i++) {
    _R.sphere.center.set(REFLECT.cells[i * 2], 0, REFLECT.cells[i * 2 + 1]);
    seen = _R.frustum.intersectsSphere(_R.sphere);
  }
  if (!seen) return;

  const tw = Math.max(2, Math.min(m.maxWidth, Math.round(width * m.scale)));
  const th = Math.max(2, Math.round(tw * height / Math.max(1, width)));
  let rt = REFLECT.target;
  if (!rt) {
    const canFloat = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
    rt = REFLECT.target = new THREE.WebGLRenderTarget(tw, th, {
      type: canFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
      depthBuffer: true,
      samples: 0,
    });
    rt.texture.minFilter = rt.texture.magFilter = THREE.LinearFilter;
    rt.texture.generateMipmaps = false;
    rt.texture.name = 'water-mirror';
  } else if (rt.width !== tw || rt.height !== th) {
    rt.setSize(tw, th);
  }

  const vc = _R.cam || (_R.cam = new THREE.PerspectiveCamera());
  _R.rot.extractRotation(camera.matrixWorld);
  _R.look.set(0, 0, -1).applyMatrix4(_R.rot).add(_R.camPos);
  _R.look.y = -_R.look.y;
  vc.position.set(_R.camPos.x, -_R.camPos.y, _R.camPos.z);
  _R.up.set(0, 1, 0).applyMatrix4(_R.rot);
  _R.up.y = -_R.up.y;
  vc.up.copy(_R.up);
  vc.lookAt(_R.look);
  vc.near = camera.near;
  vc.far = camera.far;
  vc.updateMatrixWorld();
  vc.matrixWorldInverse.copy(vc.matrixWorld).invert();
  vc.projectionMatrix.copy(camera.projectionMatrix);
  vc.projectionMatrix.elements[8] *= -1;
  vc.projectionMatrix.elements[12] *= -1;
  U.uReflMat.value.copy(_R.bias).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);

  _R.plane.set(_R.up.set(0, 1, 0), -m.clip).applyMatrix4(vc.matrixWorldInverse);
  const cp = _R.clip.set(_R.plane.normal.x, _R.plane.normal.y, _R.plane.normal.z, _R.plane.constant);
  const pe = vc.projectionMatrix.elements;
  const q = _R.q;
  q.x = (Math.sign(cp.x) + pe[8]) / pe[0];
  q.y = (Math.sign(cp.y) + pe[9]) / pe[5];
  q.z = -1.0;
  q.w = (1.0 + pe[10]) / pe[14];
  cp.multiplyScalar(2.0 / cp.dot(q));
  pe[2] = cp.x;
  pe[6] = cp.y;
  pe[10] = cp.z + 1.0;
  pe[14] = cp.w;
  vc.projectionMatrixInverse.copy(vc.projectionMatrix).invert();

  const hidden = _R.hidden;
  hidden.length = 0;
  for (const o of scene.children) {
    if (o.isLight || !o.visible) continue;
    const skip = !m.include.includes(o.name);
    if (skip) {
      if (o.isMesh || o.isGroup || o.isPoints || o.isLine || o.children.length) {
        o.visible = false;
        hidden.push(o);
      }
      continue;
    }
    for (const c of o.children) {
      if (c.visible && m.exclude.includes(c.name)) {
        c.visible = false;
        hidden.push(c);
      }
    }
  }

  const prevRT = renderer.getRenderTarget();
  const prevBg = scene.background;
  const prevAuto = renderer.shadowMap.autoUpdate;
  const prevNeeds = renderer.shadowMap.needsUpdate;
  const prevAutoClear = renderer.autoClear;
  renderer.getClearColor(_R.clear);
  const prevAlpha = renderer.getClearAlpha();
  const calls0 = renderer.info.render.calls;
  scene.background = null;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = false;
  renderer.autoClear = true;
  renderer.setClearColor(0x000000, 0);
  renderer.setRenderTarget(rt);
  try {
    renderer.render(scene, vc);
  } finally {
    renderer.setRenderTarget(prevRT);
    renderer.setClearColor(_R.clear, prevAlpha);
    renderer.autoClear = prevAutoClear;
    renderer.shadowMap.autoUpdate = prevAuto;
    renderer.shadowMap.needsUpdate = prevNeeds;
    scene.background = prevBg;
    for (const o of hidden) o.visible = true;
    hidden.length = 0;
  }
  REFLECT.active = true;
  REFLECT.calls = renderer.info.render.calls - calls0;
  U.uReflTex.value = rt.texture;
  U.uRefl.value.set(m.strength, m.distort * 0.5 * camera.projectionMatrix.elements[0], m.tint, m.gain);
  U.uRefl2.value.set(m.ice, m.band, m.night, 3.0 / tw);
}

/**
 * Analytical watercolor water body GLSL.
 * Expects in scope: wq, wpx, T, wa, waW, aN, ctr, sc, tl, sScale, wk, isBridge, b0..b3, w0..w3, base, l, rot, wd.
 */
export function watercolorWaterBodyGLSL() {
  const H = (TILE_SIZE / 2).toFixed(3);
  return /* glsl */ `
  gWatGlow = 0.0; gWatRefl = vec4(0.0); gWatCol = vec3(0.0);
  if (wa > 0.002 && uWat2.w > 0.5) {
    float aw = clamp(max(waW, wpx * 1.5) * 0.85, 0.015, 0.14);
    float wm = smoothstep(0.5 - aw, 0.5 + aw, wa);
    #define WPAL(o) (w0 * uWatPal[b0 * 4 + o] + w1 * uWatPal[b1 * 4 + o] + w2 * uWatPal[b2 * 4 + o] + w3 * uWatPal[b3 * 4 + o])
    vec3 cSh = WPAL(0); vec3 cDp = WPAL(1); vec3 cRim = WPAL(2); vec3 cFl = WPAL(3);
    float snowW = (b0 == 2 ? w0 : 0.0) + (b1 == 2 ? w1 : 0.0) + (b2 == 2 ? w2 : 0.0) + (b3 == 2 ? w3 : 0.0);
    float blosW = (b0 == 3 ? w0 : 0.0) + (b1 == 3 ? w1 : 0.0) + (b2 == 3 ? w2 : 0.0) + (b3 == 3 ? w3 : 0.0);
    bool pondK = (wk == 1 || wk == 6 || wk == 7);
    float ice = (wk == 6) ? 1.0 : 0.0;

    float spd = dot(tl, vec2(0.8, 0.6)) * uWat2.x;
    float dpt = clamp(smoothstep(0.52, 0.98, wa) * 0.55 + 0.55 * ctr * ctr, 0.0, 1.0);
    float dpn = dpt + 0.14 * (wNoise(wq, 3.0) - 0.5) + 0.11 * (wNoise(wq + 8.0, 1.0) - 0.5);
    float dst = 0.30 * smoothstep(0.14, 0.24, dpn) + 0.32 * smoothstep(0.38, 0.48, dpn) + 0.36 * smoothstep(0.66, 0.78, dpn);
    float bankB = smoothstep(0.50, 0.60, wa) * (1.0 - smoothstep(0.68, 0.90, wa));
    float clW = clamp(bankB * 0.85, 0.0, 1.0);

    vec3 W = mix(cSh, cDp, mix(dpt, dst, 0.56 * (1.0 - ice)));
    W *= 0.94 + 0.12 * wNoise(wq, 2.5);

    // Subtle bridge shadow cast onto the water beneath a 3D wooden footbridge
    if (isBridge > 0.5) {
      float bSpan = exp(-dot(l, l) * 2.2);
      W *= 1.0 - 0.22 * bSpan;
    }

    // Far-bank reflection band
    float rcol = wNoise(vec2(wq.x, 3.0), 11.0);
    float refl = clamp((wa - aN) * 2.6, 0.0, 1.0) * (0.52 + 0.48 * smoothstep(0.25, 0.6, rcol)) * uWat.z * mix(1.0, 0.4, ice) * (uRefl.x > 0.0 ? uRefl2.y : 1.0);
    refl *= mix(0.72 + 0.28 * sin(wq.y * WKF(3400) + 1.5 * sin(wq.x * WKF(500) + T * 0.9)), 1.0, ice);
    W = mix(W, W * vec3(0.40, 0.54, 0.48) + vec3(0.025, 0.03, 0.005), refl);

    float lilyF = 0.0; float lilyC = 0.0; float foam = 0.0;
    float rip = 0.0; float flo = 0.0; float floInk = 0.0; float floSh = 0.0; vec3 floCol = cFl;
    if (ice < 0.5) {
      float ca = sin(wq.x * WKF(1250) + 1.4 * sin(wq.y * WKF(900) + T * 0.55)) * sin(wq.y * WKF(1500) + 1.2 * sin(wq.x * WKF(1050) - T * 0.4));
      W *= 1.0 + uWat2.y * (smoothstep(0.3, 0.95, ca) - 0.5 * smoothstep(0.3, 0.95, -ca));
      if (pondK) {
        vec2 q = vec2(wq.x - 0.03 * T, wq.y) / vec2(0.5, 0.125);
        vec2 id = mod(floor(q), vec2(512.0, 2048.0));
        float h = wHash(id + 1.7);
        vec2 c = (fract(q) - 0.5) * vec2(0.5, 0.125); c.x += (wHash(id + 9.2) - 0.5) * 0.1;
        rip = step(h, 0.06 + 0.45 * clW) * wLens(c + vec2(0.0, 0.012 * (1.0 - c.x * c.x / 0.0256)), 0.12 + 0.07 * fract(h * 7.3), 0.011, wpx) * (0.4 + 0.6 * (0.5 + 0.5 * sin(T * 0.8 + h * 40.0)));
        vec2 rg = wq / 0.64; vec2 rid = mod(floor(rg), 400.0); float rh = wHash(rid + 11.3);
        vec2 rc = (fract(rg) - 0.5) * 0.64 - (vec2(wHash(rid + 5.1), wHash(rid + 23.9)) - 0.5) * 0.3;
        float rt = fract(T * 0.17 + rh * 9.0);
        float rd = length(rc * vec2(1.0, 1.45));
        float ring = max(max(1.0 - smoothstep(0.004, 0.004 + wpx, abs(rd - (0.02 + 0.15 * rt))), (1.0 - smoothstep(0.004, 0.004 + wpx, abs(rd - (0.012 + 0.1 * rt)))) * 0.75), (1.0 - smoothstep(0.0035, 0.0035 + wpx, abs(rd - (0.006 + 0.05 * rt)))) * 0.55);
        rip = max(rip, step(rh, 0.16 + 0.45 * smoothstep(0.0, 0.6, clW)) * ring * (1.0 - rt) * smoothstep(0.0, 0.12, rt) * 0.82);

        vec2 pg = wq / 0.32; vec2 pid = mod(floor(pg), 800.0); float ph = wHash(pid + 41.3);
        vec2 pc = (fract(pg) - 0.5) * 0.32 - (vec2(wHash(pid + 2.9), wHash(pid + 77.1)) - 0.5) * 0.13 - 0.006 * vec2(sin(T * 0.5 + ph * 30.0), cos(T * 0.41 + ph * 17.0));
        vec2 pl = -pc / ${H};
        for (int i = 0; i < 3; i++) { if (i < rot) pl = vec2(pl.y, -pl.x); }
        float pdc = distance(l + pl, wd.xy) / wd.z;
        float pin = step(ph, 0.22 + 0.28 * smoothstep(0.3, 0.6, pdc) + 0.55 * smoothstep(0.36, 0.6, wNoise(wq + 33.0, 1.5))) * step(pdc, 0.74) * (1.0 - snowW) * uWat.w;
        float pr_ = 0.056 + 0.024 * fract(ph * 5.7);
        vec2 pd2 = wPad(pc, pr_, ph * 6.2832 + 0.25 * sin(T * 0.3 + ph * 9.0), wpx);
        flo = pd2.x * pin; floInk = pd2.y;
        floSh = (1.0 - smoothstep(pr_ - wpx, pr_ + wpx * 3.0, length(pc - vec2(0.014, 0.02)))) * pin;
        floCol = mix(vec3(0.46, 0.54, 0.18), vec3(0.38, 0.48, 0.16), fract(ph * 3.3));
        vec2 lfc = pc - vec2(0.014, -0.01); float lfa = atan(lfc.y, lfc.x); float lfr = length(lfc);
        lilyF = (1.0 - smoothstep(0.03 - wpx, 0.03 + wpx, lfr / (0.7 + 0.3 * cos(lfa * 5.0 + ph * 6.0)))) * pin * step(fract(ph * 11.3), 0.45);
        lilyC = 1.0 - smoothstep(0.009, 0.009 + wpx, lfr);
      } else {
        float present = smoothstep(0.62, 0.76, wNoise(wq + vec2(0.03, 0.0) * T, 2.0) + 0.22 * clW);
        float sgn = spd < 0.0 ? -1.0 : 1.0;
        float fade = smoothstep(0.01, 0.04, abs(spd));
        float streak = 0.0;
        for (int i = 0; i < 2; i++) {
          float fph = fract(T / 7.0 + 0.5 * float(i)); float tau = (fph - 0.5) * 7.0; float wgt = 1.0 - abs(2.0 * fph - 1.0);
          rip += wgt * wRiverDash(vec2(sc.x - spd * sScale * tau, sc.y), i, wpx, sgn);
          float sx2 = sc.x - spd * sScale * tau;
          float rowS = floor(sc.y * 8.0 + 0.5 + 0.5 * float(i));
          float lnS = abs(fract(sc.y * 8.0 + 0.5 * float(i) + 0.12 * sin(sx2 * 3.14159 + rowS)) - 0.5) / 8.0;
          streak += wgt * (1.0 - smoothstep(0.0025, 0.0025 + wpx, lnS)) * smoothstep(0.35, 0.95, sin(sx2 * 6.28318 + rowS * 2.3));
          float fx = (sgn * sc.x - abs(spd) * sScale * tau) * 2.0 + 0.5 * float(i);
          float cls = mod(floor(fx), 4.0);
          vec2 fc = vec2((fract(fx) - 0.5) * 0.5, sgn * sc.y - (mod(cls, 2.0) - 0.5) * 0.22 - (cls - 1.5) * 0.03);
          float fr_ = cls * 1.9 + 0.5 * sin(T * 0.5 + cls * 2.0) + float(i);
          vec2 fq = vec2(fc.x * cos(fr_) - fc.y * sin(fr_), fc.x * sin(fr_) + fc.y * cos(fr_));
          float keep = wgt * fade * step(0.52, wNoise(wq, 1.5) + 0.24 * blosW + 0.12 * snowW - 0.18 * mod(cls + float(i), 2.0)) * uWat.w;
          float shp = mix(wLens(fq, mix(0.05, 0.032, blosW), mix(0.021, 0.016, blosW), wpx), 1.0 - smoothstep(0.062 - wpx, 0.062 + wpx, length(fq) + 0.014 * sin(atan(fq.y, fq.x) * 3.0 + cls)), snowW);
          flo = max(flo, shp * keep);
          floSh = max(floSh, mix(wLens(fq - vec2(0.012, 0.016), 0.055, 0.024, wpx * 2.0), 1.0 - smoothstep(0.066, 0.075, length(fq - vec2(0.012, 0.016))), snowW) * keep);
          floInk = max(floInk, (1.0 - smoothstep(0.0, 0.004 + wpx, abs(fq.y))) * 0.45 * (1.0 - snowW));
        }
        rip *= present;
        W = mix(W, W * 1.1 + vec3(0.02, 0.03, 0.03), streak * fade * 0.48 * smoothstep(0.60, 0.85, wa) * smoothstep(0.35, 0.65, wNoise(wq + 50.0, 1.5)));
        float fz = 0.0;
        if (wk == 3) fz = bankB * smoothstep(0.02, 0.14, sc.y);
        else if (isBridge > 0.5) fz = (1.0 - smoothstep(0.03, 0.18, abs(abs(sc.x) - 0.36))) * smoothstep(0.56, 0.72, wa);
        if (fz > 0.01) {
          float fn = wNoise(wq + vec2(0.012 * sin(T * 0.7 + wq.y * 9.0), 0.012 * cos(T * 0.6 + wq.x * 9.0)), 24.0);
          foam = smoothstep(0.6, 0.7, fn * (0.55 + 0.6 * wNoise(wq + 2.0, 6.0))) * fz * (0.6 + 0.4 * sin(T * 1.6 + wNoise(wq, 3.0) * 25.0));
        }
      }
    } else {
      float sh = smoothstep(0.55, 0.95, sin((wq.x * 0.8 + wq.y) * WKF(260) + 2.0 * wNoise(wq, 2.0)));
      W = mix(W, cRim, sh * 0.3);
      vec2 kg = wq / 0.5; vec2 kid = mod(floor(kg), 512.0); float kh = wHash(kid + 3.3);
      vec2 kc = (fract(kg) - 0.5) * 0.5 - (vec2(kh, wHash(kid + 8.8)) - 0.5) * 0.2;
      float kr = 0.11 + 0.1 * fract(kh * 9.1);
      rip = (1.0 - smoothstep(0.0035, 0.0035 + wpx, abs(length(kc * vec2(1.0, 1.25 + 0.5 * kh)) - kr))) * step(0.25, kh) * 0.65;
    }

    float inner = smoothstep(0.60, 0.88, wa);
    gWatCol = W;
    float rw1 = sin(wq.y * WKF(1700) + T * 1.5 + 1.8 * sin(wq.x * WKF(260) + T * 0.45));
    float rw2 = sin(wq.y * WKF(4100) - T * 2.2 + 1.2 * sin(wq.x * WKF(610) - T * 0.7));
    gWatRefl.xy = vec2(rw1 + 0.45 * rw2, 0.35 * rw2) * (1.0 - ice);
    gWatRefl.z = wm * smoothstep(0.5, 0.66, wa) * (1.0 - clamp(rip * inner * (ice > 0.5 ? 0.8 : uWat.y), 0.0, 1.0)) * (1.0 - flo * inner)
      * mix(0.82 + 0.18 * smoothstep(-0.75, -0.35, rw2), 1.0, ice) * mix(1.0, 0.8, ctr * ctr);
    gWatRefl.w = ice;
    W = mix(W, W * 0.72, floSh * inner * 0.52);
    rip = max(rip, foam);
    W = mix(W, mix(cRim, vec3(1.0), 0.55), rip * inner * (ice > 0.5 ? 0.75 : uWat.y));
    W = mix(W, mix(floCol, mix(floCol * 0.64, mix(cRim, vec3(1.0), 0.25), pondK ? step(0.5, floInk) : 0.0), floInk * (pondK ? 1.0 : 0.6)), flo * inner);
    W = mix(W, mix(vec3(0.99, 0.87, 0.85), vec3(0.95, 0.62, 0.14), lilyC), lilyF * inner);
    // Soft wet pigment darkening at shallow shoreline (watercolor bloom)
    W *= 1.0 - 0.34 * wm * (1.0 - smoothstep(0.50, 0.62, wa));

    // Organic wet sandy/pebbly shoreline wash outside the water edge (replaces cut-paper rim)
    float shF = 0.08 * (wNoise(wq, 4.0) - 0.5);
    float bankBand = smoothstep(0.06, 0.48, wa + shF) * (1.0 - wm);
    float rimSoft = smoothstep(0.32, 0.50, wa + shF * 0.6) * (1.0 - wm);
    vec3 sandBank = mix(base * vec3(1.06, 1.01, 0.88), cRim * 0.86, 0.36);
    base = mix(base, sandBank * (0.94 + 0.12 * wNoise(wq, 9.0)), bankBand * 0.58);
    base = mix(base, mix(base * 0.82, cSh * 0.92, 0.22), rimSoft * 0.38);
    base = mix(base, W, wm);
    gWatGlow = wm;
  }
  `;
}
