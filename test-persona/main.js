import * as THREE from 'three';
import { BASE_PALETTES, PALETTE_KEYS } from '../src/watercolor/palettes.js';
import { createTrailSystem } from './shared/trails.js';
import { createLeafkinManager, calcKinCountFromResource } from './shared/leafkin.js';
import { createKonoha } from './personas/konoha.js';

const POND_POS = new THREE.Vector2(4.5, -2.0);
const POND_RADIUS = 2.85;
const ARENA_RADIUS = 17.5;

const canvas = document.getElementById('arena');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();

// ---- Sky dome (watercolor blue day / indigo night) ----
const skyGeo = new THREE.SphereGeometry(90, 28, 18);
const skyMat = new THREE.ShaderMaterial({
  uniforms: { uNight: { value: 0 } },
  vertexShader: `
    varying vec3 vPos;
    void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: `
    uniform float uNight;
    varying vec3 vPos;
    void main() {
      float h = clamp(normalize(vPos).y, 0.0, 1.0);
      vec3 dayCol = mix(vec3(0.58, 0.83, 0.93), vec3(0.16, 0.50, 0.88), smoothstep(0.0, 0.55, h));
      vec3 nightCol = mix(vec3(0.03, 0.06, 0.16), vec3(0.01, 0.02, 0.08), smoothstep(0.0, 0.6, h));
      gl_FragColor = vec4(mix(dayCol, nightCol, uNight), 1.0);
    }
  `,
  side: THREE.BackSide,
  depthWrite: false,
});
scene.add(new THREE.Mesh(skyGeo, skyMat));

// ---- Lighting ----
const hemi = new THREE.HemisphereLight('#dff4ff', '#6d9454', 0.85);
scene.add(hemi);

const sunDir = new THREE.Vector3(-10, 16, 8).normalize();
const keyLight = new THREE.DirectionalLight('#fff2d4', 2.2);
const SHADOW_EXTENT = 7.5;
const SHADOW_MAP_SIZE = 2048;
keyLight.position.copy(sunDir).multiplyScalar(20);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
keyLight.shadow.camera.left = -SHADOW_EXTENT;
keyLight.shadow.camera.right = SHADOW_EXTENT;
keyLight.shadow.camera.top = SHADOW_EXTENT;
keyLight.shadow.camera.bottom = -SHADOW_EXTENT;
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 42;
keyLight.shadow.bias = -0.00035;
keyLight.shadow.normalBias = 0.018;
keyLight.shadow.radius = 3.2;
scene.add(keyLight, keyLight.target);

const fillLight = new THREE.DirectionalLight('#a6d4ff', 0.55);
fillLight.position.set(-sunDir.x * 16, 8, -sunDir.z * 16);
scene.add(fillLight);

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const _shadowLr = new THREE.Vector3().crossVectors(WORLD_UP, sunDir).normalize();
const _shadowLu = new THREE.Vector3().crossVectors(sunDir, _shadowLr).normalize();
const _shadowCenter = new THREE.Vector3();

// ---- Painterly Watercolor Meadow Ground ----
const groundGeo = new THREE.PlaneGeometry(42, 42, 1, 1);
groundGeo.rotateX(-Math.PI / 2);
const groundMat = new THREE.ShaderMaterial({
  uniforms: {
    uArenaHalf: { value: 21.0 },
    uNightMix: { value: 0 },
    uSunDir: { value: sunDir.clone() },
    uPlayerPos: { value: new THREE.Vector3(0, 0, 0) },
    uShadowRadius: { value: 0.48 },
    uPondPos: { value: POND_POS.clone() },
    uPondRadius: { value: POND_RADIUS },
  },
  vertexShader: `
    varying vec2 vWorldXZ;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldXZ = wp.xz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform float uArenaHalf;
    uniform float uNightMix;
    uniform vec3 uSunDir;
    uniform vec3 uPlayerPos;
    uniform float uShadowRadius;
    uniform vec2 uPondPos;
    uniform float uPondRadius;
    varying vec2 vWorldXZ;

    float h21(vec2 p) {
      p = fract(p * vec2(127.1, 311.7));
      p += dot(p, p + 34.5);
      return fract(p.x * p.y);
    }
    float n2(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    void main() {
      float mottle = n2(vWorldXZ * 0.45) * 0.65 + n2(vWorldXZ * 1.45) * 0.35;
      float fine = n2(vWorldXZ * 6.5);

      vec3 grassDay = mix(vec3(0.24, 0.43, 0.14), vec3(0.32, 0.50, 0.17), mottle);
      vec3 grassNight = mix(vec3(0.03, 0.07, 0.09), vec3(0.05, 0.10, 0.12), mottle);
      vec3 grassCol = mix(grassDay, grassNight, uNightMix) * (0.94 + fine * 0.12);

      float rCenter = length(vWorldXZ) + (mottle - 0.5) * 0.22;
      float pathMask = smoothstep(3.05, 3.35, rCenter) * (1.0 - smoothstep(4.45, 4.78, rCenter));
      vec3 pathCol = mix(vec3(0.76, 0.63, 0.40), vec3(0.14, 0.14, 0.19), uNightMix) * (0.95 + fine * 0.09);
      vec3 col = mix(grassCol, pathCol, pathMask);

      float dPond = length(vWorldXZ - uPondPos) + (mottle - 0.5) * 0.12;
      float shoreMask = 1.0 - smoothstep(uPondRadius - 0.05, uPondRadius + 0.28, dPond);
      vec3 shoreCol = mix(vec3(0.84, 0.74, 0.52), vec3(0.15, 0.18, 0.25), uNightMix);
      col = mix(col, shoreCol, shoreMask * 0.88);

      vec2 pOff = vWorldXZ - uPlayerPos.xz;
      float pDist = length(pOff);
      float shadowCap = max(0.24, uShadowRadius - uPlayerPos.y * 0.08);
      float playerShadow = 1.0 - smoothstep(shadowCap * 0.30, shadowCap * 1.32, pDist) * (0.26 - uNightMix * 0.14);
      col *= playerShadow;
      float lanternPool = exp(-pDist * pDist * 1.45) * uNightMix * 0.42 * (1.0 - smoothstep(0.0, 2.2, uPlayerPos.y));
      col += vec3(0.46, 0.34, 0.12) * lanternPool;

      float edgeDist = length(vWorldXZ);
      float edgeFade = smoothstep(uArenaHalf - 4.0, uArenaHalf - 0.2, edgeDist);
      vec3 horizonCol = mix(vec3(0.56, 0.81, 0.91), vec3(0.03, 0.06, 0.16), uNightMix);
      col = mix(col, horizonCol, edgeFade * 0.85);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
  toneMapped: true,
});
scene.add(new THREE.Mesh(groundGeo, groundMat));

const shadowMat = new THREE.ShadowMaterial({ color: new THREE.Color('#182b34'), opacity: 0.40 });
shadowMat.depthWrite = false;
const shadowReceiver = new THREE.Mesh(groundGeo, shadowMat);
shadowReceiver.position.y = 0.006;
shadowReceiver.receiveShadow = true;
shadowReceiver.renderOrder = 1;
scene.add(shadowReceiver);

// ---- Scenic Reflective Pond ----
const pondGeo = new THREE.CircleGeometry(POND_RADIUS, 44);
pondGeo.rotateX(-Math.PI / 2);
const pondMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uNight: { value: 0 } },
  vertexShader: `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform float uNight;
    varying vec2 vUv;
    void main() {
      float r = length(vUv - 0.5) * 2.0;
      float ripple = sin(r * 24.0 - uTime * 3.0) * 0.5 + 0.5;
      vec3 shore = mix(vec3(0.45, 0.86, 0.78), vec3(0.14, 0.42, 0.56), uNight);
      vec3 deep = mix(vec3(0.12, 0.58, 0.64), vec3(0.04, 0.20, 0.36), uNight);
      vec3 col = mix(deep, shore, smoothstep(0.35, 0.98, r));
      col += vec3(0.35, 0.50, 0.45) * ripple * 0.14 * smoothstep(0.95, 0.4, r);
      float edge = smoothstep(1.0, 0.90, r);
      gl_FragColor = vec4(col, edge * 0.92);
    }
  `,
  transparent: true,
  depthWrite: false,
});
const pondMesh = new THREE.Mesh(pondGeo, pondMat);
pondMesh.position.set(POND_POS.x, 0.012, POND_POS.y);
pondMesh.renderOrder = 2;
scene.add(pondMesh);

// ---- Biome-Palette Watercolor Trees (Konoha absorbs leaves & colors from these!) ----
const arenaTrees = [];
function addBiomeTree(x, z, scale = 1, paletteKey = 'heartland') {
  const pal = BASE_PALETTES[paletteKey] || BASE_PALETTES.heartland;
  const tg = new THREE.Group();
  tg.position.set(x, 0, z);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13 * scale, 0.21 * scale, 1.5 * scale, 8),
    new THREE.MeshStandardMaterial({ color: pal.barkColor, roughness: 0.88 }),
  );
  trunk.position.y = 0.75 * scale;
  trunk.castShadow = true;
  tg.add(trunk);

  const puffSpecs = [
    [0, 2.0, 0, 0.98, pal.leafMidColor],
    [-0.55, 1.72, 0.28, 0.74, pal.leafShadowColor],
    [0.58, 1.80, -0.22, 0.78, pal.leafLightColor],
    [0.08, 2.48, 0.14, 0.70, pal.leafLightColor],
  ];
  for (const [ox, oy, oz, rad, colHex] of puffSpecs) {
    const crown = new THREE.Mesh(
      new THREE.IcosahedronGeometry(rad * scale, 1),
      new THREE.MeshStandardMaterial({ color: colHex, roughness: 0.82 }),
    );
    crown.position.set(ox * scale, oy * scale, oz * scale);
    crown.castShadow = true;
    tg.add(crown);
  }
  scene.add(tg);
  arenaTrees.push({ x, z, radius: 2.35 * scale, paletteKey, label: pal.label });
}

addBiomeTree(-4.8, -3.2, 1.10, 'heartland_autumn');
addBiomeTree(-5.6, 2.6, 1.05, 'blossom');
addBiomeTree(0.2, -5.8, 1.15, 'heartland');
addBiomeTree(-1.8, 6.2, 1.12, 'pinewood');
addBiomeTree(7.8, 4.6, 1.15, 'pinewood_autumn');
addBiomeTree(8.5, -7.0, 1.20, 'snow');
addBiomeTree(-9.0, -7.2, 1.18, 'desert');

// ---- Trails & Konoha ----
const trails = createTrailSystem(scene);
trails.setWater(POND_POS.x, POND_POS.y, POND_RADIUS);
const konoha = createKonoha();
scene.add(konoha.group);
const leafkin = createLeafkinManager(scene, ARENA_RADIUS);

// ---- Player Controller & State ----
const player = {
  pos: new THREE.Vector3(0, 0, 0),
  vel: new THREE.Vector2(0, 0),
  jumpY: 0,
  jumpVel: 0,
  isJumping: false,
  isGliding: false,
  peakJumpY: 0,
  landImpact: 0,
  idleTime: 0,
  leaves: 1.0,
  sprintCharge: 0,
  sprintBoost: 0,
  currentMaxSpeed: 3.4,
};

let autoGlideLeft = 0;
let simMove = null; // { vx, vz, running } optional programmatic movement for testing
const simOrbit = { active: false, running: true, radius: 6.2 };
let smoothCamHoverY = 0;
const smoothCamLookXZ = new THREE.Vector2(0, 0);
let controlledCreatureId = null; // null = Konoha, else 'leafkin-0'..'bird-1'
let selectedKinBehavior = 'auto';
let leafkinJumpQueued = false;
let autoSpawnedIdleKin = false;

let nightMode = false;
let nightMix = 0;
let simTime = 0;

const CAM_PRESETS = {
  close: { yaw: 0.25, pitch: 0.34, dist: 4.3, targetY: 0.42 },
  game: { yaw: 0.0, pitch: 0.73, dist: 10.5, targetY: 0.35 },
  low: { yaw: -0.25, pitch: 0.26, dist: 7.4, targetY: 0.55 },
};
const cam = {
  yaw: CAM_PRESETS.close.yaw,
  pitch: CAM_PRESETS.close.pitch,
  dist: CAM_PRESETS.close.dist,
  targetY: CAM_PRESETS.close.targetY,
  goalYaw: CAM_PRESETS.close.yaw,
  goalPitch: CAM_PRESETS.close.pitch,
  goalDist: CAM_PRESETS.close.dist,
  goalTargetY: CAM_PRESETS.close.targetY,
};
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 160);
const lookTarget = new THREE.Vector3();

// ---- UI Wiring ----
document.getElementById('p-title').textContent = konoha.name;
document.getElementById('p-tagline').textContent = konoha.tagline;
document.getElementById('p-desc').textContent = konoha.description;

const resBarEl = document.getElementById('res-bar');
const resPctEl = document.getElementById('res-pct');
const resSliderEl = document.getElementById('res-slider');
const kinCapHintEl = document.getElementById('kin-cap-hint');
const boostBarEl = document.getElementById('boost-bar');
const boostPctEl = document.getElementById('boost-pct');
const btnBoostSim = document.getElementById('btn-boost-sim');
const statusHintEl = document.getElementById('status-hint');
const tabHintEl = document.getElementById('tab-hint');
const controlBadgeEl = document.getElementById('control-badge');
const btnLeafkinToggle = document.getElementById('btn-leafkin-toggle');

let tabHintTimer = 0;
let resSliderDragging = false;
resSliderEl.addEventListener('pointerdown', () => { resSliderDragging = true; });
window.addEventListener('pointerup', () => { resSliderDragging = false; });
resSliderEl.addEventListener('input', () => {
  const minL = konoha.getMinResource ? konoha.getMinResource() : 0.06;
  player.leaves = Math.max(minL, Math.min(1.0, Number(resSliderEl.value) / 100));
});

let selectedExpr = 'random';
let selectedCircleMode = 'random';

const leafPaletteSelect = document.getElementById('leaf-palette-select');
for (const key of PALETTE_KEYS) {
  const opt = document.createElement('option');
  opt.value = key;
  opt.textContent = BASE_PALETTES[key].label;
  leafPaletteSelect.appendChild(opt);
}

const colLightIn = document.getElementById('col-light');
const colMidIn = document.getElementById('col-mid');
const colShadowIn = document.getElementById('col-shadow');
const autoAbsorbIn = document.getElementById('leaf-auto-absorb');

const SLIDER_SPECS = [
  { key: 'leafCount', label: 'Số lượng lá', min: 60, max: 420, step: 10, fmt: (v) => String(Math.round(v)) },
  { key: 'leafScale', label: 'Cỡ lá tổng', min: 0.5, max: 1.9, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'leafSizeMin', label: 'Cỡ lá nhỏ nhất (Min)', min: 0.25, max: 1.60, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'leafSizeMax', label: 'Cỡ lá lớn nhất (Max)', min: 0.60, max: 2.60, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'hoverHeight', label: 'Độ cao bay cách đất', min: 0.15, max: 0.85, step: 0.02, fmt: (v) => v.toFixed(2) },
  { key: 'jumpDive', label: 'Độ cắm đầu khi nhảy', min: 0.0, max: 1.8, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'tailJumpReact', label: 'Phản ứng đuôi khi nhảy', min: 0.0, max: 1.5, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'tailLength', label: 'Độ dài đuôi lá', min: 0.15, max: 2.50, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'windWisps', label: 'Dải gió luồng khí', min: 0.0, max: 2.0, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'hollowness', label: 'Độ rỗng khối lá', min: 0.5, max: 1.7, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'swirlSpeed', label: 'Tốc độ xoáy nhẹ', min: 0.1, max: 2.2, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'amorphAmp', label: 'Độ bất định hình', min: 0.0, max: 2.0, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'shedRate', label: 'Tốc độ rụng lá', min: 0.2, max: 2.5, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'pileHeight', label: 'Chiều cao đống lá', min: 0.25, max: 0.85, step: 0.02, fmt: (v) => v.toFixed(2) },
  { key: 'playfulness', label: 'Độ tinh nghịch (bất ngờ khi đứng yên)', min: 0.0, max: 2.5, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'leafVariance', label: 'Độ đa dạng sắc lá', min: 0.0, max: 2.0, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'glow', label: 'Ánh sáng đêm (gân lá, đom đóm)', min: 0.0, max: 2.0, step: 0.05, fmt: (v) => v.toFixed(2) },
];

const leafSliderSyncs = [];
const leafSlidersEl = document.getElementById('leaf-sliders');
for (const sp of SLIDER_SPECS) {
  const row = document.createElement('div');
  row.className = 'dev-row';
  const head = document.createElement('div');
  head.className = 'dev-row-head';
  const lbl = document.createElement('span');
  lbl.textContent = sp.label;
  const valSpan = document.createElement('span');
  valSpan.className = 'val';
  head.append(lbl, valSpan);

  const inp = document.createElement('input');
  inp.type = 'range';
  inp.min = String(sp.min);
  inp.max = String(sp.max);
  inp.step = String(sp.step);
  inp.addEventListener('input', () => {
    const v = Number(inp.value);
    konoha.config[sp.key] = v;
    if (sp.key === 'leafSizeMin' && v > konoha.config.leafSizeMax) {
      konoha.config.leafSizeMax = v;
      syncLeafDevUI();
      return;
    }
    if (sp.key === 'leafSizeMax' && v < konoha.config.leafSizeMin) {
      konoha.config.leafSizeMin = v;
      syncLeafDevUI();
      return;
    }
    valSpan.textContent = sp.fmt(v);
  });

  row.append(head, inp);
  leafSlidersEl.appendChild(row);
  leafSliderSyncs.push(() => {
    const v = konoha.config[sp.key];
    inp.value = String(v);
    valSpan.textContent = sp.fmt(v);
  });
}

function syncLeafDevUI() {
  const c = konoha.config;
  leafPaletteSelect.value = c.paletteKey;
  autoAbsorbIn.checked = c.autoAbsorbColor;
  colLightIn.value = c.leafLight;
  colMidIn.value = c.leafMid;
  colShadowIn.value = c.leafShadow;
  for (const fn of leafSliderSyncs) fn();
}

leafPaletteSelect.addEventListener('change', () => {
  konoha.applyPalette(leafPaletteSelect.value);
  syncLeafDevUI();
});
autoAbsorbIn.addEventListener('change', () => {
  konoha.config.autoAbsorbColor = autoAbsorbIn.checked;
});
for (const [inp, key] of [
  [colLightIn, 'leafLight'],
  [colMidIn, 'leafMid'],
  [colShadowIn, 'leafShadow'],
]) {
  inp.addEventListener('input', () => {
    konoha.config[key] = inp.value;
    konoha.applyManualColors();
  });
}

function setCamPreset(name) {
  const pr = CAM_PRESETS[name];
  if (!pr) return;
  cam.goalYaw = pr.yaw;
  cam.goalPitch = pr.pitch;
  cam.goalDist = pr.dist;
  cam.goalTargetY = pr.targetY;
  document.querySelectorAll('#cam-presets .btn').forEach((b) => b.classList.toggle('active', b.dataset.cam === name));
}

document.querySelectorAll('#cam-presets .btn').forEach((b) => b.addEventListener('click', () => setCamPreset(b.dataset.cam)));
document.getElementById('btn-night').addEventListener('click', () => { nightMode = !nightMode; });
document.getElementById('btn-refill').addEventListener('click', () => { player.leaves = 1.0; });
document.getElementById('btn-drain').addEventListener('click', () => { player.leaves = 0.25; });
document.getElementById('btn-clear-trail').addEventListener('click', () => { trails.clear(); });
function startJump(glideHoldSeconds = 0) {
  if (!player.isJumping) {
    player.isJumping = true;
    player.jumpVel = 5.5;
    player.peakJumpY = 0;
    player.landImpact = 0;
    player.isGliding = false;
  }
  if (glideHoldSeconds > 0) autoGlideLeft = Math.max(autoGlideLeft, glideHoldSeconds);
}

document.getElementById('btn-gust').addEventListener('click', () => { konoha.triggerGust(); });
document.getElementById('btn-jump-glide').addEventListener('click', () => { startJump(1.35); });
document.getElementById('btn-dance').addEventListener('click', () => { konoha.triggerDance(); });
document.getElementById('btn-sprout').addEventListener('click', () => { konoha.setForcePile(true); konoha.triggerSprout(); });
function triggerQuickIdleArt(shape = selectedExpr, opts = null) {
  simOrbit.active = false;
  btnBoostSim.classList.remove('active');
  konoha.setForcePile(true);
  konoha.triggerIdleArt(shape, opts || { circleMode: selectedCircleMode });
}
document.querySelectorAll('[data-circle-mode]').forEach((b) => {
  b.addEventListener('click', () => {
    selectedCircleMode = b.dataset.circleMode || 'random';
    document.querySelectorAll('[data-circle-mode]').forEach((x) => x.classList.toggle('active', x === b));
  });
});
document.querySelectorAll('[data-expr]').forEach((b) => {
  b.addEventListener('click', () => {
    selectedExpr = b.dataset.expr || 'random';
    document.querySelectorAll('[data-expr]').forEach((x) => x.classList.toggle('active', x === b));
    triggerQuickIdleArt(selectedExpr);
  });
});
document.getElementById('btn-arrow-left').addEventListener('click', () => {
  triggerQuickIdleArt('arrow_left', { circleMode: 'sweep' });
});
document.getElementById('btn-arrow-right').addEventListener('click', () => {
  triggerQuickIdleArt('arrow_right', { circleMode: 'sweep' });
});
document.getElementById('btn-arrow-pond').addEventListener('click', () => {
  triggerQuickIdleArt('arrow_right', { targetWorldPos: { x: POND_POS.x, z: POND_POS.y } });
});
function toggleBoostSim(forceState = null) {
  simOrbit.active = forceState === null ? !simOrbit.active : !!forceState;
  simOrbit.running = true;
  btnBoostSim.classList.toggle('active', simOrbit.active);
}
btnBoostSim.addEventListener('click', () => toggleBoostSim());
document.getElementById('btn-pile-quick').addEventListener('click', () => { konoha.setForcePile(true); });
document.getElementById('btn-assemble-quick').addEventListener('click', () => { konoha.triggerAssemble(); });
document.getElementById('btn-leaf-reset').addEventListener('click', () => {
  konoha.resetConfig();
  syncLeafDevUI();
});

function showTabHint(target) {
  if (!target) {
    tabHintEl.innerHTML = '🍃 Đang lái: <b>Konoha (Chính)</b> · WASD chạy · Shift >3s Boost xoáy · Space nhảy/lướt · Tab đổi';
  } else if (target.kind === 'butterfly') {
    tabHintEl.innerHTML = `🦋 Đang lái: <b>${target.name}</b> · WASD bay lượn · Giữ Space vỗ cánh cao hơn · Tab đổi · Esc về Konoha`;
  } else if (target.kind === 'bird') {
    tabHintEl.innerHTML = `🐦 Đang lái: <b>${target.name}</b> · WASD sải cánh · Giữ Space bay vút cao · Tab đổi · Esc về Konoha`;
  } else {
    tabHintEl.innerHTML = `🌱 Đang lái: <b>${target.name}</b> · WASD đi chậm tự nhiên · Space nhảy · Lội qua đống lá Konoha · Tab đổi · Esc về Konoha`;
  }
  tabHintEl.classList.add('on');
  tabHintTimer = 4.6;
}

function updateControlUI(showToast = false) {
  const list = leafkin.getActiveCreatures();
  const activeTarget = controlledCreatureId ? list.find((c) => c.id === controlledCreatureId) : null;
  if (!activeTarget) {
    controlledCreatureId = null;
    controlBadgeEl.textContent = 'Konoha (Chính)';
    if (document.pointerLockElement === canvas) document.exitPointerLock?.();
  } else {
    controlBadgeEl.textContent = `${activeTarget.name} (Tab)`;
  }
  if (showToast) showTabHint(activeTarget || null);
  const nKin = leafkin.getKinCount();
  const capKin = calcKinCountFromResource(player.leaves);
  kinCapHintEl.textContent = `Tối đa ${capKin}/5 bé tý hon`;
  btnLeafkinToggle.textContent = leafkin.isActive() ? `Thu Sinh Vật (${nKin} bé · T)` : `Gọi Sinh Vật (max ${capKin} · T)`;
  btnLeafkinToggle.classList.toggle('active', leafkin.isActive());
}

function returnToKonoha() {
  if (controlledCreatureId === null) return;
  controlledCreatureId = null;
  updateControlUI(true);
}

function toggleLeafkinSpawn(forceOn = null, immediate = false) {
  const want = forceOn === null ? !leafkin.isActive() : !!forceOn;
  if (want) {
    konoha.setForcePile(true);
    leafkin.spawn(konoha.group.position, player.leaves, selectedKinBehavior, immediate, konoha.sampleAbsorbedLeafColors);
  } else {
    leafkin.dissolveAll();
    controlledCreatureId = null;
  }
  updateControlUI(false);
}

function cycleControlTarget() {
  if (!leafkin.isActive()) {
    konoha.setForcePile(true);
    leafkin.spawn(konoha.group.position, player.leaves, selectedKinBehavior, true, konoha.sampleAbsorbedLeafColors);
  } else {
    leafkin.forceReleaseAllPending();
  }
  const list = leafkin.getActiveCreatures();
  if (list.length === 0) {
    controlledCreatureId = null;
    updateControlUI(true);
    return;
  }
  if (!controlledCreatureId) {
    controlledCreatureId = list[0].id;
  } else {
    const idx = list.findIndex((c) => c.id === controlledCreatureId);
    controlledCreatureId = (idx >= 0 && idx + 1 < list.length) ? list[idx + 1].id : null;
  }
  updateControlUI(true);
}

btnLeafkinToggle.addEventListener('click', () => toggleLeafkinSpawn());
document.getElementById('btn-tab-switch').addEventListener('click', () => cycleControlTarget());

document.querySelectorAll('[data-mound]').forEach((b) => {
  b.addEventListener('click', () => {
    const st = b.dataset.mound || 'random';
    document.querySelectorAll('[data-mound]').forEach((x) => x.classList.toggle('active', x === b));
    konoha.triggerPileStyle(st);
  });
});

document.querySelectorAll('[data-animal]').forEach((b) => {
  b.addEventListener('click', () => {
    const an = b.dataset.animal || 'butterfly';
    document.querySelectorAll('[data-expr], [data-animal]').forEach((x) => x.classList.toggle('active', x === b));
    triggerQuickIdleArt(an, { circleMode: 'sweep' });
  });
});

document.querySelectorAll('[data-kin]').forEach((b) => {
  b.addEventListener('click', () => {
    selectedKinBehavior = b.dataset.kin || 'auto';
    document.querySelectorAll('[data-kin]').forEach((x) => x.classList.toggle('active', x === b));
    if (selectedKinBehavior === 'climb_art' && konoha.getIdleArtState() === 'idle') {
      triggerQuickIdleArt('smiley', { circleMode: 'sweep' });
    }
    if (!leafkin.isActive()) {
      konoha.setForcePile(true);
      leafkin.spawn(konoha.group.position, player.leaves, selectedKinBehavior, true, konoha.sampleAbsorbedLeafColors);
    } else {
      leafkin.setKinBehavior(selectedKinBehavior);
    }
    updateControlUI(false);
  });
});

updateControlUI();

document.querySelectorAll('button.btn').forEach((b) => b.addEventListener('click', () => b.blur()));

syncLeafDevUI();
konoha.reset();

// ---- Input ----
const keys = new Set();
window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
  if (e.code === 'Space') e.preventDefault();
  if (e.code === 'Tab') {
    e.preventDefault();
    if (!e.repeat) cycleControlTarget();
    return;
  }
  if (e.code === 'Escape' && controlledCreatureId) {
    e.preventDefault();
    if (!e.repeat) returnToKonoha();
    return;
  }
  keys.add(e.code);
  if (e.code === 'KeyN' && !e.repeat) nightMode = !nightMode;
  if (e.code === 'KeyT' && !e.repeat) toggleLeafkinSpawn();
  if (e.code === 'KeyP' && !e.repeat) konoha.triggerPileStyle('random');
  if (e.code === 'KeyG' && !e.repeat) konoha.triggerGust();
  if (e.code === 'KeyH' && !e.repeat) konoha.triggerAssemble();
  if (e.code === 'KeyJ' && !e.repeat) konoha.triggerDance();
  if (e.code === 'KeyK' && !e.repeat) { konoha.setForcePile(true); konoha.triggerSprout(); }
  if (e.code === 'KeyL' && !e.repeat) {
    triggerQuickIdleArt(selectedExpr, { circleMode: selectedCircleMode });
  }
  if (e.code === 'KeyM' && !e.repeat) {
    triggerQuickIdleArt(selectedExpr, { circleMode: 'train' });
  }
  if (e.code === 'KeyB' && !e.repeat) toggleBoostSim();
  if (e.code === 'Space' && !e.repeat) {
    if (controlledCreatureId) leafkinJumpQueued = true;
    else if (!player.isJumping) startJump(0);
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

let dragging = false;
let prevX = 0;
let prevY = 0;
canvas.addEventListener('pointerdown', (e) => {
  if (controlledCreatureId && canvas.requestPointerLock && document.pointerLockElement !== canvas) {
    canvas.requestPointerLock().catch?.(() => {});
  }
  dragging = true;
  prevX = e.clientX;
  prevY = e.clientY;
});
window.addEventListener('pointermove', (e) => {
  if (document.pointerLockElement === canvas) {
    cam.goalYaw -= (e.movementX || 0) * 0.0045;
    cam.goalPitch = Math.min(1.28, Math.max(0.12, cam.goalPitch + (e.movementY || 0) * 0.0038));
    return;
  }
  if (!dragging) return;
  const dx = e.clientX - prevX;
  const dy = e.clientY - prevY;
  prevX = e.clientX;
  prevY = e.clientY;
  cam.goalYaw -= dx * 0.008;
  cam.goalPitch = Math.min(1.28, Math.max(0.12, cam.goalPitch + dy * 0.006));
});
window.addEventListener('pointerup', () => { dragging = false; });
let wasPointerLocked = false;
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas;
  if (wasPointerLocked && !locked && controlledCreatureId) {
    returnToKonoha();
  }
  wasPointerLocked = locked;
});
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    cam.goalDist = Math.min(18, Math.max(2.4, cam.goalDist + Math.sign(e.deltaY) * 0.65));
  },
  { passive: false },
);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---- Main Loop ----
let lastTs = performance.now();
let prevPaletteSync = konoha.config.paletteKey;

function tick(now) {
  const dt = Math.min(0.05, (now - lastTs) / 1000);
  lastTs = now;
  simTime += dt;

  const targetNight = nightMode ? 1 : 0;
  nightMix += (targetNight - nightMix) * Math.min(1, dt * 3.5);
  skyMat.uniforms.uNight.value = nightMix;
  pondMat.uniforms.uTime.value = simTime;
  pondMat.uniforms.uNight.value = nightMix;
  groundMat.uniforms.uNightMix.value = nightMix;

  keyLight.intensity = THREE.MathUtils.lerp(2.2, 0.55, nightMix);
  keyLight.color.set('#fff2d4').lerp(new THREE.Color('#7ca3f5'), nightMix);
  fillLight.intensity = THREE.MathUtils.lerp(0.55, 0.24, nightMix);
  fillLight.color.set('#a6d4ff').lerp(new THREE.Color('#476bb5'), nightMix);
  shadowMat.opacity = THREE.MathUtils.lerp(0.40, 0.16, nightMix);
  shadowMat.color.set('#182b34').lerp(new THREE.Color('#091326'), nightMix);
  hemi.intensity = THREE.MathUtils.lerp(0.85, 0.34, nightMix);
  hemi.color.set('#dff4ff').lerp(new THREE.Color('#3b569e'), nightMix);
  hemi.groundColor.set('#6d9454').lerp(new THREE.Color('#13213d'), nightMix);

  let ix = 0;
  let iz = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) iz -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) iz += 1;

  const ilen = Math.hypot(ix, iz);
  if (ilen > 0) {
    ix /= ilen;
    iz /= ilen;
    if (simOrbit.active) {
      simOrbit.active = false;
      btnBoostSim.classList.remove('active');
    }
  }

  const isRunning = simOrbit.active
    ? !!simOrbit.running
    : (simMove ? !!simMove.running : (keys.has('ShiftLeft') || keys.has('ShiftRight')));

  let wx = 0;
  let wz = 0;
  if (simOrbit.active && ilen === 0) {
    const curR = Math.hypot(player.pos.x, player.pos.z);
    if (curR < 0.4) {
      wx = 1;
      wz = 0;
    } else {
      const rx = player.pos.x / curR;
      const rz = player.pos.z / curR;
      const tx = -rz;
      const tz = rx;
      const pull = Math.max(-0.5, Math.min(0.5, (simOrbit.radius - curR) * 0.35));
      wx = tx + rx * pull;
      wz = tz + rz * pull;
      const wl = Math.hypot(wx, wz) || 1;
      wx /= wl;
      wz /= wl;
    }
  } else if (simMove && ilen === 0) {
    wx = simMove.vx;
    wz = simMove.vz;
  } else {
    const cy = Math.cos(cam.yaw);
    const sy = Math.sin(cam.yaw);
    wx = ix * cy + iz * sy;
    wz = -ix * sy + iz * cy;
  }

  const controllingKonoha = !controlledCreatureId;
  const prevSpeed = Math.hypot(player.vel.x, player.vel.y);
  const hasMoveInput = ilen > 0 || (simOrbit.active && simOrbit.running) || (simMove && (simMove.vx !== 0 || simMove.vz !== 0));
  const konohaMoveInput = controllingKonoha && hasMoveInput;
  const sprintInput = controllingKonoha && isRunning && hasMoveInput;
  const speedOk = player.isJumping
    ? prevSpeed > 2.2
    : (prevSpeed > 3.0 || (player.sprintCharge > 0 && prevSpeed > 2.4));

  if (sprintInput && speedOk) {
    player.sprintCharge = Math.min(3.0, player.sprintCharge + dt);
  } else {
    player.sprintCharge = Math.max(0, player.sprintCharge - dt * 2.4);
  }

  const boostTarget = (sprintInput && speedOk && player.sprintCharge >= 3.0) ? 1 : 0;
  const boostRate = boostTarget > player.sprintBoost ? 1.9 : 1.6;
  player.sprintBoost += (boostTarget - player.sprintBoost) * (1 - Math.exp(-dt * boostRate));
  if (boostTarget === 0 && player.sprintBoost < 0.001) player.sprintBoost = 0;

  const baseMaxSpeed = isRunning ? 5.6 : 3.4;
  const maxSpeed = isRunning ? baseMaxSpeed * (1 + 0.15 * player.sprintBoost) : baseMaxSpeed;
  player.currentMaxSpeed = maxSpeed;

  const kWx = controllingKonoha ? wx : 0;
  const kWz = controllingKonoha ? wz : 0;
  const accel = 1 - Math.exp(-dt * (konohaMoveInput ? 6.5 : 4.2));
  player.vel.x += (kWx * maxSpeed - player.vel.x) * accel;
  player.vel.y += (kWz * maxSpeed - player.vel.y) * accel;

  player.pos.x += player.vel.x * dt;
  player.pos.z += player.vel.y * dt;

  const rad = Math.hypot(player.pos.x, player.pos.z);
  if (rad > ARENA_RADIUS - 1.5) {
    const s = (ARENA_RADIUS - 1.5) / rad;
    player.pos.x *= s;
    player.pos.z *= s;
  }

  if (autoGlideLeft > 0) autoGlideLeft = Math.max(0, autoGlideLeft - dt);

  let justLanded = false;
  let landImpact = 0;
  if (player.isJumping) {
    const prevVel = player.jumpVel;
    player.isGliding = player.jumpVel < -0.15 && (keys.has('Space') || autoGlideLeft > 0);
    const grav = player.jumpVel > 0 ? 15.8 : player.isGliding ? 4.2 : 12.6;
    player.jumpY += player.jumpVel * dt;
    player.jumpVel -= grav * dt;
    if (player.isGliding) {
      player.jumpVel = Math.max(-1.35, player.jumpVel);
    }
    player.peakJumpY = Math.max(player.peakJumpY, player.jumpY);
    if (player.jumpY <= 0) {
      landImpact = Math.min(1.5, Math.max(0.35, (Math.abs(prevVel) / 6.5) * 0.75 + player.peakJumpY * 0.35));
      player.landImpact = landImpact;
      player.jumpY = 0;
      player.jumpVel = 0;
      player.isJumping = false;
      player.isGliding = false;
      autoGlideLeft = 0;
      justLanded = true;
    }
  }

  const speed = Math.hypot(player.vel.x, player.vel.y);
  if (speed > 0.24 || player.isJumping) {
    player.idleTime = 0;
    autoSpawnedIdleKin = false;
    // When main Konoha moves, all idle leaf creatures dissolve gently into leaves flying back into Konoha!
    if (controllingKonoha && leafkin.isActive()) {
      leafkin.dissolveAll(player.pos, trails, konoha.config.leafLight);
      updateControlUI();
    }
  } else {
    player.idleTime += dt;
    if (player.idleTime > 7.5 && !autoSpawnedIdleKin && !leafkin.isActive() && konoha.getIdleArtState() === 'idle') {
      autoSpawnedIdleKin = true;
      toggleLeafkinSpawn(true);
    }
  }

  // Find nearest biome tree for leaf absorption
  let nearTree = null;
  let bestTreeDist = Infinity;
  for (const t of arenaTrees) {
    const d = Math.hypot(player.pos.x - t.x, player.pos.z - t.z);
    if (d < t.radius && d < bestTreeDist) {
      bestTreeDist = d;
      nearTree = t;
    }
  }

  const minLeaves = konoha.getMinResource ? konoha.getMinResource() : 0.057;
  if (nearTree) {
    player.leaves = Math.min(1.0, player.leaves + dt * 0.38);
  } else if (speed > 0.2) {
    const boostShedMul = 1 + 0.10 * player.sprintBoost;
    const rate = (isRunning ? 0.045 * boostShedMul : 0.024) * konoha.config.shedRate;
    player.leaves = Math.max(minLeaves, player.leaves - rate * dt);
  }

  const pct = Math.round(player.leaves * 100);
  const lentFloat = leafkin.getBorrowedLeafCount ? leafkin.getBorrowedLeafCount() : 0;
  const lent = Math.round(lentFloat);
  const totalLeaves = Math.round(Math.max(16, player.leaves * konoha.config.leafCount));
  const activeCount = Math.round(konoha.getActiveLeafCount ? konoha.getActiveLeafCount() : Math.max(16, player.leaves * konoha.config.leafCount));
  const moundPct = Math.max(0, Math.min(100, Math.round((activeCount / Math.max(1, konoha.config.leafCount)) * 100)));
  if (nearTree) {
    statusHintEl.textContent =
      player.leaves < 0.998
        ? `Gần tán cây ${nearTree.label} — Đang hút thêm lá mới (${activeCount}/${Math.round(konoha.config.leafCount)})`
        : `Gần tán cây ${nearTree.label} — Đã đầy lá (${activeCount}/${Math.round(konoha.config.leafCount)})`;
    statusHintEl.className = 'on';
  } else {
    statusHintEl.className = '';
  }
  resBarEl.style.width = `${moundPct}%`;
  resPctEl.textContent = lent > 0
    ? `${moundPct}% (${activeCount}/${totalLeaves} lá · -${lent} sinh vật)`
    : `${pct}% (${activeCount} lá)`;
  if (!resSliderDragging) resSliderEl.value = String(pct);
  kinCapHintEl.textContent = `Tối đa ${calcKinCountFromResource(player.leaves)}/5 bé tý hon`;
  if (tabHintTimer > 0) {
    tabHintTimer -= dt;
    if (tabHintTimer <= 0 && !controlledCreatureId) tabHintEl.classList.remove('on');
  }
  resBarEl.style.background =
    player.leaves < 0.35
      ? 'linear-gradient(90deg, #e89f43, #f5d15b)'
      : `linear-gradient(90deg, ${konoha.config.leafMid}, ${konoha.config.leafLight})`;

  const boostChargePct = Math.round((player.sprintCharge / 3.0) * 100);
  boostBarEl.style.width = `${boostChargePct}%`;
  if (player.sprintBoost > 0.08) {
    boostPctEl.textContent = `BOOST XOÁY +${Math.round(player.sprintBoost * 15)}%`;
    boostBarEl.style.background = 'linear-gradient(90deg, #57ebd8, #f3ff82)';
  } else {
    boostPctEl.textContent = `${player.sprintCharge.toFixed(1)}s / 3.0s`;
    boostBarEl.style.background = 'linear-gradient(90deg, #64d6c4, #b7f5a3)';
  }

  if (konoha.config.paletteKey !== prevPaletteSync) {
    prevPaletteSync = konoha.config.paletteKey;
    syncLeafDevUI();
  }

  konoha.group.position.set(player.pos.x, player.jumpY, player.pos.z);

  konoha.update(dt, {
    speed,
    maxSpeed,
    velX: player.vel.x,
    velZ: player.vel.y,
    isRunning,
    sprintBoost: player.sprintBoost,
    sprintCharge: player.sprintCharge / 3.0,
    runSpeed: 5.6,
    isJumping: player.isJumping,
    isGliding: player.isGliding,
    jumpVel: player.jumpVel,
    justLanded,
    landImpact,
    jumpHeight: player.jumpY,
    idleTime: player.idleTime,
    nightMix,
    nearTree,
    resource: player.leaves,
    lentLeaves: lentFloat,
    trails,
    sunDir,
    time: simTime,
    camPos: camera.position,
  });

  const hoverH = konoha.getHoverHeight ? konoha.getHoverHeight() : 0;
  const spill = konoha.getLandSpill ? konoha.getLandSpill() : 0;
  const pileRatio = Math.min(1, Math.max(0, (player.idleTime - 1.55) / 1.2));
  groundMat.uniforms.uPlayerPos.value.set(player.pos.x, player.jumpY + hoverH, player.pos.z);
  groundMat.uniforms.uShadowRadius.value =
    THREE.MathUtils.lerp(0.46, 0.68, pileRatio) +
    (player.isGliding ? 0.20 : 0) +
    spill * 0.26;

  trails.update(dt, nightMix);

  const kinJumpNow = leafkinJumpQueued;
  leafkinJumpQueued = false;
  const wasKinActive = leafkin.isActive();
  leafkin.update(dt, {
    konohaPos: konoha.group.position,
    konohaDanceAmt: konoha.getDanceAmt ? konoha.getDanceAmt() : 0,
    konohaIsDancing: konoha.isDancing ? konoha.isDancing() : false,
    getMoundHeightAt: konoha.getMoundHeightAt,
    getIdleArtWorldInfo: konoha.getIdleArtWorldInfo,
    pokeIdleArt: konoha.pokeIdleArt,
    collapseIdleArt: konoha.collapseIdleArt,
    kickArtRingSpin: konoha.kickArtRingSpin,
    setLeafColliders: konoha.setLeafColliders,
    sampleAbsorbedLeafColors: konoha.sampleAbsorbedLeafColors,
    konohaColorRevision: konoha.getColorRevision ? konoha.getColorRevision() : 1,
    updateMoundWade: konoha.updateMoundWade,
    triggerMoundScatter: konoha.triggerMoundScatter,
    nightMix,
    leafLight: konoha.config.leafLight,
    leafMid: konoha.config.leafMid,
    leafShadow: konoha.config.leafShadow,
    controlledCreatureId,
    playerInput: controlledCreatureId
      ? {
          moveX: wx,
          moveZ: wz,
          running: isRunning,
          hasInput: hasMoveInput,
          jumpPressed: kinJumpNow,
          jumpHeld: keys.has('Space'),
        }
      : null,
    trails,
    sunDir,
    simTime,
  });
  if (wasKinActive && !leafkin.isActive()) updateControlUI();

  const camEase = Math.min(1, dt * 9);
  cam.yaw += (cam.goalYaw - cam.yaw) * camEase;
  cam.pitch += (cam.goalPitch - cam.pitch) * camEase;
  cam.dist += (cam.goalDist - cam.dist) * camEase;
  cam.targetY += (cam.goalTargetY - cam.targetY) * camEase;

  let targetX = player.pos.x;
  let targetZ = player.pos.z;
  let targetHover = hoverH * 0.42 + player.jumpY * 0.25;
  if (controlledCreatureId && leafkin.isActive()) {
    const kp = leafkin.getControlledTargetPos(controlledCreatureId, new THREE.Vector3());
    if (kp) {
      targetX = kp.x;
      targetZ = kp.z;
      targetHover = kp.y * 0.55 - 0.06;
    }
  }
  const camFollowXZ = 1 - Math.exp(-dt * 8.5);
  const camFollowY = 1 - Math.exp(-dt * 6.5);
  smoothCamLookXZ.x += (targetX - smoothCamLookXZ.x) * camFollowXZ;
  smoothCamLookXZ.y += (targetZ - smoothCamLookXZ.y) * camFollowXZ;
  smoothCamHoverY += (targetHover - smoothCamHoverY) * camFollowY;

  // Texel-snapped dynamic shadow camera tracking around the active focus target
  _shadowCenter.set(smoothCamLookXZ.x, 0, smoothCamLookXZ.y);
  const shadowTexel = (2 * SHADOW_EXTENT) / SHADOW_MAP_SIZE;
  const sA = Math.round(_shadowCenter.dot(_shadowLr) / shadowTexel) * shadowTexel;
  const sB = Math.round(_shadowCenter.dot(_shadowLu) / shadowTexel) * shadowTexel;
  keyLight.target.position
    .set(0, 0, 0)
    .addScaledVector(_shadowLr, sA)
    .addScaledVector(_shadowLu, sB)
    .addScaledVector(sunDir, _shadowCenter.dot(sunDir));
  keyLight.position.copy(keyLight.target.position).addScaledVector(sunDir, 20);
  keyLight.target.updateMatrixWorld();
  keyLight.updateMatrixWorld();

  lookTarget.set(smoothCamLookXZ.x, cam.targetY + smoothCamHoverY, smoothCamLookXZ.y);
  const hDist = Math.cos(cam.pitch) * cam.dist;
  camera.position.set(
    lookTarget.x + Math.sin(cam.yaw) * hDist,
    lookTarget.y + Math.sin(cam.pitch) * cam.dist,
    lookTarget.z + Math.cos(cam.yaw) * hDist,
  );
  camera.lookAt(lookTarget);

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);

window.__personaTest = {
  setCamPreset,
  setNight(v, snap = false) {
    nightMode = !!v;
    if (snap) nightMix = nightMode ? 1 : 0;
  },
  setLeaves(l) {
    const minLeaves = konoha.getMinResource ? konoha.getMinResource() : 0.057;
    player.leaves = Math.max(minLeaves, Math.min(1, l));
  },
  teleport(x, z) { player.pos.set(x, 0, z); },
  triggerAssemble() { konoha.triggerAssemble(); },
  triggerGust() { konoha.triggerGust(); },
  triggerDance() { konoha.triggerDance(); },
  triggerSprout() { konoha.setForcePile(true); konoha.triggerSprout(); },
  triggerIdleArt(shape = 'smiley', opts = null) { konoha.setForcePile(true); konoha.triggerIdleArt(shape, opts); },
  setPileStyle(style = 'random', snap = false) { konoha.setForcePile(true); konoha.setPileStyle(style, snap); },
  spawnLeafkin(mode = 'auto', immediate = true) { konoha.setForcePile(true); leafkin.spawn(konoha.group.position, player.leaves, mode, immediate, konoha.sampleAbsorbedLeafColors); updateControlUI(false); },
  forceReleaseSpawn() { leafkin.forceReleaseAllPending(); updateControlUI(false); },
  selectCreature(id) { controlledCreatureId = id || null; updateControlUI(!!id); },
  dismissLeafkin() { leafkin.dissolveAll(); controlledCreatureId = null; updateControlUI(false); },
  setLeafkinBehavior(mode = 'auto') { leafkin.setKinBehavior(mode); },
  getMoundHeightAt: (d) => konoha.getMoundHeightAt ? konoha.getMoundHeightAt(d) : 0,
  getIdleArtWorldInfo: () => konoha.getIdleArtWorldInfo ? konoha.getIdleArtWorldInfo() : null,
  cycleControlTarget,
  setLeafPile(v, snap = false) { konoha.setForcePile(v, snap); },
  setSimMove(vx = 0, vz = 0, running = false) {
    if (vx === 0 && vz === 0) simMove = null;
    else simMove = { vx, vz, running: !!running };
  },
  setSimOrbit(on = true, running = true) {
    simOrbit.active = !!on;
    simOrbit.running = !!running;
    btnBoostSim.classList.toggle('active', simOrbit.active);
  },
  triggerJumpGlide(holdDur = 1.35) { startJump(holdDur); },
  getState() {
    return {
      pos: { x: player.pos.x, y: player.jumpY, z: player.pos.z },
      vel: { x: player.vel.x, z: player.vel.y },
      maxSpeed: player.currentMaxSpeed,
      sprintCharge: player.sprintCharge,
      sprintBoost: player.sprintBoost,
      boostSpinPhase: konoha.getBoostSpinPhase ? konoha.getBoostSpinPhase() : 0,
      boostSpinVel: konoha.getBoostSpinVel ? konoha.getBoostSpinVel() : 0,
      isJumping: player.isJumping,
      isGliding: player.isGliding,
      hoverH: konoha.getHoverHeight ? konoha.getHoverHeight() : 0,
      landSpill: konoha.getLandSpill ? konoha.getLandSpill() : 0,
      idlePile: konoha.getIdlePile ? konoha.getIdlePile() : 0,
      danceAmt: konoha.getDanceAmt ? konoha.getDanceAmt() : 0,
      idleArtState: konoha.getIdleArtState ? konoha.getIdleArtState() : 'idle',
      idleArtShape: konoha.getIdleArtShape ? konoha.getIdleArtShape() : 'smiley',
      idleArtBuild: konoha.getIdleArtBuild ? konoha.getIdleArtBuild() : 0,
      idleArtAmt: konoha.getIdleArtAmt ? konoha.getIdleArtAmt() : 0,
      idleArtCircleMode: konoha.getIdleArtCircleMode ? konoha.getIdleArtCircleMode() : 'sweep',
      idleArtRingRot: konoha.getIdleArtRingRot ? konoha.getIdleArtRingRot() : 0,
      idleArtMicroCount: konoha.getIdleArtMicroCount ? konoha.getIdleArtMicroCount() : 0,
      wakeLen: konoha.getWakeLength ? konoha.getWakeLength() : 0,
      wakeTip: konoha.getWakeTipLocal ? konoha.getWakeTipLocal() : { x: 0, y: 0, z: 0 },
      wakeTipWorld: konoha.getWakeTipWorld ? konoha.getWakeTipWorld() : { x: 0, y: 0, z: 0 },
      wakeYProfile: konoha.getWakeYProfile ? konoha.getWakeYProfile() : [0, 0, 0],
      leaves: player.leaves,
      activeLeaves: konoha.getActiveLeafCount ? konoha.getActiveLeafCount() : 0,
      totalOwnedLeaves: konoha.getTotalLeafCount ? konoha.getTotalLeafCount() : 0,
      lentLeaves: leafkin.getBorrowedLeafCount ? leafkin.getBorrowedLeafCount() : 0,
      idleTime: player.idleTime,
      controlledCreatureId,
      selectionRing: leafkin.getSelectionRingState ? leafkin.getSelectionRingState() : { visible: false, alpha: 0, movedSinceSelect: false },
      physStats: konoha.getPhysStats ? konoha.getPhysStats() : { disturbedCount: 0, coreRatio: 0, peak: 0 },
      wadePeak: konoha.getWadePeak ? konoha.getWadePeak() : 0,
      leafkinActive: leafkin.isActive(),
      leafkinCount: leafkin.getKinCount(),
      creatureCount: leafkin.getActiveCreatures().length,
      creatures: leafkin.getStateSummary(),
    };
  },
  getLeafColor(idx) {
    return konoha.getLeafColor ? konoha.getLeafColor(idx) : [0, 0, 0];
  },
  isLeafSlotActive(idx) {
    return konoha.isLeafSlotActive ? konoha.isLeafSlotActive(idx) : false;
  },
  getFifoBounds() {
    return konoha.getFifoBounds ? konoha.getFifoBounds() : { oldest: -1, newest: -1, count: 0 };
  },
  setLeafConfig(patch) {
    Object.assign(konoha.config, patch);
    if (patch.paletteKey) konoha.applyPalette(patch.paletteKey);
    else konoha.applyManualColors();
    syncLeafDevUI();
  },
  snapCam() {
    cam.yaw = cam.goalYaw;
    cam.pitch = cam.goalPitch;
    cam.dist = cam.goalDist;
    cam.targetY = cam.goalTargetY;
  },
  orbit(yaw, pitch, dist) {
    cam.goalYaw = yaw; cam.yaw = yaw;
    cam.goalPitch = pitch; cam.pitch = pitch;
    if (dist != null) { cam.goalDist = dist; cam.dist = dist; }
  },
};
