// Pop-up Atlas composition root.
// URL params: ?seed=N  ?quality=low|med|high  ?mute=1  ?hint=0  ?night=1  ?life=0  ?animals=0
import * as THREE from 'three';
import { CONFIG, QUALITY, TILE_SIZE } from './core/config.js';
import { bus } from './core/events.js';
import { state } from './core/state.js';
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
import { createWorldBees } from './life/pollinators.js';
import { createLife } from './life/life.js';
import { createAnimals } from './life/animals.js';
import { createGame } from './game/index.js';
import { createViews } from './camera/views.js';
import { createSettingsStore } from './ui/settings.js';
import { createWatercolorForest } from './watercolor/forest.js';
import { createPainterlyGrass } from './watercolor/grass.js';
import { createWatercolorHorizon } from './watercolor/horizon.js';
import { createDevPanel } from './ui/devpanel.js';
import { createKonohaPanel } from './ui/konohapanel.js';
// Allocation-free two-dimensional length.
const hypot2 = (a, b) => Math.sqrt(a * a + b * b);

const params = new URLSearchParams(location.search);
const seedParam = parseInt(params.get('seed') ?? '', 10);
const seed = Number.isFinite(seedParam) ? seedParam : CONFIG.DEFAULT_SEED;
const quality = QUALITY[params.get('quality')] ? params.get('quality') : CONFIG.DEFAULT_QUALITY;
const muted = params.get('mute') === '1';
const showHint = params.get('hint') !== '0';

state.seed = seed;
state.quality = quality;

const loaderEl = document.getElementById('pt-loader');
const loaderStatusEl = document.getElementById('pt-loader-status');
const loaderBarEl = document.getElementById('pt-loader-bar');
const loaderPctEl = document.getElementById('pt-loader-pct');
const loaderErrEl = document.getElementById('pt-loader-err');
const loaderErrMsgEl = document.getElementById('pt-loader-err-msg');

function setLoadProgress(pct, msg) {
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  if (loaderBarEl) loaderBarEl.style.width = `${clamped}%`;
  if (loaderPctEl) loaderPctEl.textContent = `${clamped}%`;
  if (loaderStatusEl && msg) loaderStatusEl.textContent = msg;
}

function showLoadError(err) {
  if (!loaderEl) return;
  loaderEl.classList.remove('done');
  if (loaderStatusEl) loaderStatusEl.textContent = 'Không thể khởi tạo trò chơi';
  if (loaderErrMsgEl) loaderErrMsgEl.textContent = String((err && err.message) || err || 'Lỗi WebGL không xác định');
  if (loaderErrEl) loaderErrEl.style.display = 'flex';
}

function hideLoader(instant = false) {
  if (!loaderEl) return;
  if (instant) {
    loaderEl.remove();
    return;
  }
  loaderEl.classList.add('done');
  setTimeout(() => loaderEl.remove(), 520);
}

const yieldFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

async function boot() {
  const canvas = document.getElementById('atlas');
  const hint = document.getElementById('hint');
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
  });

  setLoadProgress(10, 'Đang tải mô hình & chất liệu giấy...');
  await yieldFrame();

  const scene = new THREE.Scene();
  const { renderer, setSize: setRendererSize, setQuality: setRendererQuality } = createRenderer({ canvas, quality });
  const materials = createMaterials({ quality });
  const assets = await loadAssets({ materials, renderer, quality });
  materials.setTextures(assets.textures);

  setLoadProgress(28, 'Đang dựng địa hình & bản đồ thế giới...');
  await yieldFrame();

  const lights = createLights({ scene, quality });
  const wfc = createWFC({ seed });
  const world = createWorld({ scene, assets, wfc, materials, quality });
  const traveller = createTraveller({ scene, assets, world, materials });
  const follow = createFollowCamera({ aspect: window.innerWidth / Math.max(1, window.innerHeight) });
  const controls = createControls({ domElement: canvas, camera: follow.camera, traveller });
  const views = createViews({ follow }); // V cycles camera views
  const post = createPost({ renderer, scene, camera: follow.camera, quality });
  const audio = createPaperAudio({ muted });
  const music = createMusic({ audio });
  const leafAudio = createLeafAudio({ audio });
  const daynight = createDayNight({ scene, night: params.get('night') === '1' });
  const wcCfg = CONFIG.world.watercolor || {};
  // ambient life + weather (leaves, snow, rain, birds, chimney smoke, fireflies ...): 2 draw calls; ?life=0 disables it
  const life = params.get('life') === '0' || CONFIG.life.enabled === false ? null : createLife({ scene, assets, wfc, world, daynight, camera: follow.camera, quality, seed });
  const skipAnimals = wcCfg.enabled && wcCfg.hideAnimals && params.get('animals') !== '1';
  const bees = life && !skipAnimals && !(wcCfg.enabled && wcCfg.hideBees) && params.get('animals') !== '0' ? createWorldBees(scene,wfc,seed) : null;
  // living animals (cats, sheep, hens, ducks ...): cut-paper cards on risen tiles, 2 draw calls; ?animals=0 disables them
  const animals = skipAnimals || params.get('animals') === '0' || CONFIG.animals.enabled === false ? null : createAnimals({ scene, renderer, world, wfc, traveller, daynight, assets, seed, quality });
  // Gameplay progress is saved independently for each world seed.
  const game = createGame({ scene, renderer, world, wfc, traveller, follow, controls, lights, post, daynight, music, audio, life, assets, materials, seed, quality });
  if (wcCfg.enabled && wcCfg.hideScraps && game.scraps && game.scraps.mesh) {
    game.scraps.mesh.visible = false;
  }

  setLoadProgress(44, 'Đang tạo rừng cây màu nước & đồng cỏ...');
  await yieldFrame();

  const watercolorForest = wcCfg.enabled ? createWatercolorForest({ scene, world, wfc, lights, daynight, quality }) : null;
  if (watercolorForest) world.setExternalClearance(watercolorForest.trunkClearance);
  const painterlyGrass = wcCfg.enabled ? createPainterlyGrass({ scene, world, wfc, lights, daynight, forest: watercolorForest, quality }) : null;
  const watercolorHorizon = wcCfg.enabled ? createWatercolorHorizon({ scene, wfc, lights, daynight }) : null;
  follow.setAssistGate(game.modal);

  // ---- First-person mouse-look toggle (middle mouse / scroll wheel click) + status pill ----
  const fpHintStyle = document.createElement('style');
  fpHintStyle.textContent = `
#pt-fp-hint {
  position: fixed; left: 50%; bottom: 18px; transform: translateX(-50%); z-index: 8200;
  padding: 6px 14px; border-radius: 999px;
  background: rgba(15, 20, 24, 0.82); color: #dce7ef;
  border: 1px solid rgba(255, 255, 255, 0.18);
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
    const inFp = follow.isFirstPerson;
    fpHintEl.classList.toggle('on', inFp);
    fpHintEl.classList.toggle('active', inFp && fpMouseLook);
    if (!inFp) return;
    fpHintEl.textContent = fpMouseLook
      ? 'Đang xoay camera · Nhấn nút cuộn (Scroll) hoặc Esc để thả chuột'
      : 'Góc nhìn thứ 1 · Nhấn nút cuộn (Scroll) để bật xoay camera · WASD di chuyển';
  }

  function setFpMouseLook(on, wantLock = true) {
    const next = !!on && follow.isFirstPerson;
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
      if (typeof settingsStore !== 'undefined') settingsStore.applyCursor();
      else canvas.style.cursor = 'default';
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
  let orbitPtr = null; let orbitX = 0; let orbitY = 0;
  canvas.addEventListener('mousedown', (e) => {
    if (follow.isFirstPerson && e.button === 1) e.preventDefault();
  });
  canvas.addEventListener('auxclick', (e) => {
    if (follow.isFirstPerson && e.button === 1) e.preventDefault();
  });
  canvas.addEventListener('wheel', (e) => {
    if (game.modal() || follow.isFirstPerson || !settingsStore.freecam) return;
    e.preventDefault();
    follow.addZoom(Math.sign(e.deltaY) * 1.15);
  }, { passive: false });
  canvas.addEventListener('pointerdown', (e) => {
    if (game.modal()) return;
    if (follow.isFirstPerson) {
      if (e.button === 1) {
        e.preventDefault();
        setFpMouseLook(!fpMouseLook, true);
      }
      return;
    }
    if (!settingsStore.freecam || (e.button !== 2 && e.button !== 1)) return;
    orbitPtr = e.pointerId; orbitX = e.clientX; orbitY = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch {}
  });
  window.addEventListener('pointermove', (e) => {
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
    const dx = e.clientX - orbitX; const dy = e.clientY - orbitY;
    orbitX = e.clientX; orbitY = e.clientY;
    follow.addOrbit(-dx * 0.28, dy * 0.22);
  });
  const stopOrbit = (e) => { if (orbitPtr !== null && e.pointerId === orbitPtr) orbitPtr = null; };
  window.addEventListener('pointerup', stopOrbit);
  window.addEventListener('pointercancel', stopOrbit);
  window.addEventListener('blur', () => { if (fpMouseLook) setFpMouseLook(false, false); });
  // N: day / night, M: music on / off (keys only - no on-screen UI)
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyN') daynight.toggle();
    else if (e.code === 'KeyV' && !game.modal()) views.next();
    else if (e.code === 'KeyM') music.toggle();
    else if (e.code === 'KeyR' && !game.modal() && settingsStore.freecam) follow.resetCamera();
  });

  // The tiles cast shadows through BatchedMeshes, everything else through plain meshes.
  // three uses ONE internal depth material for all shadow casters and re-derives its whole program-parameter
  // set whenever the object class flips (batched <-> plain) - twice per frame, ~6 kB of garbage each frame.
  // A second, identical depth material for the plain meshes removes the flip.
  const plainDepth = new THREE.MeshDepthMaterial();
  scene.traverse((o) => { if (o.isMesh && !o.isBatchedMesh && !o.isInstancedMesh && o.castShadow && !o.customDepthMaterial) o.customDepthMaterial = plainDepth; });

  // ---- one simulation tick (order is part of the contract) ------------------------------------
  const idle = { x: 0, z: 0 };
  const _right = new THREE.Vector3();
  const _sunDir = new THREE.Vector3(-0.6, 0.7, 0.3).normalize();
  const _travExtra = { camPos: null, sunDir: _sunDir, nearTree: null, nearTrunk: null, nearBush: null, jumpPressed: false, jumpHeld: false, gust: false, assemble: false, dance: false, sprout: false };
  let prevFp = false;
  let savedTravellerVis = true;

  function update(dt) {
    state.time = loop.time;
    state.frame = loop.frame;
    const input = controls.getInput(dt) || idle;
    const actions = controls.consumeActions ? controls.consumeActions() : null;
    const modalOpen = game.modal();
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
    traveller.update(dt, modalOpen ? idle : input, _travExtra); // No walking while a game modal is open.
    const p = traveller.position;
    const t = state.traveller;
    t.x = p.x; t.y = p.y; t.z = p.z;
    t.dirX = traveller.moveDir.x; t.dirZ = traveller.moveDir.z; t.speed = traveller.speed;
    _right.setFromMatrixColumn(follow.camera.matrixWorld, 0);
    const rl = hypot2(_right.x, _right.z) || 1;
    state.listener.x = p.x; state.listener.z = p.z;
    state.listener.rightX = _right.x / rl; state.listener.rightZ = _right.z / rl;
    world.update(dt, p, traveller.moveDir);
    views.update(dt);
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
    if (fp && fpMouseLook && game.modal()) setFpMouseLook(false, false);
    daynight.update(dt);
    if (life) life.update(dt, p, follow.camera);
    state.nightMix = life ? life.night : (daynight.night ? 1 : 0);
    if (bees) bees(state.time,p,daynight.night);
    if (animals) animals.update(dt);
    game.update(dt);
    lights.update(dt, traveller, follow.camera);
    // Gentle organic firefly-swarm flicker on the traveller's warm lantern light
    if (lights.lantern) {
      const flicker = 1.0 + 0.06 * Math.sin(state.time * 5.2) + 0.04 * Math.sin(state.time * 8.9 + 1.1);
      lights.lantern.intensity *= flicker;
    }
    if (watercolorForest) watercolorForest.update(dt, p);
    if (painterlyGrass) painterlyGrass.update(dt, p);
    if (watercolorHorizon) watercolorHorizon.update(dt, p, follow.camera);
    if (leafAudio && traveller.getLeafState) {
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
    game.atlasmap.render(); // Drawn over the finished frame; no-op while closed.
  }

  const loop = createLoop({ update, render });

  // ---- resize -----------------------------------------------------------------------------------
  function resize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    setRendererSize(w, h);
    follow.setAspect(w / h);
    post.setSize(w, h);
    bus.emit('resize', { width: w, height: h, dpr: renderer.getPixelRatio() });
  }
  window.addEventListener('resize', resize);
  const settingsStore = createSettingsStore({ canvas, setRendererQuality, lights, materials, post, resize, follow });
  if (watercolorForest) watercolorForest.setCastShadows(settingsStore.prefs.treeShadows !== false);
  if (traveller.setCastShadow) traveller.setCastShadow(settingsStore.prefs.travellerShadow !== false);
  if (life && settingsStore.prefs.weatherMode) {
    life.setWeather(settingsStore.prefs.weatherMode);
    life.setWeatherIntensity(settingsStore.prefs.weatherIntensity ?? 1.0);
  }
  if (watercolorHorizon) {
    watercolorHorizon.setCloudsEnabled(settingsStore.prefs.rimCloudsEnabled !== false);
    watercolorHorizon.setCloudOpacity(settingsStore.prefs.edgeCloud ?? 0.92);
  }
  const fpControl = {
    get active() { return fpMouseLook; },
    set(v) { setFpMouseLook(v, false); },
  };
  const devPanel = createDevPanel({ renderer, scene, world, wfc, traveller, follow, lights, post, daynight, life, game, views, music, audio, settingsStore, watercolorForest, painterlyGrass, watercolorHorizon, fpControl });
  const konohaPanel = createKonohaPanel({ traveller, fpControl, settingsStore });
  window.__atlasDev = devPanel;
  window.__konohaDev = konohaPanel;

  // ---- hint (the only on-screen text) -----------------------------------------------------------
  if (showHint) {
    hint.classList.add('on');
    bus.once('input:first', () => hint.classList.remove('on'));
  } else hint.remove();

  // Find a safe initial position without skipping the opening fold animation.
  function initialPosition() {
    const x = 0; const z = 0;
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

  // ---- start ------------------------------------------------------------------------------------------
  setLoadProgress(58, 'Đang in bản đồ trang giấy...');
  await yieldFrame();
  if (world.book && world.book.bakeAsync) {
    await world.book.bakeAsync(renderer, (f) => setLoadProgress(58 + f * 20, 'Đang in bản đồ trang giấy...'), 5);
  }

  setLoadProgress(80, 'Đang sắp xếp cây cối & cỏ quanh điểm xuất phát...');
  await yieldFrame();
  if (animals) await animals.ready;
  resize();
  const [x, z] = initialPosition();
  traveller.teleport(x, z);
  controls.clearTarget();
  update(0);
  follow.snap(traveller);
  _right.setFromMatrixColumn(follow.camera.matrixWorld, 0);
  const rl = hypot2(_right.x, _right.z) || 1;
  state.listener.rightX = _right.x / rl; state.listener.rightZ = _right.z / rl;
  if (world.faceCamera) world.faceCamera();
  if (life) life.update(0, traveller.position, follow.camera);
  lights.update(0, traveller, follow.camera);
  world.settle();
  if (watercolorForest) watercolorForest.settle(traveller.position);
  if (painterlyGrass) painterlyGrass.settle(traveller.position);
  if (watercolorHorizon) watercolorHorizon.settle(traveller.position, follow.camera);

  setLoadProgress(88, 'Đang biên dịch shader đồ họa...');
  await yieldFrame();
  try {
    if (typeof renderer.compileAsync === 'function') await renderer.compileAsync(scene, follow.camera);
    else renderer.compile(scene, follow.camera);
  } catch (e) {
    console.warn('[atlas] shader precompile fallback', e);
  }

  setLoadProgress(95, 'Đang khởi động khung hình đầu tiên...');
  await yieldFrame();
  render(0);
  await yieldFrame();
  update(1 / 60);
  render(1 / 60);
  await yieldFrame();

  setLoadProgress(100, 'Sẵn sàng khám phá!');
  // Deterministic visual inspection without changing the normal opening animation.
  if (params.get('capture') === '1') {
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
      getState() { return { frame: state.frame, time: state.time, traveller: { ...state.traveller }, night: daynight.night, mapOpen: game.atlasmap.open, audio: audio.context?.state ?? null }; },
    };
  }
  loop.start();
  hideLoader(params.get('capture') === '1');
}

(params.get('style') === 'painted'
  ? (hideLoader(true), import('./painted/grove.js').then((m) => m.startGrove()))
  : boot()
).catch((err) => {
  console.error('[atlas] boot failed', err);
  showLoadError(err);
  throw err;
});

