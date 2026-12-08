// Watercolor Wooden Footbridge — arched hand-hewn timber planks, curved stringers & handrails,
// painted wood-grain shader with backface ink contour, and biome-adaptive mossy/leafy clusters.
import * as THREE from 'three';
import { getPalette } from './palettes.js';
import {
  makeBotanicalLeafAtlas,
  makeCurvedLeafGeometry,
  LEAF_ATLAS_COLS,
  LEAF_ATLAS_ROWS,
  LEAF_TILE_COUNT,
} from '../player/konoha.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 1831565813) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Gentle bridge arch height matching world.js bridge deck profile (rot 0: path along Z, river along X). */
function archY(z) {
  const u = Math.max(-1, Math.min(1, z / 0.88));
  const c = Math.cos(u * Math.PI * 0.5);
  return 0.018 + 0.145 * Math.pow(Math.max(0, c), 1.45);
}

function mergeGeos(geos) {
  let totalV = 0;
  let totalI = 0;
  for (const g of geos) {
    totalV += g.attributes.position.count;
    totalI += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(totalV * 3);
  const norm = new Float32Array(totalV * 3);
  const uv = new Float32Array(totalV * 2);
  const shade = new Float32Array(totalV);
  const idx = new Uint32Array(totalI);
  let vOff = 0;
  let iOff = 0;
  for (const g of geos) {
    const count = g.attributes.position.count;
    pos.set(g.attributes.position.array, vOff * 3);
    norm.set(g.attributes.normal.array, vOff * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, vOff * 2);
    if (g.attributes.aShade) shade.set(g.attributes.aShade.array, vOff);
    else shade.fill(0.5, vOff, vOff + count);
    if (g.index) {
      const gi = g.index.array;
      for (let k = 0; k < gi.length; k++) idx[iOff + k] = gi[k] + vOff;
      iOff += gi.length;
    } else {
      for (let k = 0; k < count; k++) idx[iOff + k] = k + vOff;
      iOff += count;
    }
    vOff += count;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  merged.setAttribute('aShade', new THREE.BufferAttribute(shade, 1));
  merged.setIndex(new THREE.BufferAttribute(idx, 1));
  merged.computeBoundingSphere();
  return merged;
}

function tagShade(geo, val) {
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n);
  arr.fill(val);
  geo.setAttribute('aShade', new THREE.BufferAttribute(arr, 1));
  return geo;
}

let cachedWoodGeo = null;
let cachedLeafGeo = null;
let cachedLeafTex = null;

function getWoodGeometry() {
  if (cachedWoodGeo) return cachedWoodGeo;
  const rng = mulberry32(442019);
  const parts = [];

  // 1. 13 arched hand-hewn wooden deck planks
  const PLANK_COUNT = 13;
  for (let i = 0; i < PLANK_COUNT; i++) {
    const t = i / (PLANK_COUNT - 1);
    const z = -0.82 + t * 1.64;
    const y = archY(z);
    const zNext = Math.min(0.86, z + 0.04);
    const zPrev = Math.max(-0.86, z - 0.04);
    const slope = Math.atan2(archY(zNext) - archY(zPrev), zNext - zPrev);

    const w = 0.66 + (rng() - 0.5) * 0.055;
    const h = 0.036 + (rng() - 0.5) * 0.006;
    const d = 0.112 + (rng() - 0.5) * 0.012;
    const g = new THREE.BoxGeometry(w, h, d, 3, 1, 1);
    // Subtle hand-carved organic bow on vertices
    const gp = g.attributes.position;
    for (let v = 0; v < gp.count; v++) {
      const vx = gp.getX(v);
      const vy = gp.getY(v);
      gp.setY(v, vy + (Math.abs(vx) < w * 0.25 ? 0.004 : -0.002));
    }
    g.computeVertexNormals();
    g.rotateX(-slope + (rng() - 0.5) * 0.03);
    g.rotateY((rng() - 0.5) * 0.035);
    g.rotateZ((rng() - 0.5) * 0.025);
    g.translate((rng() - 0.5) * 0.012, y, z);
    tagShade(g, 0.58 + (rng() - 0.5) * 0.34);
    parts.push(g);
  }

  // 2. Two curved timber arch stringers under the deck
  for (const side of [-1, 1]) {
    const pts = [];
    for (let s = 0; s <= 8; s++) {
      const z = -0.88 + (s / 8) * 1.76;
      pts.push(new THREE.Vector3(side * 0.265, archY(z) - 0.048, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const g = new THREE.TubeGeometry(curve, 16, 0.034, 7, false);
    tagShade(g, 0.26);
    parts.push(g);
  }

  // 3. Four stout wooden pilings planted into riverbanks
  for (const side of [-1, 1]) {
    for (const pz of [-0.46, 0.46]) {
      const topY = archY(pz) - 0.02;
      const botY = -0.15;
      const len = topY - botY;
      const g = new THREE.CylinderGeometry(0.036, 0.046, len, 7);
      g.translate(side * 0.29, botY + len * 0.5, pz);
      tagShade(g, 0.20);
      parts.push(g);
    }
  }

  // 4. Eight hand-carved handrail posts + curved upper & lower rails
  const postZs = [-0.72, -0.24, 0.24, 0.72];
  for (const side of [-1, 1]) {
    const railPtsTop = [];
    const railPtsMid = [];
    for (let i = 0; i < postZs.length; i++) {
      const pz = postZs[i];
      const baseY = archY(pz) - 0.03;
      const isEnd = i === 0 || i === postZs.length - 1;
      const postH = (isEnd ? 0.31 : 0.28) + (rng() - 0.5) * 0.015;
      const leanX = side * (0.016 + rng() * 0.012);
      const leanZ = (rng() - 0.5) * 0.018;
      const g = new THREE.CylinderGeometry(isEnd ? 0.028 : 0.023, isEnd ? 0.036 : 0.030, postH, 7);
      g.rotateZ(-leanX * 2.2);
      g.rotateX(leanZ * 1.8);
      g.translate(side * 0.345 + leanX * 0.5, baseY + postH * 0.5, pz);
      tagShade(g, isEnd ? 0.48 : 0.42);
      parts.push(g);

      // Small rounded wooden cap on end posts
      if (isEnd) {
        const cap = new THREE.SphereGeometry(0.033, 7, 5);
        cap.scale(1, 0.78, 1);
        cap.translate(side * 0.345 + leanX, baseY + postH + 0.008, pz);
        tagShade(cap, 0.62);
        parts.push(cap);
      }

      railPtsTop.push(new THREE.Vector3(side * 0.348 + leanX * 0.8, baseY + postH - 0.032, pz));
      railPtsMid.push(new THREE.Vector3(side * 0.342 + leanX * 0.45, baseY + postH * 0.50, pz));
    }
    const topRail = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPtsTop), 18, 0.020, 6, false);
    tagShade(topRail, 0.65);
    parts.push(topRail);

    const midRail = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPtsMid), 16, 0.013, 5, false);
    tagShade(midRail, 0.44);
    parts.push(midRail);
  }

  cachedWoodGeo = mergeGeos(parts);
  return cachedWoodGeo;
}

function getBridgeLeafGeometry() {
  if (cachedLeafGeo) return cachedLeafGeo;
  const rng = mulberry32(991043);
  const base = makeCurvedLeafGeometry();
  const COUNT = 28;
  const inst = new THREE.InstancedBufferGeometry();
  inst.index = base.index;
  inst.attributes.position = base.attributes.position;
  inst.attributes.normal = base.attributes.normal;
  inst.attributes.uv = base.attributes.uv;

  const aOffset = new Float32Array(COUNT * 4); // x, y, z, scale
  const aRot = new Float32Array(COUNT * 4);    // yaw, pitch, tile, phase

  // Anchor small mossy/ivy leaf tufts around the 4 corner posts & mid rails
  const anchors = [
    [-0.36, -0.72], [0.36, -0.72], [-0.36, 0.72], [0.36, 0.72],
    [-0.35, -0.24], [0.35, -0.24], [-0.35, 0.24], [0.35, 0.24],
    [-0.32, -0.46], [0.32, 0.46],
  ];
  for (let i = 0; i < COUNT; i++) {
    const anc = anchors[i % anchors.length];
    const side = anc[0] < 0 ? -1 : 1;
    const z = anc[1] + (rng() - 0.5) * 0.20;
    const x = anc[0] + side * (0.01 + rng() * 0.05) + (rng() - 0.5) * 0.04;
    const y = archY(z) + (rng() < 0.45 ? 0.02 + rng() * 0.12 : 0.18 + rng() * 0.11);
    const sc = 0.42 + rng() * 0.42;
    aOffset[i * 4 + 0] = x;
    aOffset[i * 4 + 1] = y;
    aOffset[i * 4 + 2] = z;
    aOffset[i * 4 + 3] = sc;

    aRot[i * 4 + 0] = rng() * Math.PI * 2;
    aRot[i * 4 + 1] = -0.35 + rng() * 0.75;
    aRot[i * 4 + 2] = Math.floor(rng() * LEAF_TILE_COUNT);
    aRot[i * 4 + 3] = rng();
  }
  inst.setAttribute('aOffset', new THREE.InstancedBufferAttribute(aOffset, 4));
  inst.setAttribute('aRot', new THREE.InstancedBufferAttribute(aRot, 4));
  inst.instanceCount = COUNT;
  cachedLeafGeo = inst;
  return cachedLeafGeo;
}

function getLeafAtlas() {
  if (!cachedLeafTex) cachedLeafTex = makeBotanicalLeafAtlas();
  return cachedLeafTex;
}

const WOOD_VERT = /* glsl */ `
  attribute float aShade;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying vec2 vUv;
  varying float vShade;
  void main() {
    vUv = uv;
    vShade = aShade;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WOOD_FRAG = /* glsl */ `
  uniform vec3 uWoodLight;
  uniform vec3 uWoodMid;
  uniform vec3 uWoodDark;
  uniform vec3 uLightDir;
  uniform float uNightMix;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying vec2 vUv;
  varying float vShade;

  float h21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
  }
  float n2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  void main() {
    vec3 N = normalize(vNormalW);
    vec3 L = normalize(uLightDir);
    vec3 V = normalize(cameraPosition - vWorldPos);

    // Painterly wood-grain + watercolor paper tooth
    float grain = n2(vec2(vWorldPos.x * 16.0 + vWorldPos.z * 6.0, vWorldPos.y * 28.0 + vWorldPos.z * 20.0));
    float streak = sin(vWorldPos.x * 46.0 + grain * 5.2 + vWorldPos.z * 14.0) * 0.5 + 0.5;
    float tooth = (n2(vWorldPos.xz * 26.0) - 0.5) * 0.14;

    float wrapNdl = clamp((dot(N, L) + 0.30) / 1.30, 0.0, 1.0);
    float upBias = smoothstep(-0.4, 0.85, N.y) * 0.18;
    float tone = clamp(wrapNdl * 0.72 + upBias + (vShade - 0.5) * 0.34 + (streak - 0.5) * 0.14 + tooth, 0.0, 1.0);

    vec3 col = mix(uWoodDark, uWoodMid, smoothstep(0.08, 0.55, tone));
    col = mix(col, uWoodLight, smoothstep(0.56, 0.94, tone));

    // Subtle warm sunlight rim & edge wash
    float rim = pow(1.0 - max(0.0, dot(N, V)), 2.4) * smoothstep(0.35, 0.9, wrapNdl);
    col += uWoodLight * rim * 0.14 * (1.0 - uNightMix);

    // Night moonlit wash
    col = mix(col, col * vec3(0.42, 0.54, 0.80), uNightMix * 0.72);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const INK_VERT = /* glsl */ `
  void main() {
    vec3 p = position + normalize(normal) * 0.0085;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const INK_FRAG = /* glsl */ `
  uniform float uNightMix;
  void main() {
    vec3 col = mix(vec3(0.19, 0.12, 0.08), vec3(0.08, 0.10, 0.16), uNightMix);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const BRIDGE_LEAF_VERT = /* glsl */ `
  attribute vec4 aOffset;
  attribute vec4 aRot;
  uniform float uTime;
  uniform float uWindStrength;
  uniform vec2 uAtlasGrid;
  varying vec2 vAtlasUv;
  varying vec3 vNormalW;
  varying float vPhase;

  mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c); }
  mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, -s, 0.0, s, c); }

  void main() {
    float tileIdx = floor(aRot.z + 0.5);
    float colIdx = mod(tileIdx, uAtlasGrid.x);
    float rowIdx = floor(tileIdx / uAtlasGrid.x);
    vec2 padUv = mix(vec2(0.015), vec2(0.985), uv);
    vAtlasUv = vec2((colIdx + padUv.x) / uAtlasGrid.x, ((uAtlasGrid.y - 1.0 - rowIdx) + padUv.y) / uAtlasGrid.y);
    vPhase = aRot.w;

    float sway = sin(uTime * (2.1 + aRot.w * 1.4) + aOffset.z * 5.0 + aRot.w * 6.28) * 0.18 * (0.35 + uWindStrength * 0.65);
    mat3 R = rotY(aRot.x + sway) * rotX(aRot.y + sway * 0.5);
    vec3 lp = R * (position * aOffset.w);
    vec4 wp = modelMatrix * vec4(aOffset.xyz + lp, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * (R * normal));
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const BRIDGE_LEAF_FRAG = /* glsl */ `
  uniform sampler2D uLeafTex;
  uniform vec3 uLeafLight;
  uniform vec3 uLeafMid;
  uniform vec3 uLeafShadow;
  uniform vec3 uLightDir;
  uniform float uNightMix;
  varying vec2 vAtlasUv;
  varying vec3 vNormalW;
  varying float vPhase;
  void main() {
    vec4 tex = texture2D(uLeafTex, vAtlasUv);
    float a = smoothstep(0.32, 0.65, tex.a);
    if (a < 0.02) discard;
    vec3 N = normalize(vNormalW);
    if (!gl_FrontFacing) N = -N;
    float ndl = clamp((dot(N, normalize(uLightDir)) + 0.28) / 1.28, 0.0, 1.0);
    float tone = clamp(ndl * 0.78 + (tex.r - 0.72) * 0.45 + (vPhase - 0.5) * 0.18, 0.0, 1.0);
    vec3 col = mix(uLeafShadow, uLeafMid, smoothstep(0.10, 0.55, tone));
    col = mix(col, uLeafLight, smoothstep(0.58, 0.94, tone));
    col *= mix(0.78, 1.03, tex.b);
    float edge = 1.0 - smoothstep(0.54, 0.94, tex.a);
    col = mix(col, col * vec3(0.72, 0.80, 0.76), edge * 0.42);
    col = mix(col, col * vec3(0.38, 0.52, 0.80), uNightMix * 0.74);
    gl_FragColor = vec4(col, a);
  }
`;

const matSetCache = new Map();

export function getBridgeMaterialSet(paletteKey) {
  if (matSetCache.has(paletteKey)) return matSetCache.get(paletteKey);
  const pal = getPalette(paletteKey);
  // Warm rustic timber tones subtly harmonized with the biome's bark/trunk colors
  const trunkBase = new THREE.Color(pal.trunkColor || '#6e4e35');
  const woodDark = trunkBase.clone().multiplyScalar(0.62);
  const woodMid = trunkBase.clone().lerp(new THREE.Color('#8f6542'), 0.45);
  const woodLight = woodMid.clone().lerp(new THREE.Color('#d2a97a'), 0.52);

  const woodMat = new THREE.ShaderMaterial({
    uniforms: {
      uWoodLight: { value: woodLight },
      uWoodMid: { value: woodMid },
      uWoodDark: { value: woodDark },
      uLightDir: { value: new THREE.Vector3(0.6, 0.7, 0.35).normalize() },
      uNightMix: { value: 0 },
    },
    vertexShader: WOOD_VERT,
    fragmentShader: WOOD_FRAG,
  });

  const inkMat = new THREE.ShaderMaterial({
    uniforms: {
      uNightMix: { value: 0 },
    },
    vertexShader: INK_VERT,
    fragmentShader: INK_FRAG,
    side: THREE.BackSide,
  });

  const leafMat = new THREE.ShaderMaterial({
    uniforms: {
      uLeafTex: { value: getLeafAtlas() },
      uAtlasGrid: { value: new THREE.Vector2(LEAF_ATLAS_COLS, LEAF_ATLAS_ROWS) },
      uLeafLight: { value: new THREE.Color(pal.leafLightColor || '#88df4e') },
      uLeafMid: { value: new THREE.Color(pal.leafMidColor || '#548554') },
      uLeafShadow: { value: new THREE.Color(pal.leafShadowColor || '#2f543d') },
      uLightDir: { value: new THREE.Vector3(0.6, 0.7, 0.35).normalize() },
      uTime: { value: 0 },
      uWindStrength: { value: 1.0 },
      uNightMix: { value: 0 },
    },
    vertexShader: BRIDGE_LEAF_VERT,
    fragmentShader: BRIDGE_LEAF_FRAG,
    side: THREE.DoubleSide,
    alphaToCoverage: true,
  });

  const set = {
    woodMat,
    inkMat,
    leafMat,
    update(params) {
      if (params.lightDir) {
        woodMat.uniforms.uLightDir.value.copy(params.lightDir);
        leafMat.uniforms.uLightDir.value.copy(params.lightDir);
      }
      woodMat.uniforms.uNightMix.value = params.nightMix ?? 0;
      inkMat.uniforms.uNightMix.value = params.nightMix ?? 0;
      leafMat.uniforms.uNightMix.value = params.nightMix ?? 0;
      leafMat.uniforms.uTime.value = params.time ?? 0;
      leafMat.uniforms.uWindStrength.value = params.windStrength ?? 1.0;
    },
    setWireframe(v) {
      woodMat.wireframe = !!v;
      leafMat.wireframe = !!v;
    },
    dispose() {
      woodMat.dispose();
      inkMat.dispose();
      leafMat.dispose();
    },
  };
  matSetCache.set(paletteKey, set);
  return set;
}

export function createBridgeInstance(matSet) {
  const group = new THREE.Group();
  group.name = 'watercolor-bridge';

  const woodGeo = getWoodGeometry();
  const woodMesh = new THREE.Mesh(woodGeo, matSet.woodMat);
  woodMesh.castShadow = true;
  woodMesh.receiveShadow = true;
  group.add(woodMesh);

  const inkMesh = new THREE.Mesh(woodGeo, matSet.inkMat);
  inkMesh.castShadow = false;
  group.add(inkMesh);

  const leafMesh = new THREE.Mesh(getBridgeLeafGeometry(), matSet.leafMat);
  leafMesh.castShadow = false;
  leafMesh.frustumCulled = false;
  group.add(leafMesh);

  const fxGroup = new THREE.Group();
  fxGroup.visible = false;
  group.add(fxGroup);

  return {
    type: 'bridge',
    group,
    fxGroup,
    setMaterialSet(ms) {
      woodMesh.material = ms.woodMat;
      inkMesh.material = ms.inkMat;
      leafMesh.material = ms.leafMat;
    },
    setCastShadow(on) {
      woodMesh.castShadow = !!on;
    },
    setFxVisible() {},
    dispose() {
      group.remove(woodMesh, inkMesh, leafMesh, fxGroup);
    },
  };
}
