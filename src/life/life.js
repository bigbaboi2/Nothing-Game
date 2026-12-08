// Ambient Watercolor Life & Biome Weather:
//   bits  InstancedMesh of softly cambered painterly sprites (articulated 2-wing birds & butterflies,
//         botanical leaves, cherry petals, downy snowflakes, rain streaks + ripples, desert dust & gusts)
//   soft  InstancedMesh of soft radial quads (mist wisps, cloud shadows, feathered bird shadows, fireflies)
import * as THREE from 'three';
import { CONFIG, TILE_SIZE } from '../core/config.js';
import { state } from '../core/state.js';
import { BIOMES, BIOME_INDEX, biomeWeights } from '../core/biomes.js';
import { mulberry32 } from '../core/rng.js';
import { paperUniforms } from '../render/materials.js';

const KINDS = ['leaves', 'dust', 'gusts', 'snow', 'petals', 'rain', 'mist', 'fireflies', 'butterflies', 'clouds', 'birds'];
const K = {};
KINDS.forEach((k, i) => { K[k] = i; });
const NB = BIOMES.length;
const NK = KINDS.length;
const TAU = Math.PI * 2;
const HALF_PI = Math.PI / 2;
const GRAD = 5;

function hash3(a, b, c) {
  let h = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca6b) ^ Math.imul(c | 0, 0xc2b2ae35)) >>> 0;
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297a2d39) >>> 0; h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
const smooth = (a, b, x) => { let t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
const mix = (r, t) => r[0] + (r[1] - r[0]) * t;

// ---- Painterly 1024x1024 Watercolor Atlas (4x4 grid, 256px cells, zero paper-thickness lips) ----
const CELLS = { leaf: 0, flake: 1, petal: 2, drop: 3, ring: 4, gust: 5, birdWing: 6, flyWing: 7, dot: 8, leaf2: 9 };
const GRID = 4;

function makeWatercolorAtlas() {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S * GRID;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, cv.width, cv.height);

  const cell = (i, draw) => {
    g.save();
    g.translate((i % GRID) * S + S / 2, Math.floor(i / GRID) * S + S / 2);
    g.scale(S * 0.44, S * 0.44);
    draw();
    g.restore();
  };

  // 0: Botanical oval/birch leaf
  cell(CELLS.leaf, () => {
    const grad = g.createLinearGradient(0, -1, 0, 1);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.55, '#f0eee8');
    grad.addColorStop(1, '#d7d1c5');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, -0.98);
    g.bezierCurveTo(0.68, -0.45, 0.72, 0.42, 0, 0.98);
    g.bezierCurveTo(-0.72, 0.42, -0.68, -0.45, 0, -0.98);
    g.fill();
    g.strokeStyle = 'rgba(130, 118, 98, 0.35)';
    g.lineWidth = 0.04;
    g.stroke();
    g.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    g.lineWidth = 0.032;
    g.beginPath();
    g.moveTo(0, -0.82);
    g.lineTo(0, 0.85);
    g.stroke();
  });

  // 9: Maple / oak multi-lobed watercolor leaf
  cell(CELLS.leaf2, () => {
    const grad = g.createRadialGradient(0, 0.1, 0.1, 0, 0, 1.0);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.7, '#eeeae1');
    grad.addColorStop(1, '#d2cabd');
    g.fillStyle = grad;
    g.beginPath();
    const pts = [
      [0, -0.98], [0.24, -0.48], [0.78, -0.60], [0.50, -0.10], [0.92, 0.24],
      [0.36, 0.36], [0.28, 0.90], [0, 0.56], [-0.28, 0.90], [-0.36, 0.36],
      [-0.92, 0.24], [-0.50, -0.10], [-0.78, -0.60], [-0.24, -0.48],
    ];
    g.moveTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length; k++) g.lineTo(pts[k][0], pts[k][1]);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(130, 118, 98, 0.32)';
    g.lineWidth = 0.035;
    g.stroke();
  });

  // 1: Downy soft watercolor snowflake
  cell(CELLS.flake, () => {
    const grad = g.createRadialGradient(0, 0, 0.05, 0, 0, 0.92);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.55, 'rgba(248, 252, 255, 0.94)');
    grad.addColorStop(1, 'rgba(235, 245, 255, 0.0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(0, 0, 0.9, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    g.lineCap = 'round';
    g.lineWidth = 0.11;
    for (let a = 0; a < 3; a++) {
      const ang = (a * Math.PI) / 3;
      const cx = Math.cos(ang) * 0.62;
      const cy = Math.sin(ang) * 0.62;
      g.beginPath();
      g.moveTo(-cx, -cy);
      g.lineTo(cx, cy);
      g.stroke();
    }
  });

  // 2: Cherry blossom petal (creamy base to soft blush rim)
  cell(CELLS.petal, () => {
    const grad = g.createLinearGradient(0, 0.9, 0, -0.9);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.6, '#fcf2f5');
    grad.addColorStop(1, '#e8d4dc');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, 0.94);
    g.bezierCurveTo(0.88, 0.45, 0.78, -0.82, 0.14, -0.90);
    g.lineTo(0, -0.66);
    g.lineTo(-0.14, -0.90);
    g.bezierCurveTo(-0.78, -0.82, -0.88, 0.45, 0, 0.94);
    g.fill();
    g.strokeStyle = 'rgba(190, 145, 160, 0.25)';
    g.lineWidth = 0.03;
    g.stroke();
  });

  // 3: Slender painterly raindrop streak
  cell(CELLS.drop, () => {
    const grad = g.createLinearGradient(0, -1, 0, 1);
    grad.addColorStop(0, 'rgba(255,255,255,0.12)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.88)');
    grad.addColorStop(1, 'rgba(255,255,255,0.96)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, -1.0);
    g.bezierCurveTo(0.32, -0.2, 0.48, 0.55, 0, 0.96);
    g.bezierCurveTo(-0.48, 0.55, -0.32, -0.2, 0, -1.0);
    g.fill();
  });

  // 4: Soft painterly ripple splash ring
  cell(CELLS.ring, () => {
    g.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    g.lineWidth = 0.16;
    g.beginPath();
    g.arc(0, 0, 0.78, 0, TAU);
    g.stroke();
    g.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    g.lineWidth = 0.08;
    g.beginPath();
    g.arc(0, 0, 0.46, 0, TAU);
    g.stroke();
  });

  // 5: Soft tapered wind-gust ribbon wisp
  cell(CELLS.gust, () => {
    const grad = g.createLinearGradient(-1, 0, 1, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.3, 'rgba(255,255,255,0.8)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.8)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(-1, 0);
    g.quadraticCurveTo(0, -0.35, 1, 0);
    g.quadraticCurveTo(0, 0.35, -1, 0);
    g.fill();
  });

  // 6: Articulated Watercolor Bird Wing + Sleek Swallow Body (hinge on LEFT x = -1.0, beak TOP y = -1)
  cell(CELLS.birdWing, () => {
    const bodyGrad = g.createLinearGradient(-1.0, -0.9, 0.9, 0.5);
    bodyGrad.addColorStop(0, '#ffffff');
    bodyGrad.addColorStop(0.5, '#f0ece3');
    bodyGrad.addColorStop(1, '#cfc7ba');
    g.fillStyle = bodyGrad;
    g.beginPath();
    g.moveTo(-1.02, -0.96); // slender beak tip
    g.quadraticCurveTo(-0.82, -0.82, -0.80, -0.34); // head/neck into shoulder
    g.bezierCurveTo(-0.28, -0.48, 0.42, -0.18, 0.98, 0.36); // swept-back curved leading edge to pointed tip
    g.bezierCurveTo(0.55, 0.34, 0.14, 0.24, -0.26, 0.20); // scalloped primary feathers trailing edge
    g.quadraticCurveTo(-0.62, 0.16, -0.82, 0.22); // inner wing root
    g.lineTo(-0.68, 0.88); // forked swallowtail feather tip
    g.quadraticCurveTo(-0.88, 0.68, -1.02, 0.52); // tail fork notch back to centerline
    g.closePath();
    g.fill();

    g.strokeStyle = 'rgba(110, 96, 80, 0.34)';
    g.lineWidth = 0.032;
    g.stroke();

    // Soft swept feather barbs
    g.strokeStyle = 'rgba(128, 114, 96, 0.26)';
    g.lineWidth = 0.022;
    for (const [fx, fy, tx, ty] of [
      [-0.64, -0.24, 0.72, 0.28],
      [-0.68, -0.08, 0.36, 0.22],
      [-0.72, 0.06, -0.04, 0.16],
    ]) {
      g.beginPath();
      g.moveTo(fx, fy);
      g.quadraticCurveTo((fx + tx) * 0.5, fy - 0.02, tx, ty);
      g.stroke();
    }
  });

  // 7: Articulated Watercolor Butterfly Wing (hinge on LEFT edge x = -1.0, leading edge toward TOP)
  cell(CELLS.flyWing, () => {
    const wingGrad = g.createRadialGradient(-0.65, -0.1, 0.1, -0.1, 0.0, 1.08);
    wingGrad.addColorStop(0, '#ffffff');
    wingGrad.addColorStop(0.65, '#f4efe6');
    wingGrad.addColorStop(1, '#d7cfc2');
    g.fillStyle = wingGrad;

    // Forewing (upper lobe)
    g.beginPath();
    g.moveTo(-0.98, -0.22);
    g.bezierCurveTo(-0.65, -0.92, 0.62, -0.95, 0.92, -0.36);
    g.bezierCurveTo(0.84, 0.08, 0.12, 0.22, -0.96, 0.12);
    g.closePath();
    g.fill();

    // Hindwing (lower scalloped lobe)
    g.beginPath();
    g.moveTo(-0.96, 0.06);
    g.bezierCurveTo(0.05, 0.05, 0.46, 0.52, 0.14, 0.86);
    g.bezierCurveTo(-0.22, 0.98, -0.78, 0.82, -0.98, 0.42);
    g.closePath();
    g.fill();

    // Delicate wing outline + veins + soft eye-spot
    g.strokeStyle = 'rgba(116, 102, 86, 0.34)';
    g.lineWidth = 0.032;
    g.stroke();
    g.beginPath();
    g.moveTo(-0.92, -0.14); g.quadraticCurveTo(-0.1, -0.45, 0.65, -0.42);
    g.moveTo(-0.92, -0.05); g.quadraticCurveTo(-0.2, -0.16, 0.45, -0.10);
    g.moveTo(-0.92, 0.15);  g.quadraticCurveTo(-0.4, 0.38, -0.10, 0.65);
    g.stroke();

    g.fillStyle = 'rgba(130, 114, 96, 0.32)';
    g.beginPath();
    g.arc(0.32, -0.40, 0.14, 0, TAU);
    g.fill();
  });

  // 8: Soft glowing radial dot (dust motes)
  cell(CELLS.dot, () => {
    const grad = g.createRadialGradient(0, 0, 0.05, 0, 0, 0.9);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.85)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(0, 0, 0.9, 0, TAU);
    g.fill();
  });

  // Copy to RGBA DataTexture with white RGB under alpha=0 so mipmaps never darken borders
  const N = cv.width;
  const src = g.getImageData(0, 0, N, N).data;
  const px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const s = (y * N + x) * 4;
      const d = ((N - 1 - y) * N + x) * 4;
      const a = src[s + 3];
      if (a < 6) {
        px[d] = px[d + 1] = px[d + 2] = 255;
        px[d + 3] = 0;
      } else {
        px[d] = src[s];
        px[d + 1] = src[s + 1];
        px[d + 2] = src[s + 2];
        px[d + 3] = a;
      }
    }
  }
  const tex = new THREE.DataTexture(px, N, N, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

function cellRect(out, o, c, flip = false) {
  const col = c % GRID;
  const row = Math.floor(c / GRID);
  out[o] = col / GRID;
  out[o + 2] = 1 / GRID;
  if (flip) {
    out[o + 1] = 1 - row / GRID;
    out[o + 3] = -1 / GRID;
  } else {
    out[o + 1] = 1 - (row + 1) / GRID;
    out[o + 3] = 1 / GRID;
  }
}

/** Smoothly cambered organic mesh (replaces sharp creased cardstock quad; edges stay at z=0 so wing hinges align). */
function curvedQuad() {
  const b = 0.065;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([
    -0.5, -0.5, 0,
     0.0, -0.5, b,
     0.5, -0.5, 0,
    -0.5,  0.5, 0,
     0.0,  0.5, b,
     0.5,  0.5, 0,
  ], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([
    0.0, 0.0,
    0.5, 0.0,
    1.0, 0.0,
    0.0, 1.0,
    0.5, 1.0,
    1.0, 1.0,
  ], 2));
  geo.setIndex([0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4]);
  geo.computeVertexNormals();
  return geo;
}

const SOFT_VERT = /* glsl */ `
attribute vec4 aCol; attribute vec4 aPar;
varying vec4 vCol; varying vec4 vPar; varying vec2 vUv;
void main() {
  vCol = aCol; vPar = aPar; vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4( position, 1.0 );
  if ( aPar.y > 0.5 ) gl_Position.z = -0.999 * gl_Position.w;
}`;

const SOFT_FRAG = /* glsl */ `
varying vec4 vCol; varying vec4 vPar; varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length( p );
  float a;
  if ( vPar.w < 0.5 ) { a = pow( max( 0.0, 1.0 - r ), 2.2 ); }
  else {
    float ang = atan( p.y, p.x );
    r *= 1.0 + 0.13 * sin( ang * 3.0 + vPar.z * 6.283 ) + 0.07 * sin( ang * 5.0 + vPar.z * 17.0 );
    a = smoothstep( 1.0, 0.2, r );
  }
  a *= vCol.a;
  gl_FragColor = vec4( vCol.rgb * a, a * vPar.x );
}`;

export function createLife({ scene, wfc, daynight, camera, quality = 'high', seed = state.seed, world = null }) {
  const L = CONFIG.life;
  const C = L.counts;
  const qScale = quality === 'low' ? 0.5 : quality === 'med' ? 0.8 : 1;

  // ---- slot layout ----
  let n = 0;
  const slot = (count) => { const s = n; n += count; return s; };
  const S = {
    leaves: slot(C.leaves),
    snow: slot(C.snow),
    petals: slot(C.petals),
    rain: slot(C.rain),
    dust: slot(C.dust),
    gusts: slot(C.gusts),
    butterflies: slot(C.butterflies * 2),
    birds: slot(C.flocks * C.flockSize * 2),
  };
  const NBITS = n;
  n = 0;
  const T = {
    mist: slot(C.mist),
    clouds: slot(C.clouds),
    birdShadows: slot(C.flocks * C.flockSize),
    fireflies: slot(C.fireflies),
  };
  const NSOFT = n;

  const rng = mulberry32(0x51f3 + 977);
  const R = new Float32Array(NBITS * 6);
  for (let i = 0; i < R.length; i++) R[i] = rng();
  const Q = new Float32Array(NSOFT * 6);
  for (let i = 0; i < Q.length; i++) Q[i] = rng();

  // ---- bits mesh ----
  const shapeTex = makeWatercolorAtlas();
  const bitsMat = new THREE.MeshLambertMaterial({
    map: shapeTex,
    side: THREE.DoubleSide,
    alphaTest: 0.24,
    transparent: false,
  });
  const liftUniform = { value: 0 };
  bitsMat.onBeforeCompile = (shader) => {
    shader.uniforms.uLifeLift = liftUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aRect;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvMapUv = aRect.xy + uv * aRect.zw;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uLifeLift;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * uLifeLift;');
  };
  bitsMat.customProgramCacheKey = () => 'life-wc-bits-v2';

  const bitsGeo = curvedQuad();
  const rectArr = new Float32Array(NBITS * 4);
  const rectAttr = new THREE.InstancedBufferAttribute(rectArr, 4);
  rectAttr.setUsage(THREE.DynamicDrawUsage);
  bitsGeo.setAttribute('aRect', rectAttr);

  const bits = new THREE.InstancedMesh(bitsGeo, bitsMat, NBITS);
  bits.name = 'life_bits';
  bits.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  bits.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NBITS * 3), 3);
  bits.frustumCulled = false;
  bits.castShadow = false;
  bits.receiveShadow = false;
  const M = bits.instanceMatrix.array;
  M.fill(0);
  for (let i = 0; i < NBITS; i++) M[i * 16 + 15] = 1;

  const col = new THREE.Color();
  function paint(start, count, colors, cells, stride = 1) {
    const ca = bits.instanceColor.array;
    for (let j = 0; j < count; j++) {
      const i = start + j;
      const pick = Math.floor(j / stride);
      col.set(colors[Math.floor(hash3(pick, start, 3) * colors.length) % colors.length]);
      const shade = 0.92 + 0.08 * hash3(pick, start, 4);
      ca[i * 3] = col.r * shade;
      ca[i * 3 + 1] = col.g * shade;
      ca[i * 3 + 2] = col.b * shade;
      cellRect(rectArr, i * 4, cells[Math.floor(hash3(pick, start, 5) * cells.length) % cells.length], stride === 2 && j % 2 === 1);
    }
  }
  paint(S.leaves, C.leaves, L.leaves.colors, [CELLS.leaf, CELLS.leaf2, CELLS.leaf]);
  paint(S.snow, C.snow, L.snow.colors, [CELLS.flake, CELLS.dot]);
  paint(S.petals, C.petals, L.petals.colors, [CELLS.petal]);
  paint(S.rain, C.rain, L.rain.colors, [CELLS.drop]);
  paint(S.dust, C.dust, L.dust.colors, [CELLS.dot]);
  paint(S.gusts, C.gusts, L.gusts.colors, [CELLS.gust]);
  paint(S.butterflies, C.butterflies * 2, L.butterflies.colors, [CELLS.flyWing], 2);
  paint(S.birds, C.flocks * C.flockSize * 2, L.birds.colors, [CELLS.birdWing], 2);
  bits.instanceColor.needsUpdate = true;
  rectAttr.needsUpdate = true;

  // ---- soft mesh ----
  const softGeo = new THREE.PlaneGeometry(1, 1);
  const colArr = new Float32Array(NSOFT * 4);
  const parArr = new Float32Array(NSOFT * 4);
  const colAttr = new THREE.InstancedBufferAttribute(colArr, 4);
  const parAttr = new THREE.InstancedBufferAttribute(parArr, 4);
  colAttr.setUsage(THREE.DynamicDrawUsage);
  parAttr.setUsage(THREE.DynamicDrawUsage);
  softGeo.setAttribute('aCol', colAttr);
  softGeo.setAttribute('aPar', parAttr);
  const softMat = new THREE.ShaderMaterial({
    vertexShader: SOFT_VERT,
    fragmentShader: SOFT_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    toneMapped: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  const soft = new THREE.InstancedMesh(softGeo, softMat, NSOFT);
  soft.name = 'life_soft';
  soft.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  soft.frustumCulled = false;
  soft.castShadow = soft.receiveShadow = false;
  soft.renderOrder = 50;
  const SM = soft.instanceMatrix.array;
  SM.fill(0);
  for (let i = 0; i < NSOFT; i++) SM[i * 16 + 15] = 1;

  const group = new THREE.Group();
  group.name = 'life';
  group.add(bits, soft);
  scene.add(group);

  // ---- instance writers ----
  function hide(A, i) {
    const o = i * 16;
    A[o] = A[o + 1] = A[o + 2] = A[o + 4] = A[o + 5] = A[o + 6] = A[o + 8] = A[o + 9] = A[o + 10] = 0;
  }

  function put(A, i, x, y, z, yaw, pitch, roll, sx, sy) {
    const o = i * 16;
    const cy = Math.cos(yaw); const sy_ = Math.sin(yaw);
    const cx = Math.cos(pitch); const sx_ = Math.sin(pitch);
    const cz = Math.cos(roll); const sz = Math.sin(roll);
    A[o] = (cy * cz + sy_ * sx_ * sz) * sx; A[o + 1] = cx * sz * sx; A[o + 2] = (-sy_ * cz + cy * sx_ * sz) * sx;
    A[o + 4] = (-cy * sz + sy_ * sx_ * cz) * sy; A[o + 5] = cx * cz * sy; A[o + 6] = (sy_ * sz + cy * sx_ * cz) * sy;
    A[o + 8] = sy_ * cx * sx; A[o + 9] = -sx_ * sx; A[o + 10] = cy * cx * sx;
    A[o + 12] = x; A[o + 13] = y; A[o + 14] = z;
  }

  function putBasis(A, i, x, y, z, Xx, Xy, Xz, Yx, Yy, Yz, sx, sy, sz = sx) {
    const o = i * 16;
    A[o] = Xx * sx; A[o + 1] = Xy * sx; A[o + 2] = Xz * sx;
    A[o + 4] = Yx * sy; A[o + 5] = Yy * sy; A[o + 6] = Yz * sy;
    A[o + 8] = (Xy * Yz - Xz * Yy) * sz; A[o + 9] = (Xz * Yx - Xx * Yz) * sz; A[o + 10] = (Xx * Yy - Xy * Yx) * sz;
    A[o + 12] = x; A[o + 13] = y; A[o + 14] = z;
  }

  function softPut(i, x, y, z, yaw, pitch, sx, sy, r, g, b, a, opacity, front, shape) {
    put(SM, i, x, y, z, yaw, pitch, 0, sx, sy);
    const o = i * 4;
    colArr[o] = r; colArr[o + 1] = g; colArr[o + 2] = b; colArr[o + 3] = a;
    parArr[o] = opacity; parArr[o + 1] = front; parArr[o + 2] = Q[i * 6 + 5]; parArr[o + 3] = shape;
  }
  function softHide(i) { hide(SM, i); colArr[i * 4 + 3] = 0; }

  // ---- state ----
  const wC = new Float32Array(NB); const wE = new Float32Array(NB); const wW = new Float32Array(NB); const wN = new Float32Array(NB); const wS = new Float32Array(NB);
  const dC = new Float32Array(NK); const dGx = new Float32Array(NK); const dGz = new Float32Array(NK);
  let forced = -1;
  let enabled = L.enabled !== false;
  let birdsOnly = !!(CONFIG.world.watercolor && CONFIG.world.watercolor.enabled && CONFIG.world.watercolor.birdsOnlyLife);
  let weatherMode = birdsOnly ? 'clear' : 'auto';
  let weatherIntensity = 1.0;
  let birdsVisible = true;
  let nightAmt = daynight && daynight.night ? 1 : 0;
  let time = 0; let fx = 0; let fz = 0; let camYaw = 0; let camElev = 0.9; let camHX = 0; let camHZ = 0.8;
  let windX = 0.94; let windZ = 0.34;
  let lightX = 0.4; let lightZ = 0.3;
  let keyLight = null; let keySearched = false;
  const findKey = (o) => { if (!keyLight && o.isDirectionalLight && o.castShadow) keyLight = o; };
  const cMist = new THREE.Color(); const cMistN = new THREE.Color('#2a3350'); const cMistD = new THREE.Color('#e3e9ea');
  const cCloud = new THREE.Color(); const cFly = new THREE.Color();

  // bird flocks
  const NF = C.flocks;
  const FS = C.flockSize;
  const fCyc = new Float64Array(NF).fill(-1e9);
  const fCx = new Float32Array(NF);
  const fCz = new Float32Array(NF);
  const fBiome = new Int8Array(NF).fill(-1);

  // landing queries
  const landX = new Float32Array(NBITS).fill(1e9); const landZ = new Float32Array(NBITS).fill(1e9);
  const landT = new Uint8Array(NBITS); const landH = new Float32Array(NBITS);
  function landing(i, x, z) {
    if (Math.abs(landX[i] - x) < 0.01 && Math.abs(landZ[i] - z) < 0.01) return landT[i];
    landX[i] = x; landZ[i] = z; landT[i] = 0; landH[i] = 0;
    const w = world;
    if (w) {
      try {
        if (w.surfaceAt(x, z) === 'water') landT[i] = 1;
        else if (!w.isWalkable(x, z)) landT[i] = 2;
        else landH[i] = w.heightAt(x, z) || 0;
      } catch { /* outside world */ }
    }
    return landT[i];
  }
  const ROOF_Y = 0.55;

  const NSPOT = NBITS + C.fireflies;
  const spotAX = new Float32Array(NSPOT).fill(1e9); const spotAZ = new Float32Array(NSPOT).fill(1e9);
  const spotF = new Uint8Array(NSPOT); const spotX = new Float32Array(NSPOT); const spotZ = new Float32Array(NSPOT);
  const FLOWER_RX = /flower|garden|orchard|gazebo|blossom|meadow/;
  function spotFlag(i, x, z, kind) {
    if (Math.abs(spotAX[i] - x) < 0.01 && Math.abs(spotAZ[i] - z) < 0.01) return spotF[i];
    spotAX[i] = x; spotAZ[i] = z; spotF[i] = 0; spotX[i] = 0; spotZ[i] = 0;
    try {
      if (kind === 1) {
        const cell = wfc.get(Math.round(x / TILE_SIZE), Math.round(z / TILE_SIZE));
        if (cell && FLOWER_RX.test(cell.model)) spotF[i] = 1;
      } else if (world) {
        for (let ri = 0; ri < 4 && !spotF[i]; ri++) {
          for (let k = 0; k < 8; k++) {
            const a = (k + (i % 8) * 0.37) * (TAU / 8);
            const ox = Math.cos(a) * ri * 0.8;
            const oz = Math.sin(a) * ri * 0.8;
            if (world.surfaceAt(x + ox, z + oz) === 'water') {
              spotF[i] = 1; spotX[i] = ox * 0.85; spotZ[i] = oz * 0.85;
              break;
            }
            if (ri === 0) break;
          }
        }
      }
    } catch { /* outside world */ }
    return spotF[i];
  }

  let hOx = 0; let hOy = 10; let hOz = 10; let hDx = 0; let hDy = -0.7; let hDz = -0.7; let hLen = 0;
  function clearK(x, y, z) {
    if (hLen <= 0) return 1;
    const rx = x - hOx; const ry = y - hOy; const rz = z - hOz;
    const t = rx * hDx + ry * hDy + rz * hDz;
    if (t < 0 || t > hLen + 0.1) return 1;
    const px = rx - hDx * t; const py = ry - hDy * t; const pz = rz - hDz * t;
    const d2 = px * px + py * py + pz * pz;
    if (d2 > 0.1764) return 1;
    return smooth(0.24, 0.42, Math.sqrt(d2));
  }
  function camK(x, y, z) {
    const rx = x - hOx; const ry = y - hOy; const rz = z - hOz;
    return smooth(2.2, 5.0, Math.sqrt(rx * rx + ry * ry + rz * rz));
  }

  function gate(k, dx, dz, rank, W, D) {
    let d = (dC[k] + dGx[k] * dx + dGz[k] * dz - rank * 0.88) / 0.12;
    if (d <= 0) return 0;
    if (d > 1) d = 1;
    const ax = Math.abs(dx) / (W * 0.5); const az = Math.abs(dz) / (D * 0.5);
    const e = ax > az ? ax : az;
    return d * d * (3 - 2 * d) * (e < 0.86 ? 1 : Math.max(0, (1 - e) / 0.14));
  }

  function fallers(k, cfg, start, count) {
    const W = L.box.w; const D = L.box.d; const H = L.box.h;
    for (let j = 0; j < count; j++) {
      const i = start + j; const r = i * 6;
      const fall = mix(cfg.fall, R[r]);
      const tFall = H / fall; const period = tFall + cfg.land;
      const ph = time / period + R[r + 1] * 7;
      const cyc = Math.floor(ph); const u = (ph - cyc) * period;
      let dx = hash3(i, cyc, 11) * W - fx; dx -= W * Math.round(dx / W);
      let dz = hash3(i, cyc, 23) * D - fz; dz -= D * Math.round(dz / D);
      const g = gate(k, dx, dz, (j + 0.5) / count, W, D);
      if (g <= 0) { hide(M, i); continue; }
      const size = mix(cfg.size, R[r + 2]) * g;
      const lt = landing(i, fx + dx, fz + dz);
      if (u < tFall) {
        const rem = tFall - u; const y = rem * fall;
        if (lt === 2 && y < ROOF_Y) { hide(M, i); continue; }
        const sw = Math.sin(time * (0.8 + R[r + 3]) + R[r + 4] * TAU) * cfg.sway * (y < 1 ? y : 1);
        const px = fx + dx - windX * cfg.wind * rem - windZ * sw;
        const pz = fz + dz - windZ * cfg.wind * rem + windX * sw;
        const py = y + 0.03 + landH[i];
        const s = size * smooth(0, 0.6, u) * clearK(px, py, pz) * camK(px, py, pz) * (lt === 2 ? smooth(ROOF_Y, ROOF_Y + 0.3, y) : 1);
        if (s <= 0.0005) { hide(M, i); continue; }
        put(M, i, px, py, pz, R[r + 4] * TAU + time * cfg.tumble * (0.5 + R[r + 5]), -HALF_PI + 0.8 * Math.sin(time * cfg.tumble * 0.9 + R[r + 3] * TAU), sw * 1.4, s, s * 1.15);
      } else {
        if (lt !== 0) { hide(M, i); continue; }
        const s = size * (1 - smooth(0.55, 1, (u - tFall) / cfg.land));
        put(M, i, fx + dx, 0.028 + R[r + 5] * 0.012 + landH[i], fz + dz, R[r + 4] * TAU, -HALF_PI + (R[r + 3] - 0.5) * 0.3, 0, s, s * 1.15);
      }
    }
  }

  function rain() {
    const cfg = L.rain; const W = L.box.w; const D = L.box.d; const H = L.box.h; const count = C.rain;
    const slant = Math.atan2(cfg.wind, 7) * (Math.cos(camYaw) * windX - Math.sin(camYaw) * windZ);
    let rectDirty = false;
    for (let j = 0; j < count; j++) {
      const i = S.rain + j; const r = i * 6;
      const fall = mix(cfg.fall, R[r]);
      const tFall = H / fall; const period = tFall + cfg.land;
      const ph = time / period + R[r + 1] * 7;
      const cyc = Math.floor(ph); const u = (ph - cyc) * period;
      let dx = hash3(i, cyc, 11) * W - fx; dx -= W * Math.round(dx / W);
      let dz = hash3(i, cyc, 23) * D - fz; dz -= D * Math.round(dz / D);
      const g = gate(K.rain, dx, dz, (j + 0.5) / count, W, D);
      if (g <= 0) { hide(M, i); continue; }
      const lt = landing(i, fx + dx, fz + dz);
      if (u < tFall) {
        const rem = tFall - u; const len = mix(cfg.size, R[r + 2]);
        if (lt === 2 && rem * fall < ROOF_Y) { hide(M, i); continue; }
        const px = fx + dx - windX * cfg.wind * rem;
        const py = rem * fall + len * 0.5 + landH[i];
        const pz = fz + dz - windZ * cfg.wind * rem;
        const wd = cfg.width * g * clearK(px, py, pz) * camK(px, py, pz);
        if (wd <= 0.0003) { hide(M, i); continue; }
        cellRect(rectArr, i * 4, CELLS.drop);
        rectDirty = true;
        put(M, i, px, py, pz, camYaw, -0.35, -slant, wd, len);
      } else {
        if (lt === 2) { hide(M, i); continue; }
        const l = (u - tFall) / cfg.land;
        const s = cfg.splash * (0.3 + 0.7 * l) * g * (l > 0.8 ? (1 - l) / 0.2 : 1);
        cellRect(rectArr, i * 4, CELLS.ring);
        rectDirty = true;
        put(M, i, fx + dx, 0.03 + landH[i], fz + dz, 0, -HALF_PI, 0, s, s);
      }
    }
    if (rectDirty) rectAttr.needsUpdate = true;
  }

  function dust() {
    const cfg = L.dust; const W = L.box.w; const D = L.box.d; const count = C.dust;
    for (let j = 0; j < count; j++) {
      const i = S.dust + j; const r = i * 6;
      const sp = mix(cfg.speed, R[r]);
      let dx = R[r + 1] * W + windX * sp * time - fx; dx -= W * Math.round(dx / W);
      let dz = R[r + 2] * D + windZ * sp * time - fz; dz -= D * Math.round(dz / D);
      const g = gate(K.dust, dx, dz, (j + 0.5) / count, W, D);
      if (g <= 0) { hide(M, i); continue; }
      const py = mix(cfg.height, R[r + 3]) + 0.14 * Math.sin(time * 0.5 + R[r + 5] * TAU);
      const s = mix(cfg.size, R[r + 4]) * g * clearK(fx + dx, py, fz + dz) * camK(fx + dx, py, fz + dz);
      if (s <= 0.0005) { hide(M, i); continue; }
      put(M, i, fx + dx, py, fz + dz, camYaw + Math.sin(time * 0.7 + R[r + 5] * TAU), -camElev, time * 0.4 + R[r] * TAU, s, s);
    }
  }

  function gusts() {
    const cfg = L.gusts; const W = L.box.w; const D = L.box.d; const count = C.gusts;
    const yaw = Math.atan2(-windZ, windX);
    for (let j = 0; j < count; j++) {
      const i = S.gusts + j; const r = i * 6;
      let env = Math.sin(time * TAU / cfg.period + R[r + 2] * 1.4);
      env = env > 0 ? env * env * env : 0;
      let dx = R[r + 1] * W + windX * cfg.speed * time - fx; dx -= W * Math.round(dx / W);
      let dz = R[r + 4] * D + windZ * cfg.speed * time * 0.6 - fz; dz -= D * Math.round(dz / D);
      const g = gate(K.gusts, dx, dz, (j + 0.5) / count, W, D) * env;
      if (g <= 0.02) { hide(M, i); continue; }
      put(M, i, fx + dx, mix(cfg.height, R[r + 3]), fz + dz, yaw, -HALF_PI + 0.25, 0, mix(cfg.length, R[r]) * g, cfg.width);
    }
  }

  /** Articulated 2-wing hinge transform (slot i = right wing, slot i+1 = mirrored left wing). */
  function wings(i, x, y, z, heading, flap, span, chord) {
    const sh = Math.sin(heading); const ch = Math.cos(heading);
    const ca = Math.cos(flap); const sa = Math.sin(flap);
    let Xx = ch * ca; let Xz = -sh * ca;
    putBasis(M, i, x + Xx * span * 0.47, y + sa * span * 0.47, z + Xz * span * 0.47, Xx, sa, Xz, sh, 0, ch, span, chord);
    Xx = -Xx; Xz = -Xz;
    putBasis(M, i + 1, x + Xx * span * 0.47, y + sa * span * 0.47, z + Xz * span * 0.47, Xx, sa, Xz, -sh, 0, -ch, span, chord);
  }

  function butterflies() {
    const cfg = L.butterflies; const W = L.box.w; const D = L.box.d; const count = C.butterflies;
    for (let j = 0; j < count; j++) {
      const i = S.butterflies + j * 2; const r = i * 6;
      let dx = R[r] * W - fx; dx -= W * Math.round(dx / W);
      let dz = R[r + 1] * D - fz; dz -= D * Math.round(dz / D);
      let g = gate(K.butterflies, dx * 0.8, dz * 0.8, (j + 0.5) / count, W, D);
      const fl = cfg.flowers > 0 && dC[K.butterflies] > 0.02 ? spotFlag(i, fx + dx, fz + dz, 1) : 0;
      if (fl) {
        const ax = Math.abs(dx) / (W * 0.5); const az = Math.abs(dz) / (D * 0.5);
        const e = ax > az ? ax : az;
        g = Math.max(g, cfg.flowers * smooth(0.02, 0.2, dC[K.butterflies]) * (e < 0.86 ? 1 : Math.max(0, (1 - e) / 0.14)));
      }
      if (g <= 0) { hide(M, i); hide(M, i + 1); continue; }
      const a = time * 0.45 + R[r + 2] * TAU;
      const b = time * 0.31 + R[r + 3] * TAU;
      const rm = fl ? cfg.roam * 0.6 : cfg.roam;
      const ox = rm * (Math.sin(a) + 0.4 * Math.sin(2.3 * b));
      const oz = rm * (Math.cos(1.2 * b) + 0.4 * Math.sin(1.7 * a));
      const vx = 0.45 * Math.cos(a) + 0.285 * Math.cos(2.3 * b);
      const vz = -0.372 * Math.sin(1.2 * b) + 0.306 * Math.cos(1.7 * a);
      const y = mix(cfg.height, 0.5 + 0.5 * Math.sin(time * 0.8 + R[r + 4] * TAU)) + 0.04 * Math.sin(time * cfg.flap);
      const ck = g * clearK(fx + dx + ox, y, fz + dz + oz);
      if (ck <= 0.01) { hide(M, i); hide(M, i + 1); continue; }
      wings(i, fx + dx + ox, y, fz + dz + oz, Math.atan2(vx, vz), 0.1 + 1.02 * Math.abs(Math.sin(time * cfg.flap + R[r + 5] * TAU)), cfg.size * ck, cfg.size * 1.25 * ck);
    }
  }

  function tintFlock(f, biomeId) {
    const pal = (L.birds.biomeColors && L.birds.biomeColors[biomeId]) || L.birds.colors;
    const ca = bits.instanceColor.array;
    for (let j = 0; j < FS; j++) {
      const i = S.birds + (f * FS + j) * 2;
      col.set(pal[Math.floor(hash3(f, j, 17) * pal.length) % pal.length]);
      const shade = 0.90 + 0.10 * hash3(f, j, 29);
      for (const s of [i, i + 1]) {
        ca[s * 3] = col.r * shade;
        ca[s * 3 + 1] = col.g * shade;
        ca[s * 3 + 2] = col.b * shade;
      }
    }
    bits.instanceColor.needsUpdate = true;
  }

  function birds() {
    const cfg = L.birds;
    const dens = dC[K.birds];
    for (let f = 0; f < NF; f++) {
      const period = cfg.period * (1 + 0.23 * f);
      const ph = time / period + 0.37 * f + 0.12;
      const cyc = Math.floor(ph);
      const u = (ph - cyc) * period;
      const active = u < cfg.cross && dens > (f + 0.4) / NF * 0.9;
      if (active && (fCyc[f] !== cyc || Math.abs(fCx[f] - fx) + Math.abs(fCz[f] - fz) > 30)) {
        const h = cfg.height + 0.35 * f;
        fCyc[f] = cyc;
        fCx[f] = fx + camHX * h;
        fCz[f] = fz + camHZ * h;
        const bId = forced >= 0 ? BIOMES[forced] : (world && world.biomeAt ? world.biomeAt(fCx[f], fCz[f]) : 'heartland');
        const bIdx = BIOME_INDEX[bId] ?? 0;
        if (fBiome[f] !== bIdx) {
          fBiome[f] = bIdx;
          tintFlock(f, bId);
        }
      }
      const ang = hash3(f, cyc, 5) * TAU;
      const dirx = Math.cos(ang);
      const dirz = Math.sin(ang);
      const s = u / cfg.cross;
      const along = (s - 0.5) * cfg.span;
      const lat = (hash3(f, cyc, 7) - 0.5) * 5 + Math.sin(s * 5 + f) * 0.8;
      const bx = fCx[f] + dirx * along - dirz * lat;
      const bz = fCz[f] + dirz * along + dirx * lat;
      const nBirds = 3 + Math.floor(hash3(f, cyc, 9) * (FS - 2));
      const heading = Math.atan2(dirx, dirz);
      for (let j = 0; j < FS; j++) {
        const i = S.birds + (f * FS + j) * 2;
        const si = T.birdShadows + f * FS + j;
        if (!active || j >= nBirds) {
          hide(M, i);
          hide(M, i + 1);
          softHide(si);
          continue;
        }
        const row = (j + 1) >> 1;
        const side = j % 2 ? 1 : -1;
        const px = bx - dirx * row * 0.55 - dirz * side * row * 0.45;
        const pz = bz - dirz * row * 0.55 + dirx * side * row * 0.45;
        // Graceful flap-and-soar cadence
        const glideMask = Math.max(0, Math.sin(time * 0.85 + j * 1.1 + f * 1.9));
        const soar = smooth(0.35, 0.72, glideMask);
        const flap = (1 - soar) * 0.72 * Math.sin(time * cfg.flap + j * 0.95 + f) + soar * 0.18;
        const py = cfg.height + 0.35 * f + 0.12 * Math.sin(time * 1.3 + j * 1.7) - 0.024 * Math.sin(time * cfg.flap + j * 0.95 + f) * (1 - soar);
        const span = cfg.wing * 1.42;
        const chord = cfg.wing * 1.28;
        wings(i, px, py, pz, heading, flap, span, chord);

        const sa = cfg.shadow * (1 - nightAmt) * (0.88 + 0.12 * Math.cos(flap));
        if (sa > 0.003) softPut(si, px - lightX * py, 0.03, pz - lightZ * py, 0, -HALF_PI, 0.62, 0.48, cCloud.r, cCloud.g, cCloud.b, sa, 1, 1, 1);
        else softHide(si);
      }
    }
  }

  function mist() {
    const cfg = L.mist; const W = L.box.w + 4; const D = L.box.d; const count = C.mist;
    for (let j = 0; j < count; j++) {
      const i = T.mist + j; const q = i * 6;
      let dx = Q[q] * W + windX * cfg.drift * (0.6 + Q[q + 2]) * time - fx; dx -= W * Math.round(dx / W);
      let dz = Q[q + 1] * D - fz; dz -= D * Math.round(dz / D);
      const g = gate(K.mist, dx, dz, (j + 0.5) / count, W, D);
      if (g <= 0) { softHide(i); continue; }
      softPut(i, fx + dx, cfg.y + 0.06 * Math.sin(time * 0.3 + Q[q + 3] * TAU), fz + dz, camYaw, -0.3, mix(cfg.size, Q[q + 3]), cfg.height * (0.8 + 0.4 * Q[q + 4]),
        cMist.r, cMist.g, cMist.b, cfg.alpha * g, 1, 0, 1);
    }
  }

  function clouds() {
    const cfg = L.clouds; const W = cfg.span; const count = C.clouds;
    for (let j = 0; j < count; j++) {
      const i = T.clouds + j; const q = i * 6;
      let dx = Q[q] * W + windX * cfg.speed * time - fx; dx -= W * Math.round(dx / W);
      let dz = Q[q + 1] * W + windZ * cfg.speed * time - fz; dz -= W * Math.round(dz / W);
      const g = gate(K.clouds, 0, 0, (j + 0.5) / count, 1, 1) * (1 - smooth(0.8, 1, Math.max(Math.abs(dx), Math.abs(dz)) / (W * 0.5)));
      if (g <= 0) { softHide(i); continue; }
      const s = mix(cfg.size, Q[q + 2]);
      softPut(i, fx + dx, 0.02, fz + dz, Q[q + 3] * TAU, -HALF_PI, s, s * (0.62 + 0.25 * Q[q + 4]), cCloud.r, cCloud.g, cCloud.b, cfg.alpha * g, 1, 1, 1);
    }
  }

  function fireflies() {
    const cfg = L.fireflies; const W = L.box.w; const D = L.box.d; const count = C.fireflies;
    for (let j = 0; j < count; j++) {
      const i = T.fireflies + j; const q = i * 6;
      let dx = Q[q] * W - fx; dx -= W * Math.round(dx / W);
      let dz = Q[q + 1] * D - fz; dz -= D * Math.round(dz / D);
      let g = gate(K.fireflies, dx, dz, (j + 0.5) / count, W, D);
      let wx = 0; let wz = 0;
      if (cfg.water > 0 && dC[K.fireflies] > 0.02 && spotFlag(NBITS + j, fx + dx, fz + dz, 0)) {
        wx = spotX[NBITS + j]; wz = spotZ[NBITS + j];
        const ax = Math.abs(dx) / (W * 0.5); const az = Math.abs(dz) / (D * 0.5);
        const e = ax > az ? ax : az;
        g = Math.max(g, cfg.water * smooth(0.02, 0.2, dC[K.fireflies]) * (e < 0.86 ? 1 : Math.max(0, (1 - e) / 0.14)));
      }
      if (g <= 0) { softHide(i); continue; }
      dx += wx; dz += wz;
      const a = time * 0.33 + Q[q + 2] * TAU;
      const b = time * 0.21 + Q[q + 3] * TAU;
      let pulse = Math.sin(time * (0.9 + Q[q + 4] * 0.9) + Q[q + 5] * TAU);
      pulse = pulse > 0 ? pulse * pulse : 0;
      const glow = cfg.glow * g * (0.12 + 0.88 * pulse);
      const s = cfg.size * (0.75 + 0.5 * Q[q + 4]);
      softPut(i, fx + dx + cfg.roam * (Math.sin(a) + 0.5 * Math.sin(2.1 * b)), mix(cfg.height, 0.5 + 0.5 * Math.sin(time * 0.4 + Q[q + 2] * TAU)),
        fz + dz + cfg.roam * (Math.cos(1.3 * b) + 0.5 * Math.sin(1.6 * a)), camYaw, -camElev, s, s, cFly.r * glow, cFly.g * glow, cFly.b * glow, 1, 0, 0, 0);
    }
  }

  function sharpen(w) {
    let s = 0;
    for (let b = 0; b < NB; b++) { w[b] = smooth(0.2, 0.8, w[b]); s += w[b]; }
    if (s > 0) for (let b = 0; b < NB; b++) w[b] /= s; else w[0] = 1;
  }

  const WEATHER_PRESETS = {
    clear: { birds: 0.75 },
    rain: { rain: 0.65, mist: 0.45, clouds: 0.7, birds: 0.4 },
    storm: { rain: 1.0, mist: 0.85, clouds: 1.0, gusts: 0.5, birds: 0.15 },
    snow: { snow: 1.0, mist: 0.35, clouds: 0.5, birds: 0.45 },
    petals: { petals: 1.0, butterflies: 0.7, birds: 1.0 },
    leaves: { leaves: 1.0, gusts: 0.35, birds: 0.9 },
    mist: { mist: 1.0, clouds: 0.6, birds: 0.65 },
    fireflies: { fireflies: 1.0, mist: 0.25, birds: 0.5 },
  };

  function densities() {
    const preset = weatherMode !== 'auto' ? WEATHER_PRESETS[weatherMode] : null;
    if (preset) {
      for (let k = 0; k < NK; k++) {
        const name = KINDS[k];
        const base = preset[name] || 0;
        const mul = name === 'birds' ? (birdsVisible ? 1 : 0) : weatherIntensity;
        dC[k] = base * mul;
        dGx[k] = 0;
        dGz[k] = 0;
      }
      return;
    }
    const ts = 1 / TILE_SIZE;
    if (forced >= 0) {
      for (let b = 0; b < NB; b++) { wC[b] = b === forced ? 1 : 0; wE[b] = wW[b] = wN[b] = wS[b] = wC[b]; }
    } else {
      biomeWeights(seed, fx * ts, fz * ts, wC);
      biomeWeights(seed, (fx + GRAD) * ts, fz * ts, wE);
      biomeWeights(seed, (fx - GRAD) * ts, fz * ts, wW);
      biomeWeights(seed, fx * ts, (fz + GRAD) * ts, wS);
      biomeWeights(seed, fx * ts, (fz - GRAD) * ts, wN);
    }
    sharpen(wC); sharpen(wE); sharpen(wW); sharpen(wN); sharpen(wS);
    const N = L.night;
    for (let k = 0; k < NK; k++) {
      const name = KINDS[k];
      let c = 0; let gx = 0; let gz = 0;
      for (let b = 0; b < NB; b++) {
        const row = L.biomes[BIOMES[b]];
        const v = (row && row[name]) || 0;
        c += wC[b] * v;
        gx += (wE[b] - wW[b]) * v;
        gz += (wS[b] - wN[b]) * v;
      }
      const nf = name === 'fireflies' ? nightAmt * (N.fireflies ?? 1) : 1 + ((N[name] ?? 1) - 1) * nightAmt;
      const q = name === 'clouds' || name === 'birds' || name === 'butterflies' ? 1 : qScale;
      const mul = name === 'birds' ? (birdsVisible ? 1 : 0) : weatherIntensity;
      dC[k] = c * nf * q * mul;
      dGx[k] = gx * nf * q * mul / (2 * GRAD);
      dGz[k] = gz * nf * q * mul / (2 * GRAD);
    }
    const dry = 1 - (L.fireflies.rainCut ?? 0.35) * Math.min(1, Math.max(0, dC[K.rain]) * 1.5);
    dC[K.fireflies] *= dry;
    dGx[K.fireflies] *= dry;
    dGz[K.fireflies] *= dry;
  }

  function update(dt, focus, cam = camera) {
    if (!enabled) return;
    time = state.time;
    fx = focus.x;
    fz = focus.z;
    const target = daynight && daynight.night ? 1 : 0;
    if (dt <= 0) nightAmt = target;
    else if (nightAmt !== target) nightAmt = target > nightAmt ? Math.min(1, nightAmt + dt / 1.6) : Math.max(0, nightAmt - dt / 1.6);

    if (cam) {
      const cx = cam.position.x - fx; const cz = cam.position.z - fz;
      camYaw = Math.atan2(cx, cz);
      camElev = Math.atan2(cam.position.y, Math.sqrt(cx * cx + cz * cz) || 1);
      if (cam.position.y > 0.5) { camHX = cx / cam.position.y; camHZ = cz / cam.position.y; }
      hOx = cam.position.x; hOy = cam.position.y; hOz = cam.position.z;
      const ax = fx - hOx; const ay = (focus.y || 0) + 0.3 - hOy; const az = fz - hOz;
      hLen = Math.sqrt(ax * ax + ay * ay + az * az);
      if (hLen > 1e-3) { hDx = ax / hLen; hDy = ay / hLen; hDz = az / hLen; }
    } else {
      hLen = 0;
    }

    const wl = Math.sqrt(L.wind[0] * L.wind[0] + L.wind[1] * L.wind[1]) || 1;
    windX = L.wind[0] / wl; windZ = L.wind[1] / wl;
    if (!keyLight && !keySearched) { keySearched = true; scene.traverse(findKey); }
    if (keyLight) {
      const lx = keyLight.position.x - keyLight.target.position.x;
      const ly = keyLight.position.y - keyLight.target.position.y;
      const lz = keyLight.position.z - keyLight.target.position.z;
      if (ly > 0.01) { lightX = lx / ly; lightZ = lz / ly; }
    }
    cMist.copy(cMistD).lerp(cMistN, nightAmt);
    liftUniform.value = 0.08 * nightAmt;
    cCloud.set(L.clouds.color);
    cFly.set(L.fireflies.color);
    paperUniforms.uPaperPoolCol.value.w = 0;
    densities();

    if (birdsOnly || weatherMode === 'clear') {
      dC[K.birds] = birdsVisible ? Math.max(dC[K.birds], 0.75) : 0;
      for (let i = 0; i < NBITS; i++) {
        if (i < S.birds || i >= S.birds + C.flocks * C.flockSize * 2) hide(M, i);
      }
      for (let i = 0; i < NSOFT; i++) {
        if (i < T.birdShadows || i >= T.birdShadows + C.flocks * C.flockSize) softHide(i);
      }
      if (birdsVisible) birds();
      else {
        for (let i = S.birds; i < S.birds + C.flocks * C.flockSize * 2; i++) hide(M, i);
        for (let i = T.birdShadows; i < T.birdShadows + C.flocks * C.flockSize; i++) softHide(i);
      }
    } else {
      fallers(K.leaves, L.leaves, S.leaves, C.leaves);
      fallers(K.snow, L.snow, S.snow, C.snow);
      fallers(K.petals, L.petals, S.petals, C.petals);
      rain();
      dust();
      gusts();
      butterflies();
      if (birdsVisible) birds();
      else {
        for (let i = S.birds; i < S.birds + C.flocks * C.flockSize * 2; i++) hide(M, i);
        for (let i = T.birdShadows; i < T.birdShadows + C.flocks * C.flockSize; i++) softHide(i);
      }
      mist();
      clouds();
      fireflies();
    }

    bits.instanceMatrix.needsUpdate = true;
    soft.instanceMatrix.needsUpdate = true;
    colAttr.needsUpdate = true;
    parAttr.needsUpdate = true;
  }

  return {
    group,
    bits,
    soft,
    update,
    settle() {},
    forceBiome(id) { forced = id == null ? -1 : (BIOME_INDEX[id] ?? -1); return forced >= 0 ? BIOMES[forced] : null; },
    setEnabled(v) { enabled = !!v; group.visible = enabled; },
    get enabled() { return enabled; },
    setBirdsOnly(v) {
      birdsOnly = !!v;
      weatherMode = birdsOnly ? 'clear' : 'auto';
    },
    get birdsOnly() { return birdsOnly; },
    setWeather(mode) {
      weatherMode = mode && (mode === 'auto' || WEATHER_PRESETS[mode]) ? mode : 'clear';
      birdsOnly = weatherMode === 'clear';
    },
    get weatherMode() { return weatherMode; },
    setWeatherIntensity(v) {
      weatherIntensity = Math.max(0, Math.min(2.5, Number.isFinite(Number(v)) ? Number(v) : 1));
    },
    get weatherIntensity() { return weatherIntensity; },
    setBirdsVisible(v) { birdsVisible = !!v; },
    get birdsVisible() { return birdsVisible; },
    get night() { return nightAmt; },
    densities() { const o = {}; for (let k = 0; k < NK; k++) o[KINDS[k]] = +dC[k].toFixed(3); return o; },
    lampOffsets() { return []; },
    setLampGate() {},
    lamps() { return []; },
    stats() {
      return { bits: NBITS, soft: NSOFT, drawCalls: 2, triangles: NBITS * 4 + NSOFT * 2, chimneys: 0, birdSprites: 0, land: { water: 0, blocked: 0, raised: 0, world: !!world } };
    },
    dispose() {
      paperUniforms.uPaperPoolCol.value.w = 0;
      scene.remove(group);
      bitsGeo.dispose();
      bitsMat.dispose();
      shapeTex.dispose();
      softGeo.dispose();
      softMat.dispose();
    },
  };
}
