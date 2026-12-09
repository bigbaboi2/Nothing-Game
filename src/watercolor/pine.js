/*!
00GameDevs exported assets — original code only
Ported from https://00gamedevs.com/en/objects/pine-tree/ (/downloads/objects/pine-tree.js)
Adapted for Leafpath with shared geometry cache, shared per-palette ShaderMaterials,
LOD0/LOD1 switching, organic world-space wind, see-through cutout, shadow depth, and day/night tint.

The MIT License

Copyright (c) 2026 00GameDevs (@00vchannel)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
*/
import * as THREE from 'three';
import { getPalette } from './palettes.js';
import { WIND_GLSL_VERTEX, CUTOUT_GLSL_FRAGMENT } from './wind.js';

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function buildPineGeometries(detail = 'high') {
  const isLod1 = detail !== 'high';
  const positions = [];
  const normals = [];
  const uvs = [];
  const data = [];
  const leaves = [];
  const fallingBounds = new THREE.Box3();

  const vertex = (p, n, uv, kind, seed, shade, weight, leaf = [0, 0, 0, 0]) => {
    positions.push(p[0], p[1], p[2]);
    normals.push(n[0], n[1], n[2]);
    uvs.push(uv[0], uv[1]);
    data.push(kind, seed, shade, weight);
    leaves.push(leaf[0], leaf[1], leaf[2], leaf[3]);
  };

  function stamp(center, size, azimuth, tilt, kind, seed, shade, weight, normal) {
    const u = new THREE.Vector3(Math.cos(azimuth), 0, Math.sin(azimuth));
    const v = new THREE.Vector3(
      -Math.sin(azimuth) * Math.sin(tilt),
      Math.cos(tilt),
      Math.cos(azimuth) * Math.sin(tilt),
    );
    const n = normal ?? new THREE.Vector3().crossVectors(u, v).toArray();
    const quad = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    for (let i = 0; i < quad.length; i++) {
      const x = quad[i][0];
      const y = quad[i][1];
      const p = [
        center[0] + u.x * (x * size[0]) + v.x * (y * size[1]),
        center[1] + u.y * (x * size[0]) + v.y * (y * size[1]),
        center[2] + u.z * (x * size[0]) + v.z * (y * size[1]),
      ];
      vertex(p, n, [(x + 1) * 0.5, (y + 1) * 0.5], kind, seed, shade, weight);
    }
  }

  function branch(points, radii, steps = 10, sides = 7, height = 3.9) {
    const spline = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const rings = [];
    const upRef = new THREE.Vector3(1, 0.03, 0);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const c = spline.getPoint(t);
      const dir = spline.getTangent(t);
      const u = new THREE.Vector3().crossVectors(dir, upRef).normalize();
      const v = new THREE.Vector3().crossVectors(dir, u);
      const k = t * (radii.length - 1);
      const a = Math.min(radii.length - 2, Math.floor(k));
      const r = THREE.MathUtils.lerp(radii[a], radii[a + 1], k - a);
      const ring = [];
      for (let j = 0; j < sides; j++) {
        const ang = (j * 2 * Math.PI) / sides;
        const n = u.clone().multiplyScalar(Math.cos(ang)).addScaledVector(v, Math.sin(ang));
        ring.push({
          p: c.clone().addScaledVector(n, r).toArray(),
          n: n.toArray(),
        });
      }
      rings.push(ring);
    }
    const tris = [
      [0, 0],
      [1, 0],
      [0, 1],
      [0, 1],
      [1, 0],
      [1, 1],
    ];
    for (let i = 0; i < steps; i++) {
      for (let j = 0; j < sides; j++) {
        for (let k = 0; k < tris.length; k++) {
          const a = i + tris[k][0];
          const b = (j + tris[k][1]) % sides;
          const q = rings[a][b];
          const u = j === sides - 1 && b === 0 ? 1 : b / sides;
          vertex(q.p, q.n, [u, a / steps], 0, 0, 0.5, Math.pow(Math.max(0, q.p[1]) / height, 2));
        }
      }
    }
    for (const end of [0, steps]) {
      const center = spline.getPoint(end / steps).toArray();
      const n = [0, end === 0 ? -1 : 1, 0];
      for (let j = 0; j < sides; j++) {
        const p1 = rings[end][j].p;
        const p2 = rings[end][(j + 1) % sides].p;
        vertex(center, n, [0.5, 0.5], 0, 0, 0.5, Math.pow(Math.max(0, center[1]) / height, 2));
        vertex(p1, n, [0.5, 0.5], 0, 0, 0.5, Math.pow(Math.max(0, p1[1]) / height, 2));
        vertex(p2, n, [0.5, 0.5], 0, 0, 0.5, Math.pow(Math.max(0, p2[1]) / height, 2));
      }
    }
  }

  function fallingLeaf(center, size, seed, phase, needle = true) {
    const quad = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    for (let i = 0; i < quad.length; i++) {
      const x = quad[i][0];
      const y = quad[i][1];
      vertex(
        [center[0] + x * size[0], center[1] + y * size[1], center[2]],
        [0, 0, 1],
        [(x + 1) * 0.5, (y + 1) * 0.5],
        needle ? 10 : 9,
        seed,
        0.48 + seed * 0.35,
        0,
        [center[0], center[1], center[2], phase],
      );
    }
    const reach = 0.25 + 0.4 * ((seed * 17.7) % 1);
    const a = seed * Math.PI * 2;
    const endX = center[0] + Math.cos(a) * reach;
    const endZ = center[2] + Math.sin(a) * reach;
    const pad = Math.hypot(size[0], size[1]) + 0.15;
    fallingBounds.expandByPoint(new THREE.Vector3(Math.min(center[0], endX) - pad, 0, Math.min(center[2], endZ) - pad));
    fallingBounds.expandByPoint(
      new THREE.Vector3(
        Math.max(center[0], endX) + pad,
        center[1] + Math.hypot(size[0], size[1]) * 2 + 0.04,
        Math.max(center[2], endZ) + pad,
      ),
    );
  }

  const height = 3.9;
  const sprayScale = isLod1 ? 1.24 : 1.0;

  if (detail !== 'fx') {
    branch(
      [
        [0, 0, 0],
        [0.035, 0.8, 0.015],
        [-0.035, 1.8, 0],
        [0.02, 2.8, -0.025],
        [0, 3.65, 0],
      ],
      [0.16, 0.115, 0.075, 0.035, 0.004],
      isLod1 ? 12 : 26,
      isLod1 ? 6 : 9,
      height,
    );

    for (let j = 0; j < 5; j++) {
      const a = j * 1.256;
      branch(
        [
          [Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3],
          [Math.cos(a) * 0.16, 0.12, Math.sin(a) * 0.16],
          [0, 0.42, 0],
        ],
        [0.012, 0.048, 0.07],
        isLod1 ? 2 : 4,
        isLod1 ? 4 : 5,
        height,
      );
    }

    for (let layer = 0; layer < 8; layer++) {
      const y = 0.73 + layer * 0.35;
      const r = 1.12 - layer * 0.125;
      const arms = layer < 5 ? 5 : 4;
      for (let arm = 0; arm < arms; arm++) {
        const n = layer * 151 + arm * 37;
        const a = (arm * Math.PI * 2) / arms + layer * 1.71 + hash(n) * 0.27;
        const len = r * (0.83 + hash(n + 9) * 0.26);
        const dy = (hash(n + 18) - 0.5) * 0.17;
        const point = (t) => [
          Math.cos(a) * len * t,
          y + dy - 0.18 * Math.sin(t * Math.PI) + t * t * 0.19,
          Math.sin(a) * len * t,
        ];

        branch(
          [[0, y + 0.04, 0], point(0.4), point(0.75), point(1)],
          [0.045 * (1 - layer * 0.07), 0.025, 0.013, 0.002],
          isLod1 ? 4 : 7,
          isLod1 ? 4 : 5,
          height,
        );

        for (let side = -1; side <= 1; side += 2) {
          for (let twig = 0; twig < 5; twig++) {
            const t = 0.25 + twig * 0.145;
            const base = point(t);
            const aa = a + side * (0.75 - t * 0.24);
            const reach = len * (0.25 - 0.1 * t);
            const tip = [
              base[0] + Math.cos(aa) * reach,
              base[1] + 0.1 + hash(n + twig) * 0.06,
              base[2] + Math.sin(aa) * reach,
            ];
            if (!isLod1 && (twig === 2 || twig === 4)) {
              branch(
                [base, base.map((v, k) => (v + tip[k]) * 0.5), tip],
                [0.01, 0.006, 0.001],
                2,
                4,
                height,
              );
            }
            for (let j = 0; j < 5; j++) {
              if (isLod1 && ((twig + j) & 1) === 1) continue;
              const seed = hash(n + twig * 19 + j + side * 217);
              const q = 0.18 + j * 0.2;
              const p = [
                base[0] + (tip[0] - base[0]) * q,
                base[1] + (tip[1] - base[1]) * q + (seed - 0.5) * 0.07,
                base[2] + (tip[2] - base[2]) * q,
              ];
              stamp(
                p,
                [(0.065 + seed * 0.035) * sprayScale, (0.14 + seed * 0.07) * sprayScale],
                aa + hash(n + j) * 1.4,
                0.65 + hash(n + twig + j * 33) * 1.8,
                8,
                seed,
                0.21 + hash(n + twig * 17 + j) * 0.57,
                Math.pow(p[1] / height, 2),
                [Math.cos(aa) * 0.3, 0.85, Math.sin(aa) * 0.3],
              );
            }
          }
        }

        const tip = point(1);
        const tipCount = isLod1 ? 3 : 5;
        for (let j = 0; j < tipCount; j++) {
          stamp(
            [tip[0], tip[1] + j * 0.027, tip[2]],
            [0.075 * sprayScale, 0.16 * sprayScale],
            a + j * 1.25,
            0.2 + j * 0.5,
            8,
            hash(n + j),
            0.65,
            Math.pow(tip[1] / height, 2),
            [Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3],
          );
        }
      }
    }

    const crownStep = isLod1 ? 2 : 1;
    for (let i = 0; i < 60; i += crownStep) {
      const a = i * 2.39996;
      const y = 3.22 + hash(i + 81) * 0.43;
      const r = (3.74 - y) * 0.25;
      stamp(
        [Math.cos(a) * r, y, Math.sin(a) * r],
        [0.055 * sprayScale, 0.12 * sprayScale],
        a,
        hash(i) * 1.5,
        8,
        hash(i + 6),
        0.5 + hash(i) * 0.3,
        Math.pow(y / height, 2),
        [0, 1, 0],
      );
    }
  } else {
    for (let i = 0; i < 24; i++) {
      const seed = hash(i + 8101);
      const layer = i % 8;
      const arms = layer < 5 ? 5 : 4;
      const arm = Math.floor(i / 8) % arms;
      const n = layer * 151 + arm * 37;
      const a = (arm * Math.PI * 2) / arms + layer * 1.71 + hash(n) * 0.27;
      const y = 0.73 + layer * 0.35;
      const r = (1.12 - layer * 0.125) * (0.83 + hash(n + 9) * 0.26) * (0.55 + hash(i + 8309) * 0.35);
      fallingLeaf(
        [Math.cos(a) * r, y + 0.09, Math.sin(a) * r],
        [0.033 + seed * 0.014, 0.065 + seed * 0.02],
        seed,
        (i + hash(i + 8401) * 0.8) / 24,
        true,
      );
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('brushData', new THREE.Float32BufferAttribute(data, 4));
  if (detail === 'fx') {
    geometry.setAttribute('leafMotion', new THREE.Float32BufferAttribute(leaves, 4));
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  if (detail === 'fx' && !fallingBounds.isEmpty()) {
    geometry.boundingBox.union(fallingBounds);
    geometry.boundingBox.getBoundingSphere(geometry.boundingSphere);
  }
  return geometry;
}

let sharedAssets = null;
export function getSharedPineAssets() {
  if (sharedAssets) return sharedAssets;
  sharedAssets = {
    coreGeo: buildPineGeometries('high'),
    lod1Geo: buildPineGeometries('lod1'),
    fxGeo: buildPineGeometries('fx'),
  };
  return sharedAssets;
}

const NIGHT_GLSL = /* glsl */ `
  col = mix(col, col * vec3(0.16, 0.24, 0.42), uNightMix * 0.90);
`;

const PINE_FRAGMENT_HELPERS = /* glsl */ `
float brushStreak(float h, float seed) {
  return sin(h * 23.0 + sin(h * 9.0 + seed * 11.0) * 2.2 + seed * 31.0);
}
`;

const matSetCache = new Map();

export function getPineMaterialSet(paletteKey) {
  if (matSetCache.has(paletteKey)) return matSetCache.get(paletteKey);

  getSharedPineAssets();
  const pal = getPalette(paletteKey);

  const sharedUniforms = {
    uSimTime: { value: 3.1 },
    uWindStrength: { value: 1.0 },
    uWindSpeed: { value: 1.0 },
    uWindVariation: { value: 1.0 },
    uSwayLag: { value: 1.0 },
    uWindDir: { value: new THREE.Vector2(0.927, 0.375) },
    uBrush: { value: 0.8 },
    uNightMix: { value: 0.0 },
    uCutoutCenter: { value: new THREE.Vector3() },
    uCutoutParams: { value: new THREE.Vector4(1.0, 0.68, 0.30, 0.08) },
    uLightDir: { value: new THREE.Vector3(0.64, 0.7, 0.34).normalize() },
    uPrimary: { value: new THREE.Color(pal.pinePrimary || pal.leafMidColor || '#477c59') },
    uSecondary: { value: new THREE.Color(pal.pineBark || pal.barkColor || '#806044') },
    uAccent: { value: new THREE.Color(pal.pineAccent || pal.leafLightColor || '#b5b766') },
  };

  const bodyMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    side: THREE.DoubleSide,
    transparent: false,
    depthTest: true,
    depthWrite: true,
    vertexShader: /* glsl */ `
      uniform float uWindStrength;
      attribute vec4 brushData;
      varying vec2 vUv;
      varying vec4 vBrush;
      varying vec3 vLocal;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      ${WIND_GLSL_VERTEX}
      void main() {
        vUv = uv;
        vBrush = brushData;
        vLocal = position;
        vNormal = normalize(mat3(modelMatrix) * normal);

        TreeWind w = evalTreeWind(modelMatrix);
        vec3 p = position;
        float bend = (w.trunkBend * 0.22 + w.canopyBend * 0.16) * brushData.w * uWindStrength;
        p.xz += w.localDir * bend;
        if (brushData.x > 7.5) {
          float phase = uSimTime * max(0.3, uWindSpeed) * 3.4 + w.timeOffset + brushData.y * 12.0;
          float flut = sin(phase + position.x * 5.0 + position.z * 5.0) * 0.016 * w.flutter * uWindStrength * brushData.w;
          p.y += flut;
          p.xz += w.localDir * (flut * 0.5);
        }
        p.y -= abs(bend) * 0.06;

        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uAccent;
      uniform vec3 uLightDir;
      uniform float uBrush;
      uniform float uNightMix;
      varying vec2 vUv;
      varying vec4 vBrush;
      varying vec3 vLocal;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      ${PINE_FRAGMENT_HELPERS}
      ${CUTOUT_GLSL_FRAGMENT}
      void main() {
        float kind = vBrush.x;
        float seed = vBrush.y;
        float x = vUv.x * 2.0 - 1.0;
        float h = vUv.y;
        float vein = 0.0;
        float leafEdge = 0.0;
        vec3 base;

        if (kind > 7.5) {
          float reach = 0.88 * pow(max(0.0, 1.0 - h), 0.65) + 0.055;
          float side = abs(x);
          float row = fract((h - side * 0.26) * 6.0 + seed * 0.7);
          float needle = abs(row - 0.5);
          float needleWidth = 0.34 * (1.0 - side * 0.48);
          if (side > reach || (side > 0.065 && needle > needleWidth)) discard;
          vein = (1.0 - smoothstep(0.02, 0.12, needle)) * 0.45;
          leafEdge = smoothstep(0.6, 0.95, side / reach);
          base = mix(uPrimary, uAccent, smoothstep(0.63, 0.90, vBrush.z) * 0.6 + h * 0.12);
        } else {
          base = uSecondary;
        }

        float light = 0.54 + 0.46 * max(0.0, dot(normalize(vNormal), normalize(uLightDir)));
        float tone = mix(0.63, 1.12, smoothstep(0.1, 0.9, vBrush.z));
        float bands = mix(0.73, 1.12, step(0.53, light + vBrush.z * 0.15));
        float brush = step(0.64, sin(h * 10.0 + seed * 37.0 + x * 2.3));
        float grain = sin(vLocal.x * 173.0 + sin(vLocal.z * 109.0)) * sin(vLocal.y * 149.0 + seed * 7.0);
        float bStr = clamp(uBrush, 0.0, 2.0);
        vec3 col = base * tone * bands * (1.0 + (brush - 0.5) * 0.12 * bStr + grain * 0.035 * bStr);
        if (kind > 6.5) {
          col *= 1.0 + (vein * 0.18 + leafEdge * 0.12) * bStr;
        } else {
          float around = vUv.x * 6.28318;
          float grooves = sin(around * 9.0 + sin(vLocal.y * 5.0 + around * 2.0) * 0.6);
          float cracks = smoothstep(0.77, 0.96, grooves);
          float plates = step(0.88, sin(vLocal.y * 21.0 + around * 2.0));
          float knot = length(vec2(sin(around * 1.5) * 2.8, (vLocal.y - 1.05) * 6.0));
          float rings = (1.0 - smoothstep(0.5, 1.8, knot)) * sin(knot * 19.0);
          col = base * (0.64 + 0.36 * light) * (1.0 + (-cracks * 0.30 - plates * 0.10 + rings * 0.12 + grain * 0.055) * bStr);
        }

        ${NIGHT_GLSL}
        applyTreeCutout(vWorldPos, col);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const depthMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uWindStrength;
      attribute vec4 brushData;
      varying vec2 vUv;
      varying vec4 vBrush;
      ${WIND_GLSL_VERTEX}
      void main() {
        vUv = uv;
        vBrush = brushData;
        TreeWind w = evalTreeWind(modelMatrix);
        vec3 p = position;
        float bend = (w.trunkBend * 0.22 + w.canopyBend * 0.16) * brushData.w * uWindStrength;
        p.xz += w.localDir * bend;
        p.y -= abs(bend) * 0.06;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      #include <packing>
      varying vec2 vUv;
      varying vec4 vBrush;
      void main() {
        if (vBrush.x > 7.5) {
          float x = vUv.x * 2.0 - 1.0;
          float h = vUv.y;
          float reach = 0.88 * pow(max(0.0, 1.0 - h), 0.65) + 0.055;
          float side = abs(x);
          float row = fract((h - side * 0.26) * 6.0 + vBrush.y * 0.7);
          float needle = abs(row - 0.5);
          float needleWidth = 0.34 * (1.0 - side * 0.48);
          if (side > reach || (side > 0.065 && needle > needleWidth)) discard;
        }
        gl_FragColor = packDepthToRGBA(gl_FragCoord.z);
      }
    `,
  });

  const fxMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    side: THREE.DoubleSide,
    transparent: false,
    depthTest: true,
    depthWrite: true,
    vertexShader: /* glsl */ `
      uniform float uWindStrength;
      attribute vec4 brushData;
      attribute vec4 leafMotion;
      varying vec2 vUv;
      varying vec4 vBrush;
      varying vec3 vLocal;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying float vLeafVisibility;
      ${WIND_GLSL_VERTEX}
      vec3 leafTurn(vec3 p, float roll, float pitch, float yaw) {
        p = vec3(cos(roll) * p.x - sin(roll) * p.y, sin(roll) * p.x + cos(roll) * p.y, p.z);
        p = vec3(p.x, cos(pitch) * p.y - sin(pitch) * p.z, sin(pitch) * p.y + cos(pitch) * p.z);
        return vec3(cos(yaw) * p.x + sin(yaw) * p.z, p.y, -sin(yaw) * p.x + cos(yaw) * p.z);
      }
      void main() {
        vUv = uv;
        vBrush = brushData;
        vLocal = position;

        TreeWind w = evalTreeWind(modelMatrix);
        float t = uSimTime * max(0.3, uWindSpeed) + w.timeOffset;
        float seed = brushData.y;
        float duration = 8.0 + 4.0 * fract(seed * 13.37);
        float cycle = fract(t / duration + leafMotion.w);
        float landing = clamp((cycle - 0.58) / 0.20, 0.0, 1.0);
        float settle = smoothstep(0.0, 1.0, landing);
        float angle = seed * 6.283185;
        float flight = clamp((min(cycle, 0.58) + 0.20 * (landing - pow(landing, 3.0) + 0.5 * pow(landing, 4.0))) / 0.68, 0.0, 1.0);
        float landingPitch = 1.5707963 + 3.14159265 * floor((angle + 9.0 - 1.5707963) / 3.14159265 + 0.5);
        float roll = sin(flight * 10.0 + angle) * 0.65 * (1.0 - settle);
        float pitch = mix(angle, landingPitch, flight);
        float yaw = angle + flight * (2.0 + seed * 3.0);

        vec3 corner = position - leafMotion.xyz;
        vec3 center = leafMotion.xyz;
        float reach = 0.25 + 0.4 * fract(seed * 17.7);
        float sway = 0.14 * sin(flight * 12.56637 + angle) * sin(flight * 3.141593);
        center.xz += vec2(cos(angle), sin(angle)) * reach * flight + vec2(-sin(angle), cos(angle)) * sway;
        center.xz += w.localDir * (flight * 0.45 * uWindStrength * (0.4 + w.gust));
        float verticalExtent = abs(cos(pitch)) * (abs(sin(roll) * corner.x) + abs(cos(roll) * corner.y));
        center.y = 0.012 + leafMotion.y * (1.0 - flight) + verticalExtent + 0.035 * sin(flight * 12.56637 + angle) * sin(flight * 3.141593);

        vec3 p = center + leafTurn(corner, roll, pitch, yaw);
        vNormal = normalize(mat3(modelMatrix) * leafTurn(normal, roll, pitch, yaw));
        vLeafVisibility = smoothstep(0.0, 0.045, cycle) * (1.0 - smoothstep(0.86, 0.98, cycle));

        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uPrimary;
      uniform vec3 uAccent;
      uniform vec3 uLightDir;
      uniform float uBrush;
      uniform float uNightMix;
      varying vec2 vUv;
      varying vec4 vBrush;
      varying vec3 vLocal;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying float vLeafVisibility;
      ${CUTOUT_GLSL_FRAGMENT}
      void main() {
        float seed = vBrush.y;
        float x = vUv.x * 2.0 - 1.0;
        float h = vUv.y;

        vec2 grainCell = floor(vUv * vec2(22.0, 28.0));
        float dissolve = fract(sin(dot(grainCell, vec2(127.1, 311.7)) + seed * 17.0) * 43758.5453) * 0.7 + h * 0.3;
        if (dissolve >= vLeafVisibility) discard;

        float reach = 0.88 * pow(max(0.0, 1.0 - h), 0.65) + 0.055;
        float side = abs(x);
        float row = fract((h - side * 0.26) * 6.0 + seed * 0.7);
        float needle = abs(row - 0.5);
        float needleWidth = 0.34 * (1.0 - side * 0.48);
        if (side > reach || (side > 0.065 && needle > needleWidth)) discard;

        float vein = (1.0 - smoothstep(0.02, 0.12, needle)) * 0.45;
        float leafEdge = smoothstep(0.6, 0.95, side / reach);
        vec3 base = mix(uPrimary, uAccent, smoothstep(0.63, 0.90, vBrush.z) * 0.6 + h * 0.12);
        float light = 0.54 + 0.46 * max(0.0, dot(normalize(vNormal), normalize(uLightDir)));
        float tone = mix(0.63, 1.12, smoothstep(0.1, 0.9, vBrush.z));
        float bands = mix(0.73, 1.12, step(0.53, light + vBrush.z * 0.15));
        float brush = step(0.64, sin(h * 10.0 + seed * 37.0 + x * 2.3));
        float grain = sin(vLocal.x * 173.0 + sin(vLocal.z * 109.0)) * sin(vLocal.y * 149.0 + seed * 7.0);
        float bStr = clamp(uBrush, 0.0, 2.0);

        vec3 col = base * tone * bands * (1.0 + (brush - 0.5) * 0.12 * bStr + grain * 0.035 * bStr);
        col *= 1.0 + (vein * 0.18 + leafEdge * 0.12) * bStr;

        ${NIGHT_GLSL}
        applyTreeCutout(vWorldPos, col);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const materials = { bodyMat, depthMat, fxMat };
  const wireMats = [bodyMat, fxMat];
  const allMats = [bodyMat, depthMat, fxMat];

  const api = {
    paletteKey,
    materials,
    update({
      time,
      windStrength,
      windSpeed,
      windDir,
      windVariation,
      swayLag,
      grainStrength,
      lightDir,
      nightMix,
      cutoutCenter,
      cutoutEnabled,
      cutoutRadius,
      cutoutFeather,
    }) {
      const p = getPalette(paletteKey);
      sharedUniforms.uSimTime.value = time;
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
      sharedUniforms.uBrush.value = grainStrength ?? 0.8;
      sharedUniforms.uNightMix.value = nightMix ?? 0;
      if (lightDir) sharedUniforms.uLightDir.value.copy(lightDir);

      sharedUniforms.uPrimary.value.set(p.pinePrimary || p.leafMidColor || '#477c59');
      sharedUniforms.uSecondary.value.set(p.pineBark || p.barkColor || '#806044');
      sharedUniforms.uAccent.value.set(p.pineAccent || p.leafLightColor || '#b5b766');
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

export function createPineInstance(materialSet) {
  const shared = getSharedPineAssets();
  const group = new THREE.Group();
  group.name = 'watercolor-pine';

  const core = new THREE.Group();
  core.name = 'Pine_Core';
  group.add(core);

  const fxGroup = new THREE.Group();
  fxGroup.name = 'Pine_FX';
  group.add(fxGroup);

  const m = materialSet.materials;

  const bodyMesh = new THREE.Mesh(shared.coreGeo, m.bodyMat);
  bodyMesh.name = 'Pine_BodyAndNeedles';
  bodyMesh.customDepthMaterial = m.depthMat;
  bodyMesh.castShadow = true;
  core.add(bodyMesh);

  const fxMesh = new THREE.Mesh(shared.fxGeo, m.fxMat);
  fxMesh.name = 'Pine_FallingNeedles';
  fxMesh.frustumCulled = false;
  fxGroup.add(fxMesh);

  function setMaterialSet(newSet) {
    const nm = newSet.materials;
    bodyMesh.material = nm.bodyMat;
    bodyMesh.customDepthMaterial = nm.depthMat;
    fxMesh.material = nm.fxMat;
  }

  let currentLod = -1;
  function setLod(tier) {
    const t = tier >= 1 ? 1 : 0;
    if (t === currentLod) return;
    currentLod = t;
    bodyMesh.geometry = t === 0 ? shared.coreGeo : shared.lod1Geo;
  }

  return {
    type: 'pine',
    group,
    fxGroup,
    setMaterialSet,
    setLod,
    setCastShadow(v) {
      bodyMesh.castShadow = !!v;
    },
    setFxVisible(v) {
      fxGroup.visible = !!v;
    },
    dispose() {
      group.removeFromParent();
    },
  };
}
