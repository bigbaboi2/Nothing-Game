// Seamless Procedural Watercolor Ground & Live Water Surface (replaces legacy open paper book).
// Generates organic multi-biome watercolor ground washes, soft footpaths, wandering rivers & ponds,
// and real planar watercolor reflections directly from WFC tile sockets with zero tile seams or paper assets.
import * as THREE from 'three';
import { CONFIG, TILE_SIZE, PATH_WIDTH, RIVER_WIDTH } from '../core/config.js';
import { MODELS } from '../core/models.js';
import { BIOMES, BIOME_INDEX } from '../core/biomes.js';
import { state } from '../core/state.js';
import {
  waterKind,
  waterUniforms,
  waterGLSL,
  watercolorWaterBodyGLSL,
  WATER_GLOW_GLSL,
  WATER_MIRROR_GLSL,
  REFLECT,
} from '../render/water.js';

const GRID = 32;
const SHIFT = 5;
const MASK = GRID - 1;
const NONE = 0x7fffffff;
const NB = BIOMES.length;
const GROUND_HALF = 38; // extends well past horizon fog end (~20.5) so zero boundary edge is ever visible

export const biomeIndexOf = (cell) => (cell && BIOME_INDEX[cell.biome]) || 0;

// Biome watercolor ground washes (sRGB hex -> converted to linear for lighting)
const GROUND_PALETTES = {
  heartland: { a: '#8c9e59', b: '#b3bc6e', c: '#607842', path: '#ded0aa', edge: '#9a8a62' },
  desert:    { a: '#d4b576', b: '#e8d096', c: '#b48f55', path: '#e3cb99', edge: '#c29c62' },
  snow:      { a: '#dce8f5', b: '#f3f8ff', c: '#b8cce2', path: '#cfddec', edge: '#bfd0e4' },
  blossom:   { a: '#92b85c', b: '#bbd176', c: '#608c45', path: '#ece0be', edge: '#ab9266' },
  pinewood:  { a: '#54714d', b: '#789062', c: '#374e3b', path: '#b29c72', edge: '#564d36' },
};

const FLOWER_MODELS = new Set(['meadow_flowers', 'blossom_garden', 'mushroom_glade']);
const WATER_MODELS = new Set(Object.keys(MODELS).filter((id) => {
  const t = MODELS[id].tags;
  return t && t.includes('water');
}));

function buildPaletteUniforms() {
  const wcA = []; const wcB = []; const wcC = []; const wcP = []; const wcPE = [];
  const col = new THREE.Color();
  for (let b = 0; b < NB; b++) {
    const p = GROUND_PALETTES[BIOMES[b]] || GROUND_PALETTES.heartland;
    col.set(p.a); wcA.push(new THREE.Vector3(col.r, col.g, col.b));
    col.set(p.b); wcB.push(new THREE.Vector3(col.r, col.g, col.b));
    col.set(p.c); wcC.push(new THREE.Vector3(col.r, col.g, col.b));
    col.set(p.path); wcP.push(new THREE.Vector3(col.r, col.g, col.b));
    col.set(p.edge); wcPE.push(new THREE.Vector3(col.r, col.g, col.b));
  }
  return {
    uWcA: { value: wcA },
    uWcB: { value: wcB },
    uWcC: { value: wcC },
    uWcP: { value: wcP },
    uWcPE: { value: wcPE },
  };
}

function socketBits(s, kind) {
  if (!s) return 0;
  return (s.n === kind ? 1 : 0) | (s.e === kind ? 2 : 0) | (s.s === kind ? 4 : 0) | (s.w === kind ? 8 : 0);
}

function hashCell8(cx, cz) {
  let h = (Math.imul(cx | 0, 374761393) + Math.imul(cz | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 26) & 63;
}

export function createBook({ scene, wfc, materials }) {
  const W = CONFIG.world || {};
  const group = new THREE.Group();
  group.name = 'watercolor-ground';
  scene.add(group);

  // 32x32 sliding WFC cell-data torus
  const data = new Uint8Array(GRID * GRID * 4);
  const kx = new Int32Array(GRID * GRID).fill(NONE);
  const kz = new Int32Array(GRID * GRID).fill(NONE);
  const isWaterCell = new Uint8Array(GRID * GRID);
  const cellTex = new THREE.DataTexture(data, GRID, GRID, THREE.RGBAFormat, THREE.UnsignedByteType);
  cellTex.minFilter = THREE.NearestFilter;
  cellTex.magFilter = THREE.NearestFilter;
  cellTex.wrapS = cellTex.wrapT = THREE.RepeatWrapping;
  cellTex.generateMipmaps = false;

  function slot(cx, cz) {
    const i = ((cz & MASK) << SHIFT) | (cx & MASK);
    if (kx[i] === cx && kz[i] === cz) return i;
    kx[i] = cx;
    kz[i] = cz;
    const cell = wfc.get(cx, cz);
    const s = cell && cell.sockets;
    const rBits = socketBits(s, 'river');
    const pBits = socketBits(s, 'path');
    const wk = cell && cell.model ? waterKind(cell.model).kind : 0;
    const isBridge = cell && cell.model === 'bridge' ? 1 : 0;
    const bi = Math.min(NB - 1, Math.max(0, biomeIndexOf(cell)));
    const flw = cell && FLOWER_MODELS.has(cell.model) ? 1 : 0;
    const rot = cell ? ((cell.rot || 0) & 3) : 0;
    const varH = hashCell8(cx, cz);

    const o = i * 4;
    data[o] = (rBits & 15) | ((wk & 7) << 4) | ((isBridge & 1) << 7);
    data[o + 1] = (pBits & 15) | ((bi & 7) << 4) | ((flw & 1) << 7);
    data[o + 2] = (rot & 3) | ((varH & 63) << 2);
    data[o + 3] = 255;
    isWaterCell[i] = (wk > 0 || rBits > 0 || (cell && WATER_MODELS.has(cell.model))) ? 1 : 0;
    cellTex.needsUpdate = true;
    return i;
  }

  const H = TILE_SIZE * 0.5; // 1.0 world unit half-tile
  const RW = (RIVER_WIDTH * 0.5) + 0.015;
  const PW = (PATH_WIDTH * 0.5) + 0.02;
  const pondR = W.pondRadius || 0.62;
  const oasisCfg = (W.ponds && W.ponds.desert_oasis) || [0.12, 0.16, 0.48];
  const iceCfg = (W.ponds && W.ponds.frozen_pond) || [0.08, 0.2, 0.56];

  const U = {
    uCells: { value: cellTex },
    uOff: { value: new THREE.Vector4() },
    uAnchorMod: { value: new THREE.Vector2() },
    uWorld0: { value: new THREE.Vector2() },
    ...buildPaletteUniforms(),
    ...waterUniforms(),
    ...REFLECT.uniforms,
  };

  const uniqueMap = () => {
    const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    t.needsUpdate = true;
    return t;
  };
  const ownMaterials = [];
  let groundMat = null;
  if (materials && typeof materials.paper === 'function') {
    try {
      groundMat = materials.paper({ color: '#ffffff', side: THREE.FrontSide, map: uniqueMap(), fibre: 'none', vary: false });
    } catch {
      groundMat = null;
    }
  }
  if (!groundMat || !groundMat.isMaterial) {
    groundMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.96, metalness: 0, side: THREE.FrontSide, map: uniqueMap() });
    ownMaterials.push(groundMat);
  }

  const prevCompile = groundMat.onBeforeCompile;
  const prevKey = groundMat.customProgramCacheKey;
  groundMat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile.call(groundMat, shader, renderer);
    for (const k in U) shader.uniforms[k] = U[k];
    const hasPools = shader.fragmentShader.includes('uPaperPoolCol') && shader.fragmentShader.includes('varying vec3 vPaperW');

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPg;\nvarying vec4 vReflP;\nuniform mat4 uReflMat;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPg = position.xz;\nvReflP = uReflMat * (modelMatrix * vec4(position.x, 0.0, position.z, 1.0));');

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
varying vec2 vPg;
uniform sampler2D uCells;
uniform vec4 uOff;
uniform vec2 uAnchorMod;
uniform vec2 uWorld0;
uniform vec3 uWcA[${NB}];
uniform vec3 uWcB[${NB}];
uniform vec3 uWcC[${NB}];
uniform vec3 uWcP[${NB}];
uniform vec3 uWcPE[${NB}];
${waterGLSL()}

vec4 fetchCellAt(vec2 ci) {
  ivec2 ic = ivec2(int(floor(mod(ci.x + uAnchorMod.x, ${GRID}.0) + 0.001)), int(floor(mod(ci.y + uAnchorMod.y, ${GRID}.0) + 0.001))) & ${GRID - 1};
  return texelFetch(uCells, ic, 0);
}

float sdNet(vec2 lp, int bits, float hw) {
  const float H = ${H.toFixed(3)};
  if (bits == 0) return 2.5;
  bool n = (bits & 1) != 0;
  bool e = (bits & 2) != 0;
  bool s = (bits & 4) != 0;
  bool w = (bits & 8) != 0;
  int cnt = (n ? 1 : 0) + (e ? 1 : 0) + (s ? 1 : 0) + (w ? 1 : 0);
  if (cnt == 2 && !(n && s) && !(e && w)) {
    vec2 k = vec2(e ? H : -H, n ? -H : H);
    return abs(length(lp - k) - H) - hw;
  }
  float d = 2.5;
  if (n) d = min(d, length(lp - vec2(0.0, clamp(lp.y, -H, 0.0))));
  if (e) d = min(d, length(lp - vec2(clamp(lp.x, 0.0, H), 0.0)));
  if (s) d = min(d, length(lp - vec2(0.0, clamp(lp.y, 0.0, H))));
  if (w) d = min(d, length(lp - vec2(clamp(lp.x, -H, 0.0), 0.0)));
  return d - hw;
}

float sdWaterCell(vec2 lp, int rBits, int wk, int rot, out vec3 wdOut) {
  const float H = ${H.toFixed(3)};
  wdOut = vec3(0.0, 0.0, 1.0);
  if (wk == 1) {
    wdOut = vec3(0.0, 0.0, ${(pondR / H).toFixed(4)});
    return length(lp) - ${pondR.toFixed(4)};
  }
  if (wk == 7 || wk == 6) {
    vec2 u = lp;
    for (int i = 0; i < 3; i++) { if (i < rot) u = vec2(u.y, -u.x); }
    vec3 cfg = (wk == 6)
      ? vec3(${iceCfg[0].toFixed(4)}, ${iceCfg[1].toFixed(4)}, ${iceCfg[2].toFixed(4)})
      : vec3(${oasisCfg[0].toFixed(4)}, ${oasisCfg[1].toFixed(4)}, ${oasisCfg[2].toFixed(4)});
    wdOut = cfg / H;
    return length(u - cfg.xy) - cfg.z;
  }
  float d = sdNet(lp, rBits, ${RW.toFixed(4)});
  if (wk == 5) d = min(d, length(lp) - 0.37);
  return d;
}

vec2 organicWarp(vec2 wp, float amp) {
  float wx = (wNoise(wp + vec2(3.7, 11.2), 0.5) - 0.5) * 1.2 + (wNoise(wp + vec2(-14.1, 7.8), 1.25) - 0.5) * 0.5;
  float wz = (wNoise(wp + vec2(21.5, -6.3), 0.5) - 0.5) * 1.2 + (wNoise(wp + vec2(8.4, 19.1), 1.25) - 0.5) * 0.5;
  return vec2(wx, wz) * amp;
}

float sampleWaterAt(vec2 pos, out vec3 wdOut, out vec4 cellOut, out vec2 lpOut, out vec2 cfOut) {
  const float TILE = ${TILE_SIZE.toFixed(3)};
  const float H = ${H.toFixed(3)};
  vec2 wPos = pos + uWorld0;
  vec2 wShift = organicWarp(wPos, 0.11);
  vec2 pW = pos + wShift;
  cfOut = pW / TILE + 0.5;
  vec2 ci = floor(cfOut);
  lpOut = (cfOut - ci - 0.5) * TILE;
  cellOut = fetchCellAt(ci);
  int rb = int(cellOut.r * 255.0 + 0.5);
  int rBits = rb & 15;
  int wk = (rb >> 4) & 7;
  int rot = int(cellOut.b * 255.0 + 0.5) & 3;
  float sd = sdWaterCell(lpOut, rBits, wk, rot, wdOut);
  float edgeKeep = smoothstep(0.0, 0.25, H - max(abs(lpOut.x), abs(lpOut.y)));
  float mAmp = (wk == 1 || wk == 6 || wk == 7) ? 0.055 * edgeKeep : (rBits > 0 ? 0.065 : 0.0);
  float meand = ((wNoise(wPos + vec2(1.9, 3.1), 1.4) - 0.5) * 1.15 + (wNoise(wPos + vec2(6.3, -2.7), 3.2) - 0.5) * 0.55) * mAmp;
  sd += meand;
  const float blurW = 0.16;
  return smoothstep(blurW, -blurW, sd);
}

void samplePathAt(vec2 pos, out float pDist, out int pBitsOut) {
  const float TILE = ${TILE_SIZE.toFixed(3)};
  vec2 wPos = pos + uWorld0;
  vec2 pW = pos + organicWarp(wPos + vec2(17.4, -9.2), 0.17);
  vec2 pcf = pW / TILE + 0.5;
  vec2 pci = floor(pcf);
  vec2 plp = (pcf - pci - 0.5) * TILE;
  vec4 pc = fetchCellAt(pci);
  pBitsOut = int(pc.g * 255.0 + 0.5) & 15;
  pDist = sdNet(plp, pBitsOut, ${PW.toFixed(4)});
}

vec2 gPageTilt;
vec3 watercolorGroundColor() {
  const float TILE = ${TILE_SIZE.toFixed(3)};
  const float H = ${H.toFixed(3)};
  float T = uWat.x;
  vec2 p = vPg + uOff.xy;
  vec2 wq = p + uWorld0;
  float wpx = max(fwidth(p.x), fwidth(p.y));

  vec3 wd; vec4 d; vec2 lp; vec2 cf;
  float wa = sampleWaterAt(p, wd, d, lp, cf);
  float waW = fwidth(wa);

  int rb = int(d.r * 255.0 + 0.5);
  int gb = int(d.g * 255.0 + 0.5);
  int bb = int(d.b * 255.0 + 0.5);
  int rBits = rb & 15;
  int wk = (rb >> 4) & 7;
  float isBridge = ((rb >> 7) & 1) != 0 ? 1.0 : 0.0;
  float isFlowerTile = ((gb >> 7) & 1) != 0 ? 1.0 : 0.0;
  int rot = bb & 3;

  // Organic warped biome transition across the 4 nearest WFC cells
  vec2 warp = 0.34 * vec2(sin(wq.y * 1.2517 + 1.7 * sin(wq.x * 0.7854)), sin(wq.x * 1.2517 + 1.7 * sin(wq.y * 0.7854) + 2.1))
            + 0.12 * vec2(sin(wq.y * 3.1907 + wq.x * 2.0371), sin(wq.x * 3.1907 - wq.y * 2.0371));
  vec2 cb = cf + warp - 0.5;
  vec2 ib = floor(cb);
  vec2 bt = smoothstep(0.08, 0.92, cb - ib);
  int b0 = min((int(fetchCellAt(ib).g * 255.0 + 0.5) >> 4) & 7, ${NB - 1});
  int b1 = min((int(fetchCellAt(ib + vec2(1.0, 0.0)).g * 255.0 + 0.5) >> 4) & 7, ${NB - 1});
  int b2 = min((int(fetchCellAt(ib + vec2(0.0, 1.0)).g * 255.0 + 0.5) >> 4) & 7, ${NB - 1});
  int b3 = min((int(fetchCellAt(ib + vec2(1.0, 1.0)).g * 255.0 + 0.5) >> 4) & 7, ${NB - 1});
  float w1 = bt.x * (1.0 - bt.y); float w2 = (1.0 - bt.x) * bt.y; float w3 = bt.x * bt.y; float w0 = 1.0 - w1 - w2 - w3;

  #define WMIX(A) (w0 * A[b0] + w1 * A[b1] + w2 * A[b2] + w3 * A[b3])
  vec3 colA = WMIX(uWcA);
  vec3 colB = WMIX(uWcB);
  vec3 colC = WMIX(uWcC);
  vec3 colP = WMIX(uWcP);
  vec3 colPE = WMIX(uWcPE);

  // Seamless layered watercolor ground wash (broad pools + sunlit blooms + soft wet-edge pigment)
  float fBroad = wFbm(wq * 0.42);
  float fBloom = wFbm(wq * 1.15 + vec2(31.4, -18.2));
  float fGrain = wNoise(wq + vec2(5.1, 14.3), 5.5);
  float warmK = smoothstep(0.28, 0.78, fBroad);
  float coolK = smoothstep(0.42, 0.85, fBloom) * (1.0 - 0.55 * warmK);
  vec3 base = mix(colA, colB, warmK * 0.72);
  base = mix(base, colC, coolK * 0.48);

  // Subtle wet-on-wet watercolor pigment rim around washes & soft organic tooth
  float washRing = smoothstep(0.0, 0.16, abs(fBroad - 0.52));
  base *= mix(0.955, 1.0, washRing);
  base *= 0.96 + 0.08 * fGrain;

  // Organic wandering footpath (world-continuous warped SDF + feathered watercolor edge, tapers cleanly at bridges)
  float pDist; int pBits;
  samplePathAt(p, pDist, pBits);
  float pWand = (wNoise(wq + vec2(2.3, 8.7), 2.0) - 0.5) * 0.065 + (wNoise(wq + vec2(-11.1, 4.4), 5.0) - 0.5) * 0.035;
  float pSd = pDist + pWand;
  float bridgeCut = isBridge > 0.5 ? (1.0 - smoothstep(0.28, 0.58, wa)) : 1.0;
  float pm = smoothstep(0.085, -0.055, pSd) * bridgeCut * step(0.5, float(pBits));
  float pVerge = smoothstep(0.19, 0.01, pSd) * (1.0 - pm) * bridgeCut * step(0.5, float(pBits));
  float pWorn = smoothstep(0.02, -0.14, pDist) * pm;

  float snowW = (b0 == 2 ? w0 : 0.0) + (b1 == 2 ? w1 : 0.0) + (b2 == 2 ? w2 : 0.0) + (b3 == 2 ? w3 : 0.0);
  float desertW = (b0 == 1 ? w0 : 0.0) + (b1 == 1 ? w1 : 0.0) + (b2 == 1 ? w2 : 0.0) + (b3 == 1 ? w3 : 0.0);
  float blosW = (b0 == 3 ? w0 : 0.0) + (b1 == 3 ? w1 : 0.0) + (b2 == 3 ? w2 : 0.0) + (b3 == 3 ? w3 : 0.0);

  if (pm + pVerge > 0.005) {
    float grit = wNoise(wq + vec2(9.2, 1.7), 9.0) - 0.5;
    float pFade = mix(0.90, 0.62, snowW) * mix(1.0, 0.80, desertW);
    vec3 pathTone = colP * (0.96 + 0.08 * fBloom + 0.05 * grit);
    pathTone = mix(pathTone, colPE, pWorn * (0.24 + 0.18 * wNoise(wq, 2.5)));
    base = mix(base, mix(base, colPE, 0.36), pVerge * 0.48 * pFade);
    base = mix(base, pathTone, pm * pFade);
  }

  // Painted grass tufts & scattered watercolor wildflowers on grassy meadows
  float openMeadow = (1.0 - pm) * (1.0 - smoothstep(0.05, 0.35, wa)) * (1.0 - snowW * 0.95) * (1.0 - desertW * 0.85);
  if (openMeadow > 0.05) {
    vec2 fg = wq * 4.4;
    vec2 fid = mod(floor(fg), 1120.0);
    float fh = wHash(fid + 3.1);
    float fh2 = wHash(fid + 57.7);
    float fdr = smoothstep(0.45, 0.72, wNoise(wq + vec2(44.2, -12.0), 0.7));
    vec2 fc = (fract(fg) - 0.5) / 4.4 - (vec2(fh, fh2) - 0.5) * 0.12;
    float fr0 = 0.015 + 0.008 * fract(fh * 37.0);
    float petals = length(fc) / (0.80 + 0.20 * cos(atan(fc.y, fc.x) * 5.0 + fh * 6.28));
    float flCov = (1.0 - smoothstep(fr0, fr0 + wpx, petals)) * step(fract(fh * 19.3), 0.03 + 0.18 * fdr + 0.24 * isFlowerTile + 0.14 * blosW) * openMeadow;
    vec3 fCol = mix(vec3(0.95, 0.91, 0.72), mix(vec3(0.96, 0.72, 0.80), vec3(0.92, 0.62, 0.24), step(0.55, fh2)), step(0.38, fract(fh * 13.7)));
    base = mix(base, fCol, flCov * 0.68);
  }

  // Living watercolor water & soft shoreline wash
  vec3 nWd; vec4 nCell; vec2 nLp; vec2 nCf;
  float rcolN = wNoise(vec2(wq.x, 3.0), 11.0);
  float aN = sampleWaterAt(p + vec2(0.03 * sin(wq.y * WKF(2200) + T * 1.3), -(0.12 + 0.18 * rcolN)), nWd, nCell, nLp, nCf);

  vec2 l = lp / H;
  vec2 sc = wq; vec2 tl = vec2(0.0); float ctr = 0.0; float sScale = 1.0;
  bool nR = (rBits & 1) != 0; bool eR = (rBits & 2) != 0; bool sR = (rBits & 4) != 0; bool wR = (rBits & 8) != 0;
  int rCnt = (nR ? 1 : 0) + (eR ? 1 : 0) + (sR ? 1 : 0) + (wR ? 1 : 0);
  if (wk == 1 || wk == 6 || wk == 7) {
    ctr = 1.0 - smoothstep(0.10, 0.95, distance(l, wd.xy) / max(0.1, wd.z));
  } else if (rCnt == 2 && !(nR && sR) && !(eR && wR)) {
    vec2 corner = vec2(eR ? H : -H, nR ? -H : H);
    vec2 r = lp - corner;
    float rl = max(length(r), 1e-3);
    sc = vec2(atan(r.y, -r.x * sign(corner.x)) * 1.2732395 - 1.0, rl - H);
    tl = normalize(vec2(-r.y, r.x));
    if (corner.x * corner.y < 0.0) tl = -tl;
    sScale = 1.2732395;
    ctr = 1.0 - smoothstep(0.0, 0.28, abs(rl - H));
  } else if (eR || wR) {
    sc = lp;
    tl = vec2(1.0, 0.0);
    ctr = 1.0 - smoothstep(0.0, 0.28, abs(lp.y));
  } else {
    sc = lp.yx;
    tl = vec2(0.0, 1.0);
    ctr = 1.0 - smoothstep(0.0, 0.28, abs(lp.x));
  }

  ${watercolorWaterBodyGLSL()}

  // Soft undulation normal across terrain (zero tile crease grooves, zero gutter folds)
  float epsN = 0.25;
  float hX = wFbm((wq + vec2(epsN, 0.0)) * 0.42) - wFbm((wq - vec2(epsN, 0.0)) * 0.42);
  float hZ = wFbm((wq + vec2(0.0, epsN)) * 0.42) - wFbm((wq - vec2(0.0, epsN)) * 0.42);
  gPageTilt = vec2(hX, hZ) * 0.14 * (1.0 - smoothstep(0.3, 0.7, wa));
  return base;
}`)
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = watercolorGroundColor();' + (hasPools ? WATER_GLOW_GLSL : '') + WATER_MIRROR_GLSL)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + mat3(viewMatrix) * vec3(gPageTilt.x, 0.0, gPageTilt.y));');
  };
  groundMat.customProgramCacheKey = () => (prevKey ? prevKey.call(groundMat) : '') + '|wc-ground-v1';
  groundMat.needsUpdate = true;

  const groundGeo = new THREE.PlaneGeometry(GROUND_HALF * 2, GROUND_HALF * 2, 1, 1).rotateX(-Math.PI / 2);
  const page = new THREE.Mesh(groundGeo, groundMat);
  page.name = 'watercolor-ground-plane';
  page.position.y = -0.002;
  page.receiveShadow = true;
  page.frustumCulled = false;
  page.onBeforeRender = () => {
    U.uWat.value.x = state.time || 0;
  };
  group.add(page);

  const centre = { x: 0, z: 0 };
  let first = true;
  const fmod = (a, m) => a - Math.floor(a / m) * m;

  function place(px, pz) {
    if (first) { centre.x = px; centre.z = pz; first = false; }
    centre.x = px;
    centre.z = pz;
    group.position.set(centre.x, 0, centre.z);
    const ax = Math.round(centre.x / TILE_SIZE);
    const az = Math.round(centre.z / TILE_SIZE);
    U.uOff.value.set(centre.x - ax * TILE_SIZE, centre.z - az * TILE_SIZE, 0, 0);
    U.uAnchorMod.value.set(ax & MASK, az & MASK);
    U.uWorld0.value.set(fmod(ax * TILE_SIZE, 256), fmod(az * TILE_SIZE, 256));
    state.book.x = centre.x;
    state.book.z = centre.z;
    state.book.hw = GROUND_HALF;
    state.book.hd = GROUND_HALF;
  }

  let lastRefreshAx = NONE;
  let lastRefreshAz = NONE;
  function refreshCells(force = false) {
    const rad = 15;
    const ax = Math.round(centre.x / TILE_SIZE);
    const az = Math.round(centre.z / TILE_SIZE);
    if (!force && ax === lastRefreshAx && az === lastRefreshAz) return;
    lastRefreshAx = ax;
    lastRefreshAz = az;
    let nw = 0;
    for (let cz = az - rad; cz <= az + rad; cz++) {
      for (let cx = ax - rad; cx <= ax + rad; cx++) {
        const i = slot(cx, cz);
        if (isWaterCell[i] && nw < 256) {
          REFLECT.cells[nw * 2] = cx * TILE_SIZE;
          REFLECT.cells[nw * 2 + 1] = cz * TILE_SIZE;
          nw++;
        }
      }
    }
    REFLECT.count = nw;
  }

  place(0, 0);
  refreshCells(true);

  return {
    group,
    page,
    centre,
    halfWidth: GROUND_HALF,
    halfDepth: GROUND_HALF,
    baked: true,
    bakeAsync(_renderer, onProgress = null) {
      if (onProgress) onProgress(1);
      return Promise.resolve();
    },
    update(_dt, travellerPos) {
      place(travellerPos.x, travellerPos.z);
      refreshCells();
    },
    follow(travellerPos) {
      place(travellerPos.x, travellerPos.z);
      refreshCells();
    },
    settle() {
      refreshCells(true);
    },
    markInk() {},
    setHold() {},
    setTwin() {},
    inkReady() { return true; },
    cellOnPage() { return true; },
    cellTouchesPage() { return true; },
    gutterDip() { return 0; },
    get gutterX() { return 0; },
    dispose() {
      scene.remove(group);
      cellTex.dispose();
      groundGeo.dispose();
      for (const m of ownMaterials) m.dispose();
    },
  };
}
