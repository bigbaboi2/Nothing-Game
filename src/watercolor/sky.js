// Watercolor Sky Dome & Layered Painterly Clouds:
// Activated smoothly in low-angle 3rd-person views and first-person mode,
// matching the 3-tone shading, paper granulation, and pigment backrun edges of tree1/tree2.
import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { state } from '../core/state.js';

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

function smoothstepJS(edge0, edge1, x) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Procedural 2x2 watercolor cloud atlas (512x512).
 * R = internal brush luminance (top lobes brighter),
 * G = organic paper-tooth granulation,
 * A = crisp-feathered painted cloud silhouette.
 */
function makeWatercolorCloudAtlas() {
  const size = 512;
  const half = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const rand = mulberry32(41731);

  function drawWatercolorDab(cx, cy, rx, ry, rot, lumTop, lumBot, alpha) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.beginPath();
    // Organic scalloped watercolor puff dab
    const pts = 14;
    for (let i = 0; i <= pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const w = 1 + (rand() - 0.5) * 0.24;
      const px = Math.cos(a) * rx * w;
      const py = Math.sin(a) * ry * w;
      if (i === 0) ctx.moveTo(px, py);
      else {
        const pa = ((i - 0.5) / pts) * Math.PI * 2;
        const cw = 1 + (rand() - 0.5) * 0.28;
        ctx.quadraticCurveTo(Math.cos(pa) * rx * cw * 1.12, Math.sin(pa) * ry * cw * 1.12, px, py);
      }
    }
    ctx.closePath();
    const grad = ctx.createRadialGradient(0, -ry * 0.25, rx * 0.1, 0, ry * 0.1, Math.max(rx, ry) * 1.05);
    const t0 = Math.max(95, Math.min(255, Math.round(lumTop)));
    const t1 = Math.max(65, Math.min(255, Math.round(lumBot)));
    const tm = Math.round((t0 + t1) * 0.5);
    grad.addColorStop(0, `rgba(${t0},${t0},${t0},${alpha})`);
    grad.addColorStop(0.58, `rgba(${tm},${tm},${tm},${alpha * 0.92})`);
    grad.addColorStop(0.86, `rgba(${t1},${t1},${t1},${alpha * 0.62})`);
    grad.addColorStop(1, `rgba(${t1},${t1},${t1},0)`);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  }

  function paintTile(col, row, kind) {
    const ox = col * half;
    const oy = row * half;
    const cx = ox + half * 0.5;
    const cy = oy + half * 0.54;
    const margin = half * 0.10;

    ctx.save();
    ctx.beginPath();
    ctx.rect(ox + 2, oy + 2, half - 4, half - 4);
    ctx.clip();

    // Helper: clamp lobe radius so dabs never clip against tile edges
    function addPuffCluster(lx, ly, rrx, rry, lt, lb, count = 6, alphaBase = 0.68) {
      const bx = cx + lx * half;
      const by = cy + ly * half;
      const maxRx = Math.max(8, Math.min(bx - (ox + margin), (ox + half - margin) - bx));
      const maxRy = Math.max(8, Math.min(by - (oy + margin), (oy + half - margin) - by));
      for (let k = 0; k < count; k++) {
        const jx = (rand() - 0.5) * half * 0.06;
        const jy = (rand() - 0.5) * half * 0.05;
        const rx = Math.min(maxRx * 0.92, rrx * half * (0.72 + rand() * 0.34));
        const ry = Math.min(maxRy * 0.92, rry * half * (0.72 + rand() * 0.34));
        drawWatercolorDab(
          bx + jx,
          by + jy,
          rx,
          ry,
          (rand() - 0.5) * 0.5,
          lt - rand() * 14,
          lb - rand() * 14,
          alphaBase + rand() * 0.24,
        );
      }
    }

    if (kind === 0) {
      // Quadrant 0: Billowing scalloped cumulus crown (no clipped edges)
      const lobes = [
        [0.0, -0.13, 0.20, 0.18, 250, 175],
        [-0.14, -0.05, 0.17, 0.15, 240, 160],
        [0.14, -0.04, 0.17, 0.15, 242, 162],
        [-0.22, 0.05, 0.13, 0.11, 212, 138],
        [0.22, 0.06, 0.13, 0.11, 216, 140],
        [-0.08, 0.07, 0.16, 0.11, 200, 128],
        [0.09, 0.07, 0.16, 0.11, 202, 130],
      ];
      for (const [lx, ly, rrx, rry, lt, lb] of lobes) addPuffCluster(lx, ly, rrx, rry, lt, lb, 6, 0.68);
    } else if (kind === 1) {
      // Quadrant 1: Wide painterly cumulus bank with gentle rounded lobes
      const lobes = [
        [-0.20, 0.02, 0.15, 0.12, 232, 148],
        [-0.06, -0.07, 0.18, 0.15, 248, 168],
        [0.11, -0.05, 0.17, 0.14, 244, 160],
        [0.23, 0.04, 0.13, 0.10, 216, 138],
        [0.0, 0.08, 0.22, 0.10, 194, 124],
      ];
      for (const [lx, ly, rrx, rry, lt, lb] of lobes) addPuffCluster(lx, ly, rrx, rry, lt, lb, 6, 0.66);
    } else if (kind === 2) {
      // Quadrant 2: Organic watercolor puff cluster
      for (let k = 0; k < 20; k++) {
        const ang = rand() * Math.PI * 2;
        const dist = Math.sqrt(rand()) * 0.20;
        const lx = Math.cos(ang) * dist * 1.15;
        const ly = -0.03 + Math.sin(ang) * dist * 0.72;
        const topBias = Math.max(0, 1 - (ly + 0.20) / 0.40);
        addPuffCluster(lx, ly, 0.08 + rand() * 0.07, 0.07 + rand() * 0.06, 198 + topBias * 52, 132 + topBias * 38, 2, 0.58);
      }
    } else {
      // Quadrant 3: Soft wispy brush strokes
      for (let k = 0; k < 14; k++) {
        const t = (k / 13) * 2 - 1;
        const lx = t * 0.24 + (rand() - 0.5) * 0.04;
        const ly = -0.03 + Math.sin(t * 2.1) * 0.05 + (rand() - 0.5) * 0.05;
        addPuffCluster(lx, ly, 0.09 + rand() * 0.07, 0.045 + rand() * 0.035, 226 + rand() * 26, 160 + rand() * 25, 2, 0.48);
      }
    }

    ctx.restore();
  }

  paintTile(0, 0, 0);
  paintTile(1, 0, 1);
  paintTile(0, 1, 2);
  paintTile(1, 1, 3);

  // Pixel pass: bake organic paper-tooth granulation into G channel (matching tree2.js pattern)
  const imgData = ctx.getImageData(0, 0, size, size);
  const d = imgData.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      if (d[idx + 3] === 0) continue;
      const g1 = Math.sin(x * 0.37 + y * 0.27) * Math.cos(x * 0.17 - y * 0.43);
      const g2 = Math.sin(x * 0.97 - y * 0.73);
      d[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + (g1 * 0.65 + g2 * 0.35) * 84)));
    }
  }
  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const SKY_DOME_VERT = /* glsl */ `
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_DOME_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uNightMix;
  uniform float uHorizonShift;
  uniform float uSkyReveal;
  uniform vec3 uSunDir;
  uniform vec3 uMistCol;
  varying vec3 vLocalPos;

  float h21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
  }
  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x),
      mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }
  float fbm(vec2 p) {
    return 0.55 * noise2(p) + 0.30 * noise2(p * 2.13 + vec2(9.2, 4.1)) + 0.15 * noise2(p * 4.37 - vec2(3.7, 8.3));
  }

  void main() {
    vec3 dir = normalize(vLocalPos);
    float h = dir.y - uHorizonShift;
    float h01 = clamp(h, 0.0, 1.0);

    // Day watercolor blue gradient (linear HDR calibrated for ACES + exposure ~0.84)
    vec3 dayHorizon = mix(uMistCol * vec3(0.92, 1.08, 1.18), vec3(0.48, 0.78, 0.94), 0.72);
    vec3 dayLower = vec3(0.18, 0.52, 0.88);
    vec3 dayZenith = vec3(0.07, 0.27, 0.70);
    vec3 daySky = mix(dayHorizon, dayLower, smoothstep(0.0, 0.16, h01));
    daySky = mix(daySky, dayZenith, smoothstep(0.15, 0.78, h01));

    // Night watercolor indigo gradient
    vec3 nightHorizon = vec3(0.025, 0.045, 0.115);
    vec3 nightZenith = vec3(0.008, 0.015, 0.055);
    vec3 nightSky = mix(nightHorizon, nightZenith, smoothstep(0.0, 0.65, h01));

    vec3 col = mix(daySky, nightSky, uNightMix);

    // Watercolor wet-brush wash & cold-press paper granulation
    float az = atan(dir.z, dir.x);
    vec2 skyUv = vec2(az * 1.9, h * 5.0);
    float wash = fbm(skyUv * vec2(0.8, 2.2) + vec2(uTime * 0.008, 0.0));
    float tooth = noise2(skyUv * 9.5 + vec2(3.1, 7.4)) * 0.65 + noise2(skyUv * 22.0) * 0.35;
    float paperMod = (wash - 0.5) * 0.09 + (tooth - 0.5) * 0.06;
    col *= 1.0 + paperMod * smoothstep(-0.04, 0.14, h);

    // Soft distant cirrus wisps painted into upper sky
    vec2 cirrusUv = vec2(az * 2.4 + uTime * 0.006, h * 8.5);
    float cirrusA = fbm(cirrusUv * vec2(1.1, 2.8));
    float cirrusB = fbm(cirrusUv * vec2(2.3, 4.4) - vec2(uTime * 0.009, 2.7));
    float cirrus = smoothstep(0.56, 0.84, cirrusA * 0.68 + cirrusB * 0.32) * smoothstep(0.06, 0.26, h) * (1.0 - smoothstep(0.65, 0.95, h));
    vec3 cirrusCol = mix(vec3(0.90, 0.94, 0.98), vec3(0.16, 0.25, 0.44), uNightMix);
    col = mix(col, cirrusCol, cirrus * 0.28 * uSkyReveal);

    // Sun / Moon atmospheric glow
    vec3 sunDir = normalize(uSunDir);
    float sunDot = max(dot(dir, sunDir), 0.0);
    float aboveH = smoothstep(-0.05, 0.15, h);
    vec3 dayGlow = vec3(0.95, 0.86, 0.62) * (pow(sunDot, 7.0) * 0.18 + pow(sunDot, 40.0) * 0.28) * aboveH;
    vec3 nightGlow = vec3(0.35, 0.48, 0.78) * pow(sunDot, 14.0) * 0.22 * aboveH;
    col += mix(dayGlow, nightGlow, uNightMix);

    // Subtle twinkling painted stars at night
    if (uNightMix > 0.05 && h > 0.06) {
      vec2 starGrid = vec2(az * 28.0, asin(clamp(dir.y, -1.0, 1.0)) * 28.0);
      vec2 scell = floor(starGrid);
      vec2 sf = fract(starGrid) - 0.5;
      float sr = h21(scell + 13.7);
      if (sr > 0.86) {
        vec2 soff = vec2(h21(scell + 1.3) - 0.5, h21(scell + 7.9) - 0.5) * 0.55;
        float sd = length(sf - soff);
        float starMask = smoothstep(0.14, 0.02, sd);
        float twinkle = 0.65 + 0.35 * sin(uTime * (1.6 + sr * 3.0) + sr * 31.0);
        col += vec3(0.65, 0.78, 1.0) * starMask * twinkle * uNightMix * smoothstep(0.06, 0.24, h) * 0.55;
      }
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const SKY_CLOUD_VERT = /* glsl */ `
  attribute vec4 aCloudPos;  // x: azimuth (rad), y: elevation (rad), z: distance, w: driftSpeed
  attribute vec4 aCloudSize; // x: width, y: height, z: atlasIdx (0..3), w: seed
  attribute vec4 aCloudMeta; // x: lightBias, y: rollAngle, z: toneJitter, w: opacityScale

  uniform float uTime;
  uniform float uHorizonShift;
  uniform vec2 uTravellerXZ;

  varying vec2 vAtlasUv;
  varying vec2 vLocalUv;
  varying vec3 vPuffNormal;
  varying vec3 vDir;
  varying vec4 vMeta;
  varying float vSeed;

  void main() {
    vLocalUv = uv;
    vMeta = aCloudMeta;
    vSeed = aCloudSize.w;

    float az = aCloudPos.x + uTime * aCloudPos.w * 0.008 + (uTravellerXZ.x * 0.0005 - uTravellerXZ.y * 0.0004);
    float el = aCloudPos.y;
    float dist = aCloudPos.z;

    float cosEl = cos(el);
    vec3 dir = vec3(cos(az) * cosEl, sin(el), sin(az) * cosEl);
    dir.y += uHorizonShift;
    dir = normalize(dir);
    vDir = dir;

    vec3 centerPos = cameraPosition + dir * dist;

    // Billboard basis from camera viewMatrix
    vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

    float cs = cos(aCloudMeta.y);
    float sn = sin(aCloudMeta.y);
    vec2 lp = position.xy; // -0.5..0.5
    vec2 rp = vec2(lp.x * cs - lp.y * sn, lp.x * sn + lp.y * cs);

    vec3 worldPos = centerPos + camRight * (rp.x * aCloudSize.x) + camUp * (rp.y * aCloudSize.y);

    // Volumetric puff normal across the billboard quad
    vec3 toCam = normalize(cameraPosition - centerPos);
    vPuffNormal = normalize(camRight * (lp.x * 1.4) + camUp * (lp.y * 1.7 + 0.18) + toCam * 0.85);

    // 2x2 atlas UV remapping with inset to prevent quadrant bleed (CanvasTexture flipY=true: row 0 is top v=0.5..1.0)
    float idx = floor(aCloudSize.z + 0.5);
    float colIdx = mod(idx, 2.0);
    float rowIdx = floor(idx * 0.5);
    vec2 padUv = mix(vec2(0.012), vec2(0.988), uv);
    vAtlasUv = vec2((colIdx + padUv.x) * 0.5, ((1.0 - rowIdx) + padUv.y) * 0.5);

    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const SKY_CLOUD_FRAG = /* glsl */ `
  uniform sampler2D uCloudAtlas;
  uniform vec3 uSunDir;
  uniform float uNightMix;
  uniform float uSkyReveal;
  uniform float uCloudOpacity;
  uniform float uHorizonShift;

  varying vec2 vAtlasUv;
  varying vec2 vLocalUv;
  varying vec3 vPuffNormal;
  varying vec3 vDir;
  varying vec4 vMeta;
  varying float vSeed;

  float h21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
  }
  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x),
      mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    vec4 tex = texture2D(uCloudAtlas, vAtlasUv);

    // 2-octave paper granulation + baked canvas tooth (mirroring tree1.js / tree2.js)
    vec2 gp = vLocalUv * 10.0 + vec2(vSeed * 19.3, vSeed * 7.1);
    float n1 = noise2(gp);
    float n2 = noise2(gp * 2.35);
    float fbmBrush = n1 * 0.62 + n2 * 0.38;
    float paper = ((fbmBrush - 0.5) * 0.72 + (tex.g - 0.5) * 0.52) * 0.18;

    // Soft organic quad-edge envelope so no tile boundary can ever appear
    vec2 qd = abs(vLocalUv - 0.5) * 2.0;
    float quadEnv = 1.0 - smoothstep(0.76, 0.98, max(qd.x, qd.y));
    float alphaSrc = (tex.a + (fbmBrush - 0.5) * 0.14) * quadEnv;
    float a = smoothstep(0.14, 0.48, alphaSrc);
    if (a < 0.01) discard;

    vec3 N = normalize(vPuffNormal);
    vec3 L = normalize(uSunDir);

    float ndl = dot(N, L) * 0.34 + 0.44 + (vLocalUv.y - 0.5) * 0.38 + vMeta.x;
    float tone = clamp(ndl + (tex.r - 0.55) * 0.48 + vMeta.z * 0.14 + paper, 0.0, 1.0);

    // 3-tone watercolor cloud palette (day & night, crisp contrast against blue sky)
    vec3 dayShadow = vec3(0.38, 0.54, 0.76);
    vec3 dayMid = vec3(0.84, 0.91, 0.97);
    vec3 dayLight = vec3(1.18, 1.13, 1.01);

    vec3 nightShadow = vec3(0.06, 0.10, 0.22);
    vec3 nightMid = vec3(0.16, 0.24, 0.42);
    vec3 nightLight = vec3(0.36, 0.50, 0.74);

    vec3 cShadow = mix(dayShadow, nightShadow, uNightMix);
    vec3 cMid = mix(dayMid, nightMid, uNightMix);
    vec3 cLight = mix(dayLight, nightLight, uNightMix);

    vec3 col = mix(cShadow, cMid, smoothstep(0.10, 0.50, tone));
    col = mix(col, cLight, smoothstep(0.54, 0.88, tone));

    // Watercolor pigment edge backrun (matching tree1.js line 1091)
    float edgeBackrun = smoothstep(0.16, 0.36, alphaSrc) * (1.0 - smoothstep(0.36, 0.70, alphaSrc));
    vec3 backrunTint = mix(vec3(0.72, 0.83, 0.94), vec3(0.58, 0.70, 0.90), uNightMix);
    col = mix(col, col * backrunTint, edgeBackrun * 0.48);

    // Warm sunlit rim on upper sun-facing edges
    float sunRim = pow(max(dot(normalize(vDir), L), 0.0), 3.5) * smoothstep(0.40, 0.90, vLocalUv.y);
    vec3 rimCol = mix(vec3(0.26, 0.22, 0.14), vec3(0.12, 0.16, 0.28), uNightMix);
    col += rimCol * sunRim * 0.52;

    // Gentle fade into horizon mist
    float horizonFade = smoothstep(-0.04, 0.06, vDir.y - uHorizonShift);
    float alpha = clamp(a * horizonFade * uSkyReveal * uCloudOpacity * vMeta.w, 0.0, 0.96);
    if (alpha < 0.005) discard;

    gl_FragColor = vec4(col, alpha);
  }
`;

export function createWatercolorSky({ scene, lights, daynight }) {
  const group = new THREE.Group();
  group.name = 'watercolor-sky';
  scene.add(group);

  const settings = {
    enabled: true,
    cloudOpacity: 0.95,
  };

  const cloudAtlas = makeWatercolorCloudAtlas();

  // 1. Sky Dome
  const domeGeo = new THREE.SphereGeometry(95, 32, 20);
  const domeMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uNightMix: { value: 0 },
      uHorizonShift: { value: 0 },
      uSkyReveal: { value: 0 },
      uSunDir: { value: new THREE.Vector3(-0.6, 0.7, 0.3).normalize() },
      uMistCol: { value: new THREE.Color('#a0b99b') },
    },
    vertexShader: SKY_DOME_VERT,
    fragmentShader: SKY_DOME_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    transparent: false,
    toneMapped: false,
  });
  const skyDome = new THREE.Mesh(domeGeo, domeMat);
  skyDome.name = 'watercolor-sky-dome';
  skyDome.renderOrder = -10;
  skyDome.frustumCulled = false;
  group.add(skyDome);

  // 2. Layered 3D Painterly Cloud Clusters (1 InstancedBufferGeometry draw call)
  const rand = mulberry32(99173);
  const instances = [];

  // Horizon & low-canopy cloud ring (~14 formations, ~63 puffs) — rises visibly above trees
  const horizonFormations = 14;
  for (let f = 0; f < horizonFormations; f++) {
    const baseAz = (f / horizonFormations) * Math.PI * 2 + (rand() - 0.5) * 0.24;
    const baseEl = THREE.MathUtils.degToRad(11 + rand() * 14);
    const baseDist = 62 + rand() * 18;
    const drift = 0.7 + rand() * 0.6;
    const puffs = 4 + (f % 2);
    for (let p = 0; p < puffs; p++) {
      const isCrown = p === 0;
      const isBase = p === puffs - 1;
      const azOff = isCrown ? 0 : (rand() - 0.5) * 0.16;
      const elOff = isCrown ? 0.035 : isBase ? -0.02 : (rand() - 0.5) * 0.04;
      const w = isBase ? 20 + rand() * 8 : isCrown ? 17 + rand() * 8 : 15 + rand() * 7;
      const h = isBase ? 9 + rand() * 4 : isCrown ? 12 + rand() * 5 : 10 + rand() * 4;
      const atlasIdx = isBase ? 1 : isCrown ? 0 : (rand() < 0.65 ? 0 : 2);
      instances.push({
        az: baseAz + azOff,
        el: baseEl + elOff,
        dist: baseDist + (rand() - 0.5) * 4.5,
        drift,
        w,
        h,
        atlasIdx,
        seed: rand(),
        lightBias: isCrown ? 0.16 : isBase ? -0.18 : (rand() - 0.5) * 0.22,
        roll: (rand() - 0.5) * 0.16,
        toneJitter: (rand() - 0.5) * 0.8,
        opacity: isBase ? 0.95 : 0.92 + rand() * 0.08,
      });
    }
  }

  // Mid & high sky clouds (~16 formations, ~68 puffs) — rich presence in 1st-person sky
  const highFormations = 16;
  for (let f = 0; f < highFormations; f++) {
    const baseAz = (f / highFormations) * Math.PI * 2 + 0.19 + (rand() - 0.5) * 0.28;
    const baseEl = THREE.MathUtils.degToRad(24 + (f % 3) * 14 + rand() * 10);
    const baseDist = 54 + rand() * 20;
    const drift = 0.85 + rand() * 0.7;
    const puffs = 4 + (f % 2);
    for (let p = 0; p < puffs; p++) {
      const isWispy = f % 4 === 3 || p === puffs - 1;
      instances.push({
        az: baseAz + (rand() - 0.5) * 0.20,
        el: baseEl + (rand() - 0.5) * 0.06,
        dist: baseDist + (rand() - 0.5) * 5.0,
        drift,
        w: 14 + rand() * 11,
        h: isWispy ? 7 + rand() * 4 : 10 + rand() * 5,
        atlasIdx: isWispy ? 3 : (rand() < 0.5 ? 0 : 2),
        seed: rand(),
        lightBias: (rand() - 0.4) * 0.24,
        roll: (rand() - 0.5) * 0.24,
        toneJitter: (rand() - 0.5) * 0.8,
        opacity: isWispy ? 0.78 + rand() * 0.16 : 0.88 + rand() * 0.12,
      });
    }
  }

  const count = instances.length;
  const baseQuad = new THREE.PlaneGeometry(1, 1);
  const cloudGeo = new THREE.InstancedBufferGeometry();
  cloudGeo.index = baseQuad.index;
  cloudGeo.attributes.position = baseQuad.attributes.position;
  cloudGeo.attributes.uv = baseQuad.attributes.uv;

  const aCloudPos = new Float32Array(count * 4);
  const aCloudSize = new Float32Array(count * 4);
  const aCloudMeta = new Float32Array(count * 4);

  for (let i = 0; i < count; i++) {
    const c = instances[i];
    const i4 = i * 4;
    aCloudPos[i4 + 0] = c.az;
    aCloudPos[i4 + 1] = c.el;
    aCloudPos[i4 + 2] = c.dist;
    aCloudPos[i4 + 3] = c.drift;

    aCloudSize[i4 + 0] = c.w;
    aCloudSize[i4 + 1] = c.h;
    aCloudSize[i4 + 2] = c.atlasIdx;
    aCloudSize[i4 + 3] = c.seed;

    aCloudMeta[i4 + 0] = c.lightBias;
    aCloudMeta[i4 + 1] = c.roll;
    aCloudMeta[i4 + 2] = c.toneJitter;
    aCloudMeta[i4 + 3] = c.opacity;
  }

  cloudGeo.setAttribute('aCloudPos', new THREE.InstancedBufferAttribute(aCloudPos, 4));
  cloudGeo.setAttribute('aCloudSize', new THREE.InstancedBufferAttribute(aCloudSize, 4));
  cloudGeo.setAttribute('aCloudMeta', new THREE.InstancedBufferAttribute(aCloudMeta, 4));
  cloudGeo.instanceCount = count;

  const cloudMat = new THREE.ShaderMaterial({
    uniforms: {
      uCloudAtlas: { value: cloudAtlas },
      uTime: { value: 0 },
      uHorizonShift: { value: 0 },
      uTravellerXZ: { value: new THREE.Vector2(0, 0) },
      uSunDir: { value: new THREE.Vector3(-0.6, 0.7, 0.3).normalize() },
      uNightMix: { value: 0 },
      uSkyReveal: { value: 0 },
      uCloudOpacity: { value: settings.cloudOpacity },
    },
    vertexShader: SKY_CLOUD_VERT,
    fragmentShader: SKY_CLOUD_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  const skyClouds = new THREE.Mesh(cloudGeo, cloudMat);
  skyClouds.name = 'watercolor-sky-clouds';
  skyClouds.renderOrder = -9;
  skyClouds.frustumCulled = false;
  group.add(skyClouds);

  const _sunDir = new THREE.Vector3(-0.6, 0.7, 0.3).normalize();
  const _mistCol = new THREE.Color('#a0b99b');
  let simTime = 0;
  let nightMix = daynight && daynight.night ? 1 : 0;

  function update(dt, travellerPos, camera) {
    if (dt > 0) simTime += dt;
    const targetNight = daynight && daynight.night ? 1 : 0;
    if (dt <= 0) nightMix = targetNight;
    else if (nightMix !== targetNight) {
      nightMix = targetNight > nightMix ? Math.min(1, nightMix + dt / 1.6) : Math.max(0, nightMix - dt / 1.6);
    }

    const camPitch = state.camPitch ?? 42;
    const isFp = !!state.firstPerson;
    const lowMix = 1.0 - smoothstepJS(24.0, 40.0, camPitch);
    const skyReveal = isFp ? 1.0 : lowMix;
    const horizonShift = isFp ? 0.0 : -0.24 * lowMix;

    group.visible = settings.enabled && skyReveal > 0.005;
    if (!group.visible) return;

    if (camera) {
      skyDome.position.copy(camera.position);
    }

    if (lights && lights.key && lights.key.target) {
      _sunDir.subVectors(lights.key.position, lights.key.target.position);
      if (_sunDir.lengthSq() > 1e-6) _sunDir.normalize();
      else _sunDir.set(-0.6, 0.7, 0.3).normalize();
    }

    _mistCol.set(CONFIG.lights.fade.color || '#a0b99b');

    const du = domeMat.uniforms;
    du.uTime.value = simTime;
    du.uNightMix.value = nightMix;
    du.uHorizonShift.value = horizonShift;
    du.uSkyReveal.value = skyReveal;
    du.uSunDir.value.copy(_sunDir);
    du.uMistCol.value.copy(_mistCol);

    const cu = cloudMat.uniforms;
    cu.uTime.value = simTime;
    cu.uHorizonShift.value = horizonShift;
    cu.uTravellerXZ.value.set(travellerPos ? travellerPos.x : 0, travellerPos ? travellerPos.z : 0);
    cu.uSunDir.value.copy(_sunDir);
    cu.uNightMix.value = nightMix;
    cu.uSkyReveal.value = skyReveal;
    cu.uCloudOpacity.value = settings.cloudOpacity;
  }

  return {
    group,
    settings,
    update,
    setEnabled(v) {
      settings.enabled = !!v;
    },
    setCloudOpacity(v) {
      settings.cloudOpacity = Math.max(0, Math.min(1.5, Number(v) || 0));
    },
    dispose() {
      scene.remove(group);
      domeGeo.dispose();
      domeMat.dispose();
      baseQuad.dispose();
      cloudGeo.dispose();
      cloudMat.dispose();
      cloudAtlas.dispose();
    },
  };
}
