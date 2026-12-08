// Painterly Grass Field (Windswept Meadow) — ported from 00gamedevs.com/en/effects/painterly-grass/
// Rendered globally across all active tiles in just 2 InstancedBufferGeometry draw calls
// (grass-brush-clumps + grass-white-flowers), avoiding paths, rivers, ponds, bridges, and trunks.
import * as THREE from 'three';
import { CONFIG, TILE_SIZE } from '../core/config.js';
import { state } from '../core/state.js';
import { BIOMES, biomeWeights } from '../core/biomes.js';
import { rngAt } from '../core/rng.js';
import { getBiomeGrass, getPalette, colorToLinearRGB } from './palettes.js';

function meadowHash(ix, iz, seed) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function meadowValueNoise(x, z, seed) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = meadowHash(ix, iz, seed);
  const b = meadowHash(ix + 1, iz, seed);
  const c = meadowHash(ix, iz + 1, seed);
  const d = meadowHash(ix + 1, iz + 1, seed);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function meadowNoise(wx, wz, seed) {
  const wxp = wx + (meadowValueNoise(wx * 0.28, wz * 0.28, seed ^ 0x1357) - 0.5) * 1.4;
  const wzp = wz + (meadowValueNoise(wx * 0.28 + 11.7, wz * 0.28 - 4.3, seed ^ 0x2468) - 0.5) * 1.4;
  const n1 = meadowValueNoise(wxp * 0.42, wzp * 0.42, seed ^ 0x9b1c);
  const n2 = meadowValueNoise(wxp * 1.05, wzp * 1.05, seed ^ 0x3e7d);
  const n3 = meadowValueNoise(wxp * 2.3, wzp * 2.3, seed ^ 0x71a9);
  return n1 * 0.54 + n2 * 0.30 + n3 * 0.16;
}

function painterlyWindGLSL() {
  return `
    float grassHash(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
    vec2 windAt(vec2 root, float phase) {
      float t = uTime * uWindSpeed;
      vec2 wDir = length(uWindDir) > 1e-4 ? normalize(uWindDir) : vec2(0.927, 0.375);
      vec2 perp = vec2(-wDir.y, wDir.x);
      float along = dot(root, wDir);
      float across = dot(root, perp);
      float front = sin(along * 0.85 - t * 1.15 + sin(across * 0.42 + t * 0.37) * 1.3);
      float gust = 0.5 + 0.5 * sin(along * 0.41 + across * 0.27 - t * 0.57 + sin(t * 0.21) * 1.6);
      float hRand = grassHash(dot(floor(root * 20.0), vec2(12.9898, 78.233))) * 2.0 - 1.0;
      float dev = (hRand * 0.18 + hRand * hRand * hRand * 0.42) * uWindVariation;
      float cd = cos(dev), sd = sin(dev);
      vec2 dir = vec2(wDir.x * cd - wDir.y * sd, wDir.x * sd + wDir.y * cd);
      float flutter = sin(t * 3.1 + phase + along * 2.2) * 0.022;
      float push = 0.08 + (front * 0.09 + gust * 0.14);
      return dir * push + perp * (flutter + sin(t * 1.7 + phase) * 0.025 * uWindVariation);
    }
  `;
}

function painterlyBrushGLSL() {
  return `
    float brushStreak(float h, float seed) {
      return sin(h * 23.0 + sin(h * 9.0 + seed * 11.0) * 2.2 + seed * 31.0);
    }
  `;
}

function buildBaseGeometry(flowers) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const pieces = flowers ? 6 : 5;
  for (let piece = 0; piece < pieces; piece++) {
    const segments = flowers ? 1 : 3;
    const start = positions.length / 3;
    for (let j = 0; j <= segments; j++) {
      for (let side = 0; side < 2; side++) {
        positions.push(side * 2 - 1, j / segments, piece);
        uvs.push(side, j / segments);
      }
    }
    for (let j = 0; j < segments; j++) {
      const i = start + j * 2;
      indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  return g;
}

const VERTEX_SHADER = `
  attribute vec3 aWorldPos;
  attribute vec4 aSeed;
  attribute vec3 aTint;
  attribute float aGrowth;
  uniform float uTime;
  uniform float uWindSpeed;
  uniform vec2 uWindDir;
  uniform float uWindVariation;
  uniform float uSize;
  uniform float uHeight;
  uniform vec2 uFocusXZ;
  uniform float uFadeRadius;
  uniform float uFarThin;
  varying vec2 vUv;
  varying float vShade;
  varying float vSeed;
  varying float vPetal;
  varying float vGrowth;
  varying vec3 vTint;
  ${painterlyWindGLSL()}
  void main() {
    vec2 root = aWorldPos.xz;
    float distCenter = length(root - uFocusXZ);
    float distNorm = distCenter / max(1.0, uFadeRadius);
    float thinCut = mix(1.0, 0.34, smoothstep(0.48, 0.94, distNorm));
    if (uFarThin > 0.5 && aSeed.x > thinCut) {
      vGrowth = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    float edgeWob = sin(root.x * 0.85 + root.y * 0.65) * 0.72 + cos(root.x * 1.35 - root.y * 1.05) * 0.48;
    float edgeFade = 1.0 - smoothstep(uFadeRadius - 2.4, uFadeRadius + 0.35, distCenter + edgeWob);
    float finalGrowth = aGrowth * edgeFade;
    if (finalGrowth <= 0.002) {
      vGrowth = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    vUv = uv;
    vSeed = aSeed.w;
    vPetal = 0.0;
    vGrowth = finalGrowth;
    vTint = aTint;

    float id = position.z;
    float h = position.y;
    float angle = aSeed.w * 6.283185 + id * 2.39996;
    vec2 along = vec2(cos(angle), sin(angle));
    vec2 across = vec2(-along.y, along.x);
    vec3 p;
    float patchTone = 0.5 + 0.5 * sin(root.x * 2.3 + sin(root.y * 1.8) * 1.4);

    #if FLOWERS == 1
      float height = (0.34 + aSeed.z * 0.30) * uHeight;
      vec2 wind = windAt(root, aSeed.w * 6.283185);
      if (id < 0.5) {
        p = vec3(across.x * position.x * 0.011, h * height, across.y * position.x * 0.011);
        p.xz += wind * h * h * (0.55 + 0.45 * uHeight);
      } else {
        vPetal = 1.0;
        float a = (id - 1.0) * 1.256637 + aSeed.w * 6.283185;
        vec2 radial = vec2(cos(a), sin(a));
        vec2 tangent = vec2(-radial.y, radial.x);
        float lengthPetal = 0.12 + grassHash(id + aSeed.z * 91.0) * 0.085;
        vec2 petal = radial * (0.012 + h * lengthPetal) + tangent * position.x * (0.045 + aSeed.z * 0.025);
        p = vec3(petal.x, height + 0.018 + h * 0.035 + dot(petal, across) * 0.65, petal.y);
        p.xz += wind * (0.55 + 0.45 * uHeight);
      }
      vShade = 0.4 + aSeed.z * 0.3;
    #else
      float shape = grassHash(aSeed.z * 103.0 + id * 7.0);
      float height = (0.24 + pow(aSeed.z, 0.78) * 0.52) * (0.74 + shape * 0.36) * uHeight;
      float width = (0.115 + grassHash(aSeed.w * 53.0 + id) * 0.13) * mix(1.22, 0.84, aSeed.z);
      float taper = 0.22 + 0.78 * pow(max(0.0, sin(h * 2.85 + 0.23)), 0.72);
      float lean = (0.15 + shape * 0.30) * h * h;
      vec2 rootSpread = along * (0.04 + 0.035 * fract(id * 0.618 + aSeed.x)) + across * (grassHash(aSeed.x * 41.0 + id) - 0.5) * 0.045;
      vec2 leaf = rootSpread + across * position.x * width * taper + along * lean;
      leaf += windAt(root, aSeed.w * 6.283185 + id * 0.37) * h * h * (0.55 + 0.45 * uHeight);
      p = vec3(leaf.x, h * height - lean * 0.14, leaf.y);
      vShade = 0.12 + patchTone * 0.35 + shape * 0.28 + aSeed.z * 0.05;
    #endif

    p *= uSize * aSeed.y * vGrowth;
    p += aWorldPos;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  ${painterlyBrushGLSL()}
  uniform float uDetail;
  uniform float uNightMix;
  varying vec2 vUv;
  varying float vShade;
  varying float vSeed;
  varying float vPetal;
  varying float vGrowth;
  varying vec3 vTint;
  void main() {
    if (vGrowth < 0.002) discard;
    float x = vUv.x * 2.0 - 1.0;
    float h = vUv.y;
    vec3 color;
    if (vPetal > 0.5) {
      float edge = 0.74 + 0.09 * sin(h * 19.0 + vSeed * 17.0);
      float cap = pow(abs((h - 0.46) / 0.57), 4.0);
      if (x * x + cap > edge) discard;
      color = vTint * mix(0.68, 1.0, step(0.43, vShade + x * 0.09));
    } else {
      #if FLOWERS == 0
        float streak = brushStreak(h, vSeed);
        float rim = 0.89 + streak * 0.028 * uDetail;
        float tip = 1.0 - smoothstep(0.70, 1.03, h);
        if (abs(x + 0.12 * sin(h * 5.0 + vSeed * 9.0)) > rim * tip) discard;
        float notch = step(0.94, sin(h * 21.0 + vSeed * 47.0)) * 0.065 * uDetail;
        if (abs(x) > rim * tip - notch && h > 0.2) discard;
      #endif
      float light = vShade + h * 0.16;
      color = mix(vTint * 0.37, vTint * 0.77, step(0.36, light));
      color = mix(color, vTint * 1.13, step(0.57, light));
      color = mix(color, mix(vTint, vec3(0.45, 0.45, 0.04), 0.52), step(0.76, light));
      float stroke = step(0.64, sin(h * 10.0 + vSeed * 37.0 + x * 2.3));
      color *= 1.0 + (stroke - 0.5) * 0.10 * uDetail;
    }
    color = mix(color, color * vec3(0.16, 0.24, 0.42), uNightMix * 0.90);
    gl_FragColor = vec4(color, 1.0);
  }
`;

export function createPainterlyGrass({ scene, world, wfc, daynight, forest, quality = 'high' }) {
  const MAX_GRASS = quality === 'low' ? 36000 : quality === 'med' ? 72000 : 120000;
  const MAX_FLOWERS = Math.max(3000, Math.round(MAX_GRASS / 7));
  const BASE_CLUMPS_PER_TILE = quality === 'low' ? 140 : quality === 'med' ? 240 : 340;

  const settings = {
    enabled: true,
    flowersEnabled: true,
    density: 1.15,
    randomness: 0.78,
    size: 0.22,
    height: 0.72,
    detail: 1.0,
    windSpeed: 1.0,
    flowerRatio: 1.0,
    forcePalette: null,
    wireframe: false,
  };

  const sharedUniforms = {
    uTime: { value: 2.2 },
    uWindSpeed: { value: settings.windSpeed },
    uWindDir: { value: new THREE.Vector2(0.927, 0.375) },
    uWindVariation: { value: 1.0 },
    uSize: { value: settings.size },
    uHeight: { value: settings.height },
    uDetail: { value: settings.detail },
    uNightMix: { value: daynight && daynight.night ? 1 : 0 },
    uFocusXZ: { value: new THREE.Vector2(0, 0) },
    uFadeRadius: { value: (CONFIG.REVEAL_RADIUS - 0.55) * TILE_SIZE },
    uFarThin: { value: 1.0 },
  };

  function makeLayer(isFlowers, maxCount) {
    const geo = buildBaseGeometry(isFlowers);
    const worldPos = new Float32Array(maxCount * 3);
    const seed = new Float32Array(maxCount * 4);
    const tint = new Float32Array(maxCount * 3);
    const growth = new Float32Array(maxCount);

    const posAttr = new THREE.InstancedBufferAttribute(worldPos, 3);
    const seedAttr = new THREE.InstancedBufferAttribute(seed, 4);
    const tintAttr = new THREE.InstancedBufferAttribute(tint, 3);
    const growthAttr = new THREE.InstancedBufferAttribute(growth, 1);
    growthAttr.setUsage(THREE.DynamicDrawUsage);

    geo.setAttribute('aWorldPos', posAttr);
    geo.setAttribute('aSeed', seedAttr);
    geo.setAttribute('aTint', tintAttr);
    geo.setAttribute('aGrowth', growthAttr);
    geo.instanceCount = 0;

    const mat = new THREE.ShaderMaterial({
      uniforms: sharedUniforms,
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      defines: { FLOWERS: isFlowers ? 1 : 0 },
      side: THREE.DoubleSide,
      transparent: false,
      depthWrite: true,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = isFlowers ? 'grass-white-flowers' : 'grass-brush-clumps';
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    scene.add(mesh);

    const free = [];
    for (let i = maxCount - 1; i >= 0; i--) free.push(i);

    return {
      maxCount,
      geo,
      mat,
      mesh,
      worldPos,
      seed,
      tint,
      growth,
      posAttr,
      seedAttr,
      tintAttr,
      growthAttr,
      free,
      used: 0,
      highWater: 0,
      dirtyStatic: false,
      dirtyGrowth: false,
    };
  }

  const grassLayer = makeLayer(false, MAX_GRASS);
  const flowerLayer = makeLayer(true, MAX_FLOWERS);

  const activeTiles = new Map(); // tileKey -> { grassSlots: [], flowerSlots: [], growth: number }
  const _rgb = [0, 0, 0];
  const _bw = new Float32Array(BIOMES.length);

  function sampleBlendedBiomeProps(wx, wz, seed, isFlower) {
    if (settings.forcePalette) {
      const p = getPalette(settings.forcePalette);
      colorToLinearRGB(isFlower ? (p.flowerTint || '#eef2e4') : p.grassColor, _rgb);
      return {
        density: p.grassDensity ?? 1,
        size: p.grassSize ?? 1,
        flowerRatio: p.flowerRatio ?? 1,
        r: _rgb[0],
        g: _rgb[1],
        b: _rgb[2],
      };
    }
    const warpX = (meadowValueNoise(wx * 0.35 + 3.1, wz * 0.35 - 2.4, seed ^ 0x4121) - 0.5) * 1.15;
    const warpZ = (meadowValueNoise(wx * 0.35 - 5.2, wz * 0.35 + 7.8, seed ^ 0x8237) - 0.5) * 1.15;
    biomeWeights(seed, (wx + warpX) / TILE_SIZE, (wz + warpZ) / TILE_SIZE, _bw);
    let den = 0;
    let sz = 0;
    let flw = 0;
    let r = 0;
    let g = 0;
    let b = 0;
    for (let i = 0; i < BIOMES.length; i++) {
      const w = _bw[i];
      if (w <= 0.001) continue;
      const p = getPalette(BIOMES[i]);
      den += w * (p.grassDensity ?? 1);
      sz += w * (p.grassSize ?? 1);
      flw += w * (p.flowerRatio ?? 1);
      colorToLinearRGB(isFlower ? (p.flowerTint || '#eef2e4') : p.grassColor, _rgb);
      r += w * _rgb[0];
      g += w * _rgb[1];
      b += w * _rgb[2];
    }
    return { density: den, size: sz, flowerRatio: flw, r, g, b };
  }

  function allocSlot(layer, wx, wy, wz, sx, sy, sz, sw, r, g, b, gr) {
    if (layer.free.length === 0) return -1;
    const idx = layer.free.pop();
    layer.used++;
    if (idx + 1 > layer.highWater) layer.highWater = idx + 1;
    const p3 = idx * 3;
    const p4 = idx * 4;
    layer.worldPos[p3] = wx;
    layer.worldPos[p3 + 1] = wy;
    layer.worldPos[p3 + 2] = wz;
    layer.seed[p4] = sx;
    layer.seed[p4 + 1] = sy;
    layer.seed[p4 + 2] = sz;
    layer.seed[p4 + 3] = sw;
    layer.tint[p3] = r;
    layer.tint[p3 + 1] = g;
    layer.tint[p3 + 2] = b;
    layer.growth[idx] = gr;
    layer.dirtyStatic = true;
    layer.dirtyGrowth = true;
    return idx;
  }

  function freeSlots(layer, slots) {
    for (let i = 0; i < slots.length; i++) {
      const idx = slots[i];
      layer.growth[idx] = 0;
      layer.free.push(idx);
      layer.used--;
    }
    if (slots.length > 0) layer.dirtyGrowth = true;
  }

  function isGrassSpot(wx, wz, pad) {
    if (world.surfaceAt(wx, wz) !== 'grass') return false;
    if (world.surfaceAt(wx + pad, wz) !== 'grass') return false;
    if (world.surfaceAt(wx - pad, wz) !== 'grass') return false;
    if (world.surfaceAt(wx, wz + pad) !== 'grass') return false;
    if (world.surfaceAt(wx, wz - pad) !== 'grass') return false;
    if (forest && forest.trunkClearance(wx, wz) < 0.10) return false;
    return true;
  }

  function populateTile(rec, initialGrowth) {
    const cx = rec.cx;
    const cz = rec.cz;
    const cell = rec.cell;
    const model = cell.model;
    const grassSlots = [];
    const flowerSlots = [];

    if (model === 'bridge') return { grassSlots, flowerSlots, growth: initialGrowth };

    const worldSeed = wfc.seed || 0;
    const biome = cell.biome || 'heartland';
    const basePal = getBiomeGrass(biome, settings.forcePalette);
    const rng = rngAt(cx, cz, worldSeed ^ 0x91e7a3);

    const sizeComp = Math.min(1.85, Math.max(0.75, 0.22 / Math.max(0.10, settings.size)));
    const attempts = Math.round(BASE_CLUMPS_PER_TILE * settings.density * sizeComp * 1.18);
    const flowerAttempts = Math.round((attempts / 14) * settings.flowerRatio * Math.max(0.4, basePal.flowerRatio ?? 1));

    const HALF = TILE_SIZE * 0.50;
    const baseX = cx * TILE_SIZE;
    const baseZ = cz * TILE_SIZE;
    const wild = settings.randomness;

    for (let i = 0; i < attempts; i++) {
      const wx = baseX + (rng() * 2 - 1) * HALF;
      const wz = baseZ + (rng() * 2 - 1) * HALF;
      if (!isGrassSpot(wx, wz, 0.08)) {
        rng(); rng(); rng(); rng(); rng();
        continue;
      }
      const bp = sampleBlendedBiomeProps(wx, wz, worldSeed, false);
      const patch = meadowNoise(wx, wz, worldSeed);
      const patchKeep = Math.min(1, Math.max(0, (patch - 0.16) / 0.68));
      const prob = (1 - wild) * 0.85 + wild * (0.08 + 1.12 * patchKeep * patchKeep);
      if (rng() > prob * bp.density) {
        rng(); rng(); rng(); rng();
        continue;
      }
      const wy = world.heightAt(wx, wz);
      const sx = rng();
      const sy = bp.size * (0.72 + patch * 0.45 + rng() * 0.25);
      const sz = rng();
      const sw = rng();
      const idx = allocSlot(grassLayer, wx, wy, wz, sx, sy, sz, sw, bp.r, bp.g, bp.b, initialGrowth);
      if (idx >= 0) grassSlots.push(idx);
    }

    if (flowerAttempts > 0) {
      for (let i = 0; i < flowerAttempts; i++) {
        const wx = baseX + (rng() * 2 - 1) * HALF;
        const wz = baseZ + (rng() * 2 - 1) * HALF;
        if (!isGrassSpot(wx, wz, 0.10)) {
          rng(); rng(); rng(); rng();
          continue;
        }
        const bp = sampleBlendedBiomeProps(wx, wz, worldSeed, true);
        const patch = meadowNoise(wx, wz, worldSeed);
        if (rng() > (0.25 + 0.9 * patch) * bp.flowerRatio) {
          rng(); rng(); rng();
          continue;
        }
        const wy = world.heightAt(wx, wz);
        const sx = rng();
        const sz = rng();
        const sw = rng();
        const idx = allocSlot(flowerLayer, wx, wy, wz, sx, bp.size * (0.85 + patch * 0.25), sz, sw, bp.r, bp.g, bp.b, initialGrowth);
        if (idx >= 0) flowerSlots.push(idx);
      }
    }

    return { grassSlots, flowerSlots, growth: initialGrowth };
  }

  function flushLayer(layer) {
    layer.geo.instanceCount = layer.highWater;
    if (layer.dirtyStatic) {
      layer.posAttr.needsUpdate = true;
      layer.seedAttr.needsUpdate = true;
      layer.tintAttr.needsUpdate = true;
      layer.dirtyStatic = false;
    }
    if (layer.dirtyGrowth) {
      layer.growthAttr.needsUpdate = true;
      layer.dirtyGrowth = false;
    }
  }

  function effectiveGrassRadiusTiles() {
    const vr = world.viewReach || {};
    const bonus = (vr.fpBonus || 0) * 0.5 + (vr.zoomBonus || 0) * 0.5;
    return Math.min(vr.reveal || 13.0, Math.max(2.0, (state.grassRenderRadius ?? 4.5) + bonus));
  }

  function syncTiles(snap = false) {
    const tiles = world.activeTiles();
    const seen = new Set();
    const vr = world.viewReach || {};
    const grassRWorld = (effectiveGrassRadiusTiles() + 0.75) * TILE_SIZE;
    const grassR2 = grassRWorld * grassRWorld;
    const refX = vr.center ? vr.center.x : state.traveller.x;
    const refZ = vr.center ? vr.center.z : state.traveller.z;
    const px = state.traveller.x;
    const pz = state.traveller.z;

    for (let i = 0; i < tiles.length; i++) {
      const rec = tiles[i];
      if (!rec.shown || rec.fold.progress <= 0.01) continue;
      const wx = rec.cx * TILE_SIZE;
      const wz = rec.cz * TILE_SIZE;
      const dAx = wx - refX;
      const dAz = wz - refZ;
      const dPx = wx - px;
      const dPz = wz - pz;
      if (dAx * dAx + dAz * dAz > grassR2 && dPx * dPx + dPz * dPz > grassR2) continue;
      seen.add(rec.key);
      const targetG = snap ? (rec.fold.target === 1 ? 1 : 0) : Math.min(1, Math.max(0, rec.fold.progress));
      let entry = activeTiles.get(rec.key);
      if (!entry) {
        entry = populateTile(rec, targetG);
        activeTiles.set(rec.key, entry);
      } else if (Math.abs(entry.growth - targetG) > 0.004) {
        entry.growth = targetG;
        for (let j = 0; j < entry.grassSlots.length; j++) grassLayer.growth[entry.grassSlots[j]] = targetG;
        for (let j = 0; j < entry.flowerSlots.length; j++) flowerLayer.growth[entry.flowerSlots[j]] = targetG;
        if (entry.grassSlots.length) grassLayer.dirtyGrowth = true;
        if (entry.flowerSlots.length) flowerLayer.dirtyGrowth = true;
      }
    }

    for (const [key, entry] of activeTiles.entries()) {
      if (!seen.has(key)) {
        freeSlots(grassLayer, entry.grassSlots);
        freeSlots(flowerLayer, entry.flowerSlots);
        activeTiles.delete(key);
      }
    }

    flushLayer(grassLayer);
    flushLayer(flowerLayer);
  }

  function rebuild() {
    for (const entry of activeTiles.values()) {
      freeSlots(grassLayer, entry.grassSlots);
      freeSlots(flowerLayer, entry.flowerSlots);
    }
    activeTiles.clear();
    grassLayer.highWater = 0;
    flowerLayer.highWater = 0;
    syncTiles(false);
  }

  let simTime = 2.2;
  let nightMix = daynight && daynight.night ? 1 : 0;

  function updateUniforms(dt, focusPos) {
    if (dt > 0) simTime += dt;
    const targetNight = daynight && daynight.night ? 1 : 0;
    if (dt <= 0) nightMix = targetNight;
    else if (nightMix !== targetNight) {
      nightMix = targetNight > nightMix ? Math.min(1, nightMix + dt / 1.6) : Math.max(0, nightMix - dt / 1.6);
    }
    sharedUniforms.uTime.value = simTime;
    sharedUniforms.uWindSpeed.value = settings.windSpeed;
    if (forest && forest.getWindDir) {
      sharedUniforms.uWindDir.value.copy(forest.getWindDir());
      sharedUniforms.uWindVariation.value = forest.settings.windVariation ?? 1.0;
    }
    const vr = world.viewReach || {};
    if (vr.center) {
      sharedUniforms.uFocusXZ.value.set(vr.center.x, vr.center.z);
    } else if (focusPos) {
      sharedUniforms.uFocusXZ.value.set(focusPos.x, focusPos.z);
    }
    sharedUniforms.uFadeRadius.value = Math.max(3.5, effectiveGrassRadiusTiles() * TILE_SIZE - 0.55);
    sharedUniforms.uFarThin.value = state.grassFarThin !== false ? 1.0 : 0.0;
    sharedUniforms.uSize.value = settings.size;
    sharedUniforms.uHeight.value = settings.height;
    sharedUniforms.uDetail.value = settings.detail;
    sharedUniforms.uNightMix.value = nightMix;
  }

  return {
    settings,
    grassMesh: grassLayer.mesh,
    flowerMesh: flowerLayer.mesh,
    update(dt, focusPos) {
      updateUniforms(dt, focusPos);
      syncTiles(false);
    },
    settle(focusPos) {
      updateUniforms(0, focusPos);
      syncTiles(true);
    },
    rebuild,
    setForcePalette(key) {
      settings.forcePalette = key || null;
      rebuild();
    },
    setVisible(v) {
      settings.enabled = !!v;
      grassLayer.mesh.visible = settings.enabled;
      flowerLayer.mesh.visible = settings.enabled && settings.flowersEnabled;
    },
    setFlowersVisible(v) {
      settings.flowersEnabled = !!v;
      flowerLayer.mesh.visible = settings.enabled && settings.flowersEnabled;
    },
    setWireframe(v) {
      settings.wireframe = !!v;
      grassLayer.mat.wireframe = settings.wireframe;
      flowerLayer.mat.wireframe = settings.wireframe;
    },
    stats() {
      return {
        grassCount: grassLayer.used,
        flowerCount: flowerLayer.used,
        maxGrass: grassLayer.maxCount,
        drawCalls: (grassLayer.mesh.visible && grassLayer.highWater > 0 ? 1 : 0) + (flowerLayer.mesh.visible && flowerLayer.highWater > 0 ? 1 : 0),
      };
    },
    dispose() {
      scene.remove(grassLayer.mesh, flowerLayer.mesh);
      grassLayer.geo.dispose();
      grassLayer.mat.dispose();
      flowerLayer.geo.dispose();
      flowerLayer.mat.dispose();
    },
  };
}
