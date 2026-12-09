import * as THREE from 'three';
import { BASE_PALETTES, PALETTE_KEYS } from '../watercolor/palettes.js';

const MAX_LEAVES = 420;
const MIN_LEAVES = 16;
const WAKE_COUNT = 10;
const WISP_COUNT = 4;
const WISP_SEGS = 22;
const BOOST_STREAK_COUNT = 6;
const BOOST_STREAK_SEGS = 14;
const BOOST_RING_COUNT = 3;
const MAX_ART_SUB = 240;

// Shared builders for 2D Idle Leaf Art Registry (local coords in [-1, 1], order 0..1)
// part: 0=outline, 1=oval eye, 2=nose/blush, 3=smile mouth, 4=fine curve/heart/O/cat/tongue/ear/whisker/arrow
function makeArtOuterCircle(rnd) {
  const pts = [];
  const circleCount = 84;
  for (let i = 0; i < circleCount; i++) {
    const t = i / circleCount;
    const ang = -Math.PI * 0.5 - t * Math.PI * 2 + (rnd() - 0.5) * 0.018;
    const r = 0.92 + (rnd() - 0.5) * 0.018;
    pts.push({
      x: Math.cos(ang) * r,
      y: Math.sin(ang) * r,
      order: (i / Math.max(1, circleCount - 1)) * 0.56,
      part: 0,
    });
  }
  return pts;
}

function makeArtOvalEye(cx, cy, count, orderStart, orderSpan, rx = 0.085, ry = 0.12) {
  const pts = [];
  for (let i = 0; i < count; i++) {
    const a = ((i - 1) / Math.max(1, count - 1)) * Math.PI * 2;
    const isCenter = i === 0;
    const ringScale = i % 2 === 0 ? 1.0 : 0.62;
    pts.push({
      x: cx + (isCenter ? 0 : Math.cos(a) * rx * ringScale),
      y: cy + (isCenter ? 0 : Math.sin(a) * ry * ringScale),
      order: orderStart + (i / Math.max(1, count - 1)) * orderSpan,
      part: 1,
    });
  }
  return pts;
}

function makeArtNose(cx, cy, orderStart, orderSpan, count = 6) {
  const pts = [];
  for (let i = 0; i < count; i++) {
    const isCenter = i === 0;
    const a = -Math.PI * 0.5 + ((i - 1) / Math.max(1, count - 1)) * Math.PI * 2;
    pts.push({
      x: cx + (isCenter ? 0 : Math.cos(a) * 0.055),
      y: cy + (isCenter ? 0 : Math.sin(a) * 0.062),
      order: orderStart + (i / Math.max(1, count - 1)) * orderSpan,
      part: 2,
    });
  }
  return pts;
}

function makeArtLineStroke(x0, y0, x1, y1, count, orderStart, orderSpan, part = 4) {
  const pts = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    pts.push({
      x: x0 + (x1 - x0) * t,
      y: y0 + (y1 - y0) * t,
      order: orderStart + t * orderSpan,
      part,
    });
  }
  return pts;
}

function makeArtArcStroke(cx, cy, r, angStart, angEnd, count, orderStart, orderSpan, part = 4, rxScale = 1, ryScale = 1, rnd = null) {
  const pts = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const ang = angStart + (angEnd - angStart) * t;
    const rr = r + (rnd ? (rnd() - 0.5) * 0.010 : 0);
    pts.push({
      x: cx + Math.cos(ang) * rr * rxScale,
      y: cy + Math.sin(ang) * rr * ryScale,
      order: orderStart + t * orderSpan,
      part,
    });
  }
  return pts;
}

function makeArtHeartEye(cx, cy, scale, count, orderStart, orderSpan) {
  const pts = [];
  for (let i = 0; i < count; i++) {
    const t = (i / count) * Math.PI * 2;
    const hx = 16 * Math.pow(Math.sin(t), 3);
    const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    pts.push({
      x: cx + (hx / 16) * scale,
      y: cy + ((hy + 2.2) / 16) * scale,
      order: orderStart + (i / Math.max(1, count - 1)) * orderSpan,
      part: 4,
    });
  }
  return pts;
}

function tagArt(pts, anim, px, py) {
  for (let i = 0; i < pts.length; i++) {
    pts[i].anim = anim;
    pts[i].px = px;
    pts[i].py = py;
  }
  return pts;
}

const IDLE_ART_SHAPES = {
  smiley() {
    const rnd = mulberry32(42077);
    return [
      ...makeArtOuterCircle(rnd),
      ...tagArt(makeArtOvalEye(-0.34, 0.25, 14, 0.59, 0.09), 1, -0.34, 0.25),
      ...tagArt(makeArtOvalEye(0.34, 0.25, 14, 0.69, 0.09), 2, 0.34, 0.25),
      ...makeArtNose(0.0, 0.02, 0.80, 0.05, 6),
      ...tagArt(makeArtArcStroke(0.0, -0.04, 0.48, -0.80 * Math.PI, -0.20 * Math.PI, 26, 0.86, 0.14, 3, 1, 1, rnd), 3, 0.0, -0.34),
    ];
  },
  cute() {
    const rnd = mulberry32(42078);
    return [
      ...makeArtOuterCircle(rnd),
      ...tagArt(makeArtArcStroke(-0.34, 0.20, 0.16, 0.86 * Math.PI, 0.14 * Math.PI, 16, 0.58, 0.09, 4), 1, -0.34, 0.26),
      ...tagArt(makeArtArcStroke(0.34, 0.20, 0.16, 0.86 * Math.PI, 0.14 * Math.PI, 16, 0.68, 0.09, 4), 2, 0.34, 0.26),
      // Cute parallel rosy cheek blush marks (8 leaves each side)
      ...tagArt(makeArtLineStroke(-0.63, -0.06, -0.50, 0.04, 4, 0.78, 0.02, 2), 9, -0.52, -0.02),
      ...tagArt(makeArtLineStroke(-0.54, -0.08, -0.41, 0.02, 4, 0.80, 0.02, 2), 9, -0.52, -0.02),
      ...tagArt(makeArtLineStroke(0.41, 0.02, 0.54, -0.08, 4, 0.82, 0.02, 2), 9, 0.52, -0.02),
      ...tagArt(makeArtLineStroke(0.50, 0.04, 0.63, -0.06, 4, 0.84, 0.02, 2), 9, 0.52, -0.02),
      // Sweet tiny smile
      ...tagArt(makeArtArcStroke(0.0, -0.04, 0.23, -0.82 * Math.PI, -0.18 * Math.PI, 16, 0.88, 0.12, 3, 1, 1, rnd), 3, 0.0, -0.24),
    ];
  },
  happy_eyes() {
    const rnd = mulberry32(42079);
    return [
      ...makeArtOuterCircle(rnd),
      ...tagArt(makeArtArcStroke(-0.35, 0.16, 0.15, 0.86 * Math.PI, 0.14 * Math.PI, 16, 0.59, 0.09, 4), 1, -0.35, 0.22),
      ...tagArt(makeArtArcStroke(0.35, 0.16, 0.15, 0.86 * Math.PI, 0.14 * Math.PI, 16, 0.69, 0.09, 4), 2, 0.35, 0.22),
      ...makeArtNose(0.0, 0.02, 0.80, 0.05, 6),
      ...tagArt(makeArtArcStroke(0.0, -0.02, 0.50, -0.82 * Math.PI, -0.18 * Math.PI, 28, 0.86, 0.14, 3, 1, 1, rnd), 3, 0.0, -0.34),
    ];
  },
  wink() {
    const rnd = mulberry32(42081);
    return [
      ...makeArtOuterCircle(rnd),
      ...tagArt(makeArtOvalEye(-0.34, 0.25, 14, 0.59, 0.09), 1, -0.34, 0.25),
      ...tagArt(makeArtArcStroke(0.35, 0.18, 0.15, 0.86 * Math.PI, 0.14 * Math.PI, 14, 0.69, 0.09, 4), 2, 0.35, 0.24),
      ...makeArtNose(0.0, 0.02, 0.80, 0.05, 6),
      ...tagArt(makeArtArcStroke(0.03, -0.03, 0.46, -0.76 * Math.PI, -0.15 * Math.PI, 24, 0.86, 0.14, 3, 1, 1, rnd), 3, 0.03, -0.34),
    ];
  },
  surprised() {
    const rnd = mulberry32(42083);
    const mouthO = [];
    const mCount = 26;
    for (let i = 0; i < mCount; i++) {
      const a = Math.PI * 0.5 - (i / mCount) * Math.PI * 2;
      mouthO.push({
        x: Math.cos(a) * 0.16,
        y: -0.26 + Math.sin(a) * 0.19,
        order: 0.82 + (i / Math.max(1, mCount - 1)) * 0.18,
        part: 4,
      });
    }
    return [
      ...makeArtOuterCircle(rnd),
      ...tagArt(makeArtOvalEye(-0.34, 0.26, 16, 0.59, 0.10, 0.10, 0.125), 1, -0.34, 0.26),
      ...tagArt(makeArtOvalEye(0.34, 0.26, 16, 0.70, 0.10, 0.10, 0.125), 2, 0.34, 0.26),
      ...tagArt(mouthO, 3, 0.0, -0.26),
    ];
  },
  sleepy() {
    const rnd = mulberry32(42085);
    return [
      ...makeArtOuterCircle(rnd),
      ...tagArt(makeArtArcStroke(-0.35, 0.29, 0.14, -0.85 * Math.PI, -0.15 * Math.PI, 16, 0.59, 0.09, 4), 1, -0.35, 0.20),
      ...tagArt(makeArtArcStroke(0.35, 0.29, 0.14, -0.85 * Math.PI, -0.15 * Math.PI, 16, 0.69, 0.09, 4), 2, 0.35, 0.20),
      ...tagArt(makeArtNose(0.0, 0.02, 0.80, 0.05, 6), 3, 0.0, 0.02),
      ...tagArt(makeArtArcStroke(0.0, -0.12, 0.28, -0.74 * Math.PI, -0.26 * Math.PI, 16, 0.87, 0.13, 3, 1, 1, rnd), 3, 0.0, -0.32),
    ];
  },
  cat() {
    const rnd = mulberry32(42087);
    return [
      ...makeArtOuterCircle(rnd),
      // Left pointed cat ear
      ...tagArt(makeArtLineStroke(-0.74, 0.56, -0.60, 1.08, 10, 0.57, 0.03, 4), 5, -0.48, 0.72),
      ...tagArt(makeArtLineStroke(-0.60, 1.08, -0.22, 0.86, 10, 0.60, 0.03, 4), 5, -0.48, 0.72),
      // Right pointed cat ear
      ...tagArt(makeArtLineStroke(0.22, 0.86, 0.60, 1.08, 10, 0.63, 0.03, 4), 6, 0.48, 0.72),
      ...tagArt(makeArtLineStroke(0.60, 1.08, 0.74, 0.56, 10, 0.66, 0.03, 4), 6, 0.48, 0.72),
      // Eyes & nose
      ...tagArt(makeArtOvalEye(-0.34, 0.25, 14, 0.70, 0.04), 1, -0.34, 0.25),
      ...tagArt(makeArtOvalEye(0.34, 0.25, 14, 0.74, 0.04), 2, 0.34, 0.25),
      ...makeArtNose(0.0, 0.05, 0.79, 0.02, 6),
      // :3 cat mouth
      ...tagArt(makeArtArcStroke(-0.17, -0.09, 0.17, -0.92 * Math.PI, -0.08 * Math.PI, 14, 0.82, 0.04, 4), 3, 0.0, -0.18),
      ...tagArt(makeArtArcStroke(0.17, -0.09, 0.17, -0.92 * Math.PI, -0.08 * Math.PI, 14, 0.86, 0.04, 4), 3, 0.0, -0.18),
      // 6 whiskers (3 left, 3 right)
      ...tagArt(makeArtLineStroke(-0.60, 0.08, -1.06, 0.16, 6, 0.90, 0.016, 4), 7, -0.60, -0.04),
      ...tagArt(makeArtLineStroke(-0.62, -0.04, -1.08, -0.04, 6, 0.916, 0.016, 4), 7, -0.60, -0.04),
      ...tagArt(makeArtLineStroke(-0.60, -0.16, -1.04, -0.24, 6, 0.932, 0.016, 4), 7, -0.60, -0.04),
      ...tagArt(makeArtLineStroke(0.60, 0.08, 1.06, 0.16, 6, 0.948, 0.016, 4), 8, 0.60, -0.04),
      ...tagArt(makeArtLineStroke(0.62, -0.04, 1.08, -0.04, 6, 0.964, 0.016, 4), 8, 0.60, -0.04),
      ...tagArt(makeArtLineStroke(0.60, -0.16, 1.04, -0.24, 6, 0.980, 0.016, 4), 8, 0.60, -0.04),
    ];
  },
  heart_eyes() {
    const rnd = mulberry32(42089);
    return [
      ...makeArtOuterCircle(rnd),
      ...tagArt(makeArtHeartEye(-0.35, 0.23, 0.18, 24, 0.59, 0.12), 1, -0.35, 0.23),
      ...tagArt(makeArtHeartEye(0.35, 0.23, 0.18, 24, 0.72, 0.12), 2, 0.35, 0.23),
      ...tagArt(makeArtArcStroke(0.0, -0.04, 0.46, -0.80 * Math.PI, -0.20 * Math.PI, 24, 0.86, 0.14, 3, 1, 1, rnd), 3, 0.0, -0.34),
    ];
  },
  cheeky() {
    const rnd = mulberry32(42091);
    return [
      ...makeArtOuterCircle(rnd),
      ...tagArt(makeArtOvalEye(-0.34, 0.25, 14, 0.58, 0.08), 1, -0.34, 0.25),
      ...tagArt(makeArtArcStroke(0.35, 0.18, 0.15, 0.86 * Math.PI, 0.14 * Math.PI, 14, 0.67, 0.08, 4), 2, 0.35, 0.24),
      // Higher clean smile so tongue hangs distinctly below it
      ...tagArt(makeArtArcStroke(0.0, 0.06, 0.42, -0.78 * Math.PI, -0.22 * Math.PI, 20, 0.76, 0.10, 3, 1, 1, rnd), 3, 0.0, -0.30),
      // Distinct U-shaped tongue hanging cleanly below the right side of the smile + center crease
      ...tagArt(makeArtLineStroke(0.05, -0.35, 0.05, -0.49, 4, 0.87, 0.025, 4), 4, 0.16, -0.34),
      ...tagArt(makeArtArcStroke(0.16, -0.49, 0.11, -Math.PI, 0, 9, 0.895, 0.045, 4, 1.0, 1.18), 4, 0.16, -0.34),
      ...tagArt(makeArtLineStroke(0.27, -0.49, 0.27, -0.31, 4, 0.94, 0.025, 4), 4, 0.16, -0.34),
      ...tagArt(makeArtLineStroke(0.16, -0.35, 0.16, -0.52, 4, 0.965, 0.03, 4), 4, 0.16, -0.34),
    ];
  },
  rabbit() {
    return [
      // Sitting plump body
      ...tagArt(makeArtArcStroke(-0.04, -0.26, 0.34, -0.85 * Math.PI, 0.85 * Math.PI, 26, 0.00, 0.26, 4, 1.08, 0.92), 3, 0.0, -0.25),
      // Fluffy cotton tail on left
      ...tagArt(makeArtArcStroke(-0.44, -0.32, 0.11, 0, Math.PI * 2, 12, 0.26, 0.10, 4), 3, 0.0, -0.25),
      // Front paws & ground feet
      ...tagArt(makeArtLineStroke(-0.18, -0.58, 0.32, -0.58, 12, 0.36, 0.08, 4), 3, 0.0, -0.25),
      // Head + eye + nose
      ...tagArt(makeArtArcStroke(0.16, 0.14, 0.22, 0, Math.PI * 2, 18, 0.44, 0.14, 4, 1.05, 0.96), 13, 0.14, 0.14),
      ...tagArt(makeArtOvalEye(0.24, 0.18, 8, 0.58, 0.05, 0.045, 0.055), 13, 0.14, 0.14),
      ...tagArt(makeArtNose(0.38, 0.11, 0.63, 0.04, 4), 13, 0.14, 0.14),
      // Two tall bunny ears
      ...tagArt(makeArtLineStroke(0.06, 0.34, -0.06, 0.92, 12, 0.67, 0.08, 4), 14, 0.08, 0.34),
      ...tagArt(makeArtLineStroke(-0.06, 0.92, 0.08, 0.36, 10, 0.75, 0.08, 4), 14, 0.08, 0.34),
      ...tagArt(makeArtLineStroke(0.18, 0.35, 0.16, 0.95, 12, 0.83, 0.08, 4), 14, 0.08, 0.34),
      ...tagArt(makeArtLineStroke(0.16, 0.95, 0.28, 0.32, 10, 0.91, 0.09, 4), 14, 0.08, 0.34),
    ];
  },
  butterfly() {
    return [
      // Center body & 2 curved antennae
      ...tagArt(makeArtLineStroke(0.0, -0.44, 0.0, 0.36, 12, 0.00, 0.12, 4), 3, 0.0, 0.0),
      ...tagArt(makeArtArcStroke(-0.12, 0.46, 0.22, -0.2 * Math.PI, 0.58 * Math.PI, 8, 0.12, 0.06, 4), 3, 0.0, 0.0),
      ...tagArt(makeArtArcStroke(0.12, 0.46, 0.22, 0.42 * Math.PI, 1.2 * Math.PI, 8, 0.18, 0.06, 4), 3, 0.0, 0.0),
      // Left upper & lower wings
      ...tagArt(makeArtArcStroke(-0.46, 0.26, 0.44, -0.15 * Math.PI, 1.22 * Math.PI, 22, 0.24, 0.18, 4, 1.05, 0.86), 11, -0.04, 0.04),
      ...tagArt(makeArtArcStroke(-0.36, -0.34, 0.32, 0.65 * Math.PI, 1.95 * Math.PI, 16, 0.42, 0.16, 4, 0.96, 1.05), 11, -0.04, 0.04),
      ...tagArt(makeArtNose(-0.48, 0.28, 0.58, 0.04, 5), 11, -0.04, 0.04),
      // Right upper & lower wings
      ...tagArt(makeArtArcStroke(0.46, 0.26, 0.44, -0.22 * Math.PI, 1.15 * Math.PI, 22, 0.62, 0.18, 4, 1.05, 0.86), 12, 0.04, 0.04),
      ...tagArt(makeArtArcStroke(0.36, -0.34, 0.32, -0.95 * Math.PI, 0.35 * Math.PI, 16, 0.80, 0.16, 4, 0.96, 1.05), 12, 0.04, 0.04),
      ...tagArt(makeArtNose(0.48, 0.28, 0.96, 0.04, 5), 12, 0.04, 0.04),
    ];
  },
  bird() {
    return [
      // Streamlined bird body, head, beak & fanned tail
      ...tagArt(makeArtArcStroke(0.0, -0.06, 0.26, 0, Math.PI * 2, 18, 0.00, 0.14, 4, 1.35, 0.58), 3, 0.0, 0.0),
      ...tagArt(makeArtLineStroke(0.32, -0.02, 0.58, 0.04, 6, 0.14, 0.06, 4), 3, 0.0, 0.0),
      ...tagArt(makeArtLineStroke(-0.32, -0.06, -0.78, 0.12, 10, 0.20, 0.08, 4), 3, 0.0, 0.0),
      ...tagArt(makeArtLineStroke(-0.32, -0.10, -0.76, -0.18, 10, 0.28, 0.08, 4), 3, 0.0, 0.0),
      // Left sweeping wing
      ...tagArt(makeArtArcStroke(-0.18, 0.34, 0.56, 0.15 * Math.PI, 0.88 * Math.PI, 22, 0.36, 0.22, 4, 1.18, 0.82), 11, -0.06, 0.08),
      ...tagArt(makeArtLineStroke(-0.74, 0.54, -0.12, 0.08, 12, 0.58, 0.10, 4), 11, -0.06, 0.08),
      // Right sweeping wing
      ...tagArt(makeArtArcStroke(0.18, 0.34, 0.56, 0.12 * Math.PI, 0.85 * Math.PI, 22, 0.68, 0.22, 4, 1.18, 0.82), 12, 0.06, 0.08),
      ...tagArt(makeArtLineStroke(0.74, 0.54, 0.12, 0.08, 12, 0.90, 0.10, 4), 12, 0.06, 0.08),
    ];
  },
  deer() {
    return [
      // Back, chest & belly
      ...tagArt(makeArtLineStroke(-0.46, 0.02, 0.24, 0.06, 16, 0.00, 0.12, 4), 3, 0.0, -0.25),
      ...tagArt(makeArtLineStroke(-0.42, -0.24, 0.22, -0.22, 14, 0.12, 0.10, 4), 3, 0.0, -0.25),
      // 4 slender legs
      ...tagArt(makeArtLineStroke(-0.40, -0.18, -0.48, -0.78, 10, 0.22, 0.06, 4), 3, 0.0, -0.25),
      ...tagArt(makeArtLineStroke(-0.26, -0.22, -0.22, -0.78, 10, 0.28, 0.06, 4), 3, 0.0, -0.25),
      ...tagArt(makeArtLineStroke(0.14, -0.22, 0.10, -0.78, 10, 0.34, 0.06, 4), 3, 0.0, -0.25),
      ...tagArt(makeArtLineStroke(0.24, -0.18, 0.34, -0.78, 10, 0.40, 0.06, 4), 3, 0.0, -0.25),
      // Fluffy short tail
      ...tagArt(makeArtLineStroke(-0.46, 0.04, -0.66, 0.18, 7, 0.46, 0.05, 4), 14, -0.46, 0.04),
      // Neck, head, snout, ear & branching antlers
      ...tagArt(makeArtLineStroke(0.20, 0.04, 0.34, 0.44, 10, 0.51, 0.08, 4), 13, 0.22, 0.05),
      ...tagArt(makeArtArcStroke(0.42, 0.44, 0.15, 0, Math.PI * 2, 12, 0.59, 0.08, 4, 1.35, 0.78), 13, 0.22, 0.05),
      ...tagArt(makeArtLineStroke(0.32, 0.54, 0.20, 0.68, 5, 0.67, 0.04, 4), 13, 0.22, 0.05),
      ...tagArt(makeArtLineStroke(0.36, 0.56, 0.28, 0.98, 9, 0.71, 0.07, 4), 13, 0.22, 0.05),
      ...tagArt(makeArtLineStroke(0.32, 0.76, 0.16, 0.88, 5, 0.78, 0.05, 4), 13, 0.22, 0.05),
      ...tagArt(makeArtLineStroke(0.44, 0.56, 0.54, 0.98, 9, 0.83, 0.08, 4), 13, 0.22, 0.05),
      ...tagArt(makeArtLineStroke(0.49, 0.76, 0.64, 0.86, 5, 0.91, 0.09, 4), 13, 0.22, 0.05),
    ];
  },
  arrow_left() {
    return [
      ...tagArt(makeArtLineStroke(0.86, 0.032, -0.78, 0.032, 24, 0.00, 0.26, 4), 10, 0.0, 0.0),
      ...tagArt(makeArtLineStroke(0.86, -0.032, -0.78, -0.032, 24, 0.26, 0.26, 4), 10, 0.0, 0.0),
      ...tagArt(makeArtLineStroke(-0.86, 0.0, -0.14, 0.56, 32, 0.54, 0.23, 4), 10, 0.0, 0.0),
      ...tagArt(makeArtLineStroke(-0.86, 0.0, -0.14, -0.56, 32, 0.77, 0.23, 4), 10, 0.0, 0.0),
    ];
  },
  arrow_right() {
    return [
      ...tagArt(makeArtLineStroke(-0.86, 0.032, 0.78, 0.032, 24, 0.00, 0.26, 4), 10, 0.0, 0.0),
      ...tagArt(makeArtLineStroke(-0.86, -0.032, 0.78, -0.032, 24, 0.26, 0.26, 4), 10, 0.0, 0.0),
      ...tagArt(makeArtLineStroke(0.86, 0.0, 0.14, 0.56, 32, 0.54, 0.23, 4), 10, 0.0, 0.0),
      ...tagArt(makeArtLineStroke(0.86, 0.0, 0.14, -0.56, 32, 0.77, 0.23, 4), 10, 0.0, 0.0),
    ];
  },
};
export const IDLE_ART_KEYS = Object.keys(IDLE_ART_SHAPES);
const NON_CIRCULAR_SHAPES = new Set(['arrow_left', 'arrow_right', 'butterfly', 'bird', 'deer', 'rabbit']);
const NON_SPIN_SHAPES = new Set(['cat', 'arrow_left', 'arrow_right', 'butterfly', 'bird', 'deer', 'rabbit']);
export const IDLE_ANIMAL_KEYS = ['butterfly', 'bird', 'deer', 'rabbit'];
export const IDLE_FACE_KEYS = IDLE_ART_KEYS.filter((k) => !NON_CIRCULAR_SHAPES.has(k));
export const IDLE_MOUND_STYLES = ['mound', 'nest', 'spiral', 'ripple', 'spire'];
const IDLE_ART_ANIM_TYPE = {
  smiley: 1,
  wink: 2,
  cheeky: 3,
  cute: 4,
  happy_eyes: 4,
  cat: 5,
  heart_eyes: 6,
  surprised: 7,
  sleepy: 8,
  arrow_left: 9,
  arrow_right: 10,
  butterfly: 11,
  bird: 12,
  deer: 13,
  rabbit: 14,
};

// Atlas layout: 4 columns x 2 rows of 256px tiles (1024x512). Shared with shared/trails.js.
export const LEAF_ATLAS_COLS = 4;
export const LEAF_ATLAS_ROWS = 2;
export const LEAF_TILE_COUNT = LEAF_ATLAS_COLS * LEAF_ATLAS_ROWS;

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

/**
 * 1024x512 (4x2) Botanical Watercolor Leaf Atlas. Channel encoding (unchanged contract):
 *   R = brush luminance, G = paper tooth, B = vein/outline mask (1 = clean paper), A = soft silhouette.
 * Tiles: 0 oak/beech | 1 maple | 2 birch/willow | 3 heart blossom
 *        4 ginkgo fan | 5 aspen round with drip tip | 6 slender lance | 7 trilobed ivy
 * The silhouette alpha is blurred (soft pigment edge) and the shaders resolve it with
 * smoothstep + alpha-to-coverage instead of a hard discard, which removes the jagged "cut-out" look.
 */
let sharedLeafAtlasTex = null;

export function makeBotanicalLeafAtlas() {
  if (sharedLeafAtlasTex) return sharedLeafAtlasTex;
  const tile = 256;
  const W = tile * LEAF_ATLAS_COLS;
  const H = tile * LEAF_ATLAS_ROWS;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, W, H);
  const rnd = mulberry32(7741);

  function drawVein(x0, y0, cx, cy, x1, y1, width, alpha = 0.72) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(115, 228, 120, ${alpha})`;
    ctx.stroke();
  }

  // Organic wobble so no two edges are mathematically perfect
  const wob = (amp = 1) => (rnd() - 0.5) * 2 * amp;

  function fillLeaf(grad, lineW = 3.2, edgeA = 0.55) {
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.lineWidth = lineW;
    ctx.strokeStyle = `rgba(140, 140, 140, ${edgeA})`;
    ctx.stroke();
  }

  function toothedOutline(teeth, x0, span, envAmp, power, toothDepth, tipX, baseX) {
    ctx.beginPath();
    ctx.moveTo(baseX, 0);
    for (let i = 0; i <= teeth; i++) {
      const t = i / teeth;
      const x = x0 + t * span;
      const env = Math.sin(Math.PI * Math.pow(t, power)) * envAmp * (1 + wob(0.05));
      if (i > 0 && i < teeth) {
        ctx.quadraticCurveTo(x - toothDepth * 1.1, -env * 0.84, x - toothDepth * 0.4, -env * 0.9);
        ctx.lineTo(x, -env * 1.03);
      } else ctx.lineTo(x, -env);
    }
    ctx.lineTo(tipX, 0);
    for (let i = teeth; i >= 0; i--) {
      const t = i / teeth;
      const x = x0 + t * span;
      const env = Math.sin(Math.PI * Math.pow(t, power)) * envAmp * (1 + wob(0.05));
      if (i > 0 && i < teeth) {
        ctx.lineTo(x, env * 1.03);
        ctx.quadraticCurveTo(x - toothDepth * 0.4, env * 0.9, x - toothDepth * 1.1, env * 0.84);
      } else ctx.lineTo(x, env);
    }
    ctx.closePath();
  }

  function smoothPoly(pts) {
    ctx.beginPath();
    const n = pts.length;
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const m0 = mid(pts[n - 1], pts[0]);
    ctx.moveTo(m0[0], m0[1]);
    for (let i = 0; i < n; i++) {
      const c = pts[i];
      const m = mid(c, pts[(i + 1) % n]);
      ctx.quadraticCurveTo(c[0], c[1], m[0], m[1]);
    }
    ctx.closePath();
  }

  function paintTile(col, row, kind) {
    const ox = col * tile;
    const oy = row * tile;
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox + 2, oy + 2, tile - 4, tile - 4);
    ctx.clip();
    ctx.translate(ox + tile * 0.5, oy + tile * 0.5);
    // Each tile gets a faint lean so the species do not all sit perfectly axis aligned
    ctx.rotate(wob(0.035));

    if (kind === 0) {
      toothedOutline(7, -88, 182, 68, 0.85, 10, 106, -98);
      const grad = ctx.createLinearGradient(-92, -40, 104, 40);
      grad.addColorStop(0, 'rgba(176, 176, 176, 1)');
      grad.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(1, 'rgba(204, 204, 204, 1)');
      fillLeaf(grad, 3.4, 0.52);
      drawVein(-114, 2, -100, 0, 96, 0, 4.2, 0.82);
      for (let i = 0; i < 6; i++) {
        const vx = -62 + i * 26;
        const len = (1 - Math.abs(i - 2.3) * 0.2) * 52;
        for (const side of [-1, 1]) {
          drawVein(vx, 0, vx + 14, side * len * 0.55, vx + 24, side * len * 0.92, 2.1, 0.68);
          drawVein(vx + 12, side * len * 0.45, vx + 20, side * len * 0.55, vx + 26, side * len * 0.68, 1.1, 0.42);
        }
      }
    } else if (kind === 1) {
      const pts = [
        [-84, 0], [-64, -14], [-72, -48], [-44, -40], [-36, -78],
        [-12, -52], [4, -96], [20, -48], [52, -74], [46, -34],
        [98, 0],
        [46, 34], [52, 74], [20, 48], [4, 96],
        [-12, 52], [-36, 78], [-44, 40], [-72, 48], [-64, 14],
      ].map(([x, y]) => [x + wob(2), y + wob(2)]);
      smoothPoly(pts);
      const grad = ctx.createRadialGradient(-10, 0, 12, 0, 0, 102);
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.65, 'rgba(224, 224, 224, 1)');
      grad.addColorStop(1, 'rgba(180, 180, 180, 1)');
      fillLeaf(grad, 3.2, 0.5);
      drawVein(-114, 0, -96, 0, -68, 0, 4.4, 0.85);
      for (const [tx, ty] of [[92, 0], [2, -88], [2, 88], [-64, -44], [-64, 44]]) {
        drawVein(-68, 0, tx * 0.45, ty * 0.55, tx, ty, 2.8, 0.75);
      }
      for (const side of [-1, 1]) {
        drawVein(-12, 0, 18, side * 14, 38, side * 24, 1.6, 0.5);
        drawVein(20, 0, 44, side * 10, 62, side * 18, 1.3, 0.42);
      }
    } else if (kind === 2) {
      toothedOutline(11, -96, 198, 44, 0.78, 6, 112, -104);
      const grad = ctx.createLinearGradient(-102, 0, 110, 0);
      grad.addColorStop(0, 'rgba(172, 172, 172, 1)');
      grad.addColorStop(0.45, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(1, 'rgba(198, 198, 198, 1)');
      fillLeaf(grad, 3.0, 0.5);
      drawVein(-116, 0, 0, -2, 102, 0, 3.8, 0.84);
      for (let i = 0; i < 8; i++) {
        const vx = -72 + i * 21;
        const len = (1 - Math.abs(i - 3.2) * 0.16) * 34;
        for (const side of [-1, 1]) drawVein(vx, 0, vx + 10, side * len * 0.5, vx + 20, side * len * 0.88, 1.6, 0.58);
      }
    } else if (kind === 3) {
      ctx.beginPath();
      ctx.moveTo(-88, 0);
      ctx.bezierCurveTo(-66, -68, -4, -76, 52, -52);
      ctx.bezierCurveTo(78, -40, 96, -20, 102, -8);
      ctx.lineTo(86, 0);
      ctx.lineTo(102, 8);
      ctx.bezierCurveTo(96, 20, 78, 40, 52, 52);
      ctx.bezierCurveTo(-4, 76, -66, 68, -88, 0);
      ctx.closePath();
      const grad = ctx.createLinearGradient(-84, -36, 98, 36);
      grad.addColorStop(0, 'rgba(184, 184, 184, 1)');
      grad.addColorStop(0.55, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(1, 'rgba(212, 212, 212, 1)');
      fillLeaf(grad, 3.2, 0.5);
      drawVein(-108, 0, -60, 0, 84, 0, 4.0, 0.82);
      for (let i = 0; i < 5; i++) {
        const vx = -54 + i * 27;
        const len = (1 - Math.abs(i - 2) * 0.18) * 52;
        for (const side of [-1, 1]) drawVein(vx, 0, vx + 16, side * len * 0.6, vx + 30, side * len * 0.9, 2.0, 0.62);
      }
    } else if (kind === 4) {
      // Ginkgo fan with a tiny central notch and scalloped rim
      ctx.beginPath();
      ctx.moveTo(-108, 0);
      const steps = 46;
      const fan = [];
      for (let i = 0; i <= steps; i++) {
        const a = -0.98 + (1.96 * i) / steps;
        let r = 172 + Math.sin(a * 15) * 5;
        if (Math.abs(a) < 0.09) r -= 22 * (1 - Math.abs(a) / 0.09);
        fan.push([-100 + Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.5]);
      }
      for (const [x, y] of fan) ctx.lineTo(x, y);
      ctx.closePath();
      const grad = ctx.createRadialGradient(-96, 0, 10, -20, 0, 150);
      grad.addColorStop(0, 'rgba(190, 190, 190, 1)');
      grad.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(1, 'rgba(214, 214, 214, 1)');
      fillLeaf(grad, 3.0, 0.5);
      drawVein(-116, 0, -104, 0, -92, 0, 3.6, 0.8);
      for (let i = 0; i <= 12; i++) {
        const a = -0.9 + (1.8 * i) / 12;
        drawVein(-96, 0, -96 + Math.cos(a) * 70, Math.sin(a) * 36, -100 + Math.cos(a) * 150, Math.sin(a) * 76, 1.3, 0.56);
      }
    } else if (kind === 5) {
      // Aspen / poplar: broad round body ending in a soft drip tip
      ctx.beginPath();
      ctx.moveTo(-92, 0);
      ctx.bezierCurveTo(-84, -58, -26, -84, 36, -62);
      ctx.bezierCurveTo(74, -48, 94, -20, 114, 0);
      ctx.bezierCurveTo(94, 20, 74, 48, 36, 62);
      ctx.bezierCurveTo(-26, 84, -84, 58, -92, 0);
      ctx.closePath();
      const grad = ctx.createLinearGradient(-90, -50, 100, 50);
      grad.addColorStop(0, 'rgba(180, 180, 180, 1)');
      grad.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(1, 'rgba(206, 206, 206, 1)');
      fillLeaf(grad, 3.0, 0.5);
      drawVein(-112, 0, -50, 0, 100, 0, 3.8, 0.82);
      for (let i = 0; i < 6; i++) {
        const vx = -68 + i * 26;
        const len = Math.sin(((i + 0.6) / 6.4) * Math.PI) * 54 + 6;
        for (const side of [-1, 1]) drawVein(vx, 0, vx + 14, side * len * 0.55, vx + 30, side * len * 0.95, 1.8, 0.6);
      }
    } else if (kind === 6) {
      // Slender lance (willow / bamboo)
      ctx.beginPath();
      ctx.moveTo(-108, 0);
      ctx.bezierCurveTo(-70, -34, 20, -36, 112, -1);
      ctx.lineTo(114, 0);
      ctx.lineTo(112, 1);
      ctx.bezierCurveTo(20, 36, -70, 34, -108, 0);
      ctx.closePath();
      const grad = ctx.createLinearGradient(-100, 0, 108, 0);
      grad.addColorStop(0, 'rgba(176, 176, 176, 1)');
      grad.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(1, 'rgba(204, 204, 204, 1)');
      fillLeaf(grad, 2.8, 0.5);
      drawVein(-118, 0, 0, 0, 106, 0, 3.4, 0.82);
      for (let i = 0; i < 9; i++) {
        const vx = -80 + i * 20;
        const len = Math.sin(((i + 0.7) / 9.6) * Math.PI) * 24;
        for (const side of [-1, 1]) drawVein(vx, 0, vx + 8, side * len * 0.5, vx + 18, side * len * 0.9, 1.2, 0.5);
      }
    } else {
      // Trilobed ivy
      const pts = [
        [-90, 0], [-70, -28], [-52, -56], [-30, -80], [-4, -84], [8, -58], [24, -36],
        [56, -22], [104, 0], [56, 22], [24, 36], [8, 58], [-4, 84], [-30, 80], [-52, 56], [-70, 28],
      ].map(([x, y]) => [x + wob(2), y + wob(2)]);
      smoothPoly(pts);
      const grad = ctx.createRadialGradient(-30, 0, 10, 0, 0, 110);
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.7, 'rgba(222, 222, 222, 1)');
      grad.addColorStop(1, 'rgba(182, 182, 182, 1)');
      fillLeaf(grad, 3.0, 0.5);
      drawVein(-114, 0, -96, 0, -66, 0, 4.0, 0.84);
      for (const [tx, ty] of [[98, 0], [-14, -78], [-14, 78]]) drawVein(-68, 0, tx * 0.4, ty * 0.5, tx, ty, 2.6, 0.72);
      for (const side of [-1, 1]) {
        drawVein(0, 0, 14, side * 12, 28, side * 18, 1.3, 0.46);
        drawVein(-40, side * 30, -30, side * 52, -20, side * 66, 1.2, 0.44);
      }
    }
    ctx.restore();
  }

  for (let i = 0; i < LEAF_TILE_COUNT; i++) paintTile(i % LEAF_ATLAS_COLS, Math.floor(i / LEAF_ATLAS_COLS), i);

  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  const n = W * H;

  // Encode paper tooth / vein channels (same contract as before)
  const alpha0 = new Float32Array(n);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const p = y * W + x;
      const idx = p * 4;
      alpha0[p] = d[idx + 3] / 255;
      if (d[idx + 3] === 0) continue;
      const g1 = Math.sin(x * 0.38 + y * 0.27) * Math.cos(x * 0.18 - y * 0.44);
      const g2 = Math.sin(x * 1.05 - y * 0.77);
      const paperG = 128 + (g1 * 0.62 + g2 * 0.38) * 78;
      const veinBoost = Math.max(0, d[idx + 1] - d[idx]) * 0.55;
      d[idx + 1] = Math.max(0, Math.min(255, Math.round(paperG + veinBoost)));
      const veinMask = Math.max(0, 220 - d[idx]) * 0.65;
      d[idx + 2] = Math.max(0, Math.min(255, Math.round(255 - veinMask)));
    }
  }

  // Soft pigment edge: separable box blur on alpha only (2 passes ~ gaussian, radius 2px)
  let src = alpha0;
  let tmp = new Float32Array(n);
  const R = 2;
  const inv = 1 / (2 * R + 1);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        let s = 0;
        for (let k = -R; k <= R; k++) {
          const xx = Math.min(W - 1, Math.max(0, x + k));
          s += src[y * W + xx];
        }
        tmp[y * W + x] = s * inv;
      }
    }
    const out = src === alpha0 ? new Float32Array(n) : src;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        let s = 0;
        for (let k = -R; k <= R; k++) {
          const yy = Math.min(H - 1, Math.max(0, y + k));
          s += tmp[yy * W + x];
        }
        out[y * W + x] = s * inv;
      }
    }
    src = out;
  }
  for (let p = 0; p < n; p++) {
    const idx = p * 4;
    if (alpha0[p] === 0) {
      // Fringe pixels created by the blur: slightly darker pigment pooling at the rim
      d[idx] = 150;
      d[idx + 1] = 128;
      d[idx + 2] = 205;
    }
    d[idx + 3] = Math.round(Math.min(1, src[p]) * 255);
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  sharedLeafAtlasTex = tex;
  return tex;
}

/** Leaf quad with a gentle cupped curvature (more segments so the animated curl bends smoothly). */
export function makeCurvedLeafGeometry() {
  const geo = new THREE.PlaneGeometry(0.22, 0.18, 4, 3);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / 0.11;
    const ny = y / 0.09;
    pos.setZ(i, ny * ny * 0.017 - nx * nx * 0.012);
  }
  geo.computeVertexNormals();
  return geo;
}

const LEAF_SPIRIT_VERT = /* glsl */ `
  attribute vec4 aLeafOrbit;   // x: baseAz, y: vParam (0..1), z: radialJitter, w: phase
  attribute vec4 aLeafProps;   // x: microJitter, y: spinSpeed, z: scatterRadius, w: scatterAngle
  attribute vec4 aLeafStyle;   // x: atlasTile, y: isSwirl, z: tint (-1..1), w: warmth (0..1)
  attribute vec4 aLeafPile;    // x: pileRNorm, y: pileAngle, z: pileLayerDepth, w: settleOrder
  attribute vec4 aLeafMeta;    // x: role (0..3), y: wakeT (0..1), z: orbitTilt, w: sizeSeed (0..1)
  attribute vec4 aArtTarget;   // x,y: 2D shape coords (-1..1), z: order (0..1), w: 0=none, 1=outline, 2=eye, 3=mouth
  attribute vec4 aPhysOffset;  // xyz: local 3D physics displacement, w: disturbed amount 0..1
  attribute vec4 aPhysRot;     // xyz: 3D tumble euler (pitch, yaw, roll), w: airborne 0..1
  attribute float aLeafIdx;
  attribute vec3 aColLight;
  attribute vec3 aColMid;
  attribute vec3 aColShadow;

  uniform float uSwirlPhase;
  uniform float uFlutterPhase;
  uniform float uAssemble;
  uniform float uIdlePile;
  uniform float uPileHeight;
  uniform float uPileStyleA;
  uniform float uPileStyleB;
  uniform float uPileStyleBlend;
  uniform float uIdleStir;
  uniform float uGust;
  uniform float uActiveCount;   // continuous: leaves fade in/out instead of popping
  uniform float uLeafScale;
  uniform float uLeafSizeMin;
  uniform float uLeafSizeMax;
  uniform float uHollowness;
  uniform float uAmorphAmp;
  uniform float uSpeedNorm;
  uniform vec2 uVelXZ;
  uniform vec2 uTurnBank;
  uniform vec2 uGustDir;
  uniform float uMassScale;
  uniform float uSquash;
  uniform float uTakeoff;
  uniform float uJumpDive;
  uniform float uGlideOpen;
  uniform float uLandSpill;
  uniform float uDance;         // 0..1 whirlwind column amount
  uniform float uDancePhase;
  uniform float uArtBuild;      // 0..1 staggered build progress
  uniform float uArtRelease;    // 0..1 staggered return progress
  uniform float uArtAmt;        // 0..1 global idle art presence
  uniform float uArtPhase;      // continuous wind sway clock
  uniform vec2 uArtDir;         // fixed 2D plane normal XZ (facing direction locked at start)
  uniform float uArtCircleMode; // 0 = sweep arc, 1 = clockwise train chase
  uniform float uArtRingRot;    // outer ring rotation during holding
  uniform float uBoost;         // 0..1 shift+move >3s boost intensity
  uniform float uBoostSpinPhase; // monotonic clockwise corkscrew angle
  uniform vec2 uAtlasGrid;
  uniform vec3 uWakePts[10];
  uniform vec3 uSunDir;
  uniform vec3 uCorePos;
  uniform vec4 uTrunkPos;       // x,z: trunk local XZ, y: unused, z->r in .z, active in .w -> (localX, localZ, radiusLocal, active)
  uniform float uTrunkBump;     // 0..1 flutter impulse when brushing a tree trunk
  uniform float uWetness;

  varying vec2 vAtlasUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying vec3 vColLight;
  varying vec3 vColMid;
  varying vec3 vColShadow;
  varying float vPhase;
  varying float vHeightNorm;
  varying float vTint;
  varying float vWarm;
  varying float vCoreDepth;
  varying float vShadowAO;
  varying float vSunSide;
  varying float vInnerGlow;
  varying float vWetMask;
  varying float vArtAccent;

  mat3 rotY(float a) {
    float c = cos(a), s = sin(a);
    return mat3(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c);
  }
  mat3 rotX(float a) {
    float c = cos(a), s = sin(a);
    return mat3(1.0, 0.0, 0.0, 0.0, c, -s, 0.0, s, c);
  }
  mat3 rotZ(float a) {
    float c = cos(a), s = sin(a);
    return mat3(c, -s, 0.0, s, c, 0.0, 0.0, 0.0, 1.0);
  }

  float tileAreaComp(float t) {
    if (t > 5.5 && t < 6.5) return 1.32;
    if (t > 1.5 && t < 2.5) return 1.12;
    if (t > 6.5) return 1.06;
    return 1.0;
  }

  vec3 getWakePt(int idx) {
    if (idx <= 0) return uWakePts[0];
    if (idx == 1) return uWakePts[1];
    if (idx == 2) return uWakePts[2];
    if (idx == 3) return uWakePts[3];
    if (idx == 4) return uWakePts[4];
    if (idx == 5) return uWakePts[5];
    if (idx == 6) return uWakePts[6];
    if (idx == 7) return uWakePts[7];
    if (idx == 8) return uWakePts[8];
    return uWakePts[9];
  }

  vec3 sampleWake(float t) {
    float f = clamp(t, 0.0, 1.0) * 9.0;
    int i0 = int(floor(f));
    int i1 = min(9, i0 + 1);
    int im1 = max(0, i0 - 1);
    int i2 = min(9, i1 + 1);
    float u = f - float(i0);
    float u2 = u * u;
    float u3 = u2 * u;
    vec3 p0 = getWakePt(im1);
    vec3 p1 = getWakePt(i0);
    vec3 p2 = getWakePt(i1);
    vec3 p3 = getWakePt(i2);
    return 0.5 * (
      (2.0 * p1) +
      (-p0 + p2) * u +
      (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * u2 +
      (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * u3
    );
  }

  vec3 sampleWakeTangent(float t) {
    float eps = 0.07;
    vec3 a = sampleWake(max(0.0, t - eps));
    vec3 b = sampleWake(min(1.0, t + eps));
    // Direction of flight points from tail (higher t) toward head (lower t)
    vec3 d = a - b;
    vec3 dSoft = vec3(d.x, d.y * 0.42, d.z);
    float dl = length(dSoft);
    float hLen = length(d.xz);
    vec3 velDir = normalize(vec3(uVelXZ.x, 0.0, uVelXZ.y) + vec3(0.0, 0.0, 0.001));
    float trust = smoothstep(0.018, 0.11, hLen);
    vec3 safeD = dl > 0.0005 ? (dSoft / dl) : velDir;
    if (dot(safeD, velDir) < -0.35) safeD = velDir;
    return normalize(mix(velDir, safeD, trust));
  }

  void main() {
    vColLight = aColLight;
    vColMid = aColMid;
    vColShadow = aColShadow;
    vPhase = aLeafOrbit.w;
    vTint = aLeafStyle.z;
    vWarm = aLeafStyle.w;

    float tileIdx = floor(aLeafStyle.x + 0.5);
    float colIdx = mod(tileIdx, uAtlasGrid.x);
    float rowIdx = floor(tileIdx / uAtlasGrid.x);
    vec2 padUv = mix(vec2(0.015), vec2(0.985), uv);
    vAtlasUv = vec2((colIdx + padUv.x) / uAtlasGrid.x, ((uAtlasGrid.y - 1.0 - rowIdx) + padUv.y) / uAtlasGrid.y);

    float present = clamp(uActiveCount - aLeafIdx, 0.0, 1.0);
    if (present <= 0.0) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }

    // Spawn coalesce ease
    float delay = fract(aLeafOrbit.w * 1.73) * 0.42;
    float prog = clamp((uAssemble - delay) / max(0.05, 1.0 - delay), 0.0, 1.0);
    float ease = prog * prog * (3.0 - 2.0 * prog);

    float isSwirl = aLeafStyle.y;
    float role = aLeafMeta.x;
    float wakeT = aLeafMeta.y;
    float orbitTilt = aLeafMeta.z;
    float sizeSeed = aLeafMeta.w;

    // Staggered descent from hover to pile (top/outer layers flutter longer)
    float leafPileRaw = clamp((uIdlePile * 1.42 - aLeafPile.w * 0.42), 0.0, 1.0);
    float pileEase = leafPileRaw * leafPileRaw * (3.0 - 2.0 * leafPileRaw);

    float v = aLeafOrbit.y;
    vHeightNorm = mix(clamp(1.0 - wakeT * 0.72 + (v - 0.5) * 0.35, 0.0, 1.0), 1.0 - aLeafPile.x * 0.85, pileEase);

    // 1. Airborne Hybrid Leaf Spirit + Curved Spline Wake
    vec3 spinePt = sampleWake(wakeT);
    vec3 fwd = sampleWakeTangent(wakeT);
    vec3 upRef = vec3(0.0, 1.0, 0.0);
    vec3 right = cross(upRef, fwd);
    float rLen = length(right);
    right = rLen > 0.01 ? (right / rLen) : vec3(1.0, 0.0, 0.0);
    vec3 localUp = normalize(cross(fwd, right));
    float headDiveMask = 1.0 - smoothstep(0.04, 0.42, wakeT);
    float diveAng = uJumpDive * headDiveMask * 0.58;
    if (abs(diveAng) > 0.001) {
      float dc = cos(diveAng), ds = sin(diveAng);
      vec3 newFwd = normalize(fwd * dc - localUp * ds);
      localUp = normalize(localUp * dc + fwd * ds);
      fwd = newFwd;
    }

    // Single bounded angle (no time-diverging spin or mode jump on start/stop)
    float driftDir = fract(vPhase * 11.3) > 0.5 ? 1.0 : -1.0;
    float gentleSway = sin(uSwirlPhase * (0.55 + 0.35 * aLeafProps.y) * driftDir + vPhase * 6.2831) * (0.42 + 0.26 * uSpeedNorm);
    float streamAng = aLeafOrbit.x + gentleSway - wakeT * (1.3 + 2.2 * uSpeedNorm);
    float tA = uFlutterPhase * mix(0.82, 1.24, isSwirl) + vPhase * 6.2831;

    float turbR = (sin(tA + wakeT * 4.5 + streamAng * 2.0) * 0.042 + cos(uFlutterPhase * 0.65 - streamAng * 2.2) * 0.026) * uAmorphAmp;
    float turbY = (sin(uFlutterPhase * 1.05 + streamAng * 2.0 + vPhase * 4.0) * 0.030) * uAmorphAmp;
    float gw = uGust * (0.45 + 0.55 * sin(streamAng * 2.0 - uFlutterPhase * 3.1 + wakeT * 5.0));

    // Unified filled 3D volumetric head + smooth streamline transition inside (fwd, right, localUp)
    float bodyEnv = sin(3.14159265 * pow(clamp(wakeT * 0.88 + 0.08, 0.04, 0.98), 0.58));
    float volR = pow(fract(vPhase * 7.13 + aLeafOrbit.y * 0.37), 0.55);
    vec3 spiritPos = spinePt;

    if (role < 0.5) {
      // Role 0: Filled 3D Volumetric Round Head (no hollow pipe!)
      float elev = (v - 0.5) * 2.0;
      float latR = sqrt(max(0.06, 1.0 - elev * elev));
      float rad3D = (0.04 + 0.27 * volR) * uHollowness * uMassScale;
      rad3D *= mix(1.0, 1.38, uGlideOpen) * mix(1.0, 0.94, uBoost * (1.0 - uGlideOpen));
      float bAng = streamAng + orbitTilt * 0.6;
      float xR = cos(bAng) * latR * rad3D;
      float yU = elev * rad3D * mix(0.95, 0.45, uGlideOpen);
      float zF = sin(bAng) * latR * rad3D * 1.15;
      // Direct monotonic clockwise angle around flight axis (no uBoost blend/multiply jump)
      float cs = cos(uBoostSpinPhase), sn = sin(uBoostSpinPhase);
      float rxR = xR * cs - yU * sn;
      float ryU = xR * sn + yU * cs;
      vec3 offset = right * rxR
        + localUp * (ryU + 0.08 * uMassScale * uSquash)
        + fwd * zF;
      spiritPos = spinePt + offset;
      vCoreDepth = clamp(0.18 + 0.82 * volR, 0.0, 1.0);
    } else if (role < 1.5) {
      // Role 1: Volumetric Mid-Body - fills core-to-shoulder transition smoothly into wake
      float midVol = 0.28 + 0.72 * volR;
      float mR = (0.04 + (0.26 * bodyEnv + abs(aLeafOrbit.z) * 0.05) * midVol) * uHollowness * uMassScale;
      mR *= mix(1.0, 1.56, uGlideOpen) * mix(1.0, 0.88, uBoost * (1.0 - uGlideOpen));
      float mAng = streamAng - wakeT * (0.9 + 1.1 * uSpeedNorm + 1.8 * uBoost) + uBoostSpinPhase;
      vec3 offset = right * (cos(mAng) * mR)
        + localUp * (sin(mAng) * mR * mix(0.88, 0.44, uGlideOpen) + 0.04 * (1.0 - wakeT) * uMassScale * (1.0 - uBoost * 0.65));
      spiritPos = spinePt + offset;
      vCoreDepth = clamp(0.28 + 0.72 * midVol, 0.0, 1.0);
    } else if (role < 2.5) {
      // Role 2: Trailing Ribbon Wake - leaves flowing smoothly along curved flight path
      float taper = 1.0 - 0.62 * pow(wakeT, 0.88);
      float wR = (0.07 + 0.18 * taper + abs(aLeafOrbit.z) * 0.06) * uHollowness * uMassScale;
      wR *= mix(1.0, 1.68, uGlideOpen) * mix(1.0, 0.88, uBoost * (1.0 - uGlideOpen));
      float ribbonAng = streamAng - wakeT * (1.8 + 2.8 * uSpeedNorm + 2.0 * uBoost) + uBoostSpinPhase;
      float flutterWave = sin(uFlutterPhase * 2.0 - wakeT * 5.8 + vPhase * 5.0) * (0.032 + 0.085 * wakeT) * uAmorphAmp;
      vec3 offset = right * (cos(ribbonAng) * wR + flutterWave)
        + localUp * (sin(ribbonAng) * wR * mix(0.66, 0.36, uGlideOpen) + cos(uFlutterPhase * 1.65 - wakeT * 4.8 + vPhase * 3.0) * 0.028 * wakeT);
      vec3 glideCanopy = uWakePts[0] + vec3(cos(ribbonAng) * (0.38 + wakeT * 0.36) * uMassScale, 0.14 + (1.0 - wakeT) * 0.16, sin(ribbonAng) * (0.38 + wakeT * 0.36) * uMassScale);
      spiritPos = mix(spinePt + offset, glideCanopy, uGlideOpen * 0.78);
      vCoreDepth = clamp(0.65 + 0.35 * wakeT, 0.0, 1.0);
    } else {
      // Role 3: Loose Airy Edge Leaves - buoyant outer leaves catching gentle currents
      float sR = (0.23 + 0.15 * bodyEnv + abs(aLeafOrbit.z) * 0.09) * uHollowness * uMassScale;
      sR *= mix(1.0, 1.72, uGlideOpen) * mix(1.0, 0.90, uBoost * (1.0 - uGlideOpen));
      float sAng = streamAng + sin(uFlutterPhase * 0.7 + vPhase * 8.0) * 0.45 - wakeT * (1.6 * uBoost) + uBoostSpinPhase;
      vec3 offset = right * (cos(sAng) * sR) + localUp * (sin(sAng) * sR * 0.65 + sin(tA) * 0.06);
      spiritPos = spinePt + offset;
      vCoreDepth = 1.0;
    }

    // Spawn coalesce swirl only during assemble (ease < 1)
    if (ease < 0.999) {
      float coAng = (1.0 - ease) * 3.8;
      float ca = cos(coAng), sa = sin(coAng);
      vec2 rel = spiritPos.xz - uWakePts[0].xz;
      spiritPos.xz = uWakePts[0].xz + vec2(rel.x * ca - rel.y * sa, rel.x * sa + rel.y * ca);
    }

    // Add gentle breeze turbulence, turn banking, gust ripple, and buoyant takeoff lift (zero spin)
    vec2 radialDir = normalize(spiritPos.xz - uWakePts[0].xz + vec2(cos(streamAng), sin(streamAng)) * 0.05);
    spiritPos.xz += radialDir * turbR + uTurnBank * (0.08 + 0.18 * wakeT) + uGustDir * gw * (0.05 + 0.14 * wakeT) + uVelXZ * (uTakeoff * 0.12);
    spiritPos.y += turbY + gw * (0.04 + 0.12 * v) + uTakeoff * (0.11 + 0.07 * (1.0 - aLeafPile.w)) * (1.0 - wakeT * 0.85);

    // Ground-contact-only Landing Spill: ONLY leaves close to the ground flatten & scatter outward
    float preY = spiritPos.y;
    float groundTouch = 1.0 - smoothstep(0.05, 0.34, preY);
    float spillAmt = uLandSpill * groundTouch * (0.65 + 0.35 * fract(vPhase * 5.7));
    vec2 spillDir = normalize(radialDir + uVelXZ * 0.40 + vec2(cos(aLeafPile.y), sin(aLeafPile.y)) * 0.35);
    spiritPos.xz += spillDir * spillAmt * (0.48 + 0.32 * abs(aLeafOrbit.z));
    spiritPos.y = mix(spiritPos.y, 0.024 + fract(vPhase * 3.13) * 0.065, clamp(spillAmt * 0.95, 0.0, 0.95));

    // 2. Dense Gravity-Settled Multi-Lobe Idle Leaf Mound (5 morphable idle mound styles)
    float pr = aLeafPile.x;
    float pa = aLeafPile.y;
    float layerDepth = aLeafPile.z;
    float lobe = 1.0 + 0.11 * sin(pa * 3.0 + 0.7) + 0.07 * cos(pa * 5.0 - 1.2) + 0.04 * sin(pa * 2.0 + 2.1);
    float baseMaxR = 0.50 * uMassScale;
    float moundH = uPileHeight * 0.84 * uMassScale * (0.94 + 0.10 * lobe);

    // Style A & B evaluation for smooth style morphing
    vec3 pilePosA = vec3(0.0);
    vec3 pilePosB = vec3(0.0);
    float slopeA = 0.0;
    float slopeB = 0.0;
    for (int sp = 0; sp < 2; sp++) {
      float st = sp == 0 ? uPileStyleA : uPileStyleB;
      float sR = baseMaxR;
      float sAng = pa;
      float sH = moundH;
      float sSlope = 0.0;
      float cBell = cos(1.5707963 * clamp(pr, 0.0, 1.0));
      float ySurf = 0.015 + cBell * cBell * sH;
      if (st > 0.5 && st < 1.5) {
        // 1: nest (hollowed cozy bowl in center, raised leafy rim)
        sR = baseMaxR * 1.18;
        float rim = smoothstep(0.18, 0.62, pr) * (1.0 - smoothstep(0.68, 1.0, pr));
        ySurf = 0.015 + (0.20 + 0.82 * rim) * sH;
        sSlope = (pr < 0.55 ? -0.8 : 1.1) * (1.5707963 * sH / max(0.15, sR));
      } else if (st >= 1.5 && st < 2.5) {
        // 2: spiral (swirling floral rosette mat)
        sR = baseMaxR * 1.28;
        sAng = pa + (1.0 - pr) * 2.4 + sin(uFlutterPhase * 0.5 + pr * 4.0) * 0.12;
        float petal = 0.55 + 0.45 * sin(pa * 3.0 + pr * 7.5);
        ySurf = 0.015 + cBell * (0.48 + 0.44 * petal) * sH;
        sSlope = (1.5707963 * sH * 0.65 / max(0.15, sR)) * sin(3.14159265 * clamp(pr, 0.0, 1.0));
      } else if (st >= 2.5 && st < 3.5) {
        // 3: ripple (wide gentle concentric meadow wave)
        sR = baseMaxR * 1.44;
        float wave = 0.5 + 0.5 * sin(pr * 12.0 - uFlutterPhase * 1.3);
        ySurf = 0.015 + (0.16 + 0.34 * wave) * (1.0 - pr * 0.55) * sH;
        sSlope = 0.45 * cos(pr * 12.0 - uFlutterPhase * 1.3) * (sH / max(0.2, sR));
      } else if (st >= 3.5) {
        // 4: spire (tall narrow leaf bud tower)
        sR = baseMaxR * 0.70;
        sAng = pa + pr * 1.4;
        float bud = pow(max(0.0, 1.0 - pr), 1.35);
        ySurf = 0.015 + bud * sH * 1.62;
        sSlope = (2.1 * sH / max(0.12, sR)) * (1.0 - 0.3 * pr);
      } else {
        sSlope = (1.5707963 * sH / max(0.15, sR)) * sin(3.14159265 * clamp(pr, 0.0, 1.0)) * 0.88;
      }
      float rBase = (0.02 + pow(pr, 0.92) * sR * lobe) * mix(0.84, 1.02, layerDepth);
      float py = max(0.015, mix(0.015, ySurf, mix(0.30, 1.0, layerDepth)));
      vec3 pp = vec3(cos(sAng) * rBase, py, sin(sAng) * rBase);
      if (sp == 0) { pilePosA = pp; slopeA = sSlope; }
      else { pilePosB = pp; slopeB = sSlope; }
    }

    float maxR = baseMaxR * mix(1.0, 1.15, step(0.5, uPileStyleB) * (1.0 - step(3.5, uPileStyleB)));
    float rustle = (sin(uFlutterPhase * 1.05 + vPhase * 9.0) * 0.005 + uGust * 0.028 * (1.0 - pr * 0.4)) * layerDepth;
    vec3 pilePos = mix(pilePosA, pilePosB, clamp(uPileStyleBlend, 0.0, 1.0));
    float slope = mix(slopeA, slopeB, clamp(uPileStyleBlend, 0.0, 1.0));
    float rBase = length(pilePos.xz);
    pilePos.y += rustle;
    pilePos.xz += uGustDir * uGust * 0.035 * (1.0 - pr);
    float physAmt = clamp(aPhysOffset.w, 0.0, 1.0);
    if (physAmt > 0.0005) {
      pilePos += aPhysOffset.xyz;
      pilePos.y = max(0.015, pilePos.y);
    }

    // Very subtle occasional stir on just ~4% of outer leaves so the mound stays calm & grounded
    float isIdleScout = step(0.96, fract(vPhase * 17.3));
    float stirLoop = max(0.0, sin(uFlutterPhase * 0.38 + vPhase * 19.0)) * uIdleStir * isIdleScout;
    if (stirLoop > 0.01) {
      float stirAng = pa + uFlutterPhase * 0.55 + stirLoop * 1.2;
      float stirR = rBase + 0.12 * stirLoop;
      pilePos.x = mix(pilePos.x, cos(stirAng) * stirR, stirLoop * 0.65);
      pilePos.z = mix(pilePos.z, sin(stirAng) * stirR, stirLoop * 0.65);
      pilePos.y += stirLoop * 0.14;
    }

    // Gentle gliding sway during hover <-> pile transition (no tornado whip)
    float transArc = sin(3.14159265 * pileEase);
    vec3 formPos = mix(spiritPos, pilePos, pileEase);
    formPos.x += cos(uFlutterPhase * 1.9 + vPhase * 12.0) * transArc * (0.08 + 0.05 * vPhase);
    formPos.z += sin(uFlutterPhase * 1.7 + vPhase * 14.0) * transArc * (0.08 + 0.05 * vPhase);
    formPos.y += transArc * (0.04 + 0.04 * (1.0 - aLeafPile.w));

    // 2b. Whirlwind dance: leaves peel off the mound in a staggered cascade and spiral up a cone
    float dProg = clamp(uDance * 1.6 - aLeafPile.w * 0.6, 0.0, 1.0);
    float dEase = dProg * dProg * (3.0 - 2.0 * dProg);
    float colH = fract(vPhase * 3.17 + aLeafPile.x * 0.7);
    float dRad = (0.14 + 0.42 * colH * colH + 0.05 * sin(uDancePhase * 2.3 + vPhase * 20.0)) * uMassScale;
    float dAng = pa + uDancePhase * (2.6 - colH * 1.1) + colH * 5.5;
    vec3 dancePos = vec3(cos(dAng) * dRad, (0.14 + colH * 1.52) * uMassScale, sin(dAng) * dRad);
    formPos = mix(formPos, dancePos, dEase);

    // 2c. Parent leaves participating in 2D art lift slightly and shrink smoothly as 3 micro-leaves bloom out
    float splitScale = 1.0;
    if (aArtTarget.w > 0.5 && uArtAmt > 0.001) {
      float t0 = aArtTarget.z * 0.72;
      float leafProg = clamp((uArtBuild - t0) / 0.28, 0.0, 1.0);
      float leafEase = leafProg * leafProg * (3.0 - 2.0 * leafProg);
      float rDelay = (1.0 - aArtTarget.z) * 0.38;
      float rProg = clamp((uArtRelease - rDelay) / 0.62, 0.0, 1.0);
      float rEase = rProg * rProg * (3.0 - 2.0 * rProg);
      float splitAmt = leafEase * (1.0 - rEase) * uArtAmt * (1.0 - dEase);
      formPos.y += sin(3.14159265 * clamp(splitAmt, 0.0, 1.0)) * 0.07 * uMassScale;
      splitScale = 1.0 - smoothstep(0.0, 0.28, splitAmt);
    }
    vArtAccent = 0.0;

    // 3. Spawn coalesce from scattered leaves
    float scAng = aLeafProps.w + (1.0 - ease) * 1.25;
    float scRad = aLeafProps.z;
    vec3 scatterPos = vec3(cos(scAng) * scRad, 0.03 + fract(aLeafOrbit.w * 3.17) * 0.26, sin(scAng) * scRad);
    vec3 centerPos = mix(scatterPos, formPos, ease);
    centerPos.y += sin(ease * 3.14159265) * (0.24 + v * 0.30);

    // 3b. Tree-trunk parting & rustle: leaves split cleanly around tree trunks and flutter on contact
    if (uTrunkPos.w > 0.01) {
      vec2 fromTrunk = centerPos.xz - uTrunkPos.xy;
      float dTrunk = length(fromTrunk);
      float clearR = uTrunkPos.z + 0.34;
      float partMask = (1.0 - smoothstep(uTrunkPos.z * 0.35, clearR, dTrunk)) * uTrunkPos.w;
      if (partMask > 0.001) {
        vec2 pushDir = dTrunk > 0.005 ? (fromTrunk / dTrunk) : vec2(cos(aLeafOrbit.x), sin(aLeafOrbit.x));
        // Bias parting sideways around travel direction so leaves part smoothly to left/right of the trunk
        vec2 sideDir = vec2(-uVelXZ.y, uVelXZ.x);
        float sideSign = dot(pushDir, sideDir) >= 0.0 ? 1.0 : -1.0;
        vec2 splitDir = normalize(mix(pushDir, sideDir * sideSign, 0.45));
        float pushAmt = max(0.0, clearR - dTrunk) * 0.88 + uTrunkBump * 0.14;
        centerPos.xz += splitDir * pushAmt * partMask;
        float rustle = sin(uFlutterPhase * 10.5 + vPhase * 28.0) * (0.045 * partMask + 0.04 * uTrunkBump);
        centerPos.xz += pushDir * rustle;
        centerPos.y += cos(uFlutterPhase * 9.0 + vPhase * 21.0) * 0.04 * (partMask + uTrunkBump * 0.5);
      }
    }

    // 4. Orientation: exact tangent-plane mound frame + weather-vaning airflow frame (zero self-spin!)
    vec3 eR = normalize(vec3(pilePos.x, 0.0, pilePos.z) + vec3(cos(pa), 0.0, sin(pa)) * 0.02);
    vec3 eT = vec3(-eR.z, 0.0, eR.x);
    vec3 moundN = normalize(vec3(eR.x * slope, 1.0, eR.z * slope));
    vec3 downSlope = normalize(cross(moundN, eT));
    float inPlaneAng = (fract(vPhase * 13.7) - 0.5) * 6.2831 + stirLoop * 1.1;
    vec3 pX = normalize(cos(inPlaneAng) * eT + sin(inPlaneAng) * downSlope);
    vec3 pY = normalize(cross(moundN, pX));
    float jX = (fract(vPhase * 5.3) - 0.5) * 0.16 + uGust * 0.12 * sin(vPhase * 8.0) + stirLoop * 0.35;
    float jY = (fract(vPhase * 3.7) - 0.5) * 0.16 + stirLoop * 0.28;
    vec3 pN = normalize(moundN + pX * jX + pY * jY);
    pX = normalize(pX - pN * dot(pX, pN));
    pY = cross(pN, pX);
    if (physAmt > 0.0005) {
      mat3 physR = rotY(aPhysRot.y) * rotX(aPhysRot.x) * rotZ(aPhysRot.z);
      pX = normalize(physR * pX);
      pY = normalize(physR * pY);
      pN = normalize(physR * pN);
    }

    // Calm horizontal hover direction matching resting orientation (prevents twist when stopping/settling)
    vec3 calmX = normalize(vec3(pX.x, 0.0, pX.z) + vec3(0.001, 0.0, 0.0));
    float moveAlign = smoothstep(0.03, 0.42, uSpeedNorm);
    vec3 flowDir = normalize(fwd + right * ((vPhase - 0.5) * 0.34 + sin(uFlutterPhase * 1.45 - wakeT * 4.4 + vPhase * 8.0) * 0.16));
    if (uBoost > 0.01) {
      float helixAng = streamAng - wakeT * 2.0 + uBoostSpinPhase;
      vec3 helixTan = normalize(fwd * 0.76 + (-right * sin(helixAng) + localUp * cos(helixAng)) * 0.65);
      flowDir = normalize(mix(flowDir, helixTan, uBoost * 0.28));
    }
    float alignSign = dot(calmX, flowDir) < 0.0 ? -1.0 : 1.0;
    vec3 aX = normalize(mix(calmX, flowDir * alignSign, moveAlign));

    float wavePitch = sin(uFlutterPhase * 1.75 - wakeT * 5.0 + vPhase * 9.0) * (0.13 + 0.14 * uSpeedNorm + 0.14 * uGust) * (1.0 - 0.55 * uGlideOpen);
    float waveBank = cos(uFlutterPhase * 1.35 - wakeT * 4.0 + vPhase * 7.0) * (0.15 + 0.13 * uSpeedNorm + 0.12 * uGust);
    float browPitch = (1.0 - smoothstep(0.0, 0.32, wakeT)) * 0.22 * moveAlign * (1.0 - uGlideOpen);
    // 3D flank-wrapping aerodynamic leaf normal (side leaves wrap smoothly around the rounded head & flanks)
    vec3 relVol = spiritPos - (spinePt + vec3(0.0, 0.06 * uMassScale * (1.0 - wakeT * 0.6), 0.0));
    vec3 outDir3D = normalize(vec3(relVol.x, max(-0.18, relVol.y) + 0.10, relVol.z) + vec3(0.0, 0.04, 0.0));
    float wrapWeight = mix(0.82, 0.46, smoothstep(0.18, 0.78, wakeT)) * (1.0 - 0.68 * uGlideOpen);
    vec3 baseNormal = normalize(mix(vec3(0.0, 1.0, 0.0), outDir3D, wrapWeight));
    vec3 aN = normalize(
      baseNormal
      + fwd * (wavePitch - browPitch + uJumpDive * headDiveMask * 0.28)
      + right * (waveBank + uTurnBank.x * 0.30)
    );
    aN = normalize(mix(aN, vec3(0.0, 1.0, 0.0), clamp(spillAmt * 0.85, 0.0, 0.85)));
    vec3 aXProj = aX - aN * dot(aX, aN);
    if (length(aXProj) < 0.05) aXProj = cross(aN, right);
    aX = normalize(aXProj);

    // Align pile in-plane orientation with aX hemisphere so blend never cancels out
    if (dot(aX, pX) < 0.0) {
      pX = -pX;
      pY = -pY;
    }

    float pileWeight = pileEase * (1.0 - dEase);
    vec3 bN = normalize(mix(aN, pN, pileWeight));
    vec3 bX = mix(aX, pX, pileWeight);
    bX = normalize(bX - bN * dot(bX, bN) + vec3(0.0001, 0.0, 0.0));
    vec3 bY = cross(bN, bX);
    mat3 baseRot = mat3(bX, bY, bN);

    float fadeIn = smoothstep(0.0, 0.22, prog);
    float sMin = min(uLeafSizeMin, uLeafSizeMax);
    float sMax = max(uLeafSizeMin, uLeafSizeMax);
    float effSeed = mix(sizeSeed, 0.36 + 0.64 * sizeSeed, pileWeight * 0.65);
    float sizeDiversity = mix(sMin, sMax, effSeed) * aLeafProps.x * tileAreaComp(tileIdx);
    float pileSizeBoost = mix(1.0, 1.32, pileWeight);
    float sc = uLeafScale * sizeDiversity * fadeIn * present * (0.82 + 0.24 * uMassScale) * pileSizeBoost * splitScale;

    // Living leaf: gentle animated cupping + slow twist (calmer & flatter when shingled in pile)
    vec3 lp = position;
    float nx = lp.x / 0.11;
    float ny = lp.y / 0.09;
    float calm = mix(1.0, 0.18, pileWeight);
    float curlAmp = (0.010 + 0.015 * (0.5 + 0.5 * sin(uFlutterPhase * 1.3 + vPhase * 8.0))) * calm;
    lp.z += (ny * ny * 0.8 - nx * nx * 0.6) * curlAmp;
    lp.z += nx * ny * sin(uFlutterPhase * 1.1 + vPhase * 5.0) * 0.014 * calm;

    vec3 localV = baseRot * (lp * sc);
    vec3 localN = bN;

    if (dEase > 0.001) {
      float danceYaw = -dAng + 1.5708 + sin(uDancePhase * 1.7 + vPhase * 9.0) * 0.5;
      float dancePitch = 0.5 + sin(uDancePhase * 2.1 + vPhase * 13.0) * 0.9;
      float danceRoll = sin(uDancePhase * 1.3 + vPhase * 7.0) * 1.0 + (colH - 0.5) * 0.8;
      mat3 danceRot = rotY(danceYaw) * rotX(dancePitch) * rotZ(danceRoll);
      localV = mix(localV, danceRot * (lp * sc), dEase);
      localN = normalize(mix(localN, danceRot * normalize(normal), dEase));
    }

    vec3 outDir = centerPos - uWakePts[0];
    vec3 shellN = normalize(mix(outDir + vec3(0.0, 0.05, 0.0), vec3(formPos.x, 0.72, formPos.z), pileEase) + vec3(0.0, 0.02, 0.0));
    vec3 blendedN = normalize(mix(localN, shellN, 0.44));

    // Rich 3D layer & crevice occlusion + grounded contact AO + directional volume self-shadow
    float baseAO = mix(0.68, 1.0, smoothstep(0.015, 0.19, centerPos.y));
    float pileAO = mix(0.24, 1.0, aLeafPile.z) * (0.76 + 0.24 * aLeafPile.x) * baseAO;
    float airVertAO = smoothstep(-0.28, 0.24, (spiritPos.y - spinePt.y) / max(0.15, uMassScale));
    float airAO = mix(0.38, 1.0, vCoreDepth) * mix(0.60, 1.04, airVertAO);
    vShadowAO = clamp(mix(airAO, pileAO, pileEase), 0.20, 1.04);

    vec3 volFromCore = centerPos - uCorePos;
    vSunSide = dot(normalize(volFromCore + vec3(0.0, 0.04, 0.0)), normalize(uSunDir)) * 0.5 + 0.5;
    float coreDist = length(volFromCore) / max(0.18, uMassScale);
    vInnerGlow = exp(-coreDist * 3.0) * mix(1.18, 0.52, vCoreDepth);
    // Only the lower water-touching portion of leaves darkens, rising proportionally with uWetness (0..1 -> 0..30% slow)
    float wetLine = mix(0.16, 0.50, clamp(uWetness, 0.0, 1.0)) + (vPhase - 0.5) * 0.14;
    vWetMask = (1.0 - smoothstep(wetLine - 0.16, wetLine + 0.14, centerPos.y)) * clamp(uWetness, 0.0, 1.0);

    vec4 wp = modelMatrix * vec4(centerPos + localV, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * blendedN);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const ART_LEAF_VERT = /* glsl */ `
  attribute vec4 aArtStart;    // x,y,z: parent mound resting pos at massScale=1, w: subIdx (0..2)
  attribute vec4 aArtTarget;   // x,y: 2D shape coords, z: order (0..1), w: 0=inactive, 1..5=part+1
  attribute vec4 aLeafStyle;   // x: atlasTile, y: unused, z: tint, w: warmth
  attribute vec4 aLeafProps;   // x: microJitter, y: phase
  attribute vec3 aColLight;
  attribute vec3 aColMid;
  attribute vec3 aColShadow;

  uniform float uFlutterPhase;
  uniform float uPileHeight;
  uniform float uGust;
  uniform vec2 uGustDir;
  uniform float uLeafScale;
  uniform float uMassScale;
  uniform float uDance;
  uniform float uArtBuild;
  uniform float uArtRelease;
  uniform float uArtAmt;
  uniform float uArtPhase;
  uniform vec2 uArtDir;
  uniform float uArtCircleMode;
  uniform float uArtRingRot;
  uniform float uArtAnimType;
  uniform float uArtHoldTime;
  uniform float uArtHoldAmt;
  uniform vec3 uArtPokePos;
  uniform float uArtPokeAmt;
  uniform vec2 uAtlasGrid;
  uniform vec3 uSunDir;
  uniform vec3 uCorePos;

  varying vec2 vAtlasUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying vec3 vColLight;
  varying vec3 vColMid;
  varying vec3 vColShadow;
  varying float vPhase;
  varying float vHeightNorm;
  varying float vTint;
  varying float vWarm;
  varying float vCoreDepth;
  varying float vShadowAO;
  varying float vSunSide;
  varying float vInnerGlow;
  varying float vWetMask;
  varying float vArtAccent;

  float tileAreaComp(float t) {
    if (t > 5.5 && t < 6.5) return 1.32;
    if (t > 1.5 && t < 2.5) return 1.12;
    if (t > 6.5) return 1.06;
    return 1.0;
  }

  vec2 rot2D(vec2 p, float a) {
    float c = cos(a), s = sin(a);
    return vec2(p.x * c - p.y * s, p.x * s + p.y * c);
  }

  // Sharp natural blink pulse (0 = open, 1 = closed) starting ~0.55s after hold begins
  float blinkEnv(float t, float period, float offset) {
    float ph = mod(max(0.0, t + offset), period);
    float up = smoothstep(0.0, 0.11, ph);
    float dn = 1.0 - smoothstep(0.11, 0.25, ph);
    return up * dn;
  }

  void main() {
    float tileIdx = floor(aLeafStyle.x + 0.5);
    float colIdx = mod(tileIdx, uAtlasGrid.x);
    float rowIdx = floor(tileIdx / uAtlasGrid.x);
    vec2 padUv = mix(vec2(0.015), vec2(0.985), uv);
    vAtlasUv = vec2((colIdx + padUv.x) / uAtlasGrid.x, ((uAtlasGrid.y - 1.0 - rowIdx) + padUv.y) / uAtlasGrid.y);

    if (aArtTarget.w < 0.5 || uArtAmt <= 0.001 || uDance > 0.85) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }

    float rDelay = (1.0 - aArtTarget.z) * 0.38;
    float rProg = clamp((uArtRelease - rDelay) / 0.62, 0.0, 1.0);
    float rEase = rProg * rProg * (3.0 - 2.0 * rProg);

    float leafEase = 0.0;
    vec2 artPlaceXY = aArtTarget.xy;
    if (aArtTarget.w < 1.5 && uArtCircleMode > 0.5) {
      float frac = clamp(aArtTarget.z / 0.56, 0.0, 1.0);
      float liftProg = clamp((uArtBuild - frac * 0.44) / 0.14, 0.0, 1.0);
      leafEase = liftProg * liftProg * liftProg * (liftProg * (liftProg * 6.0 - 15.0) + 10.0);
      float bSoft = 1.0 - pow(1.0 - clamp(uArtBuild / 0.64, 0.0, 1.0), 1.55);
      float maxArc = (1.0 - frac) * (83.0 / 84.0);
      float curArc = clamp((bSoft - frac * 0.78) * 1.24, 0.0, maxArc);
      float curAng = -1.5707963 - curArc * 6.2831853;
      float rRing = 0.92 + (fract(aLeafProps.y * 7.13) - 0.5) * 0.018;
      artPlaceXY = vec2(cos(curAng), sin(curAng)) * rRing;
    } else {
      float t0 = aArtTarget.z * 0.72;
      float leafProg = clamp((uArtBuild - t0) / 0.28, 0.0, 1.0);
      leafEase = leafProg * leafProg * leafProg * (leafProg * (leafProg * 6.0 - 15.0) + 10.0);
    }

    float danceFade = 1.0 - smoothstep(0.0, 0.5, uDance);
    float artW = leafEase * (1.0 - rEase) * uArtAmt * danceFade;
    if (artW <= 0.002) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }

    vColLight = aColLight;
    vColMid = aColMid;
    vColShadow = aColShadow;
    vPhase = aLeafProps.y;
    vTint = aLeafStyle.z;
    vWarm = aLeafStyle.w;

    float artInFlight = sin(3.14159265 * clamp(artW, 0.0, 1.0));
    vec3 artFwd = normalize(vec3(uArtDir.x, 0.0, uArtDir.y) + vec3(0.0, 0.0, 0.0001));
    vec3 artRight = vec3(artFwd.z, 0.0, -artFwd.x);
    vec3 artUp = vec3(0.0, 1.0, 0.0);

    vec3 startPos = aArtStart.xyz * uMassScale;
    float subAng = aArtStart.w * 2.0943951 + vPhase * 6.2831;
    startPos += vec3(cos(subAng), 0.35, sin(subAng)) * (0.06 * artInFlight * uMassScale);

    vec3 flightArc = vec3(0.0);
    if (aArtTarget.w < 1.5 && uArtCircleMode > 0.5) {
      flightArc = artFwd * (artInFlight * 0.14) - artUp * (0.10 * (1.0 - leafEase) * artInFlight);
    } else if (aArtTarget.w < 1.5) {
      float leadAng = (1.0 - leafEase) * 0.95;
      float lc = cos(leadAng), ls = sin(leadAng);
      float sweepR = 1.0 + artInFlight * 0.22;
      artPlaceXY = vec2(
        aArtTarget.x * lc - aArtTarget.y * ls,
        aArtTarget.x * ls + aArtTarget.y * lc
      ) * sweepR;
      flightArc = artFwd * (artInFlight * 0.16) - artUp * (0.12 * (1.0 - leafEase) * artInFlight);
    } else {
      float sWave = sin(leafEase * 4.712389 + vPhase * 6.2831);
      flightArc = artRight * (sWave * 0.14 * artInFlight)
        + artFwd * (0.20 * artInFlight)
        - artUp * (0.14 * (1.0 - leafEase) * artInFlight);
    }

    if (aArtTarget.w < 1.5 && abs(uArtRingRot) > 0.0001) {
      float rc = cos(uArtRingRot), rs = sin(uArtRingRot);
      artPlaceXY = vec2(
        artPlaceXY.x * rc + artPlaceXY.y * rs,
        -artPlaceXY.x * rs + artPlaceXY.y * rc
      );
    }

    float holdW = uArtHoldAmt * leafEase * (1.0 - rEase);
    if (holdW > 0.001 && aLeafStyle.y > 0.5) {
      float animGrp = floor(aLeafStyle.y + 0.5);
      vec2 piv = aLeafProps.zw;
      float ht = uArtHoldTime;

      if (uArtAnimType < 1.5) {
        // 1: smiley (natural blink + gentle smile breath)
        if (animGrp < 2.5) {
          float b = max(blinkEnv(ht, 2.5, 1.95), blinkEnv(ht, 5.0, 4.10)) * holdW;
          vec2 d = artPlaceXY - piv;
          d.y *= mix(1.0, 0.14, b);
          d.x *= mix(1.0, 1.16, b);
          artPlaceXY = piv + d;
        } else if (animGrp > 2.5 && animGrp < 3.5) {
          artPlaceXY.y += sin(ht * 2.2) * 0.016 * holdW;
        }
      } else if (uArtAnimType < 2.5) {
        // 2: wink (left eye soft blink + right wink arc bounce + cheeky smile)
        if (animGrp < 1.5) {
          float b = blinkEnv(ht, 2.8, 1.8) * holdW;
          vec2 d = artPlaceXY - piv;
          d.y *= mix(1.0, 0.18, b);
          artPlaceXY = piv + d;
        } else if (animGrp < 2.5) {
          float w = 0.5 + 0.5 * sin(ht * 3.8);
          vec2 d = artPlaceXY - piv;
          d *= 1.0 + 0.06 * w * holdW;
          artPlaceXY = piv + d + vec2(0.0, w * 0.032 * holdW);
        } else if (animGrp < 3.5) {
          artPlaceXY.y += sin(ht * 3.8) * 0.018 * holdW;
        }
      } else if (uArtAnimType < 3.5) {
        // 3: cheeky (quick left blink + right wink + playful wagging tongue)
        if (animGrp < 1.5) {
          float b = blinkEnv(ht, 2.6, 1.9) * holdW;
          vec2 d = artPlaceXY - piv;
          d.y *= mix(1.0, 0.15, b);
          artPlaceXY = piv + d;
        } else if (animGrp < 2.5) {
          artPlaceXY.y += sin(ht * 4.4) * 0.022 * holdW;
        } else if (animGrp > 3.5 && animGrp < 4.5) {
          float wag = sin(ht * 5.2) * 0.16 * holdW;
          artPlaceXY = piv + rot2D(artPlaceXY - piv, wag);
          artPlaceXY.y -= abs(sin(ht * 5.2)) * 0.020 * holdW;
        }
      } else if (uArtAnimType < 4.5) {
        // 4: cute / happy_eyes (cheerful eye bounce + blush pulse + widen smile)
        if (animGrp < 2.5) {
          float bnc = abs(sin(ht * 3.0)) * holdW;
          vec2 d = artPlaceXY - piv;
          d *= 1.0 + 0.05 * sin(ht * 3.0) * holdW;
          artPlaceXY = piv + d + vec2(0.0, bnc * 0.042);
        } else if (animGrp > 8.5 && animGrp < 9.5) {
          vec2 d = artPlaceXY - piv;
          artPlaceXY = piv + d * (1.0 + 0.10 * sin(ht * 3.0) * holdW);
        } else if (animGrp > 2.5 && animGrp < 3.5) {
          vec2 d = artPlaceXY - piv;
          d.x *= 1.0 + 0.05 * sin(ht * 3.0) * holdW;
          artPlaceXY = piv + d;
        }
      } else if (uArtAnimType < 5.5) {
        // 5: cat (cat blink + alternating ear twitch + whisker wiggle + :3 mouth bob)
        if (animGrp < 2.5) {
          float b = blinkEnv(ht, 2.7, 2.05) * holdW;
          vec2 d = artPlaceXY - piv;
          d.y *= mix(1.0, 0.12, b);
          artPlaceXY = piv + d;
        } else if (animGrp > 4.5 && animGrp < 5.5) {
          float tw = blinkEnv(ht, 2.3, 1.7) * holdW;
          artPlaceXY = piv + rot2D(artPlaceXY - piv, tw * 0.16);
        } else if (animGrp > 5.5 && animGrp < 6.5) {
          float tw = blinkEnv(ht, 2.3, 0.6) * holdW;
          artPlaceXY = piv + rot2D(artPlaceXY - piv, -tw * 0.16);
        } else if (animGrp > 6.5 && animGrp < 8.5) {
          float sgn = animGrp < 7.5 ? 1.0 : -1.0;
          float ph = animGrp > 7.5 ? 0.8 : 0.0;
          float wig = sgn * sin(ht * 4.2 + ph) * 0.08 * holdW;
          artPlaceXY = piv + rot2D(artPlaceXY - piv, wig);
        } else if (animGrp > 2.5 && animGrp < 3.5) {
          artPlaceXY.y += sin(ht * 2.6) * 0.012 * holdW;
        }
      } else if (uArtAnimType < 6.5) {
        // 6: heart_eyes (lub-dub heartbeat pulse on both hearts)
        if (animGrp < 2.5) {
          float hb = mod(ht, 1.25);
          float beat = exp(-pow((hb - 0.18) / 0.09, 2.0)) * 0.18
                     + exp(-pow((hb - 0.40) / 0.11, 2.0)) * 0.11;
          artPlaceXY = piv + (artPlaceXY - piv) * (1.0 + beat * holdW);
        }
      } else if (uArtAnimType < 7.5) {
        // 7: surprised (wide-eyed subtle pulse + O-mouth breathing)
        if (animGrp < 2.5) {
          float p = 0.5 + 0.5 * sin(ht * 3.4);
          artPlaceXY = piv + (artPlaceXY - piv) * (1.0 + 0.07 * p * holdW);
        } else if (animGrp < 3.5) {
          artPlaceXY = piv + (artPlaceXY - piv) * (1.0 + 0.13 * sin(ht * 3.4) * holdW);
        }
      } else if (uArtAnimType < 8.5) {
        // 8: sleepy (slow drowsy head nod/breathing bob)
        float br = 0.5 + 0.5 * sin(ht * 1.45 - 1.5707963);
        if (animGrp < 2.5) {
          vec2 d = artPlaceXY - piv;
          d.y *= mix(1.0, 0.78, br * holdW);
          artPlaceXY = piv + d;
        }
        artPlaceXY.y -= br * 0.055 * holdW;
      } else if (uArtAnimType < 9.5) {
        // 9: arrow_left (beckoning left pulse)
        if (animGrp > 9.5) {
          artPlaceXY.x -= (0.5 + 0.5 * sin(ht * 3.8)) * 0.10 * holdW;
        }
      } else if (uArtAnimType < 10.5) {
        // 10: arrow_right (beckoning right pulse)
        if (animGrp > 9.5) {
          artPlaceXY.x += (0.5 + 0.5 * sin(ht * 3.8)) * 0.10 * holdW;
        }
      } else if (uArtAnimType < 11.5) {
        // 11: butterfly (3D wing flutter + figure-8 hover)
        float flap = sin(ht * 6.2) * holdW;
        if (animGrp > 10.5 && animGrp < 11.5) {
          vec2 d = artPlaceXY - piv;
          d.x *= 1.0 - abs(flap) * 0.34;
          d.y += flap * 0.11 * abs(d.x);
          artPlaceXY = piv + d;
        } else if (animGrp > 11.5 && animGrp < 12.5) {
          vec2 d = artPlaceXY - piv;
          d.x *= 1.0 - abs(flap) * 0.34;
          d.y += flap * 0.11 * abs(d.x);
          artPlaceXY = piv + d;
        }
        artPlaceXY.x += sin(ht * 1.8) * 0.13 * holdW;
        artPlaceXY.y += sin(ht * 3.6) * 0.07 * holdW;
      } else if (uArtAnimType < 12.5) {
        // 12: bird (soaring wing beats + circling flight)
        float flap = sin(ht * 5.2) * holdW;
        if (animGrp > 10.5 && animGrp < 12.5) {
          vec2 d = artPlaceXY - piv;
          d.y += flap * 0.24 * clamp(abs(d.x) * 1.4, 0.0, 1.0);
          artPlaceXY = piv + d;
        }
        artPlaceXY.x += sin(ht * 1.7) * 0.22 * holdW;
        artPlaceXY.y += (cos(ht * 3.4) * 0.06 - flap * 0.03) * holdW;
      } else if (uArtAnimType < 13.5) {
        // 13: deer (gentle head/antler tilt listening + brisk tail wag)
        if (animGrp > 12.5 && animGrp < 13.5) {
          float nod = sin(ht * 2.1) * 0.11 * holdW;
          artPlaceXY = piv + rot2D(artPlaceXY - piv, nod);
        } else if (animGrp > 13.5) {
          float wag = sin(ht * 7.2) * 0.24 * holdW;
          artPlaceXY = piv + rot2D(artPlaceXY - piv, wag);
        }
      } else {
        // 14: rabbit (ear twitch + cute gentle hop)
        if (animGrp > 13.5) {
          float tw = sin(ht * 4.8) * 0.14 * holdW;
          artPlaceXY = piv + rot2D(artPlaceXY - piv, tw);
        }
        float hop = max(0.0, sin(ht * 4.2)) * 0.11 * holdW;
        artPlaceXY.y += hop;
      }
    }

    float moundH = uPileHeight * 0.84 * uMassScale;
    float artRad = 0.68 * uMassScale;
    vec3 artCenter = vec3(0.0, moundH + artRad + 0.36 * uMassScale, 0.0);

    float swayX = sin(uArtPhase * 1.15) * 0.040 + sin(uArtPhase * 0.62 + 1.1) * 0.018;
    float swayY = sin(uArtPhase * 0.85 + 0.7) * 0.024;
    float swayZ = sin(uArtPhase * 1.35 + aArtTarget.x * 2.1 + aArtTarget.y * 1.5) * 0.030
      + dot(uGustDir, artFwd.xz) * uGust * 0.075;
    float micro = sin(uFlutterPhase * 1.45 + vPhase * 9.0) * 0.007;
    float layerZ = aArtTarget.w > 1.5 ? 0.028 : 0.0;

    vec3 artTargetPos = artCenter
      + artRight * (artPlaceXY.x * artRad + swayX + micro)
      + artUp * (artPlaceXY.y * artRad + swayY + cos(uFlutterPhase * 1.2 + vPhase * 7.0) * 0.006)
      + artFwd * (layerZ + swayZ)
      + flightArc;

    if (uArtPokeAmt > 0.002) {
      vec3 dP = artTargetPos - uArtPokePos;
      float distP = length(dP);
      float pokeW = (1.0 - smoothstep(0.04, 0.44 * uMassScale, distP)) * uArtPokeAmt * holdW;
      if (pokeW > 0.001) {
        vec3 pushP = distP > 0.005 ? normalize(dP) : vec3(0.0, -1.0, 0.0);
        artTargetPos += pushP * pokeW * 0.20 * uMassScale;
        artTargetPos.y -= pokeW * 0.30 * uMassScale;
      }
    }

    vec3 centerPos = mix(startPos, artTargetPos, artW);

    float tiltA = sin(uArtPhase * 1.6 + vPhase * 8.0) * 0.14;
    float tiltB = cos(uArtPhase * 1.3 + vPhase * 6.0) * 0.12;
    float flyWobA = sin(uFlutterPhase * 2.4 + vPhase * 11.0) * 0.55 * artInFlight;
    float flyWobB = cos(uFlutterPhase * 2.0 + vPhase * 9.0) * 0.45 * artInFlight;
    vec3 bN = normalize(artFwd + artRight * (tiltA + flyWobA) + artUp * (tiltB + flyWobB));

    vec2 strokeTan2D = vec2(0.0, 1.0);
    if (aArtTarget.w < 1.5) {
      strokeTan2D = normalize(vec2(artPlaceXY.y, -artPlaceXY.x) + vec2(0.001, 0.0));
    } else if (aArtTarget.w > 4.5) {
      strokeTan2D = normalize(vec2(1.0, sin(vPhase * 6.2831) * 0.25));
    } else if (aArtTarget.w > 3.5) {
      vec2 md = aArtTarget.xy - vec2(0.0, -0.04);
      strokeTan2D = normalize(vec2(-md.y, md.x) + vec2(0.001, 0.0));
    } else {
      strokeTan2D = normalize(vec2(-sin(vPhase * 6.2831), cos(vPhase * 6.2831)) * 0.25 + vec2(0.0, 1.0));
    }
    vec3 bX = normalize(artRight * strokeTan2D.x + artUp * strokeTan2D.y);
    bX = normalize(bX - bN * dot(bX, bN) + vec3(0.0001, 0.0, 0.0));
    vec3 bY = cross(bN, bX);
    mat3 baseRot = mat3(bX, bY, bN);

    float bloom = smoothstep(0.02, 0.24, artW);
    float artSizeMul = aArtTarget.w > 4.5 ? 0.36 : (aArtTarget.w > 3.5 ? 0.42 : (aArtTarget.w > 2.5 ? 0.36 : (aArtTarget.w > 1.5 ? 0.40 : 0.50)));
    float sc = uLeafScale * aLeafProps.x * tileAreaComp(tileIdx) * bloom * (0.82 + 0.24 * uMassScale) * artSizeMul;

    vec3 lp = position;
    float nx = lp.x / 0.11;
    float ny = lp.y / 0.09;
    float curlAmp = (0.008 + 0.010 * (0.5 + 0.5 * sin(uFlutterPhase * 1.3 + vPhase * 8.0))) * 0.25;
    lp.z += (ny * ny * 0.8 - nx * nx * 0.6) * curlAmp;

    vec3 localV = baseRot * (lp * sc);

    vHeightNorm = clamp(centerPos.y / max(0.3, moundH + artRad * 2.0), 0.0, 1.0);
    vCoreDepth = 0.85;
    vShadowAO = 0.96;
    vSunSide = dot(normalize(centerPos - uCorePos + vec3(0.0, 0.04, 0.0)), normalize(uSunDir)) * 0.5 + 0.5;
    vInnerGlow = 0.15;
    vWetMask = 0.0;
    vArtAccent = (aArtTarget.w > 1.5) ? artW : 0.0;

    vec4 wp = modelMatrix * vec4(centerPos + localV, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * bN);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const LEAF_DEPTH_FRAG = /* glsl */ `
  #include <packing>
  uniform sampler2D uLeafTex;
  varying vec2 vAtlasUv;
  void main() {
    float a = texture2D(uLeafTex, vAtlasUv).a;
    if (a < 0.42) discard;
    gl_FragColor = packDepthToRGBA(gl_FragCoord.z);
  }
`;

const LEAF_SPIRIT_FRAG = /* glsl */ `
  uniform sampler2D uLeafTex;
  uniform vec3 uSunDir;
  uniform float uNightMix;
  uniform float uVariance;
  uniform float uGlow;
  uniform float uLanternGlow;
  uniform float uWetness;

  varying vec2 vAtlasUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying vec3 vColLight;
  varying vec3 vColMid;
  varying vec3 vColShadow;
  varying float vPhase;
  varying float vHeightNorm;
  varying float vTint;
  varying float vWarm;
  varying float vCoreDepth;
  varying float vShadowAO;
  varying float vSunSide;
  varying float vInnerGlow;
  varying float vWetMask;
  varying float vArtAccent;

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
    vec4 tex = texture2D(uLeafTex, vAtlasUv);
    // Soft pigment edge resolved by alpha-to-coverage (MSAA) rather than a hard cut
    float a = smoothstep(0.30, 0.64, tex.a);
    if (a < 0.02) discard;

    vec3 N = normalize(vNormalW);
    if (!gl_FrontFacing) N = -N;
    vec3 L = normalize(uSunDir);
    vec3 V = normalize(cameraPosition - vWorldPos);

    float paper = (noise2(vWorldPos.xy * 12.0) * 0.65 + noise2(vWorldPos.xy * 28.0) * 0.35 - 0.5) * 0.12;
    float tooth = (tex.g - 0.5) * 0.11;
    float rawNdl = dot(N, L);
    float wrapNdl = clamp((rawNdl + 0.24) / 1.24, 0.0, 1.0);
    float underShadow = smoothstep(-0.65, 0.65, N.y);
    float lit = wrapNdl * mix(0.46, 1.0, vSunSide) * mix(0.62, 1.0, underShadow);
    float brushLum = (tex.r - 0.74) * 0.48;
    float tone = clamp(lit * (0.46 + 0.54 * vShadowAO) + vHeightNorm * 0.08 + brushLum + (vPhase - 0.5) * 0.16 + paper + tooth, 0.0, 1.0);

    vec3 deepShadow = vColShadow * vec3(0.56, 0.68, 0.80);
    vec3 coolShadow = vColShadow * vec3(0.84, 0.94, 1.05);
    vec3 warmLight = vColLight * vec3(1.06, 1.03, 0.88);
    vec3 col = mix(deepShadow, coolShadow, smoothstep(0.04, 0.30, tone));
    col = mix(col, vColMid, smoothstep(0.24, 0.58, tone));
    col = mix(col, warmLight, smoothstep(0.62, 0.94, tone));

    // Rich crevice/layer occlusion so overlapping leaves have real depth instead of flat brightness
    col *= mix(0.54, 1.06, vShadowAO);

    col *= mix(0.76, 1.03, tex.b);
    float veinD = smoothstep(0.03, 0.26, 1.0 - tex.b);
    col *= 1.0 - veinD * 0.22;

    // Every leaf is its own little character: value shift, a few yellowing, a few cooler
    col *= 1.0 + vTint * 0.18 * uVariance;
    col = mix(col, col * vec3(1.20, 1.04, 0.60), clamp(vWarm * uVariance, 0.0, 1.0) * 0.85);
    col = mix(col, col * vec3(0.84, 1.00, 1.12), max(-vTint, 0.0) * 0.26 * uVariance);

    // Cool sky fill on shadowed upward faces + subtle warm meadow ground bounce on undersides
    float skyFill = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
    col += vColMid * vec3(0.62, 0.80, 1.04) * skyFill * (1.0 - wrapNdl) * 0.16 * (1.0 - uNightMix);
    float groundBounce = clamp(-N.y, 0.0, 1.0);
    col += vec3(0.24, 0.34, 0.14) * groundBounce * (0.45 + 0.55 * vShadowAO) * 0.16 * (1.0 - uNightMix);

    // Back-lit translucency: leaves glow when the sun is behind them
    float back = pow(clamp(-dot(V, L), 0.0, 1.0), 1.6);
    float facing = abs(dot(N, L));
    float trans = back * facing;
    col += vColLight * vec3(1.0, 0.98, 0.58) * trans * (0.30 + 0.16 * vCoreDepth) * (1.0 - uNightMix);

    // Delicate leaf-cuticle satin highlight & sunlit grazing rim separation (headroom-aware so pale Blossom/Snow petals don't blow out)
    float lumBase = dot(col, vec3(0.299, 0.587, 0.114));
    float headRoom = 1.0 - smoothstep(0.55, 0.98, lumBase) * 0.68;
    vec3 H = normalize(L + V);
    float sheen = pow(max(0.0, dot(N, H)), 16.0) * smoothstep(0.40, 0.95, lit) * mix(0.65, 1.0, tex.b);
    col += vec3(1.0, 0.98, 0.86) * sheen * 0.14 * headRoom * (1.0 - uNightMix);
    float rim = pow(1.0 - abs(dot(N, V)), 2.2) * smoothstep(0.42, 0.92, lit);
    col += vColLight * rim * 0.18 * headRoom;

    // Pigment pooling at the rim for crisp painted leaf overlap
    float edge = 1.0 - smoothstep(0.52, 0.94, tex.a);
    col = mix(col, col * vec3(0.68, 0.78, 0.74), edge * 0.46);

    // Richer darker pigment on eyes & mouth of idle 2D leaf art without crushing dark leaves to black
    if (vArtAccent > 0.01) {
      vec3 accCol = max(col * vec3(0.56, 0.64, 0.60), col * 0.42 + vec3(0.035, 0.045, 0.04));
      col = mix(col, accCol, clamp(vArtAccent, 0.0, 1.0) * 0.68);
    }

    // Wet leaf darkening & subtle damp sheen ONLY on the water-touching lower portion
    if (vWetMask > 0.005) {
      vec3 dampCol = col * vec3(0.52, 0.58, 0.65);
      col = mix(col, dampCol, clamp(vWetMask, 0.0, 1.0) * 0.88);
      float wetSpec = pow(max(0.0, dot(reflect(-L, N), V)), 18.0) * clamp(vWetMask, 0.0, 1.0) * 0.24 * (1.0 - uNightMix);
      col += vec3(0.88, 0.96, 1.0) * wetSpec;
    }

    vec3 nightCol = col * vec3(0.36, 0.50, 0.78);
    col = mix(col, nightCol, uNightMix * 0.76);

    // Warm golden inner glow from the firefly-swarm lantern flying inside Konoha's body
    float lanternStrength = uLanternGlow * mix(0.14, 0.95, uNightMix);
    col += vec3(1.0, 0.76, 0.30) * vInnerGlow * lanternStrength * (0.55 + 0.45 * (1.0 - tex.b)) * mix(headRoom, 1.0, uNightMix);

    // Night: subtle bioluminescent vein shimmer
    float veinI = smoothstep(0.05, 0.26, 1.0 - tex.b);
    col += vec3(0.32, 0.92, 0.58) * veinI * uNightMix * uGlow * (0.14 + 0.22 * vHeightNorm);

    gl_FragColor = vec4(col, a);
  }
`;

// ---- Subtle Painterly Wind Wisps (translucent watercolor air ribbons) ----
const WIND_WISP_VERT = /* glsl */ `
  attribute vec2 aWispMeta; // x: ribbonIndex, y: phase
  varying vec2 vUv;
  varying vec2 vMeta;
  void main() {
    vUv = uv;
    vMeta = aWispMeta;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const WIND_WISP_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uEnergy;
  uniform float uNightMix;
  uniform vec3 uColDay;
  uniform vec3 uColNight;
  varying vec2 vUv;
  varying vec2 vMeta;

  void main() {
    float s = clamp(vUv.x, 0.0, 1.0);
    float w = abs(vUv.y);
    float edgeFade = pow(max(0.0, 1.0 - w), 1.9);
    float endFade = smoothstep(0.0, 0.20, s) * (1.0 - smoothstep(0.68, 1.0, s));
    float flow = sin((s * 7.5 - uTime * (1.35 + vMeta.x * 0.22) + vMeta.y * 6.2831)) * 0.5 + 0.5;
    float fine = sin((s * 16.0 - uTime * 2.1 + vMeta.y * 12.0)) * 0.5 + 0.5;
    float streak = smoothstep(0.22, 0.88, flow * 0.65 + fine * 0.35);
    float alpha = edgeFade * endFade * (0.28 + 0.72 * streak) * clamp(uEnergy, 0.0, 1.35) * mix(0.20, 0.28, uNightMix);
    if (alpha < 0.004) discard;
    vec3 col = mix(uColDay, uColNight, uNightMix);
    gl_FragColor = vec4(col, alpha);
  }
`;

const BOOST_RING_VERT = /* glsl */ `
  varying vec2 vLocalPos;
  void main() {
    vLocalPos = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BOOST_RING_FRAG = /* glsl */ `
  uniform float uAge;
  uniform float uSpin;
  uniform float uFade;
  uniform float uNightMix;
  uniform vec3 uColDay;
  uniform vec3 uColNight;
  varying vec2 vLocalPos;
  void main() {
    float r = length(vLocalPos);
    float normR = clamp((r - 0.22) / 0.36, 0.0, 1.0);
    float band = pow(max(0.0, sin(normR * 3.14159265)), 1.45);
    float ang = atan(vLocalPos.y, vLocalPos.x) + uSpin;
    float w1 = sin(ang * 3.0 + normR * 3.4) * 0.5 + 0.5;
    float w2 = sin(ang * 5.0 - normR * 2.2 + 1.4) * 0.5 + 0.5;
    float streak = smoothstep(0.16, 0.86, w1 * 0.65 + w2 * 0.35);
    float lifeFade = smoothstep(0.0, 0.16, uAge) * pow(max(0.0, 1.0 - uAge), 1.35);
    float alpha = band * (0.30 + 0.70 * streak) * lifeFade * uFade * mix(0.50, 0.62, uNightMix);
    if (alpha < 0.004) discard;
    vec3 col = mix(uColDay, uColNight, uNightMix);
    gl_FragColor = vec4(col, alpha);
  }
`;

// Dark matte interior leaf-shadow bed (strictly inside idle haystack so gaps never show bright grass)
const PILE_SHADOW_VERT = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying float vH;
  void main() {
    vH = clamp(position.y / 0.40, 0.0, 1.0);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const PILE_SHADOW_FRAG = /* glsl */ `
  uniform vec3 uShadowCol;
  uniform float uAlpha;
  uniform float uNightMix;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying float vH;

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
    if (uAlpha < 0.01) discard;
    float mottle = n2(vWorldPos.xz * 14.0) * 0.65 + n2(vWorldPos.xz * 32.0) * 0.35;
    vec3 col = uShadowCol * mix(0.42, 0.80, mottle * 0.6 + vH * 0.4);
    col = mix(col, col * vec3(0.40, 0.55, 0.85), uNightMix * 0.7);
    gl_FragColor = vec4(col, uAlpha);
  }
`;

// ---- Curious sprout (stem bent in the vertex shader; leaves are plain meshes placed at the tip) ----
const SPROUT_STEM_VERT = /* glsl */ `
  uniform float uH;
  uniform vec2 uBend;
  varying float vS;
  varying vec3 vN;
  void main() {
    float s = clamp(position.y, 0.0, 1.0);
    vS = s;
    vec3 p = vec3(uBend.x * s * s, uH * s, uBend.y * s * s) + vec3(position.x, 0.0, position.z);
    vN = normalize(mat3(modelMatrix) * vec3(position.x, 0.25, position.z));
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0);
  }
`;
const SPROUT_STEM_FRAG = /* glsl */ `
  uniform vec3 uMid;
  uniform vec3 uShadow;
  uniform vec3 uSunDir;
  uniform float uNightMix;
  varying float vS;
  varying vec3 vN;
  void main() {
    float l = clamp(dot(normalize(vN), normalize(uSunDir)) * 0.5 + 0.62, 0.25, 1.0);
    vec3 col = mix(uShadow, uMid, 0.3 + vS * 0.7) * l * 1.35;
    col = mix(col, col * vec3(0.38, 0.52, 0.80), uNightMix * 0.75);
    gl_FragColor = vec4(col, 1.0);
  }
`;
const SPROUT_LEAF_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vN = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;
const SPROUT_LEAF_FRAG = /* glsl */ `
  uniform sampler2D uTex;
  uniform vec3 uLight;
  uniform vec3 uMid;
  uniform vec3 uSunDir;
  uniform float uNightMix;
  uniform float uGlow;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vWorldPos;
  void main() {
    vec4 tex = texture2D(uTex, vUv);
    float a = smoothstep(0.30, 0.64, tex.a);
    if (a < 0.02) discard;
    vec3 N = normalize(vN);
    if (!gl_FrontFacing) N = -N;
    vec3 L = normalize(uSunDir);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float l = clamp(dot(N, L) * 0.45 + 0.62, 0.3, 1.1);
    vec3 col = mix(uMid, uLight, smoothstep(0.55, 1.0, l)) * (0.82 + tex.r * 0.28) * mix(0.82, 1.03, tex.b);
    float back = pow(clamp(-dot(V, L), 0.0, 1.0), 1.5) * abs(dot(N, L));
    col += uLight * vec3(1.0, 1.0, 0.65) * back * 0.45 * (1.0 - uNightMix);
    float veinI = smoothstep(0.05, 0.26, 1.0 - tex.b);
    col = mix(col, col * vec3(0.38, 0.52, 0.80), uNightMix * 0.75);
    col += vec3(0.30, 0.95, 0.60) * veinI * uNightMix * uGlow * 0.55;
    gl_FragColor = vec4(col, a);
  }
`;

// ---- Firefly Swarm Lantern inside Konoha's body + trailing ambient sparks ----
const MOTE_VERT = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime;
  uniform float uMass;
  uniform float uHoverY;
  uniform vec3 uCorePos;
  uniform float uActive;
  uniform float uGust;
  uniform float uSpeedNorm;
  uniform vec2 uVelXZ;
  uniform float uBoost;
  uniform float uPx;
  varying float vA;
  varying float vCore;
  void main() {
    float isCore = step(aSeed.x, 0.58);
    vCore = isCore;
    vec3 p;
    float fade;
    if (isCore > 0.5) {
      // Inner firefly swarm orbiting organically inside Konoha's body cavity (living lantern!)
      float f1 = 1.15 + aSeed.y * 1.45;
      float f2 = 0.85 + aSeed.z * 1.25;
      float f3 = 1.40 + aSeed.w * 1.10;
      float ph = aSeed.y * 6.2831;
      float rad = (0.04 + pow(aSeed.w, 0.72) * 0.22) * uMass;
      vec3 orbit = vec3(
        sin(uTime * f1 + ph) * rad,
        cos(uTime * f2 + aSeed.z * 6.2831) * rad * 0.78,
        sin(uTime * f3 + aSeed.w * 6.2831 + 1.1) * rad
      );
      p = uCorePos + orbit;
      float blink = 0.42 + 0.58 * pow(0.5 + 0.5 * sin(uTime * (2.2 + aSeed.z * 2.8) + aSeed.y * 19.0), 2.0);
      fade = blink;
    } else {
      float life = fract(uTime * (0.04 + aSeed.x * 0.045) + aSeed.y);
      float dir = aSeed.x > 0.78 ? 1.0 : -1.0;
      float ang = aSeed.z * 6.2831 + uTime * (0.35 + aSeed.w * 0.5) * dir;
      float rad = (0.20 + aSeed.w * 0.52 + life * 0.22) * uMass;
      p = uCorePos + vec3(cos(ang) * rad, (life - 0.35) * 0.85 * uMass, sin(ang) * rad);
      p.xz += vec2(sin(uTime * 0.8 + aSeed.x * 30.0), cos(uTime * 0.7 + aSeed.y * 30.0)) * 0.05;
      p.xz -= uVelXZ * uSpeedNorm * (0.28 + life * 0.75);
      p.y += uGust * 0.14 * sin(aSeed.z * 10.0 + uTime * 3.0);
      float s = sin(3.14159 * life);
      fade = s * s * step(aSeed.x * 0.999, uActive);
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vA = fade;
    float sizeMul = isCore > 0.5 ? (0.78 + aSeed.w * 0.95) : (0.50 + aSeed.w * 0.80);
    gl_PointSize = uPx * sizeMul * (1.0 + uBoost * 0.38) / max(0.15, -mv.z);
  }
`;
const MOTE_FRAG = /* glsl */ `
  uniform vec3 uColDay;
  uniform vec3 uColNight;
  uniform float uNight;
  uniform float uBoost;
  varying float vA;
  varying float vCore;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    if (r > 1.0) discard;
    float halo = pow(1.0 - r, 2.2);
    float hotCore = smoothstep(0.42, 0.0, r);
    vec3 warmGold = mix(vec3(1.0, 0.72, 0.24), vec3(1.0, 0.96, 0.78), hotCore);
    vec3 outerCol = mix(uColDay, uColNight, uNight);
    vec3 col = mix(outerCol, warmGold, vCore);
    float baseAlpha = vCore > 0.5 ? mix(0.68, 1.0, uNight) : mix(0.32, 0.88, uNight);
    float alpha = (halo * 0.65 + hotCore * 0.55) * vA * baseAlpha * (1.0 + uBoost * 0.55);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

// Damped spring (sub-stepped) for organic overshoot
function springStep(s, target, k, damp, dt) {
  const steps = Math.max(1, Math.ceil(dt / 0.008));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    s.v += (k * (target - s.x) - damp * s.v) * h;
    s.x += s.v * h;
  }
}

const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qC = new THREE.Quaternion();
const _qD = new THREE.Quaternion();
const _qFlat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
const _axY = new THREE.Vector3(0, 1, 0);
const _axZ = new THREE.Vector3(0, 0, 1);
const _tan = new THREE.Vector3();
const _col = new THREE.Color();
const _colB = new THREE.Color();
const _COL_WARM = new THREE.Color(1.25, 1.05, 0.55);

function makeSproutLeafGeometry(tile) {
  const geo = makeCurvedLeafGeometry();
  const col = tile % LEAF_ATLAS_COLS;
  const row = Math.floor(tile / LEAF_ATLAS_COLS);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const u = 0.015 + uv.getX(i) * 0.97;
    const v = 0.015 + uv.getY(i) * 0.97;
    uv.setXY(i, (col + u) / LEAF_ATLAS_COLS, ((LEAF_ATLAS_ROWS - 1 - row) + v) / LEAF_ATLAS_ROWS);
  }
  geo.translate(0.1, 0, 0); // pivot at the petiole so the leaf unfurls from the stem tip
  return geo;
}

export function createKonoha(options = {}) {
  const worldScale = options.worldScale ?? 1.0;
  const invWorldScale = 1 / Math.max(0.01, worldScale);
  const group = new THREE.Group();
  group.name = 'persona-konoha';
  group.scale.setScalar(worldScale);

  const defaultPalette = BASE_PALETTES.heartland;
  const config = {
    paletteKey: 'heartland',
    autoAbsorbColor: true,
    leafLight: defaultPalette.leafLightColor,
    leafMid: defaultPalette.leafMidColor,
    leafShadow: defaultPalette.leafShadowColor,
    leafCount: 280,
    leafScale: 1.05,
    leafSizeMin: 0.55,
    leafSizeMax: 1.65,
    hoverHeight: 0.42,
    jumpDive: 0.65,
    tailJumpReact: 0.35,
    tailLength: 1.15,
    windWisps: 1.0,
    hollowness: 1.0,
    swirlSpeed: 0.52,
    amorphAmp: 0.76,
    shedRate: 1.0,
    pileHeight: 0.48,
    playfulness: 1.0, // how often idle surprises (whirlwind, sprout) happen
    leafVariance: 1.0, // per-leaf colour variety
    glow: 1.0, // night glow of veins + motes
  };

  const leafTex = makeBotanicalLeafAtlas();
  const baseLeafGeo = makeCurvedLeafGeometry();
  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.index = baseLeafGeo.index;
  instGeo.attributes.position = baseLeafGeo.attributes.position;
  instGeo.attributes.normal = baseLeafGeo.attributes.normal;
  instGeo.attributes.uv = baseLeafGeo.attributes.uv;

  const aLeafOrbit = new Float32Array(MAX_LEAVES * 4);
  const aLeafProps = new Float32Array(MAX_LEAVES * 4);
  const aLeafStyle = new Float32Array(MAX_LEAVES * 4);
  const aLeafPile = new Float32Array(MAX_LEAVES * 4);
  const aLeafMeta = new Float32Array(MAX_LEAVES * 4);
  const aArtTarget = new Float32Array(MAX_LEAVES * 4);
  const aLeafIdx = new Float32Array(MAX_LEAVES);
  const aColLight = new Float32Array(MAX_LEAVES * 3);
  const aColMid = new Float32Array(MAX_LEAVES * 3);
  const aColShadow = new Float32Array(MAX_LEAVES * 3);

  const rand = mulberry32(202612);
  const cL = new THREE.Color(config.leafLight);
  const cM = new THREE.Color(config.leafMid);
  const cS = new THREE.Color(config.leafShadow);

  for (let i = 0; i < MAX_LEAVES; i++) {
    const i4 = i * 4;
    const i3 = i * 3;
    const v = 0.04 + 0.94 * Math.pow(rand(), 0.85);
    const az = i * 2.399963 + (rand() - 0.5) * 0.45;
    aLeafOrbit[i4 + 0] = az;
    aLeafOrbit[i4 + 1] = v;
    aLeafOrbit[i4 + 2] = (rand() - 0.5) * 0.95;
    aLeafOrbit[i4 + 3] = rand();

    // Micro jitter only; actual size span comes from uLeafSizeMin..uLeafSizeMax + aLeafMeta.w
    aLeafProps[i4 + 0] = 0.94 + rand() * 0.12;
    aLeafProps[i4 + 1] = 0.65 + rand() * 0.80;
    aLeafProps[i4 + 2] = 1.0 + rand() * 1.9;
    aLeafProps[i4 + 3] = rand() * Math.PI * 2;

    aLeafStyle[i4 + 0] = i % LEAF_TILE_COUNT;
    aLeafStyle[i4 + 1] = rand() < 0.34 ? 1.0 : 0.0;
    aLeafStyle[i4 + 2] = (rand() - 0.5) * 2; // tint
    aLeafStyle[i4 + 3] = Math.pow(rand(), 3.0) * 0.92; // warmth

    const pr = Math.pow(rand(), 0.86);
    const pa = i * 2.399963 + (rand() - 0.5) * 0.38;
    aLeafPile[i4 + 0] = pr;
    aLeafPile[i4 + 1] = pa;
    aLeafPile[i4 + 2] = 0.72 + rand() * 0.32;
    aLeafPile[i4 + 3] = Math.min(1, pr * 0.5 + (1 - v) * 0.5);

    // Seamless overlapping aerodynamic strata; first 16 leaves stay balanced down to minimum count
    let role = 0;
    let wakeT = 0;
    let sizeSeed = 0.5;
    if (i < MIN_LEAVES) {
      if (i < 7) {
        role = 0;
        wakeT = Math.pow(rand(), 1.35) * 0.22;
        sizeSeed = 0.35 + rand() * 0.55;
      } else if (i < 12) {
        role = 1;
        wakeT = 0.12 + rand() * 0.36;
        sizeSeed = 0.30 + rand() * 0.55;
      } else if (i < 15) {
        role = 2;
        wakeT = 0.32 + rand() * 0.58;
        sizeSeed = 0.25 + rand() * 0.45;
      } else {
        role = 3;
        wakeT = rand() * 0.75;
        sizeSeed = 0.25 + rand() * 0.45;
      }
    } else {
      const rRole = rand();
      if (rRole < 0.42) {
        role = 0;
        wakeT = Math.pow(rand(), 1.45) * 0.20;
        sizeSeed = 0.20 + Math.pow(rand(), 0.85) * 0.80;
      } else if (rRole < 0.70) {
        role = 1;
        wakeT = 0.12 + rand() * 0.36;
        sizeSeed = Math.pow(rand(), 0.95);
      } else if (rRole < 0.92) {
        role = 2;
        wakeT = 0.32 + Math.pow(rand(), 0.85) * 0.68;
        sizeSeed = Math.pow(rand(), 1.05) * (1.0 - 0.16 * wakeT);
      } else {
        role = 3;
        wakeT = rand() * 0.88;
        sizeSeed = Math.pow(rand(), 1.15);
      }
    }
    aLeafMeta[i4 + 0] = role;
    aLeafMeta[i4 + 1] = wakeT;
    aLeafMeta[i4 + 2] = (rand() - 0.5) * 1.30; // tilted orbital plane
    aLeafMeta[i4 + 3] = sizeSeed;

    aLeafIdx[i] = i;

    aColLight[i3 + 0] = cL.r; aColLight[i3 + 1] = cL.g; aColLight[i3 + 2] = cL.b;
    aColMid[i3 + 0] = cM.r; aColMid[i3 + 1] = cM.g; aColMid[i3 + 2] = cM.b;
    aColShadow[i3 + 0] = cS.r; aColShadow[i3 + 1] = cS.g; aColShadow[i3 + 2] = cS.b;
  }

  const attrColL = new THREE.InstancedBufferAttribute(aColLight, 3);
  const attrColM = new THREE.InstancedBufferAttribute(aColMid, 3);
  const attrColS = new THREE.InstancedBufferAttribute(aColShadow, 3);
  const attrLeafIdx = new THREE.InstancedBufferAttribute(aLeafIdx, 1);
  const attrArtTarget = new THREE.InstancedBufferAttribute(aArtTarget, 4);

  const aPhysOffset = new Float32Array(MAX_LEAVES * 4);
  const aPhysRot = new Float32Array(MAX_LEAVES * 4);
  const attrPhysOffset = new THREE.InstancedBufferAttribute(aPhysOffset, 4);
  const attrPhysRot = new THREE.InstancedBufferAttribute(aPhysRot, 4);
  attrPhysOffset.setUsage(THREE.DynamicDrawUsage);
  attrPhysRot.setUsage(THREE.DynamicDrawUsage);

  const leafLobe = new Float32Array(MAX_LEAVES);
  const leafPrPow = new Float32Array(MAX_LEAVES);
  const leafSeed = new Float32Array(MAX_LEAVES);
  for (let i = 0; i < MAX_LEAVES; i++) {
    const i4 = i * 4;
    const pr = aLeafPile[i4 + 0];
    const pa = aLeafPile[i4 + 1];
    leafLobe[i] = 1.0 + 0.11 * Math.sin(pa * 3.0 + 0.7) + 0.07 * Math.cos(pa * 5.0 - 1.2) + 0.04 * Math.sin(pa * 2.0 + 2.1);
    leafPrPow[i] = Math.pow(pr, 0.92);
    leafSeed[i] = aLeafOrbit[i4 + 3];
  }

  instGeo.setAttribute('aLeafOrbit', new THREE.InstancedBufferAttribute(aLeafOrbit, 4));
  instGeo.setAttribute('aLeafProps', new THREE.InstancedBufferAttribute(aLeafProps, 4));
  instGeo.setAttribute('aLeafStyle', new THREE.InstancedBufferAttribute(aLeafStyle, 4));
  instGeo.setAttribute('aLeafPile', new THREE.InstancedBufferAttribute(aLeafPile, 4));
  instGeo.setAttribute('aLeafMeta', new THREE.InstancedBufferAttribute(aLeafMeta, 4));
  instGeo.setAttribute('aArtTarget', attrArtTarget);
  instGeo.setAttribute('aPhysOffset', attrPhysOffset);
  instGeo.setAttribute('aPhysRot', attrPhysRot);
  instGeo.setAttribute('aLeafIdx', attrLeafIdx);
  instGeo.setAttribute('aColLight', attrColL);
  instGeo.setAttribute('aColMid', attrColM);
  instGeo.setAttribute('aColShadow', attrColS);
  instGeo.instanceCount = MAX_LEAVES;

  // FIFO leaf queue: index 0 = oldest (sheds FIRST), last index = newest (sheds LAST)
  const activeOrder = [];
  const freeSlots = [];
  let lastShedSlot = 0;
  function syncFifoRanks() {
    const n = activeOrder.length;
    for (let pos = 0; pos < n; pos++) {
      aLeafIdx[activeOrder[pos]] = n - 1 - pos;
    }
    for (let j = 0; j < freeSlots.length; j++) {
      aLeafIdx[freeSlots[j]] = MAX_LEAVES + 1;
    }
    attrLeafIdx.needsUpdate = true;
  }
  for (let i = 0; i < MAX_LEAVES; i++) {
    if (i < config.leafCount) activeOrder.push(i);
    else freeSlots.push(i);
  }
  syncFifoRanks();

  const wakeWorld = Array.from({ length: WAKE_COUNT }, () => new THREE.Vector3());
  const wakeVel = Array.from({ length: WAKE_COUNT }, () => new THREE.Vector3());
  const wakeLocal = Array.from({ length: WAKE_COUNT }, () => new THREE.Vector3());

  const leafMat = new THREE.ShaderMaterial({
    uniforms: {
      uLeafTex: { value: leafTex },
      uAtlasGrid: { value: new THREE.Vector2(LEAF_ATLAS_COLS, LEAF_ATLAS_ROWS) },
      uSwirlPhase: { value: 0 },
      uFlutterPhase: { value: 0 },
      uAssemble: { value: 1 },
      uIdlePile: { value: 0 },
      uPileHeight: { value: config.pileHeight },
      uPileStyleA: { value: 0 },
      uPileStyleB: { value: 0 },
      uPileStyleBlend: { value: 1 },
      uIdleStir: { value: 0 },
      uGust: { value: 0 },
      uGustDir: { value: new THREE.Vector2(1, 0) },
      uActiveCount: { value: config.leafCount },
      uLeafScale: { value: config.leafScale },
      uLeafSizeMin: { value: config.leafSizeMin },
      uLeafSizeMax: { value: config.leafSizeMax },
      uHollowness: { value: config.hollowness },
      uAmorphAmp: { value: config.amorphAmp },
      uSpeedNorm: { value: 0 },
      uVelXZ: { value: new THREE.Vector2(0, 1) },
      uTurnBank: { value: new THREE.Vector2(0, 0) },
      uMassScale: { value: 1 },
      uSquash: { value: 1 },
      uTakeoff: { value: 0 },
      uJumpDive: { value: 0 },
      uGlideOpen: { value: 0 },
      uLandSpill: { value: 0 },
      uDance: { value: 0 },
      uDancePhase: { value: 0 },
      uArtBuild: { value: 0 },
      uArtRelease: { value: 0 },
      uArtAmt: { value: 0 },
      uArtPhase: { value: 0 },
      uArtDir: { value: new THREE.Vector2(0, 1) },
      uArtCircleMode: { value: 0 },
      uArtRingRot: { value: 0 },
      uArtAnimType: { value: 0 },
      uArtHoldTime: { value: 0 },
      uArtHoldAmt: { value: 0 },
      uArtPokePos: { value: new THREE.Vector3() },
      uArtPokeAmt: { value: 0 },
      uBoost: { value: 0 },
      uBoostSpinPhase: { value: 0 },
      uWakePts: { value: wakeLocal },
      uSunDir: { value: new THREE.Vector3(-10, 16, 8).normalize() },
      uCorePos: { value: new THREE.Vector3(0, 0.25, 0) },
      uTrunkPos: { value: new THREE.Vector4(0, 0, 0.2, 0) },
      uTrunkBump: { value: 0 },
      uNightMix: { value: 0 },
      uVariance: { value: config.leafVariance },
      uGlow: { value: config.glow },
      uLanternGlow: { value: 1.0 },
      uWetness: { value: 0 },
    },
    vertexShader: LEAF_SPIRIT_VERT,
    fragmentShader: LEAF_SPIRIT_FRAG,
    side: THREE.DoubleSide,
    transparent: false,
    alphaToCoverage: true,
  });

  const leafDepthMat = new THREE.ShaderMaterial({
    uniforms: leafMat.uniforms,
    vertexShader: LEAF_SPIRIT_VERT,
    fragmentShader: LEAF_DEPTH_FRAG,
    side: THREE.DoubleSide,
  });

  const leafShell = new THREE.Mesh(instGeo, leafMat);
  leafShell.customDepthMaterial = leafDepthMat;
  leafShell.castShadow = true;
  leafShell.frustumCulled = false;
  leafShell.renderOrder = 5;
  group.add(leafShell);

  // ---- Split x3 Micro-Leaf Layer for 2D Idle Art (1 parent leaf -> 3 crisp micro-leaves) ----
  const artSubGeo = new THREE.InstancedBufferGeometry();
  artSubGeo.index = baseLeafGeo.index;
  artSubGeo.attributes.position = baseLeafGeo.attributes.position;
  artSubGeo.attributes.normal = baseLeafGeo.attributes.normal;
  artSubGeo.attributes.uv = baseLeafGeo.attributes.uv;

  const aSubStart = new Float32Array(MAX_ART_SUB * 4);
  const aSubTarget = new Float32Array(MAX_ART_SUB * 4);
  const aSubStyle = new Float32Array(MAX_ART_SUB * 4);
  const aSubProps = new Float32Array(MAX_ART_SUB * 4);
  const aSubColL = new Float32Array(MAX_ART_SUB * 3);
  const aSubColM = new Float32Array(MAX_ART_SUB * 3);
  const aSubColS = new Float32Array(MAX_ART_SUB * 3);

  const attrSubStart = new THREE.InstancedBufferAttribute(aSubStart, 4);
  const attrSubTarget = new THREE.InstancedBufferAttribute(aSubTarget, 4);
  const attrSubStyle = new THREE.InstancedBufferAttribute(aSubStyle, 4);
  const attrSubProps = new THREE.InstancedBufferAttribute(aSubProps, 4);
  const attrSubColL = new THREE.InstancedBufferAttribute(aSubColL, 3);
  const attrSubColM = new THREE.InstancedBufferAttribute(aSubColM, 3);
  const attrSubColS = new THREE.InstancedBufferAttribute(aSubColS, 3);

  artSubGeo.setAttribute('aArtStart', attrSubStart);
  artSubGeo.setAttribute('aArtTarget', attrSubTarget);
  artSubGeo.setAttribute('aLeafStyle', attrSubStyle);
  artSubGeo.setAttribute('aLeafProps', attrSubProps);
  artSubGeo.setAttribute('aColLight', attrSubColL);
  artSubGeo.setAttribute('aColMid', attrSubColM);
  artSubGeo.setAttribute('aColShadow', attrSubColS);
  artSubGeo.instanceCount = MAX_ART_SUB;

  const artSubMat = new THREE.ShaderMaterial({
    uniforms: leafMat.uniforms,
    vertexShader: ART_LEAF_VERT,
    fragmentShader: LEAF_SPIRIT_FRAG,
    side: THREE.DoubleSide,
    transparent: false,
    alphaToCoverage: true,
  });
  const artSubDepthMat = new THREE.ShaderMaterial({
    uniforms: leafMat.uniforms,
    vertexShader: ART_LEAF_VERT,
    fragmentShader: LEAF_DEPTH_FRAG,
    side: THREE.DoubleSide,
  });
  const artSubShell = new THREE.Mesh(artSubGeo, artSubMat);
  artSubShell.customDepthMaterial = artSubDepthMat;
  artSubShell.castShadow = true;
  artSubShell.frustumCulled = false;
  artSubShell.visible = false;
  artSubShell.renderOrder = 6;
  group.add(artSubShell);

  // ---- Subtle Painterly Wind Wisps (4 procedural ribbons, 0 GC per frame) ----
  const vertsPerWisp = (WISP_SEGS + 1) * 2;
  const totalWispVerts = WISP_COUNT * vertsPerWisp;
  const wispPosArr = new Float32Array(totalWispVerts * 3);
  const wispUvArr = new Float32Array(totalWispVerts * 2);
  const wispMetaArr = new Float32Array(totalWispVerts * 2);
  const wispIdxArr = [];

  for (let r = 0; r < WISP_COUNT; r++) {
    const baseV = r * vertsPerWisp;
    const phase = (r * 0.37 + 0.13) % 1;
    for (let i = 0; i <= WISP_SEGS; i++) {
      const s = i / WISP_SEGS;
      for (let side = 0; side < 2; side++) {
        const vi = baseV + i * 2 + side;
        wispUvArr[vi * 2 + 0] = s;
        wispUvArr[vi * 2 + 1] = side === 0 ? -1 : 1;
        wispMetaArr[vi * 2 + 0] = r;
        wispMetaArr[vi * 2 + 1] = phase;
      }
      if (i < WISP_SEGS) {
        const a = baseV + i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        wispIdxArr.push(a, c, b, b, c, d);
      }
    }
  }
  const wispGeo = new THREE.BufferGeometry();
  const wispPosAttr = new THREE.BufferAttribute(wispPosArr, 3);
  wispPosAttr.setUsage(THREE.DynamicDrawUsage);
  wispGeo.setAttribute('position', wispPosAttr);
  wispGeo.setAttribute('uv', new THREE.BufferAttribute(wispUvArr, 2));
  wispGeo.setAttribute('aWispMeta', new THREE.BufferAttribute(wispMetaArr, 2));
  wispGeo.setIndex(wispIdxArr);

  const wispMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uEnergy: { value: 0 },
      uNightMix: { value: 0 },
      uColDay: { value: new THREE.Color('#eef7dc') },
      uColNight: { value: new THREE.Color('#9be8d2') },
    },
    vertexShader: WIND_WISP_VERT,
    fragmentShader: WIND_WISP_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const windWispsMesh = new THREE.Mesh(wispGeo, wispMat);
  windWispsMesh.frustumCulled = false;
  windWispsMesh.renderOrder = 6;
  group.add(windWispsMesh);

  // ---- Boost Slipstream Streaks & Soft Watercolor Vortex Rings ----
  const vertsPerStreak = (BOOST_STREAK_SEGS + 1) * 2;
  const totalStreakVerts = BOOST_STREAK_COUNT * vertsPerStreak;
  const streakPosArr = new Float32Array(totalStreakVerts * 3);
  const streakUvArr = new Float32Array(totalStreakVerts * 2);
  const streakMetaArr = new Float32Array(totalStreakVerts * 2);
  const streakIdxArr = [];

  for (let r = 0; r < BOOST_STREAK_COUNT; r++) {
    const baseV = r * vertsPerStreak;
    const phase = (r * 0.29 + 0.07) % 1;
    for (let i = 0; i <= BOOST_STREAK_SEGS; i++) {
      const s = i / BOOST_STREAK_SEGS;
      for (let side = 0; side < 2; side++) {
        const vi = baseV + i * 2 + side;
        streakUvArr[vi * 2 + 0] = s;
        streakUvArr[vi * 2 + 1] = side === 0 ? -1 : 1;
        streakMetaArr[vi * 2 + 0] = r;
        streakMetaArr[vi * 2 + 1] = phase;
      }
      if (i < BOOST_STREAK_SEGS) {
        const a = baseV + i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        streakIdxArr.push(a, c, b, b, c, d);
      }
    }
  }
  const streakGeo = new THREE.BufferGeometry();
  const streakPosAttr = new THREE.BufferAttribute(streakPosArr, 3);
  streakPosAttr.setUsage(THREE.DynamicDrawUsage);
  streakGeo.setAttribute('position', streakPosAttr);
  streakGeo.setAttribute('uv', new THREE.BufferAttribute(streakUvArr, 2));
  streakGeo.setAttribute('aWispMeta', new THREE.BufferAttribute(streakMetaArr, 2));
  streakGeo.setIndex(streakIdxArr);

  const streakMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uEnergy: { value: 0 },
      uNightMix: { value: 0 },
      uColDay: { value: new THREE.Color('#f4fbe8') },
      uColNight: { value: new THREE.Color('#a6f4df') },
    },
    vertexShader: WIND_WISP_VERT,
    fragmentShader: WIND_WISP_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const boostStreaksMesh = new THREE.Mesh(streakGeo, streakMat);
  boostStreaksMesh.frustumCulled = false;
  boostStreaksMesh.visible = false;
  boostStreaksMesh.renderOrder = 6;
  group.add(boostStreaksMesh);

  const boostRingGeo = new THREE.RingGeometry(0.22, 0.58, 32, 1);
  const boostRings = [];
  let boostRingCursor = 0;
  for (let i = 0; i < BOOST_RING_COUNT; i++) {
    const rMat = new THREE.ShaderMaterial({
      uniforms: {
        uAge: { value: 0 },
        uSpin: { value: 0 },
        uFade: { value: 1 },
        uNightMix: { value: 0 },
        uColDay: { value: new THREE.Color('#eef9dc') },
        uColNight: { value: new THREE.Color('#9af0da') },
      },
      vertexShader: BOOST_RING_VERT,
      fragmentShader: BOOST_RING_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const rMesh = new THREE.Mesh(boostRingGeo, rMat);
    rMesh.visible = false;
    rMesh.frustumCulled = false;
    rMesh.renderOrder = 6;
    group.add(rMesh);
    boostRings.push({
      mesh: rMesh,
      mat: rMat,
      worldPos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      fwd: new THREE.Vector3(0, 0, 1),
      age: 0,
      dur: 0.85,
      spin: 0,
      active: false,
    });
  }

  // Low gravity-settled bell inner leaf-shadow bed (kept strictly inside leaf canopy)
  const pileShadowGeo = new THREE.SphereGeometry(0.32, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const psPos = pileShadowGeo.attributes.position;
  for (let i = 0; i < psPos.count; i++) {
    const px = psPos.getX(i);
    const pz = psPos.getZ(i);
    const rNorm = Math.min(1, Math.hypot(px, pz) / 0.32);
    const cBell = Math.cos(Math.PI * 0.5 * rNorm);
    psPos.setY(i, cBell * cBell * 0.21);
  }
  pileShadowGeo.computeVertexNormals();
  const pileShadowMat = new THREE.ShaderMaterial({
    uniforms: {
      uShadowCol: { value: new THREE.Color(config.leafShadow) },
      uAlpha: { value: 0 },
      uNightMix: { value: 0 },
    },
    vertexShader: PILE_SHADOW_VERT,
    fragmentShader: PILE_SHADOW_FRAG,
    transparent: true,
    depthWrite: true,
  });
  const pileShadowMesh = new THREE.Mesh(pileShadowGeo, pileShadowMat);
  pileShadowMesh.position.y = 0.012;
  pileShadowMesh.visible = false;
  pileShadowMesh.renderOrder = 4;
  group.add(pileShadowMesh);

  // ---- Curious sprout ----
  const sprout = new THREE.Group();
  sprout.visible = false;
  group.add(sprout);

  const stemGeo = new THREE.CylinderGeometry(0.0075, 0.016, 1, 7, 12, true);
  stemGeo.translate(0, 0.5, 0);
  const stemMat = new THREE.ShaderMaterial({
    uniforms: {
      uH: { value: 0.5 },
      uBend: { value: new THREE.Vector2(0, 0) },
      uMid: { value: new THREE.Color(config.leafMid) },
      uShadow: { value: new THREE.Color(config.leafShadow) },
      uSunDir: { value: leafMat.uniforms.uSunDir.value },
      uNightMix: { value: 0 },
    },
    vertexShader: SPROUT_STEM_VERT,
    fragmentShader: SPROUT_STEM_FRAG,
    side: THREE.DoubleSide,
  });
  const stemMesh = new THREE.Mesh(stemGeo, stemMat);
  stemMesh.frustumCulled = false;
  stemMesh.renderOrder = 6;
  sprout.add(stemMesh);

  const sproutLeafGeo = makeSproutLeafGeometry(3);
  const sproutLeafMats = [];
  const sproutLeaves = [0, 1, 2].map(() => {
    const m = new THREE.ShaderMaterial({
      uniforms: {
        uTex: { value: leafTex },
        uLight: { value: new THREE.Color(config.leafLight) },
        uMid: { value: new THREE.Color(config.leafMid) },
        uSunDir: { value: leafMat.uniforms.uSunDir.value },
        uNightMix: { value: 0 },
        uGlow: { value: config.glow },
      },
      vertexShader: SPROUT_LEAF_VERT,
      fragmentShader: SPROUT_LEAF_FRAG,
      side: THREE.DoubleSide,
      alphaToCoverage: true,
    });
    sproutLeafMats.push(m);
    const mesh = new THREE.Mesh(sproutLeafGeo, m);
    mesh.frustumCulled = false;
    mesh.renderOrder = 7;
    sprout.add(mesh);
    return mesh;
  });

  // ---- Firefly Swarm Lantern inside Konoha's body + ambient motes ----
  const MOTE_COUNT = 64;
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOTE_COUNT * 3), 3));
  const seedArr = new Float32Array(MOTE_COUNT * 4);
  const mr = mulberry32(99173);
  for (let i = 0; i < MOTE_COUNT; i++) {
    seedArr[i * 4 + 0] = (i + 0.5) / MOTE_COUNT;
    seedArr[i * 4 + 1] = mr();
    seedArr[i * 4 + 2] = mr();
    seedArr[i * 4 + 3] = mr();
  }
  moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(seedArr, 4));
  const moteMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMass: { value: 1 },
      uHoverY: { value: 0 },
      uCorePos: { value: leafMat.uniforms.uCorePos.value },
      uActive: { value: 0.5 },
      uGust: { value: 0 },
      uSpeedNorm: { value: 0 },
      uVelXZ: { value: new THREE.Vector2(0, 1) },
      uBoost: { value: 0 },
      uPx: { value: 16 },
      uColDay: { value: new THREE.Color('#ffe699') },
      uColNight: { value: new THREE.Color('#ffc45a') },
      uNight: { value: 0 },
    },
    vertexShader: MOTE_VERT,
    fragmentShader: MOTE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.frustumCulled = false;
  motes.renderOrder = 8;
  group.add(motes);

  // ---- State & Damped Springs ----
  let assembleHolding = false;
  let assembleProg = 0;
  let assembleTime = 0;
  const ASSEMBLE_DUR = 1.65;
  let assembleToPile = false;
  let idlePile = 0;
  let forcePile = false;
  let swirlPhase = 0;
  let flutterPhase = 0;
  let dancePhase = 0;
  let smoothSpdNorm = 0;
  let smoothSprint = 0;
  let jumpDiveAmt = 0;
  let smoothVx = 0;
  let smoothVz = 1;
  let prevVx = 0;
  let prevVz = 1;
  let bankX = 0;
  let bankZ = 0;
  let gustEnv = 0;
  let gustDirX = 1;
  let gustDirZ = 0;
  let gustKick = 0; // strength of a pending ground-sweep, consumed in update()
  let nextAutoGust = 5.5;
  let shedTimer = 0;
  let absorbTimer = 0;
  let paintCursor = 0;
  let filledLeafTop = config.leafCount;
  let clock = 0;
  let smoothCount = config.leafCount;
  let wasJumping = false;
  let wakeInitialized = false;

  const hoverSpring = { x: 0.20, v: 0 };
  const takeoffSpring = { x: 0, v: 0 };
  const glideOpenSpring = { x: 0, v: 0 };
  const landSpillSpring = { x: 0, v: 0 };
  const jumpStretchSpring = { x: 1, v: 0 };

  // Scratch vectors for wake + wind wisps (0 GC per frame)
  const _coreWorld = new THREE.Vector3();
  const _segDir = new THREE.Vector3();
  const _wispCenter = new THREE.Vector3();
  const _wispPrev = new THREE.Vector3();
  const _wispNext = new THREE.Vector3();
  const _wispTan = new THREE.Vector3();
  const _wispToCam = new THREE.Vector3();
  const _wispSide = new THREE.Vector3();
  const _wispPts = Array.from({ length: WISP_SEGS + 1 }, () => new THREE.Vector3());

  // idle surprises
  let idleClock = 0;
  let nextIdleEvent = 5.5;
  let danceTarget = 0;
  let danceAmt = 0;
  let danceLeft = 0;
  let sproutLeft = 0;
  const sproutGrow = { x: 0, v: 0 };
  const sproutOpen = { x: 0, v: 0 };
  let sproutKey = '';
  let moteBoost = 0;
  const sproutLean = new THREE.Vector2(0, 0);

  // idle 2D leaf art state
  let artState = 'idle'; // 'idle' | 'pending' | 'building' | 'holding' | 'releasing'
  let artShape = 'smiley';
  let artTimer = 0;
  let artBuild = 0;
  let artRelease = 0;
  let artAmt = 0;
  let artPhase = 0;
  let artYaw = 0;
  let artTargetDir = null;
  let artCircleMode = 0; // 0 = sweep, 1 = clockwise train chase
  let activeArtMicroCount = 0;
  let artRingRot = 0;
  let artRingSpinVel = 0;
  let artRingSpinDir = 1;
  let artRingSpinPlanned = false;
  let artRingSpinStart = 0;
  let artRingSpinEnd = 0;
  let artHoldTime = 0;
  let artHoldAmt = 0;
  let artBuildDur = 3.2;
  let pileStylePref = 'random';
  let pileStyleA = 0;
  let pileStyleB = 0;
  let pileStyleBlend = 1;
  let nextPileShift = 11.0;
  let prevIdlePile = 0;
  let lastMassScale = 1.0;
  const pVx = new Float32Array(MAX_LEAVES);
  const pVy = new Float32Array(MAX_LEAVES);
  const pVz = new Float32Array(MAX_LEAVES);
  const pAvx = new Float32Array(MAX_LEAVES);
  const pAvy = new Float32Array(MAX_LEAVES);
  const pAvz = new Float32Array(MAX_LEAVES);
  const pHold = new Float32Array(MAX_LEAVES);
  const pActive = new Uint8Array(MAX_LEAVES);
  let anyPhysActive = false;
  let physDisturbedCount = 0;
  let physCoreRatio = 0;
  let physPeak = 0;
  let localColliders = [];
  const _baseOut = [0, 0, 0];
  let colorRevision = 1;
  let artPokeX = 0;
  let artPokeY = 0;
  let artPokeZ = 0;
  let artPokeAmt = 0;
  const lastCamPos = new THREE.Vector3(0, 2, 4);
  const ART_HOLD_DUR = 5.5;
  const ART_RELEASE_DUR = 1.45;

  // shift + move > 3s boost vortex state
  let smoothBoost = 0;
  let boostSpinVel = 0;
  let boostSpinPhase = 0;
  let boostRingTimer = 0.08;
  const _tailBackDir = new THREE.Vector3(0, 0, 1);
  const _streakPts = Array.from({ length: BOOST_STREAK_SEGS + 1 }, () => new THREE.Vector3());

  function snapWakeToCore(hoverY) {
    _coreWorld.set(group.position.x, group.position.y + hoverY * worldScale, group.position.z);
    for (let k = 0; k < WAKE_COUNT; k++) {
      wakeWorld[k].copy(_coreWorld);
      wakeVel[k].set(0, 0, 0);
      wakeLocal[k].set(0, hoverY, 0);
    }
    wakeInitialized = true;
  }

  function sampleWakeLocal(t, out) {
    if (t > 1) {
      const tip = wakeLocal[WAKE_COUNT - 1];
      const prev = wakeLocal[WAKE_COUNT - 2];
      _tailBackDir.subVectors(tip, prev);
      const len = _tailBackDir.length();
      if (len > 1e-4) _tailBackDir.divideScalar(len);
      else _tailBackDir.set(-smoothVx, 0, -smoothVz).normalize();
      const extra = t - 1;
      out.copy(tip).addScaledVector(_tailBackDir, extra);
      return out;
    }
    const f = Math.max(0, Math.min(1, t)) * (WAKE_COUNT - 1);
    const i0 = Math.min(WAKE_COUNT - 2, Math.floor(f));
    const frac = f - i0;
    const p0 = wakeLocal[i0];
    const p1 = wakeLocal[i0 + 1];
    out.set(
      p0.x + (p1.x - p0.x) * frac,
      p0.y + (p1.y - p0.y) * frac,
      p0.z + (p1.z - p0.z) * frac,
    );
    return out;
  }

  function updateWake(dt, ctx, hoverY, massScale, glideAmt) {
    _coreWorld.set(group.position.x, group.position.y + hoverY * worldScale, group.position.z);
    const snapDistSq = 16.0 * worldScale * worldScale;
    if (!wakeInitialized || wakeWorld[0].distanceToSquared(_coreWorld) > snapDistSq) {
      snapWakeToCore(hoverY);
      return;
    }

    const activeHover = 1 - idlePile;
    const steps = 4;
    const h = dt / steps;
    const a0 = 1 - Math.exp(-42 * h);
    const stopSoften = 1 + (1 - smoothSpdNorm) * 0.85 * (1 - idlePile);
    const tauBase = (0.004 + 0.048 * config.tailLength) * massScale * stopSoften * (1 - idlePile * 0.45);
    const stepDrop = 0.007 * worldScale * (1 - glideAmt * 0.65) * activeHover;
    const minWorldY = (ctx.groundY ?? 0) + 0.05 * worldScale;
    const isJumpAir = !!ctx.isJumping;
    const jumpVy = ctx.jumpVel ?? 0;
    const tailReact = Math.max(0.0, config.tailJumpReact);
    const inertiaWeight = Math.max(0.15, 1.35 - tailReact * 0.75);

    for (let step = 0; step < steps; step++) {
      wakeWorld[0].lerp(_coreWorld, a0);

      for (let k = 1; k < WAKE_COUNT; k++) {
        const prev = wakeWorld[k - 1];
        const cur = wakeWorld[k];
        const tFrac = k / (WAKE_COUNT - 1);

        const tauXZ = Math.max(0.012, tauBase * (k === 1 ? 0.72 : 0.88 + 0.24 * tFrac));
        const alphaXZ = 1 - Math.exp(-h / tauXZ);
        cur.x += (prev.x - cur.x) * alphaXZ;
        cur.z += (prev.z - cur.z) * alphaXZ;

        const inertiaOffset = isJumpAir
          ? -jumpVy * 0.018 * (0.25 + 0.75 * tFrac) * inertiaWeight
          : 0;
        const targetY = Math.max(minWorldY, prev.y - stepDrop + inertiaOffset);
        const jumpLagMult = isJumpAir
          ? 1.0 + (1.5 - Math.min(1.5, tailReact)) * (1.2 + 1.4 * tFrac)
          : 1.0;
        const tauY = Math.max(0.018, (0.032 + k * 0.0035) * jumpLagMult * (1 - idlePile * 0.45));
        const alphaY = 1 - Math.exp(-h / tauY);
        cur.y = Math.max(minWorldY, cur.y + (targetY - cur.y) * alphaY);
      }
    }

    wakeLocal[0].copy(wakeWorld[0]).sub(group.position).multiplyScalar(invWorldScale);
    const minLocalY = ((ctx.groundY ?? 0) - group.position.y) * invWorldScale + 0.04;
    for (let k = 1; k < WAKE_COUNT; k++) {
      const tFrac = k / (WAKE_COUNT - 1);
      const pW = wakeWorld[k - 1];
      const cW = wakeWorld[k];
      let sdx = pW.x - cW.x;
      let sdz = pW.z - cW.z;
      const sdLen = Math.hypot(sdx, sdz);
      if (sdLen > 0.002 * worldScale) {
        sdx /= sdLen;
        sdz /= sdLen;
      } else {
        sdx = smoothVx;
        sdz = smoothVz;
      }
      const waveLat =
        (Math.sin(clock * 2.7 - k * 0.68) * 0.65 + Math.sin(clock * 1.35 - k * 0.38 + 1.4) * 0.35) *
        (0.018 + 0.085 * smoothSpdNorm) *
        tFrac *
        config.amorphAmp *
        activeHover;
      const waveVert =
        Math.cos(clock * 2.2 - k * 0.58 + 0.7) *
        (0.010 + 0.032 * smoothSpdNorm) *
        tFrac *
        config.amorphAmp *
        activeHover;

      wakeLocal[k].set(
        (cW.x - group.position.x) * invWorldScale - sdz * waveLat,
        Math.max(minLocalY, (cW.y - group.position.y) * invWorldScale + waveVert),
        (cW.z - group.position.z) * invWorldScale + sdx * waveLat,
      );
    }
  }

  function updateWindWisps(ctx, hoverY, massScale, glideAmt, energy) {
    const e = energy * (1 - idlePile * 0.88) * config.windWisps;
    windWispsMesh.visible = e > 0.015 && assembleProg > 0.65;
    wispMat.uniforms.uTime.value = clock;
    wispMat.uniforms.uEnergy.value = e;
    wispMat.uniforms.uNightMix.value = ctx.nightMix;
    if (!windWispsMesh.visible) return;

    const cp = ctx.camPos;
    const camLocalX = cp ? (cp.x - group.position.x) * invWorldScale : 0;
    const camLocalY = cp ? (cp.y - group.position.y) * invWorldScale : 2;
    const camLocalZ = cp ? (cp.z - group.position.z) * invWorldScale : 4;

    const baseHw = (0.022 + 0.018 * Math.min(1.2, e)) * (1 + glideAmt * 0.45 + smoothBoost * 0.25);
    for (let r = 0; r < WISP_COUNT; r++) {
      const baseV = r * vertsPerWisp;
      const rAng0 = (r / WISP_COUNT) * Math.PI * 2;
      for (let i = 0; i <= WISP_SEGS; i++) {
        const s = i / WISP_SEGS;
        const wakeSampleT = s * (1 + smoothBoost * 0.45 * massScale);
        sampleWakeLocal(wakeSampleT, _wispCenter);
        const ang = rAng0 + clock * (1.35 + r * 0.18) + boostSpinPhase * 0.85 - s * (1.8 + smoothSpdNorm * 2.2 + smoothBoost * 2.4);
        const rad = (0.19 + 0.14 * Math.sin(Math.PI * s) * (1 - 0.45 * s)) * massScale * (1 + glideAmt * 0.62) * (1 - smoothBoost * 0.10);
        let px = _wispCenter.x + Math.cos(ang) * rad;
        let py = _wispCenter.y + 0.12 * massScale * (1 - s * 0.7) + Math.sin(ang * 1.5 + s * 3.0) * 0.08 * massScale;
        let pz = _wispCenter.z + Math.sin(ang) * rad;

        if (danceAmt > 0.02) {
          const dAng = rAng0 + dancePhase * 2.2 + s * 5.2;
          const dRad = (0.16 + 0.36 * s * s) * massScale;
          const dx = Math.cos(dAng) * dRad;
          const dy = (0.16 + s * 1.48) * massScale;
          const dz = Math.sin(dAng) * dRad;
          px = THREE.MathUtils.lerp(px, dx, danceAmt);
          py = THREE.MathUtils.lerp(py, dy, danceAmt);
          pz = THREE.MathUtils.lerp(pz, dz, danceAmt);
        }
        _wispPts[i].set(px, Math.max(0.03, py), pz);
      }

      for (let i = 0; i <= WISP_SEGS; i++) {
        const s = i / WISP_SEGS;
        const pPrev = _wispPts[Math.max(0, i - 1)];
        const pCur = _wispPts[i];
        const pNext = _wispPts[Math.min(WISP_SEGS, i + 1)];
        _wispTan.subVectors(pNext, pPrev);
        if (_wispTan.lengthSq() < 1e-6) _wispTan.set(0, 1, 0);
        else _wispTan.normalize();

        _wispToCam.set(camLocalX - pCur.x, camLocalY - pCur.y, camLocalZ - pCur.z);
        _wispSide.crossVectors(_wispTan, _wispToCam);
        if (_wispSide.lengthSq() < 1e-6) _wispSide.set(1, 0, 0);
        else _wispSide.normalize();

        const hw = Math.sin(Math.PI * s) * baseHw;
        const idx0 = (baseV + i * 2) * 3;
        const idx1 = idx0 + 3;
        wispPosArr[idx0 + 0] = pCur.x - _wispSide.x * hw;
        wispPosArr[idx0 + 1] = pCur.y - _wispSide.y * hw;
        wispPosArr[idx0 + 2] = pCur.z - _wispSide.z * hw;
        wispPosArr[idx1 + 0] = pCur.x + _wispSide.x * hw;
        wispPosArr[idx1 + 1] = pCur.y + _wispSide.y * hw;
        wispPosArr[idx1 + 2] = pCur.z + _wispSide.z * hw;
      }
    }
    wispPosAttr.needsUpdate = true;
  }

  function updateBoostWindVfx(dt, ctx, massScale) {
    const boostFade = smoothBoost * (1 - idlePile) * config.windWisps;
    boostStreaksMesh.visible = boostFade > 0.015 && assembleProg > 0.7;
    streakMat.uniforms.uTime.value = clock * 1.95;
    streakMat.uniforms.uEnergy.value = boostFade * 1.85;
    streakMat.uniforms.uNightMix.value = ctx.nightMix;

    if (boostStreaksMesh.visible) {
      const cp = ctx.camPos;
      const camLocalX = cp ? (cp.x - group.position.x) * invWorldScale : 0;
      const camLocalY = cp ? (cp.y - group.position.y) * invWorldScale : 2;
      const camLocalZ = cp ? (cp.z - group.position.z) * invWorldScale : 4;
      const baseHw = (0.018 + 0.022 * smoothBoost) * massScale;

      for (let r = 0; r < BOOST_STREAK_COUNT; r++) {
        const baseV = r * vertsPerStreak;
        const rAng0 = (r / BOOST_STREAK_COUNT) * Math.PI * 2;
        const tStart = 0.22 + (r % 2) * 0.12;
        const tSpan = 1.25 + 0.78 * smoothBoost * massScale;
        for (let i = 0; i <= BOOST_STREAK_SEGS; i++) {
          const s = i / BOOST_STREAK_SEGS;
          sampleWakeLocal(tStart + s * tSpan, _wispCenter);
          const ang = rAng0 + boostSpinPhase * 1.15 - s * (2.6 + smoothBoost * 2.2);
          const rad = (0.13 + 0.15 * Math.sin(Math.PI * Math.min(1, s * 0.9)) + 0.06 * s) * massScale;
          const px = _wispCenter.x + Math.cos(ang) * rad;
          const py = Math.max(0.03, _wispCenter.y + 0.06 * massScale * (1 - s * 0.5) + Math.sin(ang) * rad * 0.78);
          const pz = _wispCenter.z + Math.sin(ang) * rad;
          _streakPts[i].set(px, py, pz);
        }
        for (let i = 0; i <= BOOST_STREAK_SEGS; i++) {
          const s = i / BOOST_STREAK_SEGS;
          const pPrev = _streakPts[Math.max(0, i - 1)];
          const pCur = _streakPts[i];
          const pNext = _streakPts[Math.min(BOOST_STREAK_SEGS, i + 1)];
          _wispTan.subVectors(pNext, pPrev);
          if (_wispTan.lengthSq() < 1e-6) _wispTan.set(0, 1, 0);
          else _wispTan.normalize();

          _wispToCam.set(camLocalX - pCur.x, camLocalY - pCur.y, camLocalZ - pCur.z);
          _wispSide.crossVectors(_wispTan, _wispToCam);
          if (_wispSide.lengthSq() < 1e-6) _wispSide.set(1, 0, 0);
          else _wispSide.normalize();

          const hw = Math.sin(Math.PI * s) * baseHw;
          const idx0 = (baseV + i * 2) * 3;
          const idx1 = idx0 + 3;
          streakPosArr[idx0 + 0] = pCur.x - _wispSide.x * hw;
          streakPosArr[idx0 + 1] = pCur.y - _wispSide.y * hw;
          streakPosArr[idx0 + 2] = pCur.z - _wispSide.z * hw;
          streakPosArr[idx1 + 0] = pCur.x + _wispSide.x * hw;
          streakPosArr[idx1 + 1] = pCur.y + _wispSide.y * hw;
          streakPosArr[idx1 + 2] = pCur.z + _wispSide.z * hw;
        }
      }
      streakPosAttr.needsUpdate = true;
    }

    // Drifting soft watercolor vortex rings behind Konoha
    if (smoothBoost > 0.25 && idlePile < 0.18 && assembleProg > 0.8 && config.windWisps > 0.05) {
      boostRingTimer -= dt * (0.85 + smoothBoost * 0.45);
      if (boostRingTimer <= 0) {
        boostRingTimer = 0.36;
        const ring = boostRings[boostRingCursor];
        boostRingCursor = (boostRingCursor + 1) % BOOST_RING_COUNT;
        sampleWakeLocal(0.68, _wispCenter);
        ring.active = true;
        ring.age = 0;
        ring.dur = 0.90;
        ring.spin = boostSpinPhase;
        ring.fwd.set(smoothVx, 0, smoothVz).normalize();
        ring.worldPos.set(
          group.position.x + _wispCenter.x * worldScale,
          group.position.y + _wispCenter.y * worldScale,
          group.position.z + _wispCenter.z * worldScale,
        );
        ring.vel.set(-ring.fwd.x * 1.45 * worldScale, 0.09 * worldScale, -ring.fwd.z * 1.45 * worldScale);
        ring.mesh.visible = true;
      }
    } else {
      boostRingTimer = Math.min(boostRingTimer, 0.10);
    }

    for (let i = 0; i < BOOST_RING_COUNT; i++) {
      const ring = boostRings[i];
      if (!ring.active) continue;
      ring.age += dt;
      if (ring.age >= ring.dur) {
        ring.active = false;
        ring.mesh.visible = false;
        continue;
      }
      ring.worldPos.addScaledVector(ring.vel, dt);
      ring.spin += dt * 4.8;
      ring.mesh.position.copy(ring.worldPos).sub(group.position).multiplyScalar(invWorldScale);
      ring.mesh.quaternion.setFromUnitVectors(_axZ, ring.fwd);
      const tAge = ring.age / ring.dur;
      ring.mesh.scale.setScalar((0.46 + tAge * 0.90) * massScale);
      ring.mat.uniforms.uAge.value = tAge;
      ring.mat.uniforms.uSpin.value = -ring.spin;
      ring.mat.uniforms.uFade.value = Math.min(1, config.windWisps) * (1 - idlePile * 0.8);
      ring.mat.uniforms.uNightMix.value = ctx.nightMix;
    }
  }

  function setAllLeafColors(lightHex, midHex, shadowHex) {
    cL.set(lightHex);
    cM.set(midHex);
    cS.set(shadowHex);
    for (let i = 0; i < MAX_LEAVES; i++) {
      const i3 = i * 3;
      aColLight[i3 + 0] = cL.r; aColLight[i3 + 1] = cL.g; aColLight[i3 + 2] = cL.b;
      aColMid[i3 + 0] = cM.r; aColMid[i3 + 1] = cM.g; aColMid[i3 + 2] = cM.b;
      aColShadow[i3 + 0] = cS.r; aColShadow[i3 + 1] = cS.g; aColShadow[i3 + 2] = cS.b;
    }
    attrColL.needsUpdate = true;
    attrColM.needsUpdate = true;
    attrColS.needsUpdate = true;
    pileShadowMat.uniforms.uShadowCol.value.copy(cS);
    colorRevision++;
  }

  function paintLeafSlot(palKey, slotIdx) {
    const idx = Math.max(0, Math.min(MAX_LEAVES - 1, Math.floor(slotIdx)));
    const pal = BASE_PALETTES[palKey] || BASE_PALETTES.heartland;
    cL.set(pal.leafLightColor);
    cM.set(pal.leafMidColor);
    cS.set(pal.leafShadowColor);
    const i3 = idx * 3;
    aColLight[i3 + 0] = cL.r; aColLight[i3 + 1] = cL.g; aColLight[i3 + 2] = cL.b;
    aColMid[i3 + 0] = cM.r; aColMid[i3 + 1] = cM.g; aColMid[i3 + 2] = cM.b;
    aColShadow[i3 + 0] = cS.r; aColShadow[i3 + 1] = cS.g; aColShadow[i3 + 2] = cS.b;
  }

  function applyPalette(key) {
    const pal = BASE_PALETTES[key] || BASE_PALETTES.heartland;
    config.paletteKey = PALETTE_KEYS.includes(key) ? key : 'heartland';
    config.leafLight = pal.leafLightColor;
    config.leafMid = pal.leafMidColor;
    config.leafShadow = pal.leafShadowColor;
    setAllLeafColors(config.leafLight, config.leafMid, config.leafShadow);
  }

  function applyManualColors() {
    setAllLeafColors(config.leafLight, config.leafMid, config.leafShadow);
  }

  function sampleAbsorbedLeafColors(count = 3, seedOffset = 0) {
    const out = [];
    const n = activeOrder.length;
    if (n <= 0) {
      const fL = new THREE.Color(config.leafLight);
      const fM = new THREE.Color(config.leafMid);
      const fS = new THREE.Color(config.leafShadow);
      for (let k = 0; k < count; k++) {
        out.push({
          light: [fL.r, fL.g, fL.b],
          mid: [fM.r, fM.g, fM.b],
          shadow: [fS.r, fS.g, fS.b],
        });
      }
      return out;
    }
    for (let k = 0; k < count; k++) {
      const pos = (n - 1 - ((seedOffset * 17 + Math.floor((k / Math.max(1, count)) * n)) % n) + n) % n;
      const slot = activeOrder[pos];
      const s3 = slot * 3;
      out.push({
        light: [aColLight[s3 + 0], aColLight[s3 + 1], aColLight[s3 + 2]],
        mid: [aColMid[s3 + 0], aColMid[s3 + 1], aColMid[s3 + 2]],
        shadow: [aColShadow[s3 + 0], aColShadow[s3 + 1], aColShadow[s3 + 2]],
      });
    }
    return out;
  }

  function assignIdleArtLeaves(shapeName = 'smiley') {
    const gen = IDLE_ART_SHAPES[shapeName] || IDLE_ART_SHAPES.smiley;
    const pts = gen();
    aArtTarget.fill(0);
    aSubTarget.fill(0);
    activeArtMicroCount = 0;
    const nActive = activeOrder.length;
    if (nActive < 8 || pts.length === 0) {
      attrArtTarget.needsUpdate = true;
      attrSubTarget.needsUpdate = true;
      return;
    }
    const maxParents = Math.max(8, Math.floor(activeOrder.length * 0.55));
    const maxMicro = Math.min(MAX_ART_SUB, maxParents * 3);
    const microTake = Math.min(pts.length, maxMicro);
    let chosenPts = pts;
    if (microTake < pts.length) {
      chosenPts = [];
      for (let k = 0; k < microTake; k++) {
        const idx = Math.min(pts.length - 1, Math.floor((k / microTake) * pts.length));
        chosenPts.push(pts[idx]);
      }
    }
    const parentCount = Math.ceil(chosenPts.length / 3);
    // Prefer top/outer layer active leaves & newer FIFO leaves so the mound below stays intact
    const candidates = activeOrder.map((slot, pos) => ({
      slot,
      score:
        aLeafPile[slot * 4 + 2] * 0.65 +
        (pos / Math.max(1, nActive - 1)) * 0.55 +
        (1 - aLeafPile[slot * 4 + 0]) * 0.15,
    }));
    candidates.sort((a, b) => b.score - a.score);
    const picked = candidates.slice(0, parentCount);
    picked.sort((a, b) => aLeafPile[a.slot * 4 + 1] - aLeafPile[b.slot * 4 + 1]);

    for (let p = 0; p < picked.length; p++) {
      const slot = picked[p].slot;
      const i4 = slot * 4;
      const i3 = slot * 3;
      const firstChildIdx = p * 3;
      const firstPt = chosenPts[firstChildIdx];
      aArtTarget[i4 + 0] = firstPt.x;
      aArtTarget[i4 + 1] = firstPt.y;
      aArtTarget[i4 + 2] = firstPt.order;
      aArtTarget[i4 + 3] = 1.0;

      // Exact resting mound position of parent slot (at massScale = 1)
      const pr = aLeafPile[i4 + 0];
      const pa = aLeafPile[i4 + 1];
      const layerDepth = aLeafPile[i4 + 2];
      const lobe = 1.0 + 0.11 * Math.sin(pa * 3.0 + 0.7) + 0.07 * Math.cos(pa * 5.0 - 1.2) + 0.04 * Math.sin(pa * 2.0 + 2.1);
      const rBase = (0.02 + Math.pow(pr, 0.92) * 0.50 * lobe) * THREE.MathUtils.lerp(0.84, 1.02, layerDepth);
      const moundH = config.pileHeight * 0.84 * (0.94 + 0.10 * lobe);
      const cBell = Math.cos(1.5707963 * Math.min(1, Math.max(0, pr)));
      const ySurf = 0.015 + cBell * cBell * moundH;
      const pileY = Math.max(0.015, THREE.MathUtils.lerp(0.015, ySurf, THREE.MathUtils.lerp(0.30, 1.0, layerDepth)));
      const sx = Math.cos(pa) * rBase;
      const sz = Math.sin(pa) * rBase;

      for (let sub = 0; sub < 3; sub++) {
        const cIdx = firstChildIdx + sub;
        if (cIdx >= chosenPts.length) break;
        const pt = chosenPts[cIdx];
        const c4 = cIdx * 4;
        const c3 = cIdx * 3;

        aSubStart[c4 + 0] = sx;
        aSubStart[c4 + 1] = pileY;
        aSubStart[c4 + 2] = sz;
        aSubStart[c4 + 3] = sub;

        aSubTarget[c4 + 0] = pt.x;
        aSubTarget[c4 + 1] = pt.y;
        aSubTarget[c4 + 2] = pt.order;
        aSubTarget[c4 + 3] = pt.part + 1.0;

        aSubStyle[c4 + 0] = (aLeafStyle[i4 + 0] + sub * 2) % LEAF_TILE_COUNT;
        aSubStyle[c4 + 1] = pt.anim || 0;
        aSubStyle[c4 + 2] = aLeafStyle[i4 + 2];
        aSubStyle[c4 + 3] = aLeafStyle[i4 + 3];

        aSubProps[c4 + 0] = aLeafProps[i4 + 0] * (0.94 + sub * 0.06);
        aSubProps[c4 + 1] = (aLeafOrbit[i4 + 3] + sub * 0.31) % 1.0;
        aSubProps[c4 + 2] = pt.px || 0;
        aSubProps[c4 + 3] = pt.py || 0;

        aSubColL[c3 + 0] = aColLight[i3 + 0]; aSubColL[c3 + 1] = aColLight[i3 + 1]; aSubColL[c3 + 2] = aColLight[i3 + 2];
        aSubColM[c3 + 0] = aColMid[i3 + 0]; aSubColM[c3 + 1] = aColMid[i3 + 1]; aSubColM[c3 + 2] = aColMid[i3 + 2];
        aSubColS[c3 + 0] = aColShadow[i3 + 0]; aSubColS[c3 + 1] = aColShadow[i3 + 1]; aSubColS[c3 + 2] = aColShadow[i3 + 2];
      }
    }
    activeArtMicroCount = chosenPts.length;
    attrArtTarget.needsUpdate = true;
    attrSubStart.needsUpdate = true;
    attrSubTarget.needsUpdate = true;
    attrSubStyle.needsUpdate = true;
    attrSubProps.needsUpdate = true;
    attrSubColL.needsUpdate = true;
    attrSubColM.needsUpdate = true;
    attrSubColS.needsUpdate = true;
  }

  function startIdleArtNow(camPosRef) {
    assignIdleArtLeaves(artShape);
    if (artTargetDir && (artShape === 'arrow_right' || artShape === 'arrow_left')) {
      const tx = artTargetDir.x;
      const tz = artTargetDir.z;
      artYaw = artShape === 'arrow_right' ? Math.atan2(-tz, tx) : Math.atan2(tz, -tx);
    } else {
      const cp = camPosRef || lastCamPos;
      const dx = cp.x - group.position.x;
      const dz = cp.z - group.position.z;
      if (dx * dx + dz * dz > 1e-4) {
        artYaw = Math.atan2(dx, dz);
      }
    }
    artState = 'building';
    artTimer = 0;
    artBuild = 0;
    artRelease = 0;
    artRingRot = 0;
    artRingSpinVel = 0;
    artHoldTime = 0;
    artHoldAmt = 0;
    moteBoost = Math.max(moteBoost, 0.55);
  }

  function triggerIdleArt(shapeName = 'random', opts = null) {
    if (!shapeName || shapeName === 'random' || !IDLE_ART_SHAPES[shapeName]) {
      artShape = IDLE_FACE_KEYS[Math.floor(Math.random() * IDLE_FACE_KEYS.length)];
    } else {
      artShape = shapeName;
    }
    artTargetDir = null;
    if (opts && opts.targetDir) {
      const dl = Math.hypot(opts.targetDir.x, opts.targetDir.z);
      if (dl > 1e-4) artTargetDir = { x: opts.targetDir.x / dl, z: opts.targetDir.z / dl };
    } else if (opts && opts.targetWorldPos) {
      const dx = opts.targetWorldPos.x - group.position.x;
      const dz = opts.targetWorldPos.z - group.position.z;
      const dl = Math.hypot(dx, dz);
      if (dl > 1e-4) artTargetDir = { x: dx / dl, z: dz / dl };
    }
    const modeOpt = opts && opts.circleMode;
    artCircleMode = NON_CIRCULAR_SHAPES.has(artShape)
      ? 0
      : (modeOpt === 'train' ? 1 : modeOpt === 'sweep' ? 0 : (Math.random() < 0.5 ? 1 : 0));
    artBuildDur = artCircleMode === 1 ? 3.6 : 3.2;
    if (NON_SPIN_SHAPES.has(artShape)) {
      artRingSpinPlanned = false;
    } else if (opts && typeof opts.forceRingSpin === 'boolean') {
      artRingSpinPlanned = opts.forceRingSpin;
    } else {
      artRingSpinPlanned = Math.random() < 0.65;
    }
    artRingSpinDir = Math.random() < 0.75 ? 1 : -1;
    artRingSpinStart = 0.65 + Math.random() * 0.9;
    artRingSpinEnd = Math.min(ART_HOLD_DUR - 0.75, artRingSpinStart + 2.2 + Math.random() * 1.4);
    artRingRot = 0;
    artRingSpinVel = 0;

    sproutLeft = 0;
    danceTarget = 0;
    danceLeft = 0;
    if (idlePile > 0.86 && assembleProg > 0.90) {
      startIdleArtNow(lastCamPos);
    } else {
      artState = 'pending';
      forcePile = true;
    }
  }

  function triggerAssemble() {
    assembleHolding = false;
    assembleProg = 0;
    assembleTime = 0;
    idlePile = 0;
    forcePile = false;
    assembleToPile = true;
    danceTarget = 1;
    danceAmt = Math.max(danceAmt, 0.75);
    danceLeft = ASSEMBLE_DUR + 1.05;
    moteBoost = 1;
    sproutLeft = 0;
    artState = 'idle';
    artAmt = 0;
    artBuild = 0;
    artRelease = 0;
    artHoldTime = 0;
    artHoldAmt = 0;
  }

  function setForcePile(v, snap = false) {
    forcePile = !!v;
    if (!forcePile && artState === 'pending') artState = 'idle';
    if (snap) {
      assembleToPile = false;
      danceTarget = 0;
      danceAmt = 0;
      danceLeft = 0;
      idlePile = forcePile ? 1 : 0;
      if (!forcePile) {
        artState = 'idle';
        artAmt = 0;
        artBuild = 0;
        artRelease = 0;
        artHoldTime = 0;
        artHoldAmt = 0;
      }
    }
  }

  function triggerGust(strength = 1) {
    gustEnv = Math.max(gustEnv, strength);
    const a = Math.random() * Math.PI * 2;
    gustDirX = Math.cos(a);
    gustDirZ = Math.sin(a);
    gustKick = Math.max(gustKick, strength);
  }

  function setPileStyle(styleName = 'random', snap = false) {
    if (!styleName || styleName === 'random') {
      pileStylePref = 'random';
      const others = [0, 1, 2, 3, 4].filter((i) => i !== pileStyleB);
      const next = others[Math.floor(Math.random() * others.length)];
      pileStyleA = pileStyleB;
      pileStyleB = next;
    } else {
      const idx = IDLE_MOUND_STYLES.indexOf(styleName);
      if (idx < 0) return;
      pileStylePref = styleName;
      pileStyleA = pileStyleB;
      pileStyleB = idx;
    }
    pileStyleBlend = snap ? 1 : 0;
    if (snap) pileStyleA = pileStyleB;
  }

  function triggerPileStyle(styleName = 'random') {
    forcePile = true;
    setPileStyle(styleName, false);
    moteBoost = Math.max(moteBoost, 0.45);
  }

  function evalSinglePileHeight(styleIdx, pr) {
    const moundH = config.pileHeight * 0.84 * lastMassScale;
    const cBell = Math.cos(Math.PI * 0.5 * Math.min(1, Math.max(0, pr)));
    if (styleIdx === 1) {
      const rim = THREE.MathUtils.smoothstep(pr, 0.18, 0.62) * (1 - THREE.MathUtils.smoothstep(pr, 0.68, 1.0));
      return (0.015 + (0.20 + 0.82 * rim) * moundH);
    }
    if (styleIdx === 2) {
      return 0.015 + cBell * 0.72 * moundH;
    }
    if (styleIdx === 3) {
      return 0.015 + 0.34 * (1 - pr * 0.55) * moundH;
    }
    if (styleIdx === 4) {
      return 0.015 + Math.pow(Math.max(0, 1 - pr), 1.35) * moundH * 1.62;
    }
    return 0.015 + cBell * cBell * moundH;
  }

  function getMoundHeightAt(worldDist = 0) {
    if (idlePile < 0.35 || danceAmt > 0.20) return 0;
    const localDist = worldDist * invWorldScale;
    const maxR = Math.max(0.2, 0.50 * lastMassScale);
    const pr = Math.min(1, Math.max(0, localDist / maxR));
    const hA = evalSinglePileHeight(pileStyleA, pr);
    const hB = evalSinglePileHeight(pileStyleB, pr);
    return THREE.MathUtils.lerp(hA, hB, pileStyleBlend) * idlePile * worldScale;
  }

  function evalLeafPileBase(i, styleA, styleB, blend, massScale, pileH, out) {
    const i4 = i * 4;
    const pr = aLeafPile[i4 + 0];
    const pa = aLeafPile[i4 + 1];
    const layerDepth = aLeafPile[i4 + 2];
    const lobe = leafLobe[i];
    const prPow = leafPrPow[i];
    const baseMaxR = 0.50 * massScale;
    const moundH = pileH * 0.84 * massScale * (0.94 + 0.10 * lobe);
    const prC = Math.min(1, Math.max(0, pr));
    const cBell = Math.cos(1.5707963 * prC);
    const layerYMix = 0.30 + 0.70 * layerDepth;
    const layerRMul = 0.84 + 0.18 * layerDepth;

    let ax = 0, ay = 0, az = 0;
    let bx = 0, by = 0, bz = 0;
    for (let sp = 0; sp < 2; sp++) {
      const st = sp === 0 ? styleA : styleB;
      let sR = baseMaxR;
      let sAng = pa;
      let ySurf = 0.015 + cBell * cBell * moundH;
      if (st === 1) {
        sR = baseMaxR * 1.18;
        const rim = THREE.MathUtils.smoothstep(pr, 0.18, 0.62) * (1 - THREE.MathUtils.smoothstep(pr, 0.68, 1.0));
        ySurf = 0.015 + (0.20 + 0.82 * rim) * moundH;
      } else if (st === 2) {
        sR = baseMaxR * 1.28;
        sAng = pa + (1 - pr) * 2.4 + Math.sin(flutterPhase * 0.5 + pr * 4.0) * 0.12;
        const petal = 0.55 + 0.45 * Math.sin(pa * 3.0 + pr * 7.5);
        ySurf = 0.015 + cBell * (0.48 + 0.44 * petal) * moundH;
      } else if (st === 3) {
        sR = baseMaxR * 1.44;
        const wave = 0.5 + 0.5 * Math.sin(pr * 12.0 - flutterPhase * 1.3);
        ySurf = 0.015 + (0.16 + 0.34 * wave) * (1 - pr * 0.55) * moundH;
      } else if (st === 4) {
        sR = baseMaxR * 0.70;
        sAng = pa + pr * 1.4;
        const bud = Math.pow(Math.max(0, 1 - pr), 1.35);
        ySurf = 0.015 + bud * moundH * 1.62;
      }
      const rBase = (0.02 + prPow * sR * lobe) * layerRMul;
      const py = Math.max(0.015, 0.015 + (ySurf - 0.015) * layerYMix);
      const px = Math.cos(sAng) * rBase;
      const pz = Math.sin(sAng) * rBase;
      if (sp === 0) { ax = px; ay = py; az = pz; }
      else { bx = px; by = py; bz = pz; }
    }
    const bl = Math.max(0, Math.min(1, blend));
    out[0] = ax + (bx - ax) * bl;
    out[1] = ay + (by - ay) * bl;
    out[2] = az + (bz - az) * bl;
  }

  function clearLeafPhysics() {
    aPhysOffset.fill(0);
    aPhysRot.fill(0);
    pVx.fill(0); pVy.fill(0); pVz.fill(0);
    pAvx.fill(0); pAvy.fill(0); pAvz.fill(0);
    pHold.fill(0);
    pActive.fill(0);
    anyPhysActive = false;
    physDisturbedCount = 0;
    physCoreRatio = 0;
    physPeak = 0;
    attrPhysOffset.needsUpdate = true;
    attrPhysRot.needsUpdate = true;
  }

  function setLeafColliders(colliders) {
    localColliders.length = 0;
    if (!colliders || colliders.length === 0) return;
    const gx = group.position.x;
    const gy = group.position.y;
    const gz = group.position.z;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      localColliders.push({
        x: (c.x - gx) * invWorldScale,
        y: Math.max(0, (c.y - gy) * invWorldScale),
        z: (c.z - gz) * invWorldScale,
        vx: (c.vx || 0) * invWorldScale,
        vz: (c.vz || 0) * invWorldScale,
        radius: Math.max(0.10, (c.radius || 0.24) * invWorldScale),
        height: Math.max(0.18, (c.height || 0.42) * invWorldScale),
        landImpulse: c.landImpulse || 0,
        isAirborne: !!c.isAirborne,
        strength: Math.max(0.05, Math.min(1.0, c.strength ?? 1.0)),
      });
    }
  }

  function updateMoundWade(worldX, worldZ, vx, vz, radius = 0.26, strength = 0) {
    if (strength > 0.01) {
      setLeafColliders([{ x: worldX, y: 0, z: worldZ, vx, vz, radius: Math.min(0.32, radius * 0.65), height: 0.42, landImpulse: 0, isAirborne: false }]);
      moteBoost = Math.max(moteBoost, 0.25 * strength);
    } else {
      setLeafColliders([]);
    }
  }

  function triggerMoundScatter(worldX, worldZ, vx, vz, strength = 1.0) {
    updateMoundWade(worldX, worldZ, vx, vz, 0.26, strength);
  }

  function stepLeafPhysics(dt, massScale, pileH, activeCount) {
    let nearAnyCollider = false;
    const checkR = 1.85 * massScale;
    for (let ci = 0; ci < localColliders.length; ci++) {
      const col = localColliders[ci];
      if (Math.hypot(col.x, col.z) < checkR) {
        nearAnyCollider = true;
        break;
      }
    }

    if (!anyPhysActive && !nearAnyCollider) {
      physDisturbedCount = 0;
      physCoreRatio = 0;
      physPeak = 0;
      return;
    }

    const limit = Math.min(MAX_LEAVES, Math.max(MIN_LEAVES, Math.ceil(activeCount)));

    // Smoothly return any displaced leaves when Konoha lifts off or whirlwind dances
    if (idlePile < 0.45 || danceAmt > 0.25 || assembleProg < 0.90) {
      const relax = Math.exp(-dt * 8.0);
      let still = false;
      for (let i = 0; i < MAX_LEAVES; i++) {
        if (!pActive[i]) continue;
        const i4 = i * 4;
        aPhysOffset[i4 + 0] *= relax;
        aPhysOffset[i4 + 1] *= relax;
        aPhysOffset[i4 + 2] *= relax;
        aPhysOffset[i4 + 3] *= relax;
        aPhysRot[i4 + 0] *= relax;
        aPhysRot[i4 + 1] *= relax;
        aPhysRot[i4 + 2] *= relax;
        aPhysRot[i4 + 3] *= relax;
        pVx[i] = pVy[i] = pVz[i] = 0;
        pAvx[i] = pAvy[i] = pAvz[i] = 0;
        if (Math.abs(aPhysOffset[i4]) + Math.abs(aPhysOffset[i4 + 1]) + Math.abs(aPhysOffset[i4 + 2]) < 0.002) {
          aPhysOffset[i4] = aPhysOffset[i4 + 1] = aPhysOffset[i4 + 2] = aPhysOffset[i4 + 3] = 0;
          aPhysRot[i4] = aPhysRot[i4 + 1] = aPhysRot[i4 + 2] = aPhysRot[i4 + 3] = 0;
          pActive[i] = 0;
        } else {
          still = true;
        }
      }
      anyPhysActive = still;
      physDisturbedCount = 0;
      physCoreRatio = 0;
      physPeak = 0;
      attrPhysOffset.needsUpdate = true;
      attrPhysRot.needsUpdate = true;
      return;
    }

    const maxScatterR = 1.45 * massScale;
    let nextAny = false;
    let dCount = 0;
    let coreTotal = 0;
    let coreDisturbed = 0;
    let peak = 0;

    for (let i = 0; i < MAX_LEAVES; i++) {
      if (aLeafIdx[i] >= activeCount && !pActive[i]) continue;
      const i4 = i * 4;
      const pr = aLeafPile[i4 + 0];
      const layerDepth = aLeafPile[i4 + 2];
      const seed = leafSeed[i];
      const isCore = pr < 0.55;
      if (isCore) coreTotal++;

      evalLeafPileBase(i, pileStyleA, pileStyleB, pileStyleBlend, massScale, pileH, _baseOut);
      const bx = _baseOut[0];
      const by = _baseOut[1];
      const bz = _baseOut[2];

      let dx = aPhysOffset[i4 + 0];
      let dy = aPhysOffset[i4 + 1];
      let dz = aPhysOffset[i4 + 2];
      let rx = aPhysRot[i4 + 0];
      let ry = aPhysRot[i4 + 1];
      let rz = aPhysRot[i4 + 2];

      const lx = bx + dx;
      const ly = by + dy;
      const lz = bz + dz;
      let homeBlocked = false;

      for (let ci = 0; ci < localColliders.length; ci++) {
        const col = localColliders[ci];
        const str = col.strength;
        const colSpd = Math.hypot(col.vx, col.vz);
        if (str > 0.5 && !col.isAirborne && Math.hypot(bx - col.x, bz - col.z) < col.radius + 0.14 && col.y < by + 0.35) {
          homeBlocked = true;
        }

        const rxC = lx - col.x;
        const rzC = lz - col.z;
        const d = Math.hypot(rxC, rzC);
        const jx = rxC + Math.cos(seed * 23.0) * 0.02;
        const jz = rzC + Math.sin(seed * 23.0) * 0.02;
        const jLen = Math.hypot(jx, jz) || 0.02;
        const nx = jx / jLen;
        const nz = jz / jLen;

        // Case A: Jump landing splash radial burst
        if (col.landImpulse > 0.15 && d < 0.78 * massScale) {
          const splashR = 0.78 * massScale;
          const fall = Math.pow(1 - d / splashR, 1.2) * col.landImpulse * str;
          pVx[i] += nx * fall * (1.2 + seed * 0.9);
          pVz[i] += nz * fall * (1.2 + seed * 0.9);
          pVy[i] += fall * (1.05 + seed * 1.15);
          pAvx[i] = Math.max(-9, Math.min(9, pAvx[i] + (seed - 0.5) * 9.0 * fall));
          pAvy[i] = Math.max(-9, Math.min(9, pAvy[i] + Math.sin(seed * 17.0) * 7.0 * fall));
          pAvz[i] = Math.max(-9, Math.min(9, pAvz[i] + Math.cos(seed * 13.0) * 9.0 * fall));
          pHold[i] = Math.max(pHold[i], (0.65 + seed * 0.75) * (0.45 + 0.55 * str));
          pActive[i] = 1;
        }

        // Case B: Low-flying wing downdraft on top surface leaves
        if (col.isAirborne) {
          if (col.y < 0.88 && d < 0.62 * massScale && layerDepth > 0.78) {
            const draftMask = (1 - d / (0.62 * massScale)) * (1 - Math.max(0, col.y - 0.2) / 0.68) * str;
            const swirlSpd = 0.45 + colSpd * 0.4;
            pVx[i] += (nx * 0.75 - nz * 0.35 + col.vx * 0.25) * draftMask * swirlSpd * dt * 2.6;
            pVz[i] += (nz * 0.75 + nx * 0.35 + col.vz * 0.25) * draftMask * swirlSpd * dt * 2.6;
            pVy[i] += draftMask * (0.6 + seed * 0.8) * dt * 2.4;
            pAvx[i] = Math.max(-9, Math.min(9, pAvx[i] + Math.sin(seed * 19.0) * draftMask * dt * 5.0));
            pAvz[i] = Math.max(-9, Math.min(9, pAvz[i] + Math.cos(seed * 15.0) * draftMask * dt * 5.0));
            pHold[i] = Math.max(pHold[i], (0.35 + seed * 0.45) * (0.45 + 0.55 * str));
            pActive[i] = 1;
          }
          continue;
        }

        // Case C: Ground walking/running/wading contact + bow-wave air draft
        const vProx = (ly >= col.y - 0.06 && ly <= col.y + col.height + 0.12)
          ? 1.0
          : Math.max(0, 1 - Math.abs(ly - (col.y + col.height * 0.45)) / 0.28);
        const hitR = col.radius + 0.06 + 0.09 * str;
        const draftR = hitR + (0.06 + 0.10 * str) + Math.min(0.20, colSpd * 0.09) * str;
        if (vProx > 0.01 && d < draftR) {
          const sp = colSpd > 0.05 ? colSpd : 1.0;
          const fwdX = colSpd > 0.05 ? col.vx / sp : nx;
          const fwdZ = colSpd > 0.05 ? col.vz / sp : nz;
          const sideX = -fwdZ;
          const sideZ = fwdX;
          const sProj = rxC * sideX + rzC * sideZ;
          const smoothSide = sProj / Math.sqrt(sProj * sProj + 0.04);

          if (d < hitR) {
            const pen = (hitR - d) / hitR;
            const hitBlend = 1 - Math.exp(-dt * 16.0);
            const wantVx = (nx * pen * (0.95 + colSpd * 0.65) + sideX * smoothSide * colSpd * 0.55 + col.vx * 0.42) * vProx * str;
            const wantVz = (nz * pen * (0.95 + colSpd * 0.65) + sideZ * smoothSide * colSpd * 0.55 + col.vz * 0.42) * vProx * str;
            const wantVy = (colSpd > 0.12 ? pen * Math.min(1.65, 0.25 + colSpd * (0.58 + seed * 0.55)) : pen * 0.12) * vProx * str;

            pVx[i] += (wantVx - pVx[i]) * hitBlend;
            pVz[i] += (wantVz - pVz[i]) * hitBlend;
            if (wantVy > pVy[i]) pVy[i] += (wantVy - pVy[i]) * hitBlend;

            // Gentle immediate separation so leaves yield softly out of the body
            dx += nx * pen * 0.018 * vProx * str;
            dz += nz * pen * 0.018 * vProx * str;

            const tMul = pen * (0.5 + colSpd * 1.4) * dt * 14.0 * vProx * str;
            pAvx[i] = Math.max(-9, Math.min(9, pAvx[i] + (seed - 0.5) * 2.2 * tMul));
            pAvy[i] = Math.max(-9, Math.min(9, pAvy[i] + smoothSide * 1.4 * tMul));
            pAvz[i] = Math.max(-9, Math.min(9, pAvz[i] + Math.sin(seed * 19.0) * 1.9 * tMul));
            pHold[i] = Math.max(pHold[i], (0.55 + seed * 0.85) * (0.38 + 0.62 * str));
            pActive[i] = 1;
          } else if (colSpd > 0.30) {
            const dMask = (1 - (d - hitR) / Math.max(0.05, draftR - hitR)) * vProx * str;
            pVx[i] += (nx * 0.5 + col.vx * 0.25) * dMask * dt * 2.2;
            pVz[i] += (nz * 0.5 + col.vz * 0.25) * dMask * dt * 2.2;
            pVy[i] += dMask * colSpd * 0.35 * dt * 2.0;
            pAvx[i] = Math.max(-9, Math.min(9, pAvx[i] + Math.sin(seed * 19.0) * dMask * dt * 4.0));
            pHold[i] = Math.max(pHold[i], (0.30 + seed * 0.45) * (0.38 + 0.62 * str));
            pActive[i] = 1;
          }
        }
      }

      if (!pActive[i]) continue;

      if (homeBlocked) pHold[i] = Math.max(pHold[i], 0.42);

      if (!homeBlocked) {
        pHold[i] -= dt * (ly > 0.06 ? 0.45 : 1.0);
      }

      const returning = pHold[i] <= 0 && !homeBlocked;
      const airborne = ly > 0.026 || pVy[i] > 0.05;
      if (!returning) {
        if (airborne) {
          pVy[i] -= 4.2 * dt;
          if (pVy[i] < 0) {
            pVy[i] *= Math.exp(-dt * 3.4);
            const flPhase = clock * (5.0 + seed * 3.0) + seed * 21.0;
            const fallSpd = Math.min(1.0, -pVy[i]);
            pVx[i] += Math.cos(flPhase) * fallSpd * 1.35 * dt;
            pVz[i] += Math.sin(flPhase * 0.85) * fallSpd * 1.35 * dt;
            pAvx[i] = Math.max(-9, Math.min(9, pAvx[i] + Math.cos(flPhase) * fallSpd * 4.2 * dt));
            pAvz[i] = Math.max(-9, Math.min(9, pAvz[i] + Math.sin(flPhase) * fallSpd * 3.8 * dt));
          }
          const airD = Math.exp(-dt * 2.2);
          pVx[i] *= airD;
          pVz[i] *= airD;
          const rotD = Math.exp(-dt * 1.9);
          pAvx[i] *= rotD;
          pAvy[i] *= rotD;
          pAvz[i] *= rotD;
        } else {
          if (pVy[i] < -0.25) pVy[i] = -pVy[i] * 0.10;
          else if (pVy[i] < 0) pVy[i] = 0;
          const gFric = Math.exp(-dt * 8.8);
          pVx[i] *= gFric;
          pVz[i] *= gFric;
          const gRot = Math.exp(-dt * 9.0);
          pAvx[i] *= gRot;
          pAvy[i] *= gRot;
          pAvz[i] *= gRot;
          const flatEase = Math.exp(-dt * 5.0);
          rx *= flatEase;
          rz *= flatEase;
        }
      } else {
        const kHome = 7.2 + seed * 2.4;
        const swirl = 0.75 * (seed > 0.5 ? 1 : -1);
        pVx[i] += (-dx * kHome - dz * swirl) * dt;
        pVz[i] += (-dz * kHome + dx * swirl) * dt;
        const arcY = Math.min(0.16, Math.hypot(dx, dz) * 0.28);
        pVy[i] += (arcY - dy) * (kHome * 1.2) * dt;

        const retD = Math.exp(-dt * 4.8);
        pVx[i] *= retD;
        pVy[i] *= retD;
        pVz[i] *= retD;

        pAvx[i] = pAvy[i] = pAvz[i] = 0;
        const rotEase = Math.exp(-dt * 5.2);
        rx *= rotEase;
        ry *= rotEase;
        rz *= rotEase;
      }

      dx += pVx[i] * dt;
      dy += pVy[i] * dt;
      dz += pVz[i] * dt;
      if (by + dy < 0.016) dy = 0.016 - by;

      const curX = bx + dx;
      const curZ = bz + dz;
      const curR = Math.hypot(curX, curZ);
      if (curR > maxScatterR) {
        const s = maxScatterR / curR;
        dx = curX * s - bx;
        dz = curZ * s - bz;
      }

      rx += pAvx[i] * dt;
      ry += pAvy[i] * dt;
      rz += pAvz[i] * dt;

      if (returning) {
        const distHome = Math.hypot(dx, dy, dz);
        const spd3 = Math.hypot(pVx[i], pVy[i], pVz[i]);
        if (distHome < 0.008 && spd3 < 0.04 && Math.abs(rx) + Math.abs(ry) + Math.abs(rz) < 0.02) {
          dx = dy = dz = rx = ry = rz = 0;
          pVx[i] = pVy[i] = pVz[i] = 0;
          pAvx[i] = pAvy[i] = pAvz[i] = 0;
          pHold[i] = 0;
          pActive[i] = 0;
        }
      }

      if (pActive[i]) {
        const disp = Math.hypot(dx, dy, dz);
        const amt = Math.min(1, disp * 3.2 + 0.05);
        aPhysOffset[i4 + 0] = dx;
        aPhysOffset[i4 + 1] = dy;
        aPhysOffset[i4 + 2] = dz;
        aPhysOffset[i4 + 3] = amt;
        aPhysRot[i4 + 0] = rx;
        aPhysRot[i4 + 1] = ry;
        aPhysRot[i4 + 2] = rz;
        aPhysRot[i4 + 3] = airborne ? 1 : 0;
        nextAny = true;
        if (disp > 0.03) dCount++;
        if (isCore && disp > 0.14) coreDisturbed++;
        if (amt > peak) peak = amt;
      } else {
        aPhysOffset[i4 + 0] = aPhysOffset[i4 + 1] = aPhysOffset[i4 + 2] = aPhysOffset[i4 + 3] = 0;
        aPhysRot[i4 + 0] = aPhysRot[i4 + 1] = aPhysRot[i4 + 2] = aPhysRot[i4 + 3] = 0;
      }
    }

    anyPhysActive = nextAny;
    physDisturbedCount = dCount;
    physCoreRatio = coreTotal > 0 ? coreDisturbed / coreTotal : 0;
    physPeak = peak;
    attrPhysOffset.needsUpdate = true;
    attrPhysRot.needsUpdate = true;
  }

  function pokeIdleArt(worldX, worldY, worldZ, strength = 1.0) {
    artPokeX = (worldX - group.position.x) * invWorldScale;
    artPokeY = (worldY - group.position.y) * invWorldScale;
    artPokeZ = (worldZ - group.position.z) * invWorldScale;
    artPokeAmt = Math.min(1.2, Math.max(artPokeAmt, strength));
  }

  function collapseIdleArt() {
    if (artState === 'holding' || artState === 'building') {
      artState = 'releasing';
      artTimer = 0;
      artRelease = Math.max(artRelease, 0.08);
    }
  }

  function kickArtRingSpin(dir = 1) {
    if (NON_SPIN_SHAPES.has(artShape)) return false;
    artRingSpinPlanned = true;
    artRingSpinDir = dir >= 0 ? 1 : -1;
    artRingSpinStart = 0;
    artRingSpinEnd = ART_HOLD_DUR;
    return true;
  }

  function getIdleArtWorldInfo() {
    const moundH = config.pileHeight * 0.84 * lastMassScale;
    const artRad = 0.68 * lastMassScale;
    return {
      active: artState === 'holding' && artAmt > 0.72,
      state: artState,
      shape: artShape,
      isCircular: !NON_CIRCULAR_SHAPES.has(artShape),
      canSpin: !NON_SPIN_SHAPES.has(artShape),
      centerX: group.position.x,
      centerY: group.position.y + (moundH + artRad + 0.36 * lastMassScale) * worldScale,
      centerZ: group.position.z,
      radius: artRad * worldScale,
      yaw: artYaw,
      ringRot: artRingRot,
      ringSpinVel: artRingSpinVel,
    };
  }

  function triggerDance() {
    danceTarget = 1;
    danceLeft = 3.4;
    moteBoost = 1;
    artState = 'idle';
  }

  function triggerSprout() {
    sproutLeft = 7 + Math.random() * 3;
    moteBoost = Math.max(moteBoost, 0.6);
    artState = 'idle';
  }

  function sampleLeafScale(boost = 1) {
    const sMin = Math.min(config.leafSizeMin, config.leafSizeMax);
    const sMax = Math.max(config.leafSizeMin, config.leafSizeMax);
    return THREE.MathUtils.lerp(sMin, sMax, Math.pow(Math.random(), 1.05)) * config.leafScale * boost * worldScale;
  }

  function resetConfig() {
    config.autoAbsorbColor = true;
    config.leafCount = 280;
    config.leafScale = 1.05;
    config.leafSizeMin = 0.55;
    config.leafSizeMax = 1.65;
    config.hoverHeight = 0.42;
    config.jumpDive = 0.65;
    config.tailJumpReact = 0.35;
    config.tailLength = 1.15;
    config.windWisps = 1.0;
    config.hollowness = 1.0;
    config.swirlSpeed = 0.52;
    config.amorphAmp = 0.76;
    config.shedRate = 1.0;
    config.pileHeight = 0.48;
    config.playfulness = 1.0;
    config.leafVariance = 1.0;
    config.glow = 1.0;
    applyPalette('heartland');
  }

  function shedColorHex() {
    // Sample from the oldest active leaves (front of FIFO) so ground leaves match the oldest leaves actually shedding
    const oldestWindow = Math.max(1, Math.min(activeOrder.length, Math.ceil(activeOrder.length * 0.14)));
    const slot = activeOrder.length > 0 ? activeOrder[Math.floor(Math.random() * oldestWindow)] : lastShedSlot;
    const sampleIdx = Math.max(0, Math.min(MAX_LEAVES - 1, slot)) * 3;
    _col.setRGB(aColMid[sampleIdx], aColMid[sampleIdx + 1], aColMid[sampleIdx + 2]);
    const r = Math.random();
    if (r < 0.28) _col.lerp(_colB.setRGB(aColLight[sampleIdx], aColLight[sampleIdx + 1], aColLight[sampleIdx + 2]), 0.55);
    else if (r < 0.46) _col.lerp(_colB.setRGB(aColShadow[sampleIdx], aColShadow[sampleIdx + 1], aColShadow[sampleIdx + 2]), 0.45);
    else if (r < 0.54) _col.multiply(_COL_WARM);
    return `#${_col.getHexString()}`;
  }

  function updateSprout(dt, ctx, massScale) {
    const piled = idlePile > 0.9 && assembleProg > 0.95;
    if (sproutLeft > 0) {
      sproutLeft -= dt;
      if (!piled && !forcePile) sproutLeft = 0; // started moving: the sprout ducks back in
    }
    const want = sproutLeft > 0 ? 1 : 0;
    const grew = sproutGrow.x;
    if (want) {
      springStep(sproutGrow, 1, 70, 8.5, dt); // underdamped: springs up with a little overshoot
      springStep(sproutOpen, sproutGrow.x > 0.72 ? 1 : 0, 46, 6.2, dt); // leaves unfurl after the stem is up
    } else {
      springStep(sproutGrow, 0, 120, 21, dt);
      springStep(sproutOpen, 0, 120, 20, dt);
    }
    if (grew < 0.5 && sproutGrow.x >= 0.5 && want) moteBoost = Math.max(moteBoost, 0.8);

    const g = Math.max(0, sproutGrow.x);
    const open = sproutOpen.x;
    sprout.visible = g > 0.004;
    if (!sprout.visible) return;

    // Re-colour when the palette changed (cheap key check)
    const key = config.leafLight + config.leafMid + config.leafShadow;
    if (key !== sproutKey) {
      sproutKey = key;
      stemMat.uniforms.uMid.value.set(config.leafMid);
      stemMat.uniforms.uShadow.value.set(config.leafShadow);
      for (const m of sproutLeafMats) {
        m.uniforms.uLight.value.set(config.leafLight);
        m.uniforms.uMid.value.set(config.leafMid);
      }
    }
    stemMat.uniforms.uNightMix.value = ctx.nightMix;
    for (const m of sproutLeafMats) {
      m.uniforms.uNightMix.value = ctx.nightMix;
      m.uniforms.uGlow.value = config.glow;
    }

    // It looks at the camera: stem leans toward it, leaves spread sideways so both stay visible
    const cp = ctx.camPos;
    let cx = 0;
    let cz = 1;
    if (cp) {
      cx = cp.x - group.position.x;
      cz = cp.z - group.position.z;
      const l = Math.hypot(cx, cz) || 1;
      cx /= l;
      cz /= l;
    }
    const tiltPulse = Math.pow(Math.max(0, Math.sin(clock * 0.55 + 1.3)), 6); // now and then it tilts its head
    const swayA = Math.sin(clock * 1.7) * 0.022 + Math.sin(clock * 0.6) * 0.03;
    const swayB = Math.cos(clock * 1.3) * 0.02;
    const lean = (0.075 + 0.03 * Math.sin(clock * 0.9)) * g * massScale;
    const tx = cx * lean + -cz * (swayA + tiltPulse * 0.085) + gustDirX * gustEnv * 0.11 + swayB * cx;
    const tz = cz * lean + cx * (swayA + tiltPulse * 0.085) + gustDirZ * gustEnv * 0.11 + swayB * cz;
    sproutLean.x += (tx - sproutLean.x) * Math.min(1, dt * 7);
    sproutLean.y += (tz - sproutLean.y) * Math.min(1, dt * 7);

    const baseY = 0.2 * massScale;
    const H = 0.62 * g * massScale;
    sprout.position.set(0, baseY, 0);
    stemMat.uniforms.uH.value = Math.max(0.001, H);
    stemMat.uniforms.uBend.value.set(sproutLean.x, sproutLean.y);
    stemMesh.scale.set(Math.max(0.4, g), 1, Math.max(0.4, g));

    _tan.set(sproutLean.x * 2, Math.max(0.001, H), sproutLean.y * 2).normalize();
    _qA.setFromUnitVectors(_axY, _tan); // align leaves with the stem tip

    // Rotation about Y that sends +X to (-cz, cx): leaf A points perpendicular to the camera ray
    const perp = Math.atan2(-cx, -cz);
    const o = Math.max(0, Math.min(1.2, open));
    const spread = (1 - Math.min(1, o)) * 0.55;
    const tiltA = THREE.MathUtils.lerp(1.28, 0.26, Math.min(1.12, o)) - tiltPulse * 0.14;
    const leafSize = config.leafScale * (0.14 + 0.92 * Math.min(1.15, o)) * 1.08 * massScale;

    const place = (mesh, yaw, tilt, scale) => {
      _qB.setFromAxisAngle(_axY, yaw);
      _qC.setFromAxisAngle(_axZ, tilt);
      _qD.copy(_qA).multiply(_qB).multiply(_qC).multiply(_qFlat);
      mesh.quaternion.copy(_qD);
      mesh.position.set(sproutLean.x, H, sproutLean.y);
      mesh.scale.setScalar(Math.max(0.0001, scale));
      mesh.visible = scale > 0.01;
    };
    place(sproutLeaves[0], perp + spread, tiltA, leafSize);
    place(sproutLeaves[1], perp + Math.PI - spread, tiltA + 0.05 + Math.sin(clock * 1.9) * 0.04, leafSize * 0.96);
    place(sproutLeaves[2], perp - 0.55 + Math.sin(clock * 0.8) * 0.15, 1.12 - 0.2 * Math.min(1, o) + Math.sin(clock * 2.3) * 0.05, leafSize * 0.55);
  }

  let warmupSavedVis = null;
  function prepareWarmup(on) {
    if (on) {
      if (warmupSavedVis) return;
      const targets = [
        artSubShell,
        windWispsMesh,
        boostStreaksMesh,
        boostRings[0] && boostRings[0].mesh,
        pileShadowMesh,
        sprout,
        ...sproutLeaves,
        motes,
      ].filter(Boolean);
      warmupSavedVis = targets.map((m) => [m, m.visible]);
      for (const m of targets) m.visible = true;
    } else if (warmupSavedVis) {
      for (const [m, vis] of warmupSavedVis) m.visible = vis;
      warmupSavedVis = null;
    }
  }

  function prepareEntrance() {
    assembleHolding = true;
    assembleProg = 0;
    assembleTime = 0;
    assembleToPile = false;
    idlePile = 0;
    forcePile = false;
    danceTarget = 0;
    danceAmt = 0;
    danceLeft = 0;
    sproutLeft = 0;
    artState = 'idle';
    artAmt = 0;
    artBuild = 0;
    artRelease = 0;
    artHoldTime = 0;
    artHoldAmt = 0;
    hoverSpring.x = 0;
    hoverSpring.v = 0;
    clearLeafPhysics();
    snapWakeToCore(0);
    leafMat.uniforms.uAssemble.value = 0;
    leafMat.uniforms.uIdlePile.value = 0;
    leafMat.uniforms.uDance.value = 0;
    motes.visible = false;
    windWispsMesh.visible = false;
    pileShadowMesh.visible = false;
    artSubShell.visible = false;
    sprout.visible = false;
  }

  return {
    id: 'konoha',
    name: 'Konoha',
    groupName: 'Tinh Linh Lá Cây',
    tagline: 'Đám lá sống động được luồng khí nâng bay — uốn đuôi mềm mại, lướt dù và chảy tràn khi đáp đất',
    description: 'Khi đứng yên sẽ lặng dần rồi xếp thành đống lá tự nhiên có vài chiếc lá tự do bay lượn quanh. Lúc di chuyển, luồng gió cuốn bổng cả khối lá lên cách mặt đất, kéo theo dải đuôi lá uốn cong theo quỹ đạo thực và những vệt gió màu nước mảnh. Giữ Space khi rơi để bung dù lá lướt êm; chạm đất lá sẽ chảy xòe nhẹ ra xung quanh trước khi gom xoáy lại.',
    hasLeaves: true,
    hasNoFace: true,
    noRigidTurn: true,
    config,
    applyPalette,
    applyManualColors,
    prepareWarmup,
    prepareEntrance,
    triggerAssemble,
    setForcePile,
    setPileStyle,
    triggerPileStyle,
    getPileStyle: () => IDLE_MOUND_STYLES[pileStyleB] || 'mound',
    getMoundHeightAt,
    setLeafColliders,
    updateMoundWade,
    sampleAbsorbedLeafColors,
    getColorRevision: () => colorRevision,
    getTotalLeafCount: () => activeOrder.length,
    getPhysStats: () => ({ disturbedCount: physDisturbedCount, coreRatio: physCoreRatio, peak: physPeak }),
    getWadePeak: () => physPeak,
    triggerMoundScatter,
    pokeIdleArt,
    collapseIdleArt,
    kickArtRingSpin,
    getIdleArtWorldInfo,
    idleMoundStyles: IDLE_MOUND_STYLES,
    idleAnimalKeys: IDLE_ANIMAL_KEYS,
    triggerGust,
    triggerDance,
    triggerSprout,
    triggerIdleArt,
    idleArtShapes: IDLE_ART_KEYS,
    resetConfig,
    getIdleArtShape() {
      return artShape;
    },
    getHoverHeight() {
      return Math.max(0, hoverSpring.x);
    },
    getLandSpill() {
      return Math.max(0, landSpillSpring.x);
    },
    getIdlePile() {
      return idlePile;
    },
    getAssembleProg() {
      return assembleProg;
    },
    getDanceAmt() {
      return danceAmt;
    },
    isDancing() {
      return danceTarget > 0.5 && danceAmt > 0.25;
    },
    getIdleArtState() {
      return artState;
    },
    getIdleArtBuild() {
      return artBuild;
    },
    getIdleArtAmt() {
      return artAmt;
    },
    getIdleArtCircleMode() {
      return artCircleMode === 1 ? 'train' : 'sweep';
    },
    getIdleArtRingRot() {
      return artRingRot;
    },
    getIdleArtMicroCount() {
      return activeArtMicroCount;
    },
    getBoostSpinPhase() {
      return boostSpinPhase;
    },
    getBoostSpinVel() {
      return boostSpinVel;
    },
    getWakeLength() {
      let len = 0;
      for (let k = 1; k < WAKE_COUNT; k++) {
        len += wakeLocal[k].distanceTo(wakeLocal[k - 1]);
      }
      return len;
    },
    getWakeTipLocal() {
      const tip = wakeLocal[WAKE_COUNT - 1];
      return { x: tip.x, y: tip.y, z: tip.z };
    },
    getWakeTipWorld() {
      const tip = wakeWorld[WAKE_COUNT - 1];
      return { x: tip.x, y: tip.y, z: tip.z };
    },
    getWakeYProfile() {
      return [wakeLocal[0].y, wakeLocal[4].y, wakeLocal[WAKE_COUNT - 1].y];
    },
    getCoreWorldPos(out) {
      const c = leafMat.uniforms.uCorePos.value;
      return out.set(
        group.position.x + c.x * worldScale,
        group.position.y + c.y * worldScale,
        group.position.z + c.z * worldScale,
      );
    },
    setCastShadow(v) {
      leafShell.castShadow = !!v;
    },
    getLeafColor(idx) {
      const i = Math.max(0, Math.min(MAX_LEAVES - 1, Math.floor(idx)));
      const i3 = i * 3;
      return [aColMid[i3 + 0], aColMid[i3 + 1], aColMid[i3 + 2]];
    },
    isLeafSlotActive(idx) {
      const i = Math.max(0, Math.min(MAX_LEAVES - 1, Math.floor(idx)));
      return aLeafIdx[i] < activeOrder.length;
    },
    getFifoBounds() {
      return {
        oldest: activeOrder.length ? activeOrder[0] : -1,
        newest: activeOrder.length ? activeOrder[activeOrder.length - 1] : -1,
        count: activeOrder.length,
      };
    },
    getActiveLeafCount() {
      return Math.max(MIN_LEAVES, smoothCount);
    },
    getMinResource() {
      return Math.min(0.95, MIN_LEAVES / Math.max(MIN_LEAVES, config.leafCount));
    },
    group,
    update(dt, ctx) {
      clock += dt;
      if (ctx.camPos) lastCamPos.copy(ctx.camPos);
      const walkRef = ctx.walkSpeed ?? 3.4;
      const runRef = ctx.runSpeed ?? 5.6;
      const rawSpdNorm = Math.min(1, ctx.speed / Math.max(0.1, walkRef));
      const rawSprint = Math.max(0, Math.min(1, (ctx.speed - walkRef * 0.88) / Math.max(0.1, runRef - walkRef * 0.88)));
      const mass = ctx.resource ?? 1;
      const playful = Math.max(0.05, config.playfulness);

      const targetBoost = Math.max(0, Math.min(1, ctx.sprintBoost ?? 0));
      const boostEase = targetBoost > smoothBoost ? 2.2 : 1.7;
      smoothBoost += (targetBoost - smoothBoost) * (1 - Math.exp(-dt * boostEase));
      if (targetBoost === 0 && smoothBoost < 0.001) smoothBoost = 0;

      // Inertial clockwise spin velocity: eases up smoothly from rest and coasts down gently via air drag
      const boostS = smoothBoost * smoothBoost * (3 - 2 * smoothBoost);
      const targetSpinVel = boostS * 3.8;
      if (targetSpinVel > boostSpinVel) {
        const accelRate = 1.45 + 1.35 * (boostSpinVel / 3.8);
        boostSpinVel = Math.min(targetSpinVel, boostSpinVel + accelRate * dt);
      } else {
        boostSpinVel += (targetSpinVel - boostSpinVel) * (1 - Math.exp(-dt * 1.7));
        if (targetSpinVel === 0 && boostSpinVel < 0.004) boostSpinVel = 0;
      }
      boostSpinPhase += boostSpinVel * dt;
      if (idlePile > 0.99 && boostSpinVel === 0) {
        boostSpinPhase %= Math.PI * 2;
      }

      if (assembleHolding && (ctx.speed > 0.12 || ctx.isJumping)) {
        assembleHolding = false;
        assembleProg = 1;
        assembleTime = ASSEMBLE_DUR;
      }

      if (!assembleHolding && assembleProg < 1) {
        assembleTime += dt;
        assembleProg = Math.min(1, assembleTime / ASSEMBLE_DUR);
      }

      const spdRate = rawSpdNorm > smoothSpdNorm ? 4.8 : 2.6;
      smoothSpdNorm += (rawSpdNorm - smoothSpdNorm) * (1 - Math.exp(-dt * spdRate));
      const sprintRate = rawSprint > smoothSprint ? 3.2 : 2.8;
      smoothSprint += (rawSprint - smoothSprint) * (1 - Math.exp(-dt * sprintRate));

      if (ctx.speed > 0.12) {
        forcePile = false;
        const nx = (ctx.velX ?? 0) / ctx.speed;
        const nz = (ctx.velZ ?? 0) / ctx.speed;
        const vEase = Math.min(1, dt * 4.5);
        smoothVx += (nx - smoothVx) * vEase;
        smoothVz += (nz - smoothVz) * vEase;
        const sl = Math.hypot(smoothVx, smoothVz) || 1;
        smoothVx /= sl;
        smoothVz /= sl;
      }

      if ((assembleTime > 0.35 && ctx.speed > 0.35) || ctx.isJumping) {
        assembleToPile = false;
        danceLeft = 0;
        danceTarget = 0;
      }

      if (ctx.isJumping) {
        forcePile = false;
      }

      const dVx = smoothVx - prevVx;
      const dVz = smoothVz - prevVz;
      prevVx = smoothVx;
      prevVz = smoothVz;
      bankX += (dVx * 4.5 - bankX) * Math.min(1, dt * 5.0);
      bankZ += (dVz * 4.5 - bankZ) * Math.min(1, dt * 5.0);

      // 2-Phase Idle: Phase 1 (0..1.55s) calm low hover -> Phase 2 (>1.55s) staggered settle into dense mound
      // Also settles directly into mound after Assemble -> Whirlwind finishes
      const wasPiled = idlePile > 0.18;
      const assembleReadyPile = !assembleHolding && assembleToPile && assembleProg >= 0.90 && danceTarget === 0;
      const wantPile = !assembleHolding && !ctx.isJumping && (forcePile || assembleReadyPile || (assembleProg >= 0.98 && rawSpdNorm < 0.04 && (ctx.idleTime ?? 0) > 1.55));
      if (wantPile) {
        idlePile = Math.min(1, idlePile + dt * (assembleReadyPile ? 0.72 : 0.62));
        if (assembleToPile && idlePile >= 0.99 && danceAmt < 0.05) {
          assembleToPile = false;
        }
      } else {
        if (wasPiled && ctx.speed > 0.12 && takeoffSpring.x < 0.15) {
          takeoffSpring.v += 2.6;
        }
        const dropRate = ctx.isJumping ? 3.4 : 2.1;
        idlePile = Math.max(0, idlePile - dt * dropRate);
      }

      // Take-off, Glide, Landing Spill, Hover height springs
      if (ctx.isJumping && !wasJumping) {
        takeoffSpring.v += 3.2;
      }
      if (ctx.justLanded) {
        const impact = Math.min(1.5, Math.max(0.35, ctx.landImpact ?? 0.75));
        landSpillSpring.v += 5.5 + 4.5 * impact;
        hoverSpring.v -= 2.8 * impact;
      }

      springStep(takeoffSpring, 0, 52, 9.5, dt);
      springStep(glideOpenSpring, ctx.isGliding ? 1 : 0, 38, 7.5, dt);
      springStep(landSpillSpring, 0, 42, 6.2, dt);

      const moveBlend = Math.min(1, smoothSpdNorm * 2.2);
      const runHoverBoost = 1.0 + smoothSprint * 0.28;
      const boostHeightMul = 1.0 + smoothBoost * 0.15;
      const hoverBob = Math.sin(clock * 2.2) * 0.032 + Math.sin(clock * 3.9 + 1.1) * 0.015;
      const idlePhase1Target = config.hoverHeight * 0.42 + Math.sin(clock * 1.45) * 0.024;
      const movingHoverTarget = config.hoverHeight * runHoverBoost * boostHeightMul + hoverBob;
      let hoverTarget = THREE.MathUtils.lerp(idlePhase1Target, movingHoverTarget, moveBlend);
      if (assembleHolding || wantPile || assembleToPile) hoverTarget = 0;
      else if (ctx.isJumping) hoverTarget = Math.max(hoverTarget, config.hoverHeight * 0.75 * boostHeightMul);
      hoverTarget *= 1 - idlePile;

      springStep(hoverSpring, hoverTarget, 34, 8.2, dt);
      const hoverY = Math.max(0, hoverSpring.x);

      const jumpTargetSquash = ctx.isJumping
        ? 1 + Math.max(-0.12, Math.min(0.24, (ctx.jumpVel ?? 0) * 0.038))
        : 1 - Math.sin(flutterPhase * 1.6) * 0.035 * smoothSpdNorm - Math.max(0, landSpillSpring.x) * 0.16;
      springStep(jumpStretchSpring, jumpTargetSquash, 64, 9.2, dt);

      // ---- Idle mound style auto-variation ----
      if (idlePile > 0.85 && prevIdlePile <= 0.85 && pileStylePref === 'random') {
        setPileStyle('random', false);
      }
      prevIdlePile = idlePile;
      if (pileStyleBlend < 1) {
        pileStyleBlend = Math.min(1, pileStyleBlend + dt * 1.15);
      }

      // ---- Idle surprises: after a while resting, Konoha does something unexpected ----
      if (idlePile > 0.92) {
        idleClock += dt;
        if (idleClock >= nextPileShift && pileStylePref === 'random' && artState === 'idle') {
          setPileStyle('random', false);
          nextPileShift = idleClock + 12 + Math.random() * 8;
        }
        if (idleClock >= nextIdleEvent && danceTarget === 0 && sproutLeft <= 0 && artState === 'idle' && artAmt < 0.05) {
          const r = Math.random();
          if (r < 0.42 && activeOrder.length >= 36) triggerIdleArt('random');
          else if (r < 0.75) triggerSprout();
          else triggerDance();
          nextIdleEvent = idleClock + (9 + Math.random() * 8) / playful;
        }
      } else {
        idleClock = 0;
        nextPileShift = 10 + Math.random() * 6;
        nextIdleEvent = (4.5 + Math.random() * 3.5) / playful;
      }

      // ---- Idle 2D Cute Leaf Art State Machine ----
      if (ctx.speed > 0.25 || ctx.isJumping || danceTarget > 0.05 || sproutLeft > 0.05 || assembleToPile) {
        if (artState !== 'idle') artState = 'idle';
      }
      if (artState === 'pending' && idlePile > 0.88 && assembleProg > 0.92) {
        startIdleArtNow(ctx.camPos);
      }
      if (artState === 'building') {
        artTimer += dt;
        artBuild = Math.min(1, artTimer / artBuildDur);
        artAmt += (1 - artAmt) * Math.min(1, dt * 8.0);
        artHoldTime = 0;
        artHoldAmt = Math.max(0, (artBuild - 0.88) / 0.12) * 0.35;
        if (artTimer >= artBuildDur) {
          artState = 'holding';
          artTimer = 0;
          artBuild = 1;
        }
      } else if (artState === 'holding') {
        artTimer += dt;
        artHoldTime += dt;
        artHoldAmt = Math.min(1, artHoldAmt + dt * 3.2);
        artAmt += (1 - artAmt) * Math.min(1, dt * 6.0);
        const wantRingSpin = artRingSpinPlanned && artTimer >= artRingSpinStart && artTimer <= artRingSpinEnd;
        const targetRingVel = wantRingSpin ? artRingSpinDir * 1.65 : 0;
        artRingSpinVel += (targetRingVel - artRingSpinVel) * (1 - Math.exp(-dt * 2.2));
        if (targetRingVel === 0 && Math.abs(artRingSpinVel) < 0.004) artRingSpinVel = 0;
        artRingRot += artRingSpinVel * dt;
        if (artTimer >= ART_HOLD_DUR) {
          artState = 'releasing';
          artTimer = 0;
          artRelease = 0;
        }
      } else if (artState === 'releasing') {
        artTimer += dt;
        artRelease = Math.min(1, artTimer / ART_RELEASE_DUR);
        artHoldAmt = Math.max(0, artHoldAmt - dt * 3.5);
        artRingSpinVel *= Math.exp(-dt * 3.0);
        artRingRot += artRingSpinVel * dt;
        if (artTimer >= ART_RELEASE_DUR) {
          artState = 'idle';
          artAmt = 0;
          artBuild = 0;
          artRelease = 0;
          artRingRot = 0;
          artRingSpinVel = 0;
          artHoldTime = 0;
          artHoldAmt = 0;
        }
      } else if (artState === 'idle') {
        artAmt = Math.max(0, artAmt - dt * 3.8);
        artHoldAmt = Math.max(0, artHoldAmt - dt * 3.5);
        artRingSpinVel *= Math.exp(-dt * 3.5);
        artRingRot += artRingSpinVel * dt;
        if (artAmt <= 0.001) {
          artBuild = 0;
          artRelease = 0;
          artRingRot = 0;
          artRingSpinVel = 0;
          artHoldTime = 0;
          artHoldAmt = 0;
        }
      }
      artPhase += dt;

      if (danceLeft > 0) {
        danceLeft -= dt;
        if (danceLeft <= 0) {
          danceTarget = 0;
          // The whirl lets go: a handful of leaves drift off and settle around it
          if (ctx.trails) {
            for (let k = 0; k < 9; k++) {
              const ang = Math.random() * Math.PI * 2;
              const rad = 0.15 + Math.random() * 0.25;
              ctx.trails.spawnLeaf(
                group.position.x + Math.cos(ang) * rad,
                0.55 + Math.random() * 0.8,
                group.position.z + Math.sin(ang) * rad,
                Math.cos(ang) * (0.6 + Math.random() * 0.6) - Math.sin(ang) * 0.5,
                0.25 + Math.random() * 0.4,
                Math.sin(ang) * (0.6 + Math.random() * 0.6) + Math.cos(ang) * 0.5,
                shedColorHex(),
                sampleLeafScale(0.95),
              );
            }
          }
        }
      }
      if (ctx.speed > 0.3 && !assembleToPile) {
        danceLeft = 0;
        danceTarget = 0;
      }
      danceAmt += (danceTarget - danceAmt) * Math.min(1, dt * (danceTarget > danceAmt ? 3.2 : 1.15));
      if (danceAmt < 0.001 && danceTarget === 0) danceAmt = 0;
      dancePhase += dt * (1.4 + danceAmt * 1.6);
      moteBoost = Math.max(0, moteBoost - dt * 0.45);

      // ---- Gust ----
      nextAutoGust -= dt;
      if (nextAutoGust <= 0) {
        triggerGust(0.55);
        nextAutoGust = 5.0 + Math.random() * 4.5;
      }
      gustEnv = Math.max(0, gustEnv - dt * 0.75);

      const activeSwirlRate = config.swirlSpeed * (0.55 + 0.65 * smoothSpdNorm) * (1 - idlePile * 0.90);
      swirlPhase += dt * activeSwirlRate;
      flutterPhase += dt * (1.35 + smoothSpdNorm * 1.35 + gustEnv * 0.85 + Math.max(0, glideOpenSpring.x) * 0.40) * (1 - idlePile * 0.68);

      // Breathing: slow inhale/exhale on the whole mass
      const breath = Math.sin(clock * 1.15) * (0.012 + 0.015 * idlePile);
      const minMass = Math.min(0.95, MIN_LEAVES / Math.max(MIN_LEAVES, config.leafCount));
      const lentLeaves = Math.max(0, ctx.lentLeaves ?? 0);
      const targetCount = Math.max(MIN_LEAVES, config.leafCount * mass);
      const moundTargetCount = Math.max(MIN_LEAVES, targetCount - lentLeaves);
      smoothCount += (moundTargetCount - smoothCount) * (1 - Math.exp(-dt * 6.0));
      const moundMass = Math.max(minMass, smoothCount / Math.max(MIN_LEAVES, config.leafCount));
      const massScale = (0.48 + 0.56 * Math.sqrt(Math.max(0.02, moundMass))) * (1 + breath);
      lastMassScale = massScale;
      const effPileH = config.pileHeight * (1 + Math.sin(clock * 1.15 + 0.6) * 0.045 * idlePile);
      stepLeafPhysics(dt, massScale, effPileH, smoothCount);
      artPokeAmt = Math.max(0, artPokeAmt - dt * 2.5);

      const glideOpen = Math.max(0, Math.min(1.15, glideOpenSpring.x));
      const landSpill = Math.max(0, landSpillSpring.x);
      const takeoff = Math.max(0, takeoffSpring.x);
      const jumpVy = ctx.jumpVel ?? 0;
      const launchLift = ctx.isJumping ? Math.max(0, Math.min(1, (jumpVy - 1.8) / 3.7)) : 0;
      const diveArc = ctx.isJumping ? Math.max(0, Math.min(1, (2.6 - jumpVy) / 6.8)) : 0;
      const targetDive = ctx.isJumping
        ? (diveArc * config.jumpDive - launchLift * 0.22) * (1 - glideOpen * 0.75)
        : 0;
      jumpDiveAmt += (targetDive - jumpDiveAmt) * (1 - Math.exp(-dt * (ctx.isJumping ? 9.0 : 7.5)));
      const idleStir = Math.max(0, (idlePile - 0.72) / 0.28) * (1 - danceAmt) * Math.min(1.0, playful);

      updateWake(dt, ctx, hoverY, massScale, glideOpen);

      const aeroEnergy = Math.min(1.55, smoothSpdNorm * 0.85 + smoothBoost * 0.55 + glideOpen * 0.85 + gustEnv * 0.50 + danceAmt * 0.95 + (ctx.isJumping ? 0.30 : 0) + landSpill * 0.20);
      updateWindWisps(ctx, hoverY, massScale, glideOpen, aeroEnergy);
      updateBoostWindVfx(dt, ctx, massScale);

      const lu = leafMat.uniforms;
      lu.uSwirlPhase.value = swirlPhase;
      lu.uFlutterPhase.value = flutterPhase;
      lu.uAssemble.value = assembleProg;
      lu.uIdlePile.value = idlePile;
      lu.uPileHeight.value = config.pileHeight * (1 + Math.sin(clock * 1.15 + 0.6) * 0.045 * idlePile);
      lu.uPileStyleA.value = pileStyleA;
      lu.uPileStyleB.value = pileStyleB;
      lu.uPileStyleBlend.value = pileStyleBlend;
      lu.uIdleStir.value = idleStir;
      lu.uGust.value = gustEnv;
      lu.uGustDir.value.set(gustDirX, gustDirZ);
      lu.uActiveCount.value = smoothCount;
      lu.uLeafScale.value = config.leafScale;
      lu.uLeafSizeMin.value = config.leafSizeMin;
      lu.uLeafSizeMax.value = config.leafSizeMax;
      lu.uHollowness.value = config.hollowness;
      lu.uAmorphAmp.value = config.amorphAmp;
      lu.uSpeedNorm.value = smoothSpdNorm;
      lu.uVelXZ.value.set(smoothVx, smoothVz);
      lu.uTurnBank.value.set(bankX, bankZ);
      lu.uMassScale.value = massScale;
      lu.uSquash.value = Math.max(0.65, jumpStretchSpring.x);
      lu.uTakeoff.value = takeoff;
      lu.uJumpDive.value = jumpDiveAmt;
      lu.uGlideOpen.value = glideOpen;
      lu.uLandSpill.value = landSpill;
      lu.uDance.value = danceAmt;
      lu.uDancePhase.value = dancePhase;
      lu.uArtBuild.value = artBuild;
      lu.uArtRelease.value = artRelease;
      lu.uArtAmt.value = artAmt;
      lu.uArtPhase.value = artPhase;
      lu.uArtDir.value.set(Math.sin(artYaw), Math.cos(artYaw));
      lu.uArtCircleMode.value = artCircleMode;
      lu.uArtRingRot.value = artRingRot;
      lu.uArtAnimType.value = IDLE_ART_ANIM_TYPE[artShape] || 0;
      lu.uArtHoldTime.value = artHoldTime;
      lu.uArtHoldAmt.value = artHoldAmt;
      lu.uArtPokePos.value.set(artPokeX, artPokeY, artPokeZ);
      lu.uArtPokeAmt.value = artPokeAmt;
      lu.uBoost.value = smoothBoost;
      artSubShell.visible = artAmt > 0.001 && activeArtMicroCount > 0;
      lu.uBoostSpinPhase.value = boostSpinPhase;
      lu.uNightMix.value = ctx.nightMix;
      lu.uVariance.value = config.leafVariance;
      lu.uGlow.value = config.glow;
      lu.uWetness.value = Math.max(0, Math.min(1, ctx.wetness ?? 0));
      if (ctx.trunk) {
        lu.uTrunkPos.value.set(
          (ctx.trunk.x - group.position.x) * invWorldScale,
          (ctx.trunk.z - group.position.z) * invWorldScale,
          Math.max(0.08, (ctx.trunk.r ?? 0.16) * invWorldScale),
          1.0,
        );
      } else {
        lu.uTrunkPos.value.w = 0.0;
      }
      lu.uTrunkBump.value = Math.max(0, Math.min(1.5, ctx.trunkBump ?? 0));
      if (ctx.sunDir) {
        lu.uSunDir.value.copy(ctx.sunDir).normalize();
      }
      const coreX = THREE.MathUtils.lerp(wakeLocal[0].x, 0, idlePile);
      const coreYBase = THREE.MathUtils.lerp(wakeLocal[0].y + 0.04 * massScale, config.pileHeight * 0.40 * massScale, idlePile);
      const coreY = THREE.MathUtils.lerp(coreYBase, 0.72 * massScale, danceAmt);
      const coreZ = THREE.MathUtils.lerp(wakeLocal[0].z, 0, idlePile);
      lu.uCorePos.value.set(coreX, coreY, coreZ);
      const fireflyPulse = 0.88 + 0.12 * Math.sin(clock * 4.2) + 0.07 * Math.sin(clock * 7.7 + 1.3);
      lu.uLanternGlow.value = fireflyPulse * Math.min(1.6, config.glow);

      // Firefly swarm lantern inside Konoha's body + ambient motes
      const mu = moteMat.uniforms;
      mu.uTime.value = clock;
      mu.uMass.value = massScale;
      mu.uHoverY.value = hoverY;
      mu.uActive.value = Math.min(1, (0.35 + 0.55 * ctx.nightMix + moteBoost * 0.3 + glideOpen * 0.15) * Math.min(1.4, config.glow) * (0.35 + 0.65 * mass));
      mu.uGust.value = gustEnv;
      mu.uSpeedNorm.value = smoothSpdNorm;
      mu.uVelXZ.value.set(smoothVx, smoothVz);
      mu.uBoost.value = moteBoost;
      mu.uNight.value = ctx.nightMix;
      mu.uPx.value = 24 * worldScale * Math.min(2, window.devicePixelRatio || 1);
      motes.visible = !assembleHolding && assembleProg > 0.35;

      // Inner dark dome shadow bed (strictly when settled in pile)
      const innerAlpha = Math.max(0, Math.min(1, (idlePile - 0.42) / 0.45)) * (1 - Math.min(1, danceAmt * 1.4)) * (1 - Math.min(1, landSpill * 2.0));
      pileShadowMesh.visible = !assembleHolding && innerAlpha > 0.01 && assembleProg > 0.85 && hoverY < 0.08;
      if (pileShadowMesh.visible) {
        const sR = massScale * 0.78;
        const sH = (config.pileHeight / 0.48) * massScale * 0.65 * innerAlpha;
        pileShadowMesh.scale.set(sR, Math.max(0.001, sH), sR);
        pileShadowMat.uniforms.uAlpha.value = innerAlpha * 0.90 * Math.max(0.12, 1 - physCoreRatio * 0.92);
        pileShadowMat.uniforms.uNightMix.value = ctx.nightMix;
      }

      updateSprout(dt, ctx, massScale);

      if (ctx.trails) {
        ctx.trails.setDisturber?.(group.position.x, group.position.z, ctx.velX ?? 0, ctx.velZ ?? 0, rawSpdNorm);
        if (gustKick > 0) {
          ctx.trails.gust?.(group.position.x, group.position.z, gustDirX, gustDirZ, gustKick);
          gustKick = 0;
        }
      }

      // Jump: only kick up ground leaves if taking off close to the ground
      const canShedExtra = targetCount > MIN_LEAVES + 0.5;
      if (ctx.isJumping && !wasJumping && ctx.trails && canShedExtra && (hoverY < 0.26 || idlePile > 0.25)) {
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2 + Math.random() * 0.5;
          ctx.trails.spawnLeaf(
            group.position.x + Math.cos(ang) * 0.22,
            0.08 + Math.random() * 0.08,
            group.position.z + Math.sin(ang) * 0.22,
            Math.cos(ang) * 0.45 - Math.sin(ang) * 0.55,
            0.95 + Math.random() * 0.45,
            Math.sin(ang) * 0.45 + Math.cos(ang) * 0.55,
            shedColorHex(),
            sampleLeafScale(0.92),
          );
        }
      }
      wasJumping = !!ctx.isJumping;

      // Landing spill: leaves flow and scatter outward across the grass/water around impact
      if (ctx.justLanded && ctx.trails && canShedExtra) {
        const impact = Math.min(1.5, Math.max(0.35, ctx.landImpact ?? 0.75));
        if (ctx.trails.spawnLandingSpill) {
          ctx.trails.spawnLandingSpill(
            group.position.x,
            group.position.z,
            ctx.velX ?? 0,
            ctx.velZ ?? 0,
            impact,
            shedColorHex,
            () => sampleLeafScale(0.95),
          );
        } else {
          for (let k = 0; k < 7; k++) {
            const ang = (k / 7) * Math.PI * 2 + Math.random() * 0.8;
            ctx.trails.spawnLeaf(
              group.position.x + Math.cos(ang) * 0.25,
              0.16 + Math.random() * 0.14,
              group.position.z + Math.sin(ang) * 0.25,
              Math.cos(ang) * 1.25,
              0.45 + Math.random() * 0.35,
              Math.sin(ang) * 1.25,
              shedColorHex(),
              sampleLeafScale(0.95),
            );
          }
          ctx.trails.ripple?.(group.position.x, group.position.z, 0.9);
        }
      }

      // Shed botanical leaves along the curved wake while moving or gliding (down to MIN_LEAVES = 16)
      shedTimer -= dt;
      const allowShed = ctx.allowShed !== undefined ? !!ctx.allowShed : !ctx.nearTree;
      if (assembleProg > 0.75 && (rawSpdNorm > 0.14 || ctx.isGliding) && mass > minMass + 0.001 && allowShed && shedTimer <= 0) {
        const boostShedMul = 1.0 + 0.10 * smoothBoost;
        const rate = Math.max(0.2, config.shedRate) * boostShedMul;
        shedTimer = ((ctx.isRunning ? 0.095 : ctx.isGliding ? 0.13 : 0.17) / rate) * (0.55 + Math.random() * 0.95);
        const backX = -smoothVx;
        const backZ = -smoothVz;
        const wakeTail = wakeWorld[WAKE_COUNT - 1];
        const spawnX = THREE.MathUtils.lerp(group.position.x + backX * 0.22, wakeTail.x, 0.45) + (Math.random() - 0.5) * 0.30;
        const spawnY = Math.max(0.18, hoverY + ctx.jumpHeight + Math.random() * 0.36);
        const spawnZ = THREE.MathUtils.lerp(group.position.z + backZ * 0.22, wakeTail.z, 0.45) + (Math.random() - 0.5) * 0.30;
        const boostKick = 1.0 + smoothBoost * 0.35;
        ctx.trails.spawnLeaf(
          spawnX,
          spawnY,
          spawnZ,
          (ctx.velX ?? 0) * 0.22 + backX * 0.45 * boostKick + (Math.random() - 0.5) * 0.38,
          0.22 + Math.random() * 0.40,
          (ctx.velZ ?? 0) * 0.22 + backZ * 0.45 * boostKick + (Math.random() - 0.5) * 0.38,
          shedColorHex(),
          sampleLeafScale(0.95),
        );
      }

      // FIFO leaf lifecycle: oldest leaves shed first from front of queue; newly absorbed leaves enter back of queue & shed last
      absorbTimer -= dt;
      const maxCap = Math.min(MAX_LEAVES, Math.round(config.leafCount));
      const targetInt = Math.min(maxCap, Math.max(MIN_LEAVES, Math.round(targetCount)));
      let fifoChanged = false;
      let colorsChanged = false;
      while (activeOrder.length > targetInt) {
        const shedSlot = activeOrder.shift();
        lastShedSlot = shedSlot;
        freeSlots.push(shedSlot);
        fifoChanged = true;
      }
      const canPaintTree = !!(ctx.nearTree && ctx.allowAbsorb !== false && config.autoAbsorbColor);
      while (activeOrder.length < targetInt && freeSlots.length > 0) {
        const newSlot = freeSlots.shift();
        activeOrder.push(newSlot);
        if (canPaintTree) {
          paintLeafSlot(ctx.nearTree.paletteKey, newSlot);
          colorsChanged = true;
        }
        fifoChanged = true;
      }
      if (fifoChanged) syncFifoRanks();
      if (colorsChanged) {
        attrColL.needsUpdate = true;
        attrColM.needsUpdate = true;
        attrColS.needsUpdate = true;
        colorRevision++;
      }
      filledLeafTop = activeOrder.length;

      if (ctx.nearTree && ctx.allowAbsorb !== false) {
        const hasRoom = mass < 0.998 && smoothCount < maxCap - 0.5;
        if (hasRoom && absorbTimer <= 0) {
          absorbTimer = 0.085;
          const tree = ctx.nearTree;
          const pal = BASE_PALETTES[tree.paletteKey] || BASE_PALETTES.heartland;
          const startPos = new THREE.Vector3(
            tree.x + (Math.random() - 0.5) * 1.4,
            1.4 + Math.random() * 1.2,
            tree.z + (Math.random() - 0.5) * 1.4,
          );
          ctx.trails.spawnAbsorbLeaf(
            startPos,
            (out) => out.set(group.position.x, group.position.y + hoverY * 0.7, group.position.z),
            Math.random() < 0.45 ? pal.leafLightColor : pal.leafMidColor,
            sampleLeafScale(1.05),
          );
        }
      } else if (targetInt > filledLeafTop) {
        filledLeafTop = targetInt;
      }
    },
    reset() {
      triggerAssemble();
      smoothSprint = 0;
      smoothBoost = 0;
      boostSpinVel = 0;
      boostSpinPhase = 0;
      artState = 'idle';
      artAmt = 0;
      artBuild = 0;
      artRelease = 0;
      artRingRot = 0;
      artRingSpinVel = 0;
      jumpDiveAmt = 0;
      hoverSpring.x = config.hoverHeight * 0.45;
      hoverSpring.v = 0;
      takeoffSpring.x = 0;
      takeoffSpring.v = 0;
      glideOpenSpring.x = 0;
      glideOpenSpring.v = 0;
      landSpillSpring.x = 0;
      landSpillSpring.v = 0;
      jumpStretchSpring.x = 1;
      jumpStretchSpring.v = 0;
      snapWakeToCore(hoverSpring.x);
      clearLeafPhysics();
      shedTimer = 0;
      absorbTimer = 0;
    },
    snapAssembled() {
      assembleHolding = false;
      assembleProg = 1;
      assembleTime = ASSEMBLE_DUR;
      assembleToPile = false;
      danceTarget = 0;
      danceAmt = 0;
      danceLeft = 0;
      idlePile = 0;
      forcePile = false;
      smoothSprint = 0;
      smoothBoost = 0;
      boostSpinVel = 0;
      artState = 'idle';
      artAmt = 0;
      artBuild = 0;
      artRelease = 0;
      artRingRot = 0;
      artRingSpinVel = 0;
      jumpDiveAmt = 0;
      hoverSpring.x = config.hoverHeight * 0.55;
      hoverSpring.v = 0;
      clearLeafPhysics();
      snapWakeToCore(hoverSpring.x);
    },
    dispose() {
      baseLeafGeo.dispose();
      instGeo.dispose();
      leafMat.dispose();
      leafDepthMat.dispose();
      artSubGeo.dispose();
      artSubMat.dispose();
      artSubDepthMat.dispose();
      if (leafTex !== sharedLeafAtlasTex) leafTex.dispose();
      wispGeo.dispose();
      wispMat.dispose();
      streakGeo.dispose();
      streakMat.dispose();
      boostRingGeo.dispose();
      for (const r of boostRings) r.mat.dispose();
      pileShadowGeo.dispose();
      pileShadowMat.dispose();
      stemGeo.dispose();
      stemMat.dispose();
      sproutLeafGeo.dispose();
      for (const m of sproutLeafMats) m.dispose();
      moteGeo.dispose();
      moteMat.dispose();
    },
  };
}
