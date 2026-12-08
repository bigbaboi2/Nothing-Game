// Analytical WFC World Streaming, Walkability & Bridge Height (zero tiles.glb / BatchedMesh / paper flaps).
import * as THREE from 'three';
import { CONFIG, TILE_SIZE, REVEAL_RADIUS, FOLD_BACK_RADIUS, DESPAWN_RADIUS, PATH_WIDTH, RIVER_WIDTH } from '../core/config.js';
import { bus } from '../core/events.js';
import { hash2f } from '../core/rng.js';
import { createBook } from './book.js';
import { biomeAt as biomeIdAt } from '../core/biomes.js';
import { state } from '../core/state.js';

const hypot2 = (a, b) => Math.sqrt(a * a + b * b);

const HALF = TILE_SIZE / 2;
const CACHE = 64;
const CMASK = CACHE - 1;
const RISE_DURATION = 0.44; // seconds for a tile record's fold.progress to grow from 0 to 1
const FOLD_DURATION = 0.36;

/** Exact arch profile matching src/watercolor/bridge.js (rot 0: path along Z, river along X). */
function bridgeArchY(v) {
  const av = Math.abs(v);
  if (av >= 0.96) return 0;
  const u = Math.max(-1, Math.min(1, v / 0.88));
  const c = Math.cos(u * Math.PI * 0.5);
  return 0.018 + 0.145 * Math.pow(Math.max(0, c), 1.45);
}

/** The live world, for camera sight checks. */
export const sight = { world: null };

export function createWorld({ scene, wfc, materials, quality }) {
  const W = CONFIG.world;
  const group = new THREE.Group();
  group.name = 'world';
  scene.add(group);

  const book = createBook({ scene, wfc, materials, quality });

  // ---- WFC cell cache ---------------------------------------------------------------------------
  const cacheX = new Int32Array(CACHE * CACHE).fill(0x7fffffff);
  const cacheZ = new Int32Array(CACHE * CACHE).fill(0x7fffffff);
  const cacheV = new Array(CACHE * CACHE);
  function cellAt(cx, cz) {
    const i = ((cz & CMASK) << 6) | (cx & CMASK);
    if (cacheX[i] === cx && cacheZ[i] === cz) return cacheV[i];
    cacheX[i] = cx;
    cacheZ[i] = cz;
    return (cacheV[i] = wfc.get(cx, cz));
  }

  // ---- virtual tile streaming records (consumed by watercolor/forest.js & watercolor/grass.js) ---
  const activeMap = new Map();
  const activeList = [];
  let externalClearance = null;

  const keyOf = (cx, cz) => cx + ',' + cz;

  function acquireRecord(cx, cz, cell) {
    const rec = {
      key: keyOf(cx, cz),
      cx,
      cz,
      cell,
      model: cell.model,
      shown: true,
      delay: 0,
      fold: { progress: 0, target: 0 },
    };
    activeMap.set(rec.key, rec);
    activeList.push(rec);
    return rec;
  }

  function releaseRecord(rec, idx) {
    activeMap.delete(rec.key);
    const last = activeList.length - 1;
    if (idx !== last) activeList[idx] = activeList[last];
    activeList.pop();
  }

  // ---- streaming state --------------------------------------------------------------------------
  const last = { x: 0, z: 0, px: 0, pz: 0, dx: 0, dz: 0, sx: 0, sz: 0, valid: false };
  const reach = {
    reveal: REVEAL_RADIUS,
    fold: FOLD_BACK_RADIUS,
    despawn: DESPAWN_RADIUS,
    near: REVEAL_RADIUS * (W.nearRadiusMul ?? 1.07),
    center: null,
  };
  let bias = W.forwardBias;
  let biasX = 0;
  let biasZ = 0;

  function stream(dt, instant) {
    const fpBonus = state.firstPerson ? Math.max(0, state.fpExtraRadius || 0) : 0;
    const zoomBonus = state.zoomAdaptiveRender ? Math.max(0, state.viewReach || 0) : 0;
    const userBase = Math.max(
      state.chunkRadius || REVEAL_RADIUS,
      state.treeRenderRadius || 0,
      state.grassRenderRadius || 0,
    );
    const baseR = Math.min(13.0, Math.max(2.0, userBase + fpBonus + zoomBonus));
    const foldR = baseR + (W.foldHysteresis ?? 0.65);
    const despawnR = Math.max(DESPAWN_RADIUS, foldR + 1.8);
    const nearR = baseR * (W.nearRadiusMul ?? 1.07);

    const tx = last.x;
    const tz = last.z;
    const camLen = hypot2(state.camForwardX || 0, state.camForwardZ || 0);
    const fwdX = camLen > 0.2 ? (state.camForwardX / camLen) : last.sx;
    const fwdZ = camLen > 0.2 ? (state.camForwardZ / camLen) : last.sz;
    const fwdBiasTiles = Math.max(0, Math.min(3.5, state.forwardRenderBias ?? bias));
    const ax = tx + fwdX * (fwdBiasTiles * TILE_SIZE);
    const az = tz + fwdZ * (fwdBiasTiles * TILE_SIZE);
    biasX = ax;
    biasZ = az;

    reach.reveal = baseR;
    reach.fold = foldR;
    reach.despawn = despawnR;
    reach.near = nearR;
    reach.center = { x: ax, z: az };
    reach.fpBonus = fpBonus;
    reach.zoomBonus = zoomBonus;
    state.activeWorldRadius = Math.max(
      Math.hypot(ax - tx, az - tz) + baseR * TILE_SIZE,
      nearR * TILE_SIZE,
    );

    const scanR = Math.ceil(baseR + fwdBiasTiles + 1);
    const cx0 = Math.round(tx / TILE_SIZE);
    const cz0 = Math.round(tz / TILE_SIZE);
    const baseR2 = baseR * baseR;
    const nearR2 = nearR * nearR;
    const foldR2 = foldR * foldR;
    const despawnR2 = despawnR * despawnR;
    const cullBehind = !!state.cullBehind;
    const hasDir = cullBehind && hypot2(fwdX, fwdZ) > 0.2;
    const foldBehind = Math.max(2.6, baseR * 0.65);

    for (let dz = -scanR; dz <= scanR; dz++) {
      for (let dx = -scanR; dx <= scanR; dx++) {
        const cx = cx0 + dx;
        const cz = cz0 + dz;
        const wx = cx * TILE_SIZE;
        const wz = cz * TILE_SIZE;
        const dTx = (wx - tx) / TILE_SIZE;
        const dTz = (wz - tz) / TILE_SIZE;
        const dT2 = dTx * dTx + dTz * dTz;
        const dAx = (wx - ax) / TILE_SIZE;
        const dAz = (wz - az) / TILE_SIZE;
        const dA2 = dAx * dAx + dAz * dAz;

        if (dA2 > baseR2 && dT2 > nearR2) continue;
        if (hasDir) {
          const behind = -(dTx * fwdX + dTz * fwdZ);
          if (behind > foldBehind) continue;
        }

        const k = keyOf(cx, cz);
        let rec = activeMap.get(k);
        if (!rec) {
          rec = acquireRecord(cx, cz, cellAt(cx, cz));
          rec.delay = instant ? 0 : Math.sqrt(dT2) * (W.rippleDelay ?? 0.055) + hash2f(cx, cz, wfc.seed) * (W.rippleJitter ?? 0.035);
        }
        if (rec.fold.target !== 1) {
          rec.fold.target = 1;
          bus.emit('tile:rise', { x: cx, z: cz });
        }
        if (instant) {
          rec.delay = 0;
          rec.fold.progress = 1;
        }
      }
    }

    for (let i = activeList.length - 1; i >= 0; i--) {
      const rec = activeList[i];
      const wx = rec.cx * TILE_SIZE;
      const wz = rec.cz * TILE_SIZE;
      const dTx = (wx - tx) / TILE_SIZE;
      const dTz = (wz - tz) / TILE_SIZE;
      const dT2 = dTx * dTx + dTz * dTz;
      const dAx = (wx - ax) / TILE_SIZE;
      const dAz = (wz - az) / TILE_SIZE;
      const dA2 = dAx * dAx + dAz * dAz;

      let behindFar = false;
      if (hasDir) {
        const behind = -(dTx * fwdX + dTz * fwdZ);
        if (behind > foldBehind + (W.foldBehindHysteresis ?? 0.5)) behindFar = true;
      }

      if (rec.fold.target === 1 && ((dA2 > foldR2 && dT2 > nearR2) || behindFar)) {
        rec.fold.target = 0;
        bus.emit('tile:fold', { x: rec.cx, z: rec.cz });
      }

      if (instant) {
        rec.fold.progress = rec.fold.target;
      } else if (rec.fold.target === 1) {
        if (rec.delay > 0) rec.delay = Math.max(0, rec.delay - dt);
        else if (rec.fold.progress < 1) rec.fold.progress = Math.min(1, rec.fold.progress + dt / RISE_DURATION);
      } else if (rec.fold.progress > 0) {
        rec.fold.progress = Math.max(0, rec.fold.progress - dt / FOLD_DURATION);
      }

      if (rec.fold.target === 0 && rec.fold.progress <= 0 && dT2 > despawnR2) {
        releaseRecord(rec, i);
      } else if (instant && rec.fold.target === 0) {
        releaseRecord(rec, i);
      }
    }
  }

  // ---- analytical walkability / surface / height ------------------------------------------------
  const RW = RIVER_WIDTH / 2 + (W.waterPadding || 0.03);
  const PW = PATH_WIDTH / 2;

  function inStrip(dx, dz, dir, w) {
    if (dir === 0) return Math.abs(dx) <= w && dz <= w;
    if (dir === 1) return Math.abs(dz) <= w && dx >= -w;
    if (dir === 2) return Math.abs(dx) <= w && dz >= -w;
    return Math.abs(dz) <= w && dx <= w;
  }

  function onKind(s, kind, dx, dz, w) {
    const n = s.n === kind; const e = s.e === kind; const so = s.s === kind; const we = s.w === kind;
    const count = (n ? 1 : 0) + (e ? 1 : 0) + (so ? 1 : 0) + (we ? 1 : 0);
    if (count === 0) return false;
    if (count === 2 && !(n && so) && !(e && we)) {
      const kx = e ? HALF : -HALF;
      const kz = n ? -HALF : HALF;
      const r = hypot2(dx - kx, dz - kz) - HALF;
      return r >= -w && r <= w;
    }
    return (n && inStrip(dx, dz, 0, w)) || (e && inStrip(dx, dz, 1, w)) || (so && inStrip(dx, dz, 2, w)) || (we && inStrip(dx, dz, 3, w));
  }

  let qU = 0;
  let qV = 0;
  function classify(x, z) {
    const cx = Math.round(x / TILE_SIZE);
    const cz = Math.round(z / TILE_SIZE);
    const cell = cellAt(cx, cz);
    const dx = x - cx * TILE_SIZE;
    const dz = z - cz * TILE_SIZE;
    let u = dx;
    let v = dz;
    const rot = ((cell.rot % 4) + 4) % 4;
    for (let i = 0; i < rot; i++) { const t = u; u = v; v = -t; }
    qU = u;
    qV = v;
    const s = cell.sockets;
    const onPath = onKind(s, 'path', dx, dz, PW);
    const onRiver = onKind(s, 'river', dx, dz, RW);
    if (onPath && onRiver) return 2;
    if (onRiver) return 3;
    if (onPath) return 1;
    if (cell.model === 'pond') {
      const pr = (W.pondRadius || 0.62) + (W.waterPadding || 0.03);
      if (dx * dx + dz * dz < pr * pr) return 3;
    }
    const pd = W.ponds && W.ponds[cell.model];
    if (pd) {
      const pu = u - pd[0];
      const pv = v - pd[1];
      const pr = pd[2] + (W.waterPadding || 0.03);
      if (pu * pu + pv * pv < pr * pr) return 3;
    }
    return 0;
  }

  const FREE = 4;
  function clearanceAt(x, z) {
    const s = classify(x, z);
    if (s === 3) return -0.05;
    if (s === 2) return FREE;
    let best = FREE;
    if (externalClearance !== null && s !== 1) {
      const ext = externalClearance(x, z);
      if (ext < best) best = ext;
    }
    return best;
  }

  const SURFACES = ['grass', 'path', 'bridge', 'water'];

  const api = {
    group,
    book,
    wfc,
    tileRecord(cx, cz) { return activeMap.get(keyOf(cx, cz)) || null; },
    update(dt, travellerPos, moveDir) {
      const jump = !last.valid || hypot2(travellerPos.x - last.px, travellerPos.z - last.pz) > 1.5;
      last.px = travellerPos.x;
      last.pz = travellerPos.z;
      last.valid = true;

      const G = W.graceRadius || 0;
      const gx = travellerPos.x - last.x;
      const gz = travellerPos.z - last.z;
      const gl = hypot2(gx, gz);
      if (jump) {
        last.x = travellerPos.x;
        last.z = travellerPos.z;
        if (moveDir && hypot2(moveDir.x, moveDir.z) > 1e-4) {
          last.sx = moveDir.x; last.sz = moveDir.z; last.dx = moveDir.x; last.dz = moveDir.z;
        }
      } else if (gl > G) {
        const s = (gl - G) / gl;
        last.x += gx * s;
        last.z += gz * s;
        last.dx = gx / gl;
        last.dz = gz / gl;
        const a = 1 - Math.exp(-dt / Math.max(0.05, W.dirSmooth || 0.3));
        last.sx += (last.dx - last.sx) * a;
        last.sz += (last.dz - last.sz) * a;
      }

      bias = W.forwardBias;
      book.follow(travellerPos);
      stream(dt, jump);
      book.update(dt, travellerPos);
    },
    get viewReach() { return reach; },
    faceCamera() {},
    sightBlocked() { return false; },
    settle() {
      if (!last.valid) return;
      book.follow(last);
      stream(0, true);
      book.settle();
    },
    isWalkable(x, z) { return clearanceAt(x, z) > 0; },
    clearance: clearanceAt,
    barrierClearance(x, z) {
      const cx = Math.round(x / TILE_SIZE);
      const cz = Math.round(z / TILE_SIZE);
      const cell = cellAt(cx, cz);
      const m = cell && cell.model ? String(cell.model) : '';
      if (m.includes('hill') || m.includes('mountain') || m.includes('cliff')) {
        return clearanceAt(x, z);
      }
      return FREE;
    },
    heightAt(x, z) {
      const cx = Math.round(x / TILE_SIZE);
      const cz = Math.round(z / TILE_SIZE);
      const cell = cellAt(cx, cz);
      if (!cell || cell.model !== 'bridge') return 0;
      let u = x - cx * TILE_SIZE;
      let v = z - cz * TILE_SIZE;
      const rot = ((cell.rot % 4) + 4) % 4;
      for (let i = 0; i < rot; i++) { const t = u; u = v; v = -t; }
      const hw = W.deckHalfWidth || 0.31;
      const au = Math.abs(u);
      if (au >= hw + 0.12) return 0;
      const arch = bridgeArchY(v);
      let side = 1 - (au - hw) / 0.12;
      if (side > 1) side = 1;
      else if (side < 0) side = 0;
      return arch * side * side * (3 - 2 * side);
    },
    surfaceAt(x, z) { return SURFACES[classify(x, z)]; },
    tileAt(cx, cz) { return cellAt(cx, cz); },
    biomeAt(x, z) { return biomeIdAt(wfc.seed, Math.round(x / TILE_SIZE), Math.round(z / TILE_SIZE)); },
    activeTiles() { return activeList.slice(); },
    stats() {
      let shown = 0;
      for (let i = 0; i < activeList.length; i++) if (activeList[i].shown) shown++;
      return {
        active: activeList.length,
        pooled: 0,
        moving: 0,
        collapsed: wfc.size ?? 0,
        shown,
        created: activeList.length,
        batches: 0,
        instances: 0,
      };
    },
    setExternalClearance(fn) { externalClearance = typeof fn === 'function' ? fn : null; },
    dispose() {
      scene.remove(group);
      book.dispose();
    },
  };
  sight.world = api;
  return api;
}
