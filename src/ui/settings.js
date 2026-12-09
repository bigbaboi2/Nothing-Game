// Headless Preferences Store (merged into the unified F3/F4 Dev & Settings panel):
// graphics quality, post-processing visuals, full Depth of Field parameters, camera & UI prefs with localStorage persistence.
import { CONFIG, QUALITY } from '../core/config.js';
import { state } from '../core/state.js';

const STORAGE_KEY = 'leafpath:settings:v1';
const LEGACY_STORAGE_KEY = 'papertrails:settings:v1';

export const BASE_QUALITY = Object.fromEntries(
  Object.entries(QUALITY).map(([k, v]) => [k, { ...v, shadowTaps: [...v.shadowTaps] }]),
);

export const BASE_DOF = {
  focusBand: CONFIG.dof.focusBand,
  ramp: CONFIG.dof.ramp,
  maxBlurPx: CONFIG.dof.maxBlurPx,
  depthWeight: CONFIG.dof.depthWeight,
  closeBandScale: CONFIG.dof.closeBandScale ?? 1.8,
  nearGain: CONFIG.dof.nearGain,
  farGain: CONFIG.dof.farGain,
  highlightBoost: CONFIG.dof.highlightBoost,
  focusOffset: CONFIG.dof.focusOffset ?? 0.0,
  focusYOffset: CONFIG.dof.focusYOffset ?? 0.0,
};

export const BASE_FADE = {
  start: CONFIG.lights.fade.start,
  end: CONFIG.lights.fade.end,
  amount: CONFIG.lights.fade.amount,
  horizonMist: CONFIG.lights.fade.horizonMist ?? 0.78,
  edgeCloud: CONFIG.lights.fade.edgeCloud ?? 0.92,
};

export const DEFAULT_PREFS = {
  quality: null,
  maxDpr: null,
  shadows: null,
  shadowMapSize: null,
  treeShadows: true,
  travellerShadow: true,
  postEnabled: true,
  exposure: 1,
  contrast: 1,
  saturation: 1,
  bloom: 1,
  ao: 1,
  sharpen: 1,
  grain: 1,
  vignette: 1,
  dofEnabled: true,
  dof: 1,
  dofMaxBlurPx: BASE_DOF.maxBlurPx,
  dofFocusBand: BASE_DOF.focusBand,
  dofRamp: BASE_DOF.ramp,
  dofFocusOffset: BASE_DOF.focusOffset,
  dofFocusYOffset: BASE_DOF.focusYOffset,
  dofDepthWeight: BASE_DOF.depthWeight,
  dofNearGain: BASE_DOF.nearGain,
  dofFarGain: BASE_DOF.farGain,
  dofCloseBandScale: BASE_DOF.closeBandScale,
  dofHighlightBoost: BASE_DOF.highlightBoost,
  fogOverride: false,
  fogAmount: BASE_FADE.amount,
  fogStart: BASE_FADE.start,
  fogEnd: BASE_FADE.end,
  horizonMist: BASE_FADE.horizonMist,
  edgeCloud: BASE_FADE.edgeCloud,
  chunkRadius: 5.0,
  treeRenderRadius: 5.0,
  grassRenderRadius: 4.5,
  forwardRenderBias: 1.5,
  fpExtraRadius: 2.0,
  zoomAdaptiveRender: true,
  cullBehind: false,
  lodEnabled: true,
  lodNearDist: 6.0,
  lodFarDist: 9.5,
  shadowCullRadius: 8.5,
  grassFarThin: true,
  rimCloudsEnabled: true,
  weatherMode: 'auto',
  weatherIntensity: 1.0,
  cursorVisible: true,
  showFpsHud: false,
  smartHints: true,
  freecam: true,
  language: 'en',
  masterMuted: false,
  masterVolume: 0.85,
  musicEnabled: true,
  musicVolume: 0.75,
  sfxVolume: 0.85,
};

function loadPrefs() {
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : { ...DEFAULT_PREFS };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function savePrefs(prefs) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch { /* ignore storage quota / private mode */ }
}

const HUD_CSS = `
#pt-fps-hud {
  position: fixed; top: 12px; left: 14px; z-index: 8000;
  padding: 5px 9px; border-radius: 6px;
  background: rgba(16, 21, 25, 0.78); color: #bfe8b4;
  border: 1px solid rgba(154, 214, 140, 0.3);
  font: 600 12px/1 ui-monospace, SFMono-Regular, Consolas, monospace;
  pointer-events: none; user-select: none; display: none;
}
#pt-fps-hud.on { display: block; }
`;

export function createSettingsStore({
  canvas,
  setRendererQuality,
  lights,
  materials,
  post,
  resize,
  follow,
  audio,
  music,
  leafAudio,
  i18n,
}) {
  const prefs = loadPrefs();
  let fpsFrames = 0;
  let fpsTimer = 0;
  let currentFps = 60;

  const style = document.createElement('style');
  style.textContent = HUD_CSS;
  document.head.appendChild(style);

  const fpsHud = document.createElement('div');
  fpsHud.id = 'pt-fps-hud';
  fpsHud.textContent = '-- FPS';
  document.body.appendChild(fpsHud);

  function save() {
    savePrefs(prefs);
  }

  function applyCursor() {
    const c = prefs.cursorVisible ? 'default' : 'none';
    document.documentElement.style.cursor = c;
    document.body.style.cursor = c;
    if (canvas) canvas.style.cursor = c;
  }

  function applyVisuals() {
    const v = state.visuals;
    v.exposure = prefs.exposure;
    v.contrast = prefs.contrast;
    v.saturation = prefs.saturation;
    v.bloom = prefs.bloom;
    v.dof = prefs.dofEnabled ? prefs.dof : 0;
    v.ao = prefs.ao;
    v.sharpen = prefs.sharpen;
    v.grain = prefs.grain;
    v.vignette = prefs.vignette;

    const d = CONFIG.dof;
    d.maxBlurPx = prefs.dofMaxBlurPx;
    d.focusBand = prefs.dofFocusBand;
    d.ramp = prefs.dofRamp;
    d.focusOffset = prefs.dofFocusOffset;
    d.focusYOffset = prefs.dofFocusYOffset;
    d.depthWeight = prefs.dofDepthWeight;
    d.nearGain = prefs.dofNearGain;
    d.farGain = prefs.dofFarGain;
    d.closeBandScale = prefs.dofCloseBandScale;
    d.highlightBoost = prefs.dofHighlightBoost;

    state.chunkRadius = Math.max(2.0, Math.min(11.0, prefs.chunkRadius ?? 5.0));
    state.treeRenderRadius = Math.max(2.0, Math.min(11.0, prefs.treeRenderRadius ?? state.chunkRadius));
    state.grassRenderRadius = Math.max(2.0, Math.min(10.0, prefs.grassRenderRadius ?? 4.5));
    state.forwardRenderBias = Math.max(0.0, Math.min(3.5, prefs.forwardRenderBias ?? 1.5));
    state.fpExtraRadius = Math.max(0.0, Math.min(4.0, prefs.fpExtraRadius ?? 2.0));
    state.zoomAdaptiveRender = prefs.zoomAdaptiveRender !== false;
    state.cullBehind = !!prefs.cullBehind;
    state.lodEnabled = prefs.lodEnabled !== false;
    state.lodNearDist = Math.max(3.0, Math.min(14.0, prefs.lodNearDist ?? 6.0));
    state.lodFarDist = Math.max(state.lodNearDist + 1.5, Math.min(22.0, prefs.lodFarDist ?? 9.5));
    state.shadowCullRadius = Math.max(4.0, Math.min(18.0, prefs.shadowCullRadius ?? 8.5));
    state.grassFarThin = prefs.grassFarThin !== false;

    const fg = state.fog;
    fg.edgeCloud = prefs.edgeCloud ?? BASE_FADE.edgeCloud;
    if (prefs.fogOverride) {
      fg.amount = prefs.fogAmount;
      fg.start = prefs.fogStart;
      fg.end = prefs.fogEnd;
      fg.horizonMist = prefs.horizonMist;
    } else {
      fg.amount = null;
      fg.start = null;
      fg.end = null;
      fg.horizonMist = null;
    }

    post.enabled = prefs.postEnabled;
  }

  function applyAudio() {
    if (audio) {
      if (audio.setMuted) audio.setMuted(!!prefs.masterMuted);
      if (audio.setMasterVolume) audio.setMasterVolume(prefs.masterVolume ?? 0.85);
      if (audio.setVolume) audio.setVolume(prefs.sfxVolume ?? 0.85);
    }
    if (music) {
      if (music.setEnabled) music.setEnabled(prefs.musicEnabled !== false);
      if (music.setVolume) music.setVolume(prefs.musicVolume ?? 0.75);
    }
    if (leafAudio && leafAudio.setVolume) {
      leafAudio.setVolume(prefs.sfxVolume ?? 0.85);
    }
    if (i18n && i18n.setLang) {
      i18n.setLang(prefs.language || 'en');
    }
  }

  function applyQualityPipeline() {
    const level = prefs.quality && QUALITY[prefs.quality] ? prefs.quality : state.quality;
    state.quality = level;
    const base = BASE_QUALITY[level];
    QUALITY[level].maxDpr = prefs.maxDpr ?? base.maxDpr;
    QUALITY[level].shadows = prefs.shadows ?? base.shadows;
    QUALITY[level].shadowMapSize = prefs.shadowMapSize ?? base.shadowMapSize;

    setRendererQuality(level);
    lights.setQuality(level);
    materials.setQuality(level);
    post.setQuality(level);
    resize();
  }

  function applyAll() {
    applyCursor();
    applyVisuals();
    applyQualityPipeline();
    applyAudio();
    if (!prefs.freecam && follow) follow.resetCamera();
    fpsHud.classList.toggle('on', !!prefs.showFpsHud);
  }

  function resetDof() {
    prefs.dofEnabled = true;
    prefs.dof = 1;
    prefs.dofMaxBlurPx = BASE_DOF.maxBlurPx;
    prefs.dofFocusBand = BASE_DOF.focusBand;
    prefs.dofRamp = BASE_DOF.ramp;
    prefs.dofFocusOffset = BASE_DOF.focusOffset;
    prefs.dofFocusYOffset = BASE_DOF.focusYOffset;
    prefs.dofDepthWeight = BASE_DOF.depthWeight;
    prefs.dofNearGain = BASE_DOF.nearGain;
    prefs.dofFarGain = BASE_DOF.farGain;
    prefs.dofCloseBandScale = BASE_DOF.closeBandScale;
    prefs.dofHighlightBoost = BASE_DOF.highlightBoost;
    applyVisuals();
    save();
  }

  function applyDofPreset(name) {
    if (name === 'default') {
      resetDof();
      return;
    }
    if (name === 'off') {
      prefs.dofEnabled = false;
      prefs.dof = 0;
    } else if (name === 'subtle') {
      Object.assign(prefs, {
        dofEnabled: true,
        dof: 0.55,
        dofMaxBlurPx: 9,
        dofFocusBand: 0.48,
        dofRamp: 0.50,
        dofFocusOffset: 0.0,
        dofFocusYOffset: 0.0,
        dofDepthWeight: 0.85,
        dofNearGain: 1.1,
        dofFarGain: 0.8,
        dofCloseBandScale: 1.8,
        dofHighlightBoost: 0.25,
      });
    } else if (name === 'macro') {
      Object.assign(prefs, {
        dofEnabled: true,
        dof: 1.35,
        dofMaxBlurPx: 18,
        dofFocusBand: 0.22,
        dofRamp: 0.28,
        dofFocusOffset: 0.0,
        dofFocusYOffset: 0.0,
        dofDepthWeight: 0.35,
        dofNearGain: 2.0,
        dofFarGain: 1.4,
        dofCloseBandScale: 1.6,
        dofHighlightBoost: 0.7,
      });
    } else if (name === 'cinematic') {
      Object.assign(prefs, {
        dofEnabled: true,
        dof: 1.15,
        dofMaxBlurPx: 16,
        dofFocusBand: 0.26,
        dofRamp: 0.38,
        dofFocusOffset: 0.0,
        dofFocusYOffset: 0.0,
        dofDepthWeight: 1.0,
        dofNearGain: 1.8,
        dofFarGain: 1.25,
        dofCloseBandScale: 1.8,
        dofHighlightBoost: 0.65,
      });
    }
    applyVisuals();
    save();
  }

  function resetAll() {
    Object.assign(prefs, DEFAULT_PREFS);
    save();
    applyAll();
  }

  applyAll();

  return {
    prefs,
    DEFAULT_PREFS,
    BASE_QUALITY,
    BASE_DOF,
    get smartHints() { return prefs.smartHints !== false; },
    setSmartHints(v) {
      prefs.smartHints = !!v;
      save();
    },
    get freecam() { return !!prefs.freecam; },
    setFreecam(v) {
      prefs.freecam = !!v;
      if (!prefs.freecam && follow) follow.resetCamera();
      save();
    },
    setShowFpsHud(v) {
      prefs.showFpsHud = !!v;
      fpsHud.classList.toggle('on', prefs.showFpsHud);
      save();
    },
    save,
    applyCursor,
    applyVisuals,
    applyQualityPipeline,
    applyAudio,
    applyAll,
    resetDof,
    applyDofPreset,
    resetAll,
    update(rawDt) {
      if (!prefs.showFpsHud) return;
      fpsFrames++;
      fpsTimer += rawDt;
      if (fpsTimer >= 0.4) {
        currentFps = Math.round(fpsFrames / fpsTimer);
        fpsFrames = 0;
        fpsTimer = 0;
        fpsHud.textContent = `${currentFps} FPS`;
      }
    },
    dispose() {
      fpsHud.remove();
      style.remove();
    },
  };
}
