// Multi-instrument procedural soundtrack for Leafpath:
//   - Menu theme ('menu'): "Sunlit Mist" (D Major Lydian, 72 BPM, 4/4)
//   - 5-track auto-rotating In-Game playlist starting with 'dream':
//       'dream'   ("Starlit Echo", G Major / Em9, 68 BPM, 4/4)
//       'game'    ("Leafpath Meadow", F Major, 84 BPM, 4/4)
//       'breeze'  ("Morning Brook", C Major add9, 90 BPM, 4/4)
//       'blossom' ("Petal Drift", Eb Major, 76 BPM, Waltz 3/4)
//       'lantern' ("Golden Hour", A Major / F#m9, 78 BPM, 4/4)
// Instruments: Warm Concert Piano, Plucked Harp/Kalimba, Celesta Bell, Breathy Bamboo Flute, Soft Pad,
// routed through a 5.2s Hall Reverb and Stereo Ping-Pong Echo with smooth scene/track crossfading.
import { CONFIG } from '../core/config.js';

const NOTE_SR = 24000;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function hash(a, b) {
  let h = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul((b | 0) + 0x7f4a7c15, 0x85ebca6b)) >>> 0;
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297a2d39) >>> 0; h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

// ============================================================================
// THEME 1: MENU — "Sunlit Mist" (D Major / Lydian, 16 bars, 72 BPM, 4/4)
// ============================================================================
const MENU_CHORDS = [
  [50, 57, 61, 64], [49, 57, 59, 64], [47, 54, 57, 61], [43, 50, 54, 59],
  [50, 57, 61, 64], [42, 49, 52, 57], [43, 50, 57, 59], [45, 52, 54, 59],
  [43, 50, 57, 59], [43, 52, 57, 61], [42, 49, 52, 57], [47, 54, 57, 61],
  [40, 47, 54, 55], [45, 52, 55, 59], [50, 55, 57, 59], [50, 57, 62, 66],
];

const MENU_MELODY = [
  [[0, 78, 0.92], [2, 76, 0.80], [3, 74, 0.72]],
  [[0, 73, 0.88], [2, 76, 0.84]],
  [[0, 74, 0.90], [1.5, 76, 0.76], [2.5, 78, 0.86]],
  [[0, 79, 0.88], [2, 78, 0.78]],
  [[0, 76, 0.85], [1.5, 74, 0.78], [2.5, 69, 0.74]],
  [[0, 71, 0.82], [2, 73, 0.80], [3, 74, 0.76]],
  [[0, 76, 0.88], [2, 78, 0.84]],
  [[0, 76, 0.82], [2.5, 73, 0.72]],
  [[0, 81, 0.94], [1.5, 79, 0.82], [2.5, 78, 0.80]],
  [[0, 76, 0.86], [2, 73, 0.78]],
  [[0, 74, 0.88], [2, 76, 0.80], [3, 78, 0.84]],
  [[0, 76, 0.85], [2, 74, 0.78]],
  [[0, 71, 0.82], [1.5, 74, 0.78], [2.5, 78, 0.84]],
  [[0, 76, 0.86], [2, 74, 0.76], [3, 73, 0.72]],
  [[0, 74, 0.86], [2, 71, 0.74]],
  [[0, 74, 0.84]],
];

const MENU_BELLS = [
  [[2.5, 86, 0.14]], [[3.5, 81, 0.12]], [], [[2.0, 90, 0.13], [3.5, 86, 0.11]],
  [[3.0, 88, 0.13]], [], [[2.5, 86, 0.14]], [[1.5, 88, 0.12], [3.0, 85, 0.11]],
  [[3.5, 90, 0.14]], [[2.5, 88, 0.12]], [], [[2.5, 86, 0.13]],
  [[3.5, 83, 0.12]], [[2.5, 88, 0.13]], [[2.0, 86, 0.12]], [[1.5, 90, 0.14], [3.0, 86, 0.12]],
];

const MENU_PAD_ROOTS = [[50, 57], [50, 57], [43, 50], [40, 47]];

const MENU_FLUTE = {
  3: [[2.0, 81, 0.082, 1.8]],
  7: [[2.5, 78, 0.080, 1.5]],
  11: [[2.0, 83, 0.082, 1.8]],
  15: [[1.5, 86, 0.085, 2.3]],
};

function menuBarNotes(bar) {
  const i = ((bar % 16) + 16) % 16;
  const cycle = Math.floor(bar / 16);
  const r = (k) => hash(bar + 101, k);
  const out = [];
  const ch = MENU_CHORDS[i];

  const lhBeats = [0, 0.75, 1.5, 2.25, 3.0];
  const lhIdx = [0, 1, 2, 3, 2];
  const sparse = cycle % 3 === 2;
  for (let k = 0; k < lhBeats.length; k++) {
    if (k > 1 && sparse && k % 2 === 1) continue;
    const midi = ch[lhIdx[k]] - (k === 0 ? 12 : 0);
    const vel = (k === 0 ? 0.25 : 0.13 + (k === 2 ? 0.03 : 0)) * (0.92 + r(k) * 0.16);
    out.push({ inst: 'piano', beat: lhBeats[k] + (k ? (r(10 + k) - 0.5) * 0.025 : 0), midi, vel });
  }

  const mel = MENU_MELODY[i];
  const lowOctave = cycle % 2 === 1;
  for (let k = 0; k < mel.length; k++) {
    const [b, m, v] = mel[k];
    const midi = lowOctave && m >= 78 ? m - 12 : m;
    out.push({
      inst: 'piano',
      beat: b + 0.012 + (r(20 + k) - 0.5) * 0.025,
      midi,
      vel: 0.24 * v * (0.92 + r(30 + k) * 0.16),
    });
  }

  const harpBeats = [0.5, 1.5, 2.5, 3.5];
  const harpIdx = [2, 3, 1, 2];
  for (let k = 0; k < harpBeats.length; k++) {
    if (r(40 + k) < (cycle % 2 === 0 ? 0.18 : 0.34)) continue;
    out.push({
      inst: 'harp',
      beat: harpBeats[k] + (r(50 + k) - 0.5) * 0.02,
      midi: ch[harpIdx[k]] + 12,
      vel: (0.14 + (k % 2 === 0 ? 0.02 : 0)) * (0.9 + r(60 + k) * 0.2),
    });
  }

  for (let k = 0; k < MENU_BELLS[i].length; k++) {
    const [b, m, v] = MENU_BELLS[i][k];
    if (cycle > 0 && k > 0 && r(70 + k) < 0.22) continue;
    out.push({ inst: 'bell', beat: b + (r(80 + k) - 0.5) * 0.015, midi: m, vel: v * (0.9 + r(90 + k) * 0.2) });
  }

  if (i % 4 === 0) {
    const roots = MENU_PAD_ROOTS[(i / 4) | 0];
    for (let k = 0; k < roots.length; k++) {
      out.push({ inst: 'pad', beat: 0.02, midi: roots[k], vel: k === 0 ? 0.045 : 0.032, durBeats: 15.2 });
    }
  }

  const mfl = MENU_FLUTE[i];
  if (mfl) {
    for (const [b, m, v, d] of mfl) {
      out.push({ inst: 'flute', beat: b, midi: m, vel: v, durBeats: d });
    }
  }
  return out;
}

// ============================================================================
// THEME 2: IN-GAME 1 — "Leafpath Meadow" (F Major, 24 bars, 84 BPM, 4/4)
// ============================================================================
const GAME_CHORDS = [
  [41, 48, 52, 57], [40, 48, 55, 60], [38, 45, 52, 57], [46, 53, 57, 62],
  [45, 53, 55, 60], [43, 50, 57, 58], [48, 55, 58, 62], [48, 55, 58, 64],
  [46, 53, 57, 60], [46, 55, 60, 64], [45, 52, 55, 60], [38, 45, 52, 57],
  [43, 50, 57, 58], [45, 52, 55, 60], [46, 53, 57, 64], [48, 55, 58, 62],
  [41, 48, 52, 57], [38, 45, 52, 57], [46, 53, 57, 60], [48, 57, 60, 62],
  [45, 52, 55, 60], [38, 45, 52, 57], [43, 50, 57, 58], [48, 55, 58, 62],
];

const GAME_MELODY = [
  [[0, 77, 0.92], [1.5, 79, 0.85], [2.5, 81, 0.95], [3.5, 79, 0.78]],
  [[0, 76, 0.90], [2, 72, 0.82], [3, 74, 0.76]],
  [[0, 77, 0.92], [1.5, 76, 0.82], [2.5, 74, 0.80]],
  [[0, 72, 0.88], [2, 74, 0.82], [3, 77, 0.84]],
  [[0, 81, 0.95], [1.5, 79, 0.84], [2.5, 77, 0.84]],
  [[0, 74, 0.86], [1.5, 77, 0.82], [3, 76, 0.78]],
  [[0, 74, 0.86], [2, 72, 0.80], [3, 74, 0.76]],
  [[0, 76, 0.86], [2.5, 79, 0.82]],
  [[0, 81, 0.94], [1, 82, 0.88], [2.5, 81, 0.86]],
  [[0, 79, 0.90], [1.5, 76, 0.82], [2.5, 72, 0.78]],
  [[0, 76, 0.88], [1.5, 79, 0.84], [3, 77, 0.82]],
  [[0, 76, 0.88], [2, 74, 0.80]],
  [[0, 74, 0.86], [1.5, 77, 0.84], [3, 79, 0.86]],
  [[0, 81, 0.92], [2, 79, 0.82], [3, 77, 0.80]],
  [[0, 76, 0.88], [1.5, 74, 0.80], [2.5, 72, 0.78]],
  [[0, 74, 0.86], [2, 76, 0.84]],
  [[0, 77, 0.94], [1.5, 81, 0.90], [2.5, 84, 0.96]],
  [[0, 81, 0.90], [1.5, 79, 0.84], [2.5, 77, 0.82]],
  [[0, 74, 0.88], [1.5, 77, 0.86], [2.5, 81, 0.90]],
  [[0, 79, 0.92], [2, 76, 0.82], [3, 74, 0.78]],
  [[0, 72, 0.86], [1.5, 76, 0.84], [3, 79, 0.88]],
  [[0, 77, 0.90], [1.5, 76, 0.82], [2.5, 74, 0.80]],
  [[0, 74, 0.86], [1.5, 77, 0.84], [3, 76, 0.80]],
  [[0, 72, 0.84], [2, 74, 0.78]],
];

const GAME_BELLS = [
  [], [], [[3.5, 89, 0.13]], [[2.5, 86, 0.14], [3.5, 89, 0.12]],
  [], [], [[2.5, 84, 0.13]], [[1.5, 88, 0.14], [3.0, 91, 0.12]],
  [], [[3.0, 88, 0.13]], [], [[2.5, 89, 0.14], [3.5, 86, 0.12]],
  [], [[3.5, 88, 0.13]], [], [[2.5, 86, 0.13], [3.5, 88, 0.12]],
  [[3.5, 89, 0.14]], [], [[3.0, 89, 0.14]], [[2.5, 88, 0.13], [3.5, 84, 0.12]],
  [], [[3.5, 86, 0.13]], [], [[1.5, 88, 0.14], [3.0, 89, 0.13]],
];

const GAME_PAD_ROOTS = { 8: [46, 53], 12: [43, 50], 16: [41, 48], 20: [45, 52] };

const GAME_FLUTE = {
  5: [[2.5, 81, 0.080, 1.5]],
  7: [[2.0, 84, 0.084, 1.8]],
  11: [[2.0, 81, 0.082, 1.9]],
  15: [[2.0, 83, 0.084, 1.9]],
  19: [[2.5, 84, 0.086, 1.5]],
  23: [[1.5, 86, 0.088, 2.2]],
};

function gameBarNotes(bar) {
  const i = ((bar % 24) + 24) % 24;
  const cycle = Math.floor(bar / 24);
  const r = (k) => hash(bar + 503, k);
  const out = [];
  const ch = GAME_CHORDS[i];

  const lhBeats = [0, 0.5, 1.5, 2.0, 3.0, 3.5];
  const lhIdx = [0, 1, 2, 3, 2, 1];
  const sparse = cycle % 3 === 2;
  for (let k = 0; k < lhBeats.length; k++) {
    if (k > 0 && sparse && k % 2 === 1) continue;
    if (k >= 4 && r(k) < 0.22) continue;
    const vel = (k === 0 ? 0.25 : 0.13 + (k === 3 ? 0.03 : 0)) * (0.9 + r(10 + k) * 0.2);
    out.push({ inst: 'piano', beat: lhBeats[k] + (k ? (r(20 + k) - 0.5) * 0.028 : 0), midi: ch[lhIdx[k]], vel });
  }

  const mel = GAME_MELODY[i];
  const softenSecondCycle = cycle % 2 === 1;
  for (let k = 0; k < mel.length; k++) {
    const [b, m, v] = mel[k];
    if (cycle > 0 && k > 1 && r(30 + k) < 0.12) continue;
    const midi = softenSecondCycle && m >= 84 ? m - 12 : m;
    out.push({
      inst: 'piano',
      beat: b + 0.012 + (r(40 + k) - 0.5) * 0.03,
      midi,
      vel: (softenSecondCycle ? 0.22 : 0.25) * v * (0.92 + r(50 + k) * 0.16),
    });
  }

  const harpPattern = cycle % 2 === 0
    ? [[0.5, 2], [1.0, 3], [2.0, 1], [2.5, 2], [3.5, 3]]
    : [[0.5, 1], [1.5, 2], [2.5, 3], [3.5, 2]];
  for (let k = 0; k < harpPattern.length; k++) {
    const [hb, hIdx] = harpPattern[k];
    if (r(60 + k) < 0.14) continue;
    out.push({
      inst: 'harp',
      beat: hb + (r(70 + k) - 0.5) * 0.022,
      midi: ch[hIdx] + 12,
      vel: (0.14 + (k === 1 || k === 3 ? 0.025 : 0)) * (0.9 + r(80 + k) * 0.2),
    });
  }

  for (let k = 0; k < GAME_BELLS[i].length; k++) {
    const [b, m, v] = GAME_BELLS[i][k];
    out.push({
      inst: 'bell',
      beat: b + (r(90 + k) - 0.5) * 0.015,
      midi: cycle % 2 === 1 && m >= 88 ? m - 12 : m,
      vel: v * (0.9 + r(100 + k) * 0.2),
    });
  }

  const padRoots = GAME_PAD_ROOTS[i];
  if (padRoots) {
    for (let k = 0; k < padRoots.length; k++) {
      out.push({ inst: 'pad', beat: 0.02, midi: padRoots[k], vel: k === 0 ? 0.042 : 0.028, durBeats: 15.0 });
    }
  }

  const gfl = GAME_FLUTE[i];
  if (gfl) {
    for (const [b, m, v, d] of gfl) {
      out.push({ inst: 'flute', beat: b, midi: m, vel: v, durBeats: d });
    }
  }
  return out;
}

// ============================================================================
// THEME 3: IN-GAME 2 — "Morning Brook" (C Major add9, 16 bars, 90 BPM, 4/4)
// ============================================================================
const BREEZE_CHORDS = [
  [48, 55, 60, 62], [47, 55, 60, 64], [45, 52, 57, 60], [43, 50, 55, 59],
  [41, 48, 53, 57], [40, 48, 55, 60], [38, 45, 52, 57], [43, 50, 55, 60],
  [48, 55, 60, 64], [45, 52, 57, 64], [41, 48, 53, 60], [43, 50, 57, 59],
  [40, 47, 55, 59], [45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 60],
];

const BREEZE_MELODY = [
  [[0, 76, 0.90], [1, 79, 0.84], [2, 84, 0.92], [3, 83, 0.80]],
  [[0, 79, 0.88], [1.5, 76, 0.80], [2.5, 74, 0.78]],
  [[0, 72, 0.88], [1.5, 76, 0.82], [2.5, 79, 0.86]],
  [[0, 74, 0.86], [2, 71, 0.78], [3, 74, 0.80]],
  [[0, 77, 0.90], [1.5, 76, 0.82], [2.5, 72, 0.80]],
  [[0, 76, 0.86], [2, 72, 0.78]],
  [[0, 74, 0.86], [1.5, 76, 0.82], [3, 77, 0.84]],
  [[0, 74, 0.84], [2, 79, 0.82]],
  [[0, 84, 0.94], [1.5, 83, 0.84], [2.5, 79, 0.84]],
  [[0, 76, 0.88], [2, 79, 0.82], [3, 81, 0.84]],
  [[0, 81, 0.90], [1.5, 79, 0.82], [2.5, 77, 0.80]],
  [[0, 79, 0.86], [2.5, 74, 0.76]],
  [[0, 76, 0.86], [1.5, 79, 0.84], [2.5, 83, 0.88]],
  [[0, 81, 0.88], [2, 76, 0.80]],
  [[0, 77, 0.86], [1.5, 76, 0.80], [2.5, 74, 0.78]],
  [[0, 72, 0.84], [2, 74, 0.78]],
];

const BREEZE_FLUTE = {
  1: [[2.5, 83, 0.085, 1.4]],
  3: [[2.0, 86, 0.085, 1.8]],
  5: [[1.5, 84, 0.080, 2.2]],
  7: [[2.5, 86, 0.090, 1.6]],
  9: [[2.0, 88, 0.085, 1.8]],
  11: [[2.0, 83, 0.085, 1.8]],
  13: [[1.5, 84, 0.085, 2.2]],
  15: [[2.0, 84, 0.090, 2.0]],
};

function breezeBarNotes(bar) {
  const i = ((bar % 16) + 16) % 16;
  const cycle = Math.floor(bar / 16);
  const r = (k) => hash(bar + 211, k);
  const out = [];
  const ch = BREEZE_CHORDS[i];

  const lhBeats = [0, 0.5, 1.5, 2.0, 2.5, 3.5];
  const lhIdx = [0, 1, 2, 3, 2, 1];
  for (let k = 0; k < lhBeats.length; k++) {
    if (cycle % 2 === 1 && k === 4 && r(k) < 0.35) continue;
    out.push({
      inst: 'piano',
      beat: lhBeats[k] + (k ? (r(10 + k) - 0.5) * 0.022 : 0),
      midi: ch[lhIdx[k]] - (k === 0 ? 12 : 0),
      vel: (k === 0 ? 0.24 : 0.13) * (0.92 + r(20 + k) * 0.16),
    });
  }

  for (let k = 0; k < BREEZE_MELODY[i].length; k++) {
    const [b, m, v] = BREEZE_MELODY[i][k];
    out.push({
      inst: 'piano',
      beat: b + 0.01 + (r(30 + k) - 0.5) * 0.02,
      midi: m,
      vel: 0.23 * v * (0.92 + r(40 + k) * 0.16),
    });
  }

  const harpB = [0.5, 1.0, 1.5, 2.5, 3.0, 3.5];
  const harpI = [1, 2, 3, 2, 3, 1];
  for (let k = 0; k < harpB.length; k++) {
    if (r(50 + k) < 0.18) continue;
    out.push({
      inst: 'harp',
      beat: harpB[k] + (r(60 + k) - 0.5) * 0.018,
      midi: ch[harpI[k]] + 12,
      vel: (0.145 + (k % 2 === 0 ? 0.02 : 0)) * (0.9 + r(70 + k) * 0.2),
    });
  }

  if (i % 2 === 1) {
    out.push({ inst: 'bell', beat: 3.5, midi: ch[3] + 24, vel: 0.115 });
  }

  const fl = BREEZE_FLUTE[i];
  if (fl) {
    for (const [b, m, v, d] of fl) {
      out.push({ inst: 'flute', beat: b, midi: m, vel: v, durBeats: d });
    }
  }
  return out;
}

// ============================================================================
// THEME 4: IN-GAME 3 — "Petal Drift" (Eb Major, 16 bars, 76 BPM, WALTZ 3/4)
// ============================================================================
const BLOSSOM_CHORDS = [
  [39, 51, 55, 58], [38, 50, 55, 58], [36, 48, 55, 62], [44, 51, 55, 60],
  [43, 50, 55, 62], [36, 48, 55, 58], [41, 48, 53, 58], [46, 53, 58, 60],
  [44, 51, 55, 60], [46, 53, 58, 62], [43, 50, 55, 62], [36, 48, 55, 62],
  [41, 48, 53, 56], [46, 53, 58, 62], [44, 51, 55, 60], [39, 51, 55, 62],
];

const BLOSSOM_MELODY = [
  [[0, 79, 0.90], [2, 77, 0.78]],
  [[0, 75, 0.88], [2, 74, 0.76]],
  [[0, 72, 0.88], [1.5, 74, 0.78], [2, 75, 0.82]],
  [[0, 79, 0.90], [2, 77, 0.78]],
  [[0, 74, 0.86], [2, 75, 0.80]],
  [[0, 79, 0.88], [2, 75, 0.78]],
  [[0, 77, 0.86], [2, 75, 0.76]],
  [[0, 74, 0.84], [2, 70, 0.74]],
  [[0, 80, 0.92], [2, 79, 0.82]],
  [[0, 77, 0.88], [2, 75, 0.78]],
  [[0, 74, 0.86], [1.5, 75, 0.80], [2, 79, 0.84]],
  [[0, 77, 0.88], [2, 75, 0.78]],
  [[0, 72, 0.84], [2, 74, 0.78]],
  [[0, 75, 0.86], [2, 77, 0.82]],
  [[0, 75, 0.84], [2, 74, 0.76]],
  [[0, 75, 0.84]],
];

const BLOSSOM_FLUTE = {
  8: [[0, 80, 0.088, 2.7]],
  9: [[0, 77, 0.085, 2.6]],
  10: [[0, 74, 0.082, 1.5], [1.5, 79, 0.088, 1.4]],
  11: [[0, 77, 0.085, 2.6]],
  12: [[0, 72, 0.080, 2.5]],
  13: [[0, 75, 0.085, 1.8], [2, 77, 0.085, 1.0]],
  14: [[0, 75, 0.082, 1.9], [2, 74, 0.078, 1.0]],
  15: [[0, 75, 0.085, 2.8]],
};

function blossomBarNotes(bar) {
  const i = ((bar % 16) + 16) % 16;
  const cycle = Math.floor(bar / 16);
  const r = (k) => hash(bar + 331, k);
  const out = [];
  const ch = BLOSSOM_CHORDS[i];

  out.push({ inst: 'piano', beat: 0, midi: ch[0], vel: 0.25 * (0.94 + r(1) * 0.12) });
  out.push({ inst: 'piano', beat: 1 + (r(2) - 0.5) * 0.02, midi: ch[1], vel: 0.135 });
  out.push({ inst: 'piano', beat: 1.03, midi: ch[2], vel: 0.12 });
  if (cycle % 2 === 0 || r(3) > 0.25) {
    out.push({ inst: 'piano', beat: 2 + (r(4) - 0.5) * 0.02, midi: ch[2], vel: 0.125 });
    out.push({ inst: 'piano', beat: 2.02, midi: ch[3], vel: 0.115 });
  }

  for (let k = 0; k < BLOSSOM_MELODY[i].length; k++) {
    const [b, m, v] = BLOSSOM_MELODY[i][k];
    out.push({
      inst: 'piano',
      beat: b + 0.012 + (r(10 + k) - 0.5) * 0.025,
      midi: cycle % 2 === 1 && m >= 79 ? m - 12 : m,
      vel: 0.23 * v * (0.92 + r(20 + k) * 0.16),
    });
  }

  const harpB = [0.5, 1.5, 2.5];
  const harpI = [2, 3, 1];
  for (let k = 0; k < 3; k++) {
    if (r(30 + k) < 0.2) continue;
    out.push({ inst: 'harp', beat: harpB[k], midi: ch[harpI[k]] + 12, vel: 0.135 * (0.9 + r(40 + k) * 0.2) });
  }

  if (i % 4 === 3) {
    out.push({ inst: 'bell', beat: 2.5, midi: ch[3] + 24, vel: 0.12 });
  }

  const fl = BLOSSOM_FLUTE[i];
  if (fl) {
    for (const [b, m, v, d] of fl) {
      out.push({ inst: 'flute', beat: b + 0.02, midi: m, vel: v, durBeats: d });
    }
  }

  if (i % 4 === 0) {
    out.push({ inst: 'pad', beat: 0.02, midi: ch[0] + 12, vel: 0.038, durBeats: 11.4 });
  }
  return out;
}

// ============================================================================
// THEME 5: IN-GAME 4 — "Golden Hour" (A Major / F#m9, 16 bars, 78 BPM, 4/4)
// ============================================================================
const LANTERN_CHORDS = [
  [45, 52, 56, 61], [44, 52, 56, 59], [42, 49, 54, 57], [38, 45, 52, 57],
  [45, 52, 57, 61], [40, 47, 52, 59], [42, 49, 56, 57], [38, 45, 54, 57],
  [38, 45, 52, 57], [40, 47, 56, 59], [42, 49, 56, 61], [44, 52, 59, 61],
  [38, 45, 52, 57], [40, 47, 52, 59], [45, 52, 57, 59], [45, 52, 56, 61],
];

const LANTERN_MELODY = [
  [[0, 81, 0.90], [1.5, 80, 0.82], [2.5, 76, 0.80]],
  [[0, 78, 0.86], [2, 76, 0.78]],
  [[0, 73, 0.86], [1.5, 76, 0.82], [2.5, 78, 0.84]],
  [[0, 81, 0.90], [2.5, 78, 0.78]],
  [[0, 76, 0.86], [2, 73, 0.78], [3, 74, 0.76]],
  [[0, 76, 0.86], [2, 71, 0.74]],
  [[0, 73, 0.84], [1.5, 74, 0.80], [2.5, 76, 0.82]],
  [[0, 78, 0.86], [2.5, 76, 0.78]],
  [[0, 81, 0.92], [1.5, 83, 0.86], [2.5, 85, 0.92]],
  [[0, 83, 0.88], [2, 80, 0.80]],
  [[0, 81, 0.90], [1.5, 78, 0.82], [2.5, 76, 0.80]],
  [[0, 78, 0.86], [2, 76, 0.78]],
  [[0, 74, 0.86], [1.5, 76, 0.82], [2.5, 78, 0.84]],
  [[0, 76, 0.84], [2.5, 71, 0.74]],
  [[0, 73, 0.86], [2, 76, 0.82]],
  [[0, 81, 0.86]],
];

const LANTERN_FLUTE = {
  0: [[2.5, 76, 0.082, 1.5]],
  1: [[0, 78, 0.086, 1.9], [2, 76, 0.080, 1.8]],
  3: [[2.0, 85, 0.086, 1.8]],
  5: [[2.0, 83, 0.082, 1.8]],
  7: [[2.5, 81, 0.084, 1.4]],
  8: [[0, 81, 0.088, 1.4], [1.5, 83, 0.088, 1.0], [2.5, 85, 0.092, 1.4]],
  9: [[0, 83, 0.086, 1.9], [2, 80, 0.080, 1.7]],
  12: [[2.5, 78, 0.084, 1.4]],
  15: [[0, 81, 0.088, 3.4]],
};

function lanternBarNotes(bar) {
  const i = ((bar % 16) + 16) % 16;
  const cycle = Math.floor(bar / 16);
  const r = (k) => hash(bar + 719, k);
  const out = [];
  const ch = LANTERN_CHORDS[i];

  const lhBeats = [0, 0.75, 1.5, 2.5, 3.25];
  const lhIdx = [0, 1, 2, 3, 2];
  for (let k = 0; k < lhBeats.length; k++) {
    if (cycle % 2 === 1 && k === 4 && r(k) < 0.3) continue;
    out.push({
      inst: 'piano',
      beat: lhBeats[k] + (k ? (r(10 + k) - 0.5) * 0.025 : 0),
      midi: ch[lhIdx[k]],
      vel: (k === 0 ? 0.25 : 0.13) * (0.92 + r(20 + k) * 0.16),
    });
  }

  for (let k = 0; k < LANTERN_MELODY[i].length; k++) {
    const [b, m, v] = LANTERN_MELODY[i][k];
    out.push({
      inst: 'piano',
      beat: b + 0.012 + (r(30 + k) - 0.5) * 0.025,
      midi: cycle % 2 === 1 && m >= 83 ? m - 12 : m,
      vel: 0.23 * v * (0.92 + r(40 + k) * 0.16),
    });
  }

  const harpB = [0.5, 1.5, 2.5, 3.5];
  const harpI = [2, 3, 1, 2];
  for (let k = 0; k < harpB.length; k++) {
    if (r(50 + k) < 0.24) continue;
    out.push({ inst: 'harp', beat: harpB[k], midi: ch[harpI[k]] + 12, vel: 0.135 * (0.9 + r(60 + k) * 0.2) });
  }

  if (i % 2 === 1) {
    out.push({ inst: 'bell', beat: 3.0, midi: ch[2] + 24, vel: 0.125 });
  }

  const fl = LANTERN_FLUTE[i];
  if (fl) {
    for (const [b, m, v, d] of fl) {
      out.push({ inst: 'flute', beat: b, midi: m, vel: v, durBeats: d });
    }
  }

  if (i % 4 === 0) {
    out.push({ inst: 'pad', beat: 0.02, midi: ch[0], vel: 0.044, durBeats: 15.2 });
    out.push({ inst: 'pad', beat: 0.02, midi: ch[1], vel: 0.030, durBeats: 15.2 });
  }
  return out;
}

// ============================================================================
// THEME 6: IN-GAME 5 — "Starlit Echo" (G Major / Em9, 16 bars, 68 BPM, 4/4)
// ============================================================================
const DREAM_CHORDS = [
  [43, 50, 54, 59], [42, 47, 54, 57], [40, 47, 54, 55], [48, 55, 59, 62],
  [43, 50, 57, 59], [45, 52, 57, 60], [48, 55, 59, 64], [50, 57, 60, 64],
  [40, 47, 54, 55], [47, 54, 57, 62], [48, 55, 59, 62], [43, 50, 54, 59],
  [45, 52, 55, 59], [47, 54, 59, 62], [48, 55, 57, 62], [43, 50, 57, 62],
];

const DREAM_MELODY = [
  [[0, 79, 0.88], [2.5, 78, 0.78]],
  [[0, 74, 0.84], [2, 76, 0.78]],
  [[0, 79, 0.86], [1.5, 83, 0.90], [3, 81, 0.80]],
  [[0, 79, 0.86], [2.5, 76, 0.76]],
  [[0, 74, 0.84], [2, 79, 0.82], [3.5, 78, 0.74]],
  [[0, 76, 0.84], [2.5, 72, 0.76]],
  [[0, 74, 0.82], [2, 76, 0.80], [3, 79, 0.82]],
  [[0, 78, 0.82], [2.5, 74, 0.72]],
  [[0, 83, 0.90], [2, 81, 0.82], [3, 79, 0.78]],
  [[0, 78, 0.86], [2.5, 74, 0.76]],
  [[0, 76, 0.86], [1.5, 79, 0.84], [3, 83, 0.88]],
  [[0, 81, 0.86], [2.5, 79, 0.78]],
  [[0, 76, 0.84], [2, 74, 0.78]],
  [[0, 71, 0.80], [2, 74, 0.78], [3, 76, 0.80]],
  [[0, 74, 0.84], [2.5, 71, 0.74]],
  [[0, 74, 0.80]],
];

const DREAM_BELLS = [
  [[1.5, 86, 0.13], [3.5, 91, 0.13]], [[3.0, 86, 0.12]], [[2.5, 91, 0.14]], [[1.5, 88, 0.13], [3.5, 86, 0.12]],
  [[3.0, 90, 0.13]], [[2.0, 88, 0.12]], [[2.5, 91, 0.14], [3.5, 88, 0.12]], [[3.0, 86, 0.12]],
  [[1.5, 95, 0.13], [3.5, 91, 0.13]], [[3.0, 90, 0.12]], [[2.5, 91, 0.14]], [[1.5, 90, 0.13], [3.5, 86, 0.12]],
  [[3.0, 88, 0.13]], [[2.5, 86, 0.12]], [[2.0, 88, 0.13], [3.5, 83, 0.12]], [[1.5, 91, 0.14], [3.0, 86, 0.12]],
];

function dreamBarNotes(bar) {
  const i = ((bar % 16) + 16) % 16;
  const cycle = Math.floor(bar / 16);
  const r = (k) => hash(bar + 907, k);
  const out = [];
  const ch = DREAM_CHORDS[i];

  const lhBeats = [0, 1.0, 2.0, 3.0];
  const lhIdx = [0, 1, 2, 3];
  for (let k = 0; k < lhBeats.length; k++) {
    if (k > 1 && cycle % 2 === 1 && r(k) < 0.25) continue;
    out.push({
      inst: 'piano',
      beat: lhBeats[k] + (k ? (r(10 + k) - 0.5) * 0.03 : 0),
      midi: ch[lhIdx[k]],
      vel: (k === 0 ? 0.24 : 0.13) * (0.9 + r(20 + k) * 0.2),
    });
  }

  for (let k = 0; k < DREAM_MELODY[i].length; k++) {
    const [b, m, v] = DREAM_MELODY[i][k];
    out.push({
      inst: 'piano',
      beat: b + 0.015 + (r(30 + k) - 0.5) * 0.03,
      midi: cycle % 2 === 1 && m >= 81 ? m - 12 : m,
      vel: 0.23 * v * (0.9 + r(40 + k) * 0.2),
    });
  }

  const harpBeats = [0.5, 2.25, 3.5];
  const harpIdx = [2, 3, 1];
  for (let k = 0; k < harpBeats.length; k++) {
    if (r(50 + k) < 0.22) continue;
    out.push({
      inst: 'harp',
      beat: harpBeats[k] + (r(60 + k) - 0.5) * 0.02,
      midi: ch[harpIdx[k]] + 12,
      vel: 0.13 * (0.9 + r(70 + k) * 0.2),
    });
  }

  for (let k = 0; k < DREAM_BELLS[i].length; k++) {
    const [b, m, v] = DREAM_BELLS[i][k];
    out.push({ inst: 'bell', beat: b, midi: m, vel: v * (0.9 + r(80 + k) * 0.2) });
  }

  if (i % 4 === 0) {
    out.push({ inst: 'pad', beat: 0.02, midi: ch[0], vel: 0.048, durBeats: 15.2 });
    out.push({ inst: 'pad', beat: 0.02, midi: ch[1], vel: 0.032, durBeats: 15.2 });
  }
  return out;
}

const THEMES = {
  menu: { name: 'Sunlit Mist', bpm: 72, bars: 16, beatsPerBar: 4, chords: MENU_CHORDS, barNotes: menuBarNotes },
  dream: { name: 'Starlit Echo', bpm: 68, bars: 16, beatsPerBar: 4, chords: DREAM_CHORDS, barNotes: dreamBarNotes },
  game: { name: 'Leafpath Meadow', bpm: 84, bars: 24, beatsPerBar: 4, chords: GAME_CHORDS, barNotes: gameBarNotes },
  breeze: { name: 'Morning Brook', bpm: 90, bars: 16, beatsPerBar: 4, chords: BREEZE_CHORDS, barNotes: breezeBarNotes },
  blossom: { name: 'Petal Drift', bpm: 76, bars: 16, beatsPerBar: 3, chords: BLOSSOM_CHORDS, barNotes: blossomBarNotes },
  lantern: { name: 'Golden Hour', bpm: 78, bars: 16, beatsPerBar: 4, chords: LANTERN_CHORDS, barNotes: lanternBarNotes },
};

const GAME_PLAYLIST = ['dream', 'game', 'breeze', 'blossom', 'lantern'];

// ============================================================================
// INSTRUMENT SYNTHESIS (Mono at NOTE_SR, Peak-Normalised)
// ============================================================================
function normalize(buf) {
  let peak = 0;
  for (let i = 0; i < buf.length; i++) {
    const a = Math.abs(buf[i]);
    if (a > peak) peak = a;
  }
  const g = 1 / (peak || 1);
  for (let i = 0; i < buf.length; i++) buf[i] *= g;
  return buf;
}

function synthPiano(midi) {
  const sr = NOTE_SR;
  const f = 440 * Math.pow(2, (midi - 69) / 12);
  const dur = Math.max(3.0, Math.min(7.2, 7.2 - (midi - 36) * 0.072));
  const n = Math.floor(sr * dur);
  const out = new Float32Array(n);
  const B = 0.000075 * Math.pow(2, (midi - 40) / 12);
  const d0 = 0.52 + Math.max(0, midi - 40) * 0.02;
  const maxK = Math.max(3, Math.min(14, Math.floor(4200 / f)));

  for (let k = 1; k <= maxK; k++) {
    const fk = f * k * Math.sqrt(1 + B * k * k);
    if (fk > sr * 0.45) break;
    const amp = Math.pow(k, -1.85) * Math.abs(Math.sin((Math.PI * k) / 8.3)) / Math.abs(Math.sin(Math.PI / 8.3));
    const dk = d0 * (1 + 0.38 * (k - 1));
    const rFast = Math.exp((-dk * 2.9) / sr);
    const rSlow = Math.exp((-dk * 0.65) / sr);
    for (let s = 0; s < 2; s++) {
      const cents = (s ? 1 : -1) * (0.45 + 0.1 * k);
      const w = (2 * Math.PI * fk * Math.pow(2, cents / 1200)) / sr;
      const c2 = 2 * Math.cos(w);
      const ph = hash(midi, k * 2 + s) * 6.283;
      let y1 = Math.sin(ph - w);
      let y2 = Math.sin(ph - 2 * w);
      let eF = 0.58 * amp * 0.5;
      let eS = 0.42 * amp * 0.5;
      for (let i = 0; i < n; i++) {
        const y = c2 * y1 - y2;
        y2 = y1; y1 = y;
        out[i] += y * (eF + eS);
        eF *= rFast; eS *= rSlow;
      }
    }
  }

  let seed = (midi * 2654435761) >>> 0;
  let lp = 0;
  const thump = 0.022 * Math.min(1, 220 / f + 0.3);
  const att = Math.floor(sr * 0.005);
  const rel = Math.floor(sr * 0.55);
  for (let i = 0; i < n; i++) {
    if (i < sr * 0.035) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      lp += ((seed / 2147483648 - 1) - lp) * 0.14;
      out[i] += lp * thump * Math.exp(-i / (sr * 0.007));
    }
    if (i < att) out[i] *= i / att;
    if (i > n - rel) out[i] *= (n - i) / rel;
  }
  return normalize(out);
}

function synthHarp(midi) {
  const sr = NOTE_SR;
  const f = 440 * Math.pow(2, (midi - 69) / 12);
  const dur = Math.max(2.2, Math.min(4.2, 4.2 - (midi - 48) * 0.04));
  const n = Math.floor(sr * dur);
  const out = new Float32Array(n);

  const dLen = Math.max(4, Math.floor(sr / f));
  const ring = new Float32Array(dLen);
  let seed = ((midi * 747796405) ^ 0x517cc1b7) >>> 0;
  let initLp = 0;
  for (let i = 0; i < dLen; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const white = seed / 2147483648 - 1;
    initLp += (white - initLp) * 0.45;
    ring[i] = initLp * 0.72 + Math.sin((2 * Math.PI * i) / dLen) * 0.28;
  }

  const damp = Math.min(0.9978, 0.9935 + Math.max(0, 76 - midi) * 0.00012);
  let idx = 0;
  let prev = 0;
  const wBody = (2 * Math.PI * f) / sr;
  const bodyDecay = Math.exp(-3.2 / sr);
  let bEnv = 0.14;
  const att = Math.floor(sr * 0.003);
  const rel = Math.floor(sr * 0.35);

  for (let i = 0; i < n; i++) {
    const cur = ring[idx];
    const next = (0.54 * cur + 0.46 * prev) * damp;
    prev = cur;
    ring[idx] = next;
    idx = (idx + 1) % dLen;

    let sample = cur + Math.sin(wBody * i) * bEnv;
    bEnv *= bodyDecay;
    if (i < att) sample *= i / att;
    if (i > n - rel) sample *= (n - i) / rel;
    out[i] = sample;
  }
  return normalize(out);
}

function synthBell(midi) {
  const sr = NOTE_SR;
  const f = 440 * Math.pow(2, (midi - 69) / 12);
  const dur = Math.max(3.2, Math.min(5.0, 5.0 - (midi - 72) * 0.05));
  const n = Math.floor(sr * dur);
  const out = new Float32Array(n);

  const ratios = [1, 2, 3, 4.02, 5.98];
  const amps = [1.0, 0.38, 0.14, 0.09, 0.04];
  const decays = [0.78, 1.35, 2.2, 3.1, 4.4];

  for (let k = 0; k < ratios.length; k++) {
    const fk = f * ratios[k];
    if (fk > sr * 0.45) break;
    const r = Math.exp(-decays[k] / sr);
    const voices = k < 2 ? 2 : 1;
    for (let s = 0; s < voices; s++) {
      const cents = voices === 2 ? (s ? 0.6 : -0.6) : 0;
      const w = (2 * Math.PI * fk * Math.pow(2, cents / 1200)) / sr;
      const c2 = 2 * Math.cos(w);
      const ph = hash(midi + 300, k * 2 + s) * 6.283;
      let y1 = Math.sin(ph - w);
      let y2 = Math.sin(ph - 2 * w);
      let e = amps[k] / voices;
      for (let i = 0; i < n; i++) {
        const y = c2 * y1 - y2;
        y2 = y1; y1 = y;
        out[i] += y * e;
        e *= r;
      }
    }
  }

  const att = Math.floor(sr * 0.002);
  const rel = Math.floor(sr * 0.45);
  for (let i = 0; i < n; i++) {
    if (i < att) out[i] *= i / att;
    if (i > n - rel) out[i] *= (n - i) / rel;
  }
  return normalize(out);
}

const sampleCache = new Map();
function getSample(inst, midi) {
  const key = `${inst}:${midi}`;
  let buf = sampleCache.get(key);
  if (!buf) {
    if (inst === 'harp') buf = synthHarp(midi);
    else if (inst === 'bell') buf = synthBell(midi);
    else buf = synthPiano(midi);
    sampleCache.set(key, buf);
  }
  return buf;
}

function createPianoTask(midi) {
  const sr = NOTE_SR;
  const f = 440 * Math.pow(2, (midi - 69) / 12);
  const dur = Math.max(3.0, Math.min(7.2, 7.2 - (midi - 36) * 0.072));
  const n = Math.floor(sr * dur);
  const out = new Float32Array(n);
  const B = 0.000075 * Math.pow(2, (midi - 40) / 12);
  const d0 = 0.52 + Math.max(0, midi - 40) * 0.02;
  const maxK = Math.max(3, Math.min(14, Math.floor(4200 / f)));
  let k = 1;
  return () => {
    if (k <= maxK) {
      const fk = f * k * Math.sqrt(1 + B * k * k);
      if (fk > sr * 0.45) {
        k = maxK + 1;
        return false;
      }
      const amp = Math.pow(k, -1.85) * Math.abs(Math.sin((Math.PI * k) / 8.3)) / Math.abs(Math.sin(Math.PI / 8.3));
      const dk = d0 * (1 + 0.38 * (k - 1));
      const rFast = Math.exp((-dk * 2.9) / sr);
      const rSlow = Math.exp((-dk * 0.65) / sr);
      for (let s = 0; s < 2; s++) {
        const cents = (s ? 1 : -1) * (0.45 + 0.1 * k);
        const w = (2 * Math.PI * fk * Math.pow(2, cents / 1200)) / sr;
        const c2 = 2 * Math.cos(w);
        const ph = hash(midi, k * 2 + s) * 6.283;
        let y1 = Math.sin(ph - w);
        let y2 = Math.sin(ph - 2 * w);
        let eF = 0.58 * amp * 0.5;
        let eS = 0.42 * amp * 0.5;
        for (let i = 0; i < n; i++) {
          const y = c2 * y1 - y2;
          y2 = y1; y1 = y;
          out[i] += y * (eF + eS);
          eF *= rFast; eS *= rSlow;
        }
      }
      k++;
      return false;
    }
    let seed = (midi * 2654435761) >>> 0;
    let lp = 0;
    const thump = 0.022 * Math.min(1, 220 / f + 0.3);
    const att = Math.floor(sr * 0.005);
    const rel = Math.floor(sr * 0.55);
    for (let i = 0; i < n; i++) {
      if (i < sr * 0.035) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        lp += ((seed / 2147483648 - 1) - lp) * 0.14;
        out[i] += lp * thump * Math.exp(-i / (sr * 0.007));
      }
      if (i < att) out[i] *= i / att;
      if (i > n - rel) out[i] *= (n - i) / rel;
    }
    sampleCache.set(`piano:${midi}`, normalize(out));
    return true;
  };
}

function createHarpTask(midi) {
  const sr = NOTE_SR;
  const f = 440 * Math.pow(2, (midi - 69) / 12);
  const dur = Math.max(2.2, Math.min(4.2, 4.2 - (midi - 48) * 0.04));
  const n = Math.floor(sr * dur);
  const out = new Float32Array(n);
  const dLen = Math.max(4, Math.floor(sr / f));
  const ring = new Float32Array(dLen);
  let seed = ((midi * 747796405) ^ 0x517cc1b7) >>> 0;
  let initLp = 0;
  for (let i = 0; i < dLen; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const white = seed / 2147483648 - 1;
    initLp += (white - initLp) * 0.45;
    ring[i] = initLp * 0.72 + Math.sin((2 * Math.PI * i) / dLen) * 0.28;
  }
  const damp = Math.min(0.9978, 0.9935 + Math.max(0, 76 - midi) * 0.00012);
  let idx = 0;
  let prev = 0;
  const wBody = (2 * Math.PI * f) / sr;
  const bodyDecay = Math.exp(-3.2 / sr);
  let bEnv = 0.14;
  const att = Math.floor(sr * 0.003);
  const rel = Math.floor(sr * 0.35);
  let cursor = 0;
  const SLICE = 16384;
  return () => {
    const end = Math.min(n, cursor + SLICE);
    for (let i = cursor; i < end; i++) {
      const cur = ring[idx];
      const next = (0.54 * cur + 0.46 * prev) * damp;
      prev = cur;
      ring[idx] = next;
      idx = (idx + 1) % dLen;
      let sample = cur + Math.sin(wBody * i) * bEnv;
      bEnv *= bodyDecay;
      if (i < att) sample *= i / att;
      if (i > n - rel) sample *= (n - i) / rel;
      out[i] = sample;
    }
    cursor = end;
    if (cursor < n) return false;
    sampleCache.set(`harp:${midi}`, normalize(out));
    return true;
  };
}

function createBellTask(midi) {
  const sr = NOTE_SR;
  const f = 440 * Math.pow(2, (midi - 69) / 12);
  const dur = Math.max(3.2, Math.min(5.0, 5.0 - (midi - 72) * 0.05));
  const n = Math.floor(sr * dur);
  const out = new Float32Array(n);
  const ratios = [1, 2, 3, 4.02, 5.98];
  const amps = [1.0, 0.38, 0.14, 0.09, 0.04];
  const decays = [0.78, 1.35, 2.2, 3.1, 4.4];
  let k = 0;
  return () => {
    if (k < ratios.length) {
      const fk = f * ratios[k];
      if (fk > sr * 0.45) {
        k = ratios.length;
        return false;
      }
      const r = Math.exp(-decays[k] / sr);
      const voices = k < 2 ? 2 : 1;
      for (let s = 0; s < voices; s++) {
        const cents = voices === 2 ? (s ? 0.6 : -0.6) : 0;
        const w = (2 * Math.PI * fk * Math.pow(2, cents / 1200)) / sr;
        const c2 = 2 * Math.cos(w);
        const ph = hash(midi + 300, k * 2 + s) * 6.283;
        let y1 = Math.sin(ph - w);
        let y2 = Math.sin(ph - 2 * w);
        let e = amps[k] / voices;
        for (let i = 0; i < n; i++) {
          const y = c2 * y1 - y2;
          y2 = y1; y1 = y;
          out[i] += y * e;
          e *= r;
        }
      }
      k++;
      return false;
    }
    const att = Math.floor(sr * 0.002);
    const rel = Math.floor(sr * 0.45);
    for (let i = 0; i < n; i++) {
      if (i < att) out[i] *= i / att;
      if (i > n - rel) out[i] *= (n - i) / rel;
    }
    sampleCache.set(`bell:${midi}`, normalize(out));
    return true;
  };
}

function createSampleTask(inst, midi) {
  if (inst === 'harp') return createHarpTask(midi);
  if (inst === 'bell') return createBellTask(midi);
  return createPianoTask(midi);
}

const reverbCache = new Map();
function createReverbTask(sr) {
  if (reverbCache.has(sr)) return () => true;
  const n = Math.floor(sr * 5.2);
  const pre = Math.floor(sr * 0.028);
  const ch0 = new Float32Array(n);
  const ch1 = new Float32Array(n);
  const channels = [ch0, ch1];
  let s = 48271;
  let c = 0;
  let i = pre;
  let lp = 0;
  const SLICE = 16384;
  return () => {
    const d = channels[c];
    const end = Math.min(n, i + SLICE);
    for (; i < end; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const rnd = s / 2147483648 - 1;
      const t = (i - pre) / sr;
      lp += (rnd - lp) * (0.04 + 0.16 * Math.exp(-t * 1.6));
      d[i] = lp * Math.exp(-t * 1.28) * Math.min(1, t / 0.04);
    }
    if (i < n) return false;
    c++;
    if (c < 2) {
      i = pre;
      lp = 0;
      return false;
    }
    reverbCache.set(sr, channels);
    return true;
  };
}

// Prioritized warmup: 'menu' first, then 'dream' (first in-game track), then the remaining tracks.
const { WARMUP_QUEUE, MENU_WARM_COUNT, DREAM_WARM_COUNT } = (() => {
  const seen = new Set();
  const list = [];
  const addTheme = (id) => {
    const th = THEMES[id];
    for (let bar = 0; bar < th.bars * 2; bar++) {
      for (const n of th.barNotes(bar)) {
        if (n.inst === 'pad' || n.inst === 'flute') continue;
        const k = `${n.inst}:${n.midi}`;
        if (seen.has(k)) continue;
        seen.add(k);
        list.push([n.inst, n.midi]);
      }
    }
    for (const ch of th.chords) {
      for (const m of ch) {
        for (const [inst, midi] of [['bell', m + 24], ['piano', m]]) {
          const k = `${inst}:${midi}`;
          if (!seen.has(k)) { seen.add(k); list.push([inst, midi]); }
        }
      }
    }
  };

  addTheme('menu');
  const menuCount = list.length;
  addTheme('dream');
  const dreamCount = list.length;
  for (const id of ['game', 'breeze', 'blossom', 'lantern']) addTheme(id);

  return { WARMUP_QUEUE: list, MENU_WARM_COUNT: menuCount, DREAM_WARM_COUNT: dreamCount };
})();

// ============================================================================
// AUDIO BUS: LUSH HALL REVERB + STEREO PING-PONG ECHO + 6 THEME BUSES
// ============================================================================
function makeReverb(ctx) {
  const sr = ctx.sampleRate;
  const n = Math.floor(sr * 5.2);
  const buf = ctx.createBuffer(2, n, sr);
  const cached = reverbCache.get(sr);
  if (cached) {
    buf.getChannelData(0).set(cached[0]);
    buf.getChannelData(1).set(cached[1]);
    return buf;
  }
  let s = 48271;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2147483648 - 1);
  const pre = Math.floor(sr * 0.028);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let lp = 0;
    for (let i = pre; i < n; i++) {
      const t = (i - pre) / sr;
      lp += (rnd() - lp) * (0.04 + 0.16 * Math.exp(-t * 1.6));
      d[i] = lp * Math.exp(-t * 1.28) * Math.min(1, t / 0.04);
    }
  }
  return buf;
}

function createThemeBus(ctx, out, fxRevIn, fxEchoIn, isInitial) {
  const M = CONFIG.audio.music;
  const dryBus = ctx.createGain();
  dryBus.gain.value = isInitial ? 1 : 0;
  dryBus.connect(out);

  const dryToRev = ctx.createGain();
  dryToRev.gain.value = 0.72;
  dryBus.connect(dryToRev);
  dryToRev.connect(fxRevIn);

  const echoBus = ctx.createGain();
  echoBus.gain.value = isInitial ? 1 : 0;
  echoBus.connect(fxEchoIn);

  const echoToRev = ctx.createGain();
  echoToRev.gain.value = 0.45;
  echoBus.connect(echoToRev);
  echoBus.connect(fxRevIn);

  const inst = {};
  const specs = [
    ['piano', M.pianoVol ?? 1.0, 1.0, 0.24],
    ['harp', M.harpVol ?? 0.82, 0.90, 0.46],
    ['bell', M.bellVol ?? 0.12, 0.55, 0.95],
    ['flute', M.fluteVol ?? 1.36, 0.78, 0.58],
    ['pad', M.padVol ?? 0.66, 0.88, 0.0],
  ];
  for (const [key, vol, dryW, echoW] of specs) {
    const g = ctx.createGain();
    g.gain.value = vol;
    const gDry = ctx.createGain();
    gDry.gain.value = dryW;
    g.connect(gDry);
    gDry.connect(dryBus);
    if (echoW > 0) {
      const gEcho = ctx.createGain();
      gEcho.gain.value = echoW;
      g.connect(gEcho);
      gEcho.connect(echoBus);
    }
    inst[key] = g;
  }

  return { dryBus, echoBus, inst };
}

function buildBus(ctx, initialTrack) {
  const M = CONFIG.audio.music;
  const out = ctx.createGain();
  out.gain.value = 0;
  out.connect(ctx.destination);

  // Lush 5.2s Hall Reverb
  const fxRevIn = ctx.createGain();
  const conv = ctx.createConvolver();
  conv.buffer = makeReverb(ctx);
  const wetRev = ctx.createGain();
  wetRev.gain.value = M.reverb ?? 0.72;
  fxRevIn.connect(conv);
  conv.connect(wetRev);
  wetRev.connect(out);

  // Stereo Ping-Pong Echo
  const fxEchoIn = ctx.createGain();
  const delayL = ctx.createDelay(2.0);
  const delayR = ctx.createDelay(2.0);
  delayL.delayTime.value = 0.375;
  delayR.delayTime.value = 0.5;

  const lpL = ctx.createBiquadFilter();
  lpL.type = 'lowpass';
  lpL.frequency.value = 2400;
  lpL.Q.value = 0.5;

  const lpR = ctx.createBiquadFilter();
  lpR.type = 'lowpass';
  lpR.frequency.value = 2100;
  lpR.Q.value = 0.5;

  const fbL = ctx.createGain();
  fbL.gain.value = 0.28;
  const fbR = ctx.createGain();
  fbR.gain.value = 0.25;

  fxEchoIn.connect(delayL);
  delayL.connect(lpL);
  lpL.connect(fbL);
  fbL.connect(delayR);
  delayR.connect(lpR);
  lpR.connect(fbR);
  fbR.connect(delayL);

  const merger = ctx.createChannelMerger(2);
  lpL.connect(merger, 0, 0);
  lpR.connect(merger, 0, 1);

  const wetEcho = ctx.createGain();
  wetEcho.gain.value = M.echo ?? 0.52;
  merger.connect(wetEcho);
  wetEcho.connect(out);

  const echoTailToRev = ctx.createGain();
  echoTailToRev.gain.value = 0.38;
  wetEcho.connect(echoTailToRev);
  echoTailToRev.connect(fxRevIn);

  const scenes = Object.fromEntries(
    Object.keys(THEMES).map((id) => [id, createThemeBus(ctx, out, fxRevIn, fxEchoIn, initialTrack === id)]),
  );

  // Shared 2s loopable soft breath noise buffer for bamboo/wooden flute chiff & air
  const bLen = Math.floor(ctx.sampleRate * 2.0);
  const breathBuffer = ctx.createBuffer(1, bLen, ctx.sampleRate);
  const bd = breathBuffer.getChannelData(0);
  let bSeed = 0x91e10da5;
  let bLp = 0;
  for (let i = 0; i < bLen; i++) {
    bSeed = (Math.imul(bSeed, 1664525) + 1013904223) >>> 0;
    bLp += ((bSeed / 2147483648 - 1) - bLp) * 0.28;
    bd[i] = bLp;
  }

  return { out, scenes, breathBuffer, buffers: new Map(), activeVoices: new Set() };
}

function bufferFor(ctx, bus, inst, midi) {
  const key = `${inst}:${midi}`;
  let b = bus.buffers.get(key);
  if (!b) {
    const d = getSample(inst, midi);
    b = ctx.createBuffer(1, d.length, NOTE_SR);
    b.getChannelData(0).set(d);
    bus.buffers.set(key, b);
  }
  return b;
}

function playPad(ctx, bus, sb, t, midi, vel, durSec) {
  const bright = clamp(CONFIG.audio.music.brightness ?? 1.07, 0.5, 1.5);
  const f = 440 * Math.pow(2, (midi - 69) / 12);
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  osc1.type = 'triangle';
  osc2.type = 'sine';
  osc1.frequency.setValueAtTime(f * Math.pow(2, -4 / 1200), t);
  osc2.frequency.setValueAtTime(f * Math.pow(2, 4 / 1200), t);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(640 * bright, t);
  lp.Q.value = 0.7;

  const g = ctx.createGain();
  const attack = Math.min(1.6, durSec * 0.28);
  const release = Math.min(2.4, durSec * 0.35);
  const sustainEnd = Math.max(t + attack + 0.1, t + durSec - release);

  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vel, t + attack);
  g.gain.setValueAtTime(vel, sustainEnd);
  g.gain.exponentialRampToValueAtTime(0.0001, sustainEnd + release);

  osc1.connect(lp);
  osc2.connect(lp);
  lp.connect(g);
  g.connect(sb.inst.pad);

  const ref = { osc1, osc2, g };
  bus.activeVoices.add(ref);
  osc1.onended = () => {
    bus.activeVoices.delete(ref);
    try { g.disconnect(); } catch {}
  };

  const stopAt = sustainEnd + release + 0.05;
  osc1.start(t);
  osc2.start(t);
  osc1.stop(stopAt);
  osc2.stop(stopAt);
}

function playFlute(ctx, bus, sb, t, midi, vel, durSec) {
  const bright = clamp(CONFIG.audio.music.brightness ?? 1.07, 0.5, 1.5);
  const f = 440 * Math.pow(2, (midi - 69) / 12);
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  osc1.type = 'sine';
  osc2.type = 'triangle';
  osc1.frequency.setValueAtTime(f * 0.993, t);
  osc1.frequency.exponentialRampToValueAtTime(f, t + 0.075);
  osc2.frequency.setValueAtTime(f * 2 * 0.993, t);
  osc2.frequency.exponentialRampToValueAtTime(f * 2, t + 0.075);

  const h2Gain = ctx.createGain();
  h2Gain.gain.value = 0.095;

  const lfo = ctx.createOscillator();
  lfo.frequency.setValueAtTime(4.8, t);
  const lfoGain = ctx.createGain();
  lfoGain.gain.setValueAtTime(0, t);
  lfoGain.gain.linearRampToValueAtTime(f * 0.0044, t + Math.min(0.65, durSec * 0.45));
  lfo.connect(lfoGain);
  lfoGain.connect(osc1.frequency);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(Math.min(3100, f * 3.2 * bright), t);
  lp.Q.value = 0.6;

  const g = ctx.createGain();
  const attack = Math.min(0.18, durSec * 0.25);
  const release = Math.min(0.45, durSec * 0.35);
  const sustainEnd = Math.max(t + attack + 0.05, t + durSec - release);

  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vel, t + attack);
  g.gain.setValueAtTime(vel * 0.9, sustainEnd);
  g.gain.exponentialRampToValueAtTime(0.0001, sustainEnd + release);

  osc1.connect(lp);
  osc2.connect(h2Gain);
  h2Gain.connect(lp);
  lp.connect(g);

  let breathSrc = null;
  if (bus.breathBuffer) {
    breathSrc = ctx.createBufferSource();
    breathSrc.buffer = bus.breathBuffer;
    breathSrc.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(f, t);
    bp.Q.value = 5.5;
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.0001, t);
    bg.gain.linearRampToValueAtTime(vel * 0.16, t + 0.035);
    bg.gain.linearRampToValueAtTime(vel * 0.055, t + 0.11);
    bg.gain.setValueAtTime(vel * 0.05, sustainEnd);
    bg.gain.exponentialRampToValueAtTime(0.0001, sustainEnd + release);
    breathSrc.connect(bp);
    bp.connect(bg);
    bg.connect(g);
  }

  if (ctx.createStereoPanner) {
    const pan = ctx.createStereoPanner();
    pan.pan.value = clamp((midi - 76) / 36, -0.38, 0.38);
    g.connect(pan);
    pan.connect(sb.inst.flute);
  } else {
    g.connect(sb.inst.flute);
  }

  const ref = { osc1, osc2, lfo, breathSrc, g };
  bus.activeVoices.add(ref);
  osc1.onended = () => {
    bus.activeVoices.delete(ref);
    try { g.disconnect(); } catch {}
  };

  const stopAt = sustainEnd + release + 0.05;
  osc1.start(t);
  osc2.start(t);
  lfo.start(t);
  if (breathSrc) breathSrc.start(t);
  osc1.stop(stopAt);
  osc2.stop(stopAt);
  lfo.stop(stopAt);
  if (breathSrc) breathSrc.stop(stopAt);
}

function playSample(ctx, bus, sb, t, inst, midi, vel) {
  const bright = clamp(CONFIG.audio.music.brightness ?? 1.07, 0.5, 1.5);
  const f = 440 * Math.pow(2, (midi - 69) / 12);
  const src = ctx.createBufferSource();
  src.buffer = bufferFor(ctx, bus, inst, midi);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 0.5;
  if (inst === 'bell') {
    lp.frequency.value = Math.max(1100, Math.min(7200, f * (2.6 + vel * 5) * bright));
  } else if (inst === 'harp') {
    lp.frequency.value = Math.max(850, Math.min(5800, f * (2.2 + vel * 6) * bright));
  } else {
    lp.frequency.value = Math.max(460, Math.min(4600, f * (1.8 + vel * 6.5) * bright));
  }

  const g = ctx.createGain();
  g.gain.value = vel;
  src.connect(lp);
  lp.connect(g);

  if (ctx.createStereoPanner) {
    const pan = ctx.createStereoPanner();
    const pVal = inst === 'bell'
      ? (midi - 72) / 30
      : inst === 'harp'
        ? ((midi % 2 ? 0.14 : -0.14) + (midi - 64) / 48)
        : (midi - 60) / 52;
    pan.pan.value = clamp(pVal, -0.55, 0.55);
    g.connect(pan);
    pan.connect(sb.inst[inst]);
  } else {
    g.connect(sb.inst[inst]);
  }
  src.start(t);
}

function scheduleBeatWindow(ctx, bus, trackId, st, now, beatsPerSec, fromBeat, toBeat) {
  const th = THEMES[trackId] || THEMES.dream;
  const bpb = th.beatsPerBar || 4;
  const sb = bus.scenes[trackId];
  const b0 = Math.max(0, Math.floor(fromBeat / bpb) - 1);
  const b1 = Math.floor(toBeat / bpb);

  for (let bar = b0; bar <= b1; bar++) {
    const phrasePos = bar % 8;
    const notes = th.barNotes(bar);
    for (const n of notes) {
      const rub = phrasePos === 7 && n.beat > bpb * 0.5 ? (n.beat - bpb * 0.5) * 0.032 : 0;
      const noteBeat = bar * bpb + n.beat + rub;
      if (noteBeat >= fromBeat && noteBeat < toBeat) {
        const t = now + (noteBeat - st.beatCursor) / beatsPerSec;
        if (t >= now - 0.02) {
          const safeT = Math.max(now, t);
          if (n.inst === 'pad') {
            playPad(ctx, bus, sb, safeT, n.midi, n.vel, (n.durBeats || 12) / beatsPerSec);
          } else if (n.inst === 'flute') {
            playFlute(ctx, bus, sb, safeT, n.midi, n.vel, (n.durBeats || 2) / beatsPerSec);
          } else {
            playSample(ctx, bus, sb, safeT, n.inst, n.midi, n.vel);
          }
        }
      }
    }
  }
}

export function createMusic({ audio, deferWarmup = false }) {
  const M = CONFIG.audio.music;
  let ctx = null;
  let bus = null;
  let activeScene = 'game'; // 'menu' | 'game'
  let activeGameTrack = GAME_PLAYLIST[0]; // starts on 'dream'

  const trackState = Object.fromEntries(
    Object.keys(THEMES).map((id) => [id, { beatCursor: 0, scheduledBeat: 0, lastTime: 0 }]),
  );

  let on = M.gain > 0;
  let paused = false;
  let volume = 0.75;
  let warmIdx = 0;
  let warmupAllowed = !deferWarmup;
  let inGameWarmupAllowed = !deferWarmup;
  let inGameWarmupTimer = 0;
  let activeSampleTask = null;
  let reverbTask = null;
  let reverbReady = false;
  let pumpHandle = 0;
  let pumpMode = 0; // 0 = none, 1 = rIC, 2 = timeout
  let disposed = false;

  function clearPump() {
    if (!pumpHandle) return;
    if (pumpMode === 1 && typeof cancelIdleCallback === 'function') cancelIdleCallback(pumpHandle);
    else clearTimeout(pumpHandle);
    pumpHandle = 0;
    pumpMode = 0;
  }

  function schedulePump() {
    if (disposed || paused || !warmupAllowed || pumpHandle) return;
    const menuDone = activeScene === 'menu' && warmIdx >= MENU_WARM_COUNT && reverbReady && !inGameWarmupAllowed;
    if (menuDone || (warmIdx >= WARMUP_QUEUE.length && reverbReady)) return;
    if (typeof requestIdleCallback === 'function') {
      pumpMode = 1;
      pumpHandle = requestIdleCallback(runWarmupSlice, { timeout: 60 });
    } else {
      pumpMode = 2;
      pumpHandle = setTimeout(runWarmupSlice, 16);
    }
  }

  function armInGameWarmupLater() {
    if (inGameWarmupAllowed || inGameWarmupTimer || disposed) return;
    inGameWarmupTimer = setTimeout(() => {
      inGameWarmupTimer = 0;
      inGameWarmupAllowed = true;
      schedulePump();
    }, 4000);
  }

  function runWarmupSlice() {
    pumpHandle = 0;
    pumpMode = 0;
    if (disposed || paused || !warmupAllowed) return;
    const budgetMs = activeScene === 'menu' && warmIdx >= MENU_WARM_COUNT ? 1.5 : 2.5;
    const t0 = performance.now();

    while (performance.now() - t0 < budgetMs) {
      if (warmIdx < MENU_WARM_COUNT) {
        if (!activeSampleTask) {
          const [inst, midi] = WARMUP_QUEUE[warmIdx];
          if (sampleCache.has(`${inst}:${midi}`)) {
            warmIdx++;
            continue;
          }
          activeSampleTask = createSampleTask(inst, midi);
        }
        if (activeSampleTask()) {
          activeSampleTask = null;
          warmIdx++;
        }
        continue;
      }

      if (!reverbReady) {
        const sr = (audio.context && audio.context.sampleRate) || CONFIG.audio.sampleRate || 48000;
        if (!reverbTask) reverbTask = createReverbTask(sr);
        if (reverbTask()) {
          reverbTask = null;
          reverbReady = true;
        }
        continue;
      }

      if (activeScene === 'menu' && !inGameWarmupAllowed) {
        armInGameWarmupLater();
        return;
      }

      if (warmIdx < WARMUP_QUEUE.length) {
        if (!activeSampleTask) {
          const [inst, midi] = WARMUP_QUEUE[warmIdx];
          if (sampleCache.has(`${inst}:${midi}`)) {
            warmIdx++;
            continue;
          }
          activeSampleTask = createSampleTask(inst, midi);
        }
        if (activeSampleTask()) {
          activeSampleTask = null;
          warmIdx++;
        }
        continue;
      }

      return;
    }

    schedulePump();
  }

  function setWarmupAllowed(v) {
    warmupAllowed = !!v;
    if (warmupAllowed) schedulePump();
    else clearPump();
  }

  function currentTrackId() {
    return activeScene === 'menu' ? 'menu' : activeGameTrack;
  }

  function effectiveGain() {
    const mv = audio.masterVolume !== undefined ? audio.masterVolume : 1;
    return on && !audio.muted && !paused ? M.gain * volume * mv : 0;
  }

  function applyCrossfade() {
    if (!bus || !ctx) return;
    const t = ctx.currentTime;
    const curId = currentTrackId();
    const tau = Math.max(0.15, (M.crossfade ?? 1.6) / 3);
    for (const id of Object.keys(THEMES)) {
      const target = id === curId ? 1 : 0;
      const sb = bus.scenes[id];
      sb.dryBus.gain.cancelScheduledValues(t);
      sb.dryBus.gain.setTargetAtTime(target, t, tau);
      sb.echoBus.gain.cancelScheduledValues(t);
      sb.echoBus.gain.setTargetAtTime(target, t, tau);
    }
  }

  function level() {
    if (!bus || !ctx) return;
    const t = ctx.currentTime;
    const target = effectiveGain();
    bus.out.gain.cancelScheduledValues(t);
    bus.out.gain.setTargetAtTime(target, t, target > 0 ? (M.fadeIn ?? 2.6) / 3 : 0.2);
  }

  function stopLiveVoices() {
    if (!bus || !ctx) return;
    const t = ctx.currentTime;
    for (const v of bus.activeVoices) {
      try {
        v.g.gain.cancelScheduledValues(t);
        v.g.gain.setTargetAtTime(0.0001, t, 0.12);
        v.osc1.stop(t + 0.5);
        if (v.osc2) v.osc2.stop(t + 0.5);
        if (v.lfo) v.lfo.stop(t + 0.5);
        if (v.breathSrc) v.breathSrc.stop(t + 0.5);
      } catch {}
    }
    bus.activeVoices.clear();
  }

  function resetTrackCursor(id) {
    const st = trackState[id];
    if (!st) return;
    st.beatCursor = 0;
    st.scheduledBeat = 0;
    st.lastTime = ctx ? ctx.currentTime : 0;
  }

  function setScene(name) {
    const next = name === 'menu' ? 'menu' : 'game';
    if (next === activeScene) return;
    activeScene = next;
    if (activeScene !== 'menu') inGameWarmupAllowed = true;
    const tid = currentTrackId();
    resetTrackCursor(tid);
    if (bus && ctx) {
      applyCrossfade();
    }
    schedulePump();
  }

  function nextTrack() {
    const idx = GAME_PLAYLIST.indexOf(activeGameTrack);
    activeGameTrack = GAME_PLAYLIST[(idx + 1) % GAME_PLAYLIST.length];
    if (activeScene === 'game') {
      resetTrackCursor(activeGameTrack);
      if (bus && ctx) applyCrossfade();
    }
    return activeGameTrack;
  }

  function tick() {
    if (paused) return;

    const tid = currentTrackId();
    if (tid === 'menu' && warmIdx < MENU_WARM_COUNT) return;
    if (tid !== 'menu' && warmIdx < DREAM_WARM_COUNT) return;

    const c = audio.context;
    if (!c || c.state !== 'running') return;

    if (!bus) {
      ctx = c;
      bus = buildBus(ctx, tid);
      resetTrackCursor(tid);
      applyCrossfade();
      level();
    }

    const th = THEMES[tid] || THEMES.dream;
    const bpb = th.beatsPerBar || 4;
    const st = trackState[tid];
    const now = ctx.currentTime;
    const dt = st.lastTime > 0 ? Math.min(0.25, Math.max(0, now - st.lastTime)) : 0;
    st.lastTime = now;

    if (!on || audio.muted) return;

    const bpm = th.bpm * clamp(M.tempoScale ?? 0.9, 0.65, 1.4);
    const beatsPerSec = bpm / 60;
    st.beatCursor += dt * beatsPerSec;

    const loopBeats = th.bars * bpb * Math.max(1, M.cyclesPerTrack ?? 1);
    if (activeScene === 'game' && M.autoCycle !== false && st.beatCursor >= loopBeats) {
      nextTrack();
      return;
    }

    const lookaheadBeats = 1.4 * beatsPerSec;
    const targetBeat = st.beatCursor + lookaheadBeats;
    if (targetBeat > st.scheduledBeat) {
      scheduleBeatWindow(ctx, bus, tid, st, now, beatsPerSec, st.scheduledBeat, targetBeat);
      st.scheduledBeat = targetBeat;
    }
  }

  const timer = setInterval(tick, 50);

  // ---- chime (gameplay feedback): harmonises with the active track's current chord ----
  const CHIME = {
    scrap: { inst: 'bell', lo: 79, hi: 91, vel: 0.14, notes: 1 },
    lantern: { inst: 'piano', lo: 45, hi: 59, vel: 0.20, notes: 1 },
    stamp: { inst: 'bell', lo: 67, hi: 84, vel: 0.15, notes: 2, gap: 0.16 },
  };
  const chimeCand = [];
  let chimeAt = -1;
  let chimeTurn = 0;

  function chime(kind = 'scrap') {
    const k = CHIME[kind] || CHIME.scrap;
    if (!bus || !ctx || ctx.state !== 'running' || !on || audio.muted || M.gain <= 0) return false;
    const now = ctx.currentTime;
    if (now - chimeAt < 0.25) return false;

    const tid = currentTrackId();
    const th = THEMES[tid] || THEMES.dream;
    const bpb = th.beatsPerBar || 4;
    const st = trackState[tid];
    const bar = Math.max(0, Math.floor(st.beatCursor / bpb));
    const chord = th.chords[bar % th.chords.length];

    chimeCand.length = 0;
    for (let m = k.lo; m <= k.hi; m++) {
      if (!sampleCache.has(`${k.inst}:${m}`)) continue;
      for (let j = 0; j < chord.length; j++) {
        if ((m - chord[j]) % 12 === 0) {
          chimeCand.push(m);
          break;
        }
      }
    }
    if (chimeCand.length === 0) return false;

    chimeAt = now;
    chimeTurn++;
    const sb = bus.scenes[tid];
    if (k.notes === 1) {
      playSample(ctx, bus, sb, now + 0.02, k.inst, chimeCand[(chimeTurn * 2) % chimeCand.length], k.vel);
    } else {
      const a = chimeCand.length > 1 ? chimeTurn % (chimeCand.length - 1) : 0;
      playSample(ctx, bus, sb, now + 0.02, k.inst, chimeCand[a], k.vel);
      if (chimeCand.length > 1) playSample(ctx, bus, sb, now + 0.02 + k.gap, k.inst, chimeCand[a + 1], k.vel * 1.1);
    }
    return true;
  }

  return {
    get on() { return on; },
    get volume() { return volume; },
    get scene() { return activeScene; },
    get track() { return currentTrackId(); },
    setScene,
    setWarmupAllowed,
    nextTrack,
    /** Gameplay feedback: chime('stamp' | 'scrap' | 'lantern'). Quiet, in the current chord, rate-limited. @returns true if it sounded */
    chime,
    toggle() { on = !on; level(); return on; },
    setEnabled(v) { on = !!v; level(); return on; },
    setVolume(v) { volume = Math.max(0, Math.min(1, Number.isFinite(+v) ? +v : 0.75)); level(); },
    setPaused(p) {
      paused = !!p;
      if (paused) {
        clearPump();
        stopLiveVoices();
      } else {
        if (ctx) {
          const st = trackState[currentTrackId()];
          if (st) st.lastTime = ctx.currentTime;
        }
        schedulePump();
      }
      level();
    },
    refresh() {
      if (audio.context && audio.context.state === 'running') {
        warmupAllowed = true;
        schedulePump();
      }
      level();
    },
    dispose() {
      disposed = true;
      clearPump();
      if (inGameWarmupTimer) {
        clearTimeout(inGameWarmupTimer);
        inGameWarmupTimer = 0;
      }
      clearInterval(timer);
      stopLiveVoices();
      if (bus) bus.out.disconnect();
    },
  };
}
