import * as THREE from 'three';
import {
  LEAF_ATLAS_COLS,
  LEAF_ATLAS_ROWS,
  makeBotanicalLeafAtlas,
  makeCurvedLeafGeometry,
} from './konoha.js';

const LEAFKIN_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const LEAFKIN_FRAG = /* glsl */ `
  uniform sampler2D uLeafTex;
  uniform vec3 uLight;
  uniform vec3 uMid;
  uniform vec3 uShadow;
  uniform vec3 uWarmTint;
  uniform vec3 uSunDir;
  uniform float uNightMix;
  uniform float uOpacity;
  uniform float uRootY;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
  }
  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    vec4 tex = texture2D(uLeafTex, vUv);
    float a = smoothstep(0.30, 0.64, tex.a) * uOpacity;
    if (a < 0.05) discard;

    vec3 N = normalize(vNormalW);
    if (!gl_FrontFacing) N = -N;
    vec3 L = normalize(uSunDir);
    vec3 V = normalize(cameraPosition - vWorldPos);

    float rawNdl = dot(N, L);
    float wrapNdl = clamp((rawNdl + 0.28) / 1.28, 0.0, 1.0);
    float skyFill = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
    float hAO = mix(0.68, 1.06, clamp((vWorldPos.y - uRootY + 0.04) / 0.36, 0.0, 1.0));
    float paper = (noise2(vWorldPos.xy * 18.0) - 0.5) * 0.09;
    float tooth = (tex.g - 0.5) * 0.12;
    float brushLum = (tex.r - 0.72) * 0.44;
    float tone = clamp(wrapNdl * 0.66 * hAO + skyFill * 0.16 + brushLum + paper + tooth, 0.0, 1.0);

    vec3 deepShadow = uShadow * vec3(0.58, 0.70, 0.84);
    vec3 coolShadow = uShadow * vec3(0.86, 0.96, 1.06);
    vec3 warmLight = uLight * vec3(1.07, 1.04, 0.88);
    vec3 col = mix(deepShadow, coolShadow, smoothstep(0.05, 0.30, tone));
    col = mix(col, uMid, smoothstep(0.24, 0.58, tone));
    col = mix(col, warmLight, smoothstep(0.62, 0.94, tone));

    col *= hAO;
    col *= mix(0.76, 1.03, tex.b);
    float veinD = smoothstep(0.04, 0.26, 1.0 - tex.b);
    col *= 1.0 - veinD * 0.20;
    col *= uWarmTint;

    // Cool sky bounce in shaded crevices
    col += uMid * vec3(0.70, 0.85, 1.0) * skyFill * (1.0 - wrapNdl) * 0.14 * (1.0 - uNightMix);

    // Backlit leaf subsurface translucency
    float back = pow(clamp(-dot(V, L), 0.0, 1.0), 1.65);
    float trans = back * abs(dot(N, L));
    col += uLight * vec3(1.0, 0.98, 0.60) * trans * 0.34 * (1.0 - uNightMix);

    // Natural leaf cuticle satin sheen + grazing sunlit rim
    vec3 H = normalize(L + V);
    float sheen = pow(max(0.0, dot(N, H)), 14.0) * smoothstep(0.35, 0.95, wrapNdl);
    col += vec3(1.0, 0.98, 0.88) * sheen * 0.14 * (1.0 - uNightMix);
    float rim = pow(1.0 - abs(dot(N, V)), 2.2) * smoothstep(0.35, 0.95, wrapNdl);
    col += uLight * rim * 0.22 * (1.0 - uNightMix);

    // Watercolor pigment pooling at leaf edge
    float edge = 1.0 - smoothstep(0.52, 0.94, tex.a);
    col = mix(col, col * vec3(0.68, 0.78, 0.74), edge * 0.44);

    // Night moonlight & subtle bioluminescent vein glow
    vec3 nightCol = col * vec3(0.38, 0.52, 0.82);
    col = mix(col, nightCol, uNightMix * 0.74);
    col += vec3(0.36, 0.94, 0.62) * veinD * 0.24 * uNightMix;

    gl_FragColor = vec4(col, a);
  }
`;

const LEAFKIN_DEPTH_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const LEAFKIN_DEPTH_FRAG = /* glsl */ `
  #include <packing>
  uniform sampler2D uLeafTex;
  varying vec2 vUv;
  void main() {
    float a = texture2D(uLeafTex, vUv).a;
    if (a < 0.42) discard;
    gl_FragColor = packDepthToRGBA(gl_FragCoord.z);
  }
`;

const CONTACT_SHADOW_FRAG = /* glsl */ `
  uniform float uAlpha;
  uniform float uNightMix;
  varying vec2 vUv;
  void main() {
    float d = length((vUv - 0.5) * 2.0);
    if (d > 1.0) discard;
    float fall = exp(-d * d * 3.8) * smoothstep(1.0, 0.52, d);
    vec3 col = mix(vec3(0.08, 0.16, 0.13), vec3(0.04, 0.08, 0.14), uNightMix);
    float a = fall * uAlpha;
    if (a < 0.005) discard;
    gl_FragColor = vec4(col, a);
  }
`;

const SELECT_RING_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SELECT_RING_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uAlpha;
  uniform vec3 uLight;
  uniform vec3 uMid;
  uniform vec3 uShadow;
  uniform float uNightMix;
  varying vec2 vUv;

  float h21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
  }
  float n2(vec2 p) {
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
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;
    float ang = atan(p.y, p.x);

    float paperTooth = n2(p * 14.0) * 0.6 + n2(p * 31.0) * 0.4;
    float brushWob = n2(vec2(cos(ang) * 2.6 + uTime * 0.14, sin(ang) * 2.6 - uTime * 0.12));
    float brushFine = n2(vec2(cos(ang * 2.0) * 4.5, sin(ang * 2.0) * 4.5));

    // Hand-painted outer watercolor stroke with organic bristle wobble & brush-join taper
    float r0 = 0.66 + 0.024 * sin(ang * 3.0 + uTime * 0.55) + (brushWob - 0.5) * 0.058;
    float joinTaper = 0.72 + 0.28 * smoothstep(-0.98, 0.4, sin(ang - 0.8 + uTime * 0.18));
    float halfW = mix(0.044, 0.082, brushFine) * joinTaper;
    float distRing = abs(r - r0);
    float outerWash = 1.0 - smoothstep(halfW * 0.35, halfW + 0.032 * paperTooth, distRing);

    // Darker watercolor pigment pooling along the stroke boundary
    float edgePool = smoothstep(halfW * 0.25, halfW * 0.92, distRing) * outerWash;

    // Inner delicate rotating 8-petal dew dots & soft center wash
    float rDot = 0.45 + 0.014 * cos(ang * 4.0 - uTime * 0.5);
    float dotAng = pow(0.5 + 0.5 * cos((ang - uTime * 0.42) * 8.0), 5.0);
    float innerDots = (1.0 - smoothstep(0.016, 0.048 + 0.015 * paperTooth, abs(r - rDot))) * (0.28 + 0.72 * dotAng);
    float centerWash = exp(-r * r * 4.6) * 0.14 * (0.85 + 0.30 * paperTooth);

    vec3 paintLight = mix(uLight, vec3(0.98, 0.96, 0.84), 0.35);
    vec3 paintMid = mix(uMid, paintLight, 0.45);
    vec3 colDay = mix(paintMid, paintLight, 0.45 + 0.35 * sin(ang * 2.0 + uTime * 0.7) * 0.5);
    colDay = mix(colDay, uShadow * 0.92, edgePool * 0.58);
    colDay += paintLight * innerDots * 0.24;

    vec3 colNight = mix(uMid * vec3(0.55, 0.88, 0.92), uLight * vec3(0.92, 1.0, 0.78), 0.65);
    colNight = mix(colNight, uShadow * vec3(0.45, 0.65, 0.85), edgePool * 0.40);
    vec3 col = mix(colDay, colNight, uNightMix * 0.78);

    float strokeMask = clamp(outerWash * 0.82 + innerDots * 0.55 + centerWash, 0.0, 1.0);
    float grainDissolve = smoothstep(1.0 - uAlpha * 1.15, 1.18 - uAlpha * 0.95, 0.35 + paperTooth * 0.65);
    float alpha = strokeMask * uAlpha * mix(0.68, 1.0, grainDissolve) * (0.86 + 0.14 * paperTooth);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

function setAtlasUv(geo, tile) {
  const col = tile % LEAF_ATLAS_COLS;
  const row = Math.floor(tile / LEAF_ATLAS_COLS);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const u = 0.015 + uv.getX(i) * 0.97;
    const v = 0.015 + uv.getY(i) * 0.97;
    uv.setXY(i, (col + u) / LEAF_ATLAS_COLS, ((LEAF_ATLAS_ROWS - 1 - row) + v) / LEAF_ATLAS_ROWS);
  }
  return geo;
}

function makeSingleLeafGeo(tile, sx = 1, sy = 1, rotZ = 0, pivotX = 0, pivotY = 0) {
  const geo = makeCurvedLeafGeometry();
  if (rotZ !== 0) geo.rotateZ(rotZ);
  geo.scale(sx, sy, Math.min(sx, sy));
  if (pivotX !== 0 || pivotY !== 0) geo.translate(pivotX, pivotY, 0);
  return setAtlasUv(geo, tile);
}

const KIN_TINTS = [
  new THREE.Color(1.02, 1.02, 0.99),
  new THREE.Color(1.04, 0.99, 0.96),
  new THREE.Color(0.97, 1.03, 1.01),
  new THREE.Color(1.00, 1.04, 0.97),
  new THREE.Color(1.04, 0.97, 0.95),
];
const LEAF_COSTS = { leafkin: 24, butterfly: 4, bird: 18 };
const KIN_NAMES = ['Bé Lá Non', 'Bé Lá Phong', 'Bé Lá Bạc Hà', 'Bé Lá Chồi', 'Bé Lá Thu'];
const KIN_STATES_AUTO = ['wander', 'chase', 'chase_butterfly', 'pickup_leaf', 'hop', 'hiphop', 'tantrum', 'climb_konoha', 'climb_art', 'rest'];
const PRONE_STATES = new Set(['trip_fall', 'tantrum', 'rest']);

export function calcKinCountFromResource(resource = 1.0) {
  if (resource < 0.18) return 0;
  return Math.max(1, Math.min(5, Math.floor((resource - 0.03) / 0.185)));
}

function defaultPose() {
  return {
    bodyY: 0, bodyRotX: 0, bodyRotZ: 0,
    tiltX: 0, tiltZ: 0,
    headX: 0, headY: 0, headZ: 0,
    armLX: 0, armLZ: -0.18, armRX: 0, armRZ: 0.18,
    legLX: 0, legLZ: 0, legRX: 0, legRZ: 0,
  };
}

export function createLeafkinManager(scene, options = {}) {
  const opts = typeof options === 'number' ? { maxRoamRadius: options, worldScale: 1.0 } : (options || {});
  const worldScale = opts.worldScale ?? 0.68;
  const maxRoamRadius = opts.maxRoamRadius ?? 15.0;
  const groundAt = typeof opts.groundAt === 'function' ? opts.groundAt : null;
  const canPass = typeof opts.canPass === 'function' ? opts.canPass : null;
  const surfaceAt = typeof opts.surfaceAt === 'function' ? opts.surfaceAt : null;
  const speedScale = Math.max(0.65, worldScale * 1.18);

  const leafTex = makeBotanicalLeafAtlas();

  const headLeafGeo = makeSingleLeafGeo(5, 0.44, 0.44);
  const eyeLeafGeo = makeSingleLeafGeo(5, 0.13, 0.15);
  const capLeafGeo = makeSingleLeafGeo(3, 0.62, 0.62);
  const torsoLeafGeo = makeSingleLeafGeo(0, 0.66, 0.74);
  const armLeafGeo = makeSingleLeafGeo(2, 0.44, 0.56, Math.PI * 0.5, 0, -0.055);
  const legLeafGeo = makeSingleLeafGeo(0, 0.48, 0.52, Math.PI * 0.5, 0, -0.054);
  const sproutGeo = makeSingleLeafGeo(6, 0.40, 0.36, 0, 0.038, 0);
  const heldPropGeo = makeSingleLeafGeo(1, 0.46, 0.46);

  const butterflyWingGeo = makeSingleLeafGeo(4, 0.58, 0.58, 0, 0.058, 0);

  const birdBodyLeafGeo = makeSingleLeafGeo(2, 0.44, 0.42);
  const birdHeadLeafGeo = makeSingleLeafGeo(5, 0.28, 0.28);
  const birdBeakLeafGeo = makeSingleLeafGeo(6, 0.22, 0.14, 0, 0.02, 0);
  const birdFeatherGeo = makeSingleLeafGeo(6, 0.66, 0.44, 0, 0.065, 0);
  const birdTailLeafGeo = makeSingleLeafGeo(4, 0.44, 0.38, 0, -0.04, 0);

  const selectRingGeo = new THREE.PlaneGeometry(1.18 * worldScale, 1.18 * worldScale);
  selectRingGeo.rotateX(-Math.PI / 2);
  const contactShadowGeo = new THREE.PlaneGeometry(0.66 * worldScale, 0.66 * worldScale);
  contactShadowGeo.rotateX(-Math.PI / 2);

  const allGeos = [
    headLeafGeo, eyeLeafGeo, capLeafGeo, torsoLeafGeo, armLeafGeo, legLeafGeo, sproutGeo, heldPropGeo,
    butterflyWingGeo,
    birdBodyLeafGeo, birdHeadLeafGeo, birdBeakLeafGeo, birdFeatherGeo, birdTailLeafGeo,
    selectRingGeo,
    contactShadowGeo,
  ];

  const leafkinDepthMat = new THREE.ShaderMaterial({
    uniforms: { uLeafTex: { value: leafTex } },
    vertexShader: LEAFKIN_DEPTH_VERT,
    fragmentShader: LEAFKIN_DEPTH_FRAG,
    side: THREE.DoubleSide,
  });

  const selectRingMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uAlpha: { value: 0 },
      uLight: { value: new THREE.Color('#9ee86b') },
      uMid: { value: new THREE.Color('#4aa64d') },
      uShadow: { value: new THREE.Color('#1f5732') },
      uNightMix: { value: 0 },
    },
    vertexShader: SELECT_RING_VERT,
    fragmentShader: SELECT_RING_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const selectRing = new THREE.Mesh(selectRingGeo, selectRingMat);
  selectRing.visible = false;
  selectRing.renderOrder = 4;
  scene.add(selectRing);

  function makeLeafMat(tint = new THREE.Color(1, 1, 1), darkMul = 1.0) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uLeafTex: { value: leafTex },
        uLight: { value: new THREE.Color('#9ee86b') },
        uMid: { value: new THREE.Color('#4aa64d') },
        uShadow: { value: new THREE.Color('#1f5732') },
        uWarmTint: { value: tint.clone().multiplyScalar(darkMul) },
        uSunDir: { value: new THREE.Vector3(-10, 16, 8).normalize() },
        uNightMix: { value: 0 },
        uOpacity: { value: 1 },
        uRootY: { value: 0 },
      },
      vertexShader: LEAFKIN_VERT,
      fragmentShader: LEAFKIN_FRAG,
      side: THREE.DoubleSide,
      transparent: true,
    });
  }

  function addLeafClusterHead(parent, radius, count, leafGeo, mats) {
    const matList = Array.isArray(mats) ? mats : [mats];
    const phi = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
      const y = 1 - (i / Math.max(1, count - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = phi * i;
      const nx = Math.cos(theta) * r;
      const nz = Math.sin(theta) * r;
      const leaf = new THREE.Mesh(leafGeo, matList[i % matList.length]);
      leaf.position.set(nx * radius, y * radius * 0.92, nz * radius);
      leaf.lookAt(nx * radius * 2.2, y * radius * 2.0, nz * radius * 2.2);
      leaf.rotateZ(i * 0.65);
      leaf.castShadow = true;
      parent.add(leaf);
    }
  }

  let shadowsEnabled = true;

  function registerCreatureLeaves(c, excludeMesh = null) {
    const parts = [];
    c.bodyPivot.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = shadowsEnabled;
        obj.customDepthMaterial = leafkinDepthMat;
        if (obj !== excludeMesh) {
          parts.push({
            mesh: obj,
            restPos: obj.position.clone(),
            restQuat: obj.quaternion.clone(),
            restScale: obj.scale.clone(),
            order: 0,
            seed: parts.length * 1.371 + 0.5,
          });
        }
      }
    });
    const total = Math.max(1, parts.length - 1);
    for (let i = 0; i < parts.length; i++) {
      parts[i].order = i / total;
    }
    c.leafParts = parts;
  }

  function restoreCreatureRestPose(c) {
    for (const p of c.leafParts) {
      p.mesh.position.copy(p.restPos);
      p.mesh.quaternion.copy(p.restQuat);
      p.mesh.scale.copy(p.restScale);
    }
  }

  function makeBaseCreature(id, kind, name, tint) {
    const matA = makeLeafMat(tint, 1.0);
    const matB = makeLeafMat(tint, 1.0);
    const matC = makeLeafMat(tint, 1.0);
    const darkMat = makeLeafMat(tint, 0.25);
    const root = new THREE.Group();
    root.name = id;
    root.visible = false;

    const tiltGroup = new THREE.Group();
    root.add(tiltGroup);
    const bodyPivot = new THREE.Group();
    tiltGroup.add(bodyPivot);

    const contactShadowMat = new THREE.ShaderMaterial({
      uniforms: { uAlpha: { value: 0 }, uNightMix: { value: 0 } },
      vertexShader: SELECT_RING_VERT,
      fragmentShader: CONTACT_SHADOW_FRAG,
      transparent: true,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
    contactShadow.visible = false;
    contactShadow.renderOrder = 3;
    scene.add(contactShadow);

    scene.add(root);
    return {
      id, kind, name, tint, mat: matA, matA, matB, matC, darkMat, root, tiltGroup, bodyPivot, contactShadow, contactShadowMat,
      leafCost: LEAF_COSTS[kind] ?? 12,
      baseScale: worldScale,
      leafParts: [],
      sampledColors: null,
      mainColorHex: '#4aa64d',
      pos: new THREE.Vector3(),
      groundY: 0,
      vel: new THREE.Vector2(),
      pendingSpawn: false,
      spawnDelay: 0,
      dissolveDelay: 0,
      forming: false,
      dissolving: false,
      formProg: 0,
      active: false,
      jumpY: 0,
      jumpVel: 0,
      isJumping: false,
      justLandedImpulse: 0,
      squash: 1,
      squashVel: 0,
      yaw: 0,
      walkPhase: Math.random() * 6.28,
      blinkTimer: 1.0 + Math.random() * 2.0,
      orbitAng: Math.random() * 6.28,
      orbitRad: (1.2 + Math.random() * 0.8) * worldScale,
      orbitDir: Math.random() < 0.5 ? 1 : -1,
      state: 'wander',
      stateTimer: 2.0 + Math.random() * 3.0,
      subPhase: 0,
      subTimer: 0,
      retryCount: 0,
      climbSubMode: 0,
      climbAng: -Math.PI * 0.48,
      targetPos: new THREE.Vector2(),
      helperTargetIdx: -1,
      chaserTargetIdx: -1,
      ramCooldown: 0,
      ramBurstCooldown: 0,
      pokeCooldown: 0,
      vortexImmuneTimer: 0,
      shedTimer: 0.35,
      hoverBaseY: 0,
      pose: defaultPose(),
      tPose: defaultPose(),
    };
  }

  // ---- Build 5 Tiny Leafkin ----
  const leafkin = [];
  for (let i = 0; i < 5; i++) {
    const c = makeBaseCreature(`leafkin-${i}`, 'leafkin', KIN_NAMES[i], KIN_TINTS[i]);
    c.baseScale = (1.08 + (i % 3) * 0.05) * worldScale;
    c.orbitAng = (i / 5) * Math.PI * 2;
    c.orbitRad = (1.28 + (i % 2) * 0.35) * worldScale;

    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      const leaf = new THREE.Mesh(torsoLeafGeo, k % 2 === 0 ? c.matA : c.matB);
      leaf.position.set(Math.cos(a) * 0.038, 0.168, Math.sin(a) * 0.038);
      leaf.rotation.set(-0.34, -a + Math.PI * 0.5, 0);
      c.bodyPivot.add(leaf);
    }
    const coreUp = new THREE.Mesh(torsoLeafGeo, c.matA);
    coreUp.position.set(0, 0.215, 0.012);
    coreUp.rotation.set(0.14, 0, 0);
    c.bodyPivot.add(coreUp);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.305, 0.01);
    c.bodyPivot.add(headGroup);
    addLeafClusterHead(headGroup, 0.056, 16, headLeafGeo, [c.matA, c.matB]);

    for (let h = 0; h < 3; h++) {
      const hood = new THREE.Mesh(capLeafGeo, c.matC);
      const ha = (h - 1) * 0.85;
      hood.position.set(Math.sin(ha) * 0.035, 0.048, -0.02 + Math.cos(ha) * 0.01);
      hood.rotation.set(0.45, ha, ha * 0.25);
      headGroup.add(hood);
    }

    const eyeL = new THREE.Mesh(eyeLeafGeo, c.darkMat);
    eyeL.position.set(-0.028, 0.012, 0.068);
    const eyeR = new THREE.Mesh(eyeLeafGeo, c.darkMat);
    eyeR.position.set(0.028, 0.012, 0.068);
    headGroup.add(eyeL, eyeR);

    const sproutPivot = new THREE.Group();
    sproutPivot.position.set(0, 0.082, 0);
    const spL = new THREE.Mesh(sproutGeo, c.matC);
    spL.rotation.set(0.22, 0, 0.58);
    const spR = new THREE.Mesh(sproutGeo, c.matC);
    spR.rotation.set(0.22, Math.PI, -0.58);
    sproutPivot.add(spL, spR);
    headGroup.add(sproutPivot);

    const armL = new THREE.Group();
    armL.position.set(-0.046, 0.215, 0.01);
    const armLM = new THREE.Mesh(armLeafGeo, c.matB);
    armLM.rotation.set(0, 0.45, 0);
    armL.add(armLM);

    const armR = new THREE.Group();
    armR.position.set(0.046, 0.215, 0.01);
    const armRM = new THREE.Mesh(armLeafGeo, c.matB);
    armRM.rotation.set(0, -0.45, 0);
    armR.add(armRM);

    const heldLeaf = new THREE.Mesh(heldPropGeo, c.matC);
    heldLeaf.position.set(0.01, -0.095, 0.03);
    heldLeaf.rotation.set(0.4, 0.3, 0.2);
    heldLeaf.visible = false;
    armR.add(heldLeaf);

    const legL = new THREE.Group();
    legL.position.set(-0.032, 0.098, 0);
    const legLM = new THREE.Mesh(legLeafGeo, c.matB);
    legLM.rotation.set(0, 0.38, 0);
    legL.add(legLM);

    const legR = new THREE.Group();
    legR.position.set(0.032, 0.098, 0);
    const legRM = new THREE.Mesh(legLeafGeo, c.matB);
    legRM.rotation.set(0, -0.38, 0);
    legR.add(legRM);

    c.bodyPivot.add(armL, armR, legL, legR);
    c.rig = { headGroup, sproutPivot, eyeL, eyeR, armL, armR, legL, legR, heldLeaf };
    registerCreatureLeaves(c, heldLeaf);
    leafkin.push(c);
  }

  // ---- Build 3 Clean 2-Leaf Butterflies ----
  const butterflies = [];
  for (let i = 0; i < 3; i++) {
    const c = makeBaseCreature(`butterfly-${i}`, 'butterfly', `Bướm Lá #${i + 1}`, KIN_TINTS[(i + 1) % KIN_TINTS.length]);
    c.hoverBaseY = (0.78 + i * 0.22) * worldScale;
    c.orbitRad = (1.45 + i * 0.45) * worldScale;
    c.orbitDir = i % 2 === 0 ? 1 : -1;

    const wingL = new THREE.Group();
    const wLM = new THREE.Mesh(butterflyWingGeo, c.matB);
    wLM.rotation.set(-Math.PI * 0.42, Math.PI, 0.14);
    wingL.add(wLM);

    const wingR = new THREE.Group();
    const wRM = new THREE.Mesh(butterflyWingGeo, c.matA);
    wRM.rotation.set(-Math.PI * 0.42, 0, -0.14);
    wingR.add(wRM);

    c.bodyPivot.add(wingL, wingR);
    c.rig = { wingL, wingR };
    registerCreatureLeaves(c);
    butterflies.push(c);
  }

  // ---- Build 2 Detailed Multi-Leaf Birds ----
  const birds = [];
  for (let i = 0; i < 2; i++) {
    const c = makeBaseCreature(`bird-${i}`, 'bird', `Chim Lá #${i + 1}`, KIN_TINTS[(i + 2) % KIN_TINTS.length]);
    c.hoverBaseY = (1.45 + i * 0.35) * worldScale;
    c.orbitRad = (2.2 + i * 0.55) * worldScale;
    c.orbitDir = i % 2 === 0 ? 1 : -1;

    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      const bLeaf = new THREE.Mesh(birdBodyLeafGeo, k % 2 === 0 ? c.matA : c.matB);
      bLeaf.position.set(Math.cos(a) * 0.025, Math.sin(a) * 0.022, (k % 2 - 0.5) * 0.045);
      bLeaf.rotation.set(-0.22 + Math.sin(a) * 0.25, -Math.PI * 0.5 + Math.cos(a) * 0.2, 0);
      c.bodyPivot.add(bLeaf);
    }

    const bHead = new THREE.Group();
    bHead.position.set(0, 0.036, 0.075);
    addLeafClusterHead(bHead, 0.024, 5, birdHeadLeafGeo, [c.matA, c.matB]);
    const beak = new THREE.Mesh(birdBeakLeafGeo, c.darkMat);
    beak.position.set(0, -0.005, 0.036);
    beak.rotation.set(-0.1, -Math.PI * 0.5, 0);
    const eyeL = new THREE.Mesh(eyeLeafGeo, c.darkMat);
    eyeL.position.set(-0.02, 0.01, 0.022);
    eyeL.scale.setScalar(0.55);
    const eyeR = new THREE.Mesh(eyeLeafGeo, c.darkMat);
    eyeR.position.set(0.02, 0.01, 0.022);
    eyeR.scale.setScalar(0.55);
    bHead.add(beak, eyeL, eyeR);
    c.bodyPivot.add(bHead);

    const wingL = new THREE.Group();
    wingL.position.set(-0.028, 0.02, 0.01);
    const wingR = new THREE.Group();
    wingR.position.set(0.028, 0.02, 0.01);
    const birdWingMats = [c.matA, c.matB, c.matC];
    for (let f = 0; f < 3; f++) {
      const sweep = (f - 1) * 0.28;
      const wFL = new THREE.Mesh(birdFeatherGeo, birdWingMats[f]);
      wFL.position.set(-f * 0.03, 0, -f * 0.025);
      wFL.rotation.set(-Math.PI * 0.44, Math.PI + sweep, 0);
      wingL.add(wFL);

      const wFR = new THREE.Mesh(birdFeatherGeo, birdWingMats[f]);
      wFR.position.set(f * 0.03, 0, -f * 0.025);
      wFR.rotation.set(-Math.PI * 0.44, -sweep, 0);
      wingR.add(wFR);
    }

    const tailG = new THREE.Group();
    tailG.position.set(0, 0.01, -0.08);
    for (let t = -1; t <= 1; t++) {
      const tLeaf = new THREE.Mesh(birdTailLeafGeo, c.matC);
      tLeaf.rotation.set(-Math.PI * 0.44, Math.PI * 0.5 + t * 0.32, 0);
      tailG.add(tLeaf);
    }

    c.bodyPivot.add(wingL, wingR, tailG);
    c.rig = { wingL, wingR, tailMesh: tailG };
    registerCreatureLeaves(c);
    birds.push(c);
  }

  const allCreatures = [...leafkin, ...butterflies, ...birds];
  let systemActive = false;
  let globalPref = 'auto';
  let lastColorRev = -1;
  let lastSampleFn = null;
  const _tmpCol = new THREE.Color();

  const audioEvents = {
    justSpawned: false,
    justDissolved: false,
    wadePeak: 0,
    controlledJustJumped: false,
    controlledJustLanded: false,
    artPoked: false,
  };

  function isWalkable(x, z) {
    if (canPass && !canPass(x, z)) return false;
    if (surfaceAt && surfaceAt(x, z) === 'water') return false;
    return true;
  }

  function applyCreaturePalette(c, creatureIdx, sampleFn, fallbackLight = '#9ee86b', fallbackMid = '#4aa64d', fallbackShadow = '#1f5732') {
    let cols = sampleFn ? sampleFn(3, creatureIdx) : null;
    if (!cols || cols.length === 0) {
      const fL = _tmpCol.set(fallbackLight).toArray();
      const fM = new THREE.Color(fallbackMid).toArray();
      const fS = new THREE.Color(fallbackShadow).toArray();
      cols = [
        { light: fL, mid: fM, shadow: fS },
        { light: fL, mid: fM, shadow: fS },
        { light: fL, mid: fM, shadow: fS },
      ];
    }
    const mats = [c.matA, c.matB, c.matC];
    for (let k = 0; k < 3; k++) {
      const col = cols[k % cols.length];
      const u = mats[k].uniforms;
      u.uLight.value.setRGB(col.light[0], col.light[1], col.light[2]);
      u.uMid.value.setRGB(col.mid[0], col.mid[1], col.mid[2]);
      u.uShadow.value.setRGB(col.shadow[0], col.shadow[1], col.shadow[2]);
    }
    const d0 = cols[0];
    c.darkMat.uniforms.uLight.value.setRGB(d0.light[0], d0.light[1], d0.light[2]);
    c.darkMat.uniforms.uMid.value.setRGB(d0.mid[0], d0.mid[1], d0.mid[2]);
    c.darkMat.uniforms.uShadow.value.setRGB(d0.shadow[0], d0.shadow[1], d0.shadow[2]);
    c.sampledColors = cols;
    c.mainColorHex = `#${c.matA.uniforms.uMid.value.getHexString()}`;
  }

  function getBorrowedLeafCount() {
    if (!systemActive) return 0;
    let sum = 0;
    for (const c of allCreatures) {
      if (c.active && !c.pendingSpawn) sum += c.leafCost * c.formProg;
    }
    return sum;
  }

  let lastControlledId = null;
  let movedSinceSelect = false;
  let ringAlpha = 0;
  const ringPos = new THREE.Vector3();
  let ringScaleBase = 0.80;

  const _localKonoha = new THREE.Vector3();
  const _worldCenter = new THREE.Vector3();
  const _windQuat = new THREE.Quaternion();
  const _windEuler = new THREE.Euler();

  function updateCreatureLeafFlight(c, konohaPos, simTime) {
    c.root.updateMatrixWorld(true);
    _worldCenter.set(konohaPos.x, (konohaPos.y || 0) + 0.22 * worldScale, konohaPos.z);

    for (const p of c.leafParts) {
      let t;
      if (c.dissolving) {
        const startT = (1 - p.order) * 0.40;
        t = THREE.MathUtils.clamp((c.formProg - startT) / 0.60, 0, 1);
      } else {
        const startT = p.order * 0.44;
        t = THREE.MathUtils.clamp((c.formProg - startT) / 0.56, 0, 1);
      }
      const e = t * t * t * (t * (t * 6 - 15) + 10);
      const inFlight = Math.sin(Math.PI * e);

      _localKonoha.set(
        _worldCenter.x + Math.cos(p.seed * 7.1) * 0.24 * worldScale,
        Math.max((konohaPos.y || 0) + 0.05 * worldScale, _worldCenter.y + Math.sin(p.seed * 3.9) * 0.14 * worldScale),
        _worldCenter.z + Math.sin(p.seed * 7.1) * 0.24 * worldScale,
      );
      if (p.mesh.parent) p.mesh.parent.worldToLocal(_localKonoha);

      const dx = p.restPos.x - _localKonoha.x;
      const dz = p.restPos.z - _localKonoha.z;
      const distXZ = Math.hypot(dx, dz) || 1;
      const sideX = -dz / distXZ;
      const sideZ = dx / distXZ;
      const sCurve = Math.sin(e * Math.PI * 1.6 + p.seed * 2.1) * inFlight * 0.34;
      const swirlAngle = (1 - e) * (2.2 + (p.seed % 1.4));
      const cA = Math.cos(swirlAngle * 0.25);
      const sA = Math.sin(swirlAngle * 0.25);

      p.mesh.position.lerpVectors(_localKonoha, p.restPos, e);
      p.mesh.position.y += inFlight * (0.42 + Math.sin(p.seed * 4.3) * 0.16);
      p.mesh.position.x += sideX * sCurve + inFlight * sA * 0.14;
      p.mesh.position.z += sideZ * sCurve + inFlight * (1 - cA) * 0.14;

      _windEuler.set(
        Math.sin(simTime * 2.6 + p.seed) * 0.9,
        simTime * 1.4 + p.seed * 1.8,
        Math.cos(simTime * 2.3 + p.seed) * 0.85,
      );
      _windQuat.setFromEuler(_windEuler);
      p.mesh.quaternion.copy(_windQuat).slerp(p.restQuat, e);

      const s = THREE.MathUtils.smoothstep(e, 0.0, 0.14);
      p.mesh.scale.copy(p.restScale).multiplyScalar(Math.max(0.01, s));
    }
  }

  function beginSpawnCreature(c) {
    c.pendingSpawn = false;
    c.active = true;
    c.dissolving = false;
    c.forming = true;
    c.formProg = 0;
    c.root.visible = true;
    audioEvents.justSpawned = true;
  }

  function queueCreature(c, originPos, idx, total, delaySec, initState = 'wander', immediate = false) {
    const baseAng = (idx / Math.max(1, total)) * Math.PI * 2 + 0.35;
    const dist = (c.kind === 'bird' ? 2.2 : c.kind === 'butterfly' ? 1.55 : 1.25 + (idx % 2) * 0.32) * worldScale;
    let sx = originPos.x + Math.cos(baseAng) * dist;
    let sz = originPos.z + Math.sin(baseAng) * dist;
    if (c.kind === 'leafkin' && !isWalkable(sx, sz)) {
      for (let a = 0; a < 8; a++) {
        const ang = baseAng + (a / 8) * Math.PI * 2;
        const tx = originPos.x + Math.cos(ang) * dist;
        const tz = originPos.z + Math.sin(ang) * dist;
        if (isWalkable(tx, tz)) { sx = tx; sz = tz; break; }
      }
    }
    c.active = true;
    c.pendingSpawn = delaySec > 0.001 && !immediate;
    c.spawnDelay = delaySec;
    c.dissolveDelay = 0;
    c.dissolving = false;
    c.forming = !immediate;
    c.formProg = immediate ? 1 : 0;
    c.pos.set(sx, 0, sz);
    c.groundY = groundAt ? (groundAt(sx, sz) || 0) : 0;
    c.vel.set(Math.cos(baseAng) * 0.3, Math.sin(baseAng) * 0.3);
    c.jumpY = c.kind === 'butterfly' || c.kind === 'bird' ? c.hoverBaseY : 0;
    c.jumpVel = 0;
    c.isJumping = false;
    c.squash = 1;
    c.squashVel = 0;
    c.yaw = baseAng;
    c.orbitAng = baseAng;
    c.state = initState;
    c.stateTimer = 1.8 + Math.random() * 3.6;
    c.subPhase = 0;
    c.subTimer = 0;
    c.retryCount = 0;
    c.pose = defaultPose();
    c.tPose = defaultPose();
    if (c.rig && c.rig.heldLeaf) c.rig.heldLeaf.visible = false;
    c.justLandedImpulse = 0;
    c.vortexImmuneTimer = 0;
    c.matA.uniforms.uOpacity.value = 1;
    c.matB.uniforms.uOpacity.value = 1;
    c.matC.uniforms.uOpacity.value = 1;
    c.darkMat.uniforms.uOpacity.value = 1;
    c.tiltGroup.scale.setScalar(c.baseScale);
    if (immediate) restoreCreatureRestPose(c);
    c.root.visible = !c.pendingSpawn;
    if (!c.pendingSpawn) audioEvents.justSpawned = true;
  }

  function spawn(originPos, resource = 1.0, pref = 'auto', immediate = false, sampleAbsorbedLeafColors = null) {
    const kinCount = calcKinCountFromResource(resource);
    if (kinCount <= 0) return 0;
    systemActive = true;
    globalPref = pref || 'auto';
    if (sampleAbsorbedLeafColors) lastSampleFn = sampleAbsorbedLeafColors;
    const sampler = sampleAbsorbedLeafColors || lastSampleFn;

    for (const c of allCreatures) {
      c.active = false;
      c.pendingSpawn = false;
      c.forming = false;
      c.dissolving = false;
      c.formProg = 0;
      c.root.visible = false;
    }

    let delayCursor = 0;
    const stepDelay = () => {
      if (immediate) return 0;
      const d = delayCursor;
      delayCursor += 0.68 + Math.random() * 0.32;
      return d;
    };

    for (let i = 0; i < kinCount; i++) {
      const initSt = globalPref !== 'auto' ? globalPref : KIN_STATES_AUTO[(i * 2) % KIN_STATES_AUTO.length];
      queueCreature(leafkin[i], originPos, i, kinCount, stepDelay(), initSt, immediate);
      applyCreaturePalette(leafkin[i], i, sampler);
    }

    const bCount = resource >= 0.35 ? Math.min(3, Math.floor(resource * 3.2)) : 0;
    for (let i = 0; i < bCount; i++) {
      queueCreature(butterflies[i], originPos, i, Math.max(1, bCount), stepDelay(), 'orbit', immediate);
      applyCreaturePalette(butterflies[i], 5 + i, sampler);
    }

    const birdCount = resource >= 0.65 ? 2 : resource >= 0.45 ? 1 : 0;
    for (let i = 0; i < birdCount; i++) {
      queueCreature(birds[i], originPos, i, Math.max(1, birdCount), stepDelay(), 'orbit', immediate);
      applyCreaturePalette(birds[i], 8 + i, sampler);
    }

    return getActiveCreatures().length;
  }

  function forceReleaseAllPending() {
    for (const c of allCreatures) {
      if (c.active && c.pendingSpawn) {
        beginSpawnCreature(c);
      }
    }
  }

  function dissolveAll() {
    let idx = 0;
    let startedAny = false;
    for (const c of allCreatures) {
      if (!c.active) continue;
      if (c.pendingSpawn) {
        c.active = false;
        c.pendingSpawn = false;
        c.root.visible = false;
        continue;
      }
      if (!c.dissolving) {
        c.dissolving = true;
        c.forming = false;
        c.dissolveDelay = idx * 0.12 + Math.random() * 0.10;
        idx++;
        startedAny = true;
      }
    }
    if (startedAny) audioEvents.justDissolved = true;
  }

  function transitionKinState(c, nextState, timerSec) {
    if (PRONE_STATES.has(c.state) && nextState !== c.state && nextState !== 'trip_fall' && nextState !== 'vortex_caught') {
      c.queuedState = nextState;
      c.queuedTimer = timerSec;
      c.state = 'get_up';
      c.stateTimer = 0.68;
      c.subPhase = 0;
    } else {
      c.state = nextState;
      c.stateTimer = timerSec;
      c.subPhase = 0;
      c.subTimer = 0;
      c.retryCount = 0;
      if (c.rig && c.rig.heldLeaf && nextState !== 'pickup_leaf') c.rig.heldLeaf.visible = false;
    }
  }

  function setKinBehavior(mode = 'auto') {
    globalPref = mode || 'auto';
    forceReleaseAllPending();
    for (let i = 0; i < leafkin.length; i++) {
      const c = leafkin[i];
      if (!c.active || c.dissolving) continue;
      if (mode === 'auto') {
        const nxt = KIN_STATES_AUTO[Math.floor(Math.random() * KIN_STATES_AUTO.length)];
        transitionKinState(c, nxt, 2.0 + Math.random() * 3.5);
      } else {
        const chosen = mode === 'trip_fall' && i > 0 ? 'help_up' : mode;
        transitionKinState(c, chosen, 5.5 + Math.random() * 2.0);
        if (mode === 'trip_fall' && i > 0) c.helperTargetIdx = 0;
        if (chosen === 'climb_art') {
          c.climbSubMode = i === 0 ? 4 : (i % 5);
          c.climbAng = -Math.PI * 0.52;
        }
      }
    }
  }

  function getActiveCreatures() {
    return allCreatures.filter((c) => c.active && !c.pendingSpawn && !c.dissolving && c.root.visible);
  }

  function pickNextKinState(c, idx, activeKin, hasArt) {
    if (globalPref !== 'auto') {
      transitionKinState(c, globalPref, 4.0 + Math.random() * 2.5);
      return;
    }
    const r = Math.random();
    let nxt = 'wander';
    if (hasArt && r < 0.16) {
      nxt = 'climb_art';
      c.climbSubMode = Math.floor(Math.random() * 5);
      c.climbAng = -Math.PI * 0.52;
    } else if (r < 0.30) nxt = 'wander';
    else if (r < 0.44) { nxt = 'chase'; c.chaserTargetIdx = (idx + 1) % Math.max(1, activeKin.length); }
    else if (r < 0.56) nxt = 'chase_butterfly';
    else if (r < 0.67) nxt = 'pickup_leaf';
    else if (r < 0.76) nxt = 'hop';
    else if (r < 0.84) nxt = 'hiphop';
    else if (r < 0.91) nxt = 'tantrum';
    else if (r < 0.96) nxt = 'climb_konoha';
    else nxt = 'rest';
    transitionKinState(c, nxt, nxt === 'rest' ? 4.0 + Math.random() * 2.5 : 3.2 + Math.random() * 3.4);
    if (nxt === 'pickup_leaf') {
      const a = Math.random() * Math.PI * 2;
      const d = (1.4 + Math.random() * 1.4) * worldScale;
      c.targetPos.set(Math.cos(a) * d, Math.sin(a) * d);
    }
  }

  function artAngleToWorld(artInfo, ang, rScale = 1.0, outVec) {
    const r = artInfo.radius * rScale;
    const lx = Math.cos(ang) * r;
    const ly = Math.sin(ang) * r;
    const fx = Math.sin(artInfo.yaw);
    const fz = Math.cos(artInfo.yaw);
    return outVec.set(artInfo.centerX + fz * lx, artInfo.centerY + ly, artInfo.centerZ - fx * lx);
  }

  const _artPt = new THREE.Vector3();

  function update(dt, ctx) {
    const {
      konohaPos,
      konohaIsDancing = false,
      getMoundHeightAt = null,
      getIdleArtWorldInfo = null,
      pokeIdleArt = null,
      collapseIdleArt = null,
      kickArtRingSpin = null,
      setLeafColliders = null,
      sampleAbsorbedLeafColors = null,
      konohaColorRevision = 0,
      updateMoundWade = null,
      triggerMoundScatter = null,
      nightMix = 0,
      sunDir = null,
      leafLight = '#9ee86b',
      leafMid = '#4aa64d',
      leafShadow = '#1f5732',
      controlledCreatureId = null,
      playerInput = null,
      trails = null,
      simTime = 0,
    } = ctx;

    audioEvents.wadePeak = 0;
    audioEvents.controlledJustJumped = false;
    audioEvents.controlledJustLanded = false;
    audioEvents.artPoked = false;

    if (controlledCreatureId !== lastControlledId) {
      lastControlledId = controlledCreatureId;
      movedSinceSelect = false;
      const selC = controlledCreatureId
        ? allCreatures.find((x) => x.id === controlledCreatureId && x.active && !x.dissolving)
        : null;
      if (selC) {
        ringPos.set(selC.pos.x, (selC.groundY || 0) + 0.022, selC.pos.z);
        ringScaleBase = selC.kind === 'bird' ? 0.96 : selC.kind === 'butterfly' ? 0.74 : 0.80;
      }
    }

    const ctrlC = systemActive && controlledCreatureId
      ? allCreatures.find((x) => x.id === controlledCreatureId && x.active && !x.pendingSpawn && !x.dissolving)
      : null;
    if (ctrlC) {
      if (playerInput && (playerInput.hasInput || playerInput.jumpPressed)) {
        movedSinceSelect = true;
      }
      const wantRing = !movedSinceSelect && !ctrlC.forming && !ctrlC.dissolving ? 1 : 0;
      const rRate = wantRing > ringAlpha ? 6.5 : 12.0;
      ringAlpha += (wantRing - ringAlpha) * (1 - Math.exp(-dt * rRate));
      if (wantRing === 0 && ringAlpha < 0.005) ringAlpha = 0;
      ringPos.x = ctrlC.pos.x;
      ringPos.z = ctrlC.pos.z;
      ringScaleBase = ctrlC.kind === 'bird' ? 0.96 : ctrlC.kind === 'butterfly' ? 0.74 : 0.80;
      const bloomS = movedSinceSelect ? (1.0 + (1.0 - ringAlpha) * 0.24) : (0.76 + 0.24 * ringAlpha);
      const pulse = 1.0 + Math.sin(simTime * 2.6) * 0.035;
      selectRing.position.set(ringPos.x, (ctrlC.groundY || 0) + 0.022, ringPos.z);
      selectRing.scale.setScalar(ringScaleBase * bloomS * pulse);
    } else {
      ringAlpha *= Math.exp(-dt * 9.0);
      if (ringAlpha < 0.005) ringAlpha = 0;
    }

    selectRing.visible = ringAlpha > 0.005;
    if (selectRing.visible) {
      const ru = selectRingMat.uniforms;
      ru.uTime.value = simTime;
      ru.uAlpha.value = ringAlpha;
      if (ctrlC) {
        ru.uLight.value.copy(ctrlC.matA.uniforms.uLight.value);
        ru.uMid.value.copy(ctrlC.matA.uniforms.uMid.value);
        ru.uShadow.value.copy(ctrlC.matA.uniforms.uShadow.value);
      } else {
        ru.uLight.value.set(leafLight);
        ru.uMid.value.set(leafMid);
        ru.uShadow.value.set(leafShadow);
      }
      ru.uNightMix.value = nightMix;
    }

    if (!systemActive) {
      for (const c of allCreatures) c.contactShadow.visible = false;
      if (setLeafColliders) setLeafColliders([]);
      else if (updateMoundWade) updateMoundWade(0, 0, 0, 0, 0.46, 0);
      return;
    }

    const sampler = sampleAbsorbedLeafColors || lastSampleFn;
    if ((konohaColorRevision && konohaColorRevision !== lastColorRev) || (sampleAbsorbedLeafColors && !lastSampleFn)) {
      lastColorRev = konohaColorRevision;
      if (sampler) lastSampleFn = sampler;
      for (let ci = 0; ci < allCreatures.length; ci++) {
        if (allCreatures[ci].active) {
          applyCreaturePalette(allCreatures[ci], ci, sampler, leafLight, leafMid, leafShadow);
        }
      }
    }

    const artInfo = getIdleArtWorldInfo ? getIdleArtWorldInfo() : null;
    const hasArt = !!(artInfo && artInfo.active);
    const activeKin = leafkin.filter((k) => k.active && !k.pendingSpawn && !k.dissolving);
    const activeButterflies = butterflies.filter((b) => b.active && !b.pendingSpawn && !b.dissolving);
    let anyAlive = false;
    const colliders = [];
    let aiColliderCount = 0;

    for (let ci = 0; ci < allCreatures.length; ci++) {
      const c = allCreatures[ci];
      if (!c.active) {
        c.contactShadow.visible = false;
        continue;
      }
      anyAlive = true;
      c.justLandedImpulse = 0;

      if (c.pendingSpawn) {
        c.contactShadow.visible = false;
        c.spawnDelay -= dt;
        if (c.spawnDelay <= 0) {
          beginSpawnCreature(c);
          applyCreaturePalette(c, ci, sampler, leafLight, leafMid, leafShadow);
        }
        continue;
      }

      if (c.ramCooldown > 0) c.ramCooldown -= dt;
      if (c.ramBurstCooldown > 0) c.ramBurstCooldown -= dt;
      if (c.pokeCooldown > 0) c.pokeCooldown -= dt;
      if (c.vortexImmuneTimer > 0) c.vortexImmuneTimer -= dt;

      const rootYVal = c.groundY + c.jumpY;
      for (const m of [c.matA, c.matB, c.matC, c.darkMat]) {
        m.uniforms.uNightMix.value = nightMix;
        m.uniforms.uRootY.value = rootYVal;
        if (sunDir) m.uniforms.uSunDir.value.copy(sunDir).normalize();
      }
      const csBaseS = c.kind === 'bird' ? 0.76 : c.kind === 'butterfly' ? 0.48 : 0.72;
      const csBaseA = c.kind === 'bird' ? 0.30 : c.kind === 'butterfly' ? 0.24 : 0.42;
      const csS = csBaseS * (1 + Math.min(2.5, c.jumpY / Math.max(0.2, worldScale)) * 0.32);
      const csA = (csBaseA / (1 + (c.jumpY / Math.max(0.2, worldScale)) * 1.15)) * Math.max(0, Math.min(1, c.formProg)) * (1 - nightMix * 0.55);
      c.contactShadow.visible = csA > 0.01 && c.root.visible;
      if (c.contactShadow.visible) {
        c.contactShadow.position.set(c.pos.x, c.groundY + 0.015, c.pos.z);
        c.contactShadow.scale.setScalar(csS);
        c.contactShadowMat.uniforms.uAlpha.value = csA;
        c.contactShadowMat.uniforms.uNightMix.value = nightMix;
      }

      if (c.dissolving) {
        if (c.dissolveDelay > 0) {
          c.dissolveDelay -= dt;
          c.vel.multiplyScalar(Math.exp(-dt * 4.5));
          c.pos.x += c.vel.x * dt;
          c.pos.z += c.vel.y * dt;
          c.root.position.set(c.pos.x, c.groundY + c.jumpY, c.pos.z);
        } else {
          c.formProg = Math.max(0, c.formProg - dt * 0.52);
          c.root.position.set(c.pos.x, c.groundY + c.jumpY, c.pos.z);
          c.root.rotation.y = c.yaw;
          c.tiltGroup.scale.setScalar(c.baseScale);
          updateCreatureLeafFlight(c, konohaPos, simTime);
          if (c.formProg <= 0.001) {
            c.active = false;
            c.dissolving = false;
            c.root.visible = false;
          }
        }
        continue;
      }

      if (c.forming) {
        c.formProg = Math.min(1, c.formProg + dt * 0.48);
        c.root.position.set(c.pos.x, c.groundY + c.jumpY, c.pos.z);
        c.root.rotation.y = c.yaw;
        c.tiltGroup.scale.setScalar(c.baseScale);
        updateCreatureLeafFlight(c, konohaPos, simTime);
        if (c.formProg >= 1) {
          c.forming = false;
          restoreCreatureRestPose(c);
        }
        continue;
      }

      const isControlled = controlledCreatureId === c.id;
      let targetVx = 0;
      let targetVz = 0;
      let accelRate = 8.5;
      let skipGravity = false;

      // ---- 1. Movement & AI Physics per Species ----
      if (c.kind === 'butterfly' || c.kind === 'bird') {
        skipGravity = true;
        if (isControlled && playerInput) {
          const topSpd = (c.kind === 'bird'
            ? (playerInput.running ? 5.6 : 3.2)
            : (playerInput.running ? 3.8 : 2.1)) * speedScale;
          targetVx = playerInput.moveX * topSpd;
          targetVz = playerInput.moveZ * topSpd;
          accelRate = 9.0;
          if (playerInput.jumpPressed) {
            c.jumpVel = (c.kind === 'bird' ? 3.1 : 2.0) * Math.sqrt(worldScale);
            audioEvents.controlledJustJumped = true;
          }
          const minAirY = 0.28 * worldScale;
          const maxAirY = 3.8 * worldScale;
          c.jumpY = Math.max(minAirY, Math.min(maxAirY, c.jumpY + c.jumpVel * dt));
          c.jumpVel -= (playerInput.jumpHeld ? 1.8 : 4.0) * worldScale * dt;
          if (c.jumpY <= minAirY && c.jumpVel < 0) c.jumpVel = 0;
        } else {
          c.orbitAng += dt * (c.kind === 'bird' ? 0.85 : 1.15) * c.orbitDir;
          const bob = Math.sin(simTime * (c.kind === 'butterfly' ? 4.2 : 2.4) + ci) * (c.kind === 'butterfly' ? 0.16 : 0.22) * worldScale;
          c.jumpY += (c.hoverBaseY + bob - c.jumpY) * Math.min(1, dt * 4.5);
          const tx = konohaPos.x + Math.cos(c.orbitAng) * c.orbitRad;
          const tz = konohaPos.z + Math.sin(c.orbitAng) * c.orbitRad;
          targetVx = (tx - c.pos.x) * 2.3;
          targetVz = (tz - c.pos.z) * 2.3;
        }
      } else {
        const kinIdx = leafkin.indexOf(c);
        const distK = Math.hypot(c.pos.x - konohaPos.x, c.pos.z - konohaPos.z);

        if (!isControlled && konohaIsDancing && distK < 1.32 * worldScale && c.vortexImmuneTimer <= 0 && c.state !== 'vortex_caught') {
          c.state = 'vortex_caught';
          c.stateTimer = 2.5;
          c.vortexImmuneTimer = 4.5;
          c.subPhase = kinIdx % 2;
          c.subTimer = 0;
          if (c.subPhase === 1) {
            const angOut = Math.atan2(c.pos.z - konohaPos.z, c.pos.x - konohaPos.x);
            c.vel.set(Math.cos(angOut) * 2.2 * speedScale, Math.sin(angOut) * 2.2 * speedScale);
            c.isJumping = true;
            c.jumpVel = 2.1 * Math.sqrt(worldScale);
          }
        }

        if (isControlled && playerInput) {
          const topSpd = (playerInput.running ? 2.25 : 1.35) * speedScale;
          targetVx = playerInput.moveX * topSpd;
          targetVz = playerInput.moveZ * topSpd;
          accelRate = playerInput.hasInput ? 11.0 : 8.5;
          if (playerInput.jumpPressed && !c.isJumping) {
            c.isJumping = true;
            c.jumpVel = 3.85;
            audioEvents.controlledJustJumped = true;
          }
        } else {
          c.stateTimer -= dt;
          if (c.state === 'get_up') {
            targetVx = 0; targetVz = 0;
            if (c.stateTimer <= 0) {
              c.state = c.queuedState || 'wander';
              c.stateTimer = c.queuedTimer || 3.0;
            }
          } else if (c.state === 'vortex_caught') {
            if (c.subPhase === 0) {
              skipGravity = konohaIsDancing;
              if (skipGravity) {
                c.orbitAng += dt * 4.8;
                const rCone = (0.25 + 0.45 * Math.min(1, c.jumpY / Math.max(0.2, worldScale))) * worldScale;
                const tx = konohaPos.x + Math.cos(c.orbitAng) * rCone;
                const tz = konohaPos.z + Math.sin(c.orbitAng) * rCone;
                targetVx = (tx - c.pos.x) * 7.5;
                targetVz = (tz - c.pos.z) * 7.5;
                c.jumpY = THREE.MathUtils.lerp(c.jumpY, (0.85 + (kinIdx % 3) * 0.20) * worldScale, Math.min(1, dt * 4.0));
              }
              if (!konohaIsDancing) {
                skipGravity = false;
                const angOut = c.orbitAng + 0.5;
                c.vel.set(Math.cos(angOut) * 2.2 * speedScale, Math.sin(angOut) * 2.2 * speedScale);
                c.isJumping = true;
                c.jumpVel = 0.6;
                c.state = 'trip_fall';
                c.stateTimer = 1.8;
              }
            } else {
              skipGravity = false;
              c.subTimer += dt;
              if ((c.subTimer > 0.15 && !c.isJumping && c.jumpY <= 0.02) || !konohaIsDancing) {
                c.state = 'wander';
                c.stateTimer = 2.5;
              }
            }
          } else {
            if (c.stateTimer <= 0) {
              pickNextKinState(c, kinIdx, activeKin, hasArt);
            }

            if (c.state === 'wander') {
              c.orbitAng += dt * (0.62 + (kinIdx % 2) * 0.16) * c.orbitDir;
              const tx = konohaPos.x + Math.cos(c.orbitAng) * c.orbitRad;
              const tz = konohaPos.z + Math.sin(c.orbitAng) * c.orbitRad;
              const dx = tx - c.pos.x;
              const dz = tz - c.pos.z;
              const dl = Math.hypot(dx, dz) || 1;
              targetVx = (dx / dl) * Math.min(1.05 * speedScale, dl * 1.8);
              targetVz = (dz / dl) * Math.min(1.05 * speedScale, dl * 1.8);
            } else if (c.state === 'chase') {
              const target = leafkin[c.chaserTargetIdx >= 0 ? c.chaserTargetIdx : 0];
              if (target && target.active) {
                const dx = target.pos.x - c.pos.x;
                const dz = target.pos.z - c.pos.z;
                const d = Math.hypot(dx, dz) || 1;
                targetVx = (dx / d) * 1.65 * speedScale;
                targetVz = (dz / d) * 1.65 * speedScale;
                if (Math.random() < dt * 0.22 && !c.isJumping) {
                  c.state = 'trip_fall';
                  c.stateTimer = 2.8;
                  for (const mate of activeKin) {
                    if (mate !== c && !PRONE_STATES.has(mate.state) && mate.state !== 'get_up') {
                      mate.state = 'help_up';
                      mate.helperTargetIdx = kinIdx;
                      mate.stateTimer = 3.2;
                      break;
                    }
                  }
                } else if (d < 0.45 * worldScale && !c.isJumping) {
                  c.isJumping = true;
                  c.jumpVel = 2.6;
                  c.chaserTargetIdx = (c.chaserTargetIdx + 1) % Math.max(1, activeKin.length);
                }
              }
            } else if (c.state === 'chase_butterfly') {
              const bf = activeButterflies[kinIdx % Math.max(1, activeButterflies.length)];
              if (bf) {
                const dx = bf.pos.x - c.pos.x;
                const dz = bf.pos.z - c.pos.z;
                const d = Math.hypot(dx, dz) || 1;
                targetVx = (dx / d) * 1.65 * speedScale;
                targetVz = (dz / d) * 1.65 * speedScale;
                if (d < 0.65 * worldScale && !c.isJumping && Math.random() < dt * 2.4) {
                  c.isJumping = true;
                  c.jumpVel = 3.2;
                }
              } else {
                c.state = 'wander';
              }
            } else if (c.state === 'pickup_leaf') {
              if (c.subPhase === 0) {
                const tx = konohaPos.x + c.targetPos.x;
                const tz = konohaPos.z + c.targetPos.y;
                const dx = tx - c.pos.x;
                const dz = tz - c.pos.z;
                const d = Math.hypot(dx, dz) || 1;
                if (d > 0.22 * worldScale) {
                  targetVx = (dx / d) * 1.25 * speedScale;
                  targetVz = (dz / d) * 1.25 * speedScale;
                } else {
                  c.subPhase = 1;
                  c.subTimer = 0.65;
                }
              } else if (c.subPhase === 1) {
                c.subTimer -= dt;
                if (c.subTimer <= 0) {
                  c.subPhase = 2;
                  if (c.rig.heldLeaf) c.rig.heldLeaf.visible = true;
                }
              } else {
                const tx = konohaPos.x + Math.cos(c.orbitAng) * 1.1 * worldScale;
                const tz = konohaPos.z + Math.sin(c.orbitAng) * 1.1 * worldScale;
                const dx = tx - c.pos.x;
                const dz = tz - c.pos.z;
                const d = Math.hypot(dx, dz) || 1;
                if (d > 0.20 * worldScale) {
                  targetVx = (dx / d) * 1.20 * speedScale;
                  targetVz = (dz / d) * 1.20 * speedScale;
                }
              }
            } else if (c.state === 'climb_konoha') {
              const moundH = getMoundHeightAt ? getMoundHeightAt(distK) : 0;
              if (moundH < 0.12 * worldScale || konohaIsDancing) {
                c.state = 'wander';
                c.stateTimer = 2.0;
              } else if (distK > 0.28 * worldScale) {
                const dx = konohaPos.x - c.pos.x;
                const dz = konohaPos.z - c.pos.z;
                targetVx = (dx / distK) * 1.40 * speedScale;
                targetVz = (dz / distK) * 1.40 * speedScale;
                if (distK < 0.85 * worldScale && !c.isJumping) {
                  c.isJumping = true;
                  c.jumpVel = 3.0;
                }
              } else {
                skipGravity = true;
                c.isJumping = false;
                c.jumpVel = 0;
                c.jumpY = THREE.MathUtils.lerp(c.jumpY, moundH, Math.min(1, dt * 10));
              }
            } else if (c.state === 'climb_art') {
              if (!hasArt) {
                if (c.jumpY > 0.25 * worldScale) {
                  c.isJumping = true;
                  c.state = 'trip_fall';
                  c.stateTimer = 2.0;
                } else {
                  c.state = 'wander';
                }
              } else {
                const basePt = artAngleToWorld(artInfo, c.climbAng, 1.0, _artPt);
                if (c.subPhase === 0) {
                  const dx = artInfo.centerX - c.pos.x;
                  const dz = artInfo.centerZ - c.pos.z;
                  const d = Math.hypot(dx, dz) || 1;
                  if (d > 0.42 * worldScale) {
                    targetVx = (dx / d) * 1.45 * speedScale;
                    targetVz = (dz / d) * 1.45 * speedScale;
                  } else {
                    c.subPhase = 1;
                    c.subTimer = 0;
                    if (pokeIdleArt) {
                      pokeIdleArt(artInfo.centerX, artInfo.centerY - artInfo.radius, artInfo.centerZ, 0.9);
                      audioEvents.artPoked = true;
                    }
                    if (trails) {
                      for (let k = 0; k < 3; k++) {
                        trails.spawnLeaf(
                          artInfo.centerX + (Math.random() - 0.5) * 0.22 * worldScale,
                          artInfo.centerY - artInfo.radius * 0.8,
                          artInfo.centerZ,
                          (Math.random() - 0.5) * 0.45,
                          -0.2,
                          (Math.random() - 0.5) * 0.45,
                          leafLight,
                          0.34 * worldScale,
                        );
                      }
                    }
                  }
                } else {
                  skipGravity = true;
                  c.isJumping = false;
                  accelRate = 12.0;
                  c.subTimer += dt;

                  if (c.climbSubMode === 1) {
                    const cycle = c.subTimer % 1.1;
                    c.climbAng = -Math.PI * 0.5 + Math.sin(Math.min(Math.PI, (cycle / 0.85) * Math.PI)) * 0.32;
                    if (c.subTimer > 3.3) { c.state = 'wander'; c.stateTimer = 2.2; }
                  } else if (c.climbSubMode === 2) {
                    if (c.subTimer < 1.2) c.climbAng = Math.min(-0.1, c.climbAng + dt * 0.95);
                    else if (c.subTimer < 2.3) c.climbAng = -0.25 + Math.sin(c.subTimer * 8.0) * 0.05;
                    else if (c.subTimer < 3.6) c.climbAng = Math.min(Math.PI * 0.46, c.climbAng + dt * 1.3);
                  } else if (c.climbSubMode === 3) {
                    if (c.subTimer < 1.5) {
                      c.climbAng = Math.min(Math.PI * 0.46, c.climbAng + dt * 1.9);
                    } else {
                      if (collapseIdleArt) collapseIdleArt();
                      audioEvents.artPoked = true;
                      if (trails) {
                        for (let k = 0; k < 6; k++) {
                          trails.spawnLeaf(
                            c.pos.x, c.groundY + c.jumpY + 0.15 * worldScale, c.pos.z,
                            (Math.random() - 0.5) * 1.0, 0.2, (Math.random() - 0.5) * 1.0,
                            leafLight, 0.38 * worldScale,
                          );
                        }
                      }
                      skipGravity = false;
                      c.isJumping = true;
                      c.jumpVel = 0.8;
                      c.state = 'trip_fall';
                      c.stateTimer = 2.4;
                    }
                  } else if (c.climbSubMode === 4) {
                    if (c.subTimer < 0.8) {
                      c.climbAng = Math.min(-0.1, c.climbAng + dt * 1.1);
                      if (artInfo.canSpin && kickArtRingSpin && c.subTimer > 0.55) kickArtRingSpin(1);
                    } else if (c.subTimer < 2.6) {
                      const spinV = artInfo.canSpin ? (artInfo.ringSpinVel || 1.45) : 1.35;
                      c.climbAng -= spinV * dt;
                      if (c.pokeCooldown <= 0 && pokeIdleArt) {
                        c.pokeCooldown = 0.25;
                        pokeIdleArt(basePt.x, basePt.y, basePt.z, 0.55);
                      }
                    } else {
                      skipGravity = false;
                      c.isJumping = true;
                      c.jumpVel = 1.6;
                      c.vel.set(Math.sin(c.climbAng) * 2.0 * speedScale, Math.cos(c.climbAng) * 2.0 * speedScale);
                      c.state = 'trip_fall';
                      c.stateTimer = 2.2;
                    }
                  } else {
                    c.climbAng = Math.min(Math.PI * 0.48, c.climbAng + dt * 1.35);
                    if (c.pokeCooldown <= 0 && c.climbAng < 0.8 && pokeIdleArt) {
                      c.pokeCooldown = 0.35;
                      pokeIdleArt(basePt.x, basePt.y, basePt.z, 0.45);
                    }
                  }

                  if (skipGravity) {
                    const pt = artAngleToWorld(artInfo, c.climbAng, 1.0, _artPt);
                    targetVx = (pt.x - c.pos.x) * 10.0;
                    targetVz = (pt.z - c.pos.z) * 10.0;
                    const relY = pt.y - c.groundY - 0.14 * worldScale;
                    c.jumpY = THREE.MathUtils.lerp(c.jumpY, Math.max(0.05 * worldScale, relY), Math.min(1, dt * 11.0));
                  }
                }
              }
            } else if (c.state === 'help_up') {
              const fallen = leafkin[c.helperTargetIdx >= 0 ? c.helperTargetIdx : 0];
              if (fallen && fallen.active && fallen.state === 'trip_fall') {
                const dx = fallen.pos.x - c.pos.x;
                const dz = fallen.pos.z - c.pos.z;
                const d = Math.hypot(dx, dz) || 1;
                if (d > 0.36 * worldScale) {
                  targetVx = (dx / d) * 1.55 * speedScale;
                  targetVz = (dz / d) * 1.55 * speedScale;
                } else {
                  transitionKinState(fallen, 'hop', 1.8);
                  c.state = 'hop';
                  c.stateTimer = 1.6;
                }
              } else {
                c.state = 'wander';
              }
            } else if (c.state === 'hop') {
              c.orbitAng += dt * 0.55 * c.orbitDir;
              const rHop = (1.1 + kinIdx * 0.16) * worldScale;
              const tx = konohaPos.x + Math.cos(c.orbitAng) * rHop;
              const tz = konohaPos.z + Math.sin(c.orbitAng) * rHop;
              targetVx = (tx - c.pos.x) * 1.4;
              targetVz = (tz - c.pos.z) * 1.4;
              if (!c.isJumping) {
                c.isJumping = true;
                c.jumpVel = 2.7 + Math.random() * 0.5;
              }
            }

            if (c.state !== 'climb_konoha' && c.state !== 'climb_art' && c.state !== 'vortex_caught') {
              const kx = c.pos.x - konohaPos.x;
              const kz = c.pos.z - konohaPos.z;
              const kd = Math.hypot(kx, kz);
              const pushR = 0.62 * worldScale;
              if (kd > 0.001 && kd < pushR) {
                const push = (pushR - kd) / pushR;
                targetVx += (kx / kd) * push * 0.95 * speedScale;
                targetVz += (kz / kd) * push * 0.95 * speedScale;
              }
            }
          }
        }
      }

      // Smooth horizontal velocity & natural mound wade
      const dK = Math.hypot(c.pos.x - konohaPos.x, c.pos.z - konohaPos.z);
      let wadeProx = 0;
      if (isControlled) {
        const proxXZ = 1.0 - THREE.MathUtils.smoothstep(dK, 0.16 * worldScale, 0.92 * worldScale);
        const proxY = 1.0 - THREE.MathUtils.smoothstep(c.jumpY, 0.22 * worldScale, 0.78 * worldScale);
        wadeProx = proxXZ * proxY;
        if (c.kind === 'leafkin' && wadeProx > 0.001) {
          const cushion = 1.0 - 0.08 * wadeProx * wadeProx;
          targetVx *= cushion;
          targetVz *= cushion;
        }
      }

      const blend = 1 - Math.exp(-dt * accelRate);
      c.vel.x += (targetVx - c.vel.x) * blend;
      c.vel.y += (targetVz - c.vel.y) * blend;

      const preSpd = Math.hypot(c.vel.x, c.vel.y);
      if (isControlled && trails && wadeProx > 0.30 && preSpd > 0.95 && c.ramBurstCooldown <= 0) {
        c.ramBurstCooldown = 0.36;
        const pX = -c.vel.y / preSpd;
        const pZ = c.vel.x / preSpd;
        const sgn = Math.random() < 0.5 ? -1 : 1;
        const trailHex = `#${c.matA.uniforms.uLight.value.getHexString()}`;
        trails.spawnLeaf(
          c.pos.x + pX * sgn * 0.14 * worldScale,
          c.groundY + 0.16 * worldScale,
          c.pos.z + pZ * sgn * 0.14 * worldScale,
          pX * sgn * 0.42 + c.vel.x * 0.18,
          0.32 + Math.random() * 0.18,
          pZ * sgn * 0.42 + c.vel.y * 0.18,
          trailHex,
          0.36 * worldScale,
        );
      }

      // Ground obstacle & water avoidance for walking leafkin (airborne jumps or flyers pass freely)
      const prevX = c.pos.x;
      const prevZ = c.pos.z;
      const nextX = prevX + c.vel.x * dt;
      const nextZ = prevZ + c.vel.y * dt;
      if (c.kind === 'leafkin' && !skipGravity && c.jumpY < 0.08 * worldScale && (canPass || surfaceAt)) {
        if (isWalkable(nextX, nextZ)) {
          c.pos.x = nextX;
          c.pos.z = nextZ;
        } else if (!isWalkable(prevX, prevZ)) {
          // If somehow spawned/landed on blocked edge, allow steps that move toward Konoha or increase distance from water
          const prevDK = Math.hypot(prevX - konohaPos.x, prevZ - konohaPos.z);
          const nextDK = Math.hypot(nextX - konohaPos.x, nextZ - konohaPos.z);
          if (nextDK < prevDK) {
            c.pos.x = nextX;
            c.pos.z = nextZ;
          }
        } else if (isWalkable(nextX, prevZ)) {
          c.pos.x = nextX;
          c.vel.y *= 0.25;
        } else if (isWalkable(prevX, nextZ)) {
          c.pos.z = nextZ;
          c.vel.x *= 0.25;
        } else {
          c.vel.x *= 0.25;
          c.vel.y *= 0.25;
        }
      } else {
        c.pos.x = nextX;
        c.pos.z = nextZ;
      }

      // Soft leash centered on Konoha's position to keep WFC world stable
      const offX = c.pos.x - konohaPos.x;
      const offZ = c.pos.z - konohaPos.z;
      const offR = Math.hypot(offX, offZ);
      if (offR > maxRoamRadius) {
        const s = maxRoamRadius / offR;
        c.pos.x = konohaPos.x + offX * s;
        c.pos.z = konohaPos.z + offZ * s;
      }

      if (groundAt) {
        const gy = groundAt(c.pos.x, c.pos.z) || 0;
        c.groundY += (gy - c.groundY) * (1 - Math.exp(-dt * 12.0));
      } else {
        c.groundY = 0;
      }

      const spd = Math.hypot(c.vel.x, c.vel.y);
      if (!skipGravity && c.kind === 'leafkin') {
        if (c.isJumping || c.jumpY > 0.004) {
          const prevVy = c.jumpVel;
          c.jumpY += c.jumpVel * dt;
          c.jumpVel -= 12.5 * dt;
          if (c.jumpY <= 0) {
            c.jumpY = 0;
            c.jumpVel = 0;
            c.isJumping = false;
            c.justLandedImpulse = Math.min(1.5, Math.abs(prevVy) / 3.4);
            c.squashVel -= Math.min(0.28, Math.abs(prevVy) * 0.05) * 18.0;
            if (isControlled && Math.abs(prevVy) > 1.5) audioEvents.controlledJustLanded = true;
            if (trails && Math.abs(prevVy) > 2.4) {
              const landHex = `#${c.matA.uniforms.uLight.value.getHexString()}`;
              trails.spawnLeaf(
                c.pos.x, c.groundY + 0.08 * worldScale, c.pos.z,
                (Math.random() - 0.5) * 0.6, 0.35, (Math.random() - 0.5) * 0.6,
                landHex, 0.40 * worldScale,
              );
            }
          }
        }
      }

      const dKonohaNow = Math.hypot(c.pos.x - konohaPos.x, c.pos.z - konohaPos.z);
      if (isControlled && dKonohaNow < 1.5 * worldScale) {
        colliders.push({
          x: c.pos.x,
          y: c.groundY + c.jumpY,
          z: c.pos.z,
          vx: c.vel.x,
          vz: c.vel.y,
          radius: (c.kind === 'leafkin' ? 0.22 : 0.26) * worldScale,
          height: (c.kind === 'leafkin' ? 0.42 : 0.22) * worldScale,
          landImpulse: c.justLandedImpulse,
          isAirborne: c.kind !== 'leafkin',
          strength: 1.0,
        });
        if (dKonohaNow < 0.85 * worldScale && (spd > 0.25 || c.justLandedImpulse > 0.2)) {
          audioEvents.wadePeak = Math.max(audioEvents.wadePeak, Math.min(1, spd * 0.6 + c.justLandedImpulse * 0.8));
        }
      } else if (!isControlled && c.kind === 'leafkin' && dKonohaNow < 0.95 * worldScale && aiColliderCount < 3 && c.state !== 'climb_konoha' && c.state !== 'vortex_caught') {
        colliders.push({
          x: c.pos.x,
          y: c.groundY + c.jumpY,
          z: c.pos.z,
          vx: c.vel.x,
          vz: c.vel.y,
          radius: 0.14 * worldScale,
          height: 0.40 * worldScale,
          landImpulse: c.justLandedImpulse * 0.28,
          isAirborne: false,
          strength: 0.28,
        });
        aiColliderCount++;
        if (dKonohaNow < 0.72 * worldScale && (spd > 0.35 || c.justLandedImpulse > 0.3)) {
          audioEvents.wadePeak = Math.max(audioEvents.wadePeak, 0.38);
        }
      }

      const stretchTarget = c.isJumping ? 1 + Math.max(-0.14, Math.min(0.24, c.jumpVel * 0.045)) : 1.0;
      c.squashVel += (140 * (stretchTarget - c.squash) - 13 * c.squashVel) * dt;
      c.squash = Math.max(0.68, Math.min(1.30, c.squash + c.squashVel * dt));
      const invS = 1 / Math.sqrt(c.squash);
      c.tiltGroup.scale.set(c.baseScale * invS, c.baseScale * c.squash, c.baseScale * invS);

      if (spd > 0.12 && c.state !== 'climb_art') {
        const wantYaw = Math.atan2(c.vel.x, c.vel.y);
        const diff = Math.atan2(Math.sin(wantYaw - c.yaw), Math.cos(wantYaw - c.yaw));
        c.yaw += diff * (1 - Math.exp(-dt * 10.0));
      } else if (c.state === 'climb_art' && hasArt) {
        c.yaw = artInfo.yaw;
      }

      c.root.position.set(c.pos.x, c.groundY + c.jumpY, c.pos.z);
      c.root.rotation.y = c.yaw;

      // ---- 2. Stride-Synchronized Rig Animation ----
      const spdNorm = Math.min(1, spd / Math.max(0.2, 1.5 * speedScale));
      c.walkPhase += dt * (2.2 + spd * 6.8);

      if (c.kind === 'butterfly') {
        const flap = Math.sin(simTime * 15.0 + ci * 2.0) * 1.05;
        c.rig.wingL.rotation.z = flap;
        c.rig.wingR.rotation.z = -flap;
        c.tiltGroup.rotation.x = spdNorm * 0.20;
      } else if (c.kind === 'bird') {
        const flap = Math.sin(simTime * 11.0 + ci * 1.7) * 0.78;
        c.rig.wingL.rotation.z = flap;
        c.rig.wingR.rotation.z = -flap;
        c.tiltGroup.rotation.x = -c.jumpVel * 0.08 + spdNorm * 0.14;
      } else {
        const { headGroup, sproutPivot, eyeL, eyeR, armL, armR, legL, legR } = c.rig;
        const tp = c.tPose;
        tp.bodyY = 0; tp.bodyRotX = 0; tp.bodyRotZ = 0;
        tp.tiltX = 0; tp.tiltZ = 0;
        tp.headX = 0; tp.headY = 0; tp.headZ = 0;
        tp.armLX = 0; tp.armLZ = -0.18; tp.armRX = 0; tp.armRZ = 0.18;
        tp.legLX = 0; tp.legLZ = 0; tp.legRX = 0; tp.legRZ = 0;

        let poseBlendRate = 10.5;
        if (c.state === 'get_up' && !isControlled) {
          poseBlendRate = 5.5;
          tp.bodyY = -0.02; tp.bodyRotX = 0.25;
          tp.armLX = -0.8; tp.armRX = -0.8; tp.armLZ = -0.35; tp.armRZ = 0.35;
          tp.legLX = -0.35; tp.legRX = 0.25;
        } else if (c.state === 'vortex_caught' && !isControlled) {
          poseBlendRate = 14.0;
          tp.bodyRotZ = Math.sin(simTime * 16.0) * 0.5;
          tp.armLZ = -1.6; tp.armRZ = 1.6;
          tp.legLX = Math.sin(simTime * 18.0) * 0.6;
          tp.legRX = -Math.sin(simTime * 18.0) * 0.6;
        } else if (c.state === 'trip_fall' && !isControlled) {
          poseBlendRate = 7.5;
          tp.bodyRotX = Math.PI * 0.44; tp.bodyY = 0.065;
          const wig = Math.sin(simTime * 12.0 + ci) * 0.42;
          tp.legLX = wig; tp.legRX = -wig;
          tp.armLZ = -0.9 + wig * 0.35; tp.armRZ = 0.9 - wig * 0.35;
        } else if (c.state === 'tantrum' && !isControlled) {
          poseBlendRate = 8.5;
          tp.bodyRotX = -Math.PI * 0.38; tp.bodyY = 0.075;
          const kick = Math.sin(simTime * 16.0 + ci);
          tp.legLX = -0.6 + kick * 0.52; tp.legRX = -0.6 - kick * 0.52;
          tp.armLZ = -0.9 + kick * 0.45; tp.armRZ = 0.9 + kick * 0.45;
          tp.headY = Math.sin(simTime * 14.0) * 0.38;
        } else if (c.state === 'rest' && !isControlled && spdNorm < 0.2) {
          poseBlendRate = 5.5;
          tp.bodyY = -0.095;
          tp.legLX = -Math.PI * 0.48; tp.legRX = -Math.PI * 0.48;
          tp.legLZ = -0.15; tp.legRZ = 0.15;
          tp.armLZ = -0.22; tp.armRZ = 0.78 + Math.sin(simTime * 4.2 + ci) * 0.30;
          tp.headZ = Math.sin(simTime * 1.8 + ci) * 0.12;
        } else if (c.state === 'hiphop' && !isControlled) {
          const beat = simTime * 9.5 + ci;
          const pop = Math.abs(Math.sin(beat));
          tp.bodyY = -pop * 0.045;
          c.root.rotation.y += (Math.sin(simTime * 2.2) > 0.65) ? (simTime * 7.5) : Math.sin(beat * 0.5) * 0.32;
          tp.tiltZ = Math.sin(beat * 0.5) * 0.22;
          tp.armLZ = -1.1 + Math.sin(beat) * 0.45; tp.armRZ = 1.1 + Math.cos(beat) * 0.45;
          tp.armLX = Math.sin(beat) * 0.48; tp.armRX = -Math.sin(beat) * 0.48;
          tp.legLX = Math.sin(beat * 0.5) * 0.42; tp.legRX = -Math.sin(beat * 0.5) * 0.42;
          tp.headX = pop * 0.26;
        } else if (c.state === 'pickup_leaf' && c.subPhase === 1) {
          poseBlendRate = 8.0;
          tp.bodyY = -0.05; tp.bodyRotX = 0.55;
          tp.armRX = -0.95; tp.armLX = -0.4;
        } else if (c.state === 'climb_art' && c.subPhase > 0) {
          const kick = Math.sin(simTime * 16.0);
          if (c.climbSubMode === 1 || (c.climbSubMode === 2 && c.subTimer >= 1.2 && c.subTimer < 2.3)) {
            tp.armLX = -2.2; tp.armRX = -2.2;
            tp.legLX = -0.3 + kick * 0.65; tp.legRX = -0.3 - kick * 0.65;
          } else {
            tp.armLX = -1.4 + Math.sin(simTime * 7.0) * 0.3;
            tp.armRX = -1.4 - Math.sin(simTime * 7.0) * 0.3;
            tp.legLX = Math.sin(simTime * 7.0) * 0.45;
            tp.legRX = -Math.sin(simTime * 7.0) * 0.45;
          }
        } else if (c.isJumping) {
          tp.legLX = -0.35; tp.legRX = 0.25;
          tp.armLZ = -1.05; tp.armRZ = 1.05;
        } else {
          const stride = Math.sin(c.walkPhase) * spdNorm;
          tp.bodyY = Math.abs(stride) * 0.036;
          tp.tiltX = spdNorm * 0.22;
          tp.legLX = stride * 0.85;
          tp.legRX = -stride * 0.85;
          const reach = c.state === 'chase' || c.state === 'chase_butterfly' ? -0.55 : 0;
          tp.armLX = -stride * 0.78 + reach;
          tp.armRX = c.state === 'pickup_leaf' && c.subPhase === 2 ? -1.1 : stride * 0.78 + reach;
          tp.armLZ = -0.18 - spdNorm * 0.16;
          tp.armRZ = 0.18 + spdNorm * 0.16;
          tp.headZ = Math.sin(c.walkPhase * 0.5) * 0.08 * spdNorm;
        }

        const pEase = 1 - Math.exp(-dt * poseBlendRate);
        const p = c.pose;
        for (const k in p) p[k] += (tp[k] - p[k]) * pEase;

        c.bodyPivot.position.y = p.bodyY;
        c.bodyPivot.rotation.set(p.bodyRotX, 0, p.bodyRotZ);
        c.tiltGroup.rotation.set(p.tiltX, 0, p.tiltZ);
        headGroup.rotation.set(p.headX, p.headY, p.headZ);
        armL.rotation.set(p.armLX, 0, p.armLZ);
        armR.rotation.set(p.armRX, 0, p.armRZ);
        legL.rotation.set(p.legLX, 0, p.legLZ);
        legR.rotation.set(p.legRX, 0, p.legRZ);

        sproutPivot.rotation.x = -spdNorm * 0.32 + Math.sin(simTime * 6.0 + ci) * 0.14;
        sproutPivot.rotation.z = Math.cos(simTime * 5.0 + ci) * 0.12;
        c.blinkTimer -= dt;
        if (c.blinkTimer <= 0) c.blinkTimer = 2.0 + Math.random() * 2.2;
        const blink = c.blinkTimer < 0.14 ? 0.12 : 1.0;
        eyeL.scale.y = blink;
        eyeR.scale.y = blink;
      }

      if (isControlled && spd > 1.3 && c.kind !== 'butterfly' && trails) {
        c.shedTimer -= dt;
        if (c.shedTimer <= 0) {
          c.shedTimer = 0.34 + Math.random() * 0.15;
          trails.spawnLeaf(
            c.pos.x, c.groundY + Math.max(0.08 * worldScale, c.jumpY + 0.06 * worldScale), c.pos.z,
            -c.vel.x * 0.2 + (Math.random() - 0.5) * 0.32, 0.32, -c.vel.y * 0.2 + (Math.random() - 0.5) * 0.32,
            leafMid, 0.36 * worldScale,
          );
        }
      }
    }

    if (setLeafColliders) {
      setLeafColliders(colliders);
    } else if (updateMoundWade) {
      if (colliders.length > 0) {
        const c0 = colliders[0];
        updateMoundWade(c0.x, c0.z, c0.vx, c0.vz, c0.radius * 2.0, 0.85);
      } else {
        updateMoundWade(0, 0, 0, 0, 0.46 * worldScale, 0);
      }
    } else if (triggerMoundScatter && colliders.length > 0) {
      const c0 = colliders[0];
      triggerMoundScatter(c0.x, c0.z, c0.vx, c0.vz, 0.85);
    }

    if (!anyAlive) systemActive = false;
  }

  let warmupSaved = null;
  function prepareWarmup(on) {
    if (on) {
      if (warmupSaved) return;
      const targets = [selectRing, leafkin[0]?.root, butterflies[0]?.root, birds[0]?.root].filter(Boolean);
      warmupSaved = targets.map((m) => [m, m.visible]);
      for (const m of targets) m.visible = true;
    } else if (warmupSaved) {
      for (const [m, vis] of warmupSaved) m.visible = vis;
      warmupSaved = null;
    }
  }

  function setCastShadow(v) {
    shadowsEnabled = !!v;
    for (const c of allCreatures) {
      c.bodyPivot.traverse((obj) => {
        if (obj.isMesh) obj.castShadow = shadowsEnabled;
      });
    }
  }

  function consumeAudioEvents() {
    const out = {
      justSpawned: audioEvents.justSpawned,
      justDissolved: audioEvents.justDissolved,
      wadePeak: audioEvents.wadePeak,
      controlledJustJumped: audioEvents.controlledJustJumped,
      controlledJustLanded: audioEvents.controlledJustLanded,
      artPoked: audioEvents.artPoked,
    };
    audioEvents.justSpawned = false;
    audioEvents.justDissolved = false;
    audioEvents.wadePeak = 0;
    audioEvents.controlledJustJumped = false;
    audioEvents.controlledJustLanded = false;
    audioEvents.artPoked = false;
    return out;
  }

  return {
    spawn,
    forceReleaseAllPending,
    dissolveAll,
    setKinBehavior,
    update,
    setCastShadow,
    prepareWarmup,
    consumeAudioEvents,
    isActive: () => systemActive && allCreatures.some((c) => c.active),
    getActiveCreatures,
    getBorrowedLeafCount,
    getSelectionRingState: () => ({ visible: selectRing.visible, alpha: ringAlpha, movedSinceSelect }),
    getKinCount: () => leafkin.filter((k) => k.active && !k.dissolving).length,
    getControlledTargetPos(id, out) {
      const c = allCreatures.find((x) => x.id === id && x.active && !x.dissolving);
      if (!c) return null;
      return out.set(c.pos.x, c.groundY + c.jumpY, c.pos.z);
    },
    getStateSummary() {
      return getActiveCreatures().map((c) => ({
        id: c.id,
        kind: c.kind,
        name: c.name,
        state: c.state,
        forming: c.forming,
        dissolving: c.dissolving,
        mainColorHex: c.mainColorHex,
        x: c.pos.x,
        y: c.groundY + c.jumpY,
        z: c.pos.z,
      }));
    },
    dispose() {
      for (const g of allGeos) g.dispose();
      leafkinDepthMat.dispose();
      scene.remove(selectRing);
      selectRingMat.dispose();
      for (const c of allCreatures) {
        scene.remove(c.root);
        scene.remove(c.contactShadow);
        c.contactShadowMat.dispose();
        c.matA.dispose();
        c.matB.dispose();
        c.matC.dispose();
        c.darkMat.dispose();
      }
    },
  };
}
