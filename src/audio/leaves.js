// Procedural WebAudio soundscape for Konoha (Floating Leaf-Spirit) & Watercolor Forest — v6 Per-Leaf Acoustic Engine
// Built on user-approved Audio Lab v5 tuning:
//   cruiseSparse: 0.82, eventIntensity: 0.48, swarmRichness: 1.0, leafToneHz: 5000,
//   waterBabbleVol: 0.85, waterDropVol: 0.90
// Upgrades in v6:
// - 48 Independent Per-Leaf Acoustic Agents (each leaf has its own size/pitch, 3D stereo ringAngle, timbre EQ,
//   refractory cooldown, trunk-parted state, and bush-entangled state)
// - Low Bush Foliage Interaction: even a tiny movement/turn inside a bush triggers a lush, shimmering flurry of
//   many tiny intersecting leaves; standing still inside a bush stays calm & sparse; stops only on exiting
// - Continuous Tree-Trunk Wrap + Re-Convergence: leaves continuously rustle while wrapped around a trunk,
//   and when pulling away from the trunk, all parted leaves rush back inward from wide stereo to center!
// - 100% pure liquid water ("roc rach" babble + "tong tong" droplets, zero noise "xoet")
import { mulberry32 } from '../core/rng.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const TWO_PI = Math.PI * 2;

const TUNING = {
  cruiseSparse: 0.82,
  eventIntensity: 0.48,
  swarmRichness: 1.0,
  leafToneHz: 5000,
  waterBabbleVol: 0.85,
  waterDropVol: 0.90,
};

function biquadCoeffs(type, f, q, sr) {
  const w0 = (2 * Math.PI * clamp(f, 30, sr * 0.44)) / sr;
  const cs = Math.cos(w0);
  const al = Math.sin(w0) / (2 * q);
  const a0 = 1 + al;
  let b0; let b1; let b2;
  if (type === 'lp') {
    b0 = (1 - cs) * 0.5; b1 = 1 - cs; b2 = b0;
  } else if (type === 'hp') {
    b0 = (1 + cs) * 0.5; b1 = -(1 + cs); b2 = b0;
  } else {
    b0 = al; b1 = 0; b2 = -al;
  }
  return [b0 / a0, b1 / a0, b2 / a0, (-2 * cs) / a0, (1 - al) / a0];
}

function applyBiquad(buf, c) {
  const [b0, b1, b2, a1, a2] = c;
  let z1 = 0; let z2 = 0;
  for (let i = 0; i < buf.length; i++) {
    const x = buf[i];
    const y = b0 * x + z1;
    z1 = b1 * x - a1 * y + z2;
    z2 = b2 * x - a2 * y;
    buf[i] = y;
  }
}

/** Pink-to-brown noise (-4.5 dB/oct natural botanical tilt). */
function fillPinkNoise(buf, rng) {
  let b0 = 0; let b1 = 0; let b2 = 0; let b3 = 0; let b4 = 0;
  for (let i = 0; i < buf.length; i++) {
    const w = rng() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.96900 * b2 + w * 0.1538520;
    b3 = 0.86650 * b3 + w * 0.3104856;
    b4 = 0.55000 * b4 + w * 0.5329522;
    buf[i] = (b0 + b1 + b2 + b3 + b4 + w * 0.08) * 0.18;
  }
}

function normalizeToBuffer(ctx, data, targetPeak = 0.84, fadeInMs = 8.0, fadeOutMs = 18.0) {
  const sr = ctx.sampleRate;
  const n = data.length;
  const fi = Math.min(n >> 2, Math.max(4, Math.floor(fadeInMs * 0.001 * sr)));
  const fo = Math.min(n >> 1, Math.max(8, Math.floor(fadeOutMs * 0.001 * sr)));
  for (let i = 0; i < fi; i++) {
    const u = i / fi;
    data[i] *= u * u * (3 - 2 * u);
  }
  for (let i = 0; i < fo; i++) {
    const u = i / fo;
    data[n - 1 - i] *= u * u * (3 - 2 * u);
  }
  data[n - 1] = 0;
  let peak = 1e-5;
  for (let i = 0; i < n; i++) {
    const a = Math.abs(data[i]);
    if (a > peak) peak = a;
  }
  const buffer = ctx.createBuffer(1, n, sr);
  const ch = buffer.getChannelData(0);
  const inv = targetPeak / peak;
  for (let i = 0; i < n; i++) ch[i] = data[i] * inv;
  return buffer;
}

/** Seamless stereo pink-tinted noise loop for wind, canopy, vortex & glide air. */
function makeStereoPinkLoop(ctx, seconds = 4.0) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * seconds);
  const buffer = ctx.createBuffer(2, len, sr);
  const rng = mulberry32(0x71e4f01);
  for (let ch = 0; ch < 2; ch++) {
    const d = buffer.getChannelData(ch);
    fillPinkNoise(d, rng);
    const fade = Math.min(2048, len >> 3);
    for (let i = 0; i < fade; i++) {
      const t = i / fade;
      d[i] = d[i] * t + d[len - fade + i] * (1 - t);
    }
  }
  return buffer;
}

/** 1. Flexible Leaf-Sheet Brush (58..114 ms, soft onset). */
function makeLeafSheetBrushBuffer(ctx, seed) {
  const rng = mulberry32(seed);
  const sr = ctx.sampleRate;
  const dur = 0.058 + rng() * 0.056;
  const n = Math.floor(dur * sr);
  const pink = new Float32Array(n);
  fillPinkNoise(pink, rng);

  const lobes = 2 + Math.floor(rng() * 2);
  const p1 = rng() * TWO_PI;
  const skew = 0.45 + rng() * 0.45;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const macro = Math.pow(u, skew) * Math.pow(1 - u, 1.35) * 3.4;
    const ripple = 0.62 + 0.38 * Math.sin(u * Math.PI * lobes * 2 + p1);
    pink[i] *= macro * ripple;
  }

  const lowBody = new Float32Array(pink);
  const midSlide = new Float32Array(pink);
  const edgeSheen = new Float32Array(pink);
  applyBiquad(lowBody, biquadCoeffs('bp', 620 + rng() * 340, 0.75, sr));
  applyBiquad(midSlide, biquadCoeffs('bp', 2150 + rng() * 1100, 0.80, sr));
  applyBiquad(edgeSheen, biquadCoeffs('bp', 4800 + rng() * 1700, 0.85, sr));

  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = lowBody[i] * 0.62 + midSlide[i] * 0.86 + edgeSheen[i] * 0.48;
  applyBiquad(out, biquadCoeffs('hp', 280, 0.7, sr));
  return normalizeToBuffer(ctx, out, 0.84, 10.0, 20.0);
}

/** 2. Small Individual Surrounding Leaf Flutter (28..68 ms, soft 5.5 ms onset). */
function makeSmallLeafFlutterBuffer(ctx, seed) {
  const rng = mulberry32(seed);
  const sr = ctx.sampleRate;
  const dur = 0.028 + rng() * 0.042;
  const n = Math.floor(dur * sr);
  const pink = new Float32Array(n);
  fillPinkNoise(pink, rng);

  const skew = 0.45 + rng() * 0.45;
  const wob = 1.5 + rng() * 2.0;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const env = Math.pow(u, skew) * Math.pow(1 - u, 1.25) * 3.1;
    pink[i] *= env * (0.68 + 0.32 * Math.sin(u * Math.PI * wob));
  }

  const mid = new Float32Array(pink);
  const hi = new Float32Array(pink);
  applyBiquad(mid, biquadCoeffs('bp', 1450 + rng() * 1450, 0.95, sr));
  applyBiquad(hi, biquadCoeffs('bp', 3800 + rng() * 2200, 1.0, sr));

  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = mid[i] * 0.80 + hi[i] * 0.62;
  applyBiquad(out, biquadCoeffs('hp', 420, 0.7, sr));
  return normalizeToBuffer(ctx, out, 0.84, 5.5, 12.0);
}

/**
 * 2B. Tiny Delicate Bush-Leaf Intersecting Brush (18..42 ms, soft 3.5 ms onset).
 * Airy, delicate high-detail tiny leaf/twig touches for dense low-bush micro-flurry ("nhieu am thoa nho").
 */
function makeBushTinyLeafBuffer(ctx, seed) {
  const rng = mulberry32(seed);
  const sr = ctx.sampleRate;
  const dur = 0.018 + rng() * 0.026;
  const n = Math.floor(dur * sr);
  const pink = new Float32Array(n);
  fillPinkNoise(pink, rng);

  const skew = 0.4 + rng() * 0.4;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    pink[i] *= Math.pow(u, skew) * Math.pow(1 - u, 1.3) * 3.2;
  }

  const m1 = new Float32Array(pink);
  const m2 = new Float32Array(pink);
  applyBiquad(m1, biquadCoeffs('bp', 1900 + rng() * 1600, 1.15, sr));
  applyBiquad(m2, biquadCoeffs('bp', 4300 + rng() * 2100, 1.15, sr));

  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = m1[i] * 0.78 + m2[i] * 0.68;
  applyBiquad(out, biquadCoeffs('hp', 620, 0.7, sr));
  return normalizeToBuffer(ctx, out, 0.82, 3.5, 8.5);
}

/** 3. Multi-Leaf Foliage Rustle Gesture (115..210 ms, undulating sheet friction + soft flexible crease folds). */
function makeFoliageRustleBuffer(ctx, seed) {
  const rng = mulberry32(seed);
  const sr = ctx.sampleRate;
  const dur = 0.115 + rng() * 0.095;
  const n = Math.floor(dur * sr);
  const pink = new Float32Array(n);
  fillPinkNoise(pink, rng);

  const segs = 7 + Math.floor(rng() * 6);
  const segLen = Math.ceil(n / segs);
  let v0 = 0.25 + rng() * 0.55;
  for (let s = 0, i = 0; s < segs; s++) {
    const v1 = 0.18 + Math.pow(rng(), 1.3) * 0.95;
    const end = Math.min(n, i + segLen);
    for (let j = 0; i < end; i++, j++) {
      const t = j / segLen;
      const sm = v0 + (v1 - v0) * t * t * (3 - 2 * t);
      const u = i / n;
      pink[i] *= sm * Math.pow(Math.sin(Math.PI * u), 0.95);
    }
    v0 = v1;
  }

  const folds = 3 + Math.floor(rng() * 3);
  for (let f = 0; f < folds; f++) {
    const center = Math.floor((0.12 + rng() * 0.74) * n);
    const halfW = Math.floor((0.006 + rng() * 0.010) * sr);
    const boost = 0.45 + rng() * 0.65;
    const a = Math.max(0, center - halfW);
    const b = Math.min(n, center + halfW);
    for (let i = a; i < b; i++) {
      const u = (i - a) / Math.max(1, b - a);
      pink[i] *= 1 + boost * Math.sin(Math.PI * u);
    }
  }

  const warm = new Float32Array(pink);
  const papery = new Float32Array(pink);
  const crisp = new Float32Array(pink);
  applyBiquad(warm, biquadCoeffs('bp', 720 + rng() * 380, 0.75, sr));
  applyBiquad(papery, biquadCoeffs('bp', 2200 + rng() * 1150, 0.78, sr));
  applyBiquad(crisp, biquadCoeffs('bp', 4900 + rng() * 1900, 0.85, sr));

  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = warm[i] * 0.58 + papery[i] * 0.88 + crisp[i] * 0.52;
  applyBiquad(out, biquadCoeffs('hp', 260, 0.7, sr));
  return normalizeToBuffer(ctx, out, 0.86, 12.0, 28.0);
}

/** 4. Soft Settling Leaf-Fold (85..155 ms, descending energy for Stop / Landing). */
function makeLeafSettleBuffer(ctx, seed) {
  const rng = mulberry32(seed);
  const sr = ctx.sampleRate;
  const dur = 0.085 + rng() * 0.070;
  const n = Math.floor(dur * sr);
  const pink = new Float32Array(n);
  fillPinkNoise(pink, rng);

  for (let i = 0; i < n; i++) {
    const u = i / n;
    const env = Math.pow(u, 0.45) * Math.exp(-u * 3.4) * 2.8;
    pink[i] *= env * (0.72 + 0.28 * Math.sin(u * Math.PI * 5));
  }

  const body = new Float32Array(pink);
  const sheen = new Float32Array(pink);
  applyBiquad(body, biquadCoeffs('bp', 1100 + rng() * 650, 0.82, sr));
  applyBiquad(sheen, biquadCoeffs('bp', 3400 + rng() * 1400, 0.85, sr));

  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = body[i] * 0.82 + sheen[i] * 0.54;
  applyBiquad(out, biquadCoeffs('hp', 280, 0.7, sr));
  return normalizeToBuffer(ctx, out, 0.84, 8.0, 24.0);
}

/** 5. Distant forest canopy gust wave. */
function makeCanopyWaveBuffer(ctx, seed) {
  const rng = mulberry32(seed);
  const sr = ctx.sampleRate;
  const dur = 0.36 + rng() * 0.28;
  const n = Math.floor(dur * sr);
  const raw = new Float32Array(n);
  fillPinkNoise(raw, rng);
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const env = Math.sin(Math.PI * u);
    raw[i] *= env * env;
  }
  applyBiquad(raw, biquadCoeffs('bp', 1450 + rng() * 850, 0.85, sr));
  applyBiquad(raw, biquadCoeffs('hp', 520, 0.7, sr));
  return normalizeToBuffer(ctx, raw, 0.78, 18.0, 32.0);
}

/** Build 48 independent per-leaf acoustic agents with unique physical & spectral traits. */
function buildLeafAgents(count = 48) {
  const rng = mulberry32(0x91e4a7);
  const agents = [];
  for (let i = 0; i < count; i++) {
    const size = 0.65 + rng() * 0.80; // 0.65 (small bright) .. 1.45 (large warm)
    agents.push({
      id: i,
      size,
      basePitch: lerp(1.36, 0.78, (size - 0.65) / 0.80),
      ringAngle: (i / count) * TWO_PI + (rng() - 0.5) * 0.25,
      radius: 0.24 + rng() * 0.76,
      tailPos: rng(),
      eqHz: 1100 + rng() * 3100,
      eqGain: (rng() * 2 - 1) * 3.8,
      cd: rng() * 0.12,
      parted: 0, // 0..1 when pushed aside by a tree trunk
      bushTangled: 0, // 0..1 when entangled in a low bush
    });
  }
  return agents;
}

export function createLeafAudio({ audio }) {
  let initialized = false;
  let disposed = false;
  let paused = false;
  let volume = 0.85;
  let ctx = null;
  let master = null;
  let loopBuf = null;
  let noiseSources = [];

  // Continuous beds
  let windLowFilter = null;
  let windLowGain = null;
  let windPan = null;
  let windHighFilter = null;
  let windHighGain = null;
  let canopyFilter = null;
  let canopyGain = null;
  let vortexFilter = null;
  let vortexGain = null;
  let vortexPan = null;
  let glideFilter = null;
  let glideGain = null;
  let leafBusLp = null;
  let leafBusGain = null;

  // Pre-baked pools
  let brushBufs = [];
  let smallLeafBufs = [];
  let bushTinyBufs = [];
  let rustleBufs = [];
  let settleBufs = [];
  let canopyBufs = [];

  // 48 Independent Per-Leaf Acoustic Agents
  const leafAgents = buildLeafAgents(48);
  let agentCursor = 0;

  // Runtime state & event detectors
  let clock = 0;
  let swirlPhase = 0;
  let vortexPhase = 0;
  let cruiseLeafTimer = 0.25;
  let vortexLeafTimer = 0.08;
  let absorbTimer = 0.1;
  let babbleTimer = 0;
  let dropTimer = 0.2;
  let canopyTimer = 0.7;
  let windSm = 0.32;
  let gustBoost = 0;

  let prevInWater = false;
  let turnCooldown = 0;
  let stopCooldown = 0;
  let kinWadeCooldown = 0;
  let artShiftCooldown = 0;
  let wasMoving = false;
  let recentMaxSpeed = 0;

  function initGraph(ac) {
    if (initialized || disposed) return;
    initialized = true;
    ctx = ac;

    master = ctx.createGain();
    master.gain.value = audio.muted ? 0 : 0.86;
    master.connect(ctx.destination);

    loopBuf = makeStereoPinkLoop(ctx, 4.0);
    const makeLoopSrc = (offset = 0) => {
      const src = ctx.createBufferSource();
      src.buffer = loopBuf;
      src.loop = true;
      src.start(0, offset % loopBuf.duration);
      noiseSources.push(src);
      return src;
    };

    // 1. Wind Low/Mid Swell
    const wSrc = makeLoopSrc(0.0);
    windLowFilter = ctx.createBiquadFilter();
    windLowFilter.type = 'bandpass';
    windLowFilter.frequency.value = 220;
    windLowFilter.Q.value = 2.4;
    windLowGain = ctx.createGain();
    windLowGain.gain.value = 0;
    windPan = ctx.createStereoPanner();
    wSrc.connect(windLowFilter).connect(windLowGain).connect(windPan).connect(master);

    // 2. Wind High Airy Shimmer (stronger gusts)
    const whSrc = makeLoopSrc(1.1);
    windHighFilter = ctx.createBiquadFilter();
    windHighFilter.type = 'bandpass';
    windHighFilter.frequency.value = 1200;
    windHighFilter.Q.value = 1.1;
    windHighGain = ctx.createGain();
    windHighGain.gain.value = 0;
    whSrc.connect(windHighFilter).connect(windHighGain).connect(master);

    // 3. Forest Canopy Rustling Bed
    const cSrc = makeLoopSrc(1.6);
    canopyFilter = ctx.createBiquadFilter();
    canopyFilter.type = 'bandpass';
    canopyFilter.frequency.value = 1700;
    canopyFilter.Q.value = 0.9;
    canopyGain = ctx.createGain();
    canopyGain.gain.value = 0;
    cSrc.connect(canopyFilter).connect(canopyGain).connect(master);

    // 4. Whirlwind / Dance Vortex Air Bed
    const vSrc = makeLoopSrc(2.2);
    vortexFilter = ctx.createBiquadFilter();
    vortexFilter.type = 'bandpass';
    vortexFilter.frequency.value = 540;
    vortexFilter.Q.value = 2.6;
    vortexGain = ctx.createGain();
    vortexGain.gain.value = 0;
    vortexPan = ctx.createStereoPanner();
    vSrc.connect(vortexFilter).connect(vortexGain).connect(vortexPan).connect(master);

    // 5. Airborne Glide Soft Stream
    const gSrc = makeLoopSrc(3.0);
    glideFilter = ctx.createBiquadFilter();
    glideFilter.type = 'bandpass';
    glideFilter.frequency.value = 840;
    glideFilter.Q.value = 1.9;
    glideGain = ctx.createGain();
    glideGain.gain.value = 0;
    gSrc.connect(glideFilter).connect(glideGain).connect(master);

    // Shared wetness-softening bus for all Konoha leaf sounds
    leafBusLp = ctx.createBiquadFilter();
    leafBusLp.type = 'lowpass';
    leafBusLp.frequency.value = TUNING.leafToneHz;
    leafBusLp.Q.value = 0.65;
    leafBusGain = ctx.createGain();
    leafBusGain.gain.value = 1.0;
    leafBusLp.connect(leafBusGain).connect(master);

    // Pre-bake pools
    brushBufs = Array.from({ length: 14 }, (_, i) => makeLeafSheetBrushBuffer(ctx, 0x10401 + i * 3187));
    smallLeafBufs = Array.from({ length: 18 }, (_, i) => makeSmallLeafFlutterBuffer(ctx, 0x22709 + i * 4723));
    bushTinyBufs = Array.from({ length: 20 }, (_, i) => makeBushTinyLeafBuffer(ctx, 0x41203 + i * 3889));
    rustleBufs = Array.from({ length: 12 }, (_, i) => makeFoliageRustleBuffer(ctx, 0x33907 + i * 4219));
    settleBufs = Array.from({ length: 10 }, (_, i) => makeLeafSettleBuffer(ctx, 0x55213 + i * 2971));
    canopyBufs = Array.from({ length: 6 }, (_, i) => makeCanopyWaveBuffer(ctx, 0x88421 + i * 6271));
  }

  /** Play an individual leaf's own unique voice (with its personal pitch, EQ resonance & 3D stereo pan). */
  function speakLeaf(agent, kind, gainVal, pitchMul = 1.0, panOverride = null, delay = 0) {
    if (!initialized || !ctx || ctx.state !== 'running' || audio.muted) return;
    const pool = kind === 'rustle' ? rustleBufs
      : kind === 'settle' ? settleBufs
        : kind === 'bushTiny' ? bushTinyBufs
          : kind === 'small' ? smallLeafBufs
            : brushBufs;
    if (!pool.length) return;
    const buf = pool[(agent.id + Math.floor(Math.random() * pool.length)) % pool.length];
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const pitch = agent.basePitch * pitchMul * (0.93 + Math.random() * 0.14);
    src.playbackRate.value = clamp(pitch, 0.62, 1.72);

    const eq = ctx.createBiquadFilter();
    eq.type = 'peaking';
    eq.frequency.value = agent.eqHz;
    eq.Q.value = 1.05;
    eq.gain.value = agent.eqGain;

    const g = ctx.createGain();
    g.gain.value = clamp(gainVal, 0.002, 0.72);

    const panVal = panOverride !== null
      ? panOverride
      : Math.sin(agent.ringAngle + swirlPhase) * agent.radius * 0.88;
    const p = ctx.createStereoPanner();
    p.pan.value = clamp(panVal, -0.94, 0.94);

    src.connect(eq).connect(g).connect(p).connect(leafBusLp);
    src.start(ctx.currentTime + Math.max(0, delay));
  }

  function nextAgent() {
    const a = leafAgents[agentCursor];
    agentCursor = (agentCursor + 1) % leafAgents.length;
    return a;
  }

  function playRawBuf(pool, gainVal, pitch = 1.0, pan = 0, delay = 0, spread = 0.2) {
    if (!initialized || !ctx || ctx.state !== 'running' || audio.muted || !pool.length) return;
    const buf = pool[Math.floor(Math.random() * pool.length)];
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = clamp(pitch * (1 - spread * 0.5 + Math.random() * spread), 0.6, 1.65);
    const g = ctx.createGain();
    g.gain.value = clamp(gainVal, 0.002, 0.65);
    const p = ctx.createStereoPanner();
    p.pan.value = clamp(pan, -0.9, 0.9);
    src.connect(g).connect(p).connect(master);
    src.start(ctx.currentTime + Math.max(0, delay));
  }

  /** Pure liquid Minnaert cavity / babble / droplet ping (ZERO noise!). */
  function playWaterPing(kind, gainVal, pan = 0, delay = 0) {
    if (!initialized || !ctx || ctx.state !== 'running' || audio.muted) return;
    const t0 = ctx.currentTime + Math.max(0, delay);
    let dur; let f0; let ratio; let atk;
    if (kind === 'plunge') {
      dur = 0.036 + Math.random() * 0.032;
      f0 = 240 + Math.random() * 250;
      ratio = 1.55 + Math.random() * 0.45;
      atk = 0.004;
    } else if (kind === 'drop') {
      dur = 0.042 + Math.random() * 0.042;
      f0 = 820 + Math.random() * 1300;
      ratio = 1.42 + Math.random() * 0.36;
      atk = 0.004;
    } else {
      dur = 0.020 + Math.random() * 0.024;
      f0 = 390 + Math.random() * 780;
      ratio = 1.24 + Math.random() * 0.28;
      atk = 0.003;
    }

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f0, t0);
    osc.frequency.exponentialRampToValueAtTime(f0 * ratio, t0 + dur);

    const g = ctx.createGain();
    const peak = clamp(gainVal, 0.002, 0.24);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    const p = ctx.createStereoPanner();
    p.pan.value = clamp(pan, -0.85, 0.85);
    osc.connect(g).connect(p).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.008);
  }

  function playAirSweep(gainVal, fStart, fEnd, dur = 0.22, panStart = 0, panEnd = 0, q = 1.8) {
    if (!initialized || !ctx || ctx.state !== 'running' || audio.muted || !loopBuf) return;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = loopBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = q;
    bp.frequency.setValueAtTime(fStart, t0);
    bp.frequency.exponentialRampToValueAtTime(fEnd, t0 + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(clamp(gainVal, 0.005, 0.35), t0 + dur * 0.32);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    const p = ctx.createStereoPanner();
    p.pan.setValueAtTime(clamp(panStart, -0.85, 0.85), t0);
    p.pan.linearRampToValueAtTime(clamp(panEnd, -0.85, 0.85), t0 + dur);

    src.connect(bp).connect(g).connect(p).connect(master);
    src.start(t0, Math.random() * 2.5, dur + 0.02);
  }

  /** Spawns a 3D stereo cloud using distinct individual leaf agents. */
  function spawnPerLeafCloud({
    count = 12,
    span = 0.24,
    startDelay = 0.0,
    baseGain = 0.075,
    scale = 1.0,
    kind = 'small',
    panFn = null,
    pitchFn = () => 1.0,
    envFn = (u) => Math.sin(Math.PI * clamp(u, 0.08, 0.92)),
    curve = 1.0,
  }) {
    const n = Math.max(2, Math.round(count * TUNING.swarmRichness));
    const k = TUNING.eventIntensity * scale;
    for (let i = 0; i < n; i++) {
      const agent = nextAgent();
      const u = n > 1 ? i / (n - 1) : 0.5;
      const t = startDelay + Math.pow(u, curve) * span + (Math.random() - 0.5) * (span / n) * 0.7;
      const depth = 0.35 + Math.pow(Math.random(), 1.2) * 0.85;
      const g = baseGain * depth * envFn(u) * k;
      const useKind = kind === 'mixed' ? (Math.random() < 0.75 ? 'small' : 'brush') : kind;
      const pan = panFn ? panFn(u, i, agent) : null;
      speakLeaf(agent, useKind, g, pitchFn(u, i, agent), pan, Math.max(0, t));
    }
  }

  function triggerTurn(dir, scale = 1.0) {
    const k = TUNING.eventIntensity * scale;
    const sign = dir || (Math.random() < 0.5 ? 1 : -1);
    speakLeaf(nextAgent(), 'rustle', 0.20 * k, 1.04, -sign * 0.42, 0.0);
    speakLeaf(nextAgent(), 'rustle', 0.17 * k, 0.96, sign * 0.34, 0.052);
    spawnPerLeafCloud({
      count: 14,
      span: 0.24,
      startDelay: 0.004,
      baseGain: 0.082,
      scale,
      kind: 'mixed',
      panFn: (u) => lerp(-sign * 0.78, sign * 0.85, u) + (Math.random() - 0.5) * 0.36,
      pitchFn: (u) => lerp(1.10, 0.88, u),
      envFn: (u) => 1.0 - u * 0.58,
      curve: 0.9,
    });
  }

  function triggerStop(scale = 1.0) {
    const k = TUNING.eventIntensity * scale;
    speakLeaf(nextAgent(), 'rustle', 0.16 * k, 0.98, -0.18, 0.0);
    speakLeaf(nextAgent(), 'settle', 0.14 * k, 0.90, 0.24, 0.072);
    spawnPerLeafCloud({
      count: 16,
      span: 0.40,
      startDelay: 0.012,
      baseGain: 0.074,
      scale,
      kind: 'mixed',
      panFn: (u) => (Math.random() * 2 - 1) * lerp(0.45, 0.92, u),
      pitchFn: (u) => lerp(1.06, 0.78, u),
      envFn: (u) => Math.pow(1 - u, 1.15) * 0.95 + 0.12,
      curve: 1.35,
    });
  }

  /** Tree trunk entry: mark outer/front leaves as parted & scatter them wide left/right. */
  function triggerTrunkEnter(scale = 1.0) {
    const k = TUNING.eventIntensity * scale;
    for (let i = 0; i < leafAgents.length; i++) {
      const a = leafAgents[i];
      if (a.radius > 0.38) a.parted = Math.min(1, 0.55 + Math.random() * 0.45);
    }
    speakLeaf(nextAgent(), 'rustle', 0.22 * k, 1.06, -0.58, 0.0);
    speakLeaf(nextAgent(), 'rustle', 0.21 * k, 0.96, 0.58, 0.016);
    spawnPerLeafCloud({
      count: 16,
      span: 0.26,
      startDelay: 0.005,
      baseGain: 0.086,
      scale,
      kind: 'mixed',
      panFn: (u, i) => (i % 2 === 0 ? -1 : 1) * (lerp(0.28, 0.92, u) + (Math.random() - 0.5) * 0.22),
      pitchFn: () => 0.95 + Math.random() * 0.22,
      envFn: (u) => 1.0 - u * 0.62,
      curve: 0.85,
    });
  }

  /** Tree trunk exit ("các lá dồn trở lại"): parted leaves rush back inward from wide stereo to center! */
  function triggerTrunkReconverge(scale = 1.0) {
    const k = TUNING.eventIntensity * scale;
    const parted = [];
    for (let i = 0; i < leafAgents.length; i++) {
      const a = leafAgents[i];
      if (a.parted > 0.12) {
        parted.push(a);
        a.parted = 0;
      }
    }
    const n = Math.min(16, Math.max(10, parted.length));
    speakLeaf(nextAgent(), 'settle', 0.17 * k, 1.02, -0.25, 0.04);
    speakLeaf(nextAgent(), 'settle', 0.16 * k, 0.96, 0.25, 0.07);
    for (let i = 0; i < n; i++) {
      const agent = parted[i] || nextAgent();
      const u = n > 1 ? i / (n - 1) : 0.5;
      const lr = i % 2 === 0 ? -1 : 1;
      // Wide stereo -> collapsing smoothly toward center (0.0) as leaves reunite!
      const pan = lr * lerp(0.84, 0.06, u) + (Math.random() - 0.5) * 0.16;
      const delay = Math.pow(u, 0.85) * 0.26 + Math.random() * 0.015;
      const g = (0.055 + 0.065 * Math.sin(u * Math.PI * 0.85)) * k;
      speakLeaf(agent, i > n * 0.65 ? 'brush' : 'small', g, lerp(0.92, 1.14, u), pan, delay);
    }
  }

  /** Low bush enter/exit delicate flurries. */
  function triggerBushEnter(scale = 1.0) {
    spawnPerLeafCloud({
      count: 14,
      span: 0.22,
      startDelay: 0.0,
      baseGain: 0.088,
      scale,
      kind: 'bushTiny',
      panFn: () => (Math.random() * 2 - 1) * 0.90,
      pitchFn: () => 0.95 + Math.random() * 0.35,
      envFn: (u) => 1.0 - u * 0.45,
      curve: 0.85,
    });
  }

  function triggerBushExit(scale = 1.0) {
    spawnPerLeafCloud({
      count: 10,
      span: 0.20,
      startDelay: 0.0,
      baseGain: 0.072,
      scale,
      kind: 'bushTiny',
      panFn: (u, i) => (i % 2 === 0 ? -1 : 1) * lerp(0.35, 0.92, u),
      pitchFn: () => 0.92 + Math.random() * 0.32,
      envFn: (u) => 1.0 - u * 0.65,
      curve: 1.1,
    });
  }

  function triggerTransform(scale = 1.0) {
    const k = TUNING.eventIntensity * scale;
    playAirSweep(0.085 * k, 240, 1180, 0.66, -0.4, 0.05, 2.1);
    for (let i = 0; i < 4; i++) {
      const u = i / 3;
      speakLeaf(nextAgent(), 'rustle', (0.09 + 0.10 * Math.sin(u * Math.PI * 0.85)) * k, lerp(0.86, 1.22, u), (1 - u) * 0.75 * (i % 2 === 0 ? -1 : 1), u * 0.50);
    }
    spawnPerLeafCloud({
      count: 18,
      span: 0.60,
      startDelay: 0.01,
      baseGain: 0.075,
      scale,
      kind: 'mixed',
      panFn: (u, i) => (i % 2 === 0 ? -1 : 1) * (1 - u * 0.85) * (0.45 + Math.random() * 0.5),
      pitchFn: (u) => lerp(0.84, 1.28, u),
      envFn: (u) => 0.45 + 0.75 * Math.sin(u * Math.PI * 0.85),
      curve: 0.8,
    });
  }

  function triggerWhirlwindBurst(scale = 1.0) {
    const k = TUNING.eventIntensity * scale;
    playAirSweep(0.10 * k, 280, 1040, 0.45, -0.65, 0.65, 2.3);
    playAirSweep(0.08 * k, 900, 380, 0.52, 0.65, -0.55, 2.0);
    for (let i = 0; i < 4; i++) {
      const u = i / 3;
      speakLeaf(nextAgent(), 'rustle', 0.15 * k, 0.94 + 0.22 * Math.sin(Math.PI * u), Math.sin(u * Math.PI * 2.5) * 0.75, u * 0.44);
    }
    spawnPerLeafCloud({
      count: 18,
      span: 0.56,
      startDelay: 0.01,
      baseGain: 0.078,
      scale,
      kind: 'mixed',
      panFn: (u) => Math.sin(u * Math.PI * 3.2) * 0.84 + (Math.random() - 0.5) * 0.25,
      pitchFn: (u) => 0.90 + 0.28 * Math.sin(Math.PI * u),
      envFn: (u) => 0.4 + 0.7 * Math.sin(Math.PI * u),
      curve: 1.0,
    });
  }

  function triggerAbsorb(scale = 1.0) {
    const side = Math.random() < 0.5 ? -0.82 : 0.82;
    spawnPerLeafCloud({
      count: 9,
      span: 0.42,
      startDelay: 0.0,
      baseGain: 0.062,
      scale,
      kind: 'small',
      panFn: (u) => lerp(side, 0, u) + (Math.random() - 0.5) * 0.26,
      pitchFn: (u) => lerp(0.96, 1.28, u),
      envFn: (u) => 0.45 + 0.65 * Math.sin(Math.PI * u),
      curve: 1.0,
    });
  }

  function triggerJump(scale = 1.0) {
    const k = TUNING.eventIntensity * scale;
    playAirSweep(0.085 * k, 260, 1150, 0.22, 0, 0, 1.7);
    speakLeaf(nextAgent(), 'rustle', 0.17 * k, 1.10, -0.20, 0.0);
    spawnPerLeafCloud({
      count: 11,
      span: 0.22,
      startDelay: 0.008,
      baseGain: 0.072,
      scale,
      kind: 'mixed',
      panFn: (u) => Math.sin(u * Math.PI * 1.8) * 0.65 + (Math.random() - 0.5) * 0.28,
      pitchFn: (u) => lerp(0.94, 1.30, u),
      envFn: (u) => 1.0 - u * 0.55,
      curve: 0.9,
    });
  }

  function triggerLand(scale = 1.0, inWater = false) {
    if (inWater) {
      triggerWaterSplash(0.9 + scale * 0.45);
      return;
    }
    const k = TUNING.eventIntensity * scale;
    speakLeaf(nextAgent(), 'settle', 0.18 * k, 0.92, -0.22, 0.0);
    speakLeaf(nextAgent(), 'settle', 0.15 * k, 0.86, 0.26, 0.042);
    spawnPerLeafCloud({
      count: 14,
      span: 0.30,
      startDelay: 0.01,
      baseGain: 0.074,
      scale,
      kind: 'mixed',
      panFn: (u, i) => (i % 2 === 0 ? -1 : 1) * lerp(0.22, 0.88, u) + (Math.random() - 0.5) * 0.22,
      pitchFn: (u) => lerp(1.04, 0.78, u),
      envFn: (u) => 1.0 - u * 0.65,
      curve: 1.15,
    });
  }

  function triggerKinSpawn(scale = 0.9) {
    const k = TUNING.eventIntensity * scale;
    speakLeaf(nextAgent(), 'rustle', 0.11 * k, 1.08, (Math.random() * 2 - 1) * 0.35, 0.02);
    spawnPerLeafCloud({
      count: 10,
      span: 0.48,
      startDelay: 0.01,
      baseGain: 0.056,
      scale,
      kind: 'small',
      panFn: (u, i) => (i % 2 === 0 ? -1 : 1) * lerp(0.14, 0.78, u),
      pitchFn: (u) => lerp(0.98, 1.32, u),
      envFn: (u) => 0.4 + 0.6 * Math.sin(Math.PI * u),
      curve: 0.9,
    });
  }

  function triggerKinDissolve(scale = 0.9) {
    const k = TUNING.eventIntensity * scale;
    speakLeaf(nextAgent(), 'settle', 0.12 * k, 0.96, 0.0, 0.08);
    spawnPerLeafCloud({
      count: 10,
      span: 0.42,
      startDelay: 0.01,
      baseGain: 0.054,
      scale,
      kind: 'small',
      panFn: (u, i) => (i % 2 === 0 ? -1 : 1) * lerp(0.76, 0.08, u),
      pitchFn: (u) => lerp(1.22, 0.92, u),
      envFn: (u) => 0.45 + 0.6 * Math.sin(Math.PI * u),
      curve: 1.05,
    });
  }

  function triggerMoundWade(intensity = 0.6) {
    const k = TUNING.eventIntensity * clamp(intensity, 0.25, 1.1);
    speakLeaf(nextAgent(), 'brush', 0.08 * k, 0.94, (Math.random() * 2 - 1) * 0.35, 0.0);
    spawnPerLeafCloud({
      count: 5,
      span: 0.16,
      startDelay: 0.005,
      baseGain: 0.048,
      scale: clamp(intensity, 0.3, 1.0),
      kind: 'mixed',
      panFn: () => (Math.random() * 2 - 1) * 0.5,
      pitchFn: () => 0.90 + Math.random() * 0.25,
      envFn: (u) => 1.0 - u * 0.55,
      curve: 0.9,
    });
  }

  function triggerKinHop(scale = 0.65) {
    spawnPerLeafCloud({
      count: 4,
      span: 0.14,
      startDelay: 0.0,
      baseGain: 0.048,
      scale,
      kind: 'small',
      panFn: () => (Math.random() * 2 - 1) * 0.35,
      pitchFn: (u) => lerp(1.12, 1.38, u),
      envFn: (u) => 1.0 - u * 0.6,
      curve: 0.85,
    });
  }

  function triggerArtShift(scale = 0.85) {
    spawnPerLeafCloud({
      count: 9,
      span: 0.36,
      startDelay: 0.0,
      baseGain: 0.052,
      scale,
      kind: 'small',
      panFn: (u) => Math.sin(u * Math.PI * 2.0) * 0.62,
      pitchFn: (u) => lerp(0.96, 1.28, u),
      envFn: (u) => 0.4 + 0.7 * Math.sin(Math.PI * u),
      curve: 0.95,
    });
  }

  function triggerWaterSplash(intensity = 1.0) {
    const k = clamp(intensity, 0.4, 1.4);
    const bv = TUNING.waterBabbleVol;
    const dv = TUNING.waterDropVol;
    for (let i = 0; i < 3; i++) {
      playWaterPing('plunge', (0.075 - i * 0.015) * k * bv, (Math.random() - 0.5) * 0.36, i * 0.018 + Math.random() * 0.01);
    }
    const bCount = 6 + Math.floor(k * 3);
    for (let i = 0; i < bCount; i++) {
      playWaterPing('babble', (0.048 + Math.random() * 0.038) * k * bv, (Math.random() * 2 - 1) * 0.65, 0.012 + i * 0.022 + Math.random() * 0.015);
    }
    for (let i = 0; i < 4; i++) {
      playWaterPing('drop', (0.042 + Math.random() * 0.032) * k * dv, (Math.random() * 2 - 1) * 0.58, 0.075 + i * 0.062 + Math.random() * 0.032);
    }
  }

  function update(dt, state) {
    if (disposed || !(dt > 0)) return;
    const ac = audio && audio.context;
    if (!ac) return;
    if (!initialized) initGraph(ac);
    if (!initialized || !ctx) return;

    const stepDt = Math.min(dt, 0.08);
    clock += stepDt;
    const now = ctx.currentTime;
    const mv = audio.masterVolume !== undefined ? audio.masterVolume : 1;
    const muted = !!audio.muted || paused || volume <= 0.001 || mv <= 0.001 || ctx.state !== 'running';
    master.gain.setTargetAtTime(muted ? 0 : 0.86 * volume * mv, now, 0.04);
    if (muted) return;

    const s = state || {};
    const speed = s.speed ?? 0;
    const walkRef = Math.max(0.2, s.walkSpeed ?? 1.15);
    const runRef = Math.max(walkRef + 0.1, s.runSpeed ?? 2.07);
    const speedNorm = clamp(speed / runRef, 0, 1.25);
    const leafRatio = clamp(s.resource ?? 1.0, 0.05, 1.0);
    const leafMass = 0.42 + 0.58 * leafRatio;
    const wetness = clamp(s.wetness ?? 0, 0, 1);
    const inWater = !!s.inWater;
    const isJumping = !!s.isJumping;
    const isGliding = !!s.isGliding;
    const danceAmt = clamp(s.danceAmt ?? 0, 0, 1);
    const yawRate = s.yawRate ?? 0;
    const touchingTrunk = !!s.touchingTrunk;
    const inBush = !!s.inBush;
    const bushOverlap = clamp(s.bushOverlap ?? 0, 0, 1);
    const baseWind = clamp(s.windStrength ?? 1.0, 0, 2.5);
    const forestDensity = clamp(s.forestDensity ?? 0.45, 0, 1);

    swirlPhase += stepDt * (1.8 + speedNorm * 5.2 + Math.abs(yawRate) * 1.6);

    if (s.gustTriggered) gustBoost = Math.max(gustBoost, 0.9);
    gustBoost = Math.max(0, gustBoost - stepDt * 0.55);

    // ---- 1. Organic Varying Forest Wind & Canopy ----
    const w1 = 0.5 + 0.5 * Math.sin(clock * 0.28 + 0.5);
    const w2 = 0.5 + 0.5 * Math.sin(clock * 0.63 + 2.0);
    const w3 = 0.5 + 0.5 * Math.sin(clock * 0.13 + 4.2);
    const rawW = clamp((w1 * 0.45 + w2 * 0.30 + w3 * 0.25) * baseWind * 0.58 + gustBoost * 0.65, 0, 1.3);
    windSm += (clamp(rawW, 0, 1) - windSm) * (1 - Math.exp(-stepDt * 1.4));

    windLowFilter.frequency.setTargetAtTime(lerp(150, 480, windSm), now, 0.08);
    windLowFilter.Q.setTargetAtTime(lerp(1.6, 3.8, windSm), now, 0.08);
    windLowGain.gain.setTargetAtTime(0.01 + Math.pow(windSm, 1.5) * 0.115, now, 0.08);
    windPan.pan.setTargetAtTime(Math.sin(clock * 0.32) * 0.5 * windSm, now, 0.12);

    windHighFilter.frequency.setTargetAtTime(lerp(950, 2100, windSm), now, 0.08);
    windHighGain.gain.setTargetAtTime(Math.pow(Math.max(0, windSm - 0.32), 1.8) * 0.042, now, 0.10);

    const canopyE = forestDensity * (0.12 + Math.pow(windSm, 1.35) * 0.88);
    canopyFilter.frequency.setTargetAtTime(lerp(1350, 2650, windSm), now, 0.08);
    canopyGain.gain.setTargetAtTime(canopyE * 0.095, now, 0.08);

    canopyTimer -= stepDt;
    if (canopyTimer <= 0 && forestDensity > 0.12 && windSm > 0.22) {
      playRawBuf(canopyBufs, (0.025 + 0.085 * windSm) * forestDensity, 1.0, (Math.random() * 2 - 1) * 0.82, 0, 0.28);
      canopyTimer = lerp(1.5, 0.38, windSm) * (0.65 + Math.random() * 0.7);
    }

    // ---- 2. Konoha Leaf Bus Tone (wetness softens brightness) ----
    leafBusLp.frequency.setTargetAtTime(lerp(TUNING.leafToneHz, 2400, wetness), now, 0.06);
    leafBusGain.gain.setTargetAtTime(lerp(1.0, 0.72, wetness), now, 0.06);

    // ---- 3. Independent Per-Leaf Continuous Physics (Low Bush & Tree-Trunk Wrap!) ----
    // Per-frame voice budget keeps CPU ultra-light while letting 48 leaves speak independently in 3D stereo
    let frameLeafVoices = 0;
    const maxFrameLeafVoices = 6;
    const microMotion = clamp(speed * 2.4 + Math.abs(yawRate) * 0.7, 0, 1.5);
    const activeCount = Math.max(8, Math.round(leafAgents.length * leafRatio));

    for (let i = 0; i < activeCount; i++) {
      const a = leafAgents[i];
      if (a.cd > 0) a.cd -= stepDt;

      // 3A. Low Bush Foliage: tiny movement -> dense twinkling flurry of many small leaves; standing still -> gentle & sparse; stops only on exit!
      if (inBush) {
        a.bushTangled = Math.min(1, a.bushTangled + stepDt * 3.5);
        if (a.cd <= 0 && frameLeafVoices < maxFrameLeafVoices) {
          const isMovingSlightly = microMotion > 0.06;
          // Moving even a tiny bit inside a bush triggers rich continuous micro-collisions across many leaves
          const probPerSec = isMovingSlightly
            ? lerp(1.6, 5.2, Math.min(1, microMotion)) * (0.45 + 0.55 * bushOverlap)
            : (0.08 + 0.14 * windSm) * (0.4 + 0.6 * bushOverlap);
          if (Math.random() < probPerSec * stepDt) {
            const g = (isMovingSlightly
              ? (0.036 + 0.068 * Math.min(1, microMotion)) * (0.55 + 0.45 * bushOverlap)
              : (0.016 + 0.022 * bushOverlap)) * TUNING.eventIntensity;
            const kind = Math.random() < 0.78 ? 'bushTiny' : 'small';
            const offset = Math.random() * stepDt;
            speakLeaf(a, kind, g, 0.96 + Math.random() * 0.24, null, offset);
            a.cd = isMovingSlightly ? (0.055 + Math.random() * 0.09) : (0.28 + Math.random() * 0.45);
            frameLeafVoices++;
          }
        }
      } else if (a.bushTangled > 0) {
        a.bushTangled = Math.max(0, a.bushTangled - stepDt * 4.5);
      }

      // 3B. Continuous Tree-Trunk Wrap: while still touching a trunk, individual parted leaves continuously rustle & rub!
      if (touchingTrunk) {
        a.parted = Math.min(1, a.parted + stepDt * 3.0);
        if (a.cd <= 0 && frameLeafVoices < maxFrameLeafVoices) {
          const isStirring = microMotion > 0.07;
          const probPerSec = isStirring
            ? lerp(0.85, 2.8, Math.min(1, microMotion))
            : (0.07 + 0.12 * windSm);
          if (Math.random() < probPerSec * stepDt) {
            const g = (isStirring
              ? (0.042 + 0.064 * Math.min(1, microMotion))
              : 0.022) * TUNING.eventIntensity;
            const sideSign = Math.sin(a.ringAngle + swirlPhase) >= 0 ? 1 : -1;
            const pan = sideSign * (0.35 + a.radius * 0.52);
            speakLeaf(a, Math.random() < 0.65 ? 'small' : 'brush', g, 0.94 + Math.random() * 0.18, pan, Math.random() * stepDt);
            a.cd = isStirring ? (0.075 + Math.random() * 0.11) : (0.32 + Math.random() * 0.45);
            frameLeafVoices++;
          }
        }
      }
    }

    // ---- 4. Steady Floating Movement (ZERO footsteps; sparse organic mini-clusters of tail & neighboring leaves) ----
    const isWhirlwind = danceAmt > 0.15;
    cruiseLeafTimer -= stepDt;
    if (!isWhirlwind && speedNorm > 0.06 && cruiseLeafTimer <= 0) {
      const meanRateHz = lerp(0.8, 3.0, clamp(speedNorm, 0, 1)) * TUNING.cruiseSparse * (inWater ? 0.5 : 1.0);
      const uRand = Math.max(0.08, Math.random());
      cruiseLeafTimer = clamp((-Math.log(uRand) / Math.max(0.25, meanRateHz)), 0.12, 1.55);

      const vol = (0.042 + 0.075 * Math.min(1, speedNorm)) * TUNING.eventIntensity * leafMass * (inWater ? 0.5 : 1.0);
      const lead = nextAgent();
      const basePan = (Math.random() * 2 - 1) * 0.52;
      speakLeaf(lead, Math.random() < 0.25 ? 'rustle' : 'brush', vol * (0.75 + Math.random() * 0.45), 1.0, basePan, 0);
      const extras = 2 + Math.floor(Math.random() * 2);
      for (let e = 0; e < extras; e++) {
        speakLeaf(nextAgent(), 'small', vol * (0.35 + Math.random() * 0.35), 1.0, basePan + (Math.random() - 0.5) * 0.6, 0.015 + e * 0.028 + Math.random() * 0.025);
      }
    }

    // ---- 5. Continuous Dance / Whirlwind Vortex & Glide Stream ----
    vortexPhase += stepDt * (isWhirlwind ? 6.8 : 2.0);
    vortexFilter.frequency.setTargetAtTime(520 + Math.sin(vortexPhase * 0.5) * 180, now, 0.05);
    vortexGain.gain.setTargetAtTime(danceAmt * 0.07 * TUNING.eventIntensity * leafMass, now, 0.07);
    vortexPan.pan.setTargetAtTime(Math.sin(vortexPhase) * 0.72, now, 0.04);

    if (isWhirlwind) {
      vortexLeafTimer -= stepDt;
      if (vortexLeafTimer <= 0) {
        vortexLeafTimer = 0.075 + Math.random() * 0.075;
        const pan = Math.sin(vortexPhase + (Math.random() - 0.5) * 0.5) * 0.80;
        speakLeaf(nextAgent(), 'rustle', (0.085 + Math.random() * 0.065) * TUNING.eventIntensity * danceAmt * leafMass, 1.0, pan, 0);
        for (let e = 0; e < 3; e++) {
          const ep = Math.sin(vortexPhase + (e + 1) * 1.4 + Math.random() * 0.4) * 0.88;
          speakLeaf(nextAgent(), 'small', (0.038 + Math.random() * 0.045) * TUNING.eventIntensity * danceAmt * leafMass, 1.0, ep, e * 0.022);
        }
      }
    }

    glideFilter.frequency.setTargetAtTime(lerp(720, 1220, clamp(speedNorm, 0, 1)), now, 0.08);
    glideGain.gain.setTargetAtTime(isGliding ? 0.044 * Math.max(0.4, TUNING.eventIntensity) * leafMass : 0, now, 0.07);

    // ---- 6. Auto-Detected Sharp Turn & Sudden Stop Events ----
    if (turnCooldown > 0) turnCooldown -= stepDt;
    if (stopCooldown > 0) stopCooldown -= stepDt;
    if (kinWadeCooldown > 0) kinWadeCooldown -= stepDt;
    if (artShiftCooldown > 0) artShiftCooldown -= stepDt;

    if (Math.abs(yawRate) > 2.35 && speedNorm > 0.22 && turnCooldown <= 0) {
      triggerTurn(Math.sign(yawRate), clamp(Math.abs(yawRate) / 4.5, 0.55, 1.15) * leafMass);
      turnCooldown = 0.28;
    }

    if (speedNorm > recentMaxSpeed) recentMaxSpeed = speedNorm;
    else recentMaxSpeed = Math.max(speedNorm, recentMaxSpeed - stepDt * 1.6);

    if (speedNorm > 0.28) {
      wasMoving = true;
    } else if (wasMoving && speedNorm < 0.08 && !isJumping && stopCooldown <= 0) {
      triggerStop(clamp(recentMaxSpeed, 0.5, 1.15) * leafMass);
      wasMoving = false;
      stopCooldown = 0.45;
    }

    // ---- 7. Pure Liquid Water ("Roc Rach" Babble + "Tong Tong" Droplets — ZERO noise!) ----
    const justEnteredWater = inWater && !prevInWater;
    prevInWater = inWater;
    if (justEnteredWater) {
      triggerWaterSplash(0.65 + speedNorm * 0.55);
    }

    const waterActive = inWater && !isGliding;
    const wadeSpeed = waterActive ? clamp(speedNorm, 0, 1.2) : 0;

    babbleTimer -= stepDt;
    if (waterActive && babbleTimer <= 0) {
      const bRate = wadeSpeed > 0.06 ? lerp(5.5, 15.0, clamp(wadeSpeed, 0, 1)) : 2.0;
      babbleTimer = (1 / bRate) * (0.45 + Math.random() * 0.95);
      const bGain = (wadeSpeed > 0.06 ? (0.024 + 0.044 * Math.min(1, wadeSpeed)) : 0.015) * TUNING.waterBabbleVol;
      playWaterPing('babble', bGain, (Math.random() * 2 - 1) * 0.65, 0);
      if (wadeSpeed > 0.2 && Math.random() < 0.48) {
        playWaterPing('babble', bGain * 0.72, (Math.random() * 2 - 1) * 0.65, 0.018 + Math.random() * 0.026);
      }
    }

    dropTimer -= stepDt;
    if (waterActive && dropTimer <= 0) {
      const dRate = wadeSpeed > 0.06 ? lerp(1.4, 3.6, clamp(wadeSpeed, 0, 1)) : 0.8;
      dropTimer = (1 / dRate) * (0.55 + Math.random() * 0.9);
      const dGain = (0.026 + 0.036 * Math.min(1, wadeSpeed)) * TUNING.waterDropVol;
      playWaterPing('drop', dGain, (Math.random() * 2 - 1) * 0.58, 0);
    } else if (!inWater && wetness > 0.16 && dropTimer <= 0) {
      dropTimer = lerp(0.65, 0.20, wetness) * (0.6 + Math.random() * 0.9);
      playWaterPing('drop', (0.014 + 0.024 * wetness) * TUNING.waterDropVol, (Math.random() - 0.5) * 0.5, 0);
    }

    // ---- 8. Explicit Interaction & Animation Triggers ----
    if (s.justBrushedTrunk) {
      triggerTrunkEnter(clamp(0.75 + speedNorm * 0.45, 0.65, 1.2) * leafMass);
    }
    if (s.justLeftTrunk) {
      triggerTrunkReconverge(clamp(0.7 + speedNorm * 0.45, 0.65, 1.15) * leafMass);
    }
    if (s.justEnteredBush) {
      triggerBushEnter(clamp(0.7 + speedNorm * 0.5, 0.65, 1.25));
    }
    if (s.justLeftBush) {
      triggerBushExit(clamp(0.65 + speedNorm * 0.4, 0.6, 1.15));
    }
    if (s.justJumped) {
      triggerJump(leafMass);
    }
    if (s.justLanded) {
      const imp = clamp(s.landImpact ?? 0.85, 0.4, 1.4);
      triggerLand(imp * leafMass, inWater);
    }
    if (s.gustTriggered) {
      triggerWhirlwindBurst(leafMass);
    }
    if (s.assembleTriggered) {
      triggerTransform(1.0);
    }
    if (s.kinSpawned) {
      triggerKinSpawn(0.85 * leafMass);
    }
    if (s.kinDissolved) {
      triggerKinDissolve(0.85 * leafMass);
    }
    if ((s.kinWade ?? 0) > 0.22 && kinWadeCooldown <= 0) {
      triggerMoundWade(clamp(s.kinWade, 0.25, 1.0));
      kinWadeCooldown = 0.22;
    }
    if (s.kinHop) {
      triggerKinHop(0.65);
    }
    if (s.artShift && artShiftCooldown <= 0) {
      triggerArtShift(0.82 * leafMass);
      artShiftCooldown = 0.28;
    }
    if (s.allowAbsorb) {
      absorbTimer -= stepDt;
      if (absorbTimer <= 0) {
        triggerAbsorb(0.85);
        absorbTimer = 0.55 + Math.random() * 0.25;
      }
    } else {
      absorbTimer = 0.08;
    }
  }

  return {
    update,
    setVolume(v) {
      volume = Math.max(0, Math.min(1, Number.isFinite(+v) ? +v : 0.85));
      if (master && ctx) {
        const mv = audio.masterVolume !== undefined ? audio.masterVolume : 1;
        const muted = !!audio.muted || paused || volume <= 0.001 || mv <= 0.001 || ctx.state !== 'running';
        master.gain.setTargetAtTime(muted ? 0 : 0.86 * volume * mv, ctx.currentTime, 0.04);
      }
    },
    setPaused(p) {
      paused = !!p;
      if (master && ctx && paused) {
        master.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
      }
    },
    dispose() {
      disposed = true;
      for (const s of noiseSources) { try { s.stop(); } catch {} }
      noiseSources = [];
      if (master) { try { master.disconnect(); } catch {} master = null; }
    },
  };
}
