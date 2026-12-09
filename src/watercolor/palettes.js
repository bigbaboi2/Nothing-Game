// Biome-adaptive palettes & morphology settings for Watercolor Trees, Bushes, and Painterly Grass.
// Supports 5 world biomes (heartland, desert, snow, blossom, pinewood) plus autumn variants.
import * as THREE from 'three';

export const PALETTE_KEYS = [
  'heartland',
  'heartland_autumn',
  'desert',
  'snow',
  'blossom',
  'pinewood',
  'pinewood_autumn',
];

export const BASE_PALETTES = {
  heartland: {
    label: 'Heartland (Lush)',
    leafLightColor: '#88df4e',
    leafMidColor: '#3f9d2e',
    leafShadowColor: '#1c5a22',
    mossColor: '#67cf3c',
    barkColor: '#4c3828',
    barkWhiteColor: '#e8e4da',
    glowColor: '#e9ff9b',
    pinePrimary: '#477c59',
    pineBark: '#806044',
    pineAccent: '#b5b766',
    bareness: 0.0,
    spawnBushes: true,
    grassColor: '#829544',
    grassDensity: 1.0,
    grassSize: 1.0,
    flowerRatio: 1.0,
    flowerTint: '#eef2e4',
  },
  heartland_autumn: {
    label: 'Heartland (Autumn)',
    leafLightColor: '#f5cb56',
    leafMidColor: '#d97a28',
    leafShadowColor: '#7d3814',
    mossColor: '#c9a638',
    barkColor: '#4a3525',
    barkWhiteColor: '#e5dfd2',
    glowColor: '#ffe08a',
    pinePrimary: '#4b7048',
    pineBark: '#78563c',
    pineAccent: '#d9b95c',
    bareness: 0.08,
    spawnBushes: true,
    grassColor: '#999642',
    grassDensity: 0.95,
    grassSize: 1.0,
    flowerRatio: 0.85,
    flowerTint: '#f5e8c8',
  },
  desert: {
    label: 'Desert (Barren)',
    leafLightColor: '#cfb06a',
    leafMidColor: '#9c7c3e',
    leafShadowColor: '#5e4724',
    mossColor: '#a68c48',
    barkColor: '#7a5c41',
    barkWhiteColor: '#c7b08e',
    glowColor: '#ffe2a0',
    pinePrimary: '#7c8252',
    pineBark: '#7d6146',
    pineAccent: '#c9b878',
    bareness: 0.88,
    spawnBushes: false,
    grassColor: '#bda05c',
    grassDensity: 0.16,
    grassSize: 0.65,
    flowerRatio: 0.0,
    flowerTint: '#f0e2be',
  },
  snow: {
    label: 'Snow (Winter)',
    leafLightColor: '#f6fbff',
    leafMidColor: '#b5d3ea',
    leafShadowColor: '#4d6f8c',
    mossColor: '#dcecf8',
    barkColor: '#566473',
    barkWhiteColor: '#e4eef8',
    glowColor: '#d9f0ff',
    pinePrimary: '#527e82',
    pineBark: '#5c5854',
    pineAccent: '#e6f4ff',
    bareness: 0.05,
    spawnBushes: true,
    grassColor: '#8ea8b8',
    grassDensity: 0.12,
    grassSize: 0.55,
    flowerRatio: 0.0,
    flowerTint: '#eaf4ff',
  },
  blossom: {
    label: 'Blossom (Spring)',
    leafLightColor: '#ffe8f1',
    leafMidColor: '#f298b8',
    leafShadowColor: '#9e446a',
    mossColor: '#7ec954',
    barkColor: '#523830',
    barkWhiteColor: '#dfd3cc',
    glowColor: '#ffd4e6',
    pinePrimary: '#528765',
    pineBark: '#785947',
    pineAccent: '#cde28e',
    bareness: 0.0,
    spawnBushes: true,
    grassColor: '#88b84c',
    grassDensity: 1.05,
    grassSize: 0.95,
    flowerRatio: 2.0,
    flowerTint: '#ffe8f2',
  },
  pinewood: {
    label: 'Pinewood (Deep)',
    leafLightColor: '#4f916c',
    leafMidColor: '#245949',
    leafShadowColor: '#102d2b',
    mossColor: '#3f7d58',
    barkColor: '#3b2e26',
    barkWhiteColor: '#999287',
    glowColor: '#a8ffd0',
    pinePrimary: '#3f7352',
    pineBark: '#7a593e',
    pineAccent: '#b5b766',
    bareness: 0.0,
    spawnBushes: true,
    grassColor: '#526e45',
    grassDensity: 0.95,
    grassSize: 1.1,
    flowerRatio: 0.45,
    flowerTint: '#dce8dc',
  },
  pinewood_autumn: {
    label: 'Pinewood (Crimson)',
    leafLightColor: '#e69138',
    leafMidColor: '#a8421e',
    leafShadowColor: '#4d1e14',
    mossColor: '#8c6b2e',
    barkColor: '#3d2c22',
    barkWhiteColor: '#9e9183',
    glowColor: '#ffc670',
    pinePrimary: '#9e5d2a',
    pineBark: '#6b4a33',
    pineAccent: '#e4c36a',
    bareness: 0.06,
    spawnBushes: true,
    grassColor: '#667040',
    grassDensity: 0.9,
    grassSize: 1.05,
    flowerRatio: 0.35,
    flowerTint: '#f0dec4',
  },
};

const overrides = {};
const _tmpColor = new THREE.Color();

export function getPalette(key) {
  const base = BASE_PALETTES[key] || BASE_PALETTES.heartland;
  const ov = overrides[key];
  return ov ? { ...base, ...ov } : base;
}

export function getBiomeGrass(biomeId, forcedPalette = null) {
  if (forcedPalette && BASE_PALETTES[forcedPalette]) return getPalette(forcedPalette);
  return getPalette(biomeId || 'heartland');
}

const STRAY_BIOME_POOLS = {
  heartland: ['blossom', 'pinewood', 'pinewood_autumn', 'blossom', 'snow'],
  blossom: ['heartland', 'heartland_autumn', 'pinewood', 'heartland'],
  pinewood: ['heartland', 'snow', 'heartland_autumn', 'blossom'],
  snow: ['pinewood', 'pinewood_autumn', 'blossom'],
  desert: ['heartland_autumn', 'pinewood_autumn', 'heartland'],
};

export function chooseTreePaletteKey(biomeId, randVal, forcedPalette = null, strayChance = 0.08, strayRand = 0.5) {
  if (forcedPalette && BASE_PALETTES[forcedPalette]) return forcedPalette;
  if (strayChance > 0 && strayRand < strayChance) {
    const pool = STRAY_BIOME_POOLS[biomeId] || STRAY_BIOME_POOLS.heartland;
    return pool[Math.floor(randVal * pool.length) % pool.length];
  }
  if (biomeId === 'heartland') return randVal < 0.25 ? 'heartland_autumn' : 'heartland';
  if (biomeId === 'pinewood') return randVal < 0.30 ? 'pinewood_autumn' : 'pinewood';
  return BASE_PALETTES[biomeId] ? biomeId : 'heartland';
}

export function setPaletteOverride(key, patch) {
  if (!BASE_PALETTES[key]) return;
  overrides[key] = { ...(overrides[key] || {}), ...patch };
}

export function resetPalettes() {
  for (const k of Object.keys(overrides)) delete overrides[k];
}

export function colorToLinearRGB(hex, out = [1, 1, 1]) {
  _tmpColor.set(hex || '#ffffff');
  out[0] = _tmpColor.r;
  out[1] = _tmpColor.g;
  out[2] = _tmpColor.b;
  return out;
}
