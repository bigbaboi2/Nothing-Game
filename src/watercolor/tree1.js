// Watercolor Tree 1 — ported from 00gamedevs.com/en/objects/watercolor-tree/
// Adapted with shared geometry/texture cache, shared per-palette ShaderMaterials,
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

function makeLeafClusterTexture() {
  const size = 384;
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
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function makeSingleLeafTexture() {
  const size = 192;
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
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function makeWindBrushTexture() {
  const w = 384;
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
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(w * 0.04, h * 0.52);
  ctx.bezierCurveTo(w * 0.32, h * 0.34, w * 0.68, h * 0.68, w * 0.96, h * 0.48);
  ctx.stroke();
  for (let i = 0; i < 28; i++) {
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
    ctx.lineWidth = 2 + r3() * 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(xStart, yBase);
    ctx.bezierCurveTo(xStart + segLen * 0.33, yBase + yWave, xStart + segLen * 0.66, yBase - yWave * 0.75, xStart + segLen, yBase + yWave * 0.2);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 20; i++) {
    const gx = r3() * w;
    const gy = h * (0.18 + r3() * 0.64);
    const rx = 5 + r3() * 14;
    const ry = 1.2 + r3() * 3.5;
    ctx.fillStyle = `rgba(0,0,0,${0.2 + r3() * 0.32})`;
    ctx.beginPath();
    ctx.ellipse(gx, gy, rx, ry, (r3() - 0.5) * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function makePigmentWispTexture() {
  const w = 256;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rw = mulberry32(5521);
  for (let i = 0; i < 16; i++) {
    const x0 = w * (0.12 + rw() * 0.28);
    const x1 = w * (0.58 + rw() * 0.34);
    const y0 = h * (0.22 + rw() * 0.56);
    const dy = (rw() - 0.5) * 44;
    const g = ctx.createLinearGradient(x0, y0, x1, y0 + dy);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.35, `rgba(245,245,245,${0.24 + rw() * 0.26})`);
    g.addColorStop(0.75, `rgba(220,220,220,${0.18 + rw() * 0.22})`);
    g.addColorStop(1, 'rgba(210,210,210,0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 10 + rw() * 24;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) * 0.5, y0 + dy * 1.2, x1, y0 + dy * 0.4);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function mergeIndexedGeometries(geos) {
  let totalVerts = 0;
  let totalIndices = 0;
  for (let i = 0; i < geos.length; i++) {
    totalVerts += geos[i].attributes.position.count;
    totalIndices += geos[i].index.count;
  }
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const extra = new Float32Array(totalVerts * 4);
  const idx = new Uint32Array(totalIndices);
  let vOff = 0;
  let iOff = 0;
  for (let g = 0; g < geos.length; g++) {
    const geo = geos[g];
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
    let radius = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.85));
    if (branchId === 0 && t < 0.14) {
      const flare = 1 - t / 0.14;
      radius += flare * flare * 0.044;
    }
    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const flute = branchId === 0 && t < 0.22 ? 1 + 0.028 * Math.sin(theta * 5 + t * 4) * (1 - t / 0.22) : 1;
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
  p2.rotateY(Math.PI * 0.48);
  p2.rotateX(0.32);
  return mergeIndexedGeometries([p1, p2]);
}

function build3DLeafGeometry(w, h) {
  const geo = new THREE.PlaneGeometry(w, h, 4, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, Math.sin(x * 7.8) * 0.034 + Math.abs(y) * 0.22);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildWindRibbon(pts, halfW, ribbonIdx) {
  const curve = new THREE.CatmullRomCurve3(pts);
  const segs = 42;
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

function buildVortexWash(xBase, yTop, yBot, rad, turns, id) {
  const pts = [];
  const steps = 32;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = t * Math.PI * 2 * turns + id * 2.2;
    const r = rad * (0.42 + 0.68 * t);
    pts.push(new THREE.Vector3(xBase + t * 1.65 + Math.cos(ang) * r, THREE.MathUtils.lerp(yTop, yBot, t), Math.sin(ang) * r));
  }
  return buildWindRibbon(pts, 0.25, id);
}

let sharedAssets = null;

export function getSharedTree1Assets() {
  if (sharedAssets) return sharedAssets;

  const rand = mulberry32(20261201);
  const leafClusterTex = makeLeafClusterTexture();
  const singleLeafTex = makeSingleLeafTexture();
  const windBrushTex = makeWindBrushTexture();
  const pigmentWispTex = makePigmentWispTexture();

  const trunkGeo = mergeIndexedGeometries([
    buildSmoothBranch([new THREE.Vector3(0.05, 0, 0), new THREE.Vector3(0.06, 1.35, 0.06), new THREE.Vector3(-0.02, 2.48, -0.04), new THREE.Vector3(-0.2, 3.65, -0.12), new THREE.Vector3(-0.06, 4.85, 0.05), new THREE.Vector3(0.18, 6.05, 0.08)], 0.242, 0.065, 36, 14, 0, true),
    buildSmoothBranch([new THREE.Vector3(0, 2.38, -0.02), new THREE.Vector3(0.52, 2.94, 0.34), new THREE.Vector3(1.06, 3.42, 0.66), new THREE.Vector3(1.44, 3.8, 0.88)], 0.142, 0.048, 18, 10, 1, false),
    buildSmoothBranch([new THREE.Vector3(0.56, 2.96, 0.28), new THREE.Vector3(0.95, 3.3, -0.35), new THREE.Vector3(1.22, 3.65, -0.92)], 0.088, 0.028, 12, 8, 2, false),
    buildSmoothBranch([new THREE.Vector3(-0.16, 3.45, -0.06), new THREE.Vector3(-0.72, 4.02, 0.42), new THREE.Vector3(-1.32, 4.68, 0.86)], 0.128, 0.042, 14, 10, 3, false),
    buildSmoothBranch([new THREE.Vector3(-0.12, 2.92, -0.08), new THREE.Vector3(-0.62, 3.12, -0.58), new THREE.Vector3(-1.14, 3.3, -1.08)], 0.105, 0.034, 12, 8, 4, false),
    buildSmoothBranch([new THREE.Vector3(-0.04, 4.65, 0.02), new THREE.Vector3(0.68, 4.94, -0.46), new THREE.Vector3(1.4, 5.18, -0.92)], 0.102, 0.034, 12, 8, 5, false),
    buildSmoothBranch([new THREE.Vector3(-0.12, 3.35, -0.04), new THREE.Vector3(-0.34, 3.68, 0.56), new THREE.Vector3(-0.54, 3.94, 1.12)], 0.095, 0.03, 12, 8, 6, false),
    buildSmoothBranch([new THREE.Vector3(-0.06, 4.45, -0.04), new THREE.Vector3(0.05, 4.82, -0.68), new THREE.Vector3(0.14, 5.1, -1.22)], 0.098, 0.032, 12, 8, 7, false),
  ]);

  const twigGeo = mergeIndexedGeometries([
    buildSmoothBranch([new THREE.Vector3(0.06, 5.45, 0.06), new THREE.Vector3(0.45, 6.02, 0.62), new THREE.Vector3(0.78, 6.5, 0.92)], 0.05, 0.016, 8, 6, 10, false),
    buildSmoothBranch([new THREE.Vector3(0.1, 5.65, 0.06), new THREE.Vector3(-0.35, 6.18, -0.52), new THREE.Vector3(-0.58, 6.66, -0.82)], 0.048, 0.015, 8, 6, 11, false),
    buildSmoothBranch([new THREE.Vector3(0.14, 5.82, 0.07), new THREE.Vector3(0.36, 6.38, -0.48), new THREE.Vector3(0.54, 6.82, -0.78)], 0.042, 0.014, 8, 6, 12, false),
    buildSmoothBranch([new THREE.Vector3(1.1, 5.08, -0.72), new THREE.Vector3(1.58, 5.36, -0.58), new THREE.Vector3(1.96, 5.55, -0.42)], 0.042, 0.014, 8, 6, 13, false),
    buildSmoothBranch([new THREE.Vector3(1.18, 5.12, -0.78), new THREE.Vector3(1.62, 5.02, -1.25), new THREE.Vector3(1.98, 4.94, -1.52)], 0.04, 0.013, 8, 6, 14, false),
    buildSmoothBranch([new THREE.Vector3(-1.02, 4.38, 0.64), new THREE.Vector3(-1.52, 4.86, 1.12), new THREE.Vector3(-1.9, 5.24, 1.38)], 0.044, 0.015, 8, 6, 15, false),
    buildSmoothBranch([new THREE.Vector3(-1.12, 4.46, 0.72), new THREE.Vector3(-1.6, 4.92, 0.35), new THREE.Vector3(-2.02, 5.18, 0.12)], 0.042, 0.014, 8, 6, 16, false),
    buildSmoothBranch([new THREE.Vector3(-0.9, 3.22, -0.86), new THREE.Vector3(-1.38, 3.34, -1.28), new THREE.Vector3(-1.74, 3.42, -1.52)], 0.038, 0.013, 8, 6, 18, false),
    buildSmoothBranch([new THREE.Vector3(1.18, 3.56, 0.72), new THREE.Vector3(1.6, 3.92, 1.18), new THREE.Vector3(1.95, 4.18, 1.42)], 0.042, 0.014, 8, 6, 20, false),
    buildSmoothBranch([new THREE.Vector3(0.1, 4.95, -0.96), new THREE.Vector3(0.28, 5.25, -1.52), new THREE.Vector3(0.42, 5.45, -1.82)], 0.04, 0.013, 8, 6, 21, false),
    buildSmoothBranch([new THREE.Vector3(1.06, 3.48, -0.66), new THREE.Vector3(1.36, 3.74, -1.16), new THREE.Vector3(1.6, 3.92, -1.46)], 0.038, 0.013, 8, 6, 22, false),
  ]);

  const canopyClusters = [
    { center: new THREE.Vector3(0.22, 6.22, 0.08), radii: new THREE.Vector3(1.3, 1.18, 1.28), shadeBias: 0.2, phase: 0, innerCount: 46, outerCount: 92 },
    { center: new THREE.Vector3(1.46, 5.18, -0.92), radii: new THREE.Vector3(1.04, 0.88, 1.06), shadeBias: 0.14, phase: 0.7, innerCount: 34, outerCount: 66 },
    { center: new THREE.Vector3(-1.38, 4.92, 0.86), radii: new THREE.Vector3(1.16, 0.94, 1.12), shadeBias: 0.16, phase: 1.3, innerCount: 38, outerCount: 76 },
    { center: new THREE.Vector3(-0.56, 3.96, 1.12), radii: new THREE.Vector3(0.84, 0.66, 0.86), shadeBias: 0.12, phase: 1.9, innerCount: 24, outerCount: 48 },
    { center: new THREE.Vector3(-1.18, 3.26, -1.08), radii: new THREE.Vector3(1.06, 0.94, 1.06), shadeBias: -0.46, phase: 2.5, innerCount: 32, outerCount: 64 },
    { center: new THREE.Vector3(1.38, 3.88, 0.88), radii: new THREE.Vector3(1.08, 0.78, 1.04), shadeBias: 0.16, phase: 3.1, innerCount: 34, outerCount: 68 },
    { center: new THREE.Vector3(0.14, 5.08, -1.22), radii: new THREE.Vector3(1.06, 0.92, 1.06), shadeBias: -0.18, phase: 3.8, innerCount: 30, outerCount: 58 },
    { center: new THREE.Vector3(1.04, 3.72, -0.94), radii: new THREE.Vector3(0.88, 0.72, 0.88), shadeBias: -0.24, phase: 4.5, innerCount: 24, outerCount: 46 },
  ];

  const dummy = new THREE.Object3D();
  const tmpDir = new THREE.Vector3();
  const tmpPos = new THREE.Vector3();

  // Inner leaf tufts
  const innerCardGeo = buildCrossedTuftGeo(0.88);
  let totalInnerCards = 0;
  for (let c = 0; c < canopyClusters.length; c++) totalInnerCards += canopyClusters[c].innerCount;
  const innerNormAttr = new Float32Array(totalInnerCards * 3);
  const innerMetaAttr = new Float32Array(totalInnerCards * 4);
  const innerMatrices = new Float32Array(totalInnerCards * 16);
  let innerIdx = 0;
  for (let c = 0; c < canopyClusters.length; c++) {
    const cl = canopyClusters[c];
    for (let i = 0; i < cl.innerCount; i++) {
      const u = (i + 0.5) / cl.innerCount;
      const phi = Math.acos(1 - 2 * u);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i + (rand() - 0.5) * 0.7;
      const rIn = 0.18 + Math.sqrt(rand()) * 0.48;
      tmpDir.set(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)).normalize();
      tmpPos.set(cl.center.x + tmpDir.x * cl.radii.x * rIn, cl.center.y + tmpDir.y * cl.radii.y * rIn, cl.center.z + tmpDir.z * cl.radii.z * rIn);
      dummy.position.copy(tmpPos);
      dummy.rotation.set((rand() - 0.5) * Math.PI, rand() * Math.PI * 2, (rand() - 0.5) * Math.PI);
      const sc = (0.78 + rand() * 0.44) * (cl.radii.x / 1.12);
      dummy.scale.set(sc, sc * (0.88 + rand() * 0.24), sc);
      dummy.updateMatrix();
      dummy.matrix.toArray(innerMatrices, innerIdx * 16);
      const softN = tmpDir.clone().add(new THREE.Vector3(0.05, 0.12, 0.05)).normalize();
      innerNormAttr[innerIdx * 3 + 0] = softN.x;
      innerNormAttr[innerIdx * 3 + 1] = softN.y;
      innerNormAttr[innerIdx * 3 + 2] = softN.z;
      innerMetaAttr[innerIdx * 4 + 0] = cl.shadeBias;
      innerMetaAttr[innerIdx * 4 + 1] = cl.phase + rand() * 1.4;
      innerMetaAttr[innerIdx * 4 + 2] = (rand() - 0.5) * 2;
      innerMetaAttr[innerIdx * 4 + 3] = rand(); // bareness threshold
      innerIdx++;
    }
  }
  innerCardGeo.setAttribute('aClusterNormal', new THREE.InstancedBufferAttribute(innerNormAttr, 3));
  innerCardGeo.setAttribute('aCardMeta', new THREE.InstancedBufferAttribute(innerMetaAttr, 4));
  innerCardGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 4.6, 0), 4.5);

  // Outer leaf clouds
  const leafCardGeo = buildCrossedTuftGeo(0.82);
  let totalLeafCards = 0;
  for (let c = 0; c < canopyClusters.length; c++) totalLeafCards += canopyClusters[c].outerCount;
  const cardNormalAttr = new Float32Array(totalLeafCards * 3);
  const cardMetaAttr = new Float32Array(totalLeafCards * 4);
  const outerMatrices = new Float32Array(totalLeafCards * 16);
  let cardIdx = 0;
  for (let c = 0; c < canopyClusters.length; c++) {
    const cl = canopyClusters[c];
    for (let i = 0; i < cl.outerCount; i++) {
      const u = (i + 0.5) / cl.outerCount;
      const phi = Math.acos(1 - 2 * u);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i + (rand() - 0.5) * 0.5;
      const rShell = 0.62 + rand() * 0.38;
      tmpDir.set(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)).normalize();
      tmpPos.set(cl.center.x + tmpDir.x * cl.radii.x * rShell, cl.center.y + tmpDir.y * cl.radii.y * rShell, cl.center.z + tmpDir.z * cl.radii.z * rShell);
      dummy.position.copy(tmpPos);
      dummy.lookAt(tmpPos.x + tmpDir.x, tmpPos.y + tmpDir.y * 0.82 + 0.12, tmpPos.z + tmpDir.z);
      dummy.rotateZ(rand() * Math.PI * 2);
      const sc = (0.72 + rand() * 0.44) * (cl.radii.x / 1.12);
      dummy.scale.set(sc, sc * (0.88 + rand() * 0.24), sc);
      dummy.updateMatrix();
      dummy.matrix.toArray(outerMatrices, cardIdx * 16);
      const softN = tmpDir.clone().add(new THREE.Vector3(0.08, 0.16, 0.08)).normalize();
      cardNormalAttr[cardIdx * 3 + 0] = softN.x;
      cardNormalAttr[cardIdx * 3 + 1] = softN.y;
      cardNormalAttr[cardIdx * 3 + 2] = softN.z;
      cardMetaAttr[cardIdx * 4 + 0] = cl.shadeBias;
      cardMetaAttr[cardIdx * 4 + 1] = cl.phase + rand() * 1.4;
      cardMetaAttr[cardIdx * 4 + 2] = (rand() - 0.5) * 2;
      cardMetaAttr[cardIdx * 4 + 3] = rand(); // bareness threshold
      cardIdx++;
    }
  }
  leafCardGeo.setAttribute('aClusterNormal', new THREE.InstancedBufferAttribute(cardNormalAttr, 3));
  leafCardGeo.setAttribute('aCardMeta', new THREE.InstancedBufferAttribute(cardMetaAttr, 4));
  leafCardGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 4.6, 0), 4.5);

  // Sunlit crown sprigs
  const sunlitCount = 56;
  const sunlitGeo = new THREE.PlaneGeometry(0.64, 0.64, 1, 1);
  const sunlitMeta = new Float32Array(sunlitCount * 4);
  const sunlitMatrices = new Float32Array(sunlitCount * 16);
  const litClusters = [0, 1, 2, 3, 5];
  for (let i = 0; i < sunlitCount; i++) {
    const cl = canopyClusters[litClusters[i % litClusters.length]];
    tmpDir.set(0.2 + rand() * 0.8, 0.4 + rand() * 0.6, -0.2 + rand() * 0.85).normalize();
    tmpPos.set(cl.center.x + tmpDir.x * cl.radii.x * (0.84 + rand() * 0.15), cl.center.y + tmpDir.y * cl.radii.y * (0.84 + rand() * 0.14), cl.center.z + tmpDir.z * cl.radii.z * (0.82 + rand() * 0.14));
    dummy.position.copy(tmpPos);
    dummy.lookAt(tmpPos.x + tmpDir.x, tmpPos.y + tmpDir.y, tmpPos.z + tmpDir.z);
    dummy.rotateZ(rand() * Math.PI * 2);
    const sc = 0.52 + rand() * 0.36;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    dummy.matrix.toArray(sunlitMatrices, i * 16);
    sunlitMeta[i * 4 + 0] = rand() * 6.28318;
    sunlitMeta[i * 4 + 1] = rand();
  }
  sunlitGeo.setAttribute('aSunMeta', new THREE.InstancedBufferAttribute(sunlitMeta, 4));
  sunlitGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5.2, 0), 4.2);

  for (let i = 0; i < 48; i++) rand();

  // Falling leaves (Layer 7)
  const heroLeafCount = 108;
  const heroLeafGeo = build3DLeafGeometry(0.44, 0.28);
  const leafOriginAttr = new Float32Array(heroLeafCount * 3);
  const leafParamAttr = new Float32Array(heroLeafCount * 4);
  for (let i = 0; i < heroLeafCount; i++) {
    const cl = canopyClusters[i % canopyClusters.length];
    const ang = rand() * Math.PI * 2;
    const elev = (rand() - 0.35) * 1.3;
    leafOriginAttr[i * 3 + 0] = cl.center.x + Math.cos(ang) * cl.radii.x * (0.65 + rand() * 0.35);
    leafOriginAttr[i * 3 + 1] = cl.center.y + elev * cl.radii.y * 0.55;
    leafOriginAttr[i * 3 + 2] = cl.center.z + Math.sin(ang) * cl.radii.z * (0.65 + rand() * 0.35);
    const isEarlyGust = i < 28;
    const isAmbient = i >= 28 && i < 42;
    leafParamAttr[i * 4 + 0] = isEarlyGust ? 1.25 + rand() * 1.35 : isAmbient ? rand() * 9.2 : 2.1 + Math.pow(rand(), 1.2) * 3.1;
    leafParamAttr[i * 4 + 1] = 2.8 + rand() * 2.1;
    leafParamAttr[i * 4 + 2] = rand();
    const tier = i % 20;
    leafParamAttr[i * 4 + 3] = tier < 3 ? 1.22 + rand() * 0.32 : tier < 14 ? 0.82 + rand() * 0.28 : 0.56 + rand() * 0.2;
  }
  heroLeafGeo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(leafOriginAttr, 3));
  heroLeafGeo.setAttribute('aParam', new THREE.InstancedBufferAttribute(leafParamAttr, 4));
  heroLeafGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 4.0, 0), 6.0);

  // Micro leaf slivers (Layer 8)
  const microCount = 96;
  const microGeo = new THREE.PlaneGeometry(0.2, 0.12, 1, 1);
  const microOrigin = new Float32Array(microCount * 3);
  const microParam = new Float32Array(microCount * 4);
  for (let i = 0; i < microCount; i++) {
    const cl = canopyClusters[i % canopyClusters.length];
    const a = rand() * Math.PI * 2;
    microOrigin[i * 3 + 0] = cl.center.x + Math.cos(a) * cl.radii.x * 0.85;
    microOrigin[i * 3 + 1] = cl.center.y + (rand() - 0.5) * cl.radii.y;
    microOrigin[i * 3 + 2] = cl.center.z + Math.sin(a) * cl.radii.z * 0.85;
    microParam[i * 4 + 0] = i < 26 ? 1.4 + rand() * 1.35 : 1.95 + rand() * 3.5;
    microParam[i * 4 + 1] = 1.9 + rand() * 1.6;
    microParam[i * 4 + 2] = rand();
    microParam[i * 4 + 3] = 0.65 + rand() * 0.68;
  }
  microGeo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(microOrigin, 3));
  microGeo.setAttribute('aParam', new THREE.InstancedBufferAttribute(microParam, 4));
  microGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 4.0, 0), 6.0);

  // Wind ribbons (Layer 9)
  const ribbonGeo = mergeIndexedGeometries([
    buildWindRibbon([new THREE.Vector3(-3.3, 5.1, 0.35), new THREE.Vector3(-1.9, 6.45, 1.05), new THREE.Vector3(0.35, 7.15, 0.85), new THREE.Vector3(2.35, 6.2, 0.3), new THREE.Vector3(3.65, 4.75, -0.35)], 0.34, 0),
    buildWindRibbon([new THREE.Vector3(-3.1, 3.6, -0.35), new THREE.Vector3(-1.6, 2.75, 0.85), new THREE.Vector3(0.75, 3.35, 1.15), new THREE.Vector3(2.45, 3.85, 0.65), new THREE.Vector3(3.75, 2.35, -0.25)], 0.3, 1),
    buildWindRibbon([new THREE.Vector3(-2.4, 6.8, -0.65), new THREE.Vector3(-0.2, 7.35, 0.35), new THREE.Vector3(2.1, 6.55, -0.15), new THREE.Vector3(3.6, 5.45, -0.7)], 0.26, 2),
  ]);

  // Pigment wisps (Layer 10)
  const puffCount = 20;
  const puffGeo = new THREE.PlaneGeometry(1.55, 0.85);
  const puffOrigin = new Float32Array(puffCount * 3);
  const puffParam = new Float32Array(puffCount * 4);
  for (let i = 0; i < puffCount; i++) {
    const cl = canopyClusters[i % canopyClusters.length];
    puffOrigin[i * 3 + 0] = cl.center.x + (0.25 + rand() * 0.75) * cl.radii.x;
    puffOrigin[i * 3 + 1] = cl.center.y + (rand() - 0.5) * cl.radii.y * 0.8;
    puffOrigin[i * 3 + 2] = cl.center.z + (rand() - 0.5) * cl.radii.z * 0.5;
    puffParam[i * 4 + 0] = 1.85 + rand() * 2.2;
    puffParam[i * 4 + 1] = 1.9 + rand() * 1.2;
    puffParam[i * 4 + 2] = rand();
    puffParam[i * 4 + 3] = 0.72 + rand() * 0.6;
  }
  puffGeo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(puffOrigin, 3));
  puffGeo.setAttribute('aParam', new THREE.InstancedBufferAttribute(puffParam, 4));
  puffGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 4.5, 0), 6.0);

  // Sun dappled motes (Layer 11)
  const moteCount = 86;
  const motePos = new Float32Array(moteCount * 3);
  const moteSeed = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    const cl = canopyClusters[i % canopyClusters.length];
    motePos[i * 3 + 0] = cl.center.x + (rand() - 0.5) * cl.radii.x * 2.5;
    motePos[i * 3 + 1] = Math.max(0.9, cl.center.y + (rand() - 0.5) * cl.radii.y * 2.2);
    motePos[i * 3 + 2] = cl.center.z + (rand() - 0.5) * cl.radii.z * 2.2;
    moteSeed[i * 3 + 0] = rand() * 6.28318;
    moteSeed[i * 3 + 1] = 1 + Math.floor(rand() * 2);
    moteSeed[i * 3 + 2] = rand();
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(moteSeed, 3));
  moteGeo.computeBoundingSphere();

  // Dappled light veils (Layer 12)
  const veilGeo = mergeIndexedGeometries([
    buildLightVeil(0.72, 5.25, 0.85, 1.15, 4.6, -0.52, 0),
    buildLightVeil(1.48, 4.3, 0.55, 1, 4, -0.54, 1),
    buildLightVeil(-0.32, 4.8, 0.9, 0.92, 3.7, -0.48, 2),
    buildSideLightVeil(0.65, 5.1, 0.45, 1.1, 4.4, 0.48, 3),
    buildSideLightVeil(-0.45, 4.65, -0.55, 0.95, 3.8, 0.44, 4),
  ]);

  // Dew droplet streaks (Layer 13)
  const dewCount = 26;
  const dewGeo = new THREE.PlaneGeometry(0.044, 0.16, 1, 1);
  const dewOrigin = new Float32Array(dewCount * 3);
  const dewParam = new Float32Array(dewCount * 4);
  for (let i = 0; i < dewCount; i++) {
    const cl = canopyClusters[i % canopyClusters.length];
    dewOrigin[i * 3 + 0] = cl.center.x + (rand() - 0.5) * cl.radii.x * 1.3;
    dewOrigin[i * 3 + 1] = cl.center.y - cl.radii.y * (0.35 + rand() * 0.45);
    dewOrigin[i * 3 + 2] = cl.center.z + (rand() - 0.5) * cl.radii.z * 1.1;
    dewParam[i * 4 + 0] = 2.15 + rand() * 1.35;
    dewParam[i * 4 + 1] = 0.82 + rand() * 0.42;
    dewParam[i * 4 + 2] = rand();
    dewParam[i * 4 + 3] = 0.78 + rand() * 0.48;
  }
  dewGeo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(dewOrigin, 3));
  dewGeo.setAttribute('aParam', new THREE.InstancedBufferAttribute(dewParam, 4));
  dewGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3.8, 0), 5.0);

  // Outer fringe leaf bouquets (Layer 14)
  const bouquetCount = 70;
  const fringeCount = 210;
  const fringeGeo = new THREE.PlaneGeometry(0.24, 0.14, 1, 1);
  const fringeNorm = new Float32Array(fringeCount * 3);
  const fringeMeta = new Float32Array(fringeCount * 4);
  const fringeMatrices = new Float32Array(fringeCount * 16);
  let fIdx = 0;
  for (let b = 0; b < bouquetCount; b++) {
    const cl = canopyClusters[b % 8];
    const u = rand();
    const phi = Math.acos(1 - 2 * u);
    const theta = rand() * Math.PI * 2;
    tmpDir.set(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)).normalize();
    const rBase = 0.94 + rand() * 0.14;
    const bx = cl.center.x + tmpDir.x * cl.radii.x * rBase;
    const by = cl.center.y + tmpDir.y * cl.radii.y * rBase;
    const bz = cl.center.z + tmpDir.z * cl.radii.z * rBase;
    const bPhase = cl.phase + rand() * 6.28318;
    const softN = tmpDir.clone().add(new THREE.Vector3(0.08, 0.16, 0.08)).normalize();
    for (let k = -1; k <= 1; k++) {
      const spread = k * 0.12;
      tmpPos.set(bx + tmpDir.x * (k === 0 ? 0.08 : 0) - tmpDir.y * spread, by + tmpDir.y * (k === 0 ? 0.08 : 0) + tmpDir.x * spread, bz + (rand() - 0.5) * 0.08);
      dummy.position.copy(tmpPos);
      dummy.lookAt(tmpPos.x + tmpDir.x, tmpPos.y + tmpDir.y, tmpPos.z + tmpDir.z);
      dummy.rotateZ(Math.atan2(tmpDir.y, tmpDir.x) + k * 0.35 + (rand() - 0.5) * 0.25);
      const sc = (0.72 + rand() * 0.52) * (k === 0 ? 1.12 : 0.92);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      dummy.matrix.toArray(fringeMatrices, fIdx * 16);
      fringeNorm[fIdx * 3 + 0] = softN.x;
      fringeNorm[fIdx * 3 + 1] = softN.y;
      fringeNorm[fIdx * 3 + 2] = softN.z;
      fringeMeta[fIdx * 4 + 0] = cl.shadeBias;
      fringeMeta[fIdx * 4 + 1] = bPhase;
      fringeMeta[fIdx * 4 + 2] = rand(); // bareness threshold
      fIdx++;
    }
  }
  fringeGeo.setAttribute('aClusterNormal', new THREE.InstancedBufferAttribute(fringeNorm, 3));
  fringeGeo.setAttribute('aCardMeta', new THREE.InstancedBufferAttribute(fringeMeta, 4));
  fringeGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 4.8, 0), 4.5);

  // Vortex swirls (Layer 15)
  const vortexGeo = mergeIndexedGeometries([
    buildVortexWash(1.35, 4.1, 0.85, 0.52, 1.15, 0),
    buildVortexWash(0.75, 3.3, 0.65, 0.58, 1.05, 1),
  ]);

  sharedAssets = {
    textures: { leafClusterTex, singleLeafTex, windBrushTex, pigmentWispTex },
    trunkGeo,
    twigGeo,
    innerCardGeo,
    innerMatrices,
    totalInnerCards,
    leafCardGeo,
    outerMatrices,
    totalLeafCards,
    sunlitGeo,
    sunlitMatrices,
    sunlitCount,
    heroLeafGeo,
    heroLeafCount,
    microGeo,
    microCount,
    ribbonGeo,
    puffGeo,
    puffCount,
    moteGeo,
    veilGeo,
    dewGeo,
    dewCount,
    fringeGeo,
    fringeMatrices,
    fringeCount,
    vortexGeo,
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
    -0.36;
  return ambient + gust * 1.18 + rebound;
}

const NIGHT_GLSL = `
  col = mix(col, col * vec3(0.16, 0.24, 0.42), uNightMix * 0.90);
`;

const matSetCache = new Map();

export function getTree1MaterialSet(paletteKey) {
  if (matSetCache.has(paletteKey)) return matSetCache.get(paletteKey);

  const shared = getSharedTree1Assets();
  const pal = getPalette(paletteKey);

  const sharedUniforms = {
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
    uGlowColor: { value: new THREE.Color(pal.glowColor) },
  };

  const trunkMat = new THREE.ShaderMaterial({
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
        float hNorm = clamp(position.y / 7.4, 0.0, 1.0);
        float bendFactor = hNorm * hNorm * w.trunkBend * uWindStrength;
        vec3 pos = position;
        pos.xz += w.localDir * (bendFactor * 0.62);
        pos.y -= abs(bendFactor) * hNorm * 0.10;
        vec3 nrm = normal;
        nrm.xz -= w.localDir * (hNorm * w.trunkBend * uWindStrength * 0.14);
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
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndl = dot(N, normalize(uLightDir));
        float paper = noise2(vLocalPos.xy * 6.5 + vLocalPos.zy * 4.5) * 0.65 + noise2(vLocalPos.xy * 15.0) * 0.35;
        float dryBrush = noise2(vec2(vUv.x * 28.0, vLocalPos.y * 2.4)) * 0.65 + noise2(vec2(vUv.x * 54.0, vLocalPos.y * 5.2)) * 0.35;
        float whiteEdge = 1.12 + (dryBrush - 0.5) * 0.48 + sin(vUv.x * 6.28318 - 0.8) * 0.14;
        float isMainTrunk = 1.0 - step(0.5, vExtra.y);
        float whiteMask = isMainTrunk * (1.0 - smoothstep(whiteEdge - 0.05, whiteEdge + 0.05, vLocalPos.y));
        vec3 paintedWhite = uBarkWhite * mix(vec3(0.96, 0.97, 0.95), vec3(0.90, 0.92, 0.90), uBgLightness * 0.55);
        vec3 baseCol = mix(uBarkColor, paintedWhite, whiteMask);
        float litBand = smoothstep(-0.22, 0.28, ndl + (paper - 0.5) * 0.20 * uGrain);
        float hiBand = smoothstep(0.48, 0.78, ndl + (paper - 0.5) * 0.14);
        vec3 shadowTint = mix(vec3(0.40, 0.48, 0.46), vec3(0.48, 0.55, 0.54), whiteMask);
        vec3 litTint = mix(vec3(1.06, 1.05, 1.00), vec3(1.02, 1.01, 0.98), whiteMask);
        vec3 col = baseCol * mix(shadowTint, litTint, litBand);
        col += baseCol * hiBand * 0.11;
        col *= 1.0 - 0.24 * smoothstep(3.2, 5.4, vLocalPos.y);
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

  const twigMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    side: THREE.FrontSide,
    vertexShader: `
      uniform float uWindStrength;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      ${WIND_GLSL_VERTEX}
      void main() {
        TreeWind w = evalTreeWind(modelMatrix);
        float hNorm = clamp(position.y / 7.4, 0.0, 1.0);
        float bend = hNorm * hNorm * w.canopyBend * uWindStrength;
        vec3 pos = position;
        pos.xz += w.localDir * (bend * 0.72);
        pos.y -= abs(bend) * hNorm * 0.10;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uLightDir;
      uniform vec3 uBarkColor;
      uniform float uNightMix;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      ${CUTOUT_GLSL_FRAGMENT}
      void main() {
        float ndl = dot(normalize(vNormal), normalize(uLightDir)) * 0.5 + 0.5;
        vec3 col = uBarkColor * mix(0.42, 0.78, smoothstep(0.2, 0.85, ndl));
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
        vec3 pLocal = position * mix(1.0, 0.55, uBareness);
        vec4 instLocal = instanceMatrix * vec4(pLocal, 1.0);
        float hNorm = clamp(instLocal.y / 7.4, 0.0, 1.0);
        float bend = hNorm * hNorm * w.canopyBend * uWindStrength;
        float phase = aCardMeta.y;
        float tAnim = uSimTime * max(0.05, uWindSpeed) + w.seed;
        vec2 perp = vec2(-w.localDir.y, w.localDir.x);
        instLocal.xz += w.localDir * (bend * 0.74) + perp * (sin(tAnim * 5.9 + phase) * 0.036 * w.flutter * (0.35 + 0.65 * uWindStrength));
        instLocal.y -= abs(bend) * hNorm * 0.11;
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
        vec3 pLocal = position * mix(1.0, 0.55, uBareness);
        vec4 instLocal = instanceMatrix * vec4(pLocal, 1.0);
        float hNorm = clamp(instLocal.y / 7.4, 0.0, 1.0);
        float bend = hNorm * hNorm * w.canopyBend * uWindStrength;
        float phase = aCardMeta.y;
        float edgeWeight = length(uv - 0.5) * 2.0;
        float tAnim = uSimTime * max(0.05, uWindSpeed) + w.seed;
        float gustFlutter = sin(tAnim * 7.3 + phase * 3.1 + instLocal.x * 2.2) * 0.072 * w.flutter * edgeWeight * (0.35 + 0.65 * uWindStrength);
        float calmSway = sin(tAnim * 2.7 + phase + instLocal.y * 0.8) * 0.028 * edgeWeight;
        vec2 perp = vec2(-w.localDir.y, w.localDir.x);
        instLocal.xz += w.localDir * (bend * 0.82 + gustFlutter * 0.6 + calmSway) + perp * (cos(tAnim * 5.3 + phase * 2.0) * 0.032 * w.flutter * edgeWeight + gustFlutter * 0.45);
        instLocal.y -= abs(bend) * hNorm * 0.12 - cos(tAnim * 5.9 + phase) * 0.024 * w.flutter * edgeWeight;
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
      float hash21(vec2 p) { p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.5); return fract(p.x * p.y); }
      float noise2(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.44) discard;
        vec3 N = normalize(vClusterNormal);
        vec3 L = normalize(uLightDir);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float paper = (noise2(vWorldPos.xy * 11.0) * 0.65 + noise2(vWorldPos.xy * 26.0) * 0.35 - 0.5) * 0.12 * uGrain;
        float underAO = clamp(N.y, -1.0, 1.0) * 0.22;
        float ndl = dot(N, L) * 0.42 + 0.50 + vCardMeta.x + underAO;
        float brushLum = (tex.r - 0.72) * 0.56;
        float tone = clamp(ndl + brushLum + vCardMeta.z * 0.13 + paper, 0.0, 1.0);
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
        float hNorm = clamp(instLocal.y / 7.4, 0.0, 1.0);
        float bend = hNorm * hNorm * w.canopyBend * uWindStrength;
        float phase = aSunMeta.x;
        float tAnim = uSimTime * max(0.05, uWindSpeed) + w.seed;
        vec2 perp = vec2(-w.localDir.y, w.localDir.x);
        instLocal.xz += w.localDir * (bend * 0.86) + (w.localDir * 0.7 + perp * 0.7) * (sin(tAnim * 6.3 + phase) * 0.058 * (0.25 + w.flutter));
        instLocal.y -= abs(bend) * hNorm * 0.12;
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
        float hNorm = clamp(instLocal.y / 7.4, 0.0, 1.0);
        float bend = hNorm * hNorm * w.canopyBend * uWindStrength;
        float ph = aCardMeta.y;
        float tAnim = uSimTime * max(0.05, uWindSpeed) + w.seed;
        vec2 perp = vec2(-w.localDir.y, w.localDir.x);
        instLocal.xz += w.localDir * (bend * 0.88) + (w.localDir * 0.65 + perp * 0.75) * (sin(tAnim * 7.8 + ph) * 0.075 * (0.25 + w.flutter));
        instLocal.y -= abs(bend) * hNorm * 0.12 - cos(tAnim * 6.5 + ph) * 0.03 * w.flutter;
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
        if (tex.a < 0.38) discard;
        float ndl = dot(normalize(vClusterNormal), normalize(uLightDir)) * 0.44 + 0.48 + vCardMeta.x;
        vec3 col = mix(uLeafShadow, uLeafMid, smoothstep(0.10, 0.52, ndl));
        col = mix(col, uLeafLight, smoothstep(0.54, 0.88, ndl));
        col *= (0.86 + tex.r * 0.20);
        ${NIGHT_GLSL}
        applyTreeCutout(vWorldPos, col);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const heroLeafMat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, sharedUniforms, { uMap: { value: shared.textures.singleLeafTex } }),
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float uWindStrength;
      uniform float uDensity;
      uniform float uCycle;
      uniform float uBareness;
      attribute vec3 aOrigin;
      attribute vec4 aParam;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vSeed;
      varying float vFacing;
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
        if (aParam.z > uDensity * (1.0 - uBareness * 0.85)) { vAlpha = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        TreeWind w = evalTreeWind(modelMatrix);
        float rawT = uSimTime * max(0.05, uWindSpeed) + w.timeOffset - aParam.x;
        float localT = mod(mod(rawT, uCycle) + uCycle, uCycle);
        float age = localT / aParam.y;
        if (age < 0.0 || age > 1.0) { vAlpha = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        float windPush = (1.65 + aParam.z * 1.75) * (0.45 + 0.65 * uWindStrength) * (0.55 + 0.55 * w.gust);
        float glideFreq = 3.2 + aParam.z * 2.5;
        vec2 perp = vec2(-w.localDir.y, w.localDir.x);
        float alongOff = windPush * pow(age, 0.82) + sin(age * glideFreq + aParam.z * 12.0) * 0.48 * age;
        float crossOff = cos(age * glideFreq * 0.9 + aParam.z * 9.0) * 0.55 * age + (aParam.z - 0.5) * 0.95 * age;
        vec2 xzOff = w.localDir * alongOff + perp * crossOff;
        float yOff = -(0.55 * age + 3.65 * age * age) * (0.85 + 0.3 * aParam.z) + sin(age * glideFreq * 1.5 + aParam.z * 6.0) * 0.16;
        vec3 worldCenter = aOrigin + vec3(xzOff.x, yOff, xzOff.y);
        float groundFade = smoothstep(0.10, 0.58, worldCenter.y);
        vAlpha = smoothstep(0.0, 0.08, age) * (1.0 - smoothstep(0.78, 1.0, age)) * groundFade;
        vec3 rotAngles = vec3(age * (3.8 + aParam.z * 3.0) + aParam.z * 6.28, age * (2.8 + aParam.z * 2.0) + sin(age * glideFreq) * 0.85, sin(age * glideFreq + aParam.z * 4.0) * 1.15);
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
      void main() {
        if (vAlpha <= 0.01) discard;
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.25) discard;
        vec3 col = mix(uLeafMid, uLeafLight, smoothstep(0.14, 0.74, vSeed * 0.45 + vFacing * 0.65));
        col = mix(uLeafShadow * 1.18, col, 0.42 + 0.58 * vFacing);
        col = mix(col, uGlowColor, pow(vFacing, 2.6) * 0.28);
        col *= (0.88 + tex.r * 0.24);
        ${NIGHT_GLSL}
        gl_FragColor = vec4(col, tex.a * vAlpha);
      }
    `,
  });

  const microMat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, sharedUniforms, { uMap: { value: shared.textures.singleLeafTex } }),
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float uWindStrength;
      uniform float uDensity;
      uniform float uCycle;
      uniform float uBareness;
      attribute vec3 aOrigin;
      attribute vec4 aParam;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vSeed;
      varying float vFlip;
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
        if (aParam.z > uDensity * (1.0 - uBareness * 0.85)) { vAlpha = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        TreeWind w = evalTreeWind(modelMatrix);
        float rawT = uSimTime * max(0.05, uWindSpeed) + w.timeOffset - aParam.x;
        float localT = mod(mod(rawT, uCycle) + uCycle, uCycle);
        float age = localT / aParam.y;
        if (age < 0.0 || age > 1.0) { vAlpha = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        float sweep = (2.15 + aParam.z * 1.85) * (0.42 + 0.68 * uWindStrength) * (0.55 + 0.55 * w.gust);
        vec2 perp = vec2(-w.localDir.y, w.localDir.x);
        vec2 xzOff = w.localDir * (sweep * pow(age, 0.78) + sin(age * 8.0 + aParam.z * 10.0) * 0.28) + perp * (cos(age * 5.0 + aParam.z * 8.0) * 0.48 * age);
        vec3 pos = aOrigin + vec3(xzOff.x, -2.1 * age * age + sin(age * 6.0 + aParam.z * 7.0) * 0.28, xzOff.y);
        float groundFade = smoothstep(0.12, 0.55, pos.y);
        vAlpha = smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(0.72, 1.0, age)) * groundFade;
        mat3 R = rotXYZ(vec3(age * 6.5 + aParam.z * 6.28, age * 5.2 + aParam.z * 4.1, age * 8.0 + aParam.z * 3.3));
        vec3 rp = R * (position * aParam.w);
        vFlip = abs((R * vec3(0.0, 0.0, 1.0)).y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos + rp, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uLeafLight;
      uniform vec3 uLeafMid;
      uniform float uNightMix;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vSeed;
      varying float vFlip;
      void main() {
        if (vAlpha <= 0.01) discard;
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.28) discard;
        vec3 col = mix(uLeafMid, uLeafLight, clamp(vSeed * 0.55 + vFlip * 0.55, 0.0, 1.0)) * (0.88 + tex.r * 0.2);
        ${NIGHT_GLSL}
        gl_FragColor = vec4(col, tex.a * vAlpha * 0.90);
      }
    `,
  });

  const ribbonMat = new THREE.ShaderMaterial({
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
        pos.y += sin(uv.x * 9.0 - vTreeTime * wBase * 6.0 + vRibbonIdx * 2.0) * 0.12;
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
        float head = fract((vTreeTime / uCycle) * 4.0 - 0.52 - vRibbonIdx * 0.16);
        float dist = vUv.x - head;
        float packet = smoothstep(-0.62, -0.08, dist) * (1.0 - smoothstep(0.0, 0.20, dist));
        vec2 scrollUv = vec2(vUv.x * 1.2 - (vTreeTime / uCycle) * 5.0, vUv.y);
        float brush = texture2D(uBrushMap, scrollUv).a;
        float envFade = pow(sin(vUv.x * 3.14159), 1.1) * sin(vUv.y * 3.14159);
        float bgBoost = 1.0 + 0.35 * uBgLightness;
        float alpha = clamp(brush * packet * envFade * (0.20 + 0.80 * clamp(vTreeGust, 0.0, 1.2)) * 0.72 * uRibbonOpacity * bgBoost, 0.0, 0.75);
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
        vec2 driftXZ = w.localDir * (age * 1.85 * uWindStrength * (0.55 + 0.55 * w.gust));
        vec3 center = aOrigin + vec3(driftXZ.x, age * 0.10 - age * age * 0.32, driftXZ.y);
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
        vec3 center = aOrigin + vec3(pushXZ.x, -4.6 * age * age, pushXZ.y);
        float groundFade = smoothstep(0.15, 0.55, center.y);
        vAlpha = smoothstep(0.0, 0.14, age) * (1.0 - smoothstep(0.70, 1.0, age)) * groundFade;
        vec3 velWorld = vec3(w.localDir.x * 0.85 * uWindStrength, -9.2 * max(age, 0.08), w.localDir.y * 0.85 * uWindStrength);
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

  const vortexMat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, sharedUniforms, { uBrushMap: { value: shared.textures.windBrushTex } }),
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float uCycle;
      attribute vec4 aExtra;
      varying vec2 vUv;
      varying float vId;
      varying float vTreeTime;
      varying float vTreeGust;
      ${WIND_GLSL_VERTEX}
      void main() {
        vUv = uv;
        vId = aExtra.x;
        TreeWind w = evalTreeWind(modelMatrix);
        vTreeGust = w.gust;
        float rawT = uSimTime * max(0.05, uWindSpeed) + w.timeOffset;
        vTreeTime = mod(mod(rawT, uCycle) + uCycle, uCycle);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uBrushMap;
      uniform float uCycle;
      uniform float uRibbonOpacity;
      uniform float uBgLightness;
      uniform float uNightMix;
      uniform vec3 uLeafLight;
      uniform vec3 uLeafMid;
      uniform vec3 uLeafShadow;
      uniform vec3 uGlowColor;
      varying vec2 vUv;
      varying float vId;
      varying float vTreeTime;
      varying float vTreeGust;
      void main() {
        float windowA = smoothstep(2.9, 4.0, vTreeTime) * (1.0 - smoothstep(6.6, 8.2, vTreeTime));
        float brush = texture2D(uBrushMap, vec2(vUv.x * 1.2 - (vTreeTime / uCycle) * 4.0, vUv.y)).a;
        float env = sin(vUv.x * 3.14159) * pow(sin(vUv.y * 3.14159), 1.2);
        float a = clamp(brush * env * windowA * (0.45 + 0.55 * clamp(vTreeGust, 0.0, 1.2)) * 0.58 * uRibbonOpacity * (1.0 + 0.30 * uBgLightness), 0.0, 0.70);
        if (a < 0.01) discard;
        vec3 darkCol = mix(uLeafLight, uGlowColor, 0.52);
        vec3 lightCol = mix(uLeafShadow, uLeafMid, 0.52);
        vec3 col = mix(darkCol, lightCol, uBgLightness);
        ${NIGHT_GLSL}
        gl_FragColor = vec4(col, a);
      }
    `,
  });

  const trunkDepthMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    side: THREE.FrontSide,
    vertexShader: `
      uniform float uWindStrength;
      ${WIND_GLSL_VERTEX}
      void main() {
        TreeWind w = evalTreeWind(modelMatrix);
        float hNorm = clamp(position.y / 7.4, 0.0, 1.0);
        float bendFactor = hNorm * hNorm * w.trunkBend * uWindStrength;
        vec3 pos = position;
        pos.xz += w.localDir * (bendFactor * 0.62);
        pos.y -= abs(bendFactor) * hNorm * 0.10;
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
        vec3 pLocal = position * mix(1.0, 0.55, uBareness);
        vec4 instLocal = instanceMatrix * vec4(pLocal, 1.0);
        float hNorm = clamp(instLocal.y / 7.4, 0.0, 1.0);
        float bend = hNorm * hNorm * w.canopyBend * uWindStrength;
        instLocal.xz += w.localDir * (bend * 0.82);
        instLocal.y -= abs(bend) * hNorm * 0.12;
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
    trunkMat,
    twigMat,
    innerLeafMat,
    leafCardsMat,
    sunlitMat,
    fringeMat,
    heroLeafMat,
    microMat,
    ribbonMat,
    puffMat,
    moteMat,
    veilMat,
    dewMat,
    vortexMat,
    trunkDepthMat,
    leafDepthMat,
  };
  const allMats = Object.values(materials);
  const wireMats = [
    trunkMat,
    twigMat,
    innerLeafMat,
    leafCardsMat,
    sunlitMat,
    fringeMat,
    heroLeafMat,
    microMat,
    ribbonMat,
    puffMat,
    moteMat,
    veilMat,
    dewMat,
    vortexMat,
  ];

  const api = {
    paletteKey,
    materials,
    update({ time, windStrength, windSpeed, windDir, windVariation, swayLag, grainStrength, glowIntensity, ribbonOpacity, leafDensity, desertBarenessOverride, lightDir, nightMix, cutoutCenter, cutoutEnabled, cutoutRadius, cutoutFeather }) {
      const p = getPalette(paletteKey);
      const ct = ((time % CYCLE_DURATION) + CYCLE_DURATION) % CYCLE_DURATION;
      const ctLag = (((ct - 0.24 * swayLag) % CYCLE_DURATION) + CYCLE_DURATION) % CYCLE_DURATION;
      const gust = evaluateGustEnvelope(ct);
      const trunkBend = evaluateTrunkBend(ct);
      const canopyBend = evaluateTrunkBend(ctLag) * 1.14;
      const flutter = 0.16 + gust * 1.12 + Math.abs(canopyBend - trunkBend) * 1.45;

      sharedUniforms.uTime.value = ct;
      sharedUniforms.uSimTime.value = time;
      sharedUniforms.uGust.value = gust;
      sharedUniforms.uBend.value = trunkBend;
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
      sharedUniforms.uBareness.value = paletteKey === 'desert' && desertBarenessOverride !== undefined ? desertBarenessOverride : (p.bareness || 0);
      if (lightDir) sharedUniforms.uLightDir.value.copy(lightDir);

      sharedUniforms.uLeafLight.value.set(p.leafLightColor);
      sharedUniforms.uLeafMid.value.set(p.leafMidColor);
      sharedUniforms.uLeafShadow.value.set(p.leafShadowColor);
      sharedUniforms.uBarkColor.value.set(p.barkColor);
      sharedUniforms.uBarkWhite.value.set(p.barkWhiteColor);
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

export function createTree1Instance(materialSet) {
  const shared = getSharedTree1Assets();
  const group = new THREE.Group();
  group.name = 'watercolor-tree-1';

  const core = new THREE.Group();
  core.position.set(-0.05, 0.04, 0);
  group.add(core);

  const fxGroup = new THREE.Group();
  fxGroup.name = 'fx';
  core.add(fxGroup);

  const m = materialSet.materials;

  const trunkMesh = new THREE.Mesh(shared.trunkGeo, m.trunkMat);
  trunkMesh.name = 'Layer01_WatercolorTrunk';
  trunkMesh.customDepthMaterial = m.trunkDepthMat;
  trunkMesh.castShadow = true;
  core.add(trunkMesh);

  const twigMesh = new THREE.Mesh(shared.twigGeo, m.twigMat);
  twigMesh.name = 'Layer02_InnerTwigsAndBoughs';
  core.add(twigMesh);

  const innerLeafInst = new THREE.InstancedMesh(shared.innerCardGeo, m.innerLeafMat, shared.totalInnerCards);
  innerLeafInst.name = 'Layer03_DeepInnerLeafTufts';
  innerLeafInst.instanceMatrix.array.set(shared.innerMatrices);
  innerLeafInst.instanceMatrix.needsUpdate = true;
  innerLeafInst.boundingSphere = shared.innerCardGeo.boundingSphere.clone();
  innerLeafInst.frustumCulled = true;
  core.add(innerLeafInst);

  const leafClusterInst = new THREE.InstancedMesh(shared.leafCardGeo, m.leafCardsMat, shared.totalLeafCards);
  leafClusterInst.name = 'Layer04_OuterFringedLeafClouds';
  leafClusterInst.instanceMatrix.array.set(shared.outerMatrices);
  leafClusterInst.instanceMatrix.needsUpdate = true;
  leafClusterInst.boundingSphere = shared.leafCardGeo.boundingSphere.clone();
  leafClusterInst.frustumCulled = true;
  leafClusterInst.customDepthMaterial = m.leafDepthMat;
  leafClusterInst.castShadow = true;
  core.add(leafClusterInst);

  const sunlitInst = new THREE.InstancedMesh(shared.sunlitGeo, m.sunlitMat, shared.sunlitCount);
  sunlitInst.name = 'Layer05_SunlitCrownSprigs';
  sunlitInst.instanceMatrix.array.set(shared.sunlitMatrices);
  sunlitInst.instanceMatrix.needsUpdate = true;
  sunlitInst.boundingSphere = shared.sunlitGeo.boundingSphere.clone();
  sunlitInst.frustumCulled = true;
  core.add(sunlitInst);

  const fringeInst = new THREE.InstancedMesh(shared.fringeGeo, m.fringeMat, shared.fringeCount);
  fringeInst.name = 'Layer14_OuterFringeLeafBouquets';
  fringeInst.instanceMatrix.array.set(shared.fringeMatrices);
  fringeInst.instanceMatrix.needsUpdate = true;
  fringeInst.boundingSphere = shared.fringeGeo.boundingSphere.clone();
  fringeInst.frustumCulled = true;
  core.add(fringeInst);

  // FX Layers
  const heroLeafInst = new THREE.InstancedMesh(shared.heroLeafGeo, m.heroLeafMat, shared.heroLeafCount);
  heroLeafInst.name = 'Layer07_HeroFallingLeaves';
  heroLeafInst.frustumCulled = false;
  fxGroup.add(heroLeafInst);

  const microInst = new THREE.InstancedMesh(shared.microGeo, m.microMat, shared.microCount);
  microInst.name = 'Layer08_MicroLeafSlivers';
  microInst.frustumCulled = false;
  fxGroup.add(microInst);

  const ribbonMesh = new THREE.Mesh(shared.ribbonGeo, m.ribbonMat);
  ribbonMesh.name = 'Layer09_WindBrushRibbons';
  fxGroup.add(ribbonMesh);

  const puffInst = new THREE.InstancedMesh(shared.puffGeo, m.puffMat, shared.puffCount);
  puffInst.name = 'Layer10_WatercolorPigmentWisps';
  puffInst.frustumCulled = false;
  fxGroup.add(puffInst);

  const motePoints = new THREE.Points(shared.moteGeo, m.moteMat);
  motePoints.name = 'Layer11_SunDappledMotes';
  fxGroup.add(motePoints);

  const veilMesh = new THREE.Mesh(shared.veilGeo, m.veilMat);
  veilMesh.name = 'Layer12_DappledLightVeils';
  fxGroup.add(veilMesh);

  const dewInst = new THREE.InstancedMesh(shared.dewGeo, m.dewMat, shared.dewCount);
  dewInst.name = 'Layer13_DewDropletStreaks';
  dewInst.frustumCulled = false;
  fxGroup.add(dewInst);

  const vortexMesh = new THREE.Mesh(shared.vortexGeo, m.vortexMat);
  vortexMesh.name = 'Layer15_DowndraftWatercolorSwirls';
  fxGroup.add(vortexMesh);

  function setMaterialSet(newSet) {
    const nm = newSet.materials;
    trunkMesh.material = nm.trunkMat;
    trunkMesh.customDepthMaterial = nm.trunkDepthMat;
    twigMesh.material = nm.twigMat;
    innerLeafInst.material = nm.innerLeafMat;
    leafClusterInst.material = nm.leafCardsMat;
    leafClusterInst.customDepthMaterial = nm.leafDepthMat;
    sunlitInst.material = nm.sunlitMat;
    fringeInst.material = nm.fringeMat;
    heroLeafInst.material = nm.heroLeafMat;
    microInst.material = nm.microMat;
    ribbonMesh.material = nm.ribbonMat;
    puffInst.material = nm.puffMat;
    motePoints.material = nm.moteMat;
    veilMesh.material = nm.veilMat;
    dewInst.material = nm.dewMat;
    vortexMesh.material = nm.vortexMat;
  }

  let currentLod = -1;
  function setLod(tier) {
    const t = tier >= 1 ? 1 : 0;
    if (t === currentLod) return;
    currentLod = t;
    if (t === 0) {
      twigMesh.visible = true;
      sunlitInst.visible = true;
      fringeInst.visible = true;
      leafClusterInst.count = shared.totalLeafCards;
      innerLeafInst.count = shared.totalInnerCards;
    } else {
      twigMesh.visible = false;
      sunlitInst.visible = false;
      fringeInst.visible = false;
      leafClusterInst.count = Math.max(24, Math.round(shared.totalLeafCards * 0.56));
      innerLeafInst.count = Math.max(16, Math.round(shared.totalInnerCards * 0.40));
    }
  }

  return {
    type: 'tree1',
    group,
    fxGroup,
    setMaterialSet,
    setLod,
    setCastShadow(v) {
      trunkMesh.castShadow = !!v;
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
      heroLeafInst.dispose();
      microInst.dispose();
      puffInst.dispose();
      dewInst.dispose();
    },
  };
}
