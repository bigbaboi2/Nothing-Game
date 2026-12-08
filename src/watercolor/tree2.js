// Watercolor Tree 2 (v4) — ported from 00gamedevs.com/en/objects/watercolor-tree-v4/
// Adapted with shared geometry/POT-texture cache, shared per-palette ShaderMaterials,
// Distance VFX LOD (fxGroup), uBareness (desert trees), and uNightMix (day/night).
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

function configurePOTTexture(canvas, repeatS = false) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = repeatS ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function makeLeafClusterTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  const r2 = mulberry32(9088);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const s = size / 512;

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

  for (let i = 0; i < 64; i++) {
    const ang = r2() * Math.PI * 2;
    const dist = Math.sqrt(r2()) * 104 * s;
    const x = cx + Math.cos(ang) * dist;
    const y = cy + Math.sin(ang) * dist * 0.9;
    const len = (40 + r2() * 34) * s;
    drawPointedLeaf(x, y, len, len * (0.3 + r2() * 0.12), ang + (r2() - 0.5) * 1.05, 186 + r2() * 64 - (y - cy) * 0.2, 0.96);
  }
  const sprigGroups = 24;
  for (let g = 0; g < sprigGroups; g++) {
    const baseAng = (g / sprigGroups) * Math.PI * 2 + (r2() - 0.5) * 0.18;
    const baseDist = (98 + r2() * 68) * s;
    for (let k = -1; k <= 1; k++) {
      const ang = baseAng + k * (0.14 + r2() * 0.08);
      const dist = baseDist + (k === 0 ? 18 : 4) * s;
      const x = cx + Math.cos(ang) * dist;
      const y = cy + Math.sin(ang) * dist * 0.9;
      const len = (30 + r2() * 26) * s * (k === 0 ? 1.15 : 0.92);
      drawPointedLeaf(x, y, len, len * (0.22 + r2() * 0.09), ang + (r2() - 0.5) * 0.28, 196 + r2() * 56 - (y - cy) * 0.22, 0.98);
    }
  }
  const imgData = ctx.getImageData(0, 0, size, size);
  const d = imgData.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      if (d[idx + 3] === 0) continue;
      const g1 = Math.sin(x * 0.41 + y * 0.29) * Math.cos(x * 0.19 - y * 0.47);
      const g2 = Math.sin(x * 1.07 - y * 0.79);
      d[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + (g1 * 0.65 + g2 * 0.35) * 90)));
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return configurePOTTexture(canvas, false);
}

function makeSingleLeafTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const sc = size / 256;
  ctx.save();
  ctx.translate(size * 0.5, size * 0.5);
  ctx.scale(sc, sc);
  ctx.beginPath();
  ctx.moveTo(-104, 0);
  ctx.bezierCurveTo(-48, -78, 48, -68, 114, 0);
  ctx.bezierCurveTo(48, 68, -48, 78, -104, 0);
  ctx.closePath();
  const g = ctx.createLinearGradient(-98, -28, 108, 28);
  g.addColorStop(0, 'rgba(175,175,175,1)');
  g.addColorStop(0.52, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(195,195,195,1)');
  ctx.fillStyle = g;
  ctx.fill();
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
  return configurePOTTexture(canvas, false);
}

function makeWindBrushTexture() {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const r3 = mulberry32(8849);
  const spineG = ctx.createLinearGradient(0, 0, w, 0);
  spineG.addColorStop(0, 'rgba(255,255,255,0)');
  spineG.addColorStop(0.18, 'rgba(255,255,255,0.82)');
  spineG.addColorStop(0.65, 'rgba(255,255,255,0.92)');
  spineG.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.strokeStyle = spineG;
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(w * 0.04, h * 0.52);
  ctx.bezierCurveTo(w * 0.32, h * 0.34, w * 0.68, h * 0.68, w * 0.96, h * 0.48);
  ctx.stroke();
  for (let i = 0; i < 26; i++) {
    const xStart = r3() * w * 0.25;
    const segLen = w * (0.4 + r3() * 0.52);
    const yBase = h * (0.2 + r3() * 0.6);
    const yWave = (r3() - 0.5) * 28;
    const grad = ctx.createLinearGradient(xStart, 0, xStart + segLen, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.2, `rgba(255,255,255,${0.65 + r3() * 0.3})`);
    grad.addColorStop(0.72, `rgba(255,255,255,${0.7 + r3() * 0.28})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2 + r3() * 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(xStart, yBase);
    ctx.bezierCurveTo(xStart + segLen * 0.33, yBase + yWave, xStart + segLen * 0.66, yBase - yWave * 0.75, xStart + segLen, yBase + yWave * 0.2);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 18; i++) {
    const gx = r3() * w;
    const gy = h * (0.18 + r3() * 0.64);
    const rx = 4 + r3() * 11;
    const ry = 1.2 + r3() * 3.5;
    ctx.fillStyle = `rgba(0,0,0,${0.2 + r3() * 0.32})`;
    ctx.beginPath();
    ctx.ellipse(gx, gy, rx, ry, (r3() - 0.5) * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  return configurePOTTexture(canvas, true);
}

function makePigmentWispTexture() {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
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
    ctx.lineWidth = 9 + rw() * 20;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) * 0.5, y0 + dy * 1.2, x1, y0 + dy * 0.4);
    ctx.stroke();
  }
  return configurePOTTexture(canvas, false);
}

function mergeIndexedGeometries(list) {
  let totalVerts = 0;
  let totalIndices = 0;
  for (let i = 0; i < list.length; i++) {
    totalVerts += list[i].attributes.position.count;
    totalIndices += list[i].index.count;
  }
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const extra = new Float32Array(totalVerts * 4);
  const idx = totalVerts < 65535 ? new Uint16Array(totalIndices) : new Uint32Array(totalIndices);
  let vOff = 0;
  let iOff = 0;
  for (let g = 0; g < list.length; g++) {
    const geo = list[g];
    const count = geo.attributes.position.count;
    pos.set(geo.attributes.position.array, vOff * 3);
    norm.set(geo.attributes.normal.array, vOff * 3);
    uv.set(geo.attributes.uv.array, vOff * 2);
    if (geo.attributes.aExtra) extra.set(geo.attributes.aExtra.array, vOff * 4);
    const gIdx = geo.index.array;
    for (let k = 0; k < gIdx.length; k++) idx[iOff + k] = gIdx[k] + vOff;
    vOff += count;
    iOff += gIdx.length;
    geo.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  merged.setAttribute('aExtra', new THREE.BufferAttribute(extra, 4));
  merged.setIndex(new THREE.BufferAttribute(idx, 1));
  merged.computeBoundingSphere();
  return merged;
}

function buildSmoothBranch(points, rStart, rEnd, tubularSegs, radialSegs, branchId, capBase) {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const baseVerts = (tubularSegs + 1) * (radialSegs + 1);
  const vertCount = baseVerts + (capBase ? 1 : 0);
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const extras = new Float32Array(vertCount * 4);
  const indices = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, p);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    let radius = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.84));
    if (branchId === 0 && t < 0.22) {
      const flare = 1 - t / 0.22;
      radius += flare * flare * 0.088;
    }
    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const flute = branchId === 0 && t < 0.26 ? 1 + 0.085 * Math.sin(theta * 5 + t * 2.2) * Math.pow(1 - t / 0.26, 1.35) : 1;
      n.set(cosT * N.x + sinT * B.x, cosT * N.y + sinT * B.y, cosT * N.z + sinT * B.z).normalize();
      const idx = i * (radialSegs + 1) + j;
      positions[idx * 3 + 0] = p.x + radius * flute * n.x;
      positions[idx * 3 + 1] = p.y + radius * flute * n.y;
      positions[idx * 3 + 2] = p.z + radius * flute * n.z;
      normals[idx * 3 + 0] = n.x;
      normals[idx * 3 + 1] = n.y;
      normals[idx * 3 + 2] = n.z;
      uvs[idx * 2 + 0] = u;
      uvs[idx * 2 + 1] = t;
      extras[idx * 4 + 0] = t;
      extras[idx * 4 + 1] = branchId;
      extras[idx * 4 + 2] = radius;
      extras[idx * 4 + 3] = Math.hypot(p.x, p.z);
    }
  }
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const b = (i + 1) * (radialSegs + 1) + j;
      const c = (i + 1) * (radialSegs + 1) + (j + 1);
      const d = i * (radialSegs + 1) + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }
  if (capBase) {
    const capIdx = baseVerts;
    curve.getPointAt(0, p);
    positions[capIdx * 3 + 0] = p.x;
    positions[capIdx * 3 + 1] = p.y - 0.04;
    positions[capIdx * 3 + 2] = p.z;
    normals[capIdx * 3 + 1] = -1;
    uvs[capIdx * 2 + 0] = 0.5;
    uvs[capIdx * 2 + 1] = 0;
    extras[capIdx * 4 + 1] = branchId;
    for (let j = 0; j < radialSegs; j++) indices.push(capIdx, j, j + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aExtra', new THREE.BufferAttribute(extras, 4));
  geo.setIndex(indices);
  return geo;
}

function buildCrossedTuftGeo(size) {
  const p1 = new THREE.PlaneGeometry(size, size, 1, 1);
  const p2 = new THREE.PlaneGeometry(size, size, 1, 1);
  p2.rotateY(Math.PI * 0.5);
  p2.rotateX(0.28);
  return mergeIndexedGeometries([p1, p2]);
}

function buildVolumetricTuftGeo(size) {
  const p1 = new THREE.PlaneGeometry(size, size, 1, 1);
  const p2 = new THREE.PlaneGeometry(size, size, 1, 1);
  p2.rotateY(Math.PI * 0.5);
  p2.rotateX(0.28);
  const p3 = new THREE.PlaneGeometry(size * 0.92, size * 0.92, 1, 1);
  p3.rotateX(Math.PI * 0.46);
  return mergeIndexedGeometries([p1, p2, p3]);
}

function buildWindRibbon(pts, halfW, ribbonIdx) {
  const curve = new THREE.CatmullRomCurve3(pts);
  const segs = 34;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const nrm = new Float32Array((segs + 1) * 2 * 3);
  const uvs = new Float32Array((segs + 1) * 2 * 2);
  const extras = new Float32Array((segs + 1) * 2 * 4);
  const indices = [];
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
    const v0 = i * 2;
    const v1 = i * 2 + 1;
    pos[v0 * 3 + 0] = p.x + side.x * w * 0.35;
    pos[v0 * 3 + 1] = p.y + w;
    pos[v0 * 3 + 2] = p.z + side.z * w * 0.35;
    pos[v1 * 3 + 0] = p.x - side.x * w * 0.35;
    pos[v1 * 3 + 1] = p.y - w;
    pos[v1 * 3 + 2] = p.z - side.z * w * 0.35;
    nrm[v0 * 3 + 1] = 1;
    nrm[v1 * 3 + 1] = 1;
    uvs[v0 * 2 + 0] = t;
    uvs[v0 * 2 + 1] = 0;
    uvs[v1 * 2 + 0] = t;
    uvs[v1 * 2 + 1] = 1;
    extras[v0 * 4 + 0] = ribbonIdx;
    extras[v1 * 4 + 0] = ribbonIdx;
    if (i < segs) {
      indices.push(v0, v1, v0 + 2);
      indices.push(v1, v1 + 2, v0 + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aExtra', new THREE.BufferAttribute(extras, 4));
  geo.setIndex(indices);
  return geo;
}

function buildVortexWash(xBase, yTop, yBot, rad, turns, id) {
  const pts = [];
  const steps = 26;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = t * Math.PI * 2 * turns + id * 2.2;
    const r = rad * (0.45 + 0.68 * t);
    pts.push(new THREE.Vector3(xBase + t * 1.45 + Math.cos(ang) * r, THREE.MathUtils.lerp(yTop, yBot, t), Math.sin(ang) * r));
  }
  return buildWindRibbon(pts, 0.24, 10 + id);
}

function buildLightVeil(x, y, z, w, h, rotZ, veilId) {
  const g = new THREE.PlaneGeometry(w, h, 1, 1);
  g.rotateZ(rotZ);
  g.translate(x, y, z);
  const count = g.attributes.position.count;
  const extras = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) extras[i * 4 + 0] = veilId;
  g.setAttribute('aExtra', new THREE.BufferAttribute(extras, 4));
  return g;
}

function buildSideLightVeil(x, y, z, w, h, rotX, veilId) {
  const g = new THREE.PlaneGeometry(w, h, 1, 1);
  g.rotateY(Math.PI / 2);
  g.rotateX(rotX);
  g.translate(x, y, z);
  const count = g.attributes.position.count;
  const extras = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) extras[i * 4 + 0] = veilId;
  g.setAttribute('aExtra', new THREE.BufferAttribute(extras, 4));
  return g;
}

let sharedAssets = null;

export function getSharedTree2Assets() {
  if (sharedAssets) return sharedAssets;

  const rand = mulberry32(20261209);
  const leafClusterTex = makeLeafClusterTexture();
  const singleLeafTex = makeSingleLeafTexture();
  const windBrushTex = makeWindBrushTexture();
  const pigmentWispTex = makePigmentWispTexture();

  const trunkPoints = [
    new THREE.Vector3(-0.18, 0, 0.06),
    new THREE.Vector3(-0.04, 0.95, 0.14),
    new THREE.Vector3(0.24, 1.92, 0.06),
    new THREE.Vector3(0.28, 2.86, -0.08),
    new THREE.Vector3(0.06, 3.82, -0.04),
    new THREE.Vector3(-0.12, 4.72, 0.05),
  ];
  const mainTrunkCurve = new THREE.CatmullRomCurve3(trunkPoints);
  const tPt = (t) => mainTrunkCurve.getPointAt(t);

  const woodGeo = mergeIndexedGeometries([
    buildSmoothBranch(trunkPoints, 0.275, 0.075, 36, 14, 0, true),
    buildSmoothBranch([tPt(0.36), new THREE.Vector3(0.46, 2.32, 0.22), new THREE.Vector3(1.26, 2.7, 0.84), new THREE.Vector3(1.94, 2.98, 1.28)], 0.112, 0.048, 18, 10, 1, false),
    buildSmoothBranch([tPt(0.49), new THREE.Vector3(0.84, 2.86, -0.46), new THREE.Vector3(1.52, 3.28, -1.04), new THREE.Vector3(2.02, 3.52, -1.42)], 0.128, 0.045, 18, 10, 2, false),
    buildSmoothBranch([tPt(0.45), new THREE.Vector3(-0.36, 2.64, -0.5), new THREE.Vector3(-1.14, 2.98, -1.14), new THREE.Vector3(-1.68, 3.16, -1.56)], 0.13, 0.046, 18, 10, 3, false),
    buildSmoothBranch([tPt(0.52), new THREE.Vector3(-0.46, 2.92, 0.4), new THREE.Vector3(-1.34, 3.24, 0.86), new THREE.Vector3(-1.98, 3.42, 1.14)], 0.128, 0.046, 18, 10, 4, false),
    buildSmoothBranch([tPt(0.62), new THREE.Vector3(0.16, 3.44, 0.66), new THREE.Vector3(0.08, 3.74, 1.42), new THREE.Vector3(0.02, 3.88, 1.92)], 0.114, 0.04, 16, 8, 5, false),
    buildSmoothBranch([tPt(0.67), new THREE.Vector3(0.1, 3.68, -0.72), new THREE.Vector3(0.02, 3.98, -1.46), new THREE.Vector3(-0.04, 4.12, -1.94)], 0.11, 0.038, 16, 8, 6, false),
    buildSmoothBranch([new THREE.Vector3(0.08, 3.74, -0.04), new THREE.Vector3(0.68, 4.18, 0.18), new THREE.Vector3(1.22, 4.46, 0.34)], 0.105, 0.034, 12, 8, 7, false),
    buildSmoothBranch([new THREE.Vector3(0.02, 3.88, -0.02), new THREE.Vector3(-0.64, 4.28, -0.22), new THREE.Vector3(-1.18, 4.52, -0.36)], 0.102, 0.032, 12, 8, 8, false),
    buildSmoothBranch([new THREE.Vector3(1.42, 2.74, 0.96), new THREE.Vector3(1.88, 3.06, 1.24), new THREE.Vector3(2.18, 3.22, 1.42)], 0.044, 0.015, 6, 5, 10, false),
    buildSmoothBranch([new THREE.Vector3(1.56, 3.28, -1.06), new THREE.Vector3(1.98, 3.58, -1.36), new THREE.Vector3(2.26, 3.74, -1.56)], 0.042, 0.014, 6, 5, 11, false),
    buildSmoothBranch([new THREE.Vector3(-1.18, 2.98, -1.16), new THREE.Vector3(-1.62, 3.22, -1.48), new THREE.Vector3(-1.92, 3.38, -1.68)], 0.042, 0.014, 6, 5, 12, false),
    buildSmoothBranch([new THREE.Vector3(-1.38, 3.24, 0.88), new THREE.Vector3(-1.86, 3.48, 1.12), new THREE.Vector3(-2.18, 3.62, 1.26)], 0.044, 0.015, 6, 5, 13, false),
    buildSmoothBranch([new THREE.Vector3(0.08, 3.74, 1.44), new THREE.Vector3(0.18, 3.96, 1.88), new THREE.Vector3(0.22, 4.1, 2.12)], 0.038, 0.013, 6, 5, 14, false),
    buildSmoothBranch([new THREE.Vector3(0.02, 3.98, -1.48), new THREE.Vector3(-0.08, 4.18, -1.92), new THREE.Vector3(-0.14, 4.3, -2.14)], 0.038, 0.013, 6, 5, 15, false),
    buildSmoothBranch([new THREE.Vector3(0.84, 4.26, 0.22), new THREE.Vector3(1.24, 4.56, 0.36), new THREE.Vector3(1.52, 4.74, 0.44)], 0.038, 0.013, 6, 5, 16, false),
    buildSmoothBranch([new THREE.Vector3(-0.82, 4.34, -0.26), new THREE.Vector3(-1.2, 4.62, -0.4), new THREE.Vector3(-1.46, 4.8, -0.48)], 0.038, 0.013, 6, 5, 17, false),
    buildSmoothBranch([new THREE.Vector3(-0.08, 4.54, 0.04), new THREE.Vector3(0.24, 4.96, -0.24), new THREE.Vector3(0.42, 5.22, -0.38)], 0.04, 0.013, 6, 5, 18, false),
    buildSmoothBranch([new THREE.Vector3(-0.12, 4.64, 0.05), new THREE.Vector3(-0.42, 5.02, 0.28), new THREE.Vector3(-0.62, 5.26, 0.42)], 0.038, 0.013, 6, 5, 19, false),
  ]);

  const canopyClusters = [
    { center: new THREE.Vector3(-0.06, 5.18, 0.04), radii: new THREE.Vector3(1.52, 0.88, 1.46), shadeBias: 0.24, phase: 0, innerCount: 44, outerCount: 90 },
    { center: new THREE.Vector3(2.04, 3.16, 1.34), radii: new THREE.Vector3(1.36, 0.74, 1.24), shadeBias: 0.18, phase: 0.7, innerCount: 34, outerCount: 72 },
    { center: new THREE.Vector3(2.08, 3.74, -1.42), radii: new THREE.Vector3(1.32, 0.74, 1.28), shadeBias: -0.14, phase: 1.4, innerCount: 32, outerCount: 68 },
    { center: new THREE.Vector3(-1.76, 3.26, -1.58), radii: new THREE.Vector3(1.36, 0.78, 1.3), shadeBias: -0.42, phase: 2.1, innerCount: 34, outerCount: 70 },
    { center: new THREE.Vector3(-2.06, 3.58, 1.18), radii: new THREE.Vector3(1.38, 0.74, 1.26), shadeBias: 0.1, phase: 2.8, innerCount: 34, outerCount: 72 },
    { center: new THREE.Vector3(0.06, 4.02, 1.88), radii: new THREE.Vector3(1.26, 0.68, 1.16), shadeBias: 0.16, phase: 3.5, innerCount: 28, outerCount: 62 },
    { center: new THREE.Vector3(-0.04, 4.24, -1.88), radii: new THREE.Vector3(1.28, 0.72, 1.18), shadeBias: -0.22, phase: 4.2, innerCount: 28, outerCount: 62 },
    { center: new THREE.Vector3(1.34, 4.62, 0.34), radii: new THREE.Vector3(1.18, 0.66, 1.12), shadeBias: 0.2, phase: 4.9, innerCount: 26, outerCount: 56 },
    { center: new THREE.Vector3(-1.26, 4.68, -0.36), radii: new THREE.Vector3(1.16, 0.66, 1.12), shadeBias: 0.04, phase: 5.6, innerCount: 26, outerCount: 56 },
  ];

  const dummy = new THREE.Object3D();
  const tmpDir = new THREE.Vector3();
  const tmpPos = new THREE.Vector3();
  const cullSphere = new THREE.Sphere(new THREE.Vector3(0.15, 3, 0), 5.8);

  const innerCardGeo = buildCrossedTuftGeo(0.88);
  let totalInnerCards = 0;
  for (let c = 0; c < canopyClusters.length; c++) totalInnerCards += canopyClusters[c].innerCount;
  const innerMatrices = new Float32Array(totalInnerCards * 16);
  const innerNormAttr = new Float32Array(totalInnerCards * 3);
  const innerMetaAttr = new Float32Array(totalInnerCards * 4);
  let innerIdx = 0;
  for (let c = 0; c < canopyClusters.length; c++) {
    const cl = canopyClusters[c];
    for (let i = 0; i < cl.innerCount; i++) {
      const u = (i + 0.5) / cl.innerCount;
      const phi = Math.acos(1 - 2 * u);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i + (rand() - 0.5) * 0.7;
      const rIn = 0.14 + Math.sqrt(rand()) * 0.5;
      tmpDir.set(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)).normalize();
      tmpPos.set(cl.center.x + tmpDir.x * cl.radii.x * rIn, cl.center.y + tmpDir.y * cl.radii.y * rIn, cl.center.z + tmpDir.z * cl.radii.z * rIn);
      dummy.position.copy(tmpPos);
      dummy.rotation.set((rand() - 0.5) * Math.PI, rand() * Math.PI * 2, (rand() - 0.5) * Math.PI);
      const sc = (0.78 + rand() * 0.38) * (cl.radii.x / 1.26);
      dummy.scale.set(sc, sc * (0.86 + rand() * 0.22), sc);
      dummy.updateMatrix();
      innerMatrices.set(dummy.matrix.elements, innerIdx * 16);
      const softN = tmpDir.clone().add(new THREE.Vector3(0.05, 0.18, 0.05)).normalize();
      innerNormAttr[innerIdx * 3 + 0] = softN.x;
      innerNormAttr[innerIdx * 3 + 1] = softN.y;
      innerNormAttr[innerIdx * 3 + 2] = softN.z;
      innerMetaAttr[innerIdx * 4 + 0] = cl.shadeBias;
      innerMetaAttr[innerIdx * 4 + 1] = cl.phase + rand() * 1.4;
      innerMetaAttr[innerIdx * 4 + 2] = (rand() - 0.5) * 2;
      innerMetaAttr[innerIdx * 4 + 3] = rand();
      innerIdx++;
    }
  }
  innerCardGeo.setAttribute('aClusterNormal', new THREE.InstancedBufferAttribute(innerNormAttr, 3));
  innerCardGeo.setAttribute('aCardMeta', new THREE.InstancedBufferAttribute(innerMetaAttr, 4));
  innerCardGeo.boundingSphere = cullSphere.clone();

  const leafCardGeo = buildVolumetricTuftGeo(0.8);
  let totalLeafCards = 0;
  for (let c = 0; c < canopyClusters.length; c++) totalLeafCards += canopyClusters[c].outerCount;
  const outerMatrices = new Float32Array(totalLeafCards * 16);
  const cardNormalAttr = new Float32Array(totalLeafCards * 3);
  const cardMetaAttr = new Float32Array(totalLeafCards * 4);
  let cardIdx = 0;
  for (let c = 0; c < canopyClusters.length; c++) {
    const cl = canopyClusters[c];
    for (let i = 0; i < cl.outerCount; i++) {
      const u = (i + 0.5) / cl.outerCount;
      const phi = Math.acos(1 - 2 * u);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i + (rand() - 0.5) * 0.5;
      const rShell = 0.62 + rand() * 0.38;
      let dy = Math.cos(phi);
      if (dy < 0) dy *= 0.72;
      tmpDir.set(Math.sin(phi) * Math.cos(theta), dy, Math.sin(phi) * Math.sin(theta)).normalize();
      tmpPos.set(cl.center.x + tmpDir.x * cl.radii.x * rShell, cl.center.y + tmpDir.y * cl.radii.y * rShell, cl.center.z + tmpDir.z * cl.radii.z * rShell);
      dummy.position.copy(tmpPos);
      dummy.lookAt(tmpPos.x + tmpDir.x, tmpPos.y + tmpDir.y * 0.85 + 0.15, tmpPos.z + tmpDir.z);
      dummy.rotateZ(rand() * Math.PI * 2);
      const sc = (0.72 + rand() * 0.4) * (cl.radii.x / 1.26);
      dummy.scale.set(sc, sc * (0.88 + rand() * 0.22), sc);
      dummy.updateMatrix();
      outerMatrices.set(dummy.matrix.elements, cardIdx * 16);
      const softN = tmpDir.clone().add(new THREE.Vector3(0.08, 0.16, 0.08)).normalize();
      cardNormalAttr[cardIdx * 3 + 0] = softN.x;
      cardNormalAttr[cardIdx * 3 + 1] = softN.y;
      cardNormalAttr[cardIdx * 3 + 2] = softN.z;
      cardMetaAttr[cardIdx * 4 + 0] = cl.shadeBias;
      cardMetaAttr[cardIdx * 4 + 1] = cl.phase + rand() * 1.4;
      cardMetaAttr[cardIdx * 4 + 2] = (rand() - 0.5) * 2;
      cardMetaAttr[cardIdx * 4 + 3] = rand();
      cardIdx++;
    }
  }
  leafCardGeo.setAttribute('aClusterNormal', new THREE.InstancedBufferAttribute(cardNormalAttr, 3));
  leafCardGeo.setAttribute('aCardMeta', new THREE.InstancedBufferAttribute(cardMetaAttr, 4));
  leafCardGeo.boundingSphere = cullSphere.clone();

  const sunlitCount = 68;
  const sunlitGeo = new THREE.PlaneGeometry(0.62, 0.62, 1, 1);
  const sunlitMatrices = new Float32Array(sunlitCount * 16);
  const sunlitMeta = new Float32Array(sunlitCount * 4);
  const litClusters = [0, 1, 4, 5, 7, 8];
  for (let i = 0; i < sunlitCount; i++) {
    const cl = canopyClusters[litClusters[i % litClusters.length]];
    tmpDir.set((rand() - 0.32) * 0.9, 0.62 + rand() * 0.38, (rand() - 0.45) * 0.9).normalize();
    tmpPos.set(cl.center.x + tmpDir.x * cl.radii.x * (0.82 + rand() * 0.15), cl.center.y + tmpDir.y * cl.radii.y * (0.84 + rand() * 0.14), cl.center.z + tmpDir.z * cl.radii.z * (0.8 + rand() * 0.14));
    dummy.position.copy(tmpPos);
    dummy.lookAt(tmpPos.x + tmpDir.x, tmpPos.y + tmpDir.y, tmpPos.z + tmpDir.z);
    dummy.rotateZ(rand() * Math.PI * 2);
    const sc = 0.5 + rand() * 0.34;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    sunlitMatrices.set(dummy.matrix.elements, i * 16);
    sunlitMeta[i * 4 + 0] = rand() * 6.28318;
    sunlitMeta[i * 4 + 1] = rand();
  }
  sunlitGeo.setAttribute('aSunMeta', new THREE.InstancedBufferAttribute(sunlitMeta, 4));
  sunlitGeo.boundingSphere = cullSphere.clone();

  const sproutAnchors = [
    [0.54, 2.4, 0.28, 0.4, 0.35, 0.95],
    [0.58, 2.46, 0.32, 1.1, 0.55, 0.78],
    [0.5, 2.38, 0.24, -0.3, 0.48, 0.72],
    [-0.38, 2.94, 0.34, -2.4, 0.32, 0.92],
    [-0.44, 3, 0.38, -1.8, 0.55, 0.75],
    [-0.32, 2.9, 0.3, -2.9, 0.44, 0.7],
    [0.72, 2.84, -0.36, 2.1, 0.36, 0.88],
    [0.78, 2.9, -0.4, 1.5, 0.52, 0.72],
    [-0.3, 2.66, -0.42, -0.9, 0.38, 0.86],
    [-0.36, 2.72, -0.46, -1.5, 0.56, 0.7],
    [0.18, 3.4, 0.56, 0.2, 0.4, 0.85],
    [0.14, 3.46, 0.62, -0.5, 0.58, 0.72],
  ];
  const bouquetCount = 78;
  const totalSingleLeafCount = sproutAnchors.length + 234;
  const fringeGeo = new THREE.PlaneGeometry(0.24, 0.14, 1, 1);
  const fringeMatrices = new Float32Array(totalSingleLeafCount * 16);
  const fringeNorm = new Float32Array(totalSingleLeafCount * 3);
  const fringeMeta = new Float32Array(totalSingleLeafCount * 4);
  let fIdx = 0;
  for (let i = 0; i < sproutAnchors.length; i++) {
    const [x, y, z, yaw, pitch, sc] = sproutAnchors[i];
    dummy.position.set(x, y, z);
    dummy.rotation.set(pitch, yaw, (rand() - 0.5) * 0.4);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    fringeMatrices.set(dummy.matrix.elements, fIdx * 16);
    fringeNorm[fIdx * 3 + 0] = 0.35;
    fringeNorm[fIdx * 3 + 1] = 0.85;
    fringeNorm[fIdx * 3 + 2] = 0.38;
    fringeMeta[fIdx * 4 + 0] = 0.1;
    fringeMeta[fIdx * 4 + 1] = rand() * 6.28;
    fringeMeta[fIdx * 4 + 2] = rand();
    fringeMeta[fIdx * 4 + 3] = 1;
    fIdx++;
  }
  for (let b = 0; b < bouquetCount; b++) {
    const cl = canopyClusters[b % canopyClusters.length];
    const u = rand();
    const phi = Math.acos(1 - 2 * u);
    const theta = rand() * Math.PI * 2;
    let dy = Math.cos(phi);
    if (dy < 0) dy *= 0.72;
    tmpDir.set(Math.sin(phi) * Math.cos(theta), dy, Math.sin(phi) * Math.sin(theta)).normalize();
    const rBase = 0.94 + rand() * 0.14;
    const bx = cl.center.x + tmpDir.x * cl.radii.x * rBase;
    const by = cl.center.y + tmpDir.y * cl.radii.y * rBase;
    const bz = cl.center.z + tmpDir.z * cl.radii.z * rBase;
    const bPhase = cl.phase + rand() * 6.28318;
    const softN = tmpDir.clone().add(new THREE.Vector3(0.08, 0.18, 0.08)).normalize();
    for (let k = -1; k <= 1; k++) {
      const spread = k * 0.12;
      tmpPos.set(bx + tmpDir.x * (k === 0 ? 0.08 : 0) - tmpDir.y * spread, by + tmpDir.y * (k === 0 ? 0.08 : 0) + tmpDir.x * spread, bz + (rand() - 0.5) * 0.08);
      dummy.position.copy(tmpPos);
      dummy.lookAt(tmpPos.x + tmpDir.x, tmpPos.y + tmpDir.y, tmpPos.z + tmpDir.z);
      dummy.rotateZ(Math.atan2(tmpDir.y, tmpDir.x) + k * 0.35 + (rand() - 0.5) * 0.25);
      const sc = (0.72 + rand() * 0.48) * (k === 0 ? 1.12 : 0.92);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      fringeMatrices.set(dummy.matrix.elements, fIdx * 16);
      fringeNorm[fIdx * 3 + 0] = softN.x;
      fringeNorm[fIdx * 3 + 1] = softN.y;
      fringeNorm[fIdx * 3 + 2] = softN.z;
      fringeMeta[fIdx * 4 + 0] = cl.shadeBias;
      fringeMeta[fIdx * 4 + 1] = bPhase;
      fringeMeta[fIdx * 4 + 2] = rand();
      fringeMeta[fIdx * 4 + 3] = 0;
      fIdx++;
    }
  }
  fringeGeo.setAttribute('aClusterNormal', new THREE.InstancedBufferAttribute(fringeNorm, 3));
  fringeGeo.setAttribute('aCardMeta', new THREE.InstancedBufferAttribute(fringeMeta, 4));
  fringeGeo.boundingSphere = cullSphere.clone();

  const heroLeafCount = 124;
  const microCount = 100;
  const totalFallingCount = heroLeafCount + microCount;
  const fallingGeo = new THREE.PlaneGeometry(0.4, 0.25, 2, 1);
  const flPos = fallingGeo.attributes.position;
  for (let i = 0; i < flPos.count; i++) {
    const x = flPos.getX(i);
    const y = flPos.getY(i);
    flPos.setZ(i, Math.sin(x * 7.8) * 0.032 + Math.abs(y) * 0.2);
  }
  fallingGeo.computeVertexNormals();
  const fallingOrigin = new Float32Array(totalFallingCount * 4);
  const fallingParam = new Float32Array(totalFallingCount * 4);
  for (let i = 0; i < heroLeafCount; i++) {
    const cl = canopyClusters[i % canopyClusters.length];
    const ang = rand() * Math.PI * 2;
    const elev = (rand() - 0.5) * 1;
    fallingOrigin[i * 4 + 0] = cl.center.x + Math.cos(ang) * cl.radii.x * (0.45 + rand() * 0.45);
    fallingOrigin[i * 4 + 1] = cl.center.y + elev * cl.radii.y * 0.65;
    fallingOrigin[i * 4 + 2] = cl.center.z + Math.sin(ang) * cl.radii.z * (0.45 + rand() * 0.45);
    fallingOrigin[i * 4 + 3] = 0;
    const isEarlyGust = i < 40;
    const isAmbient = i >= 40 && i < 58;
    fallingParam[i * 4 + 0] = isEarlyGust ? 0.7 + rand() * 1.35 : isAmbient ? rand() * 9.4 : 1.85 + Math.pow(rand(), 1.15) * 3.1;
    fallingParam[i * 4 + 1] = 2.9 + rand() * 1.9;
    fallingParam[i * 4 + 2] = rand();
    const tier = i % 20;
    fallingParam[i * 4 + 3] = tier < 4 ? 1.2 + rand() * 0.3 : tier < 14 ? 0.82 + rand() * 0.28 : 0.56 + rand() * 0.2;
  }
  for (let j = 0; j < microCount; j++) {
    const i = heroLeafCount + j;
    const cl = canopyClusters[j % canopyClusters.length];
    const a = rand() * Math.PI * 2;
    fallingOrigin[i * 4 + 0] = cl.center.x + Math.cos(a) * cl.radii.x * 0.8;
    fallingOrigin[i * 4 + 1] = cl.center.y + (rand() - 0.5) * cl.radii.y;
    fallingOrigin[i * 4 + 2] = cl.center.z + Math.sin(a) * cl.radii.z * 0.8;
    fallingOrigin[i * 4 + 3] = 1;
    fallingParam[i * 4 + 0] = j < 32 ? 0.95 + rand() * 1.35 : 1.85 + rand() * 3.4;
    fallingParam[i * 4 + 1] = 2 + rand() * 1.6;
    fallingParam[i * 4 + 2] = rand();
    fallingParam[i * 4 + 3] = (0.65 + rand() * 0.68) * 0.48;
  }
  fallingGeo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(fallingOrigin, 4));
  fallingGeo.setAttribute('aParam', new THREE.InstancedBufferAttribute(fallingParam, 4));
  fallingGeo.boundingSphere = cullSphere.clone();

  const windAllGeo = mergeIndexedGeometries([
    buildWindRibbon([new THREE.Vector3(-3.6, 4.4, 0.85), new THREE.Vector3(-1.5, 5.65, 1.85), new THREE.Vector3(0.75, 5.95, 1.35), new THREE.Vector3(2.85, 4.75, 0.45), new THREE.Vector3(4.15, 3.45, -0.55)], 0.34, 0),
    buildWindRibbon([new THREE.Vector3(-3.4, 2.95, -0.45), new THREE.Vector3(-1.3, 2.25, 1.55), new THREE.Vector3(1.15, 2.35, 1.85), new THREE.Vector3(3.15, 2.65, 0.95), new THREE.Vector3(4.25, 1.85, -0.35)], 0.3, 1),
    buildWindRibbon([new THREE.Vector3(-2.7, 5.45, -1.35), new THREE.Vector3(-0.2, 6.05, -0.45), new THREE.Vector3(2.1, 5.25, -0.95), new THREE.Vector3(3.8, 4.05, -1.45)], 0.26, 2),
    buildVortexWash(1.25, 2.85, 0.65, 0.6, 1.15, 0),
    buildVortexWash(-0.25, 2.65, 0.55, 0.64, 1.05, 1),
  ]);

  const puffCount = 24;
  const puffGeo = new THREE.PlaneGeometry(1.5, 0.8);
  const puffOrigin = new Float32Array(puffCount * 3);
  const puffParam = new Float32Array(puffCount * 4);
  for (let i = 0; i < puffCount; i++) {
    const cl = canopyClusters[i % canopyClusters.length];
    puffOrigin[i * 3 + 0] = cl.center.x + (0.25 + rand() * 0.7) * cl.radii.x;
    puffOrigin[i * 3 + 1] = cl.center.y + (rand() - 0.5) * cl.radii.y * 0.8;
    puffOrigin[i * 3 + 2] = cl.center.z + (rand() - 0.5) * cl.radii.z * 0.5;
    puffParam[i * 4 + 0] = 1.75 + rand() * 2.2;
    puffParam[i * 4 + 1] = 1.9 + rand() * 1.2;
    puffParam[i * 4 + 2] = rand();
    puffParam[i * 4 + 3] = 0.7 + rand() * 0.58;
  }
  puffGeo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(puffOrigin, 3));
  puffGeo.setAttribute('aParam', new THREE.InstancedBufferAttribute(puffParam, 4));
  puffGeo.boundingSphere = cullSphere.clone();

  const moteCount = 88;
  const motePos = new Float32Array(moteCount * 3);
  const moteSeed = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    const cl = canopyClusters[i % canopyClusters.length];
    motePos[i * 3 + 0] = cl.center.x + (rand() - 0.5) * cl.radii.x * 2.3;
    motePos[i * 3 + 1] = Math.max(0.85, cl.center.y + (rand() - 0.5) * cl.radii.y * 2.2);
    motePos[i * 3 + 2] = cl.center.z + (rand() - 0.5) * cl.radii.z * 2.3;
    moteSeed[i * 3 + 0] = rand() * 6.28318;
    moteSeed[i * 3 + 1] = 1 + Math.floor(rand() * 2);
    moteSeed[i * 3 + 2] = rand();
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(moteSeed, 3));
  moteGeo.boundingSphere = cullSphere.clone();

  const veilGeo = mergeIndexedGeometries([
    buildLightVeil(0.75, 4.1, 0.95, 1.2, 4.2, -0.52, 0),
    buildLightVeil(1.65, 3.35, 0.65, 1, 3.6, -0.54, 1),
    buildLightVeil(-0.85, 3.85, 0.95, 1, 3.8, -0.48, 2),
    buildSideLightVeil(0.7, 3.95, 0.55, 1.15, 4, 0.48, 3),
    buildSideLightVeil(-0.75, 3.65, -0.65, 1, 3.7, 0.44, 4),
  ]);

  const dewCount = 28;
  const dewGeo = new THREE.PlaneGeometry(0.044, 0.16, 1, 1);
  const dewOrigin = new Float32Array(dewCount * 3);
  const dewParam = new Float32Array(dewCount * 4);
  for (let i = 0; i < dewCount; i++) {
    const cl = canopyClusters[i % canopyClusters.length];
    dewOrigin[i * 3 + 0] = cl.center.x + (rand() - 0.5) * cl.radii.x * 1.3;
    dewOrigin[i * 3 + 1] = cl.center.y - cl.radii.y * (0.35 + rand() * 0.45);
    dewOrigin[i * 3 + 2] = cl.center.z + (rand() - 0.5) * cl.radii.z * 1.3;
    dewParam[i * 4 + 0] = 2.05 + rand() * 1.35;
    dewParam[i * 4 + 1] = 0.78 + rand() * 0.4;
    dewParam[i * 4 + 2] = rand();
    dewParam[i * 4 + 3] = 0.78 + rand() * 0.48;
  }
  dewGeo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(dewOrigin, 3));
  dewGeo.setAttribute('aParam', new THREE.InstancedBufferAttribute(dewParam, 4));
  dewGeo.boundingSphere = cullSphere.clone();

  sharedAssets = {
    textures: { leafClusterTex, singleLeafTex, windBrushTex, pigmentWispTex },
    woodGeo,
    innerCardGeo,
    innerMatrices,
    totalInnerCards,
    leafCardGeo,
    outerMatrices,
    totalLeafCards,
    sunlitGeo,
    sunlitMatrices,
    sunlitCount,
    fringeGeo,
    fringeMatrices,
    totalSingleLeafCount,
    fallingGeo,
    totalFallingCount,
    windAllGeo,
    puffGeo,
    puffCount,
    moteGeo,
    veilGeo,
    dewGeo,
    dewCount,
  };
  return sharedAssets;
}

const CYCLE_DURATION = 10;

function evaluateGustEnvelope(t) {
  return THREE.MathUtils.smoothstep(t, 1.4, 2.75) * (1 - THREE.MathUtils.smoothstep(t, 4.1, 6.8));
}

function evaluateTrunkBend(t) {
  const ambient = Math.sin((t / CYCLE_DURATION) * Math.PI * 2) * 0.1;
  const gust = evaluateGustEnvelope(t);
  const rebound =
    Math.exp(-Math.max(0, t - 5.1) * 1.15) *
    Math.sin(Math.max(0, t - 5.1) * 3.8) *
    THREE.MathUtils.smoothstep(t, 5.1, 5.5) *
    (1 - THREE.MathUtils.smoothstep(t, 8.5, 9.8)) *
    -0.38;
  return ambient + gust * 1.18 + rebound;
}

function evaluateBoughDroop(t) {
  const gust = evaluateGustEnvelope(t);
  const springUp =
    Math.exp(-Math.max(0, t - 4.9) * 1.2) *
    Math.sin(Math.max(0, t - 4.9) * 4.2) *
    THREE.MathUtils.smoothstep(t, 4.9, 5.3) *
    (1 - THREE.MathUtils.smoothstep(t, 8.6, 9.8)) *
    -0.45;
  return gust * 0.95 + springUp;
}

const NIGHT_GLSL = `
  col = mix(col, col * vec3(0.16, 0.24, 0.42), uNightMix * 0.90);
`;

const matSetCache = new Map();

export function getTree2MaterialSet(paletteKey) {
  if (matSetCache.has(paletteKey)) return matSetCache.get(paletteKey);

  const shared = getSharedTree2Assets();
  const pal = getPalette(paletteKey);

  const sharedUniforms = {
    uTime: { value: 3.1 },
    uSimTime: { value: 3.1 },
    uCycle: { value: CYCLE_DURATION },
    uGust: { value: 0 },
    uBend: { value: 0 },
    uCanopyBend: { value: 0 },
    uBoughDroop: { value: 0 },
    uFlutter: { value: 0.2 },
    uWindStrength: { value: 1 },
    uWindSpeed: { value: 1 },
    uWindVariation: { value: 1 },
    uSwayLag: { value: 1 },
    uWindDir: { value: new THREE.Vector2(0.927, 0.375) },
    uGrain: { value: 0.8 },
    uGlowIntensity: { value: 0.52 },
    uRibbonOpacity: { value: 1 },
    uBgLightness: { value: 1.0 },
    uDensity: { value: 1.0 },
    uBareness: { value: pal.bareness || 0 },
    uNightMix: { value: 0 },
    uCutoutCenter: { value: new THREE.Vector3() },
    uCutoutParams: { value: new THREE.Vector4(1.0, 0.68, 0.30, 0.08) },
    uLightDir: { value: new THREE.Vector3(0.64, 0.7, 0.34).normalize() },
    uLeafLight: { value: new THREE.Color(pal.leafLightColor) },
    uLeafMid: { value: new THREE.Color(pal.leafMidColor) },
    uLeafShadow: { value: new THREE.Color(pal.leafShadowColor) },
    uBarkColor: { value: new THREE.Color(pal.barkColor) },
    uBarkWhite: { value: new THREE.Color(pal.barkWhiteColor) },
    uMossColor: { value: new THREE.Color(pal.mossColor) },
    uGlowColor: { value: new THREE.Color(pal.glowColor) },
  };

  const woodMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    side: THREE.FrontSide,
    vertexShader: `
      uniform float uWindStrength;
      attribute vec4 aExtra;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec2 vUv;
      varying vec4 vExtra;
      ${WIND_GLSL_VERTEX}
      void main() {
        vUv = uv;
        vExtra = aExtra;
        vLocalPos = position;
        TreeWind w = evalTreeWind(modelMatrix);
        float hNorm = clamp(position.y / 5.5, 0.0, 1.0);
        float reach = clamp(length(position.xz) / 2.6, 0.0, 1.0);
        float isTwig = step(9.5, aExtra.y);
        float t = clamp(aExtra.x, 0.0, 1.0);
        float trunkBend = w.trunkBend * 0.48;
        float twigBend = mix(w.trunkBend * 0.48, w.canopyBend * 0.56, t);
        float bendAmt = mix(trunkBend, twigBend, isTwig) * hNorm * hNorm * uWindStrength;
        float droopScale = mix(0.18, mix(0.18, 0.24, t), isTwig);
        vec3 pos = position;
        pos.xz += w.localDir * bendAmt;
        pos.y -= (abs(bendAmt) * hNorm * 0.165 + reach * reach * hNorm * w.boughDroop * uWindStrength * droopScale);
        vec3 nrm = normal;
        nrm.xz -= w.localDir * (hNorm * w.trunkBend * uWindStrength * 0.12);
        nrm = normalize(nrm);
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * nrm);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uLightDir;
      uniform vec3 uBarkColor;
      uniform vec3 uBarkWhite;
      uniform float uGrain;
      uniform float uBgLightness;
      uniform float uNightMix;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec2 vUv;
      varying vec4 vExtra;
      ${CUTOUT_GLSL_FRAGMENT}
      float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise2(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec3 N = normalize(vWorldNormal);
        float ndl = dot(N, normalize(uLightDir));
        if (vExtra.y > 9.5) {
          vec3 col = uBarkColor * mix(0.42, 0.78, smoothstep(0.2, 0.85, ndl * 0.5 + 0.5));
          ${NIGHT_GLSL}
          applyTreeCutout(vWorldPos, col);
          gl_FragColor = vec4(col, 1.0);
          return;
        }
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ang = vUv.x * 6.2831853;
        vec2 seamFree = vec2(cos(ang), sin(ang));
        float paper = noise2(vLocalPos.xy * 5.5 + vLocalPos.zy * 5.5) * 0.62 + noise2(vLocalPos.xz * 8.0 + vec2(0.0, vLocalPos.y * 12.0)) * 0.38;
        float softWash = noise2(seamFree * 2.4 + vec2(0.0, vLocalPos.y * 1.8));
        float whiteEdge = 1.02 + (softWash - 0.5) * 0.22 + sin(ang - 0.7) * 0.09;
        float isMainTrunk = 1.0 - step(0.5, vExtra.y);
        float whiteMask = isMainTrunk * (1.0 - smoothstep(whiteEdge - 0.14, whiteEdge + 0.14, vLocalPos.y));
        float barkGrain = noise2(seamFree * 6.5 + vec2(0.0, vLocalPos.y * 1.4));
        vec3 barkTextured = uBarkColor * (0.90 + barkGrain * 0.20);
        vec3 paintedWhite = uBarkWhite * mix(vec3(0.95, 0.96, 0.94), vec3(0.90, 0.92, 0.90), uBgLightness * 0.55);
        vec3 baseCol = mix(barkTextured, paintedWhite, whiteMask);
        float litBand = smoothstep(-0.22, 0.28, ndl + (paper - 0.5) * 0.20 * uGrain);
        float hiBand = smoothstep(0.48, 0.78, ndl + (paper - 0.5) * 0.14);
        vec3 shadowTint = mix(vec3(0.42, 0.50, 0.48), vec3(0.50, 0.57, 0.56), whiteMask);
        vec3 litTint = mix(vec3(1.06, 1.05, 1.00), vec3(1.02, 1.01, 0.98), whiteMask);
        vec3 col = baseCol * mix(shadowTint, litTint, litBand);
        col += baseCol * hiBand * 0.10;
        col *= mix(0.84, 1.0, smoothstep(0.0, 0.24, vLocalPos.y));
        col *= 1.0 - 0.22 * smoothstep(2.9, 4.6, vLocalPos.y);
        float fresnel = 1.0 - clamp(dot(N, V), 0.0, 1.0);
        float inkEdge = smoothstep(0.55, 0.92, fresnel) * (0.38 + 0.34 * uBgLightness) * uGrain;
        vec3 inkCol = mix(col * vec3(0.48, 0.56, 0.53), vec3(0.38, 0.46, 0.44), uBgLightness * whiteMask);
        col = mix(col, inkCol, clamp(inkEdge, 0.0, 0.72));
        col *= 1.0 + (paper - 0.5) * 0.15 * uGrain;
        ${NIGHT_GLSL}
        applyTreeCutout(vWorldPos, col);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const innerLeafMat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, sharedUniforms, { uMap: { value: shared.textures.leafClusterTex } }),
    side: THREE.DoubleSide,
    transparent: false,
    vertexShader: `
      uniform float uWindStrength;
      uniform float uBareness;
      attribute vec3 aClusterNormal;
      attribute vec4 aCardMeta;
      varying vec2 vUv;
      varying vec3 vClusterNormal;
      varying vec4 vCardMeta;
      varying vec3 vWorldPos;
      ${WIND_GLSL_VERTEX}
      void main() {
        vUv = uv;
        vClusterNormal = aClusterNormal;
        vCardMeta = aCardMeta;
        if (aCardMeta.w < uBareness) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }
        TreeWind w = evalTreeWind(modelMatrix);
        vec4 instLocal = instanceMatrix * vec4(position * mix(1.0, 0.55, uBareness), 1.0);
        float hNorm = clamp(instLocal.y / 5.5, 0.0, 1.0);
        float reach = clamp(length(instLocal.xz) / 2.6, 0.0, 1.0);
        float bend = hNorm * hNorm * w.canopyBend * uWindStrength;
        float tAnim = uSimTime * max(0.05, uWindSpeed) + w.seed;
        vec2 perp = vec2(-w.localDir.y, w.localDir.x);
        instLocal.xz += w.localDir * (bend * 0.62) + perp * (sin(tAnim * 5.9 + aCardMeta.y) * 0.036 * w.flutter * (0.35 + 0.65 * uWindStrength));
        instLocal.y -= (abs(bend) * hNorm * 0.10 + reach * reach * hNorm * w.boughDroop * uWindStrength * 0.24);
        vec4 wp = modelMatrix * instLocal;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uLightDir;
      uniform vec3 uLeafLight;
      uniform vec3 uLeafMid;
      uniform vec3 uLeafShadow;
      uniform float uNightMix;
      varying vec2 vUv;
      varying vec3 vClusterNormal;
      varying vec4 vCardMeta;
      varying vec3 vWorldPos;
      ${CUTOUT_GLSL_FRAGMENT}
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.42) discard;
        vec3 N = normalize(vClusterNormal);
        vec3 L = normalize(uLightDir);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndl = dot(N, L) * 0.36 + 0.34 + vCardMeta.x * 0.85;
        float tone = clamp(ndl + (tex.r - 0.75) * 0.45 + vCardMeta.z * 0.10, 0.0, 1.0);
        vec3 coolShadow = uLeafShadow * vec3(0.88, 0.96, 1.05);
        vec3 col = mix(coolShadow, uLeafMid * 0.90, smoothstep(0.10, 0.65, tone));
        col = mix(col, uLeafLight * 0.85, smoothstep(0.68, 0.96, tone));
        float darkClusterMask = step(vCardMeta.x, -0.2);
        col += vec3(0.04, 0.09, 0.085) * pow(1.0 - abs(dot(N, V)), 1.6) * darkClusterMask;
        ${NIGHT_GLSL}
        applyTreeCutout(vWorldPos, col);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const leafCardsMat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, sharedUniforms, { uMap: { value: shared.textures.leafClusterTex } }),
    side: THREE.DoubleSide,
    transparent: false,
    vertexShader: `
      uniform float uWindStrength;
      uniform float uBareness;
      attribute vec3 aClusterNormal;
      attribute vec4 aCardMeta;
      varying vec2 vUv;
      varying vec3 vClusterNormal;
      varying vec4 vCardMeta;
      varying vec3 vWorldPos;
      ${WIND_GLSL_VERTEX}
      void main() {
        vUv = uv;
        vClusterNormal = aClusterNormal;
        vCardMeta = aCardMeta;
        if (aCardMeta.w < uBareness) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }
        TreeWind w = evalTreeWind(modelMatrix);
        vec4 instLocal = instanceMatrix * vec4(position * mix(1.0, 0.55, uBareness), 1.0);
        float hNorm = clamp(instLocal.y / 5.5, 0.0, 1.0);
        float reach = clamp(length(instLocal.xz) / 2.6, 0.0, 1.0);
        float bend = hNorm * hNorm * w.canopyBend * uWindStrength;
        float phase = aCardMeta.y;
        float edgeWeight = length(uv - 0.5) * 2.0;
        float tAnim = uSimTime * max(0.05, uWindSpeed) + w.seed;
        float gustFlutter = sin(tAnim * 7.3 + phase * 3.1 + instLocal.x * 2.2) * 0.072 * w.flutter * edgeWeight * (0.35 + 0.65 * uWindStrength);
        float calmSway = sin(tAnim * 2.7 + phase + instLocal.y * 0.8) * 0.028 * edgeWeight;
        vec2 perp = vec2(-w.localDir.y, w.localDir.x);
        instLocal.xz += w.localDir * (bend * 0.70 + gustFlutter * 0.6 + calmSway) + perp * (cos(tAnim * 5.3 + phase * 2.0) * 0.032 * w.flutter * edgeWeight + gustFlutter * 0.45);
        instLocal.y -= (abs(bend) * hNorm * 0.10 + reach * reach * hNorm * w.boughDroop * uWindStrength * 0.28)
                     - cos(tAnim * 5.9 + phase) * 0.024 * w.flutter * edgeWeight;
        vec4 wp = modelMatrix * instLocal;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uLightDir;
      uniform vec3 uLeafLight;
      uniform vec3 uLeafMid;
      uniform vec3 uLeafShadow;
      uniform float uGrain;
      uniform float uGlowIntensity;
      uniform float uNightMix;
      varying vec2 vUv;
      varying vec3 vClusterNormal;
      varying vec4 vCardMeta;
      varying vec3 vWorldPos;
      ${CUTOUT_GLSL_FRAGMENT}
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.44) discard;
        vec3 N = normalize(vClusterNormal);
        vec3 L = normalize(uLightDir);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float paper = (tex.g - 0.5) * 0.14 * uGrain;
        float underAO = clamp(N.y, -1.0, 1.0) * 0.26;
        float ndl = dot(N, L) * 0.42 + 0.48 + vCardMeta.x + underAO;
        float tone = clamp(ndl + (tex.r - 0.72) * 0.56 + vCardMeta.z * 0.13 + paper, 0.0, 1.0);
        vec3 coolShadow = uLeafShadow * vec3(0.92, 1.00, 1.08);
        vec3 warmLight = uLeafLight * vec3(1.02, 1.01, 0.95);
        vec3 col = mix(coolShadow, uLeafMid, smoothstep(0.08, 0.54, tone));
        col = mix(col, warmLight, smoothstep(0.58, 0.92, tone));
        float rimLight = pow(1.0 - abs(dot(N, V)), 2.0) * smoothstep(0.52, 0.96, ndl);
        col += uLeafLight * rimLight * (0.13 + 0.13 * uGlowIntensity);
        float darkClusterMask = step(vCardMeta.x, -0.2);
        col += vec3(0.055, 0.115, 0.105) * pow(1.0 - abs(dot(N, V)), 1.6) * darkClusterMask;
        float edgeBackrun = smoothstep(0.44, 0.55, tex.a) * (1.0 - smoothstep(0.55, 0.78, tex.a));
        col = mix(col, col * vec3(0.78, 0.85, 0.81), edgeBackrun * 0.34 * uGrain);
        ${NIGHT_GLSL}
        applyTreeCutout(vWorldPos, col);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const sunlitMat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, sharedUniforms, { uMap: { value: shared.textures.leafClusterTex } }),
    side: THREE.DoubleSide,
    transparent: false,
    vertexShader: `
      uniform float uWindStrength;
      uniform float uBareness;
      attribute vec4 aSunMeta;
      varying vec2 vUv;
      varying float vShimmer;
      varying vec3 vWorldPos;
      ${WIND_GLSL_VERTEX}
      void main() {
        vUv = uv;
        if (aSunMeta.y < uBareness) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }
        TreeWind w = evalTreeWind(modelMatrix);
        vec4 instLocal = instanceMatrix * vec4(position * mix(1.0, 0.55, uBareness), 1.0);
        float hNorm = clamp(instLocal.y / 5.5, 0.0, 1.0);
        float reach = clamp(length(instLocal.xz) / 2.6, 0.0, 1.0);
        float bend = hNorm * hNorm * w.canopyBend * uWindStrength;
        float phase = aSunMeta.x;
        float tAnim = uSimTime * max(0.05, uWindSpeed) + w.seed;
        vec2 perp = vec2(-w.localDir.y, w.localDir.x);
        instLocal.xz += w.localDir * (bend * 0.74) + (w.localDir * 0.7 + perp * 0.7) * (sin(tAnim * 6.3 + phase) * 0.056 * (0.25 + w.flutter));
        instLocal.y -= (abs(bend) * hNorm * 0.10 + reach * reach * hNorm * w.boughDroop * uWindStrength * 0.28);
        vShimmer = 0.5 + 0.5 * sin(tAnim * 2.9 + phase);
        vec4 wp = modelMatrix * instLocal;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uLeafLight;
      uniform vec3 uGlowColor;
      uniform float uGlowIntensity;
      uniform float uNightMix;
      varying vec2 vUv;
      varying float vShimmer;
      varying vec3 vWorldPos;
      ${CUTOUT_GLSL_FRAGMENT}
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.48) discard;
        vec3 col = mix(uLeafLight, uGlowColor, 0.20 + 0.26 * uGlowIntensity * (0.65 + 0.35 * vShimmer));
        col *= (0.92 + tex.r * 0.15);
        ${NIGHT_GLSL}
        applyTreeCutout(vWorldPos, col);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const fringeMat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, sharedUniforms, { uMap: { value: shared.textures.singleLeafTex } }),
    side: THREE.DoubleSide,
    transparent: false,
    vertexShader: `
      uniform float uWindStrength;
      uniform float uBareness;
      attribute vec3 aClusterNormal;
      attribute vec4 aCardMeta;
      varying vec2 vUv;
      varying vec3 vClusterNormal;
      varying vec4 vCardMeta;
      varying vec3 vWorldPos;
      ${WIND_GLSL_VERTEX}
      void main() {
        vUv = uv;
        vClusterNormal = aClusterNormal;
        vCardMeta = aCardMeta;
        if (aCardMeta.z < uBareness) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }
        TreeWind w = evalTreeWind(modelMatrix);
        vec4 instLocal = instanceMatrix * vec4(position * mix(1.0, 0.65, uBareness), 1.0);
        float hNorm = clamp(instLocal.y / 5.5, 0.0, 1.0);
        float reach = clamp(length(instLocal.xz) / 2.6, 0.0, 1.0);
        float isSprout = aCardMeta.w;
        float bendVal = mix(w.canopyBend * 0.76, w.trunkBend * 0.48, isSprout) * hNorm * hNorm * uWindStrength;
        float tAnim = uSimTime * max(0.05, uWindSpeed) + w.seed;
        float ph = aCardMeta.y;
        vec2 perp = vec2(-w.localDir.y, w.localDir.x);
        instLocal.xz += w.localDir * bendVal + (w.localDir * 0.65 + perp * 0.75) * (sin(tAnim * 7.8 + ph) * mix(0.075, 0.032, isSprout) * (0.25 + w.flutter));
        instLocal.y -= (abs(bendVal) * hNorm * 0.14 + reach * reach * hNorm * w.boughDroop * uWindStrength * mix(0.30, 0.18, isSprout))
                     - cos(tAnim * 6.5 + ph) * 0.03 * w.flutter * (1.0 - isSprout);
        vec4 wp = modelMatrix * instLocal;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uLightDir;
      uniform vec3 uLeafLight;
      uniform vec3 uLeafMid;
      uniform vec3 uLeafShadow;
      uniform vec3 uMossColor;
      uniform float uNightMix;
      varying vec2 vUv;
      varying vec3 vClusterNormal;
      varying vec4 vCardMeta;
      varying vec3 vWorldPos;
      ${CUTOUT_GLSL_FRAGMENT}
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.38) discard;
        float ndl = dot(normalize(vClusterNormal), normalize(uLightDir)) * 0.44 + 0.48 + vCardMeta.x;
        vec3 fringeCol = mix(uLeafShadow, uLeafMid, smoothstep(0.10, 0.52, ndl));
        fringeCol = mix(fringeCol, uLeafLight, smoothstep(0.54, 0.88, ndl));
        vec3 sproutBase = mix(uLeafMid, uMossColor, 0.55);
        vec3 sproutCol = mix(sproutBase * 0.72, mix(sproutBase, uLeafLight, 0.35), smoothstep(0.22, 0.85, ndl));
        vec3 col = mix(fringeCol, sproutCol, vCardMeta.w) * (0.86 + tex.r * 0.20);
        ${NIGHT_GLSL}
        applyTreeCutout(vWorldPos, col);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const fallingMat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, sharedUniforms, { uMap: { value: shared.textures.singleLeafTex } }),
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float uWindStrength;
      uniform float uDensity;
      uniform float uCycle;
      uniform float uBareness;
      attribute vec4 aOrigin;
      attribute vec4 aParam;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vSeed;
      varying float vFacing;
      varying float vIsMicro;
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
        vIsMicro = aOrigin.w;
        if (aParam.z > uDensity * (1.0 - uBareness * 0.85)) { vAlpha = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        TreeWind w = evalTreeWind(modelMatrix);
        float rawT = uSimTime * max(0.05, uWindSpeed) + w.timeOffset - aParam.x;
        float localT = mod(mod(rawT, uCycle) + uCycle, uCycle);
        float age = localT / aParam.y;
        if (age < 0.0 || age > 1.0) { vAlpha = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        float windPush = mix(1.35 + aParam.z * 1.45, 1.75 + aParam.z * 1.55, vIsMicro) * (0.44 + 0.66 * uWindStrength) * (0.55 + 0.55 * w.gust);
        float glideFreq = mix(3.1 + aParam.z * 2.5, 7.5, vIsMicro);
        vec2 perp = vec2(-w.localDir.y, w.localDir.x);
        float alongOff = windPush * pow(age, mix(0.84, 0.78, vIsMicro)) + sin(age * glideFreq + aParam.z * 12.0) * mix(0.48 * age, 0.28, vIsMicro);
        float crossOff = cos(age * glideFreq * 0.9 + aParam.z * 9.0) * 0.50 * age + (aParam.z - 0.45) * 1.05 * age * (1.0 - vIsMicro);
        vec2 xzOff = w.localDir * alongOff + perp * crossOff;
        float yOff = mix(-(0.52 * age + 3.10 * age * age) * (0.85 + 0.30 * aParam.z) + sin(age * glideFreq * 1.5 + aParam.z * 6.0) * 0.16, -1.95 * age * age + sin(age * 6.0 + aParam.z * 7.0) * 0.28, vIsMicro);
        vec3 worldCenter = aOrigin.xyz + vec3(xzOff.x, yOff, xzOff.y);
        float groundFade = smoothstep(0.08, 0.52, worldCenter.y);
        vAlpha = smoothstep(0.0, mix(0.08, 0.12, vIsMicro), age) * (1.0 - smoothstep(mix(0.78, 0.72, vIsMicro), 1.0, age)) * groundFade;
        vec3 rotAngles = mix(vec3(age * (3.8 + aParam.z * 3.0) + aParam.z * 6.28, age * (2.8 + aParam.z * 2.0) + sin(age * glideFreq) * 0.85, sin(age * glideFreq + aParam.z * 4.0) * 1.15), vec3(age * 6.5 + aParam.z * 6.28, age * 5.2 + aParam.z * 4.1, age * 8.0 + aParam.z * 3.3), vIsMicro);
        mat3 R = rotXYZ(rotAngles);
        vec3 localPos = R * (position * aParam.w);
        vec3 nrm = normalize(R * normal);
        vFacing = abs(nrm.y) * 0.65 + (nrm.x * 0.5 + 0.5) * 0.35;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(worldCenter + localPos, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uLeafLight;
      uniform vec3 uLeafMid;
      uniform vec3 uLeafShadow;
      uniform vec3 uGlowColor;
      uniform float uNightMix;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vSeed;
      varying float vFacing;
      varying float vIsMicro;
      void main() {
        if (vAlpha <= 0.01) discard;
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.26) discard;
        vec3 heroCol = mix(uLeafMid, uLeafLight, smoothstep(0.14, 0.74, vSeed * 0.45 + vFacing * 0.65));
        heroCol = mix(uLeafShadow * 1.18, heroCol, 0.42 + 0.58 * vFacing);
        heroCol = mix(heroCol, uGlowColor, pow(vFacing, 2.6) * 0.28);
        vec3 microCol = mix(uLeafMid, uLeafLight, clamp(vSeed * 0.55 + vFacing * 0.55, 0.0, 1.0));
        vec3 col = mix(heroCol, microCol, vIsMicro) * (0.88 + tex.r * 0.22);
        ${NIGHT_GLSL}
        gl_FragColor = vec4(col, tex.a * vAlpha * mix(1.0, 0.90, vIsMicro));
      }
    `,
  });

  const windAllMat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, sharedUniforms, { uBrushMap: { value: shared.textures.windBrushTex } }),
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float uCycle;
      attribute vec4 aExtra;
      varying vec2 vUv;
      varying float vRibbonIdx;
      varying float vTreeGust;
      varying float vTreeTime;
      ${WIND_GLSL_VERTEX}
      void main() {
        vUv = uv;
        vRibbonIdx = aExtra.x;
        TreeWind w = evalTreeWind(modelMatrix);
        vTreeGust = w.gust;
        float rawT = uSimTime * max(0.05, uWindSpeed) + w.timeOffset;
        vTreeTime = mod(mod(rawT, uCycle) + uCycle, uCycle);
        float wBase = 6.2831853 / uCycle;
        vec3 pos = position;
        float isVortex = step(9.5, vRibbonIdx);
        pos.y += (1.0 - isVortex) * sin(uv.x * 9.0 - vTreeTime * wBase * 6.0 + vRibbonIdx * 2.0) * 0.12;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uBrushMap;
      uniform float uCycle;
      uniform float uRibbonOpacity;
      uniform float uBgLightness;
      uniform float uNightMix;
      uniform vec3 uGlowColor;
      uniform vec3 uLeafLight;
      uniform vec3 uLeafMid;
      uniform vec3 uLeafShadow;
      varying vec2 vUv;
      varying float vRibbonIdx;
      varying float vTreeGust;
      varying float vTreeTime;
      void main() {
        float isVortex = step(9.5, vRibbonIdx);
        float bgBoost = 1.0 + 0.30 * uBgLightness;
        if (isVortex > 0.5) {
          float windowA = smoothstep(2.9, 4.0, vTreeTime) * (1.0 - smoothstep(6.6, 8.2, vTreeTime));
          float brush = texture2D(uBrushMap, vec2(vUv.x * 1.2 - (vTreeTime / uCycle) * 4.0, vUv.y)).a;
          float env = sin(vUv.x * 3.14159) * pow(sin(vUv.y * 3.14159), 1.2);
          float a = clamp(brush * env * windowA * (0.45 + 0.55 * clamp(vTreeGust, 0.0, 1.2)) * 0.58 * uRibbonOpacity * bgBoost, 0.0, 0.70);
          if (a < 0.01) discard;
          vec3 darkCol = mix(uLeafLight, uGlowColor, 0.52);
          vec3 lightCol = mix(uLeafShadow, uLeafMid, 0.52);
          vec3 col = mix(darkCol, lightCol, uBgLightness);
          ${NIGHT_GLSL}
          gl_FragColor = vec4(col, a);
          return;
        }
        float head = fract((vTreeTime / uCycle) * 4.0 - 0.52 - vRibbonIdx * 0.16);
        float dist = vUv.x - head;
        float packet = smoothstep(-0.62, -0.08, dist) * (1.0 - smoothstep(0.0, 0.20, dist));
        float brush = texture2D(uBrushMap, vec2(vUv.x * 1.2 - (vTreeTime / uCycle) * 5.0, vUv.y)).a;
        float envFade = pow(sin(vUv.x * 3.14159), 1.1) * sin(vUv.y * 3.14159);
        float alpha = clamp(brush * packet * envFade * (0.04 + 0.96 * clamp(vTreeGust, 0.0, 1.2)) * 0.72 * uRibbonOpacity * bgBoost, 0.0, 0.75);
        if (alpha < 0.01) discard;
        float core = smoothstep(0.45, 0.92, brush);
        vec3 darkBgCol = mix(mix(uLeafMid, uLeafLight, 0.55), uGlowColor, core * 0.65);
        vec3 lightBgCol = mix(uLeafShadow, uLeafMid, 0.45 + core * 0.25);
        vec3 col = mix(darkBgCol, lightBgCol, uBgLightness);
        ${NIGHT_GLSL}
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const puffMat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, sharedUniforms, { uWispMap: { value: shared.textures.pigmentWispTex } }),
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float uWindStrength;
      uniform float uCycle;
      uniform float uBareness;
      attribute vec3 aOrigin;
      attribute vec4 aParam;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vSeed;
      ${WIND_GLSL_VERTEX}
      void main() {
        vUv = uv;
        vSeed = aParam.z;
        if (uBareness > 0.7) { vAlpha = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        TreeWind w = evalTreeWind(modelMatrix);
        float rawT = uSimTime * max(0.05, uWindSpeed) + w.timeOffset - aParam.x;
        float localT = mod(mod(rawT, uCycle) + uCycle, uCycle);
        float age = localT / aParam.y;
        if (age < 0.0 || age > 1.0) { vAlpha = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vAlpha = sin(age * 3.14159) * 0.30 * clamp(uWindStrength, 0.25, 1.5);
        vec2 driftXZ = w.localDir * (age * 1.65 * uWindStrength * (0.55 + 0.55 * w.gust));
        vec3 center = aOrigin + vec3(driftXZ.x, age * 0.08 - age * age * 0.30, driftXZ.y);
        float sc = aParam.w * (0.62 + age * 0.85);
        float ang = -0.18 + (aParam.z - 0.5) * 0.24;
        float c = cos(ang), s = sin(ang);
        vec2 p = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * sc;
        vec4 mvCenter = modelViewMatrix * vec4(center, 1.0);
        mvCenter.xy += p * 0.28;
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
    fragmentShader: `
      uniform sampler2D uWispMap;
      uniform float uBgLightness;
      uniform float uNightMix;
      uniform vec3 uLeafLight;
      uniform vec3 uLeafMid;
      uniform vec3 uGlowColor;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vSeed;
      void main() {
        if (vAlpha <= 0.005) discard;
        vec4 tex = texture2D(uWispMap, vUv);
        vec3 darkCol = mix(uLeafLight, uGlowColor, 0.42 + 0.22 * vSeed);
        vec3 lightCol = mix(uLeafMid, uLeafLight, 0.35);
        vec3 col = mix(darkCol, lightCol, uBgLightness);
        ${NIGHT_GLSL}
        gl_FragColor = vec4(col, tex.a * vAlpha);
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
      attribute vec3 aSeed;
      varying float vAlpha;
      ${WIND_GLSL_VERTEX}
      void main() {
        TreeWind w = evalTreeWind(modelMatrix);
        float tAnim = uSimTime * max(0.05, uWindSpeed) + w.seed;
        float wBase = 6.2831853 / uCycle;
        float harm = aSeed.y;
        vec3 p = position;
        vec2 driftXZ = w.localDir * (w.gust * 0.65 * uWindStrength * aSeed.z);
        p.x += sin(tAnim * wBase * harm + aSeed.x) * 0.25 + driftXZ.x;
        p.y += cos(tAnim * wBase * harm + aSeed.x) * 0.22;
        p.z += sin(tAnim * wBase * harm + aSeed.x * 1.3) * 0.20 + driftXZ.y;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float baseSize = (10.0 + 11.0 * aSeed.z) * (0.68 + 0.52 * uGlowIntensity);
        gl_PointSize = clamp(baseSize / max(1.0, -mv.z) * 4.0, 1.5, 9.0);
        vAlpha = (0.38 + 0.62 * (0.5 + 0.5 * sin(tAnim * wBase * 3.0 + aSeed.x))) * (0.32 + 0.68 * uGlowIntensity);
      }
    `,
    fragmentShader: `
      uniform vec3 uGlowColor;
      uniform float uBgLightness;
      uniform float uNightMix;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float core = exp(-d * d * 7.5);
        float halo = exp(-d * d * 2.1) * 0.48;
        vec3 darkCol = mix(uGlowColor, vec3(1.0, 1.0, 0.92), core * 0.58);
        vec3 lightCol = mix(vec3(0.72, 0.76, 0.22), vec3(0.94, 0.86, 0.32), core * 0.75);
        vec3 col = mix(darkCol, lightCol, uBgLightness * (1.0 - uNightMix * 0.7));
        gl_FragColor = vec4(col, clamp((core + halo) * vAlpha * 0.80, 0.0, 0.85));
      }
    `,
  });

  const veilMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    vertexShader: `
      attribute vec4 aExtra;
      varying vec2 vUv;
      varying float vId;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vId = aExtra.x;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uCycle;
      uniform float uGlowIntensity;
      uniform float uBgLightness;
      uniform float uNightMix;
      uniform vec3 uGlowColor;
      varying vec2 vUv;
      varying float vId;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        float viewFade = pow(abs(dot(normalize(vWorldNormal), V)), 1.4);
        float wBase = 6.2831853 / uCycle;
        float horiz = sin(vUv.x * 3.14159);
        float rays = 0.65 + 0.35 * sin(vUv.x * 15.70796 + vId * 1.4);
        float vert = smoothstep(0.0, 0.32, vUv.y) * (1.0 - smoothstep(0.58, 1.0, vUv.y));
        float pulse = 0.74 + 0.26 * sin(uTime * wBase * 2.0 + vId * 2.1);
        float a = horiz * horiz * rays * vert * pulse * viewFade * 0.24 * (0.42 + 0.58 * uGlowIntensity) * (1.0 - uNightMix * 0.7);
        if (a < 0.004) discard;
        vec3 col = mix(uGlowColor, vec3(0.90, 0.82, 0.38), uBgLightness * 0.78);
        gl_FragColor = vec4(col, a);
      }
    `,
  });

  const dewMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float uWindStrength;
      uniform float uCycle;
      attribute vec3 aOrigin;
      attribute vec4 aParam;
      varying vec2 vUv;
      varying float vAlpha;
      ${WIND_GLSL_VERTEX}
      void main() {
        vUv = uv;
        TreeWind w = evalTreeWind(modelMatrix);
        float rawT = uSimTime * max(0.05, uWindSpeed) + w.timeOffset - aParam.x;
        float localT = mod(mod(rawT, uCycle) + uCycle, uCycle);
        float age = localT / aParam.y;
        if (age < 0.0 || age > 1.0) { vAlpha = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vec2 pushXZ = w.localDir * (0.85 * age * uWindStrength * (0.6 + 0.4 * w.gust));
        vec3 center = aOrigin + vec3(pushXZ.x, -4.2 * age * age, pushXZ.y);
        float groundFade = smoothstep(0.12, 0.50, center.y);
        vAlpha = smoothstep(0.0, 0.14, age) * (1.0 - smoothstep(0.70, 1.0, age)) * groundFade;
        vec3 velWorld = vec3(w.localDir.x * 0.85 * uWindStrength, -8.4 * max(age, 0.08), w.localDir.y * 0.85 * uWindStrength);
        vec2 velView = normalize((viewMatrix * vec4(velWorld, 0.0)).xy);
        vec2 upAxis = -velView;
        vec2 rightAxis = vec2(upAxis.y, -upAxis.x);
        vec4 mv = modelViewMatrix * vec4(center, 1.0);
        mv.xy += (rightAxis * position.x + upAxis * position.y) * aParam.w * 0.35;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uGlowColor;
      uniform float uBgLightness;
      uniform float uNightMix;
      varying vec2 vUv;
      varying float vAlpha;
      void main() {
        if (vAlpha <= 0.01) discard;
        float dx = (vUv.x - 0.5) * 2.0;
        float head = exp(-(dx * dx * 6.0 + pow((vUv.y - 0.24) * 3.8, 2.0)));
        float tail = exp(-(dx * dx * 9.0 + pow((vUv.y - 0.52) * 1.9, 2.0))) * 0.45;
        float a = (head + tail) * vAlpha * mix(0.68, 0.42, uBgLightness);
        if (a < 0.01) discard;
        vec3 darkCol = mix(vec3(0.80, 0.98, 0.92), uGlowColor, 0.35);
        vec3 lightCol = vec3(0.42, 0.68, 0.62);
        vec3 col = mix(darkCol, lightCol, uBgLightness);
        ${NIGHT_GLSL}
        gl_FragColor = vec4(col, a);
      }
    `,
  });

  const woodDepthMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    side: THREE.FrontSide,
    vertexShader: `
      uniform float uWindStrength;
      attribute vec4 aExtra;
      ${WIND_GLSL_VERTEX}
      void main() {
        TreeWind w = evalTreeWind(modelMatrix);
        float hNorm = clamp(position.y / 5.5, 0.0, 1.0);
        float reach = clamp(length(position.xz) / 2.6, 0.0, 1.0);
        float isTwig = step(9.5, aExtra.y);
        float t = clamp(aExtra.x, 0.0, 1.0);
        float trunkBend = w.trunkBend * 0.48;
        float twigBend = mix(w.trunkBend * 0.48, w.canopyBend * 0.56, t);
        float bendAmt = mix(trunkBend, twigBend, isTwig) * hNorm * hNorm * uWindStrength;
        float droopScale = mix(0.18, mix(0.18, 0.24, t), isTwig);
        vec3 pos = position;
        pos.xz += w.localDir * bendAmt;
        pos.y -= (abs(bendAmt) * hNorm * 0.165 + reach * reach * hNorm * w.boughDroop * uWindStrength * droopScale);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      #include <packing>
      void main() {
        gl_FragColor = packDepthToRGBA(gl_FragCoord.z);
      }
    `,
  });

  const leafDepthMat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, sharedUniforms, { uMap: { value: shared.textures.leafClusterTex } }),
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uWindStrength;
      uniform float uBareness;
      attribute vec4 aCardMeta;
      varying vec2 vUv;
      ${WIND_GLSL_VERTEX}
      void main() {
        vUv = uv;
        if (aCardMeta.w < uBareness) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }
        TreeWind w = evalTreeWind(modelMatrix);
        vec4 instLocal = instanceMatrix * vec4(position * mix(1.0, 0.55, uBareness), 1.0);
        float hNorm = clamp(instLocal.y / 5.5, 0.0, 1.0);
        float reach = clamp(length(instLocal.xz) / 2.6, 0.0, 1.0);
        float bend = hNorm * hNorm * w.canopyBend * uWindStrength;
        instLocal.xz += w.localDir * (bend * 0.70);
        instLocal.y -= (abs(bend) * hNorm * 0.10 + reach * reach * hNorm * w.boughDroop * uWindStrength * 0.28);
        gl_Position = projectionMatrix * modelViewMatrix * instLocal;
      }
    `,
    fragmentShader: `
      #include <packing>
      uniform sampler2D uMap;
      varying vec2 vUv;
      void main() {
        if (texture2D(uMap, vUv).a < 0.44) discard;
        gl_FragColor = packDepthToRGBA(gl_FragCoord.z);
      }
    `,
  });

  const materials = {
    woodMat,
    innerLeafMat,
    leafCardsMat,
    sunlitMat,
    fringeMat,
    fallingMat,
    windAllMat,
    puffMat,
    moteMat,
    veilMat,
    dewMat,
    woodDepthMat,
    leafDepthMat,
  };
  const allMats = Object.values(materials);
  const wireMats = [
    woodMat,
    innerLeafMat,
    leafCardsMat,
    sunlitMat,
    fringeMat,
    fallingMat,
    windAllMat,
    puffMat,
    moteMat,
    veilMat,
    dewMat,
  ];

  const api = {
    paletteKey,
    materials,
    update({ time, windStrength, windSpeed, windDir, windVariation, swayLag, grainStrength, glowIntensity, ribbonOpacity, leafDensity, desertBarenessOverride, lightDir, nightMix, cutoutCenter, cutoutEnabled, cutoutRadius, cutoutFeather }) {
      const p = getPalette(paletteKey);
      const ct = ((time % CYCLE_DURATION) + CYCLE_DURATION) % CYCLE_DURATION;
      const ctLag = (((ct - 0.26 * swayLag) % CYCLE_DURATION) + CYCLE_DURATION) % CYCLE_DURATION;
      const gust = evaluateGustEnvelope(ct);
      const trunkBend = evaluateTrunkBend(ct);
      const canopyBend = evaluateTrunkBend(ctLag) * 1.16;
      const boughDroop = evaluateBoughDroop(ctLag);
      const flutter = 0.16 + gust * 1.15 + Math.abs(canopyBend - trunkBend) * 1.5;

      sharedUniforms.uTime.value = ct;
      sharedUniforms.uSimTime.value = time;
      sharedUniforms.uGust.value = gust;
      sharedUniforms.uBend.value = trunkBend;
      sharedUniforms.uCanopyBend.value = canopyBend;
      sharedUniforms.uBoughDroop.value = boughDroop;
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
      sharedUniforms.uBareness.value = paletteKey === 'desert' && desertBarenessOverride !== undefined ? desertBarenessOverride : (p.bareness || 0);
      if (lightDir) sharedUniforms.uLightDir.value.copy(lightDir);

      sharedUniforms.uLeafLight.value.set(p.leafLightColor);
      sharedUniforms.uLeafMid.value.set(p.leafMidColor);
      sharedUniforms.uLeafShadow.value.set(p.leafShadowColor);
      sharedUniforms.uBarkColor.value.set(p.barkColor);
      sharedUniforms.uBarkWhite.value.set(p.barkWhiteColor);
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

export function createTree2Instance(materialSet) {
  const shared = getSharedTree2Assets();
  const group = new THREE.Group();
  group.name = 'watercolor-tree-2';

  const core = new THREE.Group();
  core.position.set(0, 0.04, 0);
  group.add(core);

  const fxGroup = new THREE.Group();
  fxGroup.name = 'fx';
  core.add(fxGroup);

  const m = materialSet.materials;

  const woodMesh = new THREE.Mesh(shared.woodGeo, m.woodMat);
  woodMesh.name = 'Batch01_TrunkAndInnerTwigs';
  woodMesh.customDepthMaterial = m.woodDepthMat;
  woodMesh.castShadow = true;
  core.add(woodMesh);

  const innerLeafInst = new THREE.InstancedMesh(shared.innerCardGeo, m.innerLeafMat, shared.totalInnerCards);
  innerLeafInst.name = 'Batch02_DeepInnerLeafTufts';
  innerLeafInst.instanceMatrix.array.set(shared.innerMatrices);
  innerLeafInst.instanceMatrix.needsUpdate = true;
  innerLeafInst.boundingSphere = shared.innerCardGeo.boundingSphere.clone();
  innerLeafInst.frustumCulled = true;
  core.add(innerLeafInst);

  const leafClusterInst = new THREE.InstancedMesh(shared.leafCardGeo, m.leafCardsMat, shared.totalLeafCards);
  leafClusterInst.name = 'Batch03_OuterFringedLeafClouds';
  leafClusterInst.instanceMatrix.array.set(shared.outerMatrices);
  leafClusterInst.instanceMatrix.needsUpdate = true;
  leafClusterInst.boundingSphere = shared.leafCardGeo.boundingSphere.clone();
  leafClusterInst.frustumCulled = true;
  leafClusterInst.customDepthMaterial = m.leafDepthMat;
  leafClusterInst.castShadow = true;
  core.add(leafClusterInst);

  const sunlitInst = new THREE.InstancedMesh(shared.sunlitGeo, m.sunlitMat, shared.sunlitCount);
  sunlitInst.name = 'Batch04_SunlitCrownSprigs';
  sunlitInst.instanceMatrix.array.set(shared.sunlitMatrices);
  sunlitInst.instanceMatrix.needsUpdate = true;
  sunlitInst.boundingSphere = shared.sunlitGeo.boundingSphere.clone();
  sunlitInst.frustumCulled = true;
  core.add(sunlitInst);

  const fringeInst = new THREE.InstancedMesh(shared.fringeGeo, m.fringeMat, shared.totalSingleLeafCount);
  fringeInst.name = 'Batch05_ForkSproutsAndFringeBouquets';
  fringeInst.instanceMatrix.array.set(shared.fringeMatrices);
  fringeInst.instanceMatrix.needsUpdate = true;
  fringeInst.boundingSphere = shared.fringeGeo.boundingSphere.clone();
  fringeInst.frustumCulled = true;
  core.add(fringeInst);

  // FX layers
  const fallingInst = new THREE.InstancedMesh(shared.fallingGeo, m.fallingMat, shared.totalFallingCount);
  fallingInst.name = 'Batch06_HeroAndMicroFallingLeaves';
  fxGroup.add(fallingInst);

  const windAllMesh = new THREE.Mesh(shared.windAllGeo, m.windAllMat);
  windAllMesh.name = 'Batch07_WindRibbonsAndSwirls';
  fxGroup.add(windAllMesh);

  const puffInst = new THREE.InstancedMesh(shared.puffGeo, m.puffMat, shared.puffCount);
  puffInst.name = 'Batch08_WatercolorPigmentWisps';
  fxGroup.add(puffInst);

  const motePoints = new THREE.Points(shared.moteGeo, m.moteMat);
  motePoints.name = 'Batch09_SunDappledMotes';
  fxGroup.add(motePoints);

  const veilMesh = new THREE.Mesh(shared.veilGeo, m.veilMat);
  veilMesh.name = 'Batch10_DappledLightVeils';
  fxGroup.add(veilMesh);

  const dewInst = new THREE.InstancedMesh(shared.dewGeo, m.dewMat, shared.dewCount);
  dewInst.name = 'Batch11_DewDropletStreaks';
  fxGroup.add(dewInst);

  function setMaterialSet(newSet) {
    const nm = newSet.materials;
    woodMesh.material = nm.woodMat;
    woodMesh.customDepthMaterial = nm.woodDepthMat;
    innerLeafInst.material = nm.innerLeafMat;
    leafClusterInst.material = nm.leafCardsMat;
    leafClusterInst.customDepthMaterial = nm.leafDepthMat;
    sunlitInst.material = nm.sunlitMat;
    fringeInst.material = nm.fringeMat;
    fallingInst.material = nm.fallingMat;
    windAllMesh.material = nm.windAllMat;
    puffInst.material = nm.puffMat;
    motePoints.material = nm.moteMat;
    veilMesh.material = nm.veilMat;
    dewInst.material = nm.dewMat;
  }

  let currentLod = -1;
  function setLod(tier) {
    const t = tier >= 1 ? 1 : 0;
    if (t === currentLod) return;
    currentLod = t;
    if (t === 0) {
      sunlitInst.visible = true;
      fringeInst.visible = true;
      leafClusterInst.count = shared.totalLeafCards;
      innerLeafInst.count = shared.totalInnerCards;
    } else {
      sunlitInst.visible = false;
      fringeInst.visible = false;
      leafClusterInst.count = Math.max(24, Math.round(shared.totalLeafCards * 0.56));
      innerLeafInst.count = Math.max(16, Math.round(shared.totalInnerCards * 0.40));
    }
  }

  return {
    type: 'tree2',
    group,
    fxGroup,
    setMaterialSet,
    setLod,
    setCastShadow(v) {
      woodMesh.castShadow = !!v;
      leafClusterInst.castShadow = !!v;
    },
    setFxVisible(v) {
      fxGroup.visible = !!v;
    },
    dispose() {
      group.removeFromParent();
      innerLeafInst.dispose();
      leafClusterInst.dispose();
      sunlitInst.dispose();
      fringeInst.dispose();
      fallingInst.dispose();
      puffInst.dispose();
      dewInst.dispose();
    },
  };
}
