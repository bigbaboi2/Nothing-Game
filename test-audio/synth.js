// Konoha Floating Leaf-Spirit Audio Lab (v4)
// Major acoustic redesign:
// 1. REPLACED rigid bead-like 0.2ms impulse clicks with Flexible Leaf-Sheet Friction:
//    - Pink-to-brown spectral tilt (-4.5 dB/oct) shaped by smooth multi-lobe sliding envelopes (55..220 ms, soft 10..24 ms onset)
//    - Broad low-Q botanical sheet bands (warm body 450..1500 Hz + papery slide 1.6..4.4 kHz + delicate edge sheen 4.5..7.5 kHz)
//    - Sounds like thin flexible leaves sliding & brushing over one another, NEVER beads/pebbles clicking!
// 2. Real Audio Sample Granulator: load any real recorded .mp3/.wav/.ogg leaf rustling clip to slice & drive
//    all movement & animation events in real time for direct A/B comparison with procedural synthesis!
// 3. Pure liquid water acoustics ("roc rach" babble + "tong tong" droplets, zero noise "xoet xoet").
import { mulberry32 } from '../src/core/rng.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;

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

/** Generate pink-to-brown noise (natural -4.5 dB/oct botanical tilt — never harsh white hiss or beady clicks). */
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

/** Seamless stereo pink-tinted noise loop for wind, canopy & vortex air. */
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

/**
 * 1. Flexible Single Leaf-Sheet Brush (55..110 ms, soft 10..18 ms attack).
 * Models two thin flexible leaf blades sliding smoothly across each other — ZERO hard bead clicks!
 */
function makeLeafSheetBrushBuffer(ctx, seed) {
  const rng = mulberry32(seed);
  const sr = ctx.sampleRate;
  const dur = 0.058 + rng() * 0.056;
  const n = Math.floor(dur * sr);
  const pink = new Float32Array(n);
  fillPinkNoise(pink, rng);

  // Smooth organic sliding-contact envelope (2..3 gentle undulations as leaf blade curves past another)
  const lobes = 2 + Math.floor(rng() * 2);
  const p1 = rng() * Math.PI * 2;
  const skew = 0.45 + rng() * 0.45;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const macro = Math.pow(u, skew) * Math.pow(1 - u, 1.35) * 3.4;
    const ripple = 0.62 + 0.38 * Math.sin(u * Math.PI * lobes * 2 + p1);
    pink[i] *= macro * ripple;
  }

  // Broad, natural leaf-blade spectral profile (warm body + papery mid + airy sheen, low-Q!)
  const lowBody = new Float32Array(pink);
  const midSlide = new Float32Array(pink);
  const edgeSheen = new Float32Array(pink);
  applyBiquad(lowBody, biquadCoeffs('bp', 620 + rng() * 340, 0.75, sr));
  applyBiquad(midSlide, biquadCoeffs('bp', 2150 + rng() * 1100, 0.80, sr));
  applyBiquad(edgeSheen, biquadCoeffs('bp', 4800 + rng() * 1700, 0.85, sr));

  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    out[i] = lowBody[i] * 0.62 + midSlide[i] * 0.86 + edgeSheen[i] * 0.48;
  }
  applyBiquad(out, biquadCoeffs('hp', 280, 0.7, sr));
  return normalizeToBuffer(ctx, out, 0.84, 10.0, 20.0);
}

/**
 * 1B. Small Individual Surrounding Leaf Flutter (28..68 ms, soft 5..10 ms attack).
 * Used in 10..18-voice stereo clouds around the main gesture so the ear perceives a whole basket/swarm of
 * dozens of individual leaves brushing together — soft leaf-blade friction, NEVER rigid bead clicks!
 */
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
 * 2. Multi-Leaf Foliage Rustle Gesture (110..210 ms, soft onset, undulating sheet friction).
 * Models a handful of leaves shifting & sliding over one another ("sot... soat... xao...") with soft organic
 * creasing folds (6..16 ms soft swells, NEVER 0.2 ms bead clicks!).
 */
function makeFoliageRustleBuffer(ctx, seed) {
  const rng = mulberry32(seed);
  const sr = ctx.sampleRate;
  const dur = 0.115 + rng() * 0.095;
  const n = Math.floor(dur * sr);
  const pink = new Float32Array(n);
  fillPinkNoise(pink, rng);

  // Smoothly interpolated organic rustle-density curve (simulates overlapping flexible leaf sheets moving)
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
      const macro = Math.pow(Math.sin(Math.PI * u), 0.95);
      pink[i] *= sm * macro;
    }
    v0 = v1;
  }

  // Add 3..5 soft flexible leaf-crease folds (gentle 5..12 ms soft envelopes, NOT rigid clicks!)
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
  for (let i = 0; i < n; i++) {
    out[i] = warm[i] * 0.58 + papery[i] * 0.88 + crisp[i] * 0.52;
  }
  applyBiquad(out, biquadCoeffs('hp', 260, 0.7, sr));
  return normalizeToBuffer(ctx, out, 0.86, 12.0, 28.0);
}

/**
 * 3. Soft Settling Leaf-Fold (80..150 ms, gentle descending energy for Stop / Landing).
 */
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
    const wave = 0.72 + 0.28 * Math.sin(u * Math.PI * 5);
    pink[i] *= env * wave;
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

/** 4. Distant forest canopy gust wave. */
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

export const DEFAULT_PARAMS = {
  sourceMode: 'procedural', // 'procedural' | 'sample' (auto-switches when user loads real audio file)
  motionMode: 'cruise', // 'idle' | 'cruise' | 'fast' | 'whirlwind' | 'glide'
  environment: 'land', // 'land' | 'water'
  speed: 0.65,
  cruiseSparse: 0.55,
  eventIntensity: 0.90,
  swarmRichness: 1.0, // density/volume of the surrounding basket-of-leaves chorus (0.3..1.6)
  leafToneHz: 5200,
  waterBabbleVol: 0.85,
  waterDropVol: 0.90,
  windStrength: 0.40,
  forestDensity: 0.45,
  muteEnv: false,
};

export function createAudioLab() {
  let ctx = null;
  let master = null;
  let analyser = null;
  let loopBuf = null;
  let noiseSources = [];

  // Continuous beds
  let windLowFilter = null;
  let windLowGain = null;
  let windPan = null;
  let canopyFilter = null;
  let canopyGain = null;
  let vortexFilter = null;
  let vortexGain = null;
  let vortexPan = null;
  let glideFilter = null;
  let glideGain = null;
  let leafBusLp = null;

  // Procedural sheet-friction pools
  let brushBufs = [];
  let smallLeafBufs = [];
  let rustleBufs = [];
  let settleBufs = [];
  let canopyBufs = [];

  // Optional real recorded leaf audio sample loaded by user
  let customSampleBuf = null;
  let customSampleName = '';

  const params = { ...DEFAULT_PARAMS };

  let running = false;
  let rafId = 0;
  let lastT = 0;
  let clock = 0;
  let vortexPhase = 0;
  let cruiseLeafTimer = 0.25;
  let vortexLeafTimer = 0.08;
  let babbleTimer = 0;
  let dropTimer = 0.2;
  let canopyTimer = 0.7;
  let windSm = 0.32;
  let gustBoost = 0;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();

    master = ctx.createGain();
    master.gain.value = 0.86;
    analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.75;
    master.connect(analyser);
    analyser.connect(ctx.destination);

    loopBuf = makeStereoPinkLoop(ctx, 4.0);
    const makeLoopSrc = (offset = 0) => {
      const src = ctx.createBufferSource();
      src.buffer = loopBuf;
      src.loop = true;
      src.start(0, offset % loopBuf.duration);
      noiseSources.push(src);
      return src;
    };

    // Wind low/mid
    const wSrc = makeLoopSrc(0.0);
    windLowFilter = ctx.createBiquadFilter();
    windLowFilter.type = 'bandpass';
    windLowFilter.frequency.value = 220;
    windLowFilter.Q.value = 2.4;
    windLowGain = ctx.createGain();
    windLowGain.gain.value = 0;
    windPan = ctx.createStereoPanner();
    wSrc.connect(windLowFilter).connect(windLowGain).connect(windPan).connect(master);

    // Forest canopy bed
    const cSrc = makeLoopSrc(1.4);
    canopyFilter = ctx.createBiquadFilter();
    canopyFilter.type = 'bandpass';
    canopyFilter.frequency.value = 1700;
    canopyFilter.Q.value = 0.9;
    canopyGain = ctx.createGain();
    canopyGain.gain.value = 0;
    cSrc.connect(canopyFilter).connect(canopyGain).connect(master);

    // Whirlwind vortex air bed
    const vSrc = makeLoopSrc(2.2);
    vortexFilter = ctx.createBiquadFilter();
    vortexFilter.type = 'bandpass';
    vortexFilter.frequency.value = 540;
    vortexFilter.Q.value = 2.6;
    vortexGain = ctx.createGain();
    vortexGain.gain.value = 0;
    vortexPan = ctx.createStereoPanner();
    vSrc.connect(vortexFilter).connect(vortexGain).connect(vortexPan).connect(master);

    // Glide soft air stream
    const gSrc = makeLoopSrc(3.0);
    glideFilter = ctx.createBiquadFilter();
    glideFilter.type = 'bandpass';
    glideFilter.frequency.value = 840;
    glideFilter.Q.value = 1.9;
    glideGain = ctx.createGain();
    glideGain.gain.value = 0;
    gSrc.connect(glideFilter).connect(glideGain).connect(master);

    // Leaf tone-shaping bus
    leafBusLp = ctx.createBiquadFilter();
    leafBusLp.type = 'lowpass';
    leafBusLp.frequency.value = params.leafToneHz;
    leafBusLp.Q.value = 0.65;
    leafBusLp.connect(master);

    // Pre-bake flexible leaf-sheet sliding pools (ZERO bead clicks!)
    brushBufs = Array.from({ length: 14 }, (_, i) => makeLeafSheetBrushBuffer(ctx, 0x10401 + i * 3187));
    smallLeafBufs = Array.from({ length: 18 }, (_, i) => makeSmallLeafFlutterBuffer(ctx, 0x22709 + i * 4723));
    rustleBufs = Array.from({ length: 12 }, (_, i) => makeFoliageRustleBuffer(ctx, 0x33907 + i * 4219));
    settleBufs = Array.from({ length: 10 }, (_, i) => makeLeafSettleBuffer(ctx, 0x55213 + i * 2971));
    canopyBufs = Array.from({ length: 6 }, (_, i) => makeCanopyWaveBuffer(ctx, 0x88421 + i * 6271));
  }

  /**
   * Plays either a real-time smooth grain slice from the user's loaded real leaf recording,
   * OR a flexible leaf-sheet sliding procedural buffer with gentle organic EQ variation.
   */
  function playLeafGesture(kind, gainVal, pitch = 1.0, pan = 0, delay = 0, durHint = 0.14) {
    if (!ctx || ctx.state !== 'running') return;
    const t0 = ctx.currentTime + Math.max(0, delay);

    if (params.sourceMode === 'sample' && customSampleBuf) {
      const total = customSampleBuf.duration;
      const sliceDur = clamp(durHint * (0.8 + Math.random() * 0.45), 0.08, Math.max(0.12, total * 0.6));
      const maxOff = Math.max(0, total - sliceDur - 0.02);
      const offset = Math.random() * maxOff;
      const src = ctx.createBufferSource();
      src.buffer = customSampleBuf;
      src.playbackRate.value = clamp(pitch * (0.9 + Math.random() * 0.22), 0.65, 1.5);

      const g = ctx.createGain();
      const peak = clamp(gainVal * 1.25, 0.005, 0.85);
      const fi = Math.min(0.035, sliceDur * 0.28);
      const fo = Math.min(0.065, sliceDur * 0.42);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + fi);
      g.gain.setValueAtTime(peak, t0 + Math.max(fi, sliceDur - fo));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + sliceDur);

      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -0.92, 0.92);
      src.connect(g).connect(p).connect(leafBusLp);
      src.start(t0, offset, sliceDur + 0.015);
      return;
    }

    const pool = kind === 'rustle' ? rustleBufs : kind === 'settle' ? settleBufs : kind === 'small' ? smallLeafBufs : brushBufs;
    if (!pool.length) return;
    const buf = pool[Math.floor(Math.random() * pool.length)];
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = clamp(pitch * (0.86 + Math.random() * 0.28), 0.62, 1.58);

    // Subtle organic botanical tilt (never harsh)
    const eq = ctx.createBiquadFilter();
    eq.type = 'peaking';
    eq.frequency.value = 1100 + Math.random() * 2400;
    eq.Q.value = 0.9 + Math.random() * 0.8;
    eq.gain.value = (Math.random() * 2 - 1) * 4.0;

    const g = ctx.createGain();
    g.gain.value = clamp(gainVal, 0.002, 0.72);
    const p = ctx.createStereoPanner();
    p.pan.value = clamp(pan, -0.92, 0.92);

    src.connect(eq).connect(g).connect(p).connect(leafBusLp);
    src.start(t0);
  }

  function playRawBuf(pool, gainVal, pitch = 1.0, pan = 0, delay = 0, spread = 0.2) {
    if (!ctx || ctx.state !== 'running' || !pool.length) return;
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

  /** Pure liquid Minnaert water cavity / bubble / droplet resonance (ZERO noise!). */
  function playWaterPing(kind, gainVal, pan = 0, delay = 0) {
    if (!ctx || ctx.state !== 'running') return;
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
    if (!ctx || ctx.state !== 'running' || !loopBuf) return;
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

  /**
   * Spawns a 3D stereo cloud of N small individual surrounding leaves ("1 ro / 1 dong la va vao nhau")
   * with varied depths (loud near leaves + whisper-quiet outer leaves), pitches, and organic staggered timing.
   */
  function spawnSwarmCloud({
    count = 12,
    span = 0.24,
    startDelay = 0.0,
    baseGain = 0.075,
    panFn = () => (Math.random() * 2 - 1) * 0.88,
    pitchFn = () => 0.80 + Math.random() * 0.56,
    envFn = (u) => Math.sin(Math.PI * clamp(u, 0.08, 0.92)),
    curve = 1.0,
  }) {
    const rich = clamp(params.swarmRichness ?? 1.0, 0.2, 1.8);
    const n = Math.max(2, Math.round(count * rich));
    const k = params.eventIntensity;
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) : 0.5;
      const t = startDelay + Math.pow(u, curve) * span + (Math.random() - 0.5) * (span / n) * 0.7;
      // Depth layering: some leaves close & clear, most outer leaves soft & whispery
      const depth = 0.35 + Math.pow(Math.random(), 1.2) * 0.85;
      const g = baseGain * depth * envFn(u) * k * Math.min(1.25, 0.7 + 0.35 * rich);
      const kind = Math.random() < 0.78 ? 'small' : 'brush';
      playLeafGesture(kind, g, pitchFn(u, i), panFn(u, i), Math.max(0, t), 0.075 + Math.random() * 0.055);
    }
  }

  // ---- EVENT-DRIVEN FOLEY TRIGGERS (Core + Multi-Leaf Basket/Swarm Chorus!) ----

  /** 1. Sharp Turn: sweeping core + 14 surrounding small leaves whipping L<->R like an armful of leaves turning. */
  function triggerTurn(dir = 0) {
    ensureContext();
    const k = params.eventIntensity;
    const sign = dir || (Math.random() < 0.5 ? 1 : -1);
    playLeafGesture('rustle', 0.20 * k, 1.06, -sign * 0.42, 0.0, 0.19);
    playLeafGesture('rustle', 0.17 * k, 0.96, sign * 0.34, 0.052, 0.18);
    spawnSwarmCloud({
      count: 14,
      span: 0.24,
      startDelay: 0.004,
      baseGain: 0.082,
      panFn: (u) => lerp(-sign * 0.78, sign * 0.85, u) + (Math.random() - 0.5) * 0.36,
      pitchFn: (u) => lerp(1.16, 0.86, u) + (Math.random() - 0.5) * 0.24,
      envFn: (u) => 1.0 - u * 0.58,
      curve: 0.9,
    });
  }

  /** 2. Sudden Stop: soft core settle + 16 surrounding leaves cascading & settling all around into stillness. */
  function triggerStop() {
    ensureContext();
    const k = params.eventIntensity;
    playLeafGesture('rustle', 0.16 * k, 0.98, -0.18, 0.0, 0.18);
    playLeafGesture('settle', 0.14 * k, 0.90, 0.24, 0.072, 0.16);
    spawnSwarmCloud({
      count: 16,
      span: 0.40,
      startDelay: 0.012,
      baseGain: 0.074,
      panFn: (u) => (Math.random() * 2 - 1) * lerp(0.45, 0.92, u),
      pitchFn: (u) => lerp(1.10, 0.76, u) + (Math.random() - 0.5) * 0.22,
      envFn: (u) => Math.pow(1 - u, 1.15) * 0.95 + 0.12,
      curve: 1.35, // starts dense, thins out naturally as last outer leaves settle!
    });
  }

  /** 3. Obstacle / Tree Trunk Hit: stereo-split core + 16 surrounding leaves scattering wide left & right (NO drum!). */
  function triggerObstacleHit() {
    ensureContext();
    const k = params.eventIntensity;
    playLeafGesture('rustle', 0.22 * k, 1.08, -0.58, 0.0, 0.18);
    playLeafGesture('rustle', 0.21 * k, 0.96, 0.58, 0.016, 0.18);
    spawnSwarmCloud({
      count: 16,
      span: 0.26,
      startDelay: 0.005,
      baseGain: 0.086,
      panFn: (u, i) => (i % 2 === 0 ? -1 : 1) * (lerp(0.28, 0.92, u) + (Math.random() - 0.5) * 0.22),
      pitchFn: () => 0.84 + Math.random() * 0.48,
      envFn: (u) => 1.0 - u * 0.62,
      curve: 0.85,
    });
  }

  /** 4. Transform / Assemble Animation: wide chorus of 18 leaves rushing inward from all around to center. */
  function triggerTransform() {
    ensureContext();
    const k = params.eventIntensity;
    playAirSweep(0.085 * k, 240, 1180, 0.66, -0.4, 0.05, 2.1);
    for (let i = 0; i < 4; i++) {
      const u = i / 3;
      playLeafGesture('rustle', (0.09 + 0.10 * Math.sin(u * Math.PI * 0.85)) * k, lerp(0.86, 1.22, u), (1 - u) * 0.75 * (i % 2 === 0 ? -1 : 1), u * 0.50, 0.17);
    }
    spawnSwarmCloud({
      count: 18,
      span: 0.60,
      startDelay: 0.01,
      baseGain: 0.075,
      panFn: (u, i) => (i % 2 === 0 ? -1 : 1) * (1 - u * 0.85) * (0.45 + Math.random() * 0.5),
      pitchFn: (u) => lerp(0.82, 1.32, u) + (Math.random() - 0.5) * 0.18,
      envFn: (u) => 0.45 + 0.75 * Math.sin(u * Math.PI * 0.85),
      curve: 0.8,
    });
  }

  /** 5. Whirlwind Burst: 360-degree spiraling basket of leaves orbiting around Konoha. */
  function triggerWhirlwindBurst() {
    ensureContext();
    const k = params.eventIntensity;
    gustBoost = Math.max(gustBoost, 0.85);
    playAirSweep(0.10 * k, 280, 1040, 0.45, -0.65, 0.65, 2.3);
    playAirSweep(0.08 * k, 900, 380, 0.52, 0.65, -0.55, 2.0);
    for (let i = 0; i < 4; i++) {
      const u = i / 3;
      playLeafGesture('rustle', 0.15 * k, 0.94 + 0.22 * Math.sin(Math.PI * u), Math.sin(u * Math.PI * 2.5) * 0.75, u * 0.44, 0.18);
    }
    spawnSwarmCloud({
      count: 18,
      span: 0.56,
      startDelay: 0.01,
      baseGain: 0.078,
      panFn: (u) => Math.sin(u * Math.PI * 3.2) * 0.84 + (Math.random() - 0.5) * 0.25,
      pitchFn: (u) => 0.88 + 0.34 * Math.sin(Math.PI * u) + (Math.random() - 0.5) * 0.2,
      envFn: (u) => 0.4 + 0.7 * Math.sin(Math.PI * u),
      curve: 1.0,
    });
  }

  /** 6. Absorb Leaves from Tree: delicate fluttering stream of 10 small leaves flowing in. */
  function triggerAbsorb() {
    ensureContext();
    const side = Math.random() < 0.5 ? -0.82 : 0.82;
    spawnSwarmCloud({
      count: 10,
      span: 0.44,
      startDelay: 0.0,
      baseGain: 0.068,
      panFn: (u) => lerp(side, 0, u) + (Math.random() - 0.5) * 0.26,
      pitchFn: (u) => lerp(0.96, 1.32, u) + (Math.random() - 0.5) * 0.16,
      envFn: (u) => 0.45 + 0.65 * Math.sin(Math.PI * u),
      curve: 1.0,
    });
  }

  /** 7. Jump Takeoff: light upward lift + rising chorus of surrounding leaves. */
  function triggerJump() {
    ensureContext();
    const k = params.eventIntensity;
    playAirSweep(0.085 * k, 260, 1150, 0.22, 0, 0, 1.7);
    playLeafGesture('rustle', 0.17 * k, 1.10, -0.20, 0.0, 0.16);
    spawnSwarmCloud({
      count: 11,
      span: 0.22,
      startDelay: 0.008,
      baseGain: 0.072,
      panFn: (u) => Math.sin(u * Math.PI * 1.8) * 0.65 + (Math.random() - 0.5) * 0.28,
      pitchFn: (u) => lerp(0.94, 1.34, u) + (Math.random() - 0.5) * 0.18,
      envFn: (u) => 1.0 - u * 0.55,
      curve: 0.9,
    });
  }

  /** 8. Landing: soft settling pile of leaves all around, or pure liquid splash on water. */
  function triggerLand() {
    ensureContext();
    const k = params.eventIntensity;
    if (params.environment === 'water') {
      triggerWaterSplash(1.15);
      return;
    }
    playLeafGesture('settle', 0.18 * k, 0.92, -0.22, 0.0, 0.16);
    playLeafGesture('settle', 0.15 * k, 0.86, 0.26, 0.042, 0.15);
    spawnSwarmCloud({
      count: 14,
      span: 0.30,
      startDelay: 0.01,
      baseGain: 0.074,
      panFn: (u, i) => (i % 2 === 0 ? -1 : 1) * lerp(0.22, 0.88, u) + (Math.random() - 0.5) * 0.22,
      pitchFn: (u) => lerp(1.06, 0.78, u) + (Math.random() - 0.5) * 0.2,
      envFn: (u) => 1.0 - u * 0.65,
      curve: 1.15,
    });
  }

  /** 9. Pure Liquid Water Splash (100% pure water bubbles & drops, ZERO noise). */
  function triggerWaterSplash(intensity = 1.0) {
    ensureContext();
    const k = clamp(intensity, 0.4, 1.4);
    const bv = params.waterBabbleVol;
    const dv = params.waterDropVol;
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

  function triggerWaterDrop() {
    ensureContext();
    const dv = params.waterDropVol;
    playWaterPing('drop', 0.078 * dv, (Math.random() - 0.5) * 0.45, 0);
    if (Math.random() < 0.45) {
      playWaterPing('drop', 0.044 * dv, (Math.random() - 0.5) * 0.55, 0.11 + Math.random() * 0.07);
    }
  }

  function tick(dt) {
    if (!ctx || ctx.state !== 'running') return;
    const stepDt = Math.min(dt, 0.06);
    clock += stepDt;
    const now = ctx.currentTime;

    const mode = params.motionMode;
    const inWater = params.environment === 'water';
    const isWhirlwind = mode === 'whirlwind';
    const isGliding = mode === 'glide';
    const effSpeed = mode === 'idle' ? 0 : mode === 'cruise' ? params.speed * 0.65 : mode === 'fast' ? params.speed * 1.1 : params.speed * 0.8;
    const speedNorm = clamp(effSpeed, 0, 1.2);

    leafBusLp.frequency.setTargetAtTime(inWater ? Math.min(params.leafToneHz, 2600) : params.leafToneHz, now, 0.05);

    // ---- 1. Forest Wind & Canopy ----
    gustBoost = Math.max(0, gustBoost - stepDt * 0.5);
    const w1 = 0.5 + 0.5 * Math.sin(clock * 0.28 + 0.5);
    const w2 = 0.5 + 0.5 * Math.sin(clock * 0.63 + 2.0);
    const rawW = clamp((w1 * 0.55 + w2 * 0.45) * params.windStrength * 1.4 + gustBoost * 0.65, 0, 1.3);
    windSm += (clamp(rawW, 0, 1) - windSm) * (1 - Math.exp(-stepDt * 1.5));

    const envMul = params.muteEnv ? 0 : 1;
    windLowFilter.frequency.setTargetAtTime(lerp(150, 480, windSm), now, 0.08);
    windLowFilter.Q.setTargetAtTime(lerp(1.6, 3.8, windSm), now, 0.08);
    windLowGain.gain.setTargetAtTime(envMul * (0.01 + Math.pow(windSm, 1.5) * 0.115), now, 0.08);
    windPan.pan.setTargetAtTime(Math.sin(clock * 0.32) * 0.5 * windSm, now, 0.12);

    const canopyE = envMul * params.forestDensity * (0.12 + Math.pow(windSm, 1.35) * 0.88);
    canopyFilter.frequency.setTargetAtTime(lerp(1350, 2650, windSm), now, 0.08);
    canopyGain.gain.setTargetAtTime(canopyE * 0.095, now, 0.08);

    canopyTimer -= stepDt;
    if (!params.muteEnv && canopyTimer <= 0 && params.forestDensity > 0.12 && windSm > 0.22) {
      playRawBuf(canopyBufs, (0.025 + 0.085 * windSm) * params.forestDensity, 1.0, (Math.random() * 2 - 1) * 0.82, 0, 0.28);
      canopyTimer = lerp(1.5, 0.38, windSm) * (0.65 + Math.random() * 0.7);
    }

    // ---- 2. Steady Floating Movement (Sparse mini-clusters of 1 main tail leaf + 2..3 whisper-quiet neighboring leaves) ----
    cruiseLeafTimer -= stepDt;
    if (!isWhirlwind && speedNorm > 0.06 && cruiseLeafTimer <= 0 && params.cruiseSparse > 0.02) {
      const meanRateHz = lerp(0.8, 3.0, clamp(speedNorm, 0, 1)) * params.cruiseSparse * (inWater ? 0.5 : 1.0);
      const uRand = Math.max(0.08, Math.random());
      cruiseLeafTimer = clamp((-Math.log(uRand) / Math.max(0.25, meanRateHz)), 0.12, 1.6);

      const vol = (0.042 + 0.075 * Math.min(1, speedNorm)) * params.eventIntensity * (inWater ? 0.5 : 1.0);
      const pan = (Math.random() * 2 - 1) * 0.52;
      playLeafGesture(Math.random() < 0.25 ? 'rustle' : 'brush', vol * (0.75 + Math.random() * 0.45), 0.90 + Math.random() * 0.26, pan, 0, 0.11);
      // 2..3 whisper-quiet neighboring leaves brushing nearby for multi-leaf depth
      const extras = Math.max(1, Math.round((2 + Math.floor(Math.random() * 2)) * clamp(params.swarmRichness ?? 1, 0.4, 1.5)));
      for (let e = 0; e < extras; e++) {
        playLeafGesture('small', vol * (0.35 + Math.random() * 0.35), 0.85 + Math.random() * 0.45, pan + (Math.random() - 0.5) * 0.6, 0.015 + e * 0.028 + Math.random() * 0.025, 0.07);
      }
    }

    // ---- 3. Continuous Whirlwind Mode (core + rich orbiting small-leaf swarm) ----
    vortexPhase += stepDt * (isWhirlwind ? 6.8 : 2.0);
    vortexFilter.frequency.setTargetAtTime(520 + Math.sin(vortexPhase * 0.5) * 180, now, 0.05);
    vortexGain.gain.setTargetAtTime(isWhirlwind ? 0.07 * params.eventIntensity : 0, now, 0.07);
    vortexPan.pan.setTargetAtTime(Math.sin(vortexPhase) * 0.72, now, 0.04);

    if (isWhirlwind) {
      vortexLeafTimer -= stepDt;
      if (vortexLeafTimer <= 0) {
        vortexLeafTimer = 0.075 + Math.random() * 0.075;
        const pan = Math.sin(vortexPhase + (Math.random() - 0.5) * 0.5) * 0.80;
        playLeafGesture('rustle', (0.085 + Math.random() * 0.065) * params.eventIntensity, 0.92 + Math.random() * 0.28, pan, 0, 0.16);
        // 3 orbiting small leaves around the vortex
        for (let e = 0; e < 3; e++) {
          const ep = Math.sin(vortexPhase + (e + 1) * 1.4 + Math.random() * 0.4) * 0.88;
          playLeafGesture('small', (0.038 + Math.random() * 0.045) * params.eventIntensity * clamp(params.swarmRichness ?? 1, 0.3, 1.6), 0.84 + Math.random() * 0.5, ep, e * 0.022, 0.075);
        }
      }
    }

    // Glide air stream
    glideFilter.frequency.setTargetAtTime(lerp(720, 1220, clamp(speedNorm, 0, 1)), now, 0.08);
    glideGain.gain.setTargetAtTime(isGliding ? 0.044 * Math.max(0.4, params.eventIntensity) : 0, now, 0.07);

    // ---- 4. Pure Liquid Water ("Roc Rach" Babble + "Tong Tong" Droplets) ----
    const waterActive = inWater && !isGliding;
    const wadeSpeed = waterActive ? clamp(speedNorm, 0, 1.2) : 0;

    babbleTimer -= stepDt;
    if (waterActive && babbleTimer <= 0 && params.waterBabbleVol > 0.01) {
      const bRate = wadeSpeed > 0.06 ? lerp(5.5, 15.0, clamp(wadeSpeed, 0, 1)) : 2.0;
      babbleTimer = (1 / bRate) * (0.45 + Math.random() * 0.95);
      const bGain = (wadeSpeed > 0.06 ? (0.024 + 0.044 * Math.min(1, wadeSpeed)) : 0.015) * params.waterBabbleVol;
      playWaterPing('babble', bGain, (Math.random() * 2 - 1) * 0.65, 0);
      if (wadeSpeed > 0.2 && Math.random() < 0.48) {
        playWaterPing('babble', bGain * 0.72, (Math.random() * 2 - 1) * 0.65, 0.018 + Math.random() * 0.026);
      }
    }

    dropTimer -= stepDt;
    if (waterActive && dropTimer <= 0 && params.waterDropVol > 0.01) {
      const dRate = wadeSpeed > 0.06 ? lerp(1.4, 3.6, clamp(wadeSpeed, 0, 1)) : 0.8;
      dropTimer = (1 / dRate) * (0.55 + Math.random() * 0.9);
      const dGain = (0.026 + 0.036 * Math.min(1, wadeSpeed)) * params.waterDropVol;
      playWaterPing('drop', dGain, (Math.random() * 2 - 1) * 0.58, 0);
    }
  }

  function loop(t) {
    if (!running) return;
    const dt = lastT ? (t - lastT) * 0.001 : 0.016;
    lastT = t;
    tick(dt);
    rafId = requestAnimationFrame(loop);
  }

  return {
    params,
    start() {
      ensureContext();
      if (!running) {
        running = true;
        lastT = 0;
        rafId = requestAnimationFrame(loop);
      }
    },
    stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      if (ctx && ctx.state === 'running') ctx.suspend();
    },
    async loadSampleFile(file) {
      ensureContext();
      const ab = await file.arrayBuffer();
      customSampleBuf = await ctx.decodeAudioData(ab);
      customSampleName = file.name;
      params.sourceMode = 'sample';
      return { name: customSampleName, duration: customSampleBuf.duration };
    },
    hasCustomSample: () => Boolean(customSampleBuf),
    getCustomSampleName: () => customSampleName,
    isRunning: () => running,
    getAnalyser: () => analyser,
    triggerTurn,
    triggerStop,
    triggerObstacleHit,
    triggerTransform,
    triggerWhirlwindBurst,
    triggerAbsorb,
    triggerJump,
    triggerLand,
    triggerWaterSplash,
    triggerWaterDrop,
    resetParams() {
      const keepMode = params.sourceMode;
      Object.assign(params, DEFAULT_PARAMS);
      if (customSampleBuf) params.sourceMode = keepMode;
    },
  };
}
