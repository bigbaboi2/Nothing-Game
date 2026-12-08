// Watercolor Bush — ported from 00gamedevs.com/en/objects/watercolor-bush/
// Ultra-batched 4 draw calls sharing a single 512x512 Canvas2D atlas, quality tiers,
// shared per-palette ShaderMaterials, Distance VFX LOD (fxGroup), and uNightMix.
import * as THREE from 'three';
import { getPalette } from './palettes.js';
import { WIND_GLSL_VERTEX, CUTOUT_GLSL_FRAGMENT } from './wind.js';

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

function smoothstep(x, min, max) {
  if (x <= min) return 0;
  if (x >= max) return 1;
  const t = (x - min) / (max - min);
  return t * t * (3 - 2 * t);
}

let sharedAtlasTex = null;

function getSharedBushAtlas() {
  if (sharedAtlasTex) return sharedAtlasTex;
  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, S, S);

  // [4, 4, 248, 248]: Leaf cluster
  ctx.save();
  ctx.beginPath();
  ctx.rect(4, 4, 248, 248);
  ctx.clip();
  {
    const r2 = mulberry32(9088);
    const cx = 128;
    const cy = 128;
    const sc = 248 / 512;
    function drawPointedLeaf(x, y, len, wid, rot, lum, alpha) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.moveTo(-len * 0.46, 0);
      ctx.bezierCurveTo(-len * 0.12, -wid, len * 0.34, -wid * 0.7, len * 0.66, 0);
      ctx.bezierCurveTo(len * 0.34, wid * 0.7, -len * 0.12, wid, -len * 0.46, 0);
      ctx.closePath();
      const grad = ctx.createLinearGradient(-len * 0.4, 0, len * 0.64, 0);
      const v0 = Math.max(108, Math.min(255, Math.floor(lum - 24)));
      const v1 = Math.max(134, Math.min(255, Math.floor(lum + 18)));
      grad.addColorStop(0, `rgba(${v0},${v0},${v0},${alpha})`);
      grad.addColorStop(0.72, `rgba(${v1},${v1},${v1},${alpha})`);
      grad.addColorStop(1, `rgba(${v0 - 10},${v0 - 10},${v0 - 10},${alpha})`);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
    }
    for (let i = 0; i < 66; i++) {
      const ang = r2() * Math.PI * 2;
      const dist = Math.sqrt(r2()) * 106 * sc;
      const x = cx + Math.cos(ang) * dist;
      const y = cy + Math.sin(ang) * dist * 0.9;
      const len = (38 + r2() * 34) * sc;
      drawPointedLeaf(x, y, len, len * (0.3 + r2() * 0.12), ang + (r2() - 0.5) * 1.05, 186 + r2() * 64 - (y - cy) * 0.3, 0.96);
    }
    const sprigGroups = 26;
    for (let g = 0; g < sprigGroups; g++) {
      const baseAng = (g / sprigGroups) * Math.PI * 2 + (r2() - 0.5) * 0.18;
      const baseDist = (96 + r2() * 68) * sc;
      for (let k = -1; k <= 1; k++) {
        const ang = baseAng + k * (0.14 + r2() * 0.08);
        const dist = baseDist + (k === 0 ? 18 : 4) * sc;
        const x = cx + Math.cos(ang) * dist;
        const y = cy + Math.sin(ang) * dist * 0.9;
        const len = (28 + r2() * 25) * sc * (k === 0 ? 1.15 : 0.92);
        drawPointedLeaf(x, y, len, len * (0.22 + r2() * 0.09), ang + (r2() - 0.5) * 0.28, 196 + r2() * 56 - (y - cy) * 0.32, 0.98);
      }
    }
  }
  ctx.restore();

  // [260, 4, 120, 120]: Single leaf
  ctx.save();
  ctx.translate(320, 64);
  ctx.scale(120 / 256, 120 / 256);
  ctx.beginPath();
  ctx.moveTo(-104, 0);
  ctx.bezierCurveTo(-48, -78, 48, -68, 114, 0);
  ctx.bezierCurveTo(48, 68, -48, 78, -104, 0);
  ctx.closePath();
  {
    const g = ctx.createLinearGradient(-98, -28, 108, 28);
    g.addColorStop(0, 'rgba(175,175,175,1)');
    g.addColorStop(0.52, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(195,195,195,1)');
    ctx.fillStyle = g;
    ctx.fill();
  }
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(118,118,118,0.68)';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-92, 0);
  ctx.quadraticCurveTo(0, -4, 92, 0);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(255,255,255,0.58)';
  ctx.stroke();
  ctx.restore();

  // [388, 4, 120, 120]: Young leaf-bud rosette
  ctx.save();
  ctx.translate(388, 4);
  ctx.scale(120 / 192, 120 / 192);
  {
    function drawBudLeaf(x, y, len, wid, rot, lum) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(len * 0.24, -wid, len * 0.72, -wid * 0.72, len, 0);
      ctx.bezierCurveTo(len * 0.72, wid * 0.72, len * 0.24, wid, 0, 0);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, 0, len, 0);
      g.addColorStop(0, `rgba(${lum - 28},${lum - 28},${lum - 28},0.96)`);
      g.addColorStop(0.65, `rgba(${Math.min(255, lum + 18)},${Math.min(255, lum + 18)},${Math.min(255, lum + 18)},0.98)`);
      g.addColorStop(1, `rgba(${lum - 6},${lum - 6},${lum - 6},0.94)`);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
    }
    const cx = 96;
    drawBudLeaf(86, 127, 54, 19, -2.55, 195);
    drawBudLeaf(106, 127, 52, 18, -0.58, 202);
    drawBudLeaf(90, 121, 62, 20, -2.1, 214);
    drawBudLeaf(102, 121, 60, 20, -1.04, 220);
    drawBudLeaf(94, 115, 68, 21, -1.78, 232);
    drawBudLeaf(99, 115, 64, 19, -1.32, 240);
    drawBudLeaf(cx, 111, 56, 17, -1.56, 250);
  }
  ctx.restore();

  // [260, 132, 248, 120]: Pigment wisp
  ctx.save();
  ctx.beginPath();
  ctx.rect(260, 132, 248, 120);
  ctx.clip();
  ctx.translate(260, 132);
  {
    const w = 248;
    const h = 120;
    const rw = mulberry32(5521);
    for (let i = 0; i < 16; i++) {
      const x0 = w * (0.12 + rw() * 0.28);
      const x1 = w * (0.58 + rw() * 0.34);
      const y0 = h * (0.22 + rw() * 0.56);
      const dy = (rw() - 0.5) * 36;
      const g = ctx.createLinearGradient(x0, y0, x1, y0 + dy);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.35, `rgba(245,245,245,${0.24 + rw() * 0.26})`);
      g.addColorStop(0.75, `rgba(220,220,220,${0.18 + rw() * 0.22})`);
      g.addColorStop(1, 'rgba(210,210,210,0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 8 + rw() * 20;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo((x0 + x1) * 0.5, y0 + dy * 1.2, x1, y0 + dy * 0.4);
      ctx.stroke();
    }
  }
  ctx.restore();

  // [0, 264, 512, 128]: Wind brush ribbon band
  {
    const wb = document.createElement('canvas');
    wb.width = 512;
    wb.height = 128;
    const wctx = wb.getContext('2d', { willReadFrequently: true });
    const w = 512;
    const h = 128;
    const r3 = mulberry32(8849);
    const spineG = wctx.createLinearGradient(0, 0, w, 0);
    spineG.addColorStop(0, 'rgba(255,255,255,0)');
    spineG.addColorStop(0.18, 'rgba(255,255,255,0.82)');
    spineG.addColorStop(0.65, 'rgba(255,255,255,0.92)');
    spineG.addColorStop(1, 'rgba(255,255,255,0)');
    wctx.strokeStyle = spineG;
    wctx.lineWidth = 18;
    wctx.lineCap = 'round';
    wctx.beginPath();
    wctx.moveTo(w * 0.04, h * 0.52);
    wctx.bezierCurveTo(w * 0.32, h * 0.34, w * 0.68, h * 0.68, w * 0.96, h * 0.48);
    wctx.stroke();
    for (let i = 0; i < 28; i++) {
      const xStart = r3() * w * 0.25;
      const segLen = w * (0.4 + r3() * 0.52);
      const yBase = h * (0.2 + r3() * 0.6);
      const yWave = (r3() - 0.5) * 28;
      const grad = wctx.createLinearGradient(xStart, 0, xStart + segLen, 0);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.2, `rgba(255,255,255,${0.65 + r3() * 0.3})`);
      grad.addColorStop(0.72, `rgba(255,255,255,${0.7 + r3() * 0.28})`);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      wctx.strokeStyle = grad;
      wctx.lineWidth = 2 + r3() * 5;
      wctx.lineCap = 'round';
      wctx.beginPath();
      wctx.moveTo(xStart, yBase);
      wctx.bezierCurveTo(xStart + segLen * 0.33, yBase + yWave, xStart + segLen * 0.66, yBase - yWave * 0.75, xStart + segLen, yBase + yWave * 0.2);
      wctx.stroke();
    }
    wctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 20; i++) {
      const gx = r3() * w;
      const gy = h * (0.18 + r3() * 0.64);
      const rx = 6 + r3() * 16;
      const ry = 1.2 + r3() * 3.5;
      wctx.fillStyle = `rgba(0,0,0,${0.2 + r3() * 0.32})`;
      wctx.beginPath();
      wctx.ellipse(gx, gy, rx, ry, (r3() - 0.5) * 0.25, 0, Math.PI * 2);
      wctx.fill();
    }
    ctx.drawImage(wb, 0, 264);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  sharedAtlasTex = tex;
  return tex;
}

const geoCache = new Map();

export function getSharedBushGeometries(quality = 'high') {
  const qKey = quality === 'low' ? 'low' : quality === 'med' || quality === 'medium' ? 'medium' : 'high';
  if (geoCache.has(qKey)) return geoCache.get(qKey);

  const qScale = qKey === 'low' ? 0.55 : qKey === 'medium' ? 0.78 : 1;
  const rand = mulberry32(20261205);
  const scaleCount = (n) => Math.max(4, Math.round(n * qScale));

  const bushMounds = [
    { center: new THREE.Vector3(-0.3, 1.62, -0.12), radii: new THREE.Vector3(1.06, 0.84, 0.98), shadeBias: 0.18, phase: 0, innerCount: scaleCount(24), outerCount: scaleCount(62) },
    { center: new THREE.Vector3(1.36, 1.18, 0.22), radii: new THREE.Vector3(0.96, 0.72, 0.88), shadeBias: 0.14, phase: 0.75, innerCount: scaleCount(20), outerCount: scaleCount(52) },
    { center: new THREE.Vector3(-1.38, 1.04, 0.14), radii: new THREE.Vector3(0.94, 0.7, 0.86), shadeBias: -0.1, phase: 1.4, innerCount: scaleCount(20), outerCount: scaleCount(50) },
    { center: new THREE.Vector3(1.12, 0.56, 0.72), radii: new THREE.Vector3(0.84, 0.48, 0.76), shadeBias: -0.06, phase: 2.1, innerCount: scaleCount(16), outerCount: scaleCount(44) },
    { center: new THREE.Vector3(-1.1, 0.52, 0.68), radii: new THREE.Vector3(0.86, 0.48, 0.76), shadeBias: -0.34, phase: 2.8, innerCount: scaleCount(16), outerCount: scaleCount(44) },
    { center: new THREE.Vector3(0.06, 0.78, 0.86), radii: new THREE.Vector3(0.94, 0.56, 0.82), shadeBias: -0.04, phase: 3.4, innerCount: scaleCount(20), outerCount: scaleCount(52) },
    { center: new THREE.Vector3(1.04, 0.98, -0.88), radii: new THREE.Vector3(0.92, 0.7, 0.86), shadeBias: -0.18, phase: 4, innerCount: scaleCount(18), outerCount: scaleCount(46) },
    { center: new THREE.Vector3(-1.02, 0.9, -0.9), radii: new THREE.Vector3(0.94, 0.72, 0.86), shadeBias: -0.34, phase: 4.7, innerCount: scaleCount(18), outerCount: scaleCount(46) },
    { center: new THREE.Vector3(0.72, 1.78, -0.34), radii: new THREE.Vector3(0.66, 0.52, 0.64), shadeBias: 0.22, phase: 5.3, innerCount: scaleCount(12), outerCount: scaleCount(34) },
  ];

  const dummy = new THREE.Object3D();
  const tmpDir = new THREE.Vector3();
  const tmpPos = new THREE.Vector3();
  const tmpV = new THREE.Vector3();

  const UV_CLUSTER = [4 / 512, 260 / 512, 248 / 512, 248 / 512];
  const UV_SINGLE = [260 / 512, 388 / 512, 120 / 512, 120 / 512];
  const UV_BUD = [388 / 512, 388 / 512, 120 / 512, 120 / 512];
  const UV_WISP = [260 / 512, 260 / 512, 248 / 512, 120 / 512];

  const opPos = [];
  const opNorm = [];
  const opUv = [];
  const opLocalUv = [];
  const opMeta = [];
  const opIdx = [];

  function pushQuad(matrix, w, h, yPivotShift, uvRect, normX, normY, normZ, shadeBias, phase, randVar, modeId, extraRotY, extraRotX) {
    const baseV = opPos.length / 3;
    const hw = w * 0.5;
    const hh = h * 0.5;
    const corners = [
      [-hw, -hh + yPivotShift, 0, 0, 0],
      [hw, -hh + yPivotShift, 0, 1, 0],
      [hw, hh + yPivotShift, 0, 1, 1],
      [-hw, hh + yPivotShift, 0, 0, 1],
    ];
    const cosY = extraRotY ? Math.cos(extraRotY) : 1;
    const sinY = extraRotY ? Math.sin(extraRotY) : 0;
    const cosX = extraRotX ? Math.cos(extraRotX) : 1;
    const sinX = extraRotX ? Math.sin(extraRotX) : 0;
    for (let k = 0; k < 4; k++) {
      let x = corners[k][0];
      let y = corners[k][1];
      let z = corners[k][2];
      if (extraRotX) {
        const y1 = y * cosX - z * sinX;
        const z1 = y * sinX + z * cosX;
        y = y1;
        z = z1;
      }
      if (extraRotY) {
        const x1 = x * cosY + z * sinY;
        const z1 = -x * sinY + z * cosY;
        x = x1;
        z = z1;
      }
      tmpV.set(x, y, z).applyMatrix4(matrix);
      opPos.push(tmpV.x, tmpV.y, tmpV.z);
      opNorm.push(normX, normY, normZ);
      opUv.push(uvRect[0] + corners[k][3] * uvRect[2], uvRect[1] + corners[k][4] * uvRect[3]);
      opLocalUv.push(corners[k][3], corners[k][4]);
      opMeta.push(shadeBias, phase, randVar, modeId);
    }
    opIdx.push(baseV, baseV + 1, baseV + 2, baseV, baseV + 2, baseV + 3);
  }

  function pushCrossedTuft(matrix, size, uvRect, nx, ny, nz, shadeBias, phase, randVar, modeId) {
    pushQuad(matrix, size, size, 0, uvRect, nx, ny, nz, shadeBias, phase, randVar, modeId, 0, 0);
    pushQuad(matrix, size, size, 0, uvRect, nx, ny, nz, shadeBias, phase, randVar, modeId, Math.PI * 0.48, 0.32);
  }

  const skirtCount = scaleCount(46);
  for (let i = 0; i < skirtCount; i++) {
    const ang = (i / skirtCount) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const ring = Math.sqrt(rand());
    tmpPos.set(Math.cos(ang) * 1.55 * ring, 0.24 + (1 - ring) * 0.24 + (rand() - 0.5) * 0.1, Math.sin(ang) * 1.12 * ring);
    tmpDir.set(Math.cos(ang) * 0.85, 0.22 + rand() * 0.3, Math.sin(ang) * 0.85).normalize();
    dummy.position.copy(tmpPos);
    dummy.lookAt(tmpPos.x + tmpDir.x, tmpPos.y + Math.max(tmpDir.y, -0.25), tmpPos.z + tmpDir.z);
    dummy.rotateZ(rand() * Math.PI * 2);
    const sc = 0.74 + rand() * 0.38;
    dummy.scale.set(sc, sc * 0.82, sc);
    dummy.updateMatrix();
    pushCrossedTuft(dummy.matrix, 0.88, UV_CLUSTER, tmpDir.x, tmpDir.y, tmpDir.z, -0.26, rand() * 6.28318, (rand() - 0.5) * 2, 0);
  }

  for (let c = 0; c < bushMounds.length; c++) {
    const cl = bushMounds[c];
    for (let i = 0; i < cl.innerCount; i++) {
      const u = (i + 0.5) / cl.innerCount;
      const phi = Math.acos(1 - 2 * u);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i + (rand() - 0.5) * 0.7;
      const rIn = 0.16 + Math.sqrt(rand()) * 0.46;
      tmpDir.set(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)).normalize();
      tmpPos.set(cl.center.x + tmpDir.x * cl.radii.x * rIn, Math.max(0.24, cl.center.y + tmpDir.y * cl.radii.y * rIn), cl.center.z + tmpDir.z * cl.radii.z * rIn);
      dummy.position.copy(tmpPos);
      dummy.rotation.set((rand() - 0.5) * 2.4, rand() * Math.PI * 2, (rand() - 0.5) * 2.4);
      const sc = (0.74 + rand() * 0.4) * (cl.radii.x / 1.02);
      dummy.scale.set(sc, sc * (0.86 + rand() * 0.24), sc);
      dummy.updateMatrix();
      const softN = tmpDir.clone().add(new THREE.Vector3(0.05, 0.12, 0.05)).normalize();
      pushCrossedTuft(dummy.matrix, 0.9, UV_CLUSTER, softN.x, softN.y, softN.z, cl.shadeBias, cl.phase + rand() * 1.4, (rand() - 0.5) * 2, 1);
    }
  }

  for (let c = 0; c < bushMounds.length; c++) {
    const cl = bushMounds[c];
    for (let i = 0; i < cl.outerCount; i++) {
      const u = (i + 0.5) / cl.outerCount;
      const phi = Math.acos(1 - 2 * u);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i + (rand() - 0.5) * 0.5;
      const rShell = 0.62 + rand() * 0.38;
      tmpDir.set(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)).normalize();
      tmpPos.set(cl.center.x + tmpDir.x * cl.radii.x * rShell, Math.max(0.24, cl.center.y + tmpDir.y * cl.radii.y * rShell), cl.center.z + tmpDir.z * cl.radii.z * rShell);
      dummy.position.copy(tmpPos);
      const lookY = Math.max(tmpDir.y * 0.82 + 0.12, -0.35);
      dummy.lookAt(tmpPos.x + tmpDir.x, tmpPos.y + lookY, tmpPos.z + tmpDir.z);
      dummy.rotateZ(rand() * Math.PI * 2);
      const sc = (0.64 + rand() * 0.4) * (cl.radii.x / 1.02);
      dummy.scale.set(sc, sc * (0.86 + rand() * 0.24), sc);
      dummy.updateMatrix();
      const softN = tmpDir.clone().add(new THREE.Vector3(0.06, 0.14, 0.06)).normalize();
      pushCrossedTuft(dummy.matrix, 0.78, UV_CLUSTER, softN.x, softN.y, softN.z, cl.shadeBias, cl.phase + rand() * 1.4, (rand() - 0.5) * 2, 2);
    }
  }

  const sunlitCount = scaleCount(52);
  const litMounds = [0, 1, 8, 0, 1, 5];
  for (let i = 0; i < sunlitCount; i++) {
    const cl = bushMounds[litMounds[i % litMounds.length]];
    tmpDir.set(0.24 + rand() * 0.76, 0.56 + rand() * 0.44, -0.1 + rand() * 0.72).normalize();
    tmpPos.set(cl.center.x + tmpDir.x * cl.radii.x * (0.85 + rand() * 0.13), cl.center.y + tmpDir.y * cl.radii.y * (0.85 + rand() * 0.13), cl.center.z + tmpDir.z * cl.radii.z * (0.82 + rand() * 0.14));
    dummy.position.copy(tmpPos);
    dummy.lookAt(tmpPos.x + tmpDir.x, tmpPos.y + tmpDir.y, tmpPos.z + tmpDir.z);
    dummy.rotateZ(rand() * Math.PI * 2);
    const sc = 0.44 + rand() * 0.3;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    pushQuad(dummy.matrix, 0.54, 0.54, 0, UV_CLUSTER, tmpDir.x, tmpDir.y, tmpDir.z, 0.2, rand() * 6.28318, 0, 3, 0, 0);
  }

  const budCount = scaleCount(54);
  for (let i = 0; i < budCount; i++) {
    const cl = bushMounds[i % bushMounds.length];
    const theta = (i / budCount) * Math.PI * 2 + (rand() - 0.5) * 0.5;
    const elev = 0.25 + rand() * 0.72;
    tmpDir.set(Math.cos(theta) * Math.sqrt(1 - elev * elev), elev, Math.sin(theta) * Math.sqrt(1 - elev * elev)).normalize();
    const rNest = 0.82 + rand() * 0.12;
    tmpPos.set(cl.center.x + tmpDir.x * cl.radii.x * rNest, Math.max(0.42, cl.center.y + tmpDir.y * cl.radii.y * rNest), cl.center.z + tmpDir.z * cl.radii.z * rNest);
    dummy.position.copy(tmpPos);
    dummy.lookAt(tmpPos.x + tmpDir.x, tmpPos.y + tmpDir.y * 0.7 + 0.15, tmpPos.z + tmpDir.z);
    dummy.rotateZ((rand() - 0.5) * 0.65);
    const sc = 0.62 + rand() * 0.42;
    dummy.scale.set(sc, sc * (0.88 + rand() * 0.24), sc);
    dummy.updateMatrix();
    pushQuad(dummy.matrix, 0.36, 0.36, 0.12, UV_BUD, tmpDir.x, tmpDir.y, tmpDir.z, cl.shadeBias, cl.phase + rand() * 6.28318, 0, 4, 0, 0);
  }

  const mossTuftCount = scaleCount(32);
  const mossMounds = [1, 2, 3, 4, 5];
  for (let i = 0; i < mossTuftCount; i++) {
    const cl = bushMounds[mossMounds[i % mossMounds.length]];
    const theta = -0.3 + rand() * 3.8;
    const elev = -0.15 + rand() * 0.55;
    tmpDir.set(Math.cos(theta) * Math.sqrt(1 - elev * elev), elev, Math.sin(theta) * Math.sqrt(1 - elev * elev)).normalize();
    tmpPos.set(cl.center.x + tmpDir.x * cl.radii.x * 0.88, Math.max(0.28, cl.center.y + tmpDir.y * cl.radii.y * 0.85), cl.center.z + tmpDir.z * cl.radii.z * 0.88);
    dummy.position.copy(tmpPos);
    dummy.lookAt(tmpPos.x + tmpDir.x, tmpPos.y + Math.max(tmpDir.y, -0.25), tmpPos.z + tmpDir.z);
    dummy.rotateZ(rand() * Math.PI * 2);
    const sc = 0.58 + rand() * 0.36;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    pushQuad(dummy.matrix, 0.44, 0.44, 0, UV_CLUSTER, tmpDir.x, tmpDir.y, tmpDir.z, 0, rand() * 6.28318, rand(), 5, 0, 0);
  }

  const creviceCount = scaleCount(36);
  const crevicePockets = [
    [0.52, 1.18, 0.34],
    [-0.82, 1.12, 0.24],
    [0.68, 0.8, 0.72],
    [-0.58, 0.74, 0.7],
    [0.18, 1.38, 0.2],
    [-0.08, 0.42, 0.88],
  ];
  for (let i = 0; i < creviceCount; i++) {
    const pk = crevicePockets[i % crevicePockets.length];
    tmpPos.set(pk[0] + (rand() - 0.5) * 0.42, Math.max(0.24, pk[1] + (rand() - 0.5) * 0.28), pk[2] + (rand() - 0.5) * 0.32);
    dummy.position.copy(tmpPos);
    dummy.lookAt(tmpPos.x * 1.4, tmpPos.y + 0.12, tmpPos.z * 1.4 + 0.5);
    dummy.rotateZ(rand() * Math.PI * 2);
    const sc = 0.68 + rand() * 0.36;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    pushQuad(dummy.matrix, 0.62, 0.52, 0, UV_CLUSTER, 0, 1, 0, -0.4, rand() * 6.28318, 0, 6, 0, 0);
  }

  const bouquetCount = scaleCount(80);
  for (let b = 0; b < bouquetCount; b++) {
    const cl = bushMounds[b % bushMounds.length];
    const u = rand();
    const phi = Math.acos(1 - 2 * u);
    const theta = rand() * Math.PI * 2;
    tmpDir.set(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)).normalize();
    const rBase = 0.94 + rand() * 0.12;
    const bx = cl.center.x + tmpDir.x * cl.radii.x * rBase;
    const by = Math.max(0.24, cl.center.y + tmpDir.y * cl.radii.y * rBase);
    const bz = cl.center.z + tmpDir.z * cl.radii.z * rBase;
    const bPhase = cl.phase + rand() * 6.28318;
    const softN = tmpDir.clone().add(new THREE.Vector3(0.06, 0.14, 0.06)).normalize();
    for (let k = -1; k <= 1; k++) {
      const spread = k * 0.1;
      tmpPos.set(bx + tmpDir.x * (k === 0 ? 0.07 : 0) - tmpDir.y * spread, by + tmpDir.y * (k === 0 ? 0.07 : 0) + tmpDir.x * spread, bz + (rand() - 0.5) * 0.07);
      dummy.position.copy(tmpPos);
      dummy.lookAt(tmpPos.x + tmpDir.x, tmpPos.y + Math.max(tmpDir.y, -0.35), tmpPos.z + tmpDir.z);
      dummy.rotateZ(Math.atan2(tmpDir.y, tmpDir.x) + k * 0.35 + (rand() - 0.5) * 0.25);
      const sc = (0.72 + rand() * 0.5) * (k === 0 ? 1.12 : 0.92);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      pushQuad(dummy.matrix, 0.21, 0.125, 0, UV_SINGLE, softN.x, softN.y, softN.z, cl.shadeBias, bPhase, 0, 7, 0, 0);
    }
  }

  const opaqueGeo = new THREE.BufferGeometry();
  opaqueGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(opPos), 3));
  opaqueGeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(opNorm), 3));
  opaqueGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(opUv), 2));
  opaqueGeo.setAttribute('aLocalUv', new THREE.BufferAttribute(new Float32Array(opLocalUv), 2));
  opaqueGeo.setAttribute('aMeta', new THREE.BufferAttribute(new Float32Array(opMeta), 4));
  opaqueGeo.setIndex(new THREE.BufferAttribute(new Uint16Array(opIdx), 1));
  opaqueGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.05, 1.1, 0), 3.4);

  // Particles
  const ptPos = [];
  const ptNorm = [];
  const ptUv = [];
  const ptOrigin = [];
  const ptParam = [];
  const ptType = [];
  const ptIdx = [];

  function pushParticleTemplate(baseGeo, uvRect, originX, originY, originZ, p0, p1, p2, p3, typeId) {
    const vOff = ptPos.length / 3;
    const gPos = baseGeo.attributes.position;
    const gNrm = baseGeo.attributes.normal;
    const gUv = baseGeo.attributes.uv;
    const gIdx = baseGeo.index;
    for (let i = 0; i < gPos.count; i++) {
      ptPos.push(gPos.getX(i), gPos.getY(i), gPos.getZ(i));
      ptNorm.push(gNrm.getX(i), gNrm.getY(i), gNrm.getZ(i));
      const lu = gUv.getX(i);
      const lv = gUv.getY(i);
      ptUv.push(uvRect ? uvRect[0] + lu * uvRect[2] : lu, uvRect ? uvRect[1] + lv * uvRect[3] : lv);
      ptOrigin.push(originX, originY, originZ);
      ptParam.push(p0, p1, p2, p3);
      ptType.push(typeId);
    }
    for (let k = 0; k < gIdx.count; k++) ptIdx.push(gIdx.getX(k) + vOff);
  }

  const heroTmpl = new THREE.PlaneGeometry(0.32, 0.2, 2, 1);
  for (let i = 0; i < heroTmpl.attributes.position.count; i++) {
    const x = heroTmpl.attributes.position.getX(i);
    const y = heroTmpl.attributes.position.getY(i);
    heroTmpl.attributes.position.setZ(i, Math.sin(x * 8.2) * 0.028 + Math.abs(y) * 0.22);
  }
  heroTmpl.computeVertexNormals();
  const heroLeafCount = scaleCount(112);
  for (let i = 0; i < heroLeafCount; i++) {
    const cl = bushMounds[i % bushMounds.length];
    const ang = rand() * Math.PI * 2;
    const elev = 0.08 + rand() * 0.9;
    const ox = cl.center.x + Math.cos(ang) * cl.radii.x * (0.64 + rand() * 0.36);
    const oy = Math.max(0.55, cl.center.y + elev * cl.radii.y * 0.74);
    const oz = cl.center.z + Math.sin(ang) * cl.radii.z * (0.64 + rand() * 0.36);
    const isEarly = i < heroLeafCount * 0.27;
    const isAmb = i >= heroLeafCount * 0.27 && i < heroLeafCount * 0.41;
    const p0 = isEarly ? 1.25 + rand() * 1.35 : isAmb ? rand() * 9.2 : 2.05 + Math.pow(rand(), 1.2) * 3.1;
    const p1 = 2.6 + rand() * 2;
    const p2 = rand();
    const tier = i % 20;
    pushParticleTemplate(heroTmpl, UV_SINGLE, ox, oy, oz, p0, p1, p2, tier < 3 ? 1.18 + rand() * 0.28 : tier < 14 ? 0.8 + rand() * 0.26 : 0.56 + rand() * 0.2, 0);
  }
  heroTmpl.dispose();

  const microTmpl = new THREE.PlaneGeometry(0.16, 0.095, 1, 1);
  const microCount = scaleCount(96);
  for (let i = 0; i < microCount; i++) {
    const cl = bushMounds[i % bushMounds.length];
    const a = rand() * Math.PI * 2;
    pushParticleTemplate(microTmpl, UV_SINGLE, cl.center.x + Math.cos(a) * cl.radii.x * 0.85, Math.max(0.45, cl.center.y + (rand() - 0.35) * cl.radii.y), cl.center.z + Math.sin(a) * cl.radii.z * 0.85, i < microCount * 0.27 ? 1.35 + rand() * 1.35 : 1.9 + rand() * 3.5, 1.8 + rand() * 1.5, rand(), 0.65 + rand() * 0.68, 1);
  }
  microTmpl.dispose();

  const puffTmpl = new THREE.PlaneGeometry(0.55, 0.31, 1, 1);
  const puffCount = scaleCount(22);
  for (let i = 0; i < puffCount; i++) {
    const cl = bushMounds[i % bushMounds.length];
    pushParticleTemplate(puffTmpl, UV_WISP, cl.center.x + (0.28 + rand() * 0.75) * cl.radii.x, Math.max(0.45, cl.center.y + (rand() - 0.4) * cl.radii.y * 0.85), cl.center.z + (rand() - 0.5) * cl.radii.z * 0.55, 1.85 + rand() * 2.2, 1.85 + rand() * 1.15, rand(), 0.72 + rand() * 0.58, 2);
  }
  puffTmpl.dispose();

  const dewTmpl = new THREE.PlaneGeometry(0.024, 0.19, 1, 1);
  const dewCount = scaleCount(34);
  for (let i = 0; i < dewCount; i++) {
    const cl = bushMounds[i % bushMounds.length];
    const ang = -0.9 + rand() * 2.4;
    const rOut = 1.02 + rand() * 0.2;
    pushParticleTemplate(dewTmpl, null, cl.center.x + Math.cos(ang) * cl.radii.x * rOut, Math.max(0.62, cl.center.y - cl.radii.y * (0.05 + rand() * 0.35)), cl.center.z + Math.sin(ang) * cl.radii.z * rOut, i < dewCount * 0.42 ? 2.45 + rand() * 0.85 : 2.1 + rand() * 2.25, 0.72 + rand() * 0.42, rand(), 0.85 + rand() * 0.46, 3);
  }
  dewTmpl.dispose();

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ptPos), 3));
  particleGeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(ptNorm), 3));
  particleGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(ptUv), 2));
  particleGeo.setAttribute('aOrigin', new THREE.BufferAttribute(new Float32Array(ptOrigin), 3));
  particleGeo.setAttribute('aParam', new THREE.BufferAttribute(new Float32Array(ptParam), 4));
  particleGeo.setAttribute('aType', new THREE.BufferAttribute(new Float32Array(ptType), 1));
  particleGeo.setIndex(new THREE.BufferAttribute(new Uint16Array(ptIdx), 1));
  particleGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(1.2, 1.3, 0), 6.2);

  // Ribbons
  const rbPos = [];
  const rbNorm = [];
  const rbUv = [];
  const rbExtra = [];
  const rbIdx = [];
  function pushRibbonCurve(pts, halfW, subId, modeId) {
    const curve = new THREE.CatmullRomCurve3(pts);
    const segs = 36;
    const vOff = rbPos.length / 3;
    const p = new THREE.Vector3();
    const tang = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const side = new THREE.Vector3();
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      curve.getPointAt(t, p);
      curve.getTangentAt(t, tang);
      side.crossVectors(tang, up).normalize();
      if (side.lengthSq() < 0.01) side.set(0, 0, 1);
      const w = halfW * Math.pow(Math.sin(t * Math.PI), 1.15);
      rbPos.push(p.x + side.x * w * 0.35, p.y + w, p.z + side.z * w * 0.35);
      rbPos.push(p.x - side.x * w * 0.35, p.y - w, p.z - side.z * w * 0.35);
      rbNorm.push(0, 1, 0, 0, 1, 0);
      rbUv.push(t, 0, t, 1);
      rbExtra.push(subId, modeId, 0, 0, subId, modeId, 0, 0);
      if (i < segs) {
        const v0 = vOff + i * 2;
        const v1 = v0 + 1;
        rbIdx.push(v0, v1, v0 + 2, v1, v1 + 2, v0 + 2);
      }
    }
  }
  pushRibbonCurve([new THREE.Vector3(-2.85, 1.55, 0.3), new THREE.Vector3(-1.45, 2.45, 0.72), new THREE.Vector3(0.3, 2.74, 0.52), new THREE.Vector3(2.05, 2.18, 0.22), new THREE.Vector3(3.25, 1.35, -0.25)], 0.24, 0, 0);
  pushRibbonCurve([new THREE.Vector3(-2.65, 0.46, 0.55), new THREE.Vector3(-1.15, 0.24, 1.68), new THREE.Vector3(0.55, 0.34, 1.82), new THREE.Vector3(2.2, 0.74, 1.12), new THREE.Vector3(3.35, 0.44, 0.2)], 0.19, 1, 0);
  pushRibbonCurve([new THREE.Vector3(-2.25, 2.15, -0.68), new THREE.Vector3(-0.15, 2.78, -0.4), new THREE.Vector3(1.85, 2.28, -0.58), new THREE.Vector3(3.1, 1.62, -0.88)], 0.19, 2, 0);

  function pushVeilPlane(x, y, z, w, h, rotY, rotX, rotZ, veilId) {
    const g = new THREE.PlaneGeometry(w, h, 1, 1);
    if (rotY) g.rotateY(rotY);
    if (rotX) g.rotateX(rotX);
    if (rotZ) g.rotateZ(rotZ);
    g.translate(x, y, z);
    const vOff = rbPos.length / 3;
    const gp = g.attributes.position;
    const gn = g.attributes.normal;
    const gu = g.attributes.uv;
    const gi = g.index;
    for (let i = 0; i < gp.count; i++) {
      rbPos.push(gp.getX(i), gp.getY(i), gp.getZ(i));
      rbNorm.push(gn.getX(i), gn.getY(i), gn.getZ(i));
      rbUv.push(gu.getX(i), gu.getY(i));
      rbExtra.push(veilId, 1, 0, 0);
    }
    for (let k = 0; k < gi.count; k++) rbIdx.push(gi.getX(k) + vOff);
    g.dispose();
  }
  pushVeilPlane(0.52, 1.75, 0.78, 0.95, 2.8, 0, 0, -0.52, 0);
  pushVeilPlane(1.32, 1.32, 0.56, 0.82, 2.4, 0, 0, -0.54, 1);
  pushVeilPlane(-0.35, 1.52, 0.82, 0.78, 2.3, 0, 0, -0.48, 2);
  pushVeilPlane(0.6, 1.62, 0.35, 0.88, 2.6, Math.PI / 2, 0.48, 0, 3);
  pushVeilPlane(-0.42, 1.42, -0.45, 0.78, 2.3, Math.PI / 2, 0.44, 0, 4);

  function pushVortex(xBase, yTop, yBot, rad, turns, id) {
    const pts = [];
    for (let i = 0; i <= 28; i++) {
      const t = i / 28;
      const ang = t * Math.PI * 2 * turns + id * 2.2;
      const r = rad * (0.42 + 0.65 * t);
      pts.push(new THREE.Vector3(xBase + t * 1.35 + Math.cos(ang) * r, THREE.MathUtils.lerp(yTop, yBot, t), Math.sin(ang) * r));
    }
    pushRibbonCurve(pts, 0.2, id, 2);
  }
  pushVortex(1.72, 1.85, 0.28, 0.42, 1.15, 0);
  pushVortex(1.22, 1.35, 0.22, 0.46, 1.05, 1);

  const ribbonGeo = new THREE.BufferGeometry();
  ribbonGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rbPos), 3));
  ribbonGeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(rbNorm), 3));
  ribbonGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(rbUv), 2));
  ribbonGeo.setAttribute('aExtra', new THREE.BufferAttribute(new Float32Array(rbExtra), 4));
  ribbonGeo.setIndex(new THREE.BufferAttribute(new Uint16Array(rbIdx), 1));
  ribbonGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.4, 1.4, 0), 4.8);

  const moteCount = scaleCount(84);
  const motePos = new Float32Array(moteCount * 3);
  const moteSeed = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    const cl = bushMounds[i % bushMounds.length];
    motePos[i * 3 + 0] = cl.center.x + (rand() - 0.5) * cl.radii.x * 2.5;
    motePos[i * 3 + 1] = Math.max(0.3, cl.center.y + (rand() - 0.35) * cl.radii.y * 2.3);
    motePos[i * 3 + 2] = cl.center.z + (rand() - 0.5) * cl.radii.z * 2.2;
    moteSeed[i * 3 + 0] = rand() * 6.28318;
    moteSeed[i * 3 + 1] = 1 + Math.floor(rand() * 2);
    moteSeed[i * 3 + 2] = rand();
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(moteSeed, 3));
  moteGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.1, 1.2, 0), 4.2);

  const entry = { opaqueGeo, particleGeo, ribbonGeo, moteGeo };
  geoCache.set(qKey, entry);
  return entry;
}

const CYCLE_DURATION = 10;

function evaluateGustEnvelope(t) {
  return smoothstep(t, 1.4, 2.75) * (1 - smoothstep(t, 4.1, 6.8));
}

function evaluateStemBend(t) {
  const ambient = Math.sin((t / CYCLE_DURATION) * Math.PI * 2) * 0.09;
  const gust = evaluateGustEnvelope(t);
  const dtR = t > 5 ? t - 5 : 0;
  const rebound = Math.exp(-dtR * 1.12) * Math.sin(dtR * 4.2) * smoothstep(t, 5, 5.45) * (1 - smoothstep(t, 8.4, 9.8)) * -0.42;
  return ambient + gust * 1.15 + rebound;
}

const NIGHT_GLSL = `
  col = mix(col, col * vec3(0.16, 0.24, 0.42), uNightMix * 0.90);
`;

const matSetCache = new Map();

export function getBushMaterialSet(paletteKey) {
  if (matSetCache.has(paletteKey)) return matSetCache.get(paletteKey);

  const atlas = getSharedBushAtlas();
  const pal = getPalette(paletteKey);

  const sharedUniforms = {
    uAtlas: { value: atlas },
    uTime: { value: 3.1 },
    uSimTime: { value: 3.1 },
    uCycle: { value: CYCLE_DURATION },
    uGust: { value: 0 },
    uBend: { value: 0 },
    uCanopyBend: { value: 0 },
    uFlutter: { value: 0.2 },
    uWindStrength: { value: 1 },
    uWindSpeed: { value: 1 },
    uWindVariation: { value: 1 },
    uSwayLag: { value: 1 },
    uWindDir: { value: new THREE.Vector2(0.927, 0.375) },
    uDensity: { value: 1 },
    uGrain: { value: 0.8 },
    uGlowIntensity: { value: 0.52 },
    uRibbonOpacity: { value: 1 },
    uBgLightness: { value: 1.0 },
    uNightMix: { value: 0 },
    uCutoutCenter: { value: new THREE.Vector3() },
    uCutoutParams: { value: new THREE.Vector4(1.0, 0.68, 0.30, 0.08) },
    uPixelRatio: { value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1 },
    uLightDir: { value: new THREE.Vector3(0.64, 0.72, 0.34).normalize() },
    uLeafLight: { value: new THREE.Color(pal.leafLightColor) },
    uLeafMid: { value: new THREE.Color(pal.leafMidColor) },
    uLeafShadow: { value: new THREE.Color(pal.leafShadowColor) },
    uMossColor: { value: new THREE.Color(pal.mossColor) },
    uGlowColor: { value: new THREE.Color(pal.glowColor) },
  };

  const opaqueMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    side: THREE.DoubleSide,
    transparent: false,
    vertexShader: `
      uniform float uWindStrength;
      attribute vec2 aLocalUv;
      attribute vec4 aMeta;
      varying vec2 vUv;
      varying vec2 vLocalUv;
      varying vec3 vClusterNormal;
      varying vec4 vMeta;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      ${WIND_GLSL_VERTEX}
      void main() {
        vUv = uv;
        vLocalUv = aLocalUv;
        vClusterNormal = normal;
        vMeta = aMeta;
        TreeWind w = evalTreeWind(modelMatrix);
        vec3 p = position;
        float mode = aMeta.w;
        float phase = aMeta.y;
        float hNorm = clamp(p.y / 2.5, 0.0, 1.0);
        float tAnim = uSimTime * max(0.05, uWindSpeed) + w.seed;
        float xProj = clamp((dot(p.xz, w.localDir) + 2.4) / 4.8, 0.0, 1.0);
        float waveRipple = 1.0 + 0.17 * sin(tAnim * 1.9 - xProj * 2.5);
        float bend = hNorm * hNorm * w.canopyBend * uWindStrength * waveRipple;
        float edgeWeight = length(aLocalUv - 0.5) * 2.0;
        float bendScale = (mode < 0.5) ? 0.36 : (mode < 1.5) ? 0.42 : (mode > 6.5) ? 0.54 : 0.48;
        float flutterAmp = (mode < 0.5) ? 0.018 : (mode > 6.5) ? 0.062 : (mode > 3.5 && mode < 4.5) ? 0.052 : 0.056;
        float tipBias = (mode > 3.5 && mode < 4.5) ? (aLocalUv.y * aLocalUv.y) : edgeWeight;
        vec2 perp = vec2(-w.localDir.y, w.localDir.x);
        float flt = sin(tAnim * 6.9 + phase * 3.0 + p.x * 2.4) * flutterAmp * (0.25 + w.flutter) * tipBias * (0.35 + 0.65 * hNorm) * (0.35 + 0.65 * uWindStrength);
        float crFlt = cos(tAnim * 5.3 + phase * 2.0) * 0.024 * w.flutter * tipBias;
        p.xz += w.localDir * (bend * bendScale + flt * 0.65) + perp * (flt * 0.5 + crFlt);
        p.y -= abs(bend) * hNorm * 0.10 - cos(tAnim * 5.7 + phase) * 0.022 * w.flutter * tipBias;
        vLocalPos = p;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uAtlas;
      uniform float uTime;
      uniform float uCycle;
      uniform vec3 uLightDir;
      uniform vec3 uLeafLight;
      uniform vec3 uLeafMid;
      uniform vec3 uLeafShadow;
      uniform vec3 uMossColor;
      uniform vec3 uGlowColor;
      uniform float uGrain;
      uniform float uGlowIntensity;
      uniform float uNightMix;
      varying vec2 vUv;
      varying vec2 vLocalUv;
      varying vec3 vClusterNormal;
      varying vec4 vMeta;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      ${CUTOUT_GLSL_FRAGMENT}
      float hash21(vec2 p) { p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.5); return fract(p.x * p.y); }
      float noise2(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec4 tex = texture2D(uAtlas, vUv);
        float mode = vMeta.w;
        float cut = (mode > 6.5) ? 0.38 : (mode > 2.5 && mode < 3.5) ? 0.48 : 0.43;
        if (tex.a < cut) discard;
        vec3 N = normalize(vClusterNormal);
        vec3 L = normalize(uLightDir);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 col;
        if (mode < 0.5) {
          float baseLit = clamp(dot(N, L) * 0.30 + 0.16 + vMeta.x * 0.5, 0.10, 0.65);
          float tone = clamp(baseLit + (tex.r - 0.68) * 0.50 + vMeta.z * 0.08, 0.04, 0.82);
          col = mix(uLeafShadow * vec3(0.84, 0.96, 1.10), uLeafMid * 0.88, smoothstep(0.08, 0.68, tone));
          col += vec3(0.036, 0.085, 0.084) * (smoothstep(0.58, 0.94, tex.r) * 0.5 + pow(1.0 - abs(dot(N, V)), 1.7) * 0.55);
        } else if (mode < 1.5) {
          float baseLit = clamp(dot(N, L) * 0.34 + 0.26 + vMeta.x * 0.75, 0.12, 1.0);
          float tone = clamp(baseLit + (tex.r - 0.68) * 0.52 + vMeta.z * 0.10, 0.04, 1.0);
          col = mix(uLeafShadow * vec3(0.84, 0.95, 1.08), uLeafMid * 0.86, smoothstep(0.08, 0.66, tone));
          col = mix(col, uLeafLight * 0.80, smoothstep(0.72, 0.98, tone));
          col += vec3(0.032, 0.075, 0.078) * smoothstep(0.62, 0.96, tex.r);
        } else if (mode < 2.5) {
          float paper = (noise2(vLocalPos.xy * 13.5) - 0.5) * 0.13 * uGrain;
          float underAO = clamp(N.y, -1.0, 1.0) * 0.28;
          float heightGrad = mix(-0.18, 0.14, smoothstep(0.28, 1.98, vLocalPos.y));
          float ndl = dot(N, L) * 0.46 + 0.34 + vMeta.x + underAO + heightGrad;
          float baseLit = clamp(ndl, 0.14, 1.0);
          float tone = clamp(baseLit + (tex.r - 0.68) * 0.56 + vMeta.z * 0.12 + paper, 0.04, 1.0);
          col = mix(uLeafShadow * vec3(0.88, 1.00, 1.12), uLeafMid, smoothstep(0.08, 0.54, tone));
          col = mix(col, uLeafLight * vec3(1.03, 1.01, 0.94), smoothstep(0.62, 0.94, tone));
          float rimLight = pow(1.0 - abs(dot(N, V)), 2.0) * smoothstep(0.56, 0.96, ndl);
          col += uLeafLight * rimLight * (0.12 + 0.12 * uGlowIntensity);
          float shadowZone = 1.0 - smoothstep(0.12, 0.46, baseLit);
          col += vec3(0.042, 0.098, 0.096) * (smoothstep(0.56, 0.94, tex.r) * 0.55 + pow(1.0 - abs(dot(N, V)), 1.7) * 0.65) * shadowZone;
          float edgeBackrun = smoothstep(0.44, 0.55, tex.a) * (1.0 - smoothstep(0.55, 0.78, tex.a));
          col = mix(col, col * vec3(0.76, 0.84, 0.80), edgeBackrun * 0.38 * uGrain);
        } else if (mode < 3.5) {
          float shimmer = 0.5 + 0.5 * sin(uTime * (6.2831853 / uCycle) * 4.0 + vMeta.y);
          col = mix(uLeafLight, uGlowColor, 0.22 + 0.28 * uGlowIntensity * (0.65 + 0.35 * shimmer)) * (0.92 + tex.r * 0.15);
        } else if (mode < 4.5) {
          float ndl = dot(N, L) * 0.46 + 0.40 + vMeta.x * 0.7;
          col = mix(uLeafShadow, uLeafMid, smoothstep(0.08, 0.52, ndl));
          col = mix(col, uLeafLight, smoothstep(0.56, 0.88, ndl));
          col = mix(col, mix(uLeafLight, uGlowColor, 0.32), smoothstep(0.50, 0.92, vLocalUv.y) * 0.36) * (0.88 + tex.r * 0.18);
        } else if (mode < 5.5) {
          vec3 base = mix(uLeafMid, uMossColor, 0.55 + 0.30 * vMeta.z);
          col = mix(uLeafShadow * 1.05, base, smoothstep(0.28, 0.90, tex.r));
        } else if (mode < 6.5) {
          col = mix(uLeafShadow * vec3(0.80, 0.94, 1.10), uLeafMid * 0.72, smoothstep(0.45, 0.96, tex.r));
        } else {
          float ndl = dot(N, L) * 0.46 + 0.38 + vMeta.x;
          col = mix(uLeafShadow, uLeafMid, smoothstep(0.08, 0.54, ndl));
          col = mix(col, uLeafLight, smoothstep(0.60, 0.90, ndl)) * (0.86 + tex.r * 0.20);
        }
        ${NIGHT_GLSL}
        applyTreeCutout(vWorldPos, col);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const particleMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float uWindStrength;
      uniform float uDensity;
      uniform float uCycle;
      attribute vec3 aOrigin;
      attribute vec4 aParam;
      attribute float aType;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vSeed;
      varying float vFacing;
      varying float vType;
      ${WIND_GLSL_VERTEX}
      mat3 rotXYZ(vec3 r) {
        float cx = cos(r.x), sx = sin(r.x);
        float cy = cos(r.y), sy = sin(r.y);
        float cz = cos(r.z), sz = sin(r.z);
        return mat3(cy * cz, -cy * sz, sy, sx * sy * cz + cx * sz, -sx * sy * sz + cx * cz, -sx * cy, -cx * sy * cz + sx * sz, cx * sy * sz + sx * cz, cx * cy);
      }
      void main() {
        vUv = uv;
        vSeed = aParam.z;
        vType = aType;
        if (aType < 1.5 && aParam.z > uDensity) { vAlpha = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        TreeWind w = evalTreeWind(modelMatrix);
        float rawT = uSimTime * max(0.05, uWindSpeed) + w.timeOffset - aParam.x;
        float localT = mod(mod(rawT, uCycle) + uCycle, uCycle);
        float age = localT / aParam.y;
        if (age < 0.0 || age > 1.0) { vAlpha = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vec2 perp = vec2(-w.localDir.y, w.localDir.x);
        if (aType < 0.5) {
          float windPush = (1.55 + aParam.z * 1.65) * (0.45 + 0.65 * uWindStrength) * (0.55 + 0.55 * w.gust);
          float glideFreq = 3.4 + aParam.z * 2.5;
          float loft = sin(min(age * 3.2, 3.14159)) * (0.40 + 0.26 * aParam.z) * clamp(uWindStrength, 0.3, 1.5);
          vec2 xzOff = w.localDir * (windPush * pow(age, 0.80) + sin(age * glideFreq + aParam.z * 12.0) * 0.42 * age) + perp * (cos(age * glideFreq * 0.9 + aParam.z * 9.0) * 0.48 * age + (aParam.z - 0.5) * 0.85 * age);
          vec3 center = aOrigin + vec3(xzOff.x, loft - (0.32 * age + 1.85 * age * age) * (0.85 + 0.3 * aParam.z) + sin(age * glideFreq * 1.5 + aParam.z * 6.0) * 0.14, xzOff.y);
          vAlpha = smoothstep(0.0, 0.08, age) * (1.0 - smoothstep(0.76, 1.0, age)) * smoothstep(0.05, 0.36, center.y);
          mat3 R = rotXYZ(vec3(age * (3.8 + aParam.z * 3.0) + aParam.z * 6.28, age * (2.8 + aParam.z * 2.0) + sin(age * glideFreq) * 0.85, sin(age * glideFreq + aParam.z * 4.0) * 1.15));
          vec3 nrm = normalize(R * normal);
          vFacing = abs(nrm.y) * 0.65 + (nrm.x * 0.5 + 0.5) * 0.35;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(center + R * (position * aParam.w), 1.0);
        } else if (aType < 1.5) {
          float sweep = (2.05 + aParam.z * 1.75) * (0.42 + 0.68 * uWindStrength) * (0.55 + 0.55 * w.gust);
          vec2 xzOff = w.localDir * (sweep * pow(age, 0.78) + sin(age * 8.0 + aParam.z * 10.0) * 0.24) + perp * (cos(age * 5.0 + aParam.z * 8.0) * 0.44 * age);
          vec3 pos = aOrigin + vec3(xzOff.x, sin(min(age * 3.14159, 3.14159)) * 0.34 - 1.15 * age * age + sin(age * 6.0 + aParam.z * 7.0) * 0.22, xzOff.y);
          vAlpha = smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(0.72, 1.0, age)) * smoothstep(0.06, 0.38, pos.y);
          mat3 R = rotXYZ(vec3(age * 6.5 + aParam.z * 6.28, age * 5.2 + aParam.z * 4.1, age * 8.0 + aParam.z * 3.3));
          vFacing = abs((R * vec3(0.0, 0.0, 1.0)).y);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos + R * (position * aParam.w), 1.0);
        } else if (aType < 2.5) {
          vAlpha = sin(age * 3.14159) * 0.30 * clamp(uWindStrength, 0.25, 1.5);
          vFacing = 0.5;
          vec2 driftXZ = w.localDir * (age * 1.55 * uWindStrength * (0.55 + 0.55 * w.gust));
          vec3 center = aOrigin + vec3(driftXZ.x, age * 0.08 - age * age * 0.22, driftXZ.y);
          float sc = aParam.w * (0.62 + age * 0.80);
          float ang = -0.16 + (aParam.z - 0.5) * 0.22;
          float c = cos(ang), s = sin(ang);
          vec4 mvCenter = modelViewMatrix * vec4(center, 1.0);
          mvCenter.xy += vec2(position.x * c - position.y * s, position.x * s + position.y * c) * sc * 0.45;
          gl_Position = projectionMatrix * mvCenter;
        } else {
          vec2 pushXZ = w.localDir * (0.62 * age * uWindStrength * (0.6 + 0.4 * w.gust));
          vec3 center = aOrigin + vec3(pushXZ.x, -1.85 * age * age, pushXZ.y);
          vAlpha = smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(0.72, 1.0, age)) * smoothstep(0.02, 0.18, center.y);
          vFacing = 1.0;
          vec3 velLocal = vec3(w.localDir.x * 0.62 * uWindStrength, -3.7 * max(age, 0.08), w.localDir.y * 0.62 * uWindStrength);
          vec2 velRaw = (modelViewMatrix * vec4(velLocal, 0.0)).xy;
          vec2 velView = length(velRaw) > 1e-4 ? normalize(velRaw) : vec2(0.0, -1.0);
          vec2 upAxis = -velView;
          vec2 rightAxis = vec2(upAxis.y, -upAxis.x);
          vec4 mv = modelViewMatrix * vec4(center, 1.0);
          mv.xy += (rightAxis * position.x + upAxis * position.y) * aParam.w * 0.35;
          gl_Position = projectionMatrix * mv;
        }
      }
    `,
    fragmentShader: `
      uniform sampler2D uAtlas;
      uniform vec3 uLeafLight;
      uniform vec3 uLeafMid;
      uniform vec3 uLeafShadow;
      uniform vec3 uGlowColor;
      uniform float uBgLightness;
      uniform float uNightMix;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vSeed;
      varying float vFacing;
      varying float vType;
      void main() {
        if (vAlpha <= 0.008) discard;
        if (vType < 0.5) {
          vec4 tex = texture2D(uAtlas, vUv);
          if (tex.a < 0.25) discard;
          vec3 col = mix(uLeafMid, uLeafLight, smoothstep(0.14, 0.74, vSeed * 0.45 + vFacing * 0.65));
          col = mix(uLeafShadow * 1.18, col, 0.42 + 0.58 * vFacing);
          col = mix(col, uGlowColor, pow(vFacing, 2.6) * 0.28) * (0.88 + tex.r * 0.24);
          ${NIGHT_GLSL}
          gl_FragColor = vec4(col, tex.a * vAlpha);
        } else if (vType < 1.5) {
          vec4 tex = texture2D(uAtlas, vUv);
          if (tex.a < 0.28) discard;
          vec3 col = mix(uLeafMid, uLeafLight, clamp(vSeed * 0.55 + vFacing * 0.55, 0.0, 1.0)) * (0.88 + tex.r * 0.2);
          ${NIGHT_GLSL}
          gl_FragColor = vec4(col, tex.a * vAlpha * 0.90);
        } else if (vType < 2.5) {
          vec4 tex = texture2D(uAtlas, vUv);
          vec3 darkCol = mix(uLeafLight, uGlowColor, 0.42 + 0.22 * vSeed);
          vec3 lightCol = mix(uLeafMid, uLeafLight, 0.45);
          vec3 col = mix(darkCol, lightCol, uBgLightness);
          ${NIGHT_GLSL}
          gl_FragColor = vec4(col, tex.a * vAlpha);
        } else {
          float dx = (vUv.x - 0.5) * 2.0;
          float head = exp(-(dx * dx * 5.2 + pow((vUv.y - 0.24) * 3.5, 2.0)));
          float tail = exp(-(dx * dx * 8.0 + pow((vUv.y - 0.54) * 1.8, 2.0))) * 0.52;
          float a = clamp((head + tail) * vAlpha * mix(0.74, 0.46, uBgLightness), 0.0, 0.84);
          if (a < 0.01) discard;
          vec3 darkCol = mix(vec3(0.86, 1.0, 0.94), uGlowColor, 0.30);
          vec3 lightCol = vec3(0.32, 0.62, 0.58);
          vec3 col = mix(darkCol, lightCol, uBgLightness);
          ${NIGHT_GLSL}
          gl_FragColor = vec4(col, a);
        }
      }
    `,
  });

  const ribbonMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float uCycle;
      attribute vec4 aExtra;
      varying vec2 vUv;
      varying vec2 vExtra;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying float vTreeGust;
      varying float vTreeTime;
      ${WIND_GLSL_VERTEX}
      void main() {
        vUv = uv;
        vExtra = aExtra.xy;
        TreeWind w = evalTreeWind(modelMatrix);
        vTreeGust = w.gust;
        float rawT = uSimTime * max(0.05, uWindSpeed) + w.timeOffset;
        vTreeTime = mod(mod(rawT, uCycle) + uCycle, uCycle);
        vec3 pos = position;
        if (aExtra.y < 0.5) {
          float wBase = 6.2831853 / uCycle;
          pos.y += sin(uv.x * 9.0 - vTreeTime * wBase * 6.0 + aExtra.x * 2.0) * 0.08;
        }
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uAtlas;
      uniform float uCycle;
      uniform float uGlowIntensity;
      uniform float uRibbonOpacity;
      uniform float uBgLightness;
      uniform float uNightMix;
      uniform vec3 uGlowColor;
      uniform vec3 uLeafLight;
      uniform vec3 uLeafMid;
      varying vec2 vUv;
      varying vec2 vExtra;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying float vTreeGust;
      varying float vTreeTime;
      float sampleWindBrush(float u, float v) {
        return texture2D(uAtlas, vec2(fract(u), (120.0 + clamp(v, 0.0, 1.0) * 128.0) / 512.0)).a;
      }
      void main() {
        float mode = vExtra.y;
        if (mode < 0.5) {
          float head = fract((vTreeTime / uCycle) * 4.0 - 0.52 - vExtra.x * 0.16);
          float dist = vUv.x - head;
          float packet = smoothstep(-0.62, -0.08, dist) * (1.0 - smoothstep(0.0, 0.20, dist));
          float brush = sampleWindBrush(vUv.x * 1.2 - (vTreeTime / uCycle) * 5.0, vUv.y);
          float envFade = pow(sin(vUv.x * 3.14159), 1.1) * sin(vUv.y * 3.14159);
          float bgScale = mix(0.82, 0.48, uBgLightness);
          float frontSoften = (abs(vExtra.x - 1.0) < 0.2) ? 0.58 : 1.0;
          float alpha = clamp(brush * packet * envFade * (0.20 + 0.80 * clamp(vTreeGust, 0.0, 1.2)) * bgScale * frontSoften * uRibbonOpacity, 0.0, 0.72);
          if (alpha < 0.01) discard;
          float core = smoothstep(0.45, 0.92, brush);
          vec3 darkBgCol = mix(mix(uLeafMid, uLeafLight, 0.55), uGlowColor, core * 0.65);
          vec3 lightBgCol = mix(uLeafMid, uLeafLight, 0.35 + core * 0.35);
          vec3 col = mix(darkBgCol, lightBgCol, uBgLightness);
          ${NIGHT_GLSL}
          gl_FragColor = vec4(col, alpha);
        } else if (mode < 1.5) {
          vec3 V = normalize(cameraPosition - vWorldPos);
          float viewFade = pow(abs(dot(normalize(vWorldNormal), V)), 1.4);
          float wBase = 6.2831853 / uCycle;
          float horiz = sin(vUv.x * 3.14159);
          float rays = 0.65 + 0.35 * sin(vUv.x * 15.70796 + vExtra.x * 1.4);
          float vert = smoothstep(0.0, 0.32, vUv.y) * (1.0 - smoothstep(0.58, 1.0, vUv.y));
          float pulse = 0.74 + 0.26 * sin(vTreeTime * wBase * 2.0 + vExtra.x * 2.1);
          float a = horiz * horiz * rays * vert * pulse * viewFade * 0.22 * (0.42 + 0.58 * uGlowIntensity) * (1.0 - uNightMix * 0.7);
          if (a < 0.004) discard;
          vec3 col = mix(uGlowColor, vec3(0.90, 0.82, 0.38), uBgLightness * 0.78);
          gl_FragColor = vec4(col, a);
        } else {
          float windowA = smoothstep(2.9, 4.0, vTreeTime) * (1.0 - smoothstep(6.6, 8.2, vTreeTime));
          if (windowA < 0.005) discard;
          float brush = sampleWindBrush(vUv.x * 1.2 - (vTreeTime / uCycle) * 4.0, vUv.y);
          float env = sin(vUv.x * 3.14159) * pow(sin(vUv.y * 3.14159), 1.2);
          float bgScale = mix(0.72, 0.48, uBgLightness);
          float a = clamp(brush * env * windowA * (0.45 + 0.55 * clamp(vTreeGust, 0.0, 1.2)) * bgScale * uRibbonOpacity, 0.0, 0.70);
          if (a < 0.01) discard;
          vec3 darkCol = mix(uLeafLight, uGlowColor, 0.52);
          vec3 lightCol = mix(uLeafMid, uLeafLight, 0.45);
          vec3 col = mix(darkCol, lightCol, uBgLightness);
          ${NIGHT_GLSL}
          gl_FragColor = vec4(col, a);
        }
      }
    `,
  });

  const moteMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    vertexShader: `
      uniform float uCycle;
      uniform float uWindStrength;
      uniform float uGlowIntensity;
      uniform float uPixelRatio;
      attribute vec3 aSeed;
      varying float vAlpha;
      ${WIND_GLSL_VERTEX}
      void main() {
        TreeWind w = evalTreeWind(modelMatrix);
        float tAnim = uSimTime * max(0.05, uWindSpeed) + w.seed;
        float wBase = 6.2831853 / uCycle;
        float harm = aSeed.y;
        vec3 p = position;
        vec2 driftXZ = w.localDir * (w.gust * 0.55 * uWindStrength * aSeed.z);
        p.x += sin(tAnim * wBase * harm + aSeed.x) * 0.22 + driftXZ.x;
        p.y += cos(tAnim * wBase * harm + aSeed.x) * 0.18;
        p.z += sin(tAnim * wBase * harm + aSeed.x * 1.3) * 0.18 + driftXZ.y;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float baseSize = (8.0 + 9.0 * aSeed.z) * (0.68 + 0.52 * uGlowIntensity) * uPixelRatio;
        gl_PointSize = clamp(baseSize / max(1.0, -mv.z) * 3.6, 1.4, 8.0);
        vAlpha = (0.38 + 0.62 * (0.5 + 0.5 * sin(tAnim * wBase * 3.0 + aSeed.x))) * (0.32 + 0.68 * uGlowIntensity);
      }
    `,
    fragmentShader: `
      uniform vec3 uGlowColor;
      uniform vec3 uLeafLight;
      uniform float uBgLightness;
      uniform float uNightMix;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float core = exp(-d * d * 7.5);
        float halo = exp(-d * d * 2.1) * 0.48;
        vec3 darkCol = mix(uGlowColor, vec3(1.0, 1.0, 0.92), core * 0.58);
        vec3 lightCol = mix(mix(uLeafLight, uGlowColor, 0.55), vec3(1.0, 0.99, 0.86), core * 0.78);
        vec3 col = mix(darkCol, lightCol, uBgLightness * (1.0 - uNightMix * 0.7));
        float bgAlpha = mix(0.84, 0.48, uBgLightness);
        gl_FragColor = vec4(col, clamp((core + halo) * vAlpha * bgAlpha, 0.0, 0.85));
      }
    `,
  });

  const opaqueDepthMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uWindStrength;
      attribute vec2 aLocalUv;
      attribute vec4 aMeta;
      varying vec2 vUv;
      ${WIND_GLSL_VERTEX}
      void main() {
        vUv = uv;
        TreeWind w = evalTreeWind(modelMatrix);
        vec3 p = position;
        float hNorm = clamp(p.y / 2.5, 0.0, 1.0);
        float bend = hNorm * hNorm * w.canopyBend * uWindStrength;
        float mode = aMeta.w;
        float bendScale = (mode < 0.5) ? 0.36 : (mode < 1.5) ? 0.42 : (mode > 6.5) ? 0.54 : 0.48;
        p.xz += w.localDir * (bend * bendScale);
        p.y -= abs(bend) * hNorm * 0.10;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      #include <packing>
      uniform sampler2D uAtlas;
      varying vec2 vUv;
      void main() {
        if (texture2D(uAtlas, vUv).a < 0.43) discard;
        gl_FragColor = packDepthToRGBA(gl_FragCoord.z);
      }
    `,
  });

  const materials = { opaqueMat, particleMat, ribbonMat, moteMat, opaqueDepthMat };
  const allMats = Object.values(materials);
  const wireMats = [opaqueMat, particleMat, ribbonMat, moteMat];

  const api = {
    paletteKey,
    materials,
    update({ time, windStrength, windSpeed, windDir, windVariation, swayLag, grainStrength, glowIntensity, ribbonOpacity, leafDensity, pixelRatio, lightDir, nightMix, cutoutCenter, cutoutEnabled, cutoutRadius, cutoutFeather }) {
      const p = getPalette(paletteKey);
      const ct = ((time % CYCLE_DURATION) + CYCLE_DURATION) % CYCLE_DURATION;
      const ctLag = (((ct - 0.22 * swayLag) % CYCLE_DURATION) + CYCLE_DURATION) % CYCLE_DURATION;
      const gust = evaluateGustEnvelope(ct);
      const stemBend = evaluateStemBend(ct);
      const canopyBend = evaluateStemBend(ctLag) * 1.16;
      const flutter = 0.16 + gust * 1.18 + Math.abs(canopyBend - stemBend) * 1.55;

      sharedUniforms.uTime.value = ct;
      sharedUniforms.uSimTime.value = time;
      sharedUniforms.uGust.value = gust;
      sharedUniforms.uBend.value = stemBend;
      sharedUniforms.uCanopyBend.value = canopyBend;
      sharedUniforms.uFlutter.value = flutter;
      sharedUniforms.uWindStrength.value = windStrength;
      sharedUniforms.uWindSpeed.value = windSpeed ?? 1.0;
      sharedUniforms.uWindVariation.value = windVariation ?? 1.0;
      sharedUniforms.uSwayLag.value = swayLag ?? 1.0;
      if (windDir) sharedUniforms.uWindDir.value.copy(windDir);
      if (cutoutCenter) sharedUniforms.uCutoutCenter.value.copy(cutoutCenter);
      sharedUniforms.uCutoutParams.value.set(
        cutoutEnabled ? 1.0 : 0.0,
        cutoutRadius ?? 0.68,
        cutoutFeather ?? 0.30,
        0.08,
      );
      sharedUniforms.uGrain.value = grainStrength;
      sharedUniforms.uGlowIntensity.value = glowIntensity;
      sharedUniforms.uRibbonOpacity.value = ribbonOpacity;
      sharedUniforms.uDensity.value = leafDensity;
      sharedUniforms.uNightMix.value = nightMix;
      if (pixelRatio) sharedUniforms.uPixelRatio.value = pixelRatio;
      if (lightDir) sharedUniforms.uLightDir.value.copy(lightDir);

      sharedUniforms.uLeafLight.value.set(p.leafLightColor);
      sharedUniforms.uLeafMid.value.set(p.leafMidColor);
      sharedUniforms.uLeafShadow.value.set(p.leafShadowColor);
      sharedUniforms.uMossColor.value.set(p.mossColor);
      sharedUniforms.uGlowColor.value.set(p.glowColor);
    },
    setWireframe(v) {
      for (const m of wireMats) m.wireframe = !!v;
    },
    dispose() {
      for (const m of allMats) m.dispose();
    },
  };
  matSetCache.set(paletteKey, api);
  return api;
}

export function createBushInstance(materialSet, quality = 'high') {
  const geos = getSharedBushGeometries(quality);
  const group = new THREE.Group();
  group.name = 'watercolor-bush';

  const fxGroup = new THREE.Group();
  fxGroup.name = 'fx';
  group.add(fxGroup);

  const m = materialSet.materials;

  const opaqueMesh = new THREE.Mesh(geos.opaqueGeo, m.opaqueMat);
  opaqueMesh.name = 'Batch01_OpaqueFoliage_8Layers';
  opaqueMesh.customDepthMaterial = m.opaqueDepthMat;
  opaqueMesh.castShadow = true;
  group.add(opaqueMesh);

  const particleMesh = new THREE.Mesh(geos.particleGeo, m.particleMat);
  particleMesh.name = 'Batch02_FallingParticles_4Layers';
  fxGroup.add(particleMesh);

  const ribbonMesh = new THREE.Mesh(geos.ribbonGeo, m.ribbonMat);
  ribbonMesh.name = 'Batch03_WindAndLightRibbons_3Layers';
  fxGroup.add(ribbonMesh);

  const motePoints = new THREE.Points(geos.moteGeo, m.moteMat);
  motePoints.name = 'Batch04_SunDappledMotes_1Layer';
  fxGroup.add(motePoints);

  function setMaterialSet(newSet) {
    const nm = newSet.materials;
    opaqueMesh.material = nm.opaqueMat;
    opaqueMesh.customDepthMaterial = nm.opaqueDepthMat;
    particleMesh.material = nm.particleMat;
    ribbonMesh.material = nm.ribbonMat;
    motePoints.material = nm.moteMat;
  }

  let currentQuality = quality === 'low' ? 'low' : quality === 'med' || quality === 'medium' ? 'medium' : 'high';
  function setQuality(q) {
    const qKey = q === 'low' ? 'low' : q === 'med' || q === 'medium' ? 'medium' : 'high';
    if (qKey === currentQuality) return;
    currentQuality = qKey;
    const ng = getSharedBushGeometries(qKey);
    opaqueMesh.geometry = ng.opaqueGeo;
    particleMesh.geometry = ng.particleGeo;
    ribbonMesh.geometry = ng.ribbonGeo;
    motePoints.geometry = ng.moteGeo;
  }

  function setLod(tier, baseQuality = quality) {
    setQuality(tier >= 1 ? 'low' : baseQuality);
  }

  return {
    type: 'bush',
    group,
    fxGroup,
    setMaterialSet,
    setQuality,
    setLod,
    setCastShadow(v) {
      opaqueMesh.castShadow = !!v;
    },
    setFxVisible(v) {
      fxGroup.visible = !!v;
    },
    dispose() {
      group.removeFromParent();
    },
  };
}
