// Global Batched Far-Forest Renderer (LOD2):
// Renders ALL distant trees & bushes in just 3 InstancedMesh draw calls total
// (far-trunks, far-crowns, far-bushes), preserving 3-tone biome watercolor palettes,
// lower white trunk bands, desert bareness, gentle wind sway, and night tint.
import * as THREE from 'three';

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

function makeFarLeafClusterTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  const rand = mulberry32(9088);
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

  for (let i = 0; i < 58; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = Math.sqrt(rand()) * 112 * s;
    const x = cx + Math.cos(ang) * dist;
    const y = cy + Math.sin(ang) * dist * 0.9;
    const len = (44 + rand() * 34) * s;
    drawPointedLeaf(x, y, len, len * (0.31 + rand() * 0.12), ang + (rand() - 0.5) * 1.05, 186 + rand() * 64 - (y - cy) * 0.2, 0.96);
  }
  const sprigGroups = 24;
  for (let g = 0; g < sprigGroups; g++) {
    const baseAng = (g / sprigGroups) * Math.PI * 2 + (rand() - 0.5) * 0.18;
    const baseDist = (98 + rand() * 68) * s;
    for (let k = -1; k <= 1; k++) {
      const ang = baseAng + k * (0.14 + rand() * 0.08);
      const dist = baseDist + (k === 0 ? 18 : 4) * s;
      const x = cx + Math.cos(ang) * dist;
      const y = cy + Math.sin(ang) * dist * 0.9;
      const len = (32 + rand() * 26) * s * (k === 0 ? 1.15 : 0.92);
      drawPointedLeaf(x, y, len, len * (0.24 + rand() * 0.09), ang + (rand() - 0.5) * 0.28, 196 + rand() * 56 - (y - cy) * 0.22, 0.98);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function appendTube(out, p0, p1, r0, r1, segs = 5, isMain = 1) {
  const baseV = out.pos.length / 3;
  const dir = new THREE.Vector3().subVectors(p1, p0).normalize();
  const ref = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const t1 = new THREE.Vector3().crossVectors(dir, ref).normalize();
  const t2 = new THREE.Vector3().crossVectors(dir, t1).normalize();

  for (let ring = 0; ring <= 1; ring++) {
    const p = ring === 0 ? p0 : p1;
    const r = ring === 0 ? r0 : r1;
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const nx = t1.x * ca + t2.x * sa;
      const ny = t1.y * ca + t2.y * sa;
      const nz = t1.z * ca + t2.z * sa;
      out.pos.push(p.x + nx * r, p.y + ny * r, p.z + nz * r);
      out.norm.push(nx, ny, nz);
      out.uv.push(j / segs, ring);
      out.extra.push(isMain, p.y + ny * r, 0, 0);
    }
  }
  const stride = segs + 1;
  for (let j = 0; j < segs; j++) {
    const a = baseV + j;
    const b = baseV + stride + j;
    const c = baseV + stride + j + 1;
    const d = baseV + j + 1;
    out.idx.push(a, d, b, b, d, c);
  }
}

function buildFarTrunkGeo() {
  const out = { pos: [], norm: [], uv: [], extra: [], idx: [] };
  appendTube(out, new THREE.Vector3(0, -0.05, 0), new THREE.Vector3(0.02, 2.5, 0), 0.30, 0.20, 5, 1);
  appendTube(out, new THREE.Vector3(0.02, 2.45, 0), new THREE.Vector3(0.06, 5.1, 0.04), 0.20, 0.08, 5, 1);
  appendTube(out, new THREE.Vector3(-0.08, 3.25, -0.04), new THREE.Vector3(-1.12, 4.55, 0.62), 0.13, 0.04, 4, 0);
  appendTube(out, new THREE.Vector3(0.08, 3.55, 0.04), new THREE.Vector3(1.18, 4.75, -0.68), 0.12, 0.04, 4, 0);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(out.norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2));
  geo.setAttribute('aTrunkMeta', new THREE.Float32BufferAttribute(out.extra, 4));
  geo.setIndex(out.idx);
  return geo;
}

function appendCrossedCluster(out, center, w, h, shadeBias, phase, randBare, nrmDir) {
  const angles = [0.25, 1.82]; // ~90 deg crossed cards
  const cNorm = nrmDir.clone().normalize();
  for (let p = 0; p < angles.length; p++) {
    const baseV = out.pos.length / 3;
    const ca = Math.cos(angles[p]);
    const sa = Math.sin(angles[p]);
    const tilt = p === 0 ? 0.14 : -0.18;
    const ct = Math.cos(tilt);
    const st = Math.sin(tilt);
    const hw = w * 0.5;
    const hh = h * 0.5;
    const corners = [
      [-hw, -hh, 0, 0],
      [hw, -hh, 1, 0],
      [hw, hh, 1, 1],
      [-hw, hh, 0, 1],
    ];
    for (let k = 0; k < 4; k++) {
      const lx = corners[k][0];
      const ly0 = corners[k][1];
      const ly = ly0 * ct;
      const lz0 = ly0 * st;
      const rx = lx * ca - lz0 * sa;
      const rz = lx * sa + lz0 * ca;
      out.pos.push(center.x + rx, center.y + ly, center.z + rz);
      out.norm.push(cNorm.x, cNorm.y, cNorm.z);
      out.uv.push(corners[k][2], corners[k][3]);
      out.meta.push(shadeBias, phase, randBare, p);
    }
    out.idx.push(baseV, baseV + 1, baseV + 2, baseV, baseV + 2, baseV + 3);
  }
}

function buildFarCrownGeo() {
  const clusters = [
    [0.20, 5.95, 0.08, 3.3, 2.9, 0.22, 0.0, 0.92],
    [1.42, 4.95, -0.88, 2.7, 2.3, 0.14, 0.7, 0.55],
    [-1.36, 4.72, 0.84, 2.9, 2.4, 0.16, 1.3, 0.18],
    [-0.56, 3.85, 1.08, 2.3, 1.9, 0.12, 1.9, 0.78],
    [-1.16, 3.22, -1.04, 2.7, 2.3, -0.44, 2.5, 0.34],
    [1.36, 3.78, 0.86, 2.7, 2.1, 0.16, 3.1, 0.68],
    [0.14, 4.88, -1.18, 2.6, 2.3, -0.18, 3.8, 0.42],
    [1.02, 3.58, -0.92, 2.3, 2.0, -0.24, 4.5, 0.96],
  ];
  const out = { pos: [], norm: [], uv: [], meta: [], idx: [] };
  const cCenter = new THREE.Vector3(0, 4.4, 0);
  for (let i = 0; i < clusters.length; i++) {
    const [x, y, z, w, h, shade, phase, bare] = clusters[i];
    const pos = new THREE.Vector3(x, y, z);
    const nrm = pos.clone().sub(cCenter).add(new THREE.Vector3(0.08, 0.85, 0.08)).normalize();
    appendCrossedCluster(out, pos, w, h, shade, phase, bare, nrm);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(out.norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2));
  geo.setAttribute('aClusterMeta', new THREE.Float32BufferAttribute(out.meta, 4));
  geo.setIndex(out.idx);
  return geo;
}

function buildFarBushGeo() {
  const mounds = [
    [-0.28, 1.56, -0.12, 2.3, 1.85, 0.18, 0.0],
    [1.30, 1.15, 0.20, 2.1, 1.65, 0.14, 0.8],
    [-1.32, 1.02, 0.14, 2.05, 1.60, -0.10, 1.5],
    [1.05, 0.56, 0.68, 1.85, 1.30, -0.06, 2.2],
    [-1.04, 0.52, 0.64, 1.85, 1.30, -0.32, 2.9],
    [0.06, 0.78, 0.82, 2.05, 1.45, -0.04, 3.6],
  ];
  const out = { pos: [], norm: [], uv: [], meta: [], idx: [] };
  const bCenter = new THREE.Vector3(0, 0.8, 0);
  for (let i = 0; i < mounds.length; i++) {
    const [x, y, z, w, h, shade, phase] = mounds[i];
    const pos = new THREE.Vector3(x, y, z);
    const nrm = pos.clone().sub(bCenter).add(new THREE.Vector3(0.06, 0.65, 0.06)).normalize();
    appendCrossedCluster(out, pos, w, h, shade, phase, 1.0, nrm);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(out.norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2));
  geo.setAttribute('aClusterMeta', new THREE.Float32BufferAttribute(out.meta, 4));
  geo.setIndex(out.idx);
  return geo;
}

function appendPineTier(out, y, radius, h, shadeBias, phase) {
  const planes = 3;
  for (let p = 0; p < planes; p++) {
    const baseV = out.pos.length / 3;
    const ang = p * (Math.PI / planes) + phase * 0.25;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const hw = radius;
    const hh = h * 0.5;
    const tilt = 0.22;
    const ct = Math.cos(tilt);
    const st = Math.sin(tilt);
    const corners = [
      [-hw, -hh, 0, 0],
      [hw, -hh, 1, 0],
      [hw * 0.42, hh, 1, 1],
      [-hw * 0.42, hh, 0, 1],
    ];
    for (let k = 0; k < 4; k++) {
      const lx = corners[k][0];
      const ly0 = corners[k][1];
      const ly = ly0 * ct;
      const lz0 = ly0 * st;
      const rx = lx * ca - lz0 * sa;
      const rz = lx * sa + lz0 * ca;
      out.pos.push(rx, y + ly, rz);
      const nx = lx === 0 ? 0 : Math.sign(lx) * ca * 0.35;
      const nz = lx === 0 ? 0 : Math.sign(lx) * sa * 0.35;
      out.norm.push(nx, 0.92, nz);
      out.uv.push(corners[k][2], corners[k][3]);
      out.meta.push(1.0, shadeBias, phase, y / 3.8);
    }
    out.idx.push(baseV, baseV + 1, baseV + 2, baseV, baseV + 2, baseV + 3);
  }
}

function buildFarPineGeo() {
  const out = { pos: [], norm: [], uv: [], meta: [], idx: [] };
  // Tapered pine trunk (isNeedle = 0)
  const segs = 5;
  const p0 = new THREE.Vector3(0, -0.05, 0);
  const p1 = new THREE.Vector3(0.01, 3.55, 0);
  const r0 = 0.15;
  const r1 = 0.025;
  const baseV = 0;
  for (let ring = 0; ring <= 1; ring++) {
    const p = ring === 0 ? p0 : p1;
    const r = ring === 0 ? r0 : r1;
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      const nx = Math.cos(a);
      const nz = Math.sin(a);
      out.pos.push(p.x + nx * r, p.y, p.z + nz * r);
      out.norm.push(nx, 0.08, nz);
      out.uv.push(j / segs, ring);
      out.meta.push(0.0, 0.5, 0.0, p.y / 3.8);
    }
  }
  const stride = segs + 1;
  for (let j = 0; j < segs; j++) {
    const a = baseV + j;
    const b = baseV + stride + j;
    const c = baseV + stride + j + 1;
    const d = baseV + j + 1;
    out.idx.push(a, d, b, b, d, c);
  }

  // 6 tiered conical needle-spray whorls (isNeedle = 1)
  const tiers = [
    [0.95, 1.16, 0.58, 0.34, 0.0],
    [1.45, 0.98, 0.56, 0.44, 0.9],
    [1.95, 0.80, 0.54, 0.56, 1.8],
    [2.45, 0.62, 0.52, 0.68, 2.7],
    [2.95, 0.44, 0.50, 0.80, 3.6],
    [3.42, 0.28, 0.46, 0.92, 4.5],
  ];
  for (let i = 0; i < tiers.length; i++) {
    const [y, rad, h, shade, phase] = tiers[i];
    appendPineTier(out, y, rad, h, shade, phase);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(out.norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2));
  geo.setAttribute('aPineMeta', new THREE.Float32BufferAttribute(out.meta, 4));
  geo.setIndex(out.idx);
  return geo;
}

export function createFarForestBatch({ maxTrees = 2048, maxBushes = 2048 } = {}) {
  const group = new THREE.Group();
  group.name = 'far-forest-lod';

  const leafTex = makeFarLeafClusterTexture();
  const trunkGeo = buildFarTrunkGeo();
  const crownGeo = buildFarCrownGeo();
  const bushGeo = buildFarBushGeo();
  const pineGeo = buildFarPineGeo();
  const maxPines = maxTrees;

  const sharedUniforms = {
    uTime: { value: 0 },
    uLightDir: { value: new THREE.Vector3(0.64, 0.7, 0.34).normalize() },
    uWindDir: { value: new THREE.Vector2(0.927, 0.375) },
    uWindStrength: { value: 1.0 },
    uNightMix: { value: 0.0 },
    uMap: { value: leafTex },
  };

  // ---- Instanced buffer attributes -----------------------------------------------------------
  const trunkBarkCol = new Float32Array(maxTrees * 3);
  const trunkWhiteCol = new Float32Array(maxTrees * 3);
  const trunkInstMeta = new Float32Array(maxTrees * 4);
  const trunkBarkAttr = new THREE.InstancedBufferAttribute(trunkBarkCol, 3);
  const trunkWhiteAttr = new THREE.InstancedBufferAttribute(trunkWhiteCol, 3);
  const trunkMetaAttr = new THREE.InstancedBufferAttribute(trunkInstMeta, 4);
  trunkGeo.setAttribute('aBarkColor', trunkBarkAttr);
  trunkGeo.setAttribute('aBarkWhite', trunkWhiteAttr);
  trunkGeo.setAttribute('aInstMeta', trunkMetaAttr);

  const crownLightCol = new Float32Array(maxTrees * 3);
  const crownMidCol = new Float32Array(maxTrees * 3);
  const crownShadowCol = new Float32Array(maxTrees * 3);
  const crownInstMeta = new Float32Array(maxTrees * 4);
  const crownLightAttr = new THREE.InstancedBufferAttribute(crownLightCol, 3);
  const crownMidAttr = new THREE.InstancedBufferAttribute(crownMidCol, 3);
  const crownShadowAttr = new THREE.InstancedBufferAttribute(crownShadowCol, 3);
  const crownMetaAttr = new THREE.InstancedBufferAttribute(crownInstMeta, 4);
  crownGeo.setAttribute('aColorLight', crownLightAttr);
  crownGeo.setAttribute('aColorMid', crownMidAttr);
  crownGeo.setAttribute('aColorShadow', crownShadowAttr);
  crownGeo.setAttribute('aInstMeta', crownMetaAttr);

  const bushLightCol = new Float32Array(maxBushes * 3);
  const bushMidCol = new Float32Array(maxBushes * 3);
  const bushShadowCol = new Float32Array(maxBushes * 3);
  const bushInstMeta = new Float32Array(maxBushes * 4);
  const bushLightAttr = new THREE.InstancedBufferAttribute(bushLightCol, 3);
  const bushMidAttr = new THREE.InstancedBufferAttribute(bushMidCol, 3);
  const bushShadowAttr = new THREE.InstancedBufferAttribute(bushShadowCol, 3);
  const bushMetaAttr = new THREE.InstancedBufferAttribute(bushInstMeta, 4);
  bushGeo.setAttribute('aColorLight', bushLightAttr);
  bushGeo.setAttribute('aColorMid', bushMidAttr);
  bushGeo.setAttribute('aColorShadow', bushShadowAttr);
  bushGeo.setAttribute('aInstMeta', bushMetaAttr);

  const pinePrimaryCol = new Float32Array(maxPines * 3);
  const pineBarkCol = new Float32Array(maxPines * 3);
  const pineAccentCol = new Float32Array(maxPines * 3);
  const pineInstMeta = new Float32Array(maxPines * 4);
  const pinePrimaryAttr = new THREE.InstancedBufferAttribute(pinePrimaryCol, 3);
  const pineBarkAttr = new THREE.InstancedBufferAttribute(pineBarkCol, 3);
  const pineAccentAttr = new THREE.InstancedBufferAttribute(pineAccentCol, 3);
  const pineMetaAttr = new THREE.InstancedBufferAttribute(pineInstMeta, 4);
  pineGeo.setAttribute('aPinePrimary', pinePrimaryAttr);
  pineGeo.setAttribute('aPineBark', pineBarkAttr);
  pineGeo.setAttribute('aPineAccent', pineAccentAttr);
  pineGeo.setAttribute('aInstMeta', pineMetaAttr);

  // ---- Materials ----------------------------------------------------------------------------
  const trunkMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    side: THREE.FrontSide,
    vertexShader: `
      uniform float uTime;
      uniform float uWindStrength;
      uniform vec2 uWindDir;
      attribute vec4 aTrunkMeta;
      attribute vec3 aBarkColor;
      attribute vec3 aBarkWhite;
      attribute vec4 aInstMeta;
      varying vec3 vNormalW;
      varying vec3 vBarkColor;
      varying vec3 vBarkWhite;
      varying float vIsMain;
      varying float vLocalY;
      varying float vUvX;
      void main() {
        vBarkColor = aBarkColor;
        vBarkWhite = aBarkWhite;
        vIsMain = aTrunkMeta.x;
        vLocalY = position.y;
        vUvX = uv.x;
        vec3 p = position;
        float h = clamp(p.y / 6.0, 0.0, 1.0);
        float sway = sin(uTime * 1.1 + aInstMeta.x * 6.28318) * 0.14 * h * h * uWindStrength;
        vec4 wp = instanceMatrix * vec4(p, 1.0);
        wp.xz += uWindDir * sway;
        vNormalW = normalize(mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uLightDir;
      uniform float uNightMix;
      varying vec3 vNormalW;
      varying vec3 vBarkColor;
      varying vec3 vBarkWhite;
      varying float vIsMain;
      varying float vLocalY;
      varying float vUvX;
      void main() {
        float ndl = dot(normalize(vNormalW), normalize(uLightDir));
        float lit = smoothstep(-0.22, 0.30, ndl);
        float whiteEdge = 1.10 + sin(vUvX * 6.28318) * 0.12;
        float whiteMask = step(0.5, vIsMain) * (1.0 - smoothstep(whiteEdge - 0.06, whiteEdge + 0.06, vLocalY));
        vec3 base = mix(vBarkColor, vBarkWhite * 0.94, whiteMask);
        vec3 col = base * mix(vec3(0.45, 0.52, 0.50), vec3(1.04, 1.03, 0.99), lit);
        col = mix(col, col * vec3(0.16, 0.24, 0.42), uNightMix * 0.90);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const foliageMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    side: THREE.DoubleSide,
    transparent: false,
    vertexShader: `
      uniform float uTime;
      uniform float uWindStrength;
      uniform vec2 uWindDir;
      attribute vec4 aClusterMeta;
      attribute vec3 aColorLight;
      attribute vec3 aColorMid;
      attribute vec3 aColorShadow;
      attribute vec4 aInstMeta;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec4 vClusterMeta;
      varying vec3 vLight;
      varying vec3 vMid;
      varying vec3 vShadow;
      void main() {
        if (aClusterMeta.z < aInstMeta.y) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }
        vUv = uv;
        vClusterMeta = aClusterMeta;
        vLight = aColorLight;
        vMid = aColorMid;
        vShadow = aColorShadow;
        float h = clamp(position.y / 6.5, 0.0, 1.0);
        float phase = aClusterMeta.y + aInstMeta.x * 6.28318;
        float sway = sin(uTime * 1.25 + phase) * 0.22 * h * h * uWindStrength;
        vec4 wp = instanceMatrix * vec4(position, 1.0);
        wp.xz += uWindDir * sway;
        vNormalW = normalize(mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uLightDir;
      uniform float uNightMix;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec4 vClusterMeta;
      varying vec3 vLight;
      varying vec3 vMid;
      varying vec3 vShadow;
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.34) discard;
        vec3 N = normalize(vNormalW);
        vec3 L = normalize(uLightDir);
        float ndl = dot(N, L) * 0.38 + 0.36 + vClusterMeta.x * 0.80;
        float tone = clamp(ndl + (tex.r - 0.72) * 0.42, 0.0, 1.0);
        vec3 coolShadow = vShadow * vec3(0.88, 0.96, 1.05);
        vec3 col = mix(coolShadow, vMid * 0.95, smoothstep(0.10, 0.62, tone));
        col = mix(col, vLight * 0.96, smoothstep(0.64, 0.94, tone));
        col = mix(col, col * vec3(0.16, 0.24, 0.42), uNightMix * 0.90);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const farTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, maxTrees);
  farTrunks.name = 'LOD2_FarTrunks';
  farTrunks.frustumCulled = false;
  farTrunks.castShadow = false;
  farTrunks.receiveShadow = false;
  farTrunks.count = 0;

  const farCrowns = new THREE.InstancedMesh(crownGeo, foliageMat, maxTrees);
  farCrowns.name = 'LOD2_FarCrowns';
  farCrowns.frustumCulled = false;
  farCrowns.castShadow = false;
  farCrowns.receiveShadow = false;
  farCrowns.count = 0;

  const farBushes = new THREE.InstancedMesh(bushGeo, foliageMat, maxBushes);
  farBushes.name = 'LOD2_FarBushes';
  farBushes.frustumCulled = false;
  farBushes.castShadow = false;
  farBushes.receiveShadow = false;
  farBushes.count = 0;

  const pineMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    side: THREE.DoubleSide,
    transparent: false,
    vertexShader: `
      uniform float uTime;
      uniform float uWindStrength;
      uniform vec2 uWindDir;
      attribute vec4 aPineMeta;
      attribute vec3 aPinePrimary;
      attribute vec3 aPineBark;
      attribute vec3 aPineAccent;
      attribute vec4 aInstMeta;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec4 vPineMeta;
      varying vec3 vPrimary;
      varying vec3 vBark;
      varying vec3 vAccent;
      void main() {
        vUv = uv;
        vPineMeta = aPineMeta;
        vPrimary = aPinePrimary;
        vBark = aPineBark;
        vAccent = aPineAccent;
        float h = clamp(aPineMeta.w, 0.0, 1.0);
        float phase = aPineMeta.z + aInstMeta.x * 6.28318;
        float sway = sin(uTime * 1.15 + phase) * 0.14 * h * h * uWindStrength;
        vec4 wp = instanceMatrix * vec4(position, 1.0);
        wp.xz += uWindDir * sway;
        vNormalW = normalize(mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uLightDir;
      uniform float uNightMix;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec4 vPineMeta;
      varying vec3 vPrimary;
      varying vec3 vBark;
      varying vec3 vAccent;
      void main() {
        float isNeedle = vPineMeta.x;
        float shade = vPineMeta.y;
        float seed = vPineMeta.z;
        vec3 base = vBark;
        if (isNeedle > 0.5) {
          float x = vUv.x * 2.0 - 1.0;
          float h = vUv.y;
          float reach = 0.88 * pow(max(0.0, 1.0 - h), 0.65) + 0.055;
          float side = abs(x);
          float row = fract((h - side * 0.26) * 6.0 + seed * 0.7);
          float needle = abs(row - 0.5);
          float needleWidth = 0.36 * (1.0 - side * 0.48);
          if (side > reach || (side > 0.065 && needle > needleWidth)) discard;
          base = mix(vPrimary, vAccent, smoothstep(0.60, 0.92, shade) * 0.58 + h * 0.10);
        }
        float light = 0.54 + 0.46 * max(0.0, dot(normalize(vNormalW), normalize(uLightDir)));
        float tone = mix(0.65, 1.10, smoothstep(0.1, 0.9, shade));
        float bands = mix(0.74, 1.10, step(0.53, light + shade * 0.14));
        vec3 col = base * (isNeedle > 0.5 ? tone * bands : (0.64 + 0.36 * light));
        col = mix(col, col * vec3(0.16, 0.24, 0.42), uNightMix * 0.90);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const farPines = new THREE.InstancedMesh(pineGeo, pineMat, maxPines);
  farPines.name = 'LOD2_FarPines';
  farPines.frustumCulled = false;
  farPines.castShadow = false;
  farPines.receiveShadow = false;
  farPines.count = 0;

  group.add(farTrunks, farCrowns, farBushes, farPines);

  const _dummy = new THREE.Object3D();
  const _col = new THREE.Color();
  let treeCount = 0;
  let bushCount = 0;
  let pineCount = 0;
  let prevTreeCount = 0;
  let prevBushCount = 0;
  let prevPineCount = 0;

  function writeColor(arr, idx, hex) {
    _col.set(hex);
    const o = idx * 3;
    arr[o] = _col.r;
    arr[o + 1] = _col.g;
    arr[o + 2] = _col.b;
  }

  return {
    group,
    beginFrame() {
      treeCount = 0;
      bushCount = 0;
      pineCount = 0;
    },
    pushTree(wx, wy, wz, rotY, scale, pal, bareness, phase) {
      if (treeCount >= maxTrees) return;
      const i = treeCount++;
      _dummy.position.set(wx, wy, wz);
      _dummy.rotation.set(0, rotY, 0);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      farTrunks.setMatrixAt(i, _dummy.matrix);
      farCrowns.setMatrixAt(i, _dummy.matrix);

      writeColor(trunkBarkCol, i, pal.barkColor);
      writeColor(trunkWhiteCol, i, pal.barkWhiteColor);
      trunkInstMeta[i * 4] = phase;
      trunkInstMeta[i * 4 + 1] = bareness;

      writeColor(crownLightCol, i, pal.leafLightColor);
      writeColor(crownMidCol, i, pal.leafMidColor);
      writeColor(crownShadowCol, i, pal.leafShadowColor);
      crownInstMeta[i * 4] = phase;
      crownInstMeta[i * 4 + 1] = bareness;
    },
    pushBush(wx, wy, wz, rotY, scale, pal, phase) {
      if (bushCount >= maxBushes) return;
      const i = bushCount++;
      _dummy.position.set(wx, wy, wz);
      _dummy.rotation.set(0, rotY, 0);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      farBushes.setMatrixAt(i, _dummy.matrix);

      writeColor(bushLightCol, i, pal.leafLightColor);
      writeColor(bushMidCol, i, pal.leafMidColor);
      writeColor(bushShadowCol, i, pal.leafShadowColor);
      bushInstMeta[i * 4] = phase;
      bushInstMeta[i * 4 + 1] = 0;
    },
    pushPine(wx, wy, wz, rotY, scaleX, scaleY, scaleZ, pal, phase) {
      if (pineCount >= maxPines) return;
      const i = pineCount++;
      _dummy.position.set(wx, wy, wz);
      _dummy.rotation.set(0, rotY, 0);
      _dummy.scale.set(scaleX, scaleY, scaleZ);
      _dummy.updateMatrix();
      farPines.setMatrixAt(i, _dummy.matrix);

      writeColor(pinePrimaryCol, i, pal.pinePrimary || pal.leafMidColor || '#477c59');
      writeColor(pineBarkCol, i, pal.pineBark || pal.barkColor || '#806044');
      writeColor(pineAccentCol, i, pal.pineAccent || pal.leafLightColor || '#b5b766');
      pineInstMeta[i * 4] = phase;
      pineInstMeta[i * 4 + 1] = 0;
    },
    endFrame() {
      farTrunks.count = treeCount;
      farCrowns.count = treeCount;
      farBushes.count = bushCount;
      farPines.count = pineCount;
      if (treeCount > 0 || prevTreeCount > 0) {
        farTrunks.instanceMatrix.needsUpdate = true;
        farCrowns.instanceMatrix.needsUpdate = true;
        trunkBarkAttr.needsUpdate = true;
        trunkWhiteAttr.needsUpdate = true;
        trunkMetaAttr.needsUpdate = true;
        crownLightAttr.needsUpdate = true;
        crownMidAttr.needsUpdate = true;
        crownShadowAttr.needsUpdate = true;
        crownMetaAttr.needsUpdate = true;
      }
      if (bushCount > 0 || prevBushCount > 0) {
        farBushes.instanceMatrix.needsUpdate = true;
        bushLightAttr.needsUpdate = true;
        bushMidAttr.needsUpdate = true;
        bushShadowAttr.needsUpdate = true;
        bushMetaAttr.needsUpdate = true;
      }
      if (pineCount > 0 || prevPineCount > 0) {
        farPines.instanceMatrix.needsUpdate = true;
        pinePrimaryAttr.needsUpdate = true;
        pineBarkAttr.needsUpdate = true;
        pineAccentAttr.needsUpdate = true;
        pineMetaAttr.needsUpdate = true;
      }
      prevTreeCount = treeCount;
      prevBushCount = bushCount;
      prevPineCount = pineCount;
    },
    updateUniforms({ time, windStrength, windDir, lightDir, nightMix }) {
      sharedUniforms.uTime.value = time ?? 0;
      sharedUniforms.uWindStrength.value = windStrength ?? 1.0;
      if (windDir) sharedUniforms.uWindDir.value.copy(windDir);
      if (lightDir) sharedUniforms.uLightDir.value.copy(lightDir);
      sharedUniforms.uNightMix.value = nightMix ?? 0;
    },
    setVisible(v) {
      group.visible = !!v;
    },
    setWireframe(v) {
      trunkMat.wireframe = !!v;
      foliageMat.wireframe = !!v;
      pineMat.wireframe = !!v;
    },
    stats() {
      return { trees: treeCount, pines: pineCount, bushes: bushCount };
    },
    dispose() {
      trunkGeo.dispose();
      crownGeo.dispose();
      bushGeo.dispose();
      pineGeo.dispose();
      leafTex.dispose();
      trunkMat.dispose();
      foliageMat.dispose();
      pineMat.dispose();
    },
  };
}
