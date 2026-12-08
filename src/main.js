// Leafpath composition root.
// URL params: ?seed=N  ?quality=low|med|high  ?mute=1  ?night=1  ?life=0  ?animals=0  ?capture=1
import * as THREE from 'three';
import { CONFIG, QUALITY, TILE_SIZE } from './core/config.js';
import { bus } from './core/events.js';
import { state } from './core/state.js';
import { biomeAt } from './core/biomes.js';
import { createLoop } from './core/loop.js';
import { loadAssets } from './assets/loader.js';
import { createWFC } from './world/wfc.js';
import { createWorld } from './world/world.js';
import { createTraveller } from './player/traveller.js';
import { createControls } from './player/controls.js';
import { createFollowCamera } from './camera/follow.js';
import { createRenderer } from './render/renderer.js';
import { createLights } from './render/lights.js';
import { createPost } from './render/post.js';
import { createMaterials } from './render/materials.js';
import { createPaperAudio } from './audio/paper.js';
import { createMusic } from './audio/music.js';
import { createLeafAudio } from './audio/leaves.js';
import { createDayNight } from './render/daynight.js';
import { createLife } from './life/life.js';
import { createGame } from './game/index.js';
import { saveStore } from './game/progress.js';
import { createViews } from './camera/views.js';
import { createSettingsStore } from './ui/settings.js';
import { createI18n } from './ui/i18n.js';
import { createMenuUI } from './ui/menu.js';
import { createWatercolorForest } from './watercolor/forest.js';
import { createPainterlyGrass } from './watercolor/grass.js';
import { createWatercolorHorizon } from './watercolor/horizon.js';
import { createDevPanel } from './ui/devpanel.js';
import { createKonohaPanel } from './ui/konohapanel.js';

const hypot2 = (a, b) => Math.sqrt(a * a + b * b);

const MENU_POSE = {
  distance: 4.5,
  pitchDeg: 18,
  yawDeg: -14,
  fov: 30,
  lookAhead: 0,
  smoothTime: 0.35,
  screenUp: 0.16,
  screenRight: 1.05,
  targetHeight: 0.25,
  driftAmp: 0.04,
  driftHz: 0.08,
  zone: false,
  firstPerson: false,
};

const ENTER_SAVE_SESSION_KEY = 'leafpath:enterSaveId';

const params = new URLSearchParams(location.search);
const isCapture = params.get('capture') === '1';
const seedParam = parseInt(params.get('seed') ?? '', 10);
const quality = QUALITY[params.get('quality')] ? params.get('quality') : CONFIG.DEFAULT_QUALITY;
const muted = params.get('mute') === '1';

// Resolve initial save / seed: explicit reload target > latest save > URL seed / default
let pendingEnterSaveId = null;
try {
  pendingEnterSaveId = sessionStorage.getItem(ENTER_SAVE_SESSION_KEY);
  if (pendingEnterSaveId) sessionStorage.removeItem(ENTER_SAVE_SESSION_KEY);
} catch { /* ignore sessionStorage restriction */ }

let bootSave = null;
if (!isCapture) {
  if (pendingEnterSaveId) bootSave = saveStore.getSave(pendingEnterSaveId);
  if (!bootSave) bootSave = saveStore.getLatestSave();
}

const seed = bootSave && Number.isFinite(bootSave.seed)
  ? bootSave.seed
  : Number.isFinite(seedParam)
    ? seedParam
    : CONFIG.DEFAULT_SEED;

state.seed = seed;
state.quality = quality;

const yieldFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

async function boot() {
  const canvas = document.getElementById('atlas');
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
  });

  // Read saved language pref early so boot status messages match the player's language
  let initialLang = 'en';
  try {
    const raw = localStorage.getItem('leafpath:settings:v1') || localStorage.getItem('papertrails:settings:v1');
    if (raw) {
      const p = JSON.parse(raw);
      if (p && p.language) initialLang = p.language;
    }
  } catch { /* default en */ }
  const i18n = createI18n(initialLang);

  // Create audio & renderer early
  const scene = new THREE.Scene();
  const { renderer, setSize: setRendererSize, setQuality: setRendererQuality } = createRenderer({ canvas, quality });
  const materials = createMaterials({ quality });
  const lights = createLights({ scene, quality });
  const follow = createFollowCamera({ aspect: window.innerWidth / Math.max(1, window.innerHeight) });
  const post = createPost({ renderer, scene, camera: follow.camera, quality });
  const audio = createPaperAudio({ muted });
  const music = createMusic({ audio });
  music.setScene((!isCapture && !pendingEnterSaveId) ? 'menu' : 'game');
  const leafAudio = createLeafAudio({ audio });

  function resize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    setRendererSize(w, h);
    follow.setAspect(w / h);
    post.setSize(w, h);
    bus.emit('resize', { width: w, height: h, dpr: renderer.getPixelRatio() });
  }
  window.addEventListener('resize', () => {
    resize();
    if (mode === 'paused') loop.renderOnce();
  });

  const settingsStore = createSettingsStore({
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
  });

  let mode = isCapture ? 'playing' : 'loading'; // 'loading' | 'menu' | 'transition_in' | 'playing' | 'paused' | 'transition_out'
  let ready = false;
  let camTransT = 1;
  let camTransDir = 'in'; // 'in' (menu -> play) | 'out' (play -> menu)
  let menuUI = null;
  let loop = null;
  let game = null;
  let controls = null;
  let traveller = null;
  let daynight = null;
  let views = null;
  let watercolorForest = null;
  let painterlyGrass = null;
  let watercolorHorizon = null;
  let life = null;
  let world = null;
  let wfc = null;

  function applyBlendedCamera(u) {
    const e = easeInOutCubic(Math.max(0, Math.min(1, u)));
    const C = CONFIG.camera;
    const pose = {
      distance: lerp(MENU_POSE.distance, C.distance, e),
      pitchDeg: lerp(MENU_POSE.pitchDeg, C.pitchDeg, e),
      yawDeg: lerp(MENU_POSE.yawDeg, C.yawDeg, e),
      fov: lerp(MENU_POSE.fov, C.fov, e),
      lookAhead: lerp(MENU_POSE.lookAhead, C.lookAhead, e),
      smoothTime: lerp(MENU_POSE.smoothTime, C.smoothTime, e),
      screenUp: lerp(MENU_POSE.screenUp, C.screenUp, e),
      screenRight: lerp(MENU_POSE.screenRight, C.screenRight, e),
      targetHeight: lerp(MENU_POSE.targetHeight, C.targetHeight, e),
      driftAmp: lerp(MENU_POSE.driftAmp, C.driftAmp, e),
      driftHz: lerp(MENU_POSE.driftHz, C.driftHz, e),
      zone: e > 0.98,
      firstPerson: false,
    };
    follow.setPose(e >= 1 ? null : pose);
  }

  function enterPlayWithFade(saveEntry, snapPlayerToSave = false) {
    if (!game || !traveller) return;
    audio.unlock();
    music.setScene('game');
    if (saveEntry) {
      game.progress.bindSave(saveEntry);
      menuUI.setActiveSaveId(saveEntry.id);
      if (snapPlayerToSave && Number.isFinite(saveEntry.x) && Number.isFinite(saveEntry.z)) {
        traveller.teleport(saveEntry.x, saveEntry.z);
        if (daynight) daynight.set(!!saveEntry.night, true);
        world.settle();
        if (watercolorForest) watercolorForest.settle(traveller.position);
        if (painterlyGrass) painterlyGrass.settle(traveller.position);
        if (watercolorHorizon) watercolorHorizon.settle(traveller.position, follow.camera);
      }
    }
    views.set(0, true);
    mode = 'transition_in';
    camTransDir = 'in';
    camTransT = 0;
    menuUI.showMainMenu(false);
    game.setTracking(true);
    controls.setEnabled(true);
  }

  function reloadIntoSave(saveId) {
    try {
      sessionStorage.setItem(ENTER_SAVE_SESSION_KEY, saveId);
    } catch { /* ignore */ }
    location.reload();
  }

  if (!isCapture) {
    menuUI = createMenuUI({
      i18n,
      settingsStore,
      audio,
      music,
      activeSaveId: bootSave ? bootSave.id : null,
      onContinue(latest) {
        if (!latest) return;
        if (latest.seed !== seed) {
          reloadIntoSave(latest.id);
          return;
        }
        enterPlayWithFade(latest, false);
      },
      onNewGame() {
        const existing = saveStore.listSaves();
        if (existing.length === 0) {
          const p = traveller.position;
          const b = biomeAt(seed, Math.round(p.x / TILE_SIZE), Math.round(p.z / TILE_SIZE));
          const created = game.progress.bindFresh({
            seed,
            x: p.x,
            z: p.z,
            heading: traveller.heading,
            night: !!(daynight && daynight.night),
            biome: b,
          });
          menuUI.setActiveSaveId(created.id);
          enterPlayWithFade(null, false);
        } else {
          const created = saveStore.createSave({
            seed: saveStore.generateRandomSeed(),
            x: 0,
            z: 0,
            biome: 'heartland',
          });
          reloadIntoSave(created.id);
        }
      },
      onLoadSave(sv) {
        if (!sv) return;
        saveStore.setLatest(sv.id);
        if (sv.seed !== seed) {
          reloadIntoSave(sv.id);
          return;
        }
        enterPlayWithFade(sv, true);
      },
      onResume() {
        resumeFromPause();
      },
      onQuitToMenu() {
        quitToMenu();
      },
      onPreviewVisualChange() {
        if (mode === 'paused' && loop) loop.renderOnce();
      },
    });
    menuUI.setLoadingProgress(8, i18n.t('loading.assets'));
  }

  await yieldFrame();
  const assets = await loadAssets({ materials, renderer, quality });
  materials.setTextures(assets.textures);

  if (menuUI) menuUI.setLoadingProgress(28, i18n.t('loading.terrain'));
  await yieldFrame();

  wfc = createWFC({ seed });
  world = createWorld({ scene, assets, wfc, materials, quality });
  traveller = createTraveller({ scene, assets, world, materials });
  controls = createControls({ domElement: canvas, camera: follow.camera, traveller, world });
  views = createViews({ follow });
  daynight = createDayNight({
    scene,
    night: params.get('night') === '1' || Boolean(bootSave && bootSave.night),
  });
  const wcCfg = CONFIG.world.watercolor || {};
  life = params.get('life') === '0' || CONFIG.life.enabled === false
    ? null
    : createLife({ scene, assets, wfc, world, daynight, camera: follow.camera, quality, seed });

  game = createGame({
    scene,
    renderer,
    world,
    wfc,
    traveller,
    follow,
    controls,
    lights,
    post,
    daynight,
    music,
    audio,
    life,
    assets,
    materials,
    seed,
    saveId: bootSave ? bootSave.id : null,
    quality,
  });
  game.atlasmap.setCanOpen(() => mode === 'playing');

  if (menuUI) menuUI.setLoadingProgress(44, i18n.t('loading.forest'));
  await yieldFrame();

  watercolorForest = wcCfg.enabled ? createWatercolorForest({ scene, world, wfc, lights, daynight, quality }) : null;
  if (watercolorForest) world.setExternalClearance(watercolorForest.trunkClearance);
  painterlyGrass = wcCfg.enabled ? createPainterlyGrass({ scene, world, wfc, lights, daynight, forest: watercolorForest, quality }) : null;
  watercolorHorizon = wcCfg.enabled ? createWatercolorHorizon({ scene, wfc, lights, daynight }) : null;
  follow.setAssistGate(() => mode !== 'playing' || game.modal());

  // ---- First-person mouse-look toggle ----
  const fpHintStyle = document.createElement('style');
  fpHintStyle.textContent = `
#pt-fp-hint {
  position: fixed; left: 50%; bottom: 18px; transform: translateX(-50%); z-index: 8200;
  padding: 6px 14px; border-radius: 999px;
  background: rgba(11, 20, 16, 0.82); color: #dce7ef;
  border: 1px solid rgba(154, 214, 140, 0.25);
  font: 600 11.5px/1.2 ui-monospace, SFMono-Regular, Consolas, monospace;
  pointer-events: none; user-select: none; display: none;
  backdrop-filter: blur(8px); box-shadow: 0 4px 16px rgba(0, 0, 0, 0.42);
}
#pt-fp-hint.on { display: block; }
#pt-fp-hint.active { border-color: rgba(136, 223, 78, 0.72); color: #d8f8c8; }
`;
  document.head.appendChild(fpHintStyle);
  const fpHintEl = document.createElement('div');
  fpHintEl.id = 'pt-fp-hint';
  document.body.appendChild(fpHintEl);

  let fpMouseLook = false;
  let fpPointerLocked = false;
  let fpLastX = null;
  let fpLastY = null;

  function syncFpHint() {
    const inFp = mode === 'playing' && follow.isFirstPerson;
    fpHintEl.classList.toggle('on', inFp);
    fpHintEl.classList.toggle('active', inFp && fpMouseLook);
    if (!inFp) return;
    fpHintEl.textContent = fpMouseLook
      ? 'Mouse Look Active · Middle-Click or Esc to release'
      : 'First Person · Middle-Click to look around · WASD to move';
  }

  function setFpMouseLook(on, wantLock = true) {
    const next = !!on && follow.isFirstPerson && mode === 'playing';
    fpMouseLook = next;
    state.fpMouseLook = next;
    fpLastX = null;
    fpLastY = null;
    if (next) {
      canvas.style.cursor = 'none';
      if (wantLock && typeof canvas.requestPointerLock === 'function') {
        try {
          const res = canvas.requestPointerLock();
          if (res && typeof res.catch === 'function') res.catch(() => {});
        } catch {}
      }
    } else {
      if (document.pointerLockElement === canvas && typeof document.exitPointerLock === 'function') {
        try { document.exitPointerLock(); } catch {}
      }
      settingsStore.applyCursor();
    }
    syncFpHint();
  }

  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    if (locked) {
      fpPointerLocked = true;
    } else if (fpPointerLocked) {
      fpPointerLocked = false;
      if (fpMouseLook) setFpMouseLook(false, false);
    }
  });

  // Free camera: wheel zoom + right/middle-button drag to orbit; First-person: middle-click toggles mouse look.
  let orbitPtr = null;
  let orbitX = 0;
  let orbitY = 0;
  canvas.addEventListener('mousedown', (e) => {
    if (follow.isFirstPerson && e.button === 1) e.preventDefault();
  });
  canvas.addEventListener('auxclick', (e) => {
    if (follow.isFirstPerson && e.button === 1) e.preventDefault();
  });
  canvas.addEventListener('wheel', (e) => {
    if (mode !== 'playing' || game.modal() || follow.isFirstPerson || !settingsStore.freecam) return;
    e.preventDefault();
    follow.addZoom(Math.sign(e.deltaY) * 1.15);
  }, { passive: false });
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'playing' || game.modal()) return;
    if (follow.isFirstPerson) {
      if (e.button === 1) {
        e.preventDefault();
        setFpMouseLook(!fpMouseLook, true);
      }
      return;
    }
    if (!settingsStore.freecam || (e.button !== 2 && e.button !== 1)) return;
    orbitPtr = e.pointerId;
    orbitX = e.clientX;
    orbitY = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch {}
  });
  window.addEventListener('pointermove', (e) => {
    if (mode !== 'playing') return;
    if (follow.isFirstPerson) {
      if (!fpMouseLook || game.modal() || devPanel.open() || konohaPanel.open()) return;
      let dx = 0;
      let dy = 0;
      if (document.pointerLockElement === canvas) {
        dx = e.movementX || 0;
        dy = e.movementY || 0;
      } else {
        if (fpLastX !== null && fpLastY !== null) {
          dx = e.clientX - fpLastX;
          dy = e.clientY - fpLastY;
        } else {
          dx = e.movementX || 0;
          dy = e.movementY || 0;
        }
        fpLastX = e.clientX;
        fpLastY = e.clientY;
      }
      if (dx || dy) follow.addFirstPersonLook(-dx * 0.22, -dy * 0.18);
      return;
    }
    if (orbitPtr === null || e.pointerId !== orbitPtr) return;
    const dx = e.clientX - orbitX;
    const dy = e.clientY - orbitY;
    orbitX = e.clientX;
    orbitY = e.clientY;
    follow.addOrbit(-dx * 0.28, dy * 0.22);
  });
  const stopOrbit = (e) => { if (orbitPtr !== null && e.pointerId === orbitPtr) orbitPtr = null; };
  window.addEventListener('pointerup', stopOrbit);
  window.addEventListener('pointercancel', stopOrbit);
  window.addEventListener('blur', () => { if (fpMouseLook) setFpMouseLook(false, false); });

  function pauseGame() {
    if (mode !== 'playing') return;
    if (fpMouseLook) setFpMouseLook(false, false);
    game.progress.saveNow();
    mode = 'paused';
    controls.setEnabled(false);
    audio.setPaused(true);
    music.setPaused(true);
    leafAudio.setPaused(true);
    if (menuUI) menuUI.showPauseMenu(true);
    syncFpHint();
    loop.stop();
  }

  function resumeFromPause() {
    if (mode !== 'paused') return;
    if (menuUI) menuUI.showPauseMenu(false);
    audio.setPaused(false);
    music.setPaused(false);
    leafAudio.setPaused(false);
    controls.setEnabled(true);
    mode = 'playing';
    syncFpHint();
    loop.start();
  }

  function quitToMenu() {
    if (mode !== 'paused' && mode !== 'playing') return;
    if (fpMouseLook) setFpMouseLook(false, false);
    game.progress.saveNow();
    if (menuUI) menuUI.showPauseMenu(false);
    audio.setPaused(false);
    music.setPaused(false);
    leafAudio.setPaused(false);
    game.setTracking(false);
    controls.setEnabled(false);
    if (game.atlasmap.open) game.atlasmap.show(false);
    views.set(0, true);
    mode = 'transition_out';
    camTransDir = 'out';
    camTransT = 0;
    syncFpHint();
    music.setScene('menu');
    loop.start();
    if (menuUI) menuUI.showMainMenu(true);
  }

  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

    if (e.code === 'Escape') {
      if (devPanel.open() || konohaPanel.open() || game.atlasmap.open) return;
      if (menuUI && menuUI.handleEscape()) {
        e.preventDefault();
        return;
      }
      if (mode === 'playing') {
        e.preventDefault();
        pauseGame();
        return;
      }
      if (mode === 'paused') {
        e.preventDefault();
        resumeFromPause();
        return;
      }
    }

    if (mode !== 'playing' || game.modal()) return;
    if (e.code === 'KeyN') daynight.toggle();
    else if (e.code === 'KeyV') views.next();
    else if (e.code === 'KeyR' && settingsStore.freecam) follow.resetCamera();
  });

  // Tab visibility: save progress and pause rendering/logo when tab is hidden
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (game) game.progress.saveNow();
      if (loop && loop.running) loop.stop();
      if (menuUI) menuUI.pauseLogo();
    } else {
      if (mode !== 'paused' && mode !== 'loading' && loop && !loop.running) loop.start();
      if (menuUI) menuUI.resumeLogoIfOpen();
    }
  });

  const plainDepth = new THREE.MeshDepthMaterial();
  scene.traverse((o) => {
    if (o.isMesh && !o.isBatchedMesh && !o.isInstancedMesh && o.castShadow && !o.customDepthMaterial) {
      o.customDepthMaterial = plainDepth;
    }
  });

  // ---- Simulation Tick ----
  const idle = { x: 0, z: 0 };
  const _right = new THREE.Vector3();
  const _sunDir = new THREE.Vector3(-0.6, 0.7, 0.3).normalize();
  const _travExtra = {
    camPos: null,
    sunDir: _sunDir,
    nearTree: null,
    nearTrunk: null,
    nearBush: null,
    jumpPressed: false,
    jumpHeld: false,
    gust: false,
    assemble: false,
    dance: false,
    sprout: false,
  };
  let prevFp = false;
  let savedTravellerVis = true;

  function update(dt) {
    state.time = loop.time;
    state.frame = loop.frame;
    const input = controls.getInput(dt) || idle;
    const actions = controls.consumeActions ? controls.consumeActions() : null;
    const modalOpen = mode !== 'playing' || game.modal();

    _sunDir.copy(lights.key.position).sub(lights.key.target.position);
    if (_sunDir.lengthSq() > 1e-6) _sunDir.normalize();
    _travExtra.camPos = follow.camera.position;
    _travExtra.nearTree = watercolorForest && watercolorForest.nearestTree
      ? watercolorForest.nearestTree(traveller.position.x, traveller.position.z, 1.75)
      : null;
    _travExtra.nearTrunk = watercolorForest && watercolorForest.nearestTrunk
      ? watercolorForest.nearestTrunk(traveller.position.x, traveller.position.z, 0.85)
      : null;
    _travExtra.nearBush = watercolorForest && watercolorForest.nearestBush
      ? watercolorForest.nearestBush(traveller.position.x, traveller.position.z, 1.05)
      : null;
    _travExtra.jumpPressed = !modalOpen && !!(actions && actions.jump);
    _travExtra.jumpHeld = !modalOpen && !!controls.jumpHeld;
    _travExtra.gust = !modalOpen && !!(actions && actions.gust);
    _travExtra.assemble = !modalOpen && !!(actions && actions.assemble);
    _travExtra.dance = !modalOpen && !!(actions && actions.dance);
    _travExtra.sprout = !modalOpen && !!(actions && actions.sprout);

    traveller.update(dt, modalOpen ? idle : input, _travExtra);
    const p = traveller.position;
    const t = state.traveller;
    t.x = p.x; t.y = p.y; t.z = p.z;
    t.dirX = traveller.moveDir.x; t.dirZ = traveller.moveDir.z; t.speed = traveller.speed;

    _right.setFromMatrixColumn(follow.camera.matrixWorld, 0);
    const rl = hypot2(_right.x, _right.z) || 1;
    state.listener.x = p.x; state.listener.z = p.z;
    state.listener.rightX = _right.x / rl; state.listener.rightZ = _right.z / rl;

    world.update(dt, p, traveller.moveDir);

    if (mode === 'transition_in') {
      camTransT = Math.min(1, camTransT + dt / 0.85);
      applyBlendedCamera(camTransT);
      if (camTransT >= 1) {
        mode = 'playing';
        follow.setPose(null);
      }
    } else if (mode === 'transition_out') {
      camTransT = Math.min(1, camTransT + dt / 0.75);
      applyBlendedCamera(1 - camTransT);
      if (camTransT >= 1) {
        mode = 'menu';
        follow.setPose(MENU_POSE);
      }
    } else if (mode === 'playing') {
      views.update(dt);
    }

    follow.update(dt, traveller);

    const fp = follow.isFirstPerson;
    if (fp && !prevFp) {
      savedTravellerVis = traveller.group.visible;
      traveller.group.visible = false;
      prevFp = true;
      setFpMouseLook(false, false);
    } else if (!fp && prevFp) {
      traveller.group.visible = savedTravellerVis;
      prevFp = false;
      setFpMouseLook(false, false);
    }
    if (fp && fpMouseLook && (game.modal() || mode !== 'playing')) setFpMouseLook(false, false);

    daynight.update(dt);
    if (life) life.update(dt, p, follow.camera);
    state.nightMix = life ? life.night : (daynight.night ? 1 : 0);
    game.update(dt);
    lights.update(dt, traveller, follow.camera);
    if (lights.lantern) {
      const flicker = 1.0 + 0.06 * Math.sin(state.time * 5.2) + 0.04 * Math.sin(state.time * 8.9 + 1.1);
      lights.lantern.intensity *= flicker;
    }
    if (watercolorForest) watercolorForest.update(dt, p);
    if (painterlyGrass) painterlyGrass.update(dt, p);
    if (watercolorHorizon) watercolorHorizon.update(dt, p, follow.camera);

    if (mode === 'playing' && leafAudio && traveller.getLeafState) {
      const ls = traveller.getLeafState();
      const fStats = watercolorForest ? watercolorForest.stats() : null;
      leafAudio.update(dt, {
        speed: traveller.speed,
        walkSpeed: CONFIG.player.speed,
        runSpeed: CONFIG.player.speed * (CONFIG.player.runMul ?? 1.8),
        resource: ls.resource,
        wetness: ls.wetness,
        inWater: ls.inWater,
        surface: ls.surface,
        isJumping: ls.isJumping,
        isGliding: ls.isGliding,
        danceAmt: ls.danceAmt,
        yawRate: ls.yawRate,
        justJumped: ls.justJumped,
        justLanded: ls.justLanded,
        landImpact: ls.landImpact,
        justBrushedTrunk: ls.justBrushedTrunk,
        justLeftTrunk: ls.justLeftTrunk,
        touchingTrunk: ls.touchingTrunk,
        trunkBump: ls.trunkBump,
        inBush: ls.inBush,
        bushOverlap: ls.bushOverlap,
        justEnteredBush: ls.justEnteredBush,
        justLeftBush: ls.justLeftBush,
        allowAbsorb: ls.allowAbsorb,
        windStrength: watercolorForest ? watercolorForest.settings.windStrength : 1.0,
        forestDensity: fStats ? Math.min(1, fStats.totalVisible / 24) : 0.45,
        gustTriggered: _travExtra.gust,
        assembleTriggered: _travExtra.assemble,
      });
    }
    materials.update(dt);
    settingsStore.update(dt);
    devPanel.update(dt);
    konohaPanel.update(dt);
  }

  function render(dt) {
    post.setFocus(follow.focusPoint);
    post.render(dt);
  }

  loop = createLoop({ update, render });

  const fpControl = {
    get active() { return fpMouseLook; },
    set(v) { setFpMouseLook(v, false); },
  };
  const canOpenDev = () => mode === 'playing';
  const devPanel = createDevPanel({
    renderer, scene, world, wfc, traveller, follow, lights, post, daynight,
    life, game, views, music, audio, settingsStore,
    watercolorForest, painterlyGrass, watercolorHorizon, fpControl, canOpenDev,
  });
  const konohaPanel = createKonohaPanel({ traveller, fpControl, settingsStore, canOpenDev });
  window.__atlasDev = devPanel;
  window.__konohaDev = konohaPanel;
  window.__leafpath = {
    get mode() { return mode; },
    get ready() { return ready; },
    get loopRunning() { return loop.running; },
    get saveId() { return game.progress.saveId; },
    get mapView() { return game.atlasmap.view; },
    get playerTile() { return { x: traveller.position.x / TILE_SIZE, z: traveller.position.z / TILE_SIZE }; },
    get playerY() { return traveller.position.y; },
    get lifeInfo() { return life ? { mode: life.weatherMode, birdsOnly: life.birdsOnly, densities: life.densities(), stats: life.stats() } : null; },
    toggleNight() { if (daynight) daynight.toggle(); },
    get musicScene() { return music.scene; },
    get musicTrack() { return music.track; },
    get audioState() { return audio.context?.state ?? null; },
    nextTrack: () => music.nextTrack(),
    pauseGame,
    resumeFromPause,
    quitToMenu,
  };

  let stateHooked = false;
  function syncMenuAudio() {
    if (audio.context && !stateHooked) {
      stateHooked = true;
      audio.context.addEventListener('statechange', () => {
        if (menuUI && menuUI.syncAudioState) menuUI.syncAudioState();
      });
    }
    if (menuUI && menuUI.syncAudioState) menuUI.syncAudioState();
    if (audio.context && audio.context.state === 'running') {
      window.removeEventListener('pointerdown', onUnlockGesture, true);
      window.removeEventListener('keydown', onUnlockGesture, true);
    }
  }
  function onUnlockGesture() {
    audio.unlock();
    music.refresh();
    syncMenuAudio();
  }
  window.addEventListener('pointerdown', onUnlockGesture, { capture: true, passive: true });
  window.addEventListener('keydown', onUnlockGesture, { capture: true, passive: true });

  function initialPosition() {
    if (bootSave && Number.isFinite(bootSave.x) && Number.isFinite(bootSave.z)) {
      return [bootSave.x, bootSave.z];
    }
    const x = 0;
    const z = 0;
    if (world.isWalkable(x, z)) return [x, z];
    for (let r = 0.25; r <= TILE_SIZE * 3; r += 0.25) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const nx = x + Math.cos(a) * r;
        const nz = z + Math.sin(a) * r;
        if (world.isWalkable(nx, nz)) return [nx, nz];
      }
    }
    return [x, z];
  }

  // ---- Finish world bake & initial camera setup ----
  if (menuUI) menuUI.setLoadingProgress(58, i18n.t('loading.book'));
  await yieldFrame();
  if (world.book && world.book.bakeAsync) {
    await world.book.bakeAsync(renderer, (f) => {
      if (menuUI) menuUI.setLoadingProgress(58 + f * 20, i18n.t('loading.book'));
    }, 5);
  }

  if (menuUI) menuUI.setLoadingProgress(80, i18n.t('loading.trees'));
  await yieldFrame();
  resize();

  const [sx, sz] = initialPosition();
  traveller.teleport(sx, sz);
  controls.clearTarget();

  if (!isCapture && !pendingEnterSaveId) {
    controls.setEnabled(false);
    game.setTracking(false);
    follow.setPose(MENU_POSE);
  } else {
    controls.setEnabled(true);
    game.setTracking(true);
    follow.setPose(null);
  }

  update(0);
  follow.snap(traveller);
  _right.setFromMatrixColumn(follow.camera.matrixWorld, 0);
  const rlen = hypot2(_right.x, _right.z) || 1;
  state.listener.rightX = _right.x / rlen;
  state.listener.rightZ = _right.z / rlen;
  if (world.faceCamera) world.faceCamera();
  if (life) life.update(0, traveller.position, follow.camera);
  lights.update(0, traveller, follow.camera);
  world.settle();
  if (watercolorForest) watercolorForest.settle(traveller.position);
  if (painterlyGrass) painterlyGrass.settle(traveller.position);
  if (watercolorHorizon) watercolorHorizon.settle(traveller.position, follow.camera);

  if (menuUI) menuUI.setLoadingProgress(88, i18n.t('loading.shaders'));
  await yieldFrame();
  try {
    if (typeof renderer.compileAsync === 'function') {
      await Promise.race([
        renderer.compileAsync(scene, follow.camera),
        new Promise((r) => setTimeout(r, 6000)),
      ]);
    } else {
      renderer.compile(scene, follow.camera);
    }
  } catch (e) {
    console.warn('[atlas] shader precompile fallback', e);
  }

  if (menuUI) menuUI.setLoadingProgress(96, i18n.t('loading.firstFrame'));
  await yieldFrame();
  render(0);
  await yieldFrame();
  update(1 / 60);
  render(1 / 60);
  await yieldFrame();

  ready = true;
  mode = (!isCapture && !pendingEnterSaveId) ? 'menu' : 'playing';
  if (!isCapture && !muted) {
    audio.unlock();
    music.refresh();
    syncMenuAudio();
  }
  if (menuUI) {
    menuUI.setLoadingProgress(100, i18n.t('loading.ready'));
    menuUI.markReady();
    if (pendingEnterSaveId) {
      menuUI.showMainMenu(false);
    }
    if (menuUI.syncAudioState) menuUI.syncAudioState();
  }

  if (isCapture) {
    window.__paperCapture = {
      settle() {
        world.settle();
        if (watercolorForest) watercolorForest.settle(traveller.position);
        if (painterlyGrass) painterlyGrass.settle(traveller.position);
        if (watercolorHorizon) watercolorHorizon.settle(traveller.position, follow.camera);
        lights.update(0, traveller, follow.camera);
        render(0);
      },
      setNight(night) {
        daynight.set(night, true);
        daynight.update(0);
        if (watercolorForest) watercolorForest.update(0, traveller.position);
        if (painterlyGrass) painterlyGrass.update(0, traveller.position);
        if (watercolorHorizon) watercolorHorizon.update(0, traveller.position, follow.camera);
        lights.update(0, traveller, follow.camera);
        render(0);
      },
      setBloom(value) { state.visuals.bloom = value; render(0); },
      getState() {
        return {
          frame: state.frame,
          time: state.time,
          traveller: { ...state.traveller },
          night: daynight.night,
          mapOpen: game.atlasmap.open,
          audio: audio.context?.state ?? null,
        };
      },
    };
  }

  loop.start();

  // Error hook stored on window in case outer catch needs it
  window.__leafpathShowError = (err) => {
    if (menuUI) menuUI.showLoadError(err);
  };
}

boot().catch((err) => {
  console.error('[leafpath] boot failed', err);
  if (window.__leafpathShowError) window.__leafpathShowError(err);
  throw err;
});
