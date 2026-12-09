// Animated "Leafpath" logo assembled from the in-game botanical watercolor leaf atlas.
import {
  makeBotanicalLeafAtlas,
  LEAF_ATLAS_COLS,
  LEAF_ATLAS_ROWS,
  LEAF_TILE_COUNT,
} from '../player/konoha.js';
import { mulberry32 } from '../core/rng.js';

const SPRITE_SIZE = 72;

// Rich watercolor palettes matching Konoha & the living forest
const LEAF_PALETTES = [
  // Emerald lush
  { light: [152, 234, 96], mid: [66, 166, 60], shadow: [28, 92, 42], vein: [212, 248, 152] },
  // Spring sprout lime
  { light: [192, 244, 114], mid: [98, 188, 66], shadow: [42, 108, 44], vein: [228, 255, 172] },
  // Deep pine & moss
  { light: [110, 194, 128], mid: [44, 122, 82], shadow: [18, 56, 46], vein: [172, 232, 180] },
  // Sunlit autumn accent
  { light: [248, 210, 96], mid: [214, 134, 48], shadow: [122, 58, 24], vein: [255, 236, 160] },
  // Subtle blossom touch
  { light: [255, 224, 234], mid: [232, 146, 178], shadow: [138, 62, 92], vein: [255, 244, 248] },
];

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function buildTintedSprites() {
  const atlasTex = makeBotanicalLeafAtlas();
  const atlas = atlasTex && atlasTex.image ? atlasTex.image : atlasTex;
  const tileW = Math.floor(atlas.width / LEAF_ATLAS_COLS);
  const tileH = Math.floor(atlas.height / LEAF_ATLAS_ROWS);
  const actx = atlas.getContext('2d', { willReadFrequently: true });

  const tmp = document.createElement('canvas');
  tmp.width = SPRITE_SIZE;
  tmp.height = SPRITE_SIZE;
  const tctx = tmp.getContext('2d', { willReadFrequently: true });

  const sprites = []; // sprites[paletteIdx][speciesIdx] = HTMLCanvasElement
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = tileW;
  srcCanvas.height = tileH;
  const srcCtx = srcCanvas.getContext('2d');

  for (let p = 0; p < LEAF_PALETTES.length; p++) {
    const pal = LEAF_PALETTES[p];
    const row = [];
    for (let s = 0; s < LEAF_TILE_COUNT; s++) {
      const colIdx = s % LEAF_ATLAS_COLS;
      const rowIdx = Math.floor(s / LEAF_ATLAS_COLS);
      const imgData = actx.getImageData(colIdx * tileW, rowIdx * tileH, tileW, tileH);

      srcCtx.clearRect(0, 0, tileW, tileH);
      srcCtx.putImageData(imgData, 0, 0);

      tctx.clearRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
      tctx.drawImage(srcCanvas, 0, 0, SPRITE_SIZE, SPRITE_SIZE);

      const outImg = tctx.getImageData(0, 0, SPRITE_SIZE, SPRITE_SIZE);
      const d = outImg.data;
      for (let i = 0; i < d.length; i += 4) {
        const aRaw = d[i + 3] / 255;
        if (aRaw < 0.08) {
          d[i + 3] = 0;
          continue;
        }
        // Soft smoothstep edge
        const a = Math.min(1, Math.max(0, (aRaw - 0.14) / 0.56));
        const lum = d[i] / 255;
        const tooth = (d[i + 1] / 255 - 0.5) * 0.18;
        const veinAmt = Math.max(0, 1 - d[i + 2] / 255);

        const mixT = Math.min(1, Math.max(0, (lum - 0.42) / 0.56 + tooth));
        let r; let g; let b;
        if (mixT < 0.5) {
          const k = mixT * 2;
          r = lerp(pal.shadow[0], pal.mid[0], k);
          g = lerp(pal.shadow[1], pal.mid[1], k);
          b = lerp(pal.shadow[2], pal.mid[2], k);
        } else {
          const k = (mixT - 0.5) * 2;
          r = lerp(pal.mid[0], pal.light[0], k);
          g = lerp(pal.mid[1], pal.light[1], k);
          b = lerp(pal.mid[2], pal.light[2], k);
        }

        // Subtle midrib/vein highlight
        const vk = veinAmt * 0.48;
        r = lerp(r, pal.vein[0], vk);
        g = lerp(g, pal.vein[1], vk);
        b = lerp(b, pal.vein[2], vk);

        d[i] = Math.round(Math.min(255, Math.max(0, r)));
        d[i + 1] = Math.round(Math.min(255, Math.max(0, g)));
        d[i + 2] = Math.round(Math.min(255, Math.max(0, b)));
        d[i + 3] = Math.round(a * 255);
      }

      const outCanvas = document.createElement('canvas');
      outCanvas.width = SPRITE_SIZE;
      outCanvas.height = SPRITE_SIZE;
      outCanvas.getContext('2d').putImageData(outImg, 0, 0);
      row.push(outCanvas);
    }
    sprites.push(row);
  }
  return sprites;
}

export function createLeafLogo({ width = 380, height = 124 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'lp-logo-canvas';
  canvas.setAttribute('aria-label', 'Leafpath');

  const ctx = canvas.getContext('2d');
  const sprites = buildTintedSprites();
  const rng = mulberry32(0x1eaf9a7);

  let cssW = width;
  let cssH = height;
  let dpr = Math.min(2, window.devicePixelRatio || 1);
  let glowGrad = null;
  let leaves = [];
  const motes = [];

  // Pointer wind state in CSS pixels
  let ptrX = -9999;
  let ptrY = -9999;
  let ptrActive = false;
  let ptrSpeed = 0;

  function buildLeaves() {
    leaves = [];
    const mask = document.createElement('canvas');
    const mw = Math.max(240, Math.round(cssW));
    const mh = Math.max(84, Math.round(cssH));
    mask.width = mw;
    mask.height = mh;
    const mctx = mask.getContext('2d', { willReadFrequently: true });

    // Draw bold organic serif wordmark with clear tracking to sample leaf positions along strokes
    let fontSize = Math.round(mh * 0.62);
    const setFont = (sz) => {
      mctx.font = `700 ${sz}px Georgia, 'Palatino Linotype', 'Book Antiqua', serif`;
      if ('letterSpacing' in mctx) mctx.letterSpacing = '4px';
    };
    setFont(fontSize);
    let textW = mctx.measureText('Leafpath').width;
    const maxTargetW = mw * 0.9;
    if (textW > maxTargetW) {
      fontSize = Math.floor((fontSize * maxTargetW) / textW);
      setFont(fontSize);
      textW = mctx.measureText('Leafpath').width;
    }

    mctx.clearRect(0, 0, mw, mh);
    mctx.fillStyle = '#ffffff';
    mctx.textAlign = 'center';
    mctx.textBaseline = 'middle';
    mctx.lineWidth = Math.max(1.5, fontSize * 0.032);
    mctx.strokeStyle = '#ffffff';
    const cy = mh * 0.53;
    mctx.strokeText('Leafpath', mw * 0.5, cy);
    mctx.fillText('Leafpath', mw * 0.5, cy);

    const data = mctx.getImageData(0, 0, mw, mh).data;
    const isInside = (x, y) => {
      const ix = Math.round(x);
      const iy = Math.round(y);
      if (ix < 0 || iy < 0 || ix >= mw || iy >= mh) return false;
      return data[(iy * mw + ix) * 4 + 3] > 95;
    };

    // Estimate local stroke direction via gradient of smoothed occupancy
    const strokeAngle = (x, y) => {
      const r = 3;
      const gx = (isInside(x + r, y) ? 1 : 0) - (isInside(x - r, y) ? 1 : 0);
      const gy = (isInside(x, y + r) ? 1 : 0) - (isInside(x, y - r) ? 1 : 0);
      if (gx === 0 && gy === 0) return (rng() - 0.5) * 0.9;
      return Math.atan2(gx, -gy);
    };

    // Poisson-like jittered grid sampling so leaves fill every letter cleanly
    const step = Math.max(3.6, fontSize * 0.068);
    const minDist2 = (step * 0.86) * (step * 0.86);
    const placed = [];

    for (let layer = 0; layer < 2; layer++) {
      const stride = layer === 0 ? step * 1.05 : step * 0.92;
      for (let y = 4; y < mh - 4; y += stride) {
        for (let x = 4; x < mw - 4; x += stride) {
          const px = x + (rng() - 0.5) * stride * 0.82;
          const py = y + (rng() - 0.5) * stride * 0.82;
          if (!isInside(px, py)) continue;

          let tooClose = false;
          for (let i = placed.length - 1; i >= 0; i--) {
            const o = placed[i];
            if (o.layer !== layer) continue;
            const dx = o.x - px;
            const dy = o.y - py;
            if (dx * dx + dy * dy < minDist2) {
              tooClose = true;
              break;
            }
          }
          if (tooClose) continue;

          const nx = px / mw;
          // Palette distribution: rich emerald core, moss shadow base, autumn/blossom rare accents
          const rPal = rng();
          let palIdx = 0;
          if (layer === 0) {
            palIdx = rPal < 0.65 ? 2 : 0; // deep moss & emerald backing
          } else if (rPal < 0.45) {
            palIdx = 0; // emerald
          } else if (rPal < 0.78) {
            palIdx = 1; // spring lime
          } else if (rPal < 0.92) {
            palIdx = 3; // sunlit gold accent
          } else {
            palIdx = 4; // subtle blossom petal-leaf
          }

          const species = Math.floor(rng() * LEAF_TILE_COUNT);
          const baseSize = (layer === 0 ? 11.6 : 9.4) * (fontSize / 72) * (0.84 + rng() * 0.38);
          const ang = strokeAngle(px, py) + (rng() - 0.5) * 0.85;

          const item = {
            x: px,
            y: py,
            nx,
            layer,
            palIdx,
            species,
            size: baseSize,
            baseAngle: ang,
            phase: rng() * Math.PI * 2,
            freq: 1.3 + rng() * 1.5,
            amp: 0.08 + rng() * 0.14,
            pushX: 0,
            pushY: 0,
            pushRot: 0,
          };
          placed.push(item);
          leaves.push(item);
        }
      }
    }

    // Subtle trailing sprout/vine leaf accents on the 'L' and 'h'
    const extras = [
      { x: mw * 0.5 - textW * 0.47, y: cy - fontSize * 0.34, ang: -2.2, size: fontSize * 0.24, pal: 1, sp: 1 },
      { x: mw * 0.5 + textW * 0.49, y: cy - fontSize * 0.22, ang: -0.45, size: fontSize * 0.25, pal: 1, sp: 6 },
      { x: mw * 0.5 + textW * 0.51, y: cy - fontSize * 0.12, ang: 0.32, size: fontSize * 0.19, pal: 3, sp: 4 },
    ];
    for (const ex of extras) {
      leaves.push({
        x: ex.x,
        y: ex.y,
        nx: ex.x / mw,
        layer: 1,
        palIdx: ex.pal,
        species: ex.sp,
        size: ex.size,
        baseAngle: ex.ang,
        phase: rng() * Math.PI * 2,
        freq: 1.8,
        amp: 0.18,
        pushX: 0,
        pushY: 0,
        pushRot: 0,
      });
    }
  }

  function spawnMote(x, y, vx, vy) {
    if (motes.length >= 16) return;
    motes.push({
      x,
      y,
      vx,
      vy,
      rot: rng() * Math.PI * 2,
      vrot: (rng() - 0.5) * 3.2,
      life: 0,
      maxLife: 1.5 + rng() * 1.4,
      size: 6 + rng() * 5,
      palIdx: rng() < 0.72 ? 1 : 3,
      species: Math.floor(rng() * LEAF_TILE_COUNT),
    });
  }

  function resize(nextW, nextH) {
    cssW = Math.max(220, nextW || cssW);
    cssH = Math.max(82, nextH || cssH);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    glowGrad = ctx.createRadialGradient(cssW * 0.5, cssH * 0.52, 8, cssW * 0.5, cssH * 0.52, cssW * 0.48);
    glowGrad.addColorStop(0, 'rgba(124, 224, 118, 0.14)');
    glowGrad.addColorStop(0.55, 'rgba(64, 140, 84, 0.06)');
    glowGrad.addColorStop(1, 'rgba(20, 40, 28, 0)');
    buildLeaves();
    renderFrame(0);
  }

  let raf = 0;
  let running = false;
  let lastT = 0;
  let lastRenderT = 0;
  let simT = 0;
  let ambientTimer = 0.6;
  const MIN_IDLE_STEP_MS = 1000 / 32;

  function renderFrame(dt) {
    simT += dt;
    ptrSpeed *= Math.exp(-dt * 8);

    // Occasional natural falling leaf mote
    ambientTimer -= dt;
    if (ambientTimer <= 0 && leaves.length > 0) {
      ambientTimer = 0.9 + Math.random() * 1.4;
      const pick = leaves[Math.floor(Math.random() * leaves.length)];
      spawnMote(pick.x, pick.y, 12 + Math.random() * 16, 10 + Math.random() * 14);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, cssW, cssH);

    // Soft botanical backlit glow behind the wordmark
    if (glowGrad) {
      ctx.fillStyle = glowGrad;
      ctx.fillRect(0, 0, cssW, cssH);
    }

    const windSweep = Math.sin(simT * 0.9) * 0.5 + 0.5;
    const decay = 1 - Math.exp(-dt * 7.5);

    for (let i = 0; i < leaves.length; i++) {
      const l = leaves[i];
      const wave = Math.sin(simT * l.freq - l.nx * 5.2 + l.phase) * l.amp * (0.75 + 0.55 * windSweep);
      const flutter = Math.sin(simT * (l.freq * 2.1) + l.phase * 1.7) * 0.035;

      if (ptrActive) {
        const dx = l.x - ptrX;
        const dy = l.y - ptrY;
        const d2 = dx * dx + dy * dy;
        const rad = 46;
        if (d2 < rad * rad && d2 > 0.5) {
          const d = Math.sqrt(d2);
          const k = (1 - d / rad) * (0.55 + Math.min(1.4, ptrSpeed * 0.04));
          l.pushX += (dx / d) * k * 4.5 * dt * 20;
          l.pushY += (dy / d) * k * 4.5 * dt * 20;
          l.pushRot += (dy >= 0 ? 1 : -1) * k * 0.42 * dt * 16;
        }
      }

      l.pushX *= 1 - decay;
      l.pushY *= 1 - decay;
      l.pushRot *= 1 - decay;

      const sprite = sprites[l.palIdx][l.species];
      const angle = l.baseAngle + wave + flutter + l.pushRot;
      const w = l.size * 1.15;
      const h = l.size * 1.15;
      const cs = Math.cos(angle) * dpr;
      const sn = Math.sin(angle) * dpr;

      ctx.globalAlpha = l.layer === 0 ? 0.78 : 0.96;
      ctx.setTransform(cs, sn, -sn, cs, (l.x + l.pushX) * dpr, (l.y + l.pushY) * dpr);
      // Anchor near stem pivot (-0.34 * w)
      ctx.drawImage(sprite, -w * 0.34, -h * 0.5, w, h);
    }

    // Floating detached leaf motes
    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i];
      m.life += dt;
      if (m.life >= m.maxLife) {
        motes.splice(i, 1);
        continue;
      }
      const u = m.life / m.maxLife;
      m.x += (m.vx + Math.sin(simT * 2.5 + m.rot) * 14) * dt;
      m.y += m.vy * dt;
      m.rot += m.vrot * dt;
      const alpha = Math.min(1, u * 5) * (1 - u * u) * 0.85;
      const sprite = sprites[m.palIdx][m.species];
      const cs = Math.cos(m.rot) * dpr;
      const sn = Math.sin(m.rot) * dpr;
      ctx.globalAlpha = alpha;
      ctx.setTransform(cs, sn, -sn, cs, m.x * dpr, m.y * dpr);
      ctx.drawImage(sprite, -m.size * 0.5, -m.size * 0.5, m.size, m.size);
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function tick(now) {
    if (!running) return;
    raf = requestAnimationFrame(tick);
    if (!ptrActive && ptrSpeed < 0.5 && lastRenderT && now - lastRenderT < MIN_IDLE_STEP_MS) return;
    const dt = lastT ? Math.min(0.06, (now - lastT) / 1000) : 1 / 60;
    lastT = now;
    lastRenderT = now;
    renderFrame(dt);
  }

  const onMove = (e) => {
    const r = canvas.getBoundingClientRect();
    const nx = e.clientX - r.left;
    const ny = e.clientY - r.top;
    if (ptrActive) ptrSpeed = Math.min(40, Math.hypot(nx - ptrX, ny - ptrY));
    ptrX = nx;
    ptrY = ny;
    ptrActive = true;
    if (ptrSpeed > 14 && Math.random() < 0.25) {
      spawnMote(nx, ny, (Math.random() - 0.2) * 28, 12 + Math.random() * 18);
    }
  };
  const onLeave = () => { ptrActive = false; };
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);

  resize(width, height);

  return {
    canvas,
    resize,
    start() {
      if (running) return;
      running = true;
      lastT = 0;
      lastRenderT = 0;
      raf = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    },
    dispose() {
      this.stop();
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
    },
  };
}
