// High-craft 3D Biome-Contrasting Sprout Click-to-Move Marker.
// Each biome spawns a contrasting sculpted 3D sprout (stem, curved veined leaves, bud, basal ground accents,
// and for Heartland's Crystal Ice Sprout a translucent faceted 3D ice shell) with a bespoke shatter/dissolve animation.
import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { state } from '../core/state.js';

const SHARD_COUNT = 24;
const TWO_PI = Math.PI * 2;

const BIOME_THEMES = {
  // Heartland (green/gold meadow) -> Crystal Ice Sprout (icy cyan mint inside a translucent faceted ice shell)
  heartland: {
    id: 'ice',
    stemColor: '#7be3d8',
    leafBase: '#5cc8c4',
    leafTip: '#e6fbff',
    leafEmissive: '#3ba8be',
    budColor: '#ffffff',
    budEmissive: '#9beeff',
    ringColor: '#a6ecff',
    accentColor: '#bfefff',
    hasIceShell: true,
    shatterMode: 'ice',
    shardColors: ['#d8f6ff', '#8be0ff', '#ffffff', '#64c2e8'],
    opacity: 0.94,
    roughness: 0.16,
  },
  // Snow (white/blue tundra) -> Vibrant Emerald Spring Sprout
  snow: {
    id: 'emerald',
    stemColor: '#2c8a36',
    leafBase: '#33a83c',
    leafTip: '#c8ff6e',
    leafEmissive: '#225e1e',
    budColor: '#e8ff85',
    budEmissive: '#88e048',
    ringColor: '#7ee65a',
    accentColor: '#48b84c',
    hasIceShell: false,
    shatterMode: 'leaf',
    shardColors: ['#88ef58', '#3eb444', '#d8ff7a', '#f2e878'],
    opacity: 1.0,
    roughness: 0.34,
  },
  // Desert (warm sand) -> Aqua Dewdrop Sprout
  desert: {
    id: 'aqua',
    stemColor: '#1a9fb8',
    leafBase: '#20b6cf',
    leafTip: '#c4fbff',
    leafEmissive: '#1e7c9c',
    budColor: '#e0fdff',
    budEmissive: '#58e2ff',
    ringColor: '#66e4ff',
    accentColor: '#84f0ff',
    hasIceShell: false,
    hasDewdrops: true,
    shatterMode: 'water',
    shardColors: ['#8cf2ff', '#32c8e8', '#d4fcff', '#5ee0f5'],
    opacity: 0.88,
    roughness: 0.08,
  },
  // Blossom (pastel pink/spring green) -> Moonlit Indigo Crystal Sprout
  blossom: {
    id: 'indigo',
    stemColor: '#372980',
    leafBase: '#4532a8',
    leafTip: '#b8a8ff',
    leafEmissive: '#2a1d6e',
    budColor: '#f5e8ff',
    budEmissive: '#a48cff',
    ringColor: '#9c86ff',
    accentColor: '#6952d6',
    hasIceShell: false,
    hasCrystalAccents: true,
    shatterMode: 'crystal',
    shardColors: ['#846dff', '#4c38b8', '#dcd2ff', '#ffe8a8'],
    opacity: 0.96,
    roughness: 0.18,
  },
  // Pinewood (dark misty conifer) -> Sunlit Golden-Amber Sprout
  pinewood: {
    id: 'amber',
    stemColor: '#c95c16',
    leafBase: '#eb7a1e',
    leafTip: '#fff08a',
    leafEmissive: '#b8480c',
    budColor: '#fff6b8',
    budEmissive: '#ffaa38',
    ringColor: '#ffbe55',
    accentColor: '#ff962e',
    hasIceShell: false,
    shatterMode: 'ember',
    shardColors: ['#ffcf5c', '#ff8224', '#fff09c', '#ff5b1f'],
    opacity: 1.0,
    roughness: 0.28,
  },
};

/** Sculpted botanical 3D leaf with longitudinal arch, transverse cupping, raised central midrib & vertex colors. */
function buildSculptedLeafGeometry(length = 0.24, width = 0.11, colBaseHex = '#3a9c3a', colTipHex = '#b8ff78') {
  const segL = 10;
  const segW = 6;
  const cols = segW + 1;
  const rows = segL + 1;
  const vertCount = rows * cols;
  const pos = new Float32Array(vertCount * 3);
  const colors = new Float32Array(vertCount * 3);
  const cBase = new THREE.Color(colBaseHex);
  const cTip = new THREE.Color(colTipHex);
  const cMix = new THREE.Color();

  for (let i = 0; i <= segL; i++) {
    const u = i / segL; // 0 = stem base, 1 = tip
    // Botanical silhouette: narrow petiole, broad belly around 0.38, tapered acuminate tip
    const profile = Math.sin(Math.pow(u, 0.72) * Math.PI) * (1 - 0.18 * u);
    const halfW = (width * 0.5) * Math.max(0.02, profile);
    const archY = Math.sin(u * Math.PI * 0.85) * 0.055 - u * u * 0.032;
    const zPos = u * length;

    for (let j = 0; j <= segW; j++) {
      const v = (j / segW) * 2 - 1; // -1 .. +1 across width
      const av = Math.abs(v);
      // Cup upward along edges + crisp central midrib crease
      const cupY = av * av * 0.022 * profile;
      const midrib = Math.max(0, 1 - av * 3.2) * 0.011 * (1 - u * 0.7);
      const xPos = v * halfW;
      const yPos = archY + cupY - midrib;

      const idx = (i * cols + j) * 3;
      pos[idx] = xPos;
      pos[idx + 1] = yPos;
      pos[idx + 2] = zPos;

      // Color gradient from base -> tip, slightly lighter along midrib
      const tone = Math.min(1, u * 0.88 + (1 - av) * 0.16);
      cMix.copy(cBase).lerp(cTip, tone);
      colors[idx] = cMix.r;
      colors[idx + 1] = cMix.g;
      colors[idx + 2] = cMix.b;
    }
  }

  const indices = [];
  for (let i = 0; i < segL; i++) {
    for (let j = 0; j < segW; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Faceted crystal shard geometry for the ice shell & shatter bursts. */
function buildCrystalShardGeometry() {
  const geo = new THREE.ConeGeometry(0.028, 0.11, 5, 1);
  geo.translate(0, 0.03, 0);
  // Slightly elongate bottom tip into a double-terminated crystal prism
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) < 0.01) pos.setY(i, -0.045);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Build a faceted translucent ice shell wrapping around a sprout leaf or central spire. */
function buildIcePrismShellGeometry(radius = 0.085, height = 0.28) {
  const sides = 6;
  const pos = [];
  const topY = height;
  const midY = height * 0.56;
  const baseY = 0.0;

  // Ring points with slight crystal asymmetry
  const ring = (r, y, rotOff = 0) => {
    const pts = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * TWO_PI + rotOff;
      const rr = r * (i % 2 === 0 ? 1.0 : 0.86);
      pts.push([Math.cos(a) * rr, y, Math.sin(a) * rr]);
    }
    return pts;
  };

  const b = ring(radius * 0.72, baseY, 0);
  const m = ring(radius, midY, 0.22);
  const top = [0, topY, 0];
  const bot = [0, -0.02, 0];

  const pushTri = (p1, p2, p3) => {
    pos.push(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]);
  };

  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    pushTri(bot, b[j], b[i]);
    pushTri(b[i], b[j], m[i]);
    pushTri(m[i], b[j], m[j]);
    pushTri(m[i], m[j], top);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

export function createSproutMarker({ scene, getGroundY, getBiomeAt }) {
  const C = CONFIG.player;
  const fadeDuration = Math.max(0.25, C.markerFade || 0.9);

  const root = new THREE.Group();
  root.name = 'sprout-target-root';
  scene.add(root);

  // ---- Shared reusable geometries ----
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.014, 0.08, 0.008),
    new THREE.Vector3(-0.01, 0.165, -0.006),
    new THREE.Vector3(0.004, 0.235, 0.004),
  ]);
  const stemGeo = new THREE.TubeGeometry(stemCurve, 12, 0.015, 7, false);
  const budGeo = new THREE.OctahedronGeometry(0.032, 1);
  budGeo.scale(0.85, 1.45, 0.85);
  const ringGeo = new THREE.RingGeometry(0.11, 0.175, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const innerRingGeo = new THREE.RingGeometry(0.055, 0.085, 24);
  innerRingGeo.rotateX(-Math.PI / 2);
  const dropGeo = new THREE.SphereGeometry(0.018, 10, 10);
  const iceCoreShellGeo = buildIcePrismShellGeometry(0.11, 0.34);
  const iceLeafShellGeo = buildIcePrismShellGeometry(0.058, 0.21);
  const accentShardGeo = buildCrystalShardGeometry();

  // Pre-build theme-specific colored leaf geometries & materials (zero allocation on click)
  const themeAssets = {};
  for (const [biomeKey, th] of Object.entries(BIOME_THEMES)) {
    const leafGeoMain = buildSculptedLeafGeometry(0.24, 0.118, th.leafBase, th.leafTip);
    const leafGeoSub = buildSculptedLeafGeometry(0.185, 0.092, th.leafBase, th.leafTip);

    const stemMat = new THREE.MeshStandardMaterial({
      color: th.stemColor,
      emissive: th.leafEmissive,
      emissiveIntensity: 0.22,
      roughness: th.roughness,
      metalness: 0.05,
      transparent: true,
      opacity: th.opacity,
    });
    const leafMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      emissive: th.leafEmissive,
      emissiveIntensity: 0.28,
      roughness: th.roughness,
      metalness: 0.06,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: th.opacity,
    });
    const budMat = new THREE.MeshStandardMaterial({
      color: th.budColor,
      emissive: th.budEmissive,
      emissiveIntensity: 0.65,
      roughness: 0.18,
      transparent: true,
      opacity: th.opacity,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: th.ringColor,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: th.accentColor,
      emissive: th.leafEmissive,
      emissiveIntensity: 0.35,
      roughness: 0.15,
      metalness: 0.1,
      flatShading: true,
      transparent: true,
      opacity: th.id === 'ice' ? 0.72 : 0.88,
    });
    const iceShellMat = th.hasIceShell
      ? new THREE.MeshStandardMaterial({
          color: '#d8f6ff',
          emissive: '#58c8f5',
          emissiveIntensity: 0.38,
          roughness: 0.06,
          metalness: 0.14,
          flatShading: true,
          transparent: true,
          opacity: 0.44,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      : null;

    themeAssets[biomeKey] = {
      th,
      leafGeoMain,
      leafGeoSub,
      stemMat,
      leafMat,
      budMat,
      ringMat,
      accentMat,
      iceShellMat,
    };
  }

  // ---- Active Sprout Hierarchy ----
  const sproutGroup = new THREE.Group();
  sproutGroup.name = 'sprout-active';
  sproutGroup.visible = false;
  root.add(sproutGroup);

  const sproutRig = new THREE.Group();
  sproutGroup.add(sproutRig);

  const stemMesh = new THREE.Mesh(stemGeo, themeAssets.heartland.stemMat);
  stemMesh.castShadow = true;
  sproutRig.add(stemMesh);

  const leafA = new THREE.Mesh(themeAssets.heartland.leafGeoMain, themeAssets.heartland.leafMat);
  leafA.position.set(0.004, 0.175, 0.0);
  leafA.rotation.set(-0.42, 0.45, 0.18);
  leafA.castShadow = true;
  sproutRig.add(leafA);

  const leafB = new THREE.Mesh(themeAssets.heartland.leafGeoSub, themeAssets.heartland.leafMat);
  leafB.position.set(-0.004, 0.145, 0.0);
  leafB.rotation.set(-0.34, Math.PI + 0.62, -0.15);
  leafB.castShadow = true;
  sproutRig.add(leafB);

  const leafC = new THREE.Mesh(themeAssets.heartland.leafGeoSub, themeAssets.heartland.leafMat);
  leafC.position.set(0.0, 0.21, 0.0);
  leafC.rotation.set(-0.68, -1.25, 0.1);
  leafC.scale.setScalar(0.74);
  leafC.castShadow = true;
  sproutRig.add(leafC);

  const budMesh = new THREE.Mesh(budGeo, themeAssets.heartland.budMat);
  budMesh.position.set(0.004, 0.245, 0.004);
  sproutRig.add(budMesh);

  // Dewdrop beads (visible for Desert Aqua theme)
  const dewGroup = new THREE.Group();
  const dewA = new THREE.Mesh(dropGeo, themeAssets.desert.iceShellMat || themeAssets.desert.budMat);
  dewA.position.set(0.095, 0.24, 0.175);
  const dewB = new THREE.Mesh(dropGeo, themeAssets.desert.budMat);
  dewB.scale.setScalar(0.75);
  dewB.position.set(-0.085, 0.19, -0.12);
  dewGroup.add(dewA, dewB);
  sproutRig.add(dewGroup);

  // Translucent faceted Ice Shell wrapping the sprout (visible for Heartland Ice theme)
  const iceShellGroup = new THREE.Group();
  const iceCoreShell = new THREE.Mesh(iceCoreShellGeo, themeAssets.heartland.iceShellMat);
  iceCoreShell.position.set(0, 0.01, 0);
  const iceLeafShellA = new THREE.Mesh(iceLeafShellGeo, themeAssets.heartland.iceShellMat);
  iceLeafShellA.position.set(0.01, 0.15, 0.01);
  iceLeafShellA.rotation.set(1.08, 0.45, 0.0);
  const iceLeafShellB = new THREE.Mesh(iceLeafShellGeo, themeAssets.heartland.iceShellMat);
  iceLeafShellB.position.set(-0.01, 0.13, -0.01);
  iceLeafShellB.rotation.set(1.05, Math.PI + 0.62, 0.0);
  iceLeafShellB.scale.setScalar(0.84);
  iceShellGroup.add(iceCoreShell, iceLeafShellA, iceLeafShellB);
  sproutRig.add(iceShellGroup);

  // Basal ground rings + crystal/moss accents
  const ringOuter = new THREE.Mesh(ringGeo, themeAssets.heartland.ringMat);
  ringOuter.position.y = 0.014;
  ringOuter.renderOrder = 6;
  const ringInner = new THREE.Mesh(innerRingGeo, themeAssets.heartland.ringMat);
  ringInner.position.y = 0.016;
  ringInner.renderOrder = 6;
  sproutGroup.add(ringOuter, ringInner);

  const basalAccents = new THREE.Group();
  const accentCount = 6;
  const accentMeshes = [];
  for (let i = 0; i < accentCount; i++) {
    const a = (i / accentCount) * TWO_PI + 0.25;
    const r = 0.075 + (i % 2) * 0.032;
    const m = new THREE.Mesh(accentShardGeo, themeAssets.heartland.accentMat);
    m.position.set(Math.cos(a) * r, 0.005, Math.sin(a) * r);
    m.rotation.set((i % 2 === 0 ? 0.36 : 0.52) * Math.sin(a), a, -0.36 * Math.cos(a));
    m.scale.setScalar(0.55 + (i % 3) * 0.22);
    basalAccents.add(m);
    accentMeshes.push(m);
  }
  sproutGroup.add(basalAccents);

  // ---- Pooled 3D Shatter / Dissolve Shard Burst (1 InstancedMesh draw call) ----
  const shardMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#88e8ff',
    emissiveIntensity: 0.48,
    roughness: 0.14,
    metalness: 0.12,
    flatShading: true,
    transparent: true,
    opacity: 0.92,
  });
  const shardsMesh = new THREE.InstancedMesh(accentShardGeo, shardMat, SHARD_COUNT);
  shardsMesh.name = 'sprout-shatter-shards';
  shardsMesh.frustumCulled = false;
  shardsMesh.visible = false;
  shardsMesh.count = 0;
  root.add(shardsMesh);

  const shardPos = new Float32Array(SHARD_COUNT * 3);
  const shardVel = new Float32Array(SHARD_COUNT * 3);
  const shardRot = new Float32Array(SHARD_COUNT * 3);
  const shardSpin = new Float32Array(SHARD_COUNT * 3);
  const shardScale = new Float32Array(SHARD_COUNT);

  const _m = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  const _e = new THREE.Euler();
  const _q = new THREE.Quaternion();
  const _s = new THREE.Vector3();
  const _c = new THREE.Color();

  // ---- Lifecycle State ----
  let active = false;
  let vanishing = false;
  let curBiome = 'heartland';
  let posX = 0;
  let posY = 0;
  let posZ = 0;
  let popTime = 0;
  let fadeTime = 0;
  let swayClock = 0;
  let burstActive = false;
  let burstTime = 0;
  let burstMode = 'ice';

  function applyTheme(biomeKey) {
    const key = themeAssets[biomeKey] ? biomeKey : 'heartland';
    curBiome = key;
    const ta = themeAssets[key];
    const th = ta.th;

    stemMesh.material = ta.stemMat;
    leafA.geometry = ta.leafGeoMain;
    leafA.material = ta.leafMat;
    leafB.geometry = ta.leafGeoSub;
    leafB.material = ta.leafMat;
    leafC.geometry = ta.leafGeoSub;
    leafC.material = ta.leafMat;
    budMesh.material = ta.budMat;
    ringOuter.material = ta.ringMat;
    ringInner.material = ta.ringMat;

    for (const am of accentMeshes) am.material = ta.accentMat;
    iceShellGroup.visible = !!th.hasIceShell;
    if (th.hasIceShell && ta.iceShellMat) {
      iceCoreShell.material = ta.iceShellMat;
      iceLeafShellA.material = ta.iceShellMat;
      iceLeafShellB.material = ta.iceShellMat;
    }
    dewGroup.visible = !!th.hasDewdrops;
    basalAccents.visible = th.id !== 'aqua';
  }

  function setSproutOpacity(alpha) {
    const ta = themeAssets[curBiome] || themeAssets.heartland;
    const baseOp = ta.th.opacity;
    ta.stemMat.opacity = baseOp * alpha;
    ta.leafMat.opacity = baseOp * alpha;
    ta.budMat.opacity = baseOp * alpha;
    ta.ringMat.opacity = 0.56 * alpha;
    ta.accentMat.opacity = (ta.th.id === 'ice' ? 0.72 : 0.88) * alpha;
    if (ta.iceShellMat) ta.iceShellMat.opacity = 0.46 * alpha;
  }

  function triggerBurst(x, y, z, biomeKey) {
    const ta = themeAssets[biomeKey] ? themeAssets[biomeKey] : themeAssets.heartland;
    const th = ta.th;
    burstActive = true;
    burstTime = 0;
    burstMode = th.shatterMode;

    shardMat.emissive.set(th.budEmissive);
    shardMat.emissiveIntensity = th.shatterMode === 'ice' ? 0.55 : th.shatterMode === 'ember' ? 0.95 : 0.45;
    shardMat.opacity = 0.94;

    for (let i = 0; i < SHARD_COUNT; i++) {
      const a = (i / SHARD_COUNT) * TWO_PI + (Math.random() - 0.5) * 0.4;
      const radial = 0.02 + Math.random() * 0.08;
      const upOff = 0.06 + Math.random() * 0.22;
      shardPos[i * 3] = x + Math.cos(a) * radial;
      shardPos[i * 3 + 1] = y + upOff;
      shardPos[i * 3 + 2] = z + Math.sin(a) * radial;

      const isIceOrWater = burstMode === 'ice' || burstMode === 'water' || burstMode === 'crystal';
      const spd = isIceOrWater ? (0.42 + Math.random() * 0.72) : (0.22 + Math.random() * 0.42);
      shardVel[i * 3] = Math.cos(a) * spd;
      shardVel[i * 3 + 1] = isIceOrWater ? (0.65 + Math.random() * 0.85) : (0.55 + Math.random() * 0.65);
      shardVel[i * 3 + 2] = Math.sin(a) * spd;

      shardRot[i * 3] = Math.random() * TWO_PI;
      shardRot[i * 3 + 1] = Math.random() * TWO_PI;
      shardRot[i * 3 + 2] = Math.random() * TWO_PI;

      shardSpin[i * 3] = (Math.random() - 0.5) * 14;
      shardSpin[i * 3 + 1] = (Math.random() - 0.5) * 14;
      shardSpin[i * 3 + 2] = (Math.random() - 0.5) * 14;

      shardScale[i] = 0.65 + Math.random() * 0.85;
      _c.set(th.shardColors[i % th.shardColors.length]);
      shardsMesh.setColorAt(i, _c);
    }
    if (shardsMesh.instanceColor) shardsMesh.instanceColor.needsUpdate = true;
    shardsMesh.visible = true;
    shardsMesh.count = SHARD_COUNT;
  }

  function stamp(x, z, isDrag = false) {
    const y = getGroundY ? getGroundY(x, z) : 0;
    const biome = getBiomeAt ? getBiomeAt(x, z) : 'heartland';
    const distMoved = Math.hypot(x - posX, z - posZ);

    if (active && !vanishing && isDrag && biome === curBiome && distMoved < 0.75) {
      posX = x;
      posY = y;
      posZ = z;
      sproutGroup.position.set(x, y, z);
      return;
    }

    if (active && !vanishing && distMoved > 0.6) {
      triggerBurst(posX, posY, posZ, curBiome);
    }

    applyTheme(biome);
    posX = x;
    posY = y;
    posZ = z;
    active = true;
    vanishing = false;
    popTime = 0;
    fadeTime = 0;
    sproutGroup.position.set(x, y, z);
    sproutGroup.rotation.y = ((x * 12.9898 + z * 78.233) % 1) * TWO_PI;
    sproutGroup.visible = true;
    setSproutOpacity(1);
  }

  function fade() {
    if (!active || vanishing) return;
    vanishing = true;
    fadeTime = 0;
    triggerBurst(posX, posY, posZ, curBiome);
  }

  function hide() {
    active = false;
    vanishing = false;
    sproutGroup.visible = false;
  }

  function update(dt) {
    if (!(dt > 0)) return;
    swayClock += dt;

    if (active) {
      popTime = Math.min(1, popTime + dt / 0.24);
      // Elastic overshoot pop-in
      const p = popTime;
      const elastic = p < 1
        ? 1 - Math.pow(1 - p, 3) * Math.cos(p * Math.PI * 2.2)
        : 1;

      const swayX = Math.sin(swayClock * 2.8) * 0.06;
      const swayZ = Math.cos(swayClock * 2.2) * 0.05;

      if (vanishing) {
        fadeTime += dt;
        const u = Math.min(1, fadeTime / fadeDuration);
        // Crack tremor in first 0.14s, then rapid shatter shrink
        if (u < 0.16) {
          const j = Math.sin(u * 90) * 0.03;
          sproutRig.position.set(j, 0, -j);
          sproutRig.scale.setScalar(elastic * (1 + u * 0.4));
          setSproutOpacity(1);
        } else {
          const k = (u - 0.16) / 0.84;
          const shrink = Math.max(0.001, 1 - k * k);
          sproutRig.position.set(0, -k * 0.04, 0);
          sproutRig.scale.set(shrink, shrink * 1.08, shrink);
          setSproutOpacity(Math.max(0, 1 - k * 1.25));
        }
        ringOuter.scale.setScalar(1 + u * 0.65);
        ringInner.scale.setScalar(1 + u * 0.9);

        if (u >= 1) {
          active = false;
          vanishing = false;
          sproutGroup.visible = false;
        }
      } else {
        sproutRig.position.set(0, 0, 0);
        const breathe = 1 + Math.sin(swayClock * 3.4) * 0.035;
        sproutRig.scale.set(elastic, elastic * breathe, elastic);
        sproutRig.rotation.set(swayX, 0, swayZ);

        // Gentle concentric ring pulse
        const rp = 1 + Math.sin(swayClock * 3.2) * 0.12;
        ringOuter.scale.setScalar(rp);
        ringInner.scale.setScalar(1 + ((swayClock * 0.85) % 1) * 0.75);
        const ta = themeAssets[curBiome];
        if (ta) {
          const innerFade = 1 - ((swayClock * 0.85) % 1);
          ta.ringMat.opacity = 0.52 * (0.45 + 0.55 * innerFade);
        }
      }
    }

    if (burstActive) {
      burstTime += dt;
      const u = Math.min(1, burstTime / fadeDuration);
      const isGravity = burstMode === 'ice' || burstMode === 'water' || burstMode === 'crystal';
      const grav = isGravity ? -2.25 : 0.45; // ice/water arc down; leaves/embers lift gently
      const drag = isGravity ? 1 - 1.4 * dt : 1 - 2.1 * dt;

      for (let i = 0; i < SHARD_COUNT; i++) {
        const ix = i * 3;
        shardVel[ix] *= drag;
        shardVel[ix + 1] = shardVel[ix + 1] * drag + grav * dt;
        shardVel[ix + 2] *= drag;

        if (!isGravity) {
          shardVel[ix] += Math.sin(swayClock * 5 + i) * 0.25 * dt;
          shardVel[ix + 2] += Math.cos(swayClock * 4.5 + i * 1.3) * 0.25 * dt;
        }

        shardPos[ix] += shardVel[ix] * dt;
        shardPos[ix + 1] += shardVel[ix + 1] * dt;
        shardPos[ix + 2] += shardVel[ix + 2] * dt;

        // Bounce lightly off ground for ice shards
        if (isGravity && shardPos[ix + 1] < posY + 0.015) {
          shardPos[ix + 1] = posY + 0.015;
          shardVel[ix + 1] = Math.abs(shardVel[ix + 1]) * 0.32;
          shardVel[ix] *= 0.7;
          shardVel[ix + 2] *= 0.7;
        }

        shardRot[ix] += shardSpin[ix] * dt;
        shardRot[ix + 1] += shardSpin[ix + 1] * dt;
        shardRot[ix + 2] += shardSpin[ix + 2] * dt;

        const sc = shardScale[i] * Math.max(0.001, 1 - u * u);
        _p.set(shardPos[ix], shardPos[ix + 1], shardPos[ix + 2]);
        _e.set(shardRot[ix], shardRot[ix + 1], shardRot[ix + 2]);
        _q.setFromEuler(_e);
        if (burstMode === 'leaf') _s.set(sc * 1.25, sc * 0.45, sc * 0.22);
        else if (burstMode === 'water') _s.set(sc * 0.55, sc * 0.42, sc * 0.55);
        else _s.set(sc, sc * 1.15, sc * 0.72);
        _m.compose(_p, _q, _s);
        shardsMesh.setMatrixAt(i, _m);
      }
      shardsMesh.instanceMatrix.needsUpdate = true;
      shardMat.opacity = Math.max(0, (1 - u) * 0.94);

      if (u >= 1) {
        burstActive = false;
        shardsMesh.visible = false;
        shardsMesh.count = 0;
      }
    }
  }

  return {
    stamp,
    fade,
    hide,
    update,
    get active() { return active; },
    get currentBiome() { return curBiome; },
    dispose() {
      root.removeFromParent();
      stemGeo.dispose();
      budGeo.dispose();
      ringGeo.dispose();
      innerRingGeo.dispose();
      dropGeo.dispose();
      iceCoreShellGeo.dispose();
      iceLeafShellGeo.dispose();
      accentShardGeo.dispose();
      shardMat.dispose();
      shardsMesh.dispose();
      for (const ta of Object.values(themeAssets)) {
        ta.leafGeoMain.dispose();
        ta.leafGeoSub.dispose();
        ta.stemMat.dispose();
        ta.leafMat.dispose();
        ta.budMat.dispose();
        ta.ringMat.dispose();
        ta.accentMat.dispose();
        if (ta.iceShellMat) ta.iceShellMat.dispose();
      }
    },
  };
}
