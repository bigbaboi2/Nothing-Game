// Leafpath Watercolor World Map (M key): seamless hand-painted watercolor landscape with
// smooth biome transitions, winding rivers & sunlit trails, miniature painted bridges & tree canopies,
// organic cloud-brush fog of war, large bottom-left compass, and bug-free drag/zoom/recenter.
import { CONFIG, TILE_SIZE } from '../core/config.js';
import { bus } from '../core/events.js';
import { BIOMES, biomeWeights } from '../core/biomes.js';
import { BASE_PALETTES, chooseTreePaletteKey } from '../watercolor/palettes.js';

const DEFAULTS = {
  duration: 0.42,
  lift: 0.65,
  liftPitch: 70,
  minSpan: 5,
  maxSpan: 90,
  fitMax: 24,
  fitPad: 1.8,
  panSpeed: 0.9,
  maxBufPx: 1480,
};

// Soft watercolor ground pigments per biome (in BIOMES order: heartland, desert, snow, blossom, pinewood)
const BIOME_RGB = [
  [162, 180, 114], // heartland: sunlit warm meadow
  [222, 192, 128], // desert: warm sand
  [218, 232, 242], // snow: winter frost
  [172, 202, 128], // blossom: spring meadow (with subtle sakura blush added below)
  [82, 114, 94],   // pinewood: deep misty moss
];

const PATH_COLORS = {
  heartland: '#e8d7b2',
  desert: '#efe0bb',
  snow: '#c6d5e6',
  blossom: '#ecdcc0',
  pinewood: '#c4b189',
};

const DENSE_FOREST = new Set(['forest', 'deep_pines', 'snow_pines', 'blossom_orchard']);
const LIGHT_FOREST = new Set(['grove', 'blossom_lane', 'village_green', 'desert_cacti']);
const MEADOW_ACCENT = new Set(['meadow_flowers', 'blossom_garden', 'mushroom_glade']);
const DIR_VEC = { n: [0, -0.5], e: [0.5, 0], s: [0, 0.5], w: [-0.5, 0] };

const TAU = Math.PI * 2;
const key = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hash = (x, z, k) => {
  let h = (Math.imul(x | 0, 0x9e3779b1) ^ Math.imul(z | 0, 0x85ebca6b) ^ Math.imul(k | 0, 0xc2b2ae35)) >>> 0;
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
};
function vnoise(seed, x, z, k) {
  const xi = Math.floor(x); const zi = Math.floor(z);
  const fx = x - xi; const fz = z - zi;
  const ux = fx * fx * (3 - 2 * fx); const uz = fz * fz * (3 - 2 * fz);
  const a = hash(xi ^ seed, zi, k); const b = hash((xi + 1) ^ seed, zi, k);
  const c = hash(xi ^ seed, zi + 1, k); const d = hash((xi + 1) ^ seed, zi + 1, k);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

const MAP_CSS = `
#lp-map-overlay {
  position: fixed;
  inset: 0;
  z-index: 8800;
  display: none;
  align-items: center;
  justify-content: center;
  padding: 26px;
  box-sizing: border-box;
  background: radial-gradient(circle at 50% 45%, rgba(18, 22, 17, 0.74), rgba(10, 12, 9, 0.9));
  backdrop-filter: blur(11px);
  -webkit-backdrop-filter: blur(11px);
  opacity: 0;
  transition: opacity 0.28s ease;
  user-select: none;
}
#lp-map-overlay.open {
  opacity: 1;
}
.lp-map-frame {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: 16px;
  overflow: hidden;
  background: radial-gradient(circle at 50% 48%, #212820 0%, #151914 68%, #0e110d 100%);
  border: 1px solid rgba(226, 214, 186, 0.26);
  box-shadow: 0 28px 80px rgba(6, 8, 5, 0.72), inset 0 0 90px rgba(10, 12, 9, 0.65);
}
#lp-map-canvas {
  display: block;
  width: 100%;
  height: 100%;
  cursor: grab;
  touch-action: none;
}
#lp-map-canvas:active {
  cursor: grabbing;
}
.lp-map-close {
  position: absolute;
  top: 20px;
  right: 20px;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid rgba(226, 214, 186, 0.32);
  background: rgba(24, 28, 22, 0.84);
  color: #f2ead8;
  font-size: 24px;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  backdrop-filter: blur(8px);
  transition: background 0.16s ease, border-color 0.16s ease, transform 0.16s ease;
}
.lp-map-close:hover {
  background: rgba(74, 98, 68, 0.82);
  border-color: rgba(232, 216, 178, 0.72);
  transform: scale(1.06);
}
.lp-map-compass {
  position: absolute;
  left: 24px;
  bottom: 24px;
  width: 92px;
  height: 92px;
  border-radius: 50%;
  background: rgba(22, 26, 21, 0.84);
  border: 1px solid rgba(226, 214, 186, 0.28);
  box-shadow: 0 10px 28px rgba(6, 8, 5, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  backdrop-filter: blur(10px);
  pointer-events: none;
}
.lp-map-tools {
  position: absolute;
  right: 24px;
  bottom: 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}
.lp-map-tool-btn {
  width: 52px;
  height: 52px;
  border-radius: 13px;
  border: 1px solid rgba(226, 214, 186, 0.3);
  background: rgba(24, 28, 22, 0.84);
  color: #f2ead8;
  font-size: 24px;
  font-weight: 600;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  backdrop-filter: blur(8px);
  box-shadow: 0 6px 18px rgba(6, 8, 5, 0.36);
  transition: background 0.16s ease, border-color 0.16s ease, transform 0.14s ease;
}
.lp-map-tool-btn:hover {
  background: rgba(74, 98, 68, 0.84);
  border-color: rgba(232, 216, 178, 0.72);
  transform: translateY(-1px);
}
`;

export function createAtlasMap(ctx) {
  const { renderer, wfc, traveller, follow, controls, progress, seed } = ctx;
  const A = { ...DEFAULTS, ...((CONFIG.game && CONFIG.game.atlasmap) || {}) };
  const headless = typeof document === 'undefined' || !renderer;

  let want = false;
  let t = 0;
  let basePose = null;
  let cellsDirty = true;
  let bufDirty = true;
  let zoomIdle = 0;
  let canToggleFn = null;
  const cells = new Map();
  const bounds = { x0: 0, x1: 0, z0: 0, z1: 0 };
  const view = { x: 0, z: 0, span: 12, tx: 0, tz: 0, tspan: 12, fit: 12 };
  const buf = { x: 0, z: 0, ppc: 48, span: 18, ok: false };
  const held = new Set();
  const wBuf = new Float32Array(BIOMES.length);

  // Offscreen canvases for watercolor painting layers
  let bufCanvas = null;
  let groundCanvas = null;
  let layerCanvas = null;
  let maskCanvas = null;

  // ---- DOM UI ----
  let styleEl = null;
  let overlayEl = null;
  let canvasEl = null;
  let ctx2d = null;
  let hideTimer = 0;

  function ensureUI() {
    if (overlayEl || headless) return;
    styleEl = document.createElement('style');
    styleEl.textContent = MAP_CSS;
    document.head.appendChild(styleEl);

    overlayEl = document.createElement('div');
    overlayEl.id = 'lp-map-overlay';
    overlayEl.innerHTML = `
      <div class="lp-map-frame">
        <canvas id="lp-map-canvas"></canvas>
        <button type="button" class="lp-map-close" id="lp-map-close" aria-label="Close">×</button>
        <div class="lp-map-compass" aria-hidden="true">
          <svg width="70" height="70" viewBox="0 0 80 80">
            <circle cx="40" cy="40" r="34" fill="none" stroke="rgba(226,214,186,0.28)" stroke-width="1.2"/>
            <circle cx="40" cy="40" r="26" fill="none" stroke="rgba(226,214,186,0.14)" stroke-width="0.9" stroke-dasharray="2 3"/>
            <line x1="40" y1="5" x2="40" y2="10" stroke="rgba(226,214,186,0.65)" stroke-width="1.4"/>
            <line x1="40" y1="70" x2="40" y2="75" stroke="rgba(226,214,186,0.45)" stroke-width="1.2"/>
            <line x1="5" y1="40" x2="10" y2="40" stroke="rgba(226,214,186,0.45)" stroke-width="1.2"/>
            <line x1="70" y1="40" x2="75" y2="40" stroke="rgba(226,214,186,0.45)" stroke-width="1.2"/>
            <polygon points="40,18 45,35 62,40 45,45 40,62 35,45 18,40 35,35" fill="rgba(164,178,144,0.22)" stroke="rgba(226,214,186,0.35)" stroke-width="0.9"/>
            <polygon points="40,13 46.5,40 40,35.5 33.5,40" fill="#d48c4a"/>
            <polygon points="40,67 46.5,40 40,44.5 33.5,40" fill="rgba(232,222,198,0.42)"/>
            <circle cx="40" cy="40" r="3.4" fill="#f2ead8" stroke="#1d221c" stroke-width="1"/>
            <text x="40" y="10.5" text-anchor="middle" font-family="Georgia, serif" font-size="8.5" font-weight="700" fill="#e8c391">N</text>
            <text x="40" y="76" text-anchor="middle" font-family="Georgia, serif" font-size="7" fill="rgba(226,214,186,0.58)">S</text>
            <text x="75.2" y="42.4" text-anchor="middle" font-family="Georgia, serif" font-size="7" fill="rgba(226,214,186,0.58)">E</text>
            <text x="4.8" y="42.4" text-anchor="middle" font-family="Georgia, serif" font-size="7" fill="rgba(226,214,186,0.58)">W</text>
          </svg>
        </div>
        <div class="lp-map-tools">
          <button type="button" class="lp-map-tool-btn" id="lp-map-recenter" title="Center (C)" aria-label="Center">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round">
              <circle cx="12" cy="12" r="6"/>
              <circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"/>
              <line x1="12" y1="2.5" x2="12" y2="5.5"/>
              <line x1="12" y1="18.5" x2="12" y2="21.5"/>
              <line x1="2.5" y1="12" x2="5.5" y2="12"/>
              <line x1="18.5" y1="12" x2="21.5" y2="12"/>
            </svg>
          </button>
          <button type="button" class="lp-map-tool-btn" id="lp-map-zin" aria-label="Zoom in">+</button>
          <button type="button" class="lp-map-tool-btn" id="lp-map-zout" aria-label="Zoom out">−</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlayEl);

    canvasEl = overlayEl.querySelector('#lp-map-canvas');
    ctx2d = canvasEl.getContext('2d');
    bufCanvas = document.createElement('canvas');
    groundCanvas = document.createElement('canvas');
    layerCanvas = document.createElement('canvas');
    maskCanvas = document.createElement('canvas');

    overlayEl.querySelector('#lp-map-close').addEventListener('click', () => setOpen(false));
    overlayEl.querySelector('#lp-map-recenter').addEventListener('click', () => centerOnPlayer());
    overlayEl.querySelector('#lp-map-zin').addEventListener('click', () => {
      view.tspan *= 0.78;
      zoomIdle = 0;
      clampView();
    });
    overlayEl.querySelector('#lp-map-zout').addEventListener('click', () => {
      view.tspan *= 1.28;
      zoomIdle = 0;
      clampView();
    });

    for (const ev of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'wheel']) {
      overlayEl.addEventListener(ev, (e) => e.stopPropagation());
    }
    canvasEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove, true);
    window.addEventListener('pointerup', onPointerUp, true);
    window.addEventListener('pointercancel', onPointerUp, true);
    window.addEventListener('mouseup', onPointerUp, true);
    canvasEl.addEventListener('wheel', onWheel, { passive: false });
  }

  function readCells() {
    cells.clear();
    let x0 = 1e9; let x1 = -1e9; let z0 = 1e9; let z1 = -1e9;
    progress.eachCell((cx, cz, biome) => {
      cells.set(key(cx, cz), typeof biome === 'string' ? biome : 'heartland');
      if (cx < x0) x0 = cx; if (cx > x1) x1 = cx;
      if (cz < z0) z0 = cz; if (cz > z1) z1 = cz;
    });
    const px = Math.round(traveller.position.x / TILE_SIZE);
    const pz = Math.round(traveller.position.z / TILE_SIZE);
    if (!cells.size) { x0 = x1 = px; z0 = z1 = pz; }
    bounds.x0 = x0; bounds.x1 = x1; bounds.z0 = z0; bounds.z1 = z1;
    cellsDirty = false;
  }

  const canvasAspect = () => {
    if (!canvasEl) return 16 / 9;
    const w = canvasEl.clientWidth || window.innerWidth || 1280;
    const h = canvasEl.clientHeight || window.innerHeight || 720;
    return w / Math.max(1, h);
  };

  function fitView() {
    const px = traveller.position.x / TILE_SIZE;
    const pz = traveller.position.z / TILE_SIZE;
    const fa = canvasAspect();
    const hx = Math.max(px - bounds.x0, bounds.x1 - px) + 0.5 + A.fitPad;
    const hz = Math.max(pz - bounds.z0, bounds.z1 - pz) + 0.5 + A.fitPad;
    let span = clamp(Math.max(hz * 2, (hx * 2) / fa), Math.max(A.minSpan, 8), A.fitMax);
    let ox = px; let oz = pz;
    const bw = bounds.x1 - bounds.x0 + 1 + A.fitPad * 2;
    const bh = bounds.z1 - bounds.z0 + 1 + A.fitPad * 2;
    if (Math.max(bh, bw / fa) <= A.fitMax) {
      ox = (px + (bounds.x0 + bounds.x1) / 2) / 2;
      oz = (pz + (bounds.z0 + bounds.z1) / 2) / 2;
      const qx = Math.max(ox - bounds.x0, bounds.x1 - ox) + 0.5 + A.fitPad;
      const qz = Math.max(oz - bounds.z0, bounds.z1 - oz) + 0.5 + A.fitPad;
      span = clamp(Math.max(qz * 2, (qx * 2) / fa), Math.max(A.minSpan, 8), A.fitMax);
    }
    view.fit = span;
    view.x = view.tx = ox;
    view.z = view.tz = oz;
    view.span = view.tspan = span;
  }

  function centerOnPlayer() {
    view.tx = traveller.position.x / TILE_SIZE;
    view.tz = traveller.position.z / TILE_SIZE;
    clampView();
  }

  function clampView() {
    view.tspan = clamp(view.tspan, A.minSpan, Math.max(A.maxSpan * 0.35, Math.min(A.maxSpan, view.fit * 1.8)));
    view.tx = clamp(view.tx, bounds.x0 - 3, bounds.x1 + 3);
    view.tz = clamp(view.tz, bounds.z0 - 3, bounds.z1 + 3);
  }

  function cellInfo(cx, cz) {
    try { return wfc.get(cx, cz); } catch { return null; }
  }

  // ---- Painterly helpers for watercolor strokes & canopies ----
  function addSocketToPath(path, sockets, X, Y, cx, cz, type) {
    const pts = [];
    for (const d of ['n', 'e', 's', 'w']) {
      if (sockets[d] === type) {
        const v = DIR_VEC[d];
        pts.push([X(cx + v[0]), Y(cz + v[1])]);
      }
    }
    if (!pts.length) return;
    // Slight organic curve offset per cell so straight grid lanes feel hand-drawn
    const wobX = (hash(cx, cz, 81) - 0.5) * 0.14;
    const wobY = (hash(cx, cz, 82) - 0.5) * 0.14;
    const mx = X(cx + wobX);
    const my = Y(cz + wobY);
    if (pts.length === 2) {
      path.moveTo(pts[0][0], pts[0][1]);
      path.quadraticCurveTo(mx, my, pts[1][0], pts[1][1]);
    } else {
      for (let i = 0; i < pts.length; i++) {
        path.moveTo(mx, my);
        path.lineTo(pts[i][0], pts[i][1]);
      }
    }
  }

  function strokeMergedPath(c, path, width, color) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.stroke(path);
  }

  function drawWatercolorPond(c, x, y, r, isFrozen) {
    const count = 9;
    const pts = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU;
      const wob = 1 + Math.sin(a * 3 + x * 0.08) * 0.12 + Math.cos(a * 2 - y * 0.08) * 0.09;
      pts.push([Math.cos(a) * r * wob, Math.sin(a) * r * wob]);
    }
    const makeSmoothClosed = (scale) => {
      c.beginPath();
      const n = pts.length;
      const mid = (p, q) => [(p[0] + q[0]) * 0.5 * scale + x, (p[1] + q[1]) * 0.5 * scale + y];
      const m0 = mid(pts[n - 1], pts[0]);
      c.moveTo(m0[0], m0[1]);
      for (let i = 0; i < n; i++) {
        const cp = pts[i];
        const m = mid(cp, pts[(i + 1) % n]);
        c.quadraticCurveTo(x + cp[0] * scale, y + cp[1] * scale, m[0], m[1]);
      }
      c.closePath();
    };
    c.save();
    makeSmoothClosed(1.25);
    c.fillStyle = isFrozen ? 'rgba(174, 206, 224, 0.34)' : 'rgba(78, 118, 98, 0.28)';
    c.fill();
    makeSmoothClosed(1.0);
    c.fillStyle = isFrozen ? '#94bfd6' : '#3d8ea0';
    c.fill();
    makeSmoothClosed(0.64);
    c.fillStyle = isFrozen ? 'rgba(232, 246, 255, 0.52)' : 'rgba(156, 226, 226, 0.42)';
    c.fill();
    c.restore();
  }

  function drawMiniatureBridge(c, x, y, rot, ppc) {
    const bw = ppc * 0.34;
    const bh = ppc * 0.54;
    c.save();
    c.translate(x, y);
    c.rotate(((rot || 0) * Math.PI) / 2);
    // Water drop shadow
    c.fillStyle = 'rgba(16, 28, 32, 0.32)';
    c.fillRect(-bw * 0.5 + ppc * 0.03, -bh * 0.5 + ppc * 0.04, bw, bh);
    // Timber deck
    c.fillStyle = '#a3754a';
    c.fillRect(-bw * 0.5, -bh * 0.5, bw, bh);
    // Plank lines
    c.strokeStyle = 'rgba(72, 46, 24, 0.52)';
    c.lineWidth = Math.max(0.8, ppc * 0.016);
    c.beginPath();
    for (let i = -2; i <= 2; i++) {
      const py = (i / 3) * bh * 0.48;
      c.moveTo(-bw * 0.44, py);
      c.lineTo(bw * 0.44, py);
    }
    c.stroke();
    // Side rails
    c.fillStyle = '#5c3c22';
    const rw = Math.max(1.2, bw * 0.14);
    c.fillRect(-bw * 0.52, -bh * 0.52, rw, bh * 1.04);
    c.fillRect(bw * 0.52 - rw, -bh * 0.52, rw, bh * 1.04);
    c.restore();
  }

  function drawWatercolorCanopy(c, x, y, r, pal, cx, cz, idx) {
    const h0 = hash(cx, cz, 40 + idx * 7);
    const h1 = hash(cx, cz, 41 + idx * 7);

    // Organic fluffy watercolor crown built from irregular overlapping soft brush tufts (no hard marble rings)
    const tuftBlob = (bx, by, br, col, alpha) => {
      c.fillStyle = col;
      c.globalAlpha = alpha;
      c.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = h0 * TAU + (k / 5) * TAU + bx * 0.05;
        const d = br * (0.28 + hash(cx + k, cz + idx, 52 + k) * 0.24);
        const tr = br * (0.56 + hash(cx + idx, cz + k, 58 + k) * 0.22);
        const px = bx + Math.cos(a) * d;
        const py = by + Math.sin(a) * d;
        c.moveTo(px + tr, py);
        c.arc(px, py, tr, 0, TAU);
      }
      c.fill();
    };

    // 1. Soft watercolor ground cast shadow (lower-right)
    tuftBlob(x + r * 0.22, y + r * 0.26, r * 0.92, 'rgba(16, 22, 14, 1)', 0.16);

    // 2. Deep foliage base wash
    tuftBlob(x + r * 0.04, y + r * 0.05, r * 0.94, pal.leafShadowColor, 0.62);

    // 3. Rich mid-tone watercolor crown clusters
    tuftBlob(x, y, r * 0.86, pal.leafMidColor, 0.72);

    // 4. Sunlit highlight tufts toward upper-left
    tuftBlob(x - r * (0.16 + h1 * 0.08), y - r * (0.18 + h0 * 0.08), r * 0.62, pal.leafLightColor, 0.68);

    // 5. Tiny delicate dappled leaf flecks around rim
    c.fillStyle = pal.leafLightColor;
    c.globalAlpha = 0.55;
    for (let k = 0; k < 3; k++) {
      const a = h1 * TAU + k * 2.1;
      const dist = r * (0.78 + hash(cx, cz, 75 + k) * 0.28);
      c.beginPath();
      c.arc(x + Math.cos(a) * dist, y + Math.sin(a) * dist, Math.max(0.8, r * 0.13), 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  function redrawMapBuffer() {
    if (!bufCanvas) return;
    if (cellsDirty) readCells();

    const fa = canvasAspect();
    const span = view.tspan * 1.65;
    const BH = clamp(Math.round(A.maxBufPx / Math.max(1, fa)), 512, A.maxBufPx);
    const BW = clamp(Math.round(BH * fa), 512, A.maxBufPx);
    if (bufCanvas.width !== BW || bufCanvas.height !== BH) {
      bufCanvas.width = BW;
      bufCanvas.height = BH;
      layerCanvas.width = BW;
      layerCanvas.height = BH;
    }

    const ppc = BH / Math.max(1, span);
    buf.x = view.tx;
    buf.z = view.tz;
    buf.ppc = ppc;
    buf.span = span;
    buf.ok = true;
    bufDirty = false;
    zoomIdle = 0;

    const X = (cx) => (cx - buf.x) * ppc + BW * 0.5;
    const Y = (cz) => (cz - buf.z) * ppc + BH * 0.5;
    const cx0 = Math.floor(buf.x - (BW * 0.5) / ppc) - 2;
    const cx1 = Math.ceil(buf.x + (BW * 0.5) / ppc) + 2;
    const cz0 = Math.floor(buf.z - (BH * 0.5) / ppc) - 2;
    const cz1 = Math.ceil(buf.z + (BH * 0.5) / ppc) + 2;
    const has = (cx, cz) => cells.has(key(cx, cz));

    // ---- 1. Seamless Watercolor Biome Ground Wash (smooth biomeWeights interpolation + mottling) ----
    const SUB = 4; // samples per cell
    const gw = Math.max(8, (cx1 - cx0 + 1) * SUB);
    const gh = Math.max(8, (cz1 - cz0 + 1) * SUB);
    groundCanvas.width = gw;
    groundCanvas.height = gh;
    const gctx = groundCanvas.getContext('2d');
    const gimg = gctx.createImageData(gw, gh);
    const gd = gimg.data;

    for (let py = 0; py < gh; py++) {
      const wz = cz0 - 0.5 + (py + 0.5) / SUB;
      for (let px = 0; px < gw; px++) {
        const wx = cx0 - 0.5 + (px + 0.5) / SUB;
        biomeWeights(seed, wx, wz, wBuf, 1.15);
        let r = 0; let g = 0; let b = 0;
        for (let i = 0; i < BIOMES.length; i++) {
          const w = wBuf[i];
          r += BIOME_RGB[i][0] * w;
          g += BIOME_RGB[i][1] * w;
          b += BIOME_RGB[i][2] * w;
        }
        // Subtle wet-on-wet watercolor wash variation + pale sakura blossom kiss
        const mottle = (vnoise(seed, wx * 0.9, wz * 0.9, 91) - 0.5) * 18 + (vnoise(seed, wx * 2.4, wz * 2.4, 92) - 0.5) * 10;
        const blossomWash = wBuf[3] * Math.max(0, vnoise(seed, wx * 1.3, wz * 1.3, 93) - 0.45) * 0.55;
        r = r * (1 - blossomWash) + 240 * blossomWash + mottle;
        g = g * (1 - blossomWash) + 198 * blossomWash + mottle;
        b = b * (1 - blossomWash) + 212 * blossomWash + mottle;

        const idx = (py * gw + px) * 4;
        gd[idx] = clamp(Math.round(r), 0, 255);
        gd[idx + 1] = clamp(Math.round(g), 0, 255);
        gd[idx + 2] = clamp(Math.round(b), 0, 255);
        gd[idx + 3] = 255;
      }
    }
    gctx.putImageData(gimg, 0, 0);

    const l = layerCanvas.getContext('2d');
    l.setTransform(1, 0, 0, 1, 0, 0);
    l.globalAlpha = 1;
    l.globalCompositeOperation = 'source-over';
    l.clearRect(0, 0, BW, BH);
    l.imageSmoothingEnabled = true;
    l.imageSmoothingQuality = 'high';
    l.drawImage(groundCanvas, X(cx0 - 0.5), Y(cz0 - 0.5), (cx1 - cx0 + 1) * ppc, (cz1 - cz0 + 1) * ppc);

    // Gather visible cells (explored + 1-ring fringe so rivers/paths don't clip mid-feather)
    const activeCells = [];
    const exploredCells = [];
    for (let cz = cz0; cz <= cz1; cz++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const mine = has(cx, cz);
        let near = mine;
        if (!near) {
          for (let dz = -1; dz <= 1 && !near; dz++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (has(cx + dx, cz + dz)) { near = true; break; }
            }
          }
        }
        if (!near) continue;
        const info = cellInfo(cx, cz);
        if (!info) continue;
        const biome = info.biome || cells.get(key(cx, cz)) || 'heartland';
        activeCells.push({ cx, cz, info, biome, mine });
        if (mine) exploredCells.push({ cx, cz });
      }
    }

    // ---- 2. Flowing Watercolor Rivers & Ponds (merged Path2D per style -> zero seam overlap) ----
    const warmRiver = new Path2D();
    const coldRiver = new Path2D();
    for (const item of activeCells) {
      const { cx, cz, info, biome } = item;
      const so = info.sockets;
      if (so) {
        addSocketToPath(biome === 'snow' ? coldRiver : warmRiver, so, X, Y, cx, cz, 'river');
      }
    }
    strokeMergedPath(l, warmRiver, Math.max(4, ppc * 0.38), 'rgba(72, 114, 96, 0.32)');
    strokeMergedPath(l, warmRiver, Math.max(2.6, ppc * 0.25), '#3d8ea0');
    strokeMergedPath(l, warmRiver, Math.max(1, ppc * 0.085), 'rgba(164, 232, 232, 0.42)');

    strokeMergedPath(l, coldRiver, Math.max(4, ppc * 0.38), 'rgba(164, 194, 214, 0.36)');
    strokeMergedPath(l, coldRiver, Math.max(2.6, ppc * 0.25), '#92bdd4');
    strokeMergedPath(l, coldRiver, Math.max(1, ppc * 0.085), 'rgba(232, 246, 255, 0.5)');

    for (const item of activeCells) {
      const { cx, cz, info, biome } = item;
      if (info.model === 'river_source') {
        drawWatercolorPond(l, X(cx), Y(cz), ppc * 0.2, biome === 'snow');
      } else if (info.model === 'pond') {
        drawWatercolorPond(l, X(cx), Y(cz), ppc * 0.31, false);
      } else if (info.model === 'desert_oasis') {
        drawWatercolorPond(l, X(cx + 0.06), Y(cz + 0.08), ppc * 0.26, false);
      } else if (info.model === 'frozen_pond') {
        drawWatercolorPond(l, X(cx + 0.04), Y(cz + 0.1), ppc * 0.29, true);
      }
    }

    // ---- 3. Winding Sunlit Trails & Miniature Bridges (merged Path2D -> seamless trails) ----
    const pathGroups = {
      heartland: new Path2D(),
      desert: new Path2D(),
      snow: new Path2D(),
      blossom: new Path2D(),
      pinewood: new Path2D(),
    };
    const allPaths = new Path2D();
    for (const item of activeCells) {
      const { cx, cz, info, biome } = item;
      const so = info.sockets;
      if (so) {
        addSocketToPath(allPaths, so, X, Y, cx, cz, 'path');
        addSocketToPath(pathGroups[biome] || pathGroups.heartland, so, X, Y, cx, cz, 'path');
      }
    }
    strokeMergedPath(l, allPaths, Math.max(2.4, ppc * 0.21), 'rgba(78, 68, 46, 0.24)');
    for (const [bKey, p2d] of Object.entries(pathGroups)) {
      strokeMergedPath(l, p2d, Math.max(1.5, ppc * 0.135), PATH_COLORS[bKey] || PATH_COLORS.heartland);
    }
    for (const item of activeCells) {
      const { cx, cz, info } = item;
      if (info.model === 'bridge') {
        drawMiniatureBridge(l, X(cx), Y(cz), info.rot, ppc);
      }
    }

    // ---- 4. Top-Down Watercolor Tree Canopies ----
    if (ppc >= 10) {
      for (const item of activeCells) {
        const { cx, cz, info, biome } = item;
        if (info.model === 'bridge') continue;

        let count = 0;
        if (DENSE_FOREST.has(info.model)) count = 3 + Math.floor(hash(cx, cz, 10) * 3);
        else if (LIGHT_FOREST.has(info.model)) count = 2 + Math.floor(hash(cx, cz, 10) * 2);
        else if (MEADOW_ACCENT.has(info.model) || info.model === 'meadow' || info.model === 'snow_drifts') {
          count = hash(cx, cz, 11) < 0.58 ? (1 + Math.floor(hash(cx, cz, 12) * 2)) : 0;
        } else if (hash(cx, cz, 13) < 0.38) {
          count = 1;
        }
        if (biome === 'desert' && count > 2) count = 2;

        const so = info.sockets;
        const hasWaterCenter = info.model === 'pond' || info.model === 'desert_oasis' || info.model === 'frozen_pond' || info.model === 'river_source';

        for (let i = 0; i < count; i++) {
          const ux = (hash(cx, cz, 20 + i * 3) - 0.5) * 0.78;
          const uz = (hash(cx, cz, 21 + i * 3) - 0.5) * 0.78;

          // Keep trails, rivers and pond centers clear
          if (hasWaterCenter && Math.hypot(ux, uz) < 0.34) continue;
          if (so) {
            if ((so.n !== 'grass' || so.s !== 'grass') && Math.abs(ux) < 0.22 && ((uz < 0.12 && so.n !== 'grass') || (uz > -0.12 && so.s !== 'grass'))) continue;
            if ((so.e !== 'grass' || so.w !== 'grass') && Math.abs(uz) < 0.22 && ((ux > -0.12 && so.e !== 'grass') || (ux < 0.12 && so.w !== 'grass'))) continue;
          }

          const rVal = hash(cx, cz, 30 + i * 5);
          const strayR = hash(cx, cz, 31 + i * 5);
          const palKey = chooseTreePaletteKey(biome, rVal, null, 0.08, strayR);
          const pal = BASE_PALETTES[palKey] || BASE_PALETTES.heartland;
          const rad = ppc * (biome === 'desert' ? 0.095 : 0.13 + hash(cx, cz, 32 + i * 5) * 0.08);
          drawWatercolorCanopy(l, X(cx + ux), Y(cz + uz), rad, pal, cx, cz, i);
        }
      }
    }

    // ---- 5. Organic Cloud-Brush Fog-of-War Mask (Zero Square Staircases) ----
    maskCanvas.width = BW;
    maskCanvas.height = BH;
    const m = maskCanvas.getContext('2d');
    m.clearRect(0, 0, BW, BH);

    const paintCloudBlob = (px, py, rad) => {
      const gr = m.createRadialGradient(px, py, rad * 0.28, px, py, rad);
      gr.addColorStop(0, 'rgba(255, 255, 255, 1)');
      gr.addColorStop(0.55, 'rgba(255, 255, 255, 0.94)');
      gr.addColorStop(0.82, 'rgba(255, 255, 255, 0.42)');
      gr.addColorStop(1, 'rgba(255, 255, 255, 0)');
      m.fillStyle = gr;
      m.beginPath();
      m.arc(px, py, rad, 0, TAU);
      m.fill();
    };

    for (const { cx, cz } of exploredCells) {
      const px = X(cx);
      const py = Y(cz);
      paintCloudBlob(px, py, ppc * 0.98);
      // 3 organic irregular brush lobes so boundaries feel hand-painted, never grid-aligned
      for (let k = 0; k < 3; k++) {
        const a = hash(cx, cz, 60 + k) * TAU;
        const d = (0.18 + hash(cx, cz, 65 + k) * 0.22) * ppc;
        paintCloudBlob(px + Math.cos(a) * d, py + Math.sin(a) * d, ppc * (0.68 + hash(cx, cz, 70 + k) * 0.2));
      }
      // Smoothly bridge orthogonal & diagonal neighbors so there are no pinched gaps
      for (const [dx, dz] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
        if (has(cx + dx, cz + dz)) {
          paintCloudBlob(X(cx + dx * 0.5), Y(cz + dz * 0.5), ppc * 0.78);
        }
      }
    }

    l.globalCompositeOperation = 'destination-in';
    l.drawImage(maskCanvas, 0, 0);
    l.globalCompositeOperation = 'source-over';

    // Composite into bufCanvas with a soft misty outer halo
    const bc = bufCanvas.getContext('2d');
    bc.setTransform(1, 0, 0, 1, 0, 0);
    bc.clearRect(0, 0, BW, BH);
    bc.save();
    bc.filter = `blur(${Math.max(4, Math.round(ppc * 0.14))}px)`;
    bc.globalAlpha = 0.22;
    bc.drawImage(maskCanvas, 0, 0);
    bc.restore();
    bc.drawImage(layerCanvas, 0, 0);
  }

  function bufferStale() {
    if (!buf.ok || bufDirty) return 2;
    const fa = canvasAspect();
    const bw = buf.span * fa;
    const bh = buf.span;
    const vw = view.span * fa;
    const vh = view.span;
    if (Math.abs(view.x - buf.x) + vw * 0.5 > bw * 0.48 || Math.abs(view.z - buf.z) + vh * 0.5 > bh * 0.48) return 2;
    const r = view.tspan / (buf.span / 1.65);
    if (r < 0.65 || r > 1.38) return 1;
    return 0;
  }

  function drawKonohaEmblem(c, x, y, r, dx, dz) {
    c.save();
    // Facing chevron
    const l = Math.hypot(dx, dz) || 1;
    const ax = dx / l;
    const az = dz / l;
    c.fillStyle = '#efe5cf';
    c.globalAlpha = 0.94;
    c.beginPath();
    c.moveTo(x + ax * r * 1.85, y + az * r * 1.85);
    c.lineTo(x + ax * r * 1.0 - az * r * 0.55, y + az * r * 1.0 + ax * r * 0.55);
    c.lineTo(x + ax * r * 1.0 + az * r * 0.55, y + az * r * 1.0 - ax * r * 0.55);
    c.closePath();
    c.fill();

    // Soft firefly aura
    const aura = c.createRadialGradient(x, y, 0, x, y, r * 2.6);
    aura.addColorStop(0, 'rgba(218, 198, 138, 0.52)');
    aura.addColorStop(0.55, 'rgba(138, 168, 118, 0.22)');
    aura.addColorStop(1, 'rgba(138, 168, 118, 0)');
    c.fillStyle = aura;
    c.beginPath();
    c.arc(x, y, r * 2.6, 0, TAU);
    c.fill();

    // Stylized 3-leaf cluster badge
    c.globalAlpha = 1;
    c.fillStyle = '#789e62';
    c.strokeStyle = '#1b211a';
    c.lineWidth = Math.max(1.5, r * 0.18);
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * TAU - Math.PI / 2;
      c.save();
      c.translate(x + Math.cos(ang) * r * 0.36, y + Math.sin(ang) * r * 0.36);
      c.rotate(ang);
      c.beginPath();
      c.ellipse(0, 0, r * 0.52, r * 0.3, 0, 0, TAU);
      c.fill();
      c.stroke();
      c.restore();
    }
    c.fillStyle = '#f4edd6';
    c.beginPath();
    c.arc(x, y, r * 0.28, 0, TAU);
    c.fill();
    c.restore();
  }

  function renderMapCanvas() {
    if (!canvasEl || !ctx2d || (!want && t <= 0)) return;
    if (cellsDirty || !buf.ok || bufDirty) redrawMapBuffer();

    const rect = canvasEl.getBoundingClientRect();
    const cssW = Math.max(64, rect.width || window.innerWidth);
    const cssH = Math.max(64, rect.height || window.innerHeight);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(cssW * dpr);
    const H = Math.round(cssH * dpr);

    if (canvasEl.width !== W || canvasEl.height !== H) {
      canvasEl.width = W;
      canvasEl.height = H;
    }

    const c = ctx2d;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, W, H);

    // Soft atmospheric woodland mist clouds in the dark unexplored void (no rigid grid)
    const mist = c.createRadialGradient(W * 0.5, H * 0.5, H * 0.1, W * 0.5, H * 0.5, Math.max(W, H) * 0.65);
    mist.addColorStop(0, 'rgba(64, 78, 60, 0.12)');
    mist.addColorStop(0.55, 'rgba(34, 42, 32, 0.06)');
    mist.addColorStop(1, 'rgba(12, 15, 11, 0.22)');
    c.fillStyle = mist;
    c.fillRect(0, 0, W, H);

    // Blit cached watercolor painting aligned to current pan/zoom
    const ppc = H / Math.max(1, view.span);
    if (buf.ok && bufCanvas) {
      const dx = W * 0.5 + (buf.x - view.x) * ppc - (bufCanvas.width * 0.5 * ppc) / buf.ppc;
      const dy = H * 0.5 + (buf.z - view.z) * ppc - (bufCanvas.height * 0.5 * ppc) / buf.ppc;
      const dw = (bufCanvas.width * ppc) / buf.ppc;
      const dh = (bufCanvas.height * ppc) / buf.ppc;
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = 'high';
      c.drawImage(bufCanvas, dx, dy, dw, dh);
    }

    // Live Konoha emblem pin
    const md = traveller.moveDir || { x: 0, z: -1 };
    const px = W * 0.5 + (traveller.position.x / TILE_SIZE - view.x) * ppc;
    const py = H * 0.5 + (traveller.position.z / TILE_SIZE - view.z) * ppc;
    const pinR = clamp(ppc * 0.21, 9 * dpr, 19 * dpr);
    drawKonohaEmblem(c, px, py, pinR, md.x, md.z);
  }

  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

  function liftCamera(e) {
    if (!follow || !follow.setPose || !basePose) return;
    if (e <= 0) {
      follow.setPose(basePose);
      return;
    }
    const d = basePose.distance ?? CONFIG.camera.distance;
    const p = basePose.pitchDeg ?? CONFIG.camera.pitchDeg;
    follow.setPose({
      ...basePose,
      distance: d * (1 + A.lift * e),
      pitchDeg: p + (Math.max(p, A.liftPitch) - p) * e,
      driftAmp: (basePose.driftAmp || 0) * (1 - e),
    });
  }

  function setOpen(v) {
    v = !!v;
    if (v === want || headless) return;
    if (v && canToggleFn && !canToggleFn()) return;
    want = v;
    if (v) {
      ensureUI();
      if (hideTimer) { clearTimeout(hideTimer); hideTimer = 0; }
      if (t <= 0 && follow) basePose = follow.pose;
      readCells();
      fitView();
      bufDirty = true;
      overlayEl.style.display = 'flex';
      requestAnimationFrame(() => {
        if (want && overlayEl) overlayEl.classList.add('open');
      });
      renderMapCanvas();
      held.clear();
    } else {
      held.clear();
      drag = null;
      if (overlayEl) {
        overlayEl.classList.remove('open');
        hideTimer = setTimeout(() => {
          if (!want && overlayEl) overlayEl.style.display = 'none';
        }, 300);
      }
      if (controls && controls.clearTarget) controls.clearTarget();
    }
  }

  const offs = [
    bus.on('game:explore', () => { cellsDirty = true; bufDirty = true; }),
    bus.on('game:reset', () => { cellsDirty = true; bufDirty = true; }),
    bus.on('resize', () => { bufDirty = true; }),
  ];

  // ---- Input: M key toggles map, Esc closes, C recenters ----
  const PAN = {
    KeyW: [0, -1], ArrowUp: [0, -1],
    KeyS: [0, 1], ArrowDown: [0, 1],
    KeyA: [-1, 0], ArrowLeft: [-1, 0],
    KeyD: [1, 0], ArrowRight: [1, 0],
  };
  let drag = null;

  function onKeyDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

    if (e.code === 'KeyM') {
      if (!want && canToggleFn && !canToggleFn()) return;
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) api.toggle();
      return;
    }
    if (!want) return;
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      return;
    }
    if (e.code === 'KeyC') {
      e.preventDefault();
      e.stopPropagation();
      centerOnPlayer();
      return;
    }
    if (PAN[e.code]) {
      held.add(e.code);
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    if (e.code === 'Equal' || e.code === 'NumpadAdd') {
      view.tspan *= 0.8;
      zoomIdle = 0;
      clampView();
    } else if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
      view.tspan *= 1.25;
      zoomIdle = 0;
      clampView();
    }
  }

  function onKeyUp(e) {
    held.delete(e.code);
  }

  function onPointerDown(e) {
    if (!want) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.stopPropagation();
    drag = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
    if (canvasEl && typeof canvasEl.setPointerCapture === 'function') {
      try { canvasEl.setPointerCapture(e.pointerId); } catch {}
    }
  }

  function onPointerMove(e) {
    if (!want || !drag || !canvasEl) return;
    if (e.pointerType === 'mouse' && (e.buttons & 1) === 0) {
      drag = null;
      return;
    }
    if (drag.pointerId !== undefined && e.pointerId !== drag.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    const ch = Math.max(1, canvasEl.clientHeight || window.innerHeight);
    const k = view.span / ch;
    view.tx -= dx * k;
    view.tz -= dy * k;
    clampView();
    view.x = view.tx;
    view.z = view.tz;
  }

  function onPointerUp(e) {
    if (drag && canvasEl && typeof canvasEl.releasePointerCapture === 'function' && drag.pointerId !== undefined) {
      try {
        if (canvasEl.hasPointerCapture && canvasEl.hasPointerCapture(drag.pointerId)) {
          canvasEl.releasePointerCapture(drag.pointerId);
        }
      } catch {}
    }
    drag = null;
    void e;
  }

  function onWheel(e) {
    if (!want) return;
    e.preventDefault();
    view.tspan *= Math.exp(clamp(e.deltaY, -240, 240) * 0.0016);
    zoomIdle = 0;
    clampView();
  }

  function onBlur() {
    held.clear();
    drag = null;
  }

  if (!headless) {
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onBlur);
  }

  const api = {
    get open() { return want; },
    get amount() { return ease(t); },
    setCanOpen(fn) { canToggleFn = fn || null; },
    toggle() { setOpen(!want); return want; },
    show(v = true) { setOpen(v); },
    redraw() { bufDirty = true; if (want) renderMapCanvas(); },
    update(dt) {
      if (!want && t <= 0) return;
      const before = t;
      t = clamp(t + (want ? dt : -dt) / Math.max(0.05, A.duration), 0, 1);
      if (t !== before || (t > 0 && t < 1)) liftCamera(ease(t));
      if (t <= 0) {
        basePose = null;
        return;
      }
      if (!want) return;
      if (held.size) {
        let px = 0;
        let pz = 0;
        for (const k of held) {
          px += PAN[k][0];
          pz += PAN[k][1];
        }
        view.tx += px * view.span * A.panSpeed * dt;
        view.tz += pz * view.span * A.panSpeed * dt;
        clampView();
      }
      clampView();
      const k = 1 - Math.exp(-dt * 14);
      view.x += (view.tx - view.x) * k;
      view.z += (view.tz - view.z) * k;
      view.span += (view.tspan - view.span) * k;
      zoomIdle += dt;

      const stale = bufferStale();
      if (stale === 2 || (stale === 1 && zoomIdle > 0.14 && !drag && !held.size)) {
        redrawMapBuffer();
      }
      renderMapCanvas();
    },
    settle() {
      t = want ? 1 : 0;
      clampView();
      liftCamera(t);
      if (!want) basePose = null;
      view.x = view.tx;
      view.z = view.tz;
      view.span = view.tspan;
      if (want) {
        if (bufferStale()) redrawMapBuffer();
        renderMapCanvas();
      }
    },
    render() {
      // Drawn via DOM 2D overlay canvas; zero WebGL render cost when closed or open.
    },
    get view() { return view; },
    dispose() {
      for (const off of offs) off();
      if (!headless) {
        window.removeEventListener('keydown', onKeyDown, true);
        window.removeEventListener('keyup', onKeyUp, true);
        window.removeEventListener('blur', onBlur);
        window.removeEventListener('pointermove', onPointerMove, true);
        window.removeEventListener('pointerup', onPointerUp, true);
        window.removeEventListener('pointercancel', onPointerUp, true);
        window.removeEventListener('mouseup', onPointerUp, true);
      }
      if (basePose && follow) follow.setPose(basePose);
      if (overlayEl) overlayEl.remove();
      if (styleEl) styleEl.remove();
      want = false;
      t = 0;
    },
  };

  return api;
}
