// Watercolor Forest Manager: streams, pools, scales, and animates Watercolor Tree 1, Tree 2, and Bush
// across active WFC tiles with biome-adaptive palettes, distance VFX LOD, and trunk collision.
import * as THREE from 'three';
import { TILE_SIZE } from '../core/config.js';
import { rotToY } from '../core/models.js';
import { state } from '../core/state.js';
import { rngAt } from '../core/rng.js';
import { PALETTE_KEYS, chooseTreePaletteKey, getPalette } from './palettes.js';
import { getTree1MaterialSet, createTree1Instance } from './tree1.js';
import { getTree2MaterialSet, createTree2Instance } from './tree2.js';
import { getPineMaterialSet, createPineInstance } from './pine.js';
import { getBushMaterialSet, createBushInstance } from './bush.js';
import { getBridgeMaterialSet, createBridgeInstance } from './bridge.js';
import { createFarForestBatch } from './farlod.js';
import { DEFAULT_WIND, windAngleToVec2 } from './wind.js';

const DENSE_FOREST = new Set(['forest', 'deep_pines', 'snow_pines', 'blossom_orchard']);
const LIGHT_FOREST = new Set(['grove', 'blossom_lane', 'village_green', 'desert_cacti']);
const MEADOW_ACCENT = new Set(['meadow_flowers', 'blossom_garden', 'mushroom_glade']);
const FORMER_LOTS = new Set(['house', 'village', 'village_b', 'manor', 'church', 'barn_farm', 'windmill', 'watchtower', 'snow_cabin', 'snow_hamlet', 'desert_camp', 'desert_market', 'desert_ruin', 'blossom_gazebo', 'market_square']);
const TERRAIN_SKIP = new Set(['bridge']);

function easeOutBack(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function hash2i(ix, iz, seed) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(x, z, seed) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2i(ix, iz, seed);
  const b = hash2i(ix + 1, iz, seed);
  const c = hash2i(ix, iz + 1, seed);
  const d = hash2i(ix + 1, iz + 1, seed);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function groveNoise(cx, cz, seed) {
  const n1 = valueNoise2D(cx * 0.34, cz * 0.34, seed ^ 0x2c1b3c);
  const n2 = valueNoise2D(cx * 0.76, cz * 0.76, seed ^ 0x517cc1);
  return n1 * 0.68 + n2 * 0.32;
}

export function createWatercolorForest({ scene, world, wfc, lights, daynight, quality = 'high' }) {
  const group = new THREE.Group();
  group.name = 'watercolor-forest';
  scene.add(group);

  const settings = {
    visible: true,
    fxEnabled: true,
    treeScale: 1.0,
    forestDensity: 1.0,
    forestMinTrees: 2,
    forestMaxTrees: 4,
    bushDensity: 1.0,
    windStrength: 1.0,
    windSpeed: DEFAULT_WIND.speed,
    windDirectionDeg: DEFAULT_WIND.directionDeg,
    windVariation: DEFAULT_WIND.variation,
    swayLag: 1.0,
    grainStrength: 0.8,
    glowIntensity: 0.52,
    ribbonOpacity: 1.0,
    leafDensity: 1.0,
    desertBareness: 0.88,
    fxRadius: 3.6,
    strayBiomeChance: 0.08,
    castShadows: true,
    seeThrough: true,
    seeThroughRadius: 0.68,
    seeThroughFeather: 0.30,
    lodEnabled: true,
    lodNearDist: 6.0,
    lodFarDist: 9.5,
    shadowCullRadius: 8.5,
    forcePalette: null, // null = auto per biome
    quality: quality === 'low' ? 'low' : quality === 'med' ? 'medium' : 'high',
    wireframe: false,
  };

  const matSets = { tree1: new Map(), tree2: new Map(), pine: new Map(), bush: new Map(), bridge: new Map() };
  for (const key of PALETTE_KEYS) {
    matSets.tree1.set(key, getTree1MaterialSet(key));
    matSets.tree2.set(key, getTree2MaterialSet(key));
    matSets.pine.set(key, getPineMaterialSet(key));
    matSets.bush.set(key, getBushMaterialSet(key));
    matSets.bridge.set(key, getBridgeMaterialSet(key));
  }

  const pools = { tree1: [], tree2: [], pine: [], bush: [], bridge: [] };
  const activeTiles = new Map(); // tileKey -> { cx, cz, cell, items: [{ spec, inst, lod }] }
  const farBatch = createFarForestBatch({ maxTrees: 2048, maxBushes: 2048 });
  group.add(farBatch.group);

  let simTime = 3.1;
  let nightMix = daynight && daynight.night ? 1 : 0;
  const _lightDir = new THREE.Vector3(0.64, 0.7, 0.34).normalize();
  const _windDir = windAngleToVec2(settings.windDirectionDeg, simTime, new THREE.Vector2());
  const _cutoutCenter = new THREE.Vector3();

  function acquireInstance(type, paletteKey) {
    const pool = pools[type];
    const matSet = matSets[type].get(paletteKey) || matSets[type].get('heartland');
    let inst = pool.pop();
    if (!inst) {
      if (type === 'tree1') inst = createTree1Instance(matSet);
      else if (type === 'tree2') inst = createTree2Instance(matSet);
      else if (type === 'pine') inst = createPineInstance(matSet);
      else if (type === 'bridge') inst = createBridgeInstance(matSet);
      else inst = createBushInstance(matSet, settings.quality);
      group.add(inst.group);
    } else {
      inst.setMaterialSet(matSet);
      if (type === 'bush' && inst.setQuality) inst.setQuality(settings.quality);
    }
    if (inst.setCastShadow) inst.setCastShadow(settings.castShadows);
    inst.group.visible = settings.visible;
    return inst;
  }

  function releaseInstance(inst) {
    inst.group.visible = false;
    pools[inst.type].push(inst);
  }

  function isSafeSpot(wx, wz, pad) {
    if (Math.hypot(wx, wz) < 0.85) return false;
    if (world.surfaceAt(wx, wz) !== 'grass') return false;
    if (world.surfaceAt(wx + pad, wz) !== 'grass') return false;
    if (world.surfaceAt(wx - pad, wz) !== 'grass') return false;
    if (world.surfaceAt(wx, wz + pad) !== 'grass') return false;
    if (world.surfaceAt(wx, wz - pad) !== 'grass') return false;
    return true;
  }

  function buildTileSpec(cx, cz, cell) {
    const model = cell.model;
    const biome = cell.biome || 'heartland';
    const rng = rngAt(cx, cz, (wfc.seed || 0) ^ 0x4f31b9);
    const baseX = cx * TILE_SIZE;
    const baseZ = cz * TILE_SIZE;

    // Painterly wooden footbridge replacing the legacy paper bridge on every 'bridge' tile
    if (model === 'bridge') {
      const palKey = chooseTreePaletteKey(biome, rng(), settings.forcePalette, 0, rng());
      return [{
        type: 'bridge',
        wx: baseX,
        wy: 0,
        wz: baseZ,
        rotY: rotToY(cell.rot),
        baseScale: 1.0,
        trunkRadius: 0,
        paletteKey: palKey,
      }];
    }

    if (TERRAIN_SKIP.has(model)) return [];
    const macro = groveNoise(cx, cz, wfc.seed || 0);
    const items = [];
    const HALF = TILE_SIZE * 0.46;

    const palTemplate = getPalette(settings.forcePalette || biome);
    const allowBushes = palTemplate.spawnBushes !== false;

    const sampleBounded = (minVal, maxVal, bias = 0.55) => {
      const lo = Math.max(0, Math.min(minVal, maxVal));
      const hi = Math.max(lo, maxVal);
      const t = Math.min(0.9999, Math.max(0, macro * bias + rng() * (1 - bias)));
      return lo + Math.floor(t * (hi - lo + 1));
    };

    const dScale = Math.max(0.1, settings.forestDensity);
    const fMin = Math.max(0, Math.round(settings.forestMinTrees * dScale));
    const fMax = Math.max(fMin, Math.round(settings.forestMaxTrees * dScale));
    const bMul = Math.max(0, settings.bushDensity);

    let treeCount = 0;
    let bushCount = 0;
    if (DENSE_FOREST.has(model)) {
      treeCount = sampleBounded(fMin, fMax, 0.58);
      bushCount = allowBushes ? Math.round(sampleBounded(1, 3, 0.5) * bMul) : 0;
    } else if (LIGHT_FOREST.has(model)) {
      if (model === 'desert_cacti') {
        treeCount = sampleBounded(Math.max(1, Math.round(1 * dScale)), Math.max(1, Math.round(3 * dScale)), 0.5);
        bushCount = 0;
      } else {
        treeCount = sampleBounded(Math.max(1, Math.floor(fMin * 0.5)), Math.max(2, Math.round(fMax * 0.65)), 0.55);
        bushCount = allowBushes ? Math.round(sampleBounded(1, 2, 0.5) * bMul) : 0;
      }
    } else if (MEADOW_ACCENT.has(model)) {
      treeCount = (macro * 0.65 + rng() * 0.35 > 0.45) ? sampleBounded(1, Math.max(1, Math.round(1 * dScale)), 0.6) : 0;
      bushCount = allowBushes ? Math.round(sampleBounded(1, 2, 0.45) * bMul) : 0;
    } else if (FORMER_LOTS.has(model)) {
      treeCount = sampleBounded(macro > 0.48 ? 1 : 0, Math.max(1, Math.round(2 * dScale)), 0.60);
      bushCount = allowBushes ? Math.round(sampleBounded(0, 2, 0.45) * bMul) : 0;
    } else {
      treeCount = (macro * 0.65 + rng() * 0.35 > 0.62) ? 1 : 0;
      bushCount = allowBushes && (macro * 0.5 + rng() * 0.5 > 0.55) ? 1 : 0;
    }

    const placedTrunks = [];

    let pineChance = 0.14;
    if (model === 'deep_pines') pineChance = 0.88;
    else if (biome === 'pinewood') pineChance = 0.82;
    else if (model === 'snow_pines') pineChance = 0.82;
    else if (biome === 'snow') pineChance = 0.62;
    else if (biome === 'heartland') pineChance = 0.14 + macro * 0.08;
    else if (biome === 'blossom') pineChance = 0.06;
    else if (biome === 'desert') pineChance = 0.0;

    for (let i = 0; i < treeCount; i++) {
      let type = 'tree2';
      if (rng() < pineChance) type = 'pine';
      else if (rng() < 0.52) type = 'tree1';

      let baseScale;
      let scaleXZMul = 1.0;
      let scaleYMul = 1.0;
      let tiltX = 0.0;
      let tiltZ = 0.0;
      let minSpacing = 0.62;
      let trunkRadius;

      if (type === 'pine') {
        const age = rng();
        if (age < 0.20) baseScale = 0.26 + rng() * 0.12;
        else if (age < 0.64) baseScale = 0.38 + rng() * 0.16;
        else if (age < 0.90) baseScale = 0.54 + rng() * 0.15;
        else baseScale = 0.69 + rng() * 0.16;
        scaleXZMul = 0.86 + rng() * 0.28;
        scaleYMul = 0.90 + rng() * 0.28;
        tiltX = (rng() - 0.5) * 0.085;
        tiltZ = (rng() - 0.5) * 0.085;
        minSpacing = baseScale < 0.38 ? 0.48 : baseScale > 0.68 ? 0.68 : 0.62;
        trunkRadius = 0.14 * baseScale * scaleXZMul;
      } else {
        baseScale = type === 'tree1' ? 0.19 + rng() * 0.14 : 0.18 + rng() * 0.13;
        trunkRadius = 0.13 * (baseScale / 0.28);
      }

      let placed = false;
      for (let attempt = 0; attempt < 12 && !placed; attempt++) {
        const lx = (rng() * 2 - 1) * HALF;
        const lz = (rng() * 2 - 1) * HALF;
        const wx = baseX + lx;
        const wz = baseZ + lz;
        if (!isSafeSpot(wx, wz, 0.30)) continue;
        let tooClose = false;
        for (let k = 0; k < placedTrunks.length; k++) {
          if (Math.hypot(wx - placedTrunks[k][0], wz - placedTrunks[k][1]) < minSpacing) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;
        const palKey = chooseTreePaletteKey(biome, rng(), settings.forcePalette, settings.strayBiomeChance, rng());
        items.push({
          type,
          wx,
          wy: world.heightAt(wx, wz),
          wz,
          rotY: rng() * Math.PI * 2,
          tiltX,
          tiltZ,
          baseScale,
          scaleXZMul,
          scaleYMul,
          trunkRadius,
          paletteKey: palKey,
        });
        placedTrunks.push([wx, wz]);
        placed = true;
      }
    }

    for (let i = 0; i < bushCount; i++) {
      let placed = false;
      for (let attempt = 0; attempt < 8 && !placed; attempt++) {
        const lx = (rng() * 2 - 1) * HALF;
        const lz = (rng() * 2 - 1) * HALF;
        const wx = baseX + lx;
        const wz = baseZ + lz;
        if (!isSafeSpot(wx, wz, 0.16)) continue;
        let tooClose = false;
        for (let k = 0; k < placedTrunks.length; k++) {
          if (Math.hypot(wx - placedTrunks[k][0], wz - placedTrunks[k][1]) < 0.38) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;
        const baseScale = 0.14 + rng() * 0.13;
        const palKey = chooseTreePaletteKey(biome, rng(), settings.forcePalette, settings.strayBiomeChance, rng());
        items.push({
          type: 'bush',
          wx,
          wy: world.heightAt(wx, wz),
          wz,
          rotY: rng() * Math.PI * 2,
          baseScale,
          trunkRadius: 0, // bushes are soft walk-through foliage
          paletteKey: palKey,
        });
        placed = true;
      }
    }

    return items;
  }

  let farDirty = true;
  let lastSyncPx = NaN;
  let lastSyncPz = NaN;
  let lastSyncRefX = NaN;
  let lastSyncRefZ = NaN;
  let lastSyncTileCount = -1;
  let lastSyncKey = '';

  function syncActiveTiles(travellerPos, snap = false) {
    settings.lodEnabled = state.lodEnabled !== false;
    settings.lodNearDist = state.lodNearDist ?? 6.0;
    settings.lodFarDist = Math.max(settings.lodNearDist + 1.5, state.lodFarDist ?? 9.5);
    settings.shadowCullRadius = state.shadowCullRadius ?? 8.5;

    const tiles = world.activeTiles();
    const vr = world.viewReach || {};
    const treeTiles = Math.min(
      13.0,
      Math.max(2.0, (state.treeRenderRadius ?? state.chunkRadius ?? 5.0) + (vr.fpBonus || 0) + (vr.zoomBonus || 0)),
    );
    const refX = vr.center ? vr.center.x : (travellerPos ? travellerPos.x : 0);
    const refZ = vr.center ? vr.center.z : (travellerPos ? travellerPos.z : 0);
    const px = travellerPos ? travellerPos.x : refX;
    const pz = travellerPos ? travellerPos.z : refZ;
    const curSyncKey = `${settings.lodEnabled ? 1 : 0}|${settings.lodNearDist}|${settings.lodFarDist}|${settings.shadowCullRadius}|${treeTiles}|${settings.treeScale}|${settings.desertBareness}|${settings.visible ? 1 : 0}|${settings.fxEnabled ? 1 : 0}|${settings.castShadows ? 1 : 0}`;

    if (
      !snap &&
      !farDirty &&
      tiles.length === lastSyncTileCount &&
      Math.abs(px - lastSyncPx) < 0.02 &&
      Math.abs(pz - lastSyncPz) < 0.02 &&
      Math.abs(refX - lastSyncRefX) < 0.02 &&
      Math.abs(refZ - lastSyncRefZ) < 0.02 &&
      curSyncKey === lastSyncKey
    ) {
      let animating = false;
      for (let i = 0; i < tiles.length; i++) {
        const fp = tiles[i].fold.progress;
        if (fp > 0.01 && fp < 1) {
          animating = true;
          break;
        }
      }
      if (!animating) return;
    }

    const seen = new Set();
    const treeRWorld = treeTiles * TILE_SIZE + TILE_SIZE * 0.6;
    const treeR2 = treeRWorld * treeRWorld;

    const nearR = settings.lodNearDist;
    const farR = settings.lodFarDist;
    const H = 0.75;
    const shadowR2 = settings.shadowCullRadius * settings.shadowCullRadius;
    const fxR2 = settings.fxRadius * settings.fxRadius;

    farBatch.beginFrame();

    for (let i = 0; i < tiles.length; i++) {
      const rec = tiles[i];
      if (!rec.shown || rec.fold.progress <= 0.01) continue;
      if (rec.cell.model !== 'bridge') {
        const wx = rec.cx * TILE_SIZE;
        const wz = rec.cz * TILE_SIZE;
        const dAx = wx - refX;
        const dAz = wz - refZ;
        const dPx = wx - px;
        const dPz = wz - pz;
        if (dAx * dAx + dAz * dAz > treeR2 && dPx * dPx + dPz * dPz > treeR2) continue;
      }
      seen.add(rec.key);
      let entry = activeTiles.get(rec.key);
      if (!entry) {
        const specs = buildTileSpec(rec.cx, rec.cz, rec.cell);
        entry = {
          cx: rec.cx,
          cz: rec.cz,
          cell: rec.cell,
          items: specs.map((spec) => ({ spec, inst: null, lod: -1 })),
        };
        activeTiles.set(rec.key, entry);
      }

      const p = snap ? (rec.fold.target === 1 ? 1 : 0) : rec.fold.progress;
      const pop = easeOutBack(Math.min(1, Math.max(0, p)));
      const itemVisible = settings.visible && pop > 0.01;

      for (let j = 0; j < entry.items.length; j++) {
        const item = entry.items[j];
        const spec = item.spec;
        const scaleMul = spec.type === 'bridge' ? 1.0 : settings.treeScale;
        const s = Math.max(0.001, pop * spec.baseScale * scaleMul);
        const dx = spec.wx - px;
        const dz = spec.wz - pz;
        const dSq = dx * dx + dz * dz;
        const d = Math.sqrt(dSq);

        let targetLod = 0;
        if (spec.type !== 'bridge' && settings.lodEnabled) {
          const cur = item.lod;
          if (cur === 0) targetLod = d > farR + H ? 2 : d > nearR + H ? 1 : 0;
          else if (cur === 1) targetLod = d < nearR - H ? 0 : d > farR + H ? 2 : 1;
          else if (cur === 2) targetLod = d < nearR - H ? 0 : d < farR - H ? 1 : 2;
          else targetLod = d <= nearR ? 0 : d <= farR ? 1 : 2;
        }
        item.lod = targetLod;

        if (targetLod === 2) {
          if (item.inst) {
            releaseInstance(item.inst);
            item.inst = null;
          }
          if (itemVisible) {
            const pal = getPalette(spec.paletteKey);
            const phase = ((spec.wx * 0.37 + spec.wz * 0.61) % 1 + 1) % 1;
            if (spec.type === 'bush') {
              farBatch.pushBush(spec.wx, spec.wy, spec.wz, spec.rotY, s, pal, phase);
            } else if (spec.type === 'pine') {
              const sxz = s * (spec.scaleXZMul || 1);
              const sy = s * (spec.scaleYMul || 1);
              farBatch.pushPine(spec.wx, spec.wy, spec.wz, spec.rotY, sxz, sy, sxz, pal, phase);
            } else {
              const bare = spec.paletteKey === 'desert' && settings.desertBareness !== undefined
                ? settings.desertBareness
                : (pal.bareness || 0);
              const farScale = spec.type === 'tree2' ? s * 0.94 : s;
              farBatch.pushTree(spec.wx, spec.wy, spec.wz, spec.rotY, farScale, pal, bare, phase);
            }
          }
        } else {
          if (!item.inst) {
            const inst = acquireInstance(spec.type, spec.paletteKey);
            inst.group.position.set(spec.wx, spec.wy, spec.wz);
            inst.group.rotation.order = 'YXZ';
            inst.group.rotation.set(spec.tiltX || 0, spec.rotY, spec.tiltZ || 0);
            item.inst = inst;
          }
          const inst = item.inst;
          inst.group.visible = itemVisible;
          if (spec.type === 'pine') {
            const sxz = s * (spec.scaleXZMul || 1);
            const sy = s * (spec.scaleYMul || 1);
            inst.group.scale.set(sxz, sy, sxz);
          } else {
            inst.group.scale.setScalar(s);
          }
          if (inst.setLod) inst.setLod(targetLod, settings.quality);
          if (inst.setCastShadow) {
            const allowShadow = settings.castShadows && (!settings.lodEnabled || (targetLod === 0 && dSq <= shadowR2));
            inst.setCastShadow(allowShadow);
          }
          if (inst.setFxVisible) {
            inst.setFxVisible(settings.fxEnabled && (!settings.lodEnabled || targetLod === 0) && dSq <= fxR2);
          }
        }
      }
    }

    farBatch.endFrame();

    for (const [key, entry] of activeTiles.entries()) {
      if (!seen.has(key)) {
        for (let j = 0; j < entry.items.length; j++) {
          if (entry.items[j].inst) {
            releaseInstance(entry.items[j].inst);
            entry.items[j].inst = null;
          }
          entry.items[j].lod = -1;
        }
        activeTiles.delete(key);
      }
    }

    let stillAnimating = false;
    for (let i = 0; i < tiles.length; i++) {
      const fp = tiles[i].fold.progress;
      if (fp > 0.01 && fp < 1) {
        stillAnimating = true;
        break;
      }
    }
    farDirty = stillAnimating;
    lastSyncPx = px;
    lastSyncPz = pz;
    lastSyncRefX = refX;
    lastSyncRefZ = refZ;
    lastSyncTileCount = tiles.length;
    lastSyncKey = curSyncKey;
  }

  function updateMaterials(dt, travellerPos) {
    if (dt > 0) simTime += dt;
    const targetNight = daynight && daynight.night ? 1 : 0;
    if (dt <= 0) nightMix = targetNight;
    else if (nightMix !== targetNight) {
      nightMix = targetNight > nightMix ? Math.min(1, nightMix + dt / 1.6) : Math.max(0, nightMix - dt / 1.6);
    }

    if (lights && lights.key) {
      _lightDir.copy(lights.key.position).sub(lights.key.target.position).normalize();
    }

    if (travellerPos) {
      _cutoutCenter.set(travellerPos.x, (travellerPos.y || 0) + 0.36, travellerPos.z);
    }
    const cutoutEnabled = !!(settings.seeThrough && !state.firstPerson && travellerPos);

    windAngleToVec2(settings.windDirectionDeg, simTime, _windDir);

    const params = {
      time: simTime,
      windStrength: settings.windStrength,
      windSpeed: settings.windSpeed,
      windDir: _windDir,
      windVariation: settings.windVariation,
      swayLag: settings.swayLag,
      grainStrength: settings.grainStrength,
      glowIntensity: settings.glowIntensity,
      ribbonOpacity: settings.ribbonOpacity,
      leafDensity: settings.leafDensity,
      desertBarenessOverride: settings.desertBareness,
      lightDir: _lightDir,
      nightMix,
      cutoutCenter: _cutoutCenter,
      cutoutEnabled,
      cutoutRadius: settings.seeThroughRadius,
      cutoutFeather: settings.seeThroughFeather,
      pixelRatio: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1,
    };

    for (const kind of ['tree1', 'tree2', 'pine', 'bush', 'bridge']) {
      for (const matSet of matSets[kind].values()) {
        matSet.update(params);
      }
    }
    farBatch.updateUniforms(params);
  }

  function rebuild() {
    farDirty = true;
    for (const entry of activeTiles.values()) {
      for (let j = 0; j < entry.items.length; j++) {
        if (entry.items[j].inst) releaseInstance(entry.items[j].inst);
      }
    }
    activeTiles.clear();
  }

  function refreshPalettes() {
    if (settings.forcePalette) {
      for (const entry of activeTiles.values()) {
        for (let j = 0; j < entry.items.length; j++) {
          const item = entry.items[j];
          item.spec.paletteKey = settings.forcePalette;
          if (item.inst) item.inst.setMaterialSet(matSets[item.spec.type].get(settings.forcePalette));
        }
      }
    } else {
      rebuild();
    }
  }

  function trunkClearance(x, z) {
    let minC = 10;
    const cx0 = Math.round(x / TILE_SIZE);
    const cz0 = Math.round(z / TILE_SIZE);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const entry = activeTiles.get(`${cx0 + dx},${cz0 + dz}`);
        if (!entry) continue;
        for (let i = 0; i < entry.items.length; i++) {
          const s = entry.items[i].spec;
          if (!(s.trunkRadius > 0)) continue;
          const r = s.trunkRadius * settings.treeScale;
          const d = Math.hypot(x - s.wx, z - s.wz) - r;
          if (d < minC) minC = d;
        }
      }
    }
    return minC;
  }

  const _nearTreeOut = { x: 0, z: 0, radius: 1.75, paletteKey: 'heartland', label: 'Heartland' };
  function nearestTree(x, z, maxDist = 1.75) {
    let bestDistSq = maxDist * maxDist;
    let bestSpec = null;
    const cx0 = Math.round(x / TILE_SIZE);
    const cz0 = Math.round(z / TILE_SIZE);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const entry = activeTiles.get(`${cx0 + dx},${cz0 + dz}`);
        if (!entry) continue;
        for (let i = 0; i < entry.items.length; i++) {
          const item = entry.items[i];
          if (!item.inst || !item.inst.group.visible) continue;
          const s = item.spec;
          if (s.type === 'bridge') continue;
          const ddx = x - s.wx;
          const ddz = z - s.wz;
          const dSq = ddx * ddx + ddz * ddz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestSpec = s;
          }
        }
      }
    }
    if (!bestSpec) return null;
    const pal = getPalette(bestSpec.paletteKey);
    _nearTreeOut.x = bestSpec.wx;
    _nearTreeOut.z = bestSpec.wz;
    _nearTreeOut.radius = maxDist;
    _nearTreeOut.paletteKey = bestSpec.paletteKey;
    _nearTreeOut.label = (pal && pal.label) || bestSpec.paletteKey;
    return _nearTreeOut;
  }

  const _nearTrunkOut = { x: 0, z: 0, r: 0.18, dist: 0 };
  function nearestTrunk(x, z, maxDist = 0.85) {
    let bestDistSq = maxDist * maxDist;
    let bestSpec = null;
    let bestR = 0.18;
    const cx0 = Math.round(x / TILE_SIZE);
    const cz0 = Math.round(z / TILE_SIZE);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const entry = activeTiles.get(`${cx0 + dx},${cz0 + dz}`);
        if (!entry) continue;
        for (let i = 0; i < entry.items.length; i++) {
          const item = entry.items[i];
          if (!item.inst || !item.inst.group.visible) continue;
          const s = item.spec;
          if (s.type === 'bridge') continue;
          if (!(s.trunkRadius > 0)) continue;
          const ddx = x - s.wx;
          const ddz = z - s.wz;
          const dSq = ddx * ddx + ddz * ddz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestSpec = s;
            bestR = s.trunkRadius * settings.treeScale;
          }
        }
      }
    }
    if (!bestSpec) return null;
    _nearTrunkOut.x = bestSpec.wx;
    _nearTrunkOut.z = bestSpec.wz;
    _nearTrunkOut.r = bestR;
    _nearTrunkOut.dist = Math.sqrt(bestDistSq);
    return _nearTrunkOut;
  }

  const _nearBushOut = { x: 0, z: 0, r: 0.45, dist: 0, overlap: 0 };
  function nearestBush(x, z, maxDist = 1.05) {
    let bestDistSq = maxDist * maxDist;
    let bestSpec = null;
    let bestR = 0.45;
    const cx0 = Math.round(x / TILE_SIZE);
    const cz0 = Math.round(z / TILE_SIZE);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const entry = activeTiles.get(`${cx0 + dx},${cz0 + dz}`);
        if (!entry) continue;
        for (let i = 0; i < entry.items.length; i++) {
          const item = entry.items[i];
          if (!item.inst || !item.inst.group.visible) continue;
          const s = item.spec;
          if (s.type !== 'bush') continue;
          const ddx = x - s.wx;
          const ddz = z - s.wz;
          const dSq = ddx * ddx + ddz * ddz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestSpec = s;
            bestR = Math.max(0.32, s.baseScale * 2.45 * settings.treeScale);
          }
        }
      }
    }
    if (!bestSpec) return null;
    const dist = Math.sqrt(bestDistSq);
    const touchR = bestR + 0.24;
    if (dist > touchR) return null;
    _nearBushOut.x = bestSpec.wx;
    _nearBushOut.z = bestSpec.wz;
    _nearBushOut.r = bestR;
    _nearBushOut.dist = dist;
    _nearBushOut.overlap = Math.max(0, Math.min(1, 1 - dist / touchR));
    return _nearBushOut;
  }

  return {
    group,
    settings,
    trunkClearance,
    nearestTree,
    nearestTrunk,
    nearestBush,
    getWindDir: () => _windDir,
    update(dt, travellerPos) {
      syncActiveTiles(travellerPos, false);
      updateMaterials(dt, travellerPos);
    },
    settle(travellerPos) {
      syncActiveTiles(travellerPos, true);
      updateMaterials(0, travellerPos);
    },
    rebuild,
    refreshPalettes,
    setVisible(v) {
      farDirty = true;
      settings.visible = !!v;
      group.visible = settings.visible;
      farBatch.setVisible(settings.visible);
    },
    setCastShadows(v) {
      farDirty = true;
      settings.castShadows = !!v;
      for (const entry of activeTiles.values()) {
        for (const item of entry.items) {
          if (item.inst && item.inst.setCastShadow) item.inst.setCastShadow(settings.castShadows && item.lod === 0);
        }
      }
      for (const k of ['tree1', 'tree2', 'pine', 'bush', 'bridge']) {
        for (const inst of pools[k]) {
          if (inst.setCastShadow) inst.setCastShadow(settings.castShadows);
        }
      }
    },
    setFxEnabled(v) {
      farDirty = true;
      settings.fxEnabled = !!v;
    },
    setForcePalette(key) {
      farDirty = true;
      settings.forcePalette = key || null;
      rebuild();
    },
    setQuality(q) {
      farDirty = true;
      settings.quality = q === 'low' ? 'low' : q === 'med' || q === 'medium' ? 'medium' : 'high';
      for (const entry of activeTiles.values()) {
        for (const item of entry.items) {
          if (item.inst && item.inst.type === 'bush' && item.inst.setLod) item.inst.setLod(item.lod, settings.quality);
        }
      }
    },
    setWireframe(v) {
      settings.wireframe = !!v;
      for (const kind of ['tree1', 'tree2', 'pine', 'bush', 'bridge']) {
        for (const matSet of matSets[kind].values()) matSet.setWireframe(settings.wireframe);
      }
      farBatch.setWireframe(settings.wireframe);
    },
    stats() {
      let tree1 = 0;
      let tree2 = 0;
      let pine = 0;
      let bush = 0;
      let fxActive = 0;
      let lod0 = 0;
      let lod1 = 0;
      let lod2 = 0;
      for (const entry of activeTiles.values()) {
        for (const item of entry.items) {
          if (item.spec.type === 'bridge') continue;
          if (item.lod === 2) {
            if (!settings.visible) continue;
            lod2++;
            if (item.spec.type === 'tree1') tree1++;
            else if (item.spec.type === 'tree2') tree2++;
            else if (item.spec.type === 'pine') pine++;
            else bush++;
            continue;
          }
          const inst = item.inst;
          if (!inst || !inst.group.visible) continue;
          if (item.lod === 1) lod1++;
          else lod0++;
          if (inst.type === 'tree1') tree1++;
          else if (inst.type === 'tree2') tree2++;
          else if (inst.type === 'pine') pine++;
          else bush++;
          if (inst.fxGroup && inst.fxGroup.visible) fxActive++;
        }
      }
      return {
        tree1,
        tree2,
        pine,
        bush,
        fxActive,
        lod0,
        lod1,
        lod2,
        farBatch: farBatch.stats(),
        totalVisible: tree1 + tree2 + pine + bush,
        pooled: pools.tree1.length + pools.tree2.length + pools.pine.length + pools.bush.length,
      };
    },
    dispose() {
      rebuild();
      farBatch.dispose();
      for (const k of ['tree1', 'tree2', 'pine', 'bush', 'bridge']) {
        for (const inst of pools[k]) inst.dispose();
        pools[k].length = 0;
        for (const ms of matSets[k].values()) ms.dispose();
      }
      scene.remove(group);
    },
  };
}
