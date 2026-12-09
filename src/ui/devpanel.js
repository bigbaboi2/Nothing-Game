// Unified F3 / F4 / ` Dev & Settings Studio:
// Non-modal right-docked panel merging Dev telemetry, biome/palette controls, tree/wind/grass tuning,
// Depth of Field studio, and all F4 graphics/audio/camera settings across 5 clean tabs.
import { QUALITY, TILE_SIZE } from '../core/config.js';
import { state } from '../core/state.js';
import { BIOMES, findBiome } from '../core/biomes.js';
import { PALETTE_KEYS, getPalette, setPaletteOverride, resetPalettes } from '../watercolor/palettes.js';
import { BASE_FADE } from './settings.js';

const CSS = `
#pt-dev-wrap {
  position: fixed; top: 10px; right: 10px; z-index: 8500;
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 11.5px; color: #eef2f5;
  pointer-events: auto; user-select: none;
}
#pt-dev-pill {
  display: none !important;
}
#pt-dev-pill:hover { background: rgba(28, 38, 44, 0.96); }
#pt-dev-panel {
  display: none; flex-direction: column;
  width: 356px; max-height: calc(100vh - 20px);
  background: rgba(15, 20, 24, 0.92);
  border: 1px solid rgba(154, 214, 140, 0.36);
  border-radius: 10px;
  box-shadow: 0 14px 40px rgba(0, 0, 0, 0.58);
  backdrop-filter: blur(10px);
  overflow: hidden;
}
#pt-dev-wrap.open #pt-dev-pill { display: none; }
#pt-dev-wrap.open #pt-dev-panel { display: flex; }

#pt-dev-head {
  display: flex; align-items: center; justify-content: space-between; gap: 6px;
  padding: 8px 10px; background: rgba(24, 33, 39, 0.96);
  border-bottom: 1px solid rgba(255, 255, 255, 0.09);
}
#pt-dev-head strong { color: #b5ea9e; letter-spacing: 0.05em; font-size: 11.5px; }
.pt-dev-head-acts { display: flex; align-items: center; gap: 4px; }
.pt-dev-mini {
  border: 1px solid rgba(255, 255, 255, 0.18); background: rgba(255, 255, 255, 0.07);
  color: #dbe5ec; border-radius: 5px; padding: 2px 6px; cursor: pointer; font: inherit; font-size: 10.5px;
}
.pt-dev-mini:hover { background: rgba(136, 223, 78, 0.25); color: #fff; }
.pt-dev-mini.on { background: rgba(136, 223, 78, 0.28); border-color: rgba(154, 214, 140, 0.65); color: #d8f8c8; }

#pt-dev-kpis {
  padding: 6px 10px;
  background: rgba(19, 26, 31, 0.85);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  display: flex; flex-direction: column; gap: 4px;
}
.pt-kpi-grid {
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px;
}
.pt-kpi {
  background: rgba(255, 255, 255, 0.04); border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 5px; padding: 3px 6px; display: flex; flex-direction: column;
}
.pt-kpi span.k { font-size: 9px; color: #8c9aa6; text-transform: uppercase; letter-spacing: 0.05em; }
.pt-kpi span.v { font-size: 11px; font-weight: 700; color: #eff5f8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#pt-dev-subline {
  font-size: 10px; color: #95a4b0; display: flex; justify-content: space-between; gap: 6px;
}

#pt-dev-tabs {
  display: grid; grid-template-columns: repeat(5, 1fr); gap: 3px;
  padding: 6px 8px; background: rgba(20, 27, 32, 0.94);
  border-bottom: 1px solid rgba(255, 255, 255, 0.09);
}
.pt-dev-tab {
  border: 1px solid rgba(255, 255, 255, 0.12); background: rgba(255, 255, 255, 0.04);
  color: #aab7c2; border-radius: 6px; padding: 5px 3px;
  cursor: pointer; font: inherit; font-size: 10.2px; font-weight: 600; text-align: center;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.pt-dev-tab:hover { background: rgba(255, 255, 255, 0.10); color: #eef2f5; }
.pt-dev-tab.active {
  background: rgba(136, 223, 78, 0.22); border-color: rgba(154, 214, 140, 0.65); color: #c8f3b2;
}

#pt-dev-body {
  padding: 8px 10px 12px; overflow-y: auto; flex: 1;
  display: flex; flex-direction: column; gap: 8px;
}
.pt-tab-pane { display: none; flex-direction: column; gap: 8px; }
.pt-tab-pane.active { display: flex; }

.pt-dev-sec {
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 7px; padding: 7px 9px;
  display: flex; flex-direction: column; gap: 6px;
}
.pt-dev-sec-t {
  font-size: 10px; font-weight: 700; text-transform: uppercase;
  letter-spacing: 0.08em; color: #9ad68c;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08); padding-bottom: 3px;
}
.pt-dev-checks {
  display: grid; grid-template-columns: 1fr 1fr; gap: 5px 8px;
}
.pt-dev-chk {
  display: flex; align-items: center; gap: 5px; cursor: pointer; font-size: 10.8px; color: #dce4ea;
}
.pt-dev-chk input { accent-color: #88df4e; cursor: pointer; margin: 0; }
.pt-dev-row {
  display: grid; grid-template-columns: 112px 1fr 42px; align-items: center; gap: 6px; font-size: 10.8px;
}
.pt-dev-row label { color: #c9d4dd; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pt-dev-row input[type=range] { width: 100%; accent-color: #88df4e; cursor: pointer; margin: 0; }
.pt-dev-row span.val { text-align: right; color: #9ad68c; font-weight: 700; font-size: 10.5px; }
.pt-dev-row.ctrl { grid-template-columns: 1fr auto; }

.pt-dev-btns {
  display: flex; flex-wrap: wrap; gap: 5px;
}
.pt-dev-btn {
  padding: 4px 8px; border-radius: 5px; cursor: pointer; font: inherit; font-size: 10.5px;
  border: 1px solid rgba(154, 214, 140, 0.35); background: rgba(136, 223, 78, 0.12); color: #e2f5da;
}
.pt-dev-btn:hover { background: rgba(136, 223, 78, 0.28); }
.pt-dev-btn.on { background: rgba(136, 223, 78, 0.34); border-color: #9ad68c; color: #fff; }

.pt-seg {
  display: inline-flex; border: 1px solid rgba(154, 214, 140, 0.32); border-radius: 5px; overflow: hidden;
  background: rgba(255, 255, 255, 0.04);
}
.pt-seg button {
  border: 0; border-right: 1px solid rgba(255, 255, 255, 0.1);
  background: transparent; color: #b9c5ce; padding: 4px 8px; font: inherit; font-size: 10.2px; cursor: pointer;
}
.pt-seg button:last-child { border-right: 0; }
.pt-seg button.active { background: rgba(136, 223, 78, 0.32); color: #eef8e8; font-weight: 700; }

.pt-dev-select {
  width: 100%; padding: 4px 6px; border-radius: 5px; font: inherit; font-size: 10.8px;
  background: #1a2228; color: #eef2f5; border: 1px solid rgba(255, 255, 255, 0.2);
}
.pt-dev-colors {
  display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; text-align: center; font-size: 9.5px; color: #9aa7b2;
}
.pt-dev-colors input[type=color] {
  width: 100%; height: 24px; border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px; background: none; padding: 0; cursor: pointer;
}
`;

export function createDevPanel({
  renderer,
  world,
  wfc,
  traveller,
  follow,
  lights,
  post,
  daynight,
  life,
  game,
  views,
  music,
  audio,
  settingsStore,
  watercolorForest,
  painterlyGrass,
  watercolorHorizon,
  fpControl,
  canOpenDev,
}) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const tabs = [
    { id: 'world', label: 'Thế giới' },
    { id: 'trees', label: 'Cây & Gió' },
    { id: 'grass', label: 'Cỏ & Màu' },
    { id: 'dof', label: 'DoF' },
    { id: 'gfx', label: 'Đồ họa' },
  ];

  const wrap = document.createElement('div');
  wrap.id = 'pt-dev-wrap';
  wrap.innerHTML = `
    <button id="pt-dev-pill" type="button" title="Mở cấu hình game (F4 / \`)">F4 · GAME · <span id="pt-dev-pill-fps">--</span> FPS</button>
    <div id="pt-dev-panel" role="dialog" aria-label="Game Config Studio">
      <div id="pt-dev-head">
        <strong>GAME CONFIG (F4)</strong>
        <div class="pt-dev-head-acts">
          <button id="pt-q-dn" class="pt-dev-mini" type="button" title="Ngày / Đêm (N)">Đêm</button>
          <button id="pt-q-free" class="pt-dev-mini" type="button" title="Camera tự do (cuộn / chuột phải · phím P)">Freecam</button>
          <button id="pt-q-reset" class="pt-dev-mini" type="button" title="Khôi phục mặc định">Reset</button>
          <button id="pt-dev-close" class="pt-dev-mini" type="button" title="Đóng (F3 / F4 / Esc)">✕</button>
        </div>
      </div>
      <div id="pt-dev-kpis">
        <div class="pt-kpi-grid" id="pt-kpi-grid"></div>
        <div id="pt-dev-subline"></div>
      </div>
      <div id="pt-dev-tabs">
        ${tabs.map((t, i) => `<button type="button" class="pt-dev-tab${i === 0 ? ' active' : ''}" data-tab="${t.id}">${t.label}</button>`).join('')}
      </div>
      <div id="pt-dev-body">
        ${tabs.map((t, i) => `<div class="pt-tab-pane${i === 0 ? ' active' : ''}" data-pane="${t.id}"></div>`).join('')}
      </div>
    </div>
  `;
  document.body.appendChild(wrap);

  // Isolate pointer/wheel interactions on the panel so canvas walking/freecam doesn't accidentally trigger
  for (const ev of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'wheel']) {
    wrap.addEventListener(ev, (e) => e.stopPropagation());
  }

  let open = false;
  let activeTab = 'world';
  const uiRefreshers = [];
  const prefs = settingsStore.prefs;

  function setTab(tabId) {
    if (!tabs.some((t) => t.id === tabId)) return;
    activeTab = tabId;
    for (const btn of wrap.querySelectorAll('.pt-dev-tab')) {
      btn.classList.toggle('active', btn.dataset.tab === tabId);
    }
    for (const pane of wrap.querySelectorAll('.pt-tab-pane')) {
      pane.classList.toggle('active', pane.dataset.pane === tabId);
    }
  }

  for (const btn of wrap.querySelectorAll('.pt-dev-tab')) {
    btn.addEventListener('click', () => setTab(btn.dataset.tab));
  }

  function refreshUI() {
    for (const fn of uiRefreshers) fn();
    syncQuickHead();
  }

  function setOpen(v) {
    open = !!v;
    wrap.classList.toggle('open', open);
    if (open) {
      if (fpControl && fpControl.active) fpControl.set(false);
      refreshUI();
      document.documentElement.style.cursor = 'default';
      document.body.style.cursor = 'default';
    } else {
      settingsStore.applyCursor();
    }
  }

  wrap.querySelector('#pt-dev-pill').addEventListener('click', () => setOpen(true));
  wrap.querySelector('#pt-dev-close').addEventListener('click', () => setOpen(false));

  const qDnBtn = wrap.querySelector('#pt-q-dn');
  const qFreeBtn = wrap.querySelector('#pt-q-free');
  const qResetBtn = wrap.querySelector('#pt-q-reset');

  function syncQuickHead() {
    qDnBtn.classList.toggle('on', !!daynight.night);
    qFreeBtn.classList.toggle('on', !!settingsStore.freecam);
  }

  qDnBtn.addEventListener('click', () => { daynight.toggle(); syncQuickHead(); });
  qFreeBtn.addEventListener('click', () => {
    settingsStore.setFreecam(!settingsStore.freecam);
    refreshUI();
  });
  qResetBtn.addEventListener('click', () => {
    settingsStore.resetAll();
    resetPalettes();
    if (watercolorForest) watercolorForest.setCastShadows(true);
    if (traveller.setCastShadow) traveller.setCastShadow(true);
    if (life) {
      life.setWeather(prefs.weatherMode || 'auto');
      life.setWeatherIntensity(prefs.weatherIntensity ?? 1.0);
    }
    if (watercolorHorizon) {
      watercolorHorizon.setCloudsEnabled(true);
      watercolorHorizon.setCloudOpacity(BASE_FADE.edgeCloud);
    }
    if (painterlyGrass) painterlyGrass.rebuild();
    refreshUI();
  });

  const onKeyDown = (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = document.activeElement?.tagName;
    if (e.code === 'F4') {
      if (typeof canOpenDev === 'function' && !canOpenDev() && !open) return;
      e.preventDefault();
      e.stopPropagation();
      setOpen(!open);
      return;
    }
    if (e.code === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      return;
    }
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (e.code === 'Backquote') {
      if (typeof canOpenDev === 'function' && !canOpenDev() && !open) return;
      e.preventDefault();
      setOpen(!open);
    }
  };
  window.addEventListener('keydown', onKeyDown, true);

  // ---- Shared UI Builders ----
  function paneEl(id) {
    return wrap.querySelector(`.pt-tab-pane[data-pane="${id}"]`);
  }

  function makeSec(pane, title) {
    const sec = document.createElement('div');
    sec.className = 'pt-dev-sec';
    const t = document.createElement('div');
    t.className = 'pt-dev-sec-t';
    t.textContent = title;
    sec.appendChild(t);
    pane.appendChild(sec);
    return sec;
  }

  function makeSlider(sec, label, min, max, step, getVal, onInput, onCommit = null, format = null) {
    const row = document.createElement('div');
    row.className = 'pt-dev-row';
    const lbl = document.createElement('label');
    lbl.textContent = label;
    lbl.title = label;
    const inp = document.createElement('input');
    inp.type = 'range';
    inp.min = String(min);
    inp.max = String(max);
    inp.step = String(step);
    const val = document.createElement('span');
    val.className = 'val';
    const fmt = format || ((n) => Number(n).toFixed(step >= 1 ? 0 : step >= 0.1 ? 1 : 2));
    const sync = () => {
      const v = Number(getVal());
      inp.value = String(v);
      val.textContent = fmt(v);
    };
    inp.addEventListener('input', () => {
      const n = parseFloat(inp.value);
      val.textContent = fmt(n);
      onInput(n);
    });
    if (onCommit) {
      inp.addEventListener('change', () => onCommit(parseFloat(inp.value)));
    }
    sync();
    row.append(lbl, inp, val);
    sec.appendChild(row);
    uiRefreshers.push(sync);
    return { inp, val, sync };
  }

  function makeToggleBtn(sec, label, getVal, onToggle) {
    const row = document.createElement('div');
    row.className = 'pt-dev-row ctrl';
    const lbl = document.createElement('label');
    lbl.textContent = label;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pt-dev-btn';
    const sync = () => {
      const on = !!getVal();
      btn.textContent = on ? 'Bật' : 'Tắt';
      btn.classList.toggle('on', on);
    };
    btn.addEventListener('click', () => {
      onToggle();
      sync();
      syncQuickHead();
    });
    sync();
    row.append(lbl, btn);
    sec.appendChild(row);
    uiRefreshers.push(sync);
    return sync;
  }

  // ==========================================================
  // TAB 1: THẾ GIỚI (Biome Teleport, Layer Visibility, Camera & Audio)
  // ==========================================================
  const pWorld = paneEl('world');
  const sBio = makeSec(pWorld, 'Dịch chuyển Biome');
  const bioBtns = document.createElement('div');
  bioBtns.className = 'pt-dev-btns';
  sBio.appendChild(bioBtns);

  function teleportToBiome(biomeId) {
    const p = traveller.position;
    const cx0 = Math.round(p.x / TILE_SIZE);
    const cz0 = Math.round(p.z / TILE_SIZE);
    const target = findBiome(wfc.seed, biomeId, cx0, cz0, 3, 90) || findBiome(wfc.seed, biomeId, 0, 0, 2, 90);
    if (!target) return false;
    let tx = target.x * TILE_SIZE;
    let tz = target.z * TILE_SIZE;
    if (!world.isWalkable(tx, tz)) {
      let found = false;
      for (let r = 0.3; r <= TILE_SIZE * 2 && !found; r += 0.3) {
        for (let a = 0; a < 12 && !found; a++) {
          const ang = (a / 12) * Math.PI * 2;
          const nx = tx + Math.cos(ang) * r;
          const nz = tz + Math.sin(ang) * r;
          if (world.isWalkable(nx, nz)) { tx = nx; tz = nz; found = true; }
        }
      }
    }
    traveller.teleport(tx, tz);
    world.update(0, traveller.position, traveller.moveDir);
    world.settle();
    if (watercolorForest) watercolorForest.settle(traveller.position);
    if (painterlyGrass) painterlyGrass.settle(traveller.position);
    if (lights) lights.update(0, traveller, follow.camera);
    follow.snap(traveller);
    refreshUI();
    return true;
  }

  for (const b of BIOMES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pt-dev-btn';
    btn.textContent = b[0].toUpperCase() + b.slice(1);
    btn.addEventListener('click', () => teleportToBiome(b));
    bioBtns.appendChild(btn);
  }

  const sLayers = makeSec(pWorld, 'Hiển thị Layers');
  const checksEl = document.createElement('div');
  checksEl.className = 'pt-dev-checks';
  sLayers.appendChild(checksEl);

  const toggleDefs = [
    ['Watercolor Trees', () => watercolorForest ? watercolorForest.settings.visible : false, (v) => watercolorForest && watercolorForest.setVisible(v)],
    ['Tree VFX', () => watercolorForest ? watercolorForest.settings.fxEnabled : false, (v) => watercolorForest && watercolorForest.setFxEnabled(v)],
    ['Nhìn xuyên cây', () => watercolorForest ? watercolorForest.settings.seeThrough : false, (v) => { if (watercolorForest) watercolorForest.settings.seeThrough = v; }],
    ['Painterly Grass', () => painterlyGrass ? painterlyGrass.settings.enabled : false, (v) => painterlyGrass && painterlyGrass.setVisible(v)],
    ['Grass Flowers', () => painterlyGrass ? painterlyGrass.settings.flowersEnabled : false, (v) => painterlyGrass && painterlyGrass.setFlowersVisible(v)],
    ['Mây chân trời', () => (watercolorHorizon ? watercolorHorizon.settings.cloudsEnabled : false), (v) => {
      prefs.rimCloudsEnabled = v;
      if (watercolorHorizon) watercolorHorizon.setCloudsEnabled(v);
      settingsStore.save();
    }],
    ['Sky Birds', () => !!(life && life.enabled && life.birdsVisible), (v) => { if (life && life.setBirdsVisible) life.setBirdsVisible(v); }],
    ['Full Weather', () => !!(life && !life.birdsOnly), (v) => {
      if (!life) return;
      const m = v ? 'auto' : 'clear';
      life.setWeather(m);
      prefs.weatherMode = m;
      settingsStore.save();
      refreshUI();
    }],
    ['Konoha', () => !!traveller.group.visible, (v) => {
      traveller.group.visible = v;
      if (traveller.konoha && traveller.konoha.group) traveller.konoha.group.visible = v;
    }],
    ['Wireframe', () => !!(watercolorForest && watercolorForest.settings.wireframe), (v) => {
      if (watercolorForest) watercolorForest.setWireframe(v);
      if (painterlyGrass) painterlyGrass.setWireframe(v);
    }],
  ];

  for (const [label, get, set] of toggleDefs) {
    const lbl = document.createElement('label');
    lbl.className = 'pt-dev-chk';
    const inp = document.createElement('input');
    inp.type = 'checkbox';
    const sync = () => { inp.checked = !!get(); };
    inp.addEventListener('change', () => set(inp.checked));
    sync();
    uiRefreshers.push(sync);
    const span = document.createElement('span');
    span.textContent = label;
    lbl.append(inp, span);
    checksEl.appendChild(lbl);
  }
  if (watercolorForest) {
    makeSlider(sLayers, 'Vòng xuyên cây', 0.25, 1.40, 0.02, () => watercolorForest.settings.seeThroughRadius, (v) => { watercolorForest.settings.seeThroughRadius = v; });
  }

  const sWeather = makeSec(pWorld, 'Thời tiết & Sương mù (Atmosphere)');
  if (life) {
    const wRow = document.createElement('div');
    wRow.className = 'pt-dev-row ctrl';
    const wLbl = document.createElement('label');
    wLbl.textContent = 'Thời tiết';
    const wSel = document.createElement('select');
    wSel.className = 'pt-dev-select';
    wSel.style.width = '156px';
    for (const [id, name] of [
      ['clear', 'Quang đãng (Chim trời)'],
      ['auto', 'Tự động theo Biome'],
      ['rain', 'Mưa nhẹ (Rain)'],
      ['storm', 'Mưa rào (Storm)'],
      ['snow', 'Tuyết rơi (Snow)'],
      ['petals', 'Hoa anh đào bay'],
      ['leaves', 'Lá thu rơi'],
      ['mist', 'Sương mù dày'],
      ['fireflies', 'Đom đóm'],
    ]) {
      const o = document.createElement('option');
      o.value = id;
      o.textContent = name;
      wSel.appendChild(o);
    }
    const syncWeatherSel = () => { wSel.value = life.weatherMode || 'auto'; };
    syncWeatherSel();
    uiRefreshers.push(syncWeatherSel);
    wSel.addEventListener('change', () => {
      life.setWeather(wSel.value);
      prefs.weatherMode = wSel.value;
      settingsStore.save();
      refreshUI();
    });
    wRow.append(wLbl, wSel);
    sWeather.appendChild(wRow);

    makeSlider(sWeather, 'Cường độ thời tiết', 0.2, 2.0, 0.05, () => life.weatherIntensity, (v) => {
      life.setWeatherIntensity(v);
      prefs.weatherIntensity = v;
      settingsStore.save();
    });
  }

  const setFogPref = (key, v) => {
    prefs.fogOverride = true;
    prefs[key] = v;
    settingsStore.applyVisuals();
    settingsStore.save();
  };
  makeSlider(sWeather, 'Phủ sương chân trời', 0.0, 1.0, 0.02, () => prefs.fogAmount, (v) => setFogPref('fogAmount', v));
  makeSlider(sWeather, 'Khoảng cách sương', 2.0, 16.0, 0.2, () => prefs.fogStart, (v) => setFogPref('fogStart', v), null, (n) => n.toFixed(1));
  makeSlider(sWeather, 'Tầm nhìn tối đa', 8.0, 28.0, 0.2, () => prefs.fogEnd, (v) => setFogPref('fogEnd', v), null, (n) => n.toFixed(1));
  makeSlider(sWeather, 'Lớp mù chân trời', 0.0, 1.5, 0.05, () => prefs.horizonMist, (v) => setFogPref('horizonMist', v));
  makeSlider(sWeather, 'Mây phủ rìa giấy', 0.0, 1.5, 0.05, () => prefs.edgeCloud, (v) => {
    prefs.edgeCloud = v;
    settingsStore.applyVisuals();
    settingsStore.save();
    if (watercolorHorizon) watercolorHorizon.setCloudOpacity(v);
  });

  const fogResetWrap = document.createElement('div');
  fogResetWrap.className = 'pt-dev-btns';
  const fogResetBtn = document.createElement('button');
  fogResetBtn.type = 'button';
  fogResetBtn.className = 'pt-dev-btn';
  fogResetBtn.textContent = 'Reset Sương';
  fogResetBtn.addEventListener('click', () => {
    prefs.fogOverride = false;
    prefs.fogAmount = BASE_FADE.amount;
    prefs.fogStart = BASE_FADE.start;
    prefs.fogEnd = BASE_FADE.end;
    prefs.horizonMist = BASE_FADE.horizonMist;
    prefs.edgeCloud = BASE_FADE.edgeCloud;
    settingsStore.applyVisuals();
    settingsStore.save();
    if (watercolorHorizon) watercolorHorizon.setCloudOpacity(BASE_FADE.edgeCloud);
    refreshUI();
  });
  fogResetWrap.appendChild(fogResetBtn);
  sWeather.appendChild(fogResetWrap);

  const sRender = makeSec(pWorld, 'Phạm vi Render (Render Distance)');
  const renderPresetsEl = document.createElement('div');
  renderPresetsEl.className = 'pt-dev-btns';
  const renderPresets = [
    ['Gọn 3.5', 3.5, 3.5, 3.0, 1.0],
    ['Cân bằng 5.5', 5.5, 5.5, 4.5, 1.5],
    ['Xa 8.0', 8.0, 8.0, 6.0, 2.25],
    ['Chân trời 10.5', 10.5, 10.5, 7.5, 3.0],
  ];
  for (const [label, chunkR, treeR, grassR, biasR] of renderPresets) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pt-dev-btn';
    b.textContent = label;
    b.addEventListener('click', () => {
      prefs.chunkRadius = chunkR;
      prefs.treeRenderRadius = treeR;
      prefs.grassRenderRadius = grassR;
      prefs.forwardRenderBias = biasR;
      settingsStore.applyVisuals();
      settingsStore.save();
      refreshUI();
    });
    renderPresetsEl.appendChild(b);
  }
  sRender.appendChild(renderPresetsEl);

  let treeRenderCtrl = null;
  makeSlider(sRender, 'Bán kính Chunk', 2.0, 11.0, 0.5, () => prefs.chunkRadius ?? 5.0, (v) => {
    prefs.chunkRadius = v;
    prefs.treeRenderRadius = v;
    if (treeRenderCtrl) treeRenderCtrl.sync();
    settingsStore.applyVisuals();
    settingsStore.save();
  }, null, (n) => `${n.toFixed(1)}t`);
  treeRenderCtrl = makeSlider(sRender, 'Tầm vẽ Cây & Bụi', 2.0, 11.0, 0.5, () => prefs.treeRenderRadius ?? prefs.chunkRadius ?? 5.0, (v) => {
    prefs.treeRenderRadius = v;
    settingsStore.applyVisuals();
    settingsStore.save();
  }, null, (n) => `${n.toFixed(1)}t`);
  makeSlider(sRender, 'Tầm vẽ Cỏ & Hoa', 2.0, 10.0, 0.5, () => prefs.grassRenderRadius ?? 4.5, (v) => {
    prefs.grassRenderRadius = v;
    settingsStore.applyVisuals();
    settingsStore.save();
  }, null, (n) => `${n.toFixed(1)}t`);
  makeSlider(sRender, 'Đẩy tầm trước mặt', 0.0, 3.5, 0.25, () => prefs.forwardRenderBias ?? 1.5, (v) => {
    prefs.forwardRenderBias = v;
    settingsStore.applyVisuals();
    settingsStore.save();
  }, null, (n) => `+${n.toFixed(2)}t`);
  makeSlider(sRender, 'Tầm thêm (1st)', 0.0, 4.0, 0.5, () => prefs.fpExtraRadius ?? 2.0, (v) => {
    prefs.fpExtraRadius = v;
    settingsStore.applyVisuals();
    settingsStore.save();
  }, null, (n) => `+${n.toFixed(1)}t`);
  makeToggleBtn(sRender, 'Tự tăng theo Zoom/Góc', () => prefs.zoomAdaptiveRender !== false, () => {
    prefs.zoomAdaptiveRender = !(prefs.zoomAdaptiveRender !== false);
    settingsStore.applyVisuals();
    settingsStore.save();
  });
  makeToggleBtn(sRender, 'Cắt tile sau lưng', () => !!prefs.cullBehind, () => {
    prefs.cullBehind = !prefs.cullBehind;
    settingsStore.applyVisuals();
    settingsStore.save();
  });

  const sLod = makeSec(pWorld, 'Tối ưu LOD (Performance LOD)');
  makeToggleBtn(sLod, 'LOD Cây theo khoảng cách', () => prefs.lodEnabled !== false, () => {
    prefs.lodEnabled = !(prefs.lodEnabled !== false);
    settingsStore.applyVisuals();
    settingsStore.save();
  });
  let lodFarCtrl = null;
  let lodNearCtrl = null;
  lodNearCtrl = makeSlider(sLod, 'Ngưỡng Đầy đủ (LOD0)', 3.0, 14.0, 0.5, () => prefs.lodNearDist ?? 6.0, (v) => {
    prefs.lodNearDist = v;
    if ((prefs.lodFarDist ?? 9.5) < v + 1.5) {
      prefs.lodFarDist = Math.min(22.0, v + 1.5);
      if (lodFarCtrl) lodFarCtrl.sync();
    }
    settingsStore.applyVisuals();
    settingsStore.save();
  }, null, (n) => `${n.toFixed(1)}m`);
  lodFarCtrl = makeSlider(sLod, 'Ngưỡng Cây xa (LOD2)', 6.0, 22.0, 0.5, () => prefs.lodFarDist ?? 9.5, (v) => {
    prefs.lodFarDist = v;
    if ((prefs.lodNearDist ?? 6.0) > v - 1.5) {
      prefs.lodNearDist = Math.max(3.0, v - 1.5);
      if (lodNearCtrl) lodNearCtrl.sync();
    }
    settingsStore.applyVisuals();
    settingsStore.save();
  }, null, (n) => `${n.toFixed(1)}m`);
  makeSlider(sLod, 'Cắt bóng xa (Shadow)', 4.0, 18.0, 1.0, () => prefs.shadowCullRadius ?? 8.5, (v) => {
    prefs.shadowCullRadius = v;
    settingsStore.applyVisuals();
    settingsStore.save();
  }, null, (n) => `${n.toFixed(0)}m`);
  makeToggleBtn(sLod, 'Thưa cỏ ở xa (Grass LOD)', () => prefs.grassFarThin !== false, () => {
    prefs.grassFarThin = !(prefs.grassFarThin !== false);
    settingsStore.applyVisuals();
    settingsStore.save();
  });

  const sCamAudio = makeSec(pWorld, 'Camera, Âm thanh & Giao diện');
  makeToggleBtn(sCamAudio, 'Ban đêm (N)', () => daynight.night, () => daynight.toggle());

  const viewRow = document.createElement('div');
  viewRow.className = 'pt-dev-row ctrl';
  const viewLbl = document.createElement('label');
  viewLbl.textContent = 'Góc nhìn (V)';
  const viewCtrlWrap = document.createElement('div');
  viewCtrlWrap.style.display = 'flex';
  viewCtrlWrap.style.gap = '4px';
  const viewSel = document.createElement('select');
  viewSel.className = 'pt-dev-select';
  viewSel.style.width = '112px';
  for (const [id, name] of [
    ['journey', 'Hành trình'],
    ['close', 'Cận cảnh'],
    ['wide', 'Toàn cảnh'],
    ['low', 'Góc thấp'],
    ['postcard', 'Bưu thiếp'],
    ['first_person', 'Góc nhìn thứ 1'],
  ]) {
    const o = document.createElement('option');
    o.value = id;
    o.textContent = name;
    viewSel.appendChild(o);
  }
  const fpBtn = document.createElement('button');
  fpBtn.type = 'button';
  fpBtn.className = 'pt-dev-btn';
  fpBtn.textContent = '1st';
  fpBtn.title = 'Bật / tắt Góc nhìn thứ 1';
  const syncViewSel = () => {
    viewSel.value = views.name;
    fpBtn.classList.toggle('on', views.name === 'first_person');
  };
  viewSel.addEventListener('change', () => {
    if (views.setByName) views.setByName(viewSel.value, true);
    syncViewSel();
  });
  fpBtn.addEventListener('click', () => {
    if (views.setByName) views.setByName(views.name === 'first_person' ? 'journey' : 'first_person', true);
    syncViewSel();
  });
  syncViewSel();
  uiRefreshers.push(syncViewSel);
  viewCtrlWrap.append(viewSel, fpBtn);
  viewRow.append(viewLbl, viewCtrlWrap);
  sCamAudio.appendChild(viewRow);

  makeToggleBtn(sCamAudio, 'Camera tự do (Freecam · Phím P)', () => settingsStore.freecam, () => settingsStore.setFreecam(!settingsStore.freecam));
  makeToggleBtn(sCamAudio, 'Nhạc nền (M)', () => music.on, () => music.toggle());
  makeToggleBtn(sCamAudio, 'Âm thanh tổng', () => !audio.muted, () => audio.setMuted(!audio.muted));
  makeToggleBtn(sCamAudio, 'Con trỏ chuột', () => prefs.cursorVisible, () => {
    prefs.cursorVisible = !prefs.cursorVisible;
    settingsStore.applyCursor();
    settingsStore.save();
  });
  makeToggleBtn(sCamAudio, 'FPS HUD góc trái', () => prefs.showFpsHud, () => settingsStore.setShowFpsHud(!prefs.showFpsHud));

  const utilBtns = document.createElement('div');
  utilBtns.className = 'pt-dev-btns';
  const resetCamBtn = document.createElement('button');
  resetCamBtn.type = 'button';
  resetCamBtn.className = 'pt-dev-btn';
  resetCamBtn.textContent = 'Reset Camera (R)';
  resetCamBtn.addEventListener('click', () => follow.resetCamera());
  const groveBtn = document.createElement('button');
  groveBtn.type = 'button';
  groveBtn.className = 'pt-dev-btn';
  groveBtn.textContent = 'Vào rừng ven suối';
  groveBtn.addEventListener('click', () => {
    const url = new URL(location.href);
    url.searchParams.set('style', 'painted');
    url.searchParams.set('view', 'main');
    location.assign(url.href);
  });
  utilBtns.append(resetCamBtn, groveBtn);
  sCamAudio.appendChild(utilBtns);

  // ==========================================================
  // TAB 2: CÂY & GIÓ (Forest Min/Max Density + Organic Wind + Watercolor Props)
  // ==========================================================
  const pTrees = paneEl('trees');
  if (watercolorForest) {
    const fs = watercolorForest.settings;
    const sDens = makeSec(pTrees, 'Mật độ Rừng (Ngẫu nhiên Sàn–Trần)');
    makeSlider(sDens, 'Forest Density', 0.2, 2.0, 0.05, () => fs.forestDensity, (v) => { fs.forestDensity = v; watercolorForest.rebuild(); });
    let maxControl = null;
    let minControl = null;
    minControl = makeSlider(sDens, 'Min Trees / Tile', 0, 4, 1, () => fs.forestMinTrees, (v) => {
      fs.forestMinTrees = Math.round(v);
      if (fs.forestMaxTrees < fs.forestMinTrees) {
        fs.forestMaxTrees = fs.forestMinTrees;
        if (maxControl) maxControl.sync();
      }
      watercolorForest.rebuild();
    });
    maxControl = makeSlider(sDens, 'Max Trees / Tile', 1, 7, 1, () => fs.forestMaxTrees, (v) => {
      fs.forestMaxTrees = Math.round(v);
      if (fs.forestMinTrees > fs.forestMaxTrees) {
        fs.forestMinTrees = fs.forestMaxTrees;
        if (minControl) minControl.sync();
      }
      watercolorForest.rebuild();
    });
    makeSlider(sDens, 'Bush Density', 0.0, 2.0, 0.05, () => fs.bushDensity, (v) => { fs.bushDensity = v; watercolorForest.rebuild(); });
    makeSlider(sDens, 'Cây khác vùng (%)', 0, 30, 1, () => Math.round((fs.strayBiomeChance || 0) * 100), (v) => { fs.strayBiomeChance = v / 100; watercolorForest.rebuild(); }, null, (n) => `${Math.round(n)}%`);
    makeSlider(sDens, 'Tree Scale', 0.4, 2.0, 0.05, () => fs.treeScale, (v) => { fs.treeScale = v; });

    const sWind = makeSec(pTrees, 'Gió tự nhiên (Bất đồng bộ)');
    makeSlider(sWind, 'Wind Strength', 0.0, 2.5, 0.05, () => fs.windStrength, (v) => { fs.windStrength = v; });
    makeSlider(sWind, 'Wind Speed', 0.2, 2.5, 0.05, () => fs.windSpeed, (v) => { fs.windSpeed = v; });
    makeSlider(sWind, 'Wind Direction (°)', 0, 360, 1, () => fs.windDirectionDeg, (v) => { fs.windDirectionDeg = v; }, null, (n) => `${Math.round(n)}°`);
    makeSlider(sWind, 'Wind Variation', 0.0, 2.0, 0.05, () => fs.windVariation, (v) => { fs.windVariation = v; });
    makeSlider(sWind, 'Sway Lag', 0.0, 2.0, 0.05, () => fs.swayLag, (v) => { fs.swayLag = v; });

    const sMat = makeSec(pTrees, 'Chất liệu & Hiệu ứng Cây');
    makeSlider(sMat, 'Paper Grain', 0.0, 2.0, 0.05, () => fs.grainStrength, (v) => { fs.grainStrength = v; });
    makeSlider(sMat, 'Glow', 0.0, 2.0, 0.05, () => fs.glowIntensity, (v) => { fs.glowIntensity = v; });
    makeSlider(sMat, 'Wind Ribbon', 0.0, 2.0, 0.05, () => fs.ribbonOpacity, (v) => { fs.ribbonOpacity = v; });
    makeSlider(sMat, 'Leaf Density', 0.1, 1.5, 0.05, () => fs.leafDensity, (v) => { fs.leafDensity = v; });
    makeSlider(sMat, 'Desert Bareness', 0.0, 1.0, 0.02, () => fs.desertBareness, (v) => { fs.desertBareness = v; });
    makeSlider(sMat, 'VFX Radius', 0, 20, 0.5, () => fs.fxRadius, (v) => { fs.fxRadius = v; });

    const qRow = document.createElement('div');
    qRow.className = 'pt-dev-row';
    const qLbl = document.createElement('label');
    qLbl.textContent = 'Bush Quality';
    const qSel = document.createElement('select');
    qSel.className = 'pt-dev-select';
    for (const q of ['low', 'medium', 'high']) {
      const o = document.createElement('option');
      o.value = q;
      o.textContent = q;
      qSel.appendChild(o);
    }
    const syncQ = () => { qSel.value = fs.quality; };
    syncQ();
    uiRefreshers.push(syncQ);
    qSel.addEventListener('change', () => watercolorForest.setQuality(qSel.value));
    qRow.append(qLbl, qSel, document.createElement('span'));
    sMat.appendChild(qRow);
  }

  // ==========================================================
  // TAB 3: CỎ & MÀU (Painterly Grass + Palette Studio)
  // ==========================================================
  const pGrass = paneEl('grass');
  if (painterlyGrass) {
    const gs = painterlyGrass.settings;
    const sGrass = makeSec(pGrass, 'Cỏ nền (Painterly Grass)');
    makeSlider(sGrass, 'Grass Density', 0.0, 2.5, 0.05, () => gs.density, (v) => { gs.density = v; painterlyGrass.rebuild(); });
    makeSlider(sGrass, 'Độ ngẫu nhiên cỏ', 0.0, 1.0, 0.05, () => gs.randomness, (v) => { gs.randomness = v; painterlyGrass.rebuild(); });
    makeSlider(
      sGrass,
      'Blade Scale',
      0.08,
      0.55,
      0.01,
      () => gs.size,
      (v) => { gs.size = v; },
      () => { painterlyGrass.rebuild(); },
    );
    makeSlider(sGrass, 'Blade Height', 0.30, 1.80, 0.02, () => gs.height, (v) => { gs.height = v; });
    makeSlider(sGrass, 'Brush Detail', 0.0, 2.0, 0.05, () => gs.detail, (v) => { gs.detail = v; });
    makeSlider(sGrass, 'Grass Wind Speed', 0.0, 2.5, 0.05, () => gs.windSpeed, (v) => { gs.windSpeed = v; });
    makeSlider(sGrass, 'Flower Ratio', 0.0, 3.0, 0.1, () => gs.flowerRatio, (v) => { gs.flowerRatio = v; painterlyGrass.rebuild(); });
  }

  const sPal = makeSec(pGrass, 'Bảng màu Biome (Live Editor)');
  const forceSel = document.createElement('select');
  forceSel.className = 'pt-dev-select';
  const autoOpt = document.createElement('option');
  autoOpt.value = '';
  autoOpt.textContent = 'Palette: Auto (Theo từng Biome)';
  forceSel.appendChild(autoOpt);
  for (const k of PALETTE_KEYS) {
    const o = document.createElement('option');
    o.value = k;
    o.textContent = 'Force: ' + getPalette(k).label;
    forceSel.appendChild(o);
  }
  sPal.appendChild(forceSel);

  const colorsEl = document.createElement('div');
  colorsEl.className = 'pt-dev-colors';
  sPal.appendChild(colorsEl);

  const colorFields = [
    ['Light', 'leafLightColor', false],
    ['Mid', 'leafMidColor', false],
    ['Shadow', 'leafShadowColor', false],
    ['Bark', 'barkColor', false],
    ['Grass', 'grassColor', true],
  ];
  const colorInputs = {};

  function currentPaletteKey() {
    if (watercolorForest && watercolorForest.settings.forcePalette) return watercolorForest.settings.forcePalette;
    const p = traveller.position;
    return world.biomeAt(p.x, p.z) || 'heartland';
  }

  for (const [shortLbl, field, affectsGrass] of colorFields) {
    const box = document.createElement('div');
    const inp = document.createElement('input');
    inp.type = 'color';
    inp.addEventListener('input', () => {
      const pk = currentPaletteKey();
      setPaletteOverride(pk, { [field]: inp.value });
      if (affectsGrass && painterlyGrass) painterlyGrass.rebuild();
    });
    const cap = document.createElement('div');
    cap.textContent = shortLbl;
    box.append(inp, cap);
    colorsEl.appendChild(box);
    colorInputs[field] = inp;
  }

  function syncPalettePickers() {
    if (watercolorForest) forceSel.value = watercolorForest.settings.forcePalette || '';
    const pal = getPalette(currentPaletteKey());
    for (const [, field] of colorFields) {
      if (colorInputs[field] && pal[field]) colorInputs[field].value = pal[field];
    }
  }
  uiRefreshers.push(syncPalettePickers);

  forceSel.addEventListener('change', () => {
    const val = forceSel.value || null;
    if (watercolorForest) watercolorForest.setForcePalette(val);
    if (painterlyGrass) painterlyGrass.setForcePalette(val);
    syncPalettePickers();
  });

  const palBtns = document.createElement('div');
  palBtns.className = 'pt-dev-btns';
  const resetPalBtn = document.createElement('button');
  resetPalBtn.type = 'button';
  resetPalBtn.className = 'pt-dev-btn';
  resetPalBtn.textContent = 'Reset Palettes';
  resetPalBtn.addEventListener('click', () => {
    resetPalettes();
    if (painterlyGrass) painterlyGrass.rebuild();
    syncPalettePickers();
  });
  palBtns.appendChild(resetPalBtn);
  sPal.appendChild(palBtns);

  // ==========================================================
  // TAB 4: DEPTH OF FIELD (Presets, Debug View & Full Controls)
  // ==========================================================
  const pDof = paneEl('dof');
  const sDofPre = makeSec(pDof, 'Presets Depth of Field');
  const preBtns = document.createElement('div');
  preBtns.className = 'pt-dev-btns';
  const dofPresets = [
    ['default', 'Mặc định'],
    ['off', 'Tắt'],
    ['subtle', 'Nhẹ'],
    ['macro', 'Macro'],
    ['cinematic', 'Điện ảnh'],
  ];
  for (const [id, label] of dofPresets) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pt-dev-btn';
    b.textContent = label;
    b.addEventListener('click', () => {
      settingsStore.applyDofPreset(id);
      refreshUI();
    });
    preBtns.appendChild(b);
  }
  sDofPre.appendChild(preBtns);

  const sDofMode = makeSec(pDof, 'Chế độ & Debug View');
  makeToggleBtn(sDofMode, 'Bật Depth of Field', () => prefs.dofEnabled, () => {
    prefs.dofEnabled = !prefs.dofEnabled;
    settingsStore.applyVisuals();
    settingsStore.save();
  });

  const dbgRow = document.createElement('div');
  dbgRow.className = 'pt-dev-row ctrl';
  const dbgLbl = document.createElement('label');
  dbgLbl.textContent = 'Debug Pass View';
  const dbgSel = document.createElement('select');
  dbgSel.className = 'pt-dev-select';
  dbgSel.style.width = '148px';
  for (const [v, name] of [[0, '0 · Final Image'], [1, '1 · DoF CoC Mask'], [2, '2 · Contact AO'], [3, '3 · Blur Layer'], [4, '4 · Raw Scene']]) {
    const o = document.createElement('option');
    o.value = String(v);
    o.textContent = name;
    dbgSel.appendChild(o);
  }
  const syncDbg = () => { dbgSel.value = String(post.view || 0); };
  syncDbg();
  uiRefreshers.push(syncDbg);
  dbgSel.addEventListener('change', () => { post.view = parseInt(dbgSel.value, 10) || 0; });
  dbgRow.append(dbgLbl, dbgSel);
  sDofMode.appendChild(dbgRow);

  const sDofParams = makeSec(pDof, 'Thông số Depth of Field');
  const setDofPref = (key, v) => {
    prefs[key] = v;
    settingsStore.applyVisuals();
    settingsStore.save();
  };
  makeSlider(sDofParams, 'Blur Strength', 0.0, 2.5, 0.05, () => prefs.dof, (v) => setDofPref('dof', v));
  makeSlider(sDofParams, 'Max Blur (px)', 0, 32, 0.5, () => prefs.dofMaxBlurPx, (v) => setDofPref('dofMaxBlurPx', v), null, (n) => n.toFixed(1));
  makeSlider(sDofParams, 'Focus Band', 0.05, 0.90, 0.01, () => prefs.dofFocusBand, (v) => setDofPref('dofFocusBand', v));
  makeSlider(sDofParams, 'Falloff Ramp', 0.05, 1.00, 0.01, () => prefs.dofRamp, (v) => setDofPref('dofRamp', v));
  makeSlider(sDofParams, 'Focus Dist Offset', -8.0, 8.0, 0.1, () => prefs.dofFocusOffset, (v) => setDofPref('dofFocusOffset', v), null, (n) => n.toFixed(1));
  makeSlider(sDofParams, 'Focus Y Offset', -0.35, 0.35, 0.01, () => prefs.dofFocusYOffset, (v) => setDofPref('dofFocusYOffset', v));
  makeSlider(sDofParams, 'Depth / Tilt-Shift', 0.0, 1.0, 0.02, () => prefs.dofDepthWeight, (v) => setDofPref('dofDepthWeight', v));
  makeSlider(sDofParams, 'Near Blur Gain', 0.0, 3.0, 0.05, () => prefs.dofNearGain, (v) => setDofPref('dofNearGain', v));
  makeSlider(sDofParams, 'Far Blur Gain', 0.0, 3.0, 0.05, () => prefs.dofFarGain, (v) => setDofPref('dofFarGain', v));
  makeSlider(sDofParams, 'Close Band Scale', 1.0, 3.0, 0.05, () => prefs.dofCloseBandScale, (v) => setDofPref('dofCloseBandScale', v));
  makeSlider(sDofParams, 'Bokeh Highlight', 0.0, 2.0, 0.05, () => prefs.dofHighlightBoost, (v) => setDofPref('dofHighlightBoost', v));

  const dofFoot = document.createElement('div');
  dofFoot.className = 'pt-dev-btns';
  const resetDofBtn = document.createElement('button');
  resetDofBtn.type = 'button';
  resetDofBtn.className = 'pt-dev-btn';
  resetDofBtn.textContent = 'Reset DoF Mặc định';
  resetDofBtn.addEventListener('click', () => { settingsStore.resetDof(); refreshUI(); });
  dofFoot.appendChild(resetDofBtn);
  sDofParams.appendChild(dofFoot);

  // ==========================================================
  // TAB 5: ĐỒ HỌA & HẬU KỲ (Merged F4 Performance + Post Color Grading)
  // ==========================================================
  const pGfx = paneEl('gfx');
  const sPerf = makeSec(pGfx, 'Cấu hình & Hiệu năng');

  const qCtrlRow = document.createElement('div');
  qCtrlRow.className = 'pt-dev-row ctrl';
  const qCtrlLbl = document.createElement('label');
  qCtrlLbl.textContent = 'Chất lượng đồ họa';
  const qSeg = document.createElement('div');
  qSeg.className = 'pt-seg';
  const qButtons = [];
  for (const [id, text] of [['low', 'Thấp'], ['med', 'TB'], ['high', 'Cao']]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.addEventListener('click', () => {
      prefs.quality = id;
      prefs.maxDpr = null;
      prefs.shadows = null;
      prefs.shadowMapSize = null;
      settingsStore.applyQualityPipeline();
      settingsStore.save();
      refreshUI();
    });
    qSeg.appendChild(b);
    qButtons.push([id, b]);
  }
  uiRefreshers.push(() => {
    for (const [id, b] of qButtons) b.classList.toggle('active', state.quality === id);
  });
  qCtrlRow.append(qCtrlLbl, qSeg);
  sPerf.appendChild(qCtrlRow);

  const dprRow = document.createElement('div');
  dprRow.className = 'pt-dev-row ctrl';
  const dprLbl = document.createElement('label');
  dprLbl.textContent = 'Tỷ lệ độ phân giải (DPR)';
  const dprSel = document.createElement('select');
  dprSel.className = 'pt-dev-select';
  dprSel.style.width = '92px';
  for (const val of [0.75, 1, 1.25, 1.5, 2]) {
    const o = document.createElement('option');
    o.value = String(val);
    o.textContent = `${val}x`;
    dprSel.appendChild(o);
  }
  dprSel.addEventListener('change', () => {
    prefs.maxDpr = parseFloat(dprSel.value);
    settingsStore.applyQualityPipeline();
    settingsStore.save();
  });
  uiRefreshers.push(() => { dprSel.value = String(QUALITY[state.quality].maxDpr); });
  dprRow.append(dprLbl, dprSel);
  sPerf.appendChild(dprRow);

  makeToggleBtn(sPerf, 'Đổ bóng (Shadows)', () => QUALITY[state.quality].shadows, () => {
    prefs.shadows = !QUALITY[state.quality].shadows;
    settingsStore.applyQualityPipeline();
    settingsStore.save();
  });
  if (watercolorForest) {
    makeToggleBtn(sPerf, 'Đổ bóng cây (Tree Shadows)', () => prefs.treeShadows !== false, () => {
      prefs.treeShadows = !(prefs.treeShadows !== false);
      watercolorForest.setCastShadows(prefs.treeShadows);
      settingsStore.save();
    });
  }
  makeToggleBtn(sPerf, 'Đổ bóng nhân vật (Traveller)', () => prefs.travellerShadow !== false, () => {
    prefs.travellerShadow = !(prefs.travellerShadow !== false);
    if (traveller.setCastShadow) traveller.setCastShadow(prefs.travellerShadow);
    settingsStore.save();
  });

  const smRow = document.createElement('div');
  smRow.className = 'pt-dev-row ctrl';
  const smLbl = document.createElement('label');
  smLbl.textContent = 'Độ phân giải bóng';
  const smSel = document.createElement('select');
  smSel.className = 'pt-dev-select';
  smSel.style.width = '92px';
  for (const val of [512, 1024, 2048, 4096]) {
    const o = document.createElement('option');
    o.value = String(val);
    o.textContent = `${val} px`;
    smSel.appendChild(o);
  }
  smSel.addEventListener('change', () => {
    prefs.shadowMapSize = parseInt(smSel.value, 10);
    settingsStore.applyQualityPipeline();
    settingsStore.save();
  });
  uiRefreshers.push(() => { smSel.value = String(QUALITY[state.quality].shadowMapSize); });
  smRow.append(smLbl, smSel);
  sPerf.appendChild(smRow);

  makeToggleBtn(sPerf, 'Hậu kỳ (Post-Processing)', () => prefs.postEnabled, () => {
    prefs.postEnabled = !prefs.postEnabled;
    settingsStore.applyVisuals();
    settingsStore.save();
  });

  const sPostVis = makeSec(pGfx, 'Màu sắc & Hậu kỳ');
  const setPostPref = (key, v) => {
    prefs[key] = v;
    settingsStore.applyVisuals();
    settingsStore.save();
  };
  makeSlider(sPostVis, 'Exposure', 0.5, 1.8, 0.05, () => prefs.exposure, (v) => setPostPref('exposure', v));
  makeSlider(sPostVis, 'Contrast', 0.7, 1.4, 0.05, () => prefs.contrast, (v) => setPostPref('contrast', v));
  makeSlider(sPostVis, 'Saturation', 0.4, 1.5, 0.05, () => prefs.saturation, (v) => setPostPref('saturation', v));
  makeSlider(sPostVis, 'Bloom', 0.0, 2.0, 0.05, () => prefs.bloom, (v) => setPostPref('bloom', v));
  makeSlider(sPostVis, 'Contact AO', 0.0, 2.0, 0.05, () => prefs.ao, (v) => setPostPref('ao', v));
  makeSlider(sPostVis, 'Sharpen', 0.0, 2.0, 0.05, () => prefs.sharpen, (v) => setPostPref('sharpen', v));
  makeSlider(sPostVis, 'Vignette', 0.0, 2.0, 0.05, () => prefs.vignette, (v) => setPostPref('vignette', v));
  makeSlider(sPostVis, 'Film Grain', 0.0, 2.0, 0.05, () => prefs.grain, (v) => setPostPref('grain', v));

  const gfxFoot = document.createElement('div');
  gfxFoot.className = 'pt-dev-btns';
  const resetAllBtn = document.createElement('button');
  resetAllBtn.type = 'button';
  resetAllBtn.className = 'pt-dev-btn';
  resetAllBtn.textContent = 'Khôi phục mặc định (Settings)';
  resetAllBtn.addEventListener('click', () => {
    settingsStore.resetAll();
    if (watercolorForest) watercolorForest.setCastShadows(true);
    if (traveller.setCastShadow) traveller.setCastShadow(true);
    if (life) {
      life.setWeather(prefs.weatherMode || 'auto');
      life.setWeatherIntensity(prefs.weatherIntensity ?? 1.0);
    }
    if (watercolorHorizon) {
      watercolorHorizon.setCloudsEnabled(true);
      watercolorHorizon.setCloudOpacity(BASE_FADE.edgeCloud);
    }
    refreshUI();
  });
  gfxFoot.appendChild(resetAllBtn);
  sPostVis.appendChild(gfxFoot);

  // ---- Telemetry Loop ----
  const kpiGridEl = wrap.querySelector('#pt-kpi-grid');
  const sublineEl = wrap.querySelector('#pt-dev-subline');
  const pillFpsEl = wrap.querySelector('#pt-dev-pill-fps');

  let acc = 0;
  let frames = 0;
  let fps = 0;
  let teleTimer = 0;

  function update(dt) {
    if (dt > 0) {
      acc += dt;
      frames++;
      if (acc >= 0.35) {
        fps = frames / acc;
        acc = 0;
        frames = 0;
      }
    }
    teleTimer += dt || 0;
    if (teleTimer < 0.25 && dt > 0) return;
    teleTimer = 0;

    pillFpsEl.textContent = fps > 0 ? Math.round(fps) : '--';
    if (!open) return;

    const p = traveller.position;
    const biome = world.biomeAt(p.x, p.z);
    const ws = world.stats();
    const fsStats = watercolorForest ? watercolorForest.stats() : { tree1: 0, tree2: 0, pine: 0, bush: 0, fxActive: 0 };
    const gsStats = painterlyGrass ? painterlyGrass.stats() : { grassCount: 0, flowerCount: 0 };
    const info = post && post.stats ? post.stats() : renderer.info.render;

    const kpis = [
      ['FPS / ms', `${fps > 0 ? fps.toFixed(0) : '--'} (${fps > 0 ? (1000 / fps).toFixed(1) : '--'})`],
      ['Calls', `${info.calls}`],
      ['Tris', `${info.triangles.toLocaleString()}`],
      ['Biome', biome],
      ['T1/T2/P/B', `${fsStats.tree1}/${fsStats.tree2}/${fsStats.pine || 0}/${fsStats.bush}`],
      ['Grass/Flw', `${gsStats.grassCount}/${gsStats.flowerCount}`],
    ];
    kpiGridEl.innerHTML = kpis.map(([k, v]) => `<div class="pt-kpi"><span class="k">${k}</span><span class="v">${v}</span></div>`).join('');
    const vr = world.viewReach || { reveal: 0 };
    const lodStr = fsStats.lod0 !== undefined ? ` · LOD ${fsStats.lod0}/${fsStats.lod1}/${fsStats.lod2}` : '';
    sublineEl.innerHTML = `<span>Pos (${p.x.toFixed(2)}, ${p.z.toFixed(2)})</span><span>Tiles ${ws.shown}/${ws.active} · R ${(vr.reveal || 0).toFixed(1)}t${lodStr}</span>`;
    syncQuickHead();
  }

  refreshUI();

  return {
    wrap,
    open: () => open,
    activeTab: () => activeTab,
    setOpen,
    setTab,
    teleportToBiome,
    refreshUI,
    update,
    follow,
    views,
    world,
    watercolorForest,
    painterlyGrass,
    watercolorHorizon,
    fpControl,
    settingsStore,
    dispose() {
      window.removeEventListener('keydown', onKeyDown, true);
      wrap.remove();
      style.remove();
    },
  };
}
