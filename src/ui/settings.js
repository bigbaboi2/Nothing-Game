// F4 Settings Panel: live graphics, visuals, world & UI configuration with localStorage persistence.
import { QUALITY } from '../core/config.js';
import { state } from '../core/state.js';

const STORAGE_KEY = 'papertrails:settings:v1';
const BASE_QUALITY = Object.fromEntries(
  Object.entries(QUALITY).map(([k, v]) => [k, { ...v, shadowTaps: [...v.shadowTaps] }]),
);

const DEFAULT_PREFS = {
  quality: null, // null = keep initial quality
  maxDpr: null, // null = use preset
  shadows: null,
  shadowMapSize: null,
  postEnabled: true,
  exposure: 1,
  contrast: 1,
  saturation: 1,
  bloom: 1,
  dof: 1,
  ao: 1,
  sharpen: 1,
  grain: 1,
  vignette: 1,
  cursorVisible: true,
  showFpsHud: false,
  freecam: false,
};

function loadPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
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

const CSS = `
#pt-settings-backdrop {
  position: fixed; inset: 0; z-index: 9000;
  display: none; align-items: center; justify-content: center;
  background: rgba(24, 15, 9, 0.48);
  backdrop-filter: blur(3px);
  font-family: Georgia, 'Times New Roman', serif;
  color: #2a1a12;
  cursor: default;
}
#pt-settings-backdrop.open { display: flex; }
#pt-settings-panel {
  width: min(560px, 92vw); max-height: 86vh;
  display: flex; flex-direction: column;
  background: #f3e5c8;
  border: 2px solid #5a3a28;
  border-radius: 10px;
  box-shadow: 0 18px 48px rgba(18, 10, 4, 0.55), inset 0 0 0 1px rgba(255, 248, 232, 0.7);
  overflow: hidden;
  user-select: none;
}
#pt-settings-head {
  display: flex; align-items: center; justify-content: space-between;
  padding: 12px 18px;
  background: #e7d2aa;
  border-bottom: 1px solid rgba(90, 58, 40, 0.28);
}
#pt-settings-title {
  font-size: 17px; font-weight: 700; letter-spacing: 0.04em;
}
#pt-settings-meta {
  display: flex; align-items: center; gap: 10px;
}
#pt-fps-badge {
  font: 600 12px/1 ui-monospace, SFMono-Regular, Consolas, monospace;
  padding: 4px 8px; border-radius: 5px;
  background: #5a3a28; color: #fbf6ea;
}
#pt-settings-close {
  border: 1px solid rgba(90, 58, 40, 0.4);
  background: #efe0c2; color: #2a1a12;
  width: 28px; height: 28px; border-radius: 6px;
  font: 700 16px/1 sans-serif; cursor: pointer;
}
#pt-settings-close:hover { background: #d9a441; color: #fff; }
#pt-settings-body {
  padding: 14px 18px 18px;
  overflow-y: auto;
  display: flex; flex-direction: column; gap: 16px;
}
.pt-sec {
  background: rgba(255, 250, 238, 0.55);
  border: 1px solid rgba(90, 58, 40, 0.2);
  border-radius: 8px;
  padding: 12px 14px;
  display: flex; flex-direction: column; gap: 10px;
}
.pt-sec-title {
  font-size: 13px; font-weight: 700; text-transform: uppercase;
  letter-spacing: 0.08em; color: #5a3a28;
  border-bottom: 1px solid rgba(90, 58, 40, 0.15);
  padding-bottom: 5px; margin-bottom: 2px;
}
.pt-row {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  font-size: 13.5px;
}
.pt-row label { flex: 1; }
.pt-ctrl {
  display: flex; align-items: center; gap: 8px;
}
.pt-seg {
  display: inline-flex; border: 1px solid rgba(90, 58, 40, 0.35);
  border-radius: 6px; overflow: hidden; background: #efe0c2;
}
.pt-seg button {
  border: 0; border-right: 1px solid rgba(90, 58, 40, 0.2);
  background: transparent; color: #2a1a12;
  padding: 5px 10px; font: 600 12px/1.1 Georgia, serif; cursor: pointer;
}
.pt-seg button:last-child { border-right: 0; }
.pt-seg button.active { background: #5a3a28; color: #fbf6ea; }
.pt-seg button:hover:not(.active) { background: rgba(217, 164, 65, 0.28); }
.pt-range {
  width: 145px; accent-color: #b9603f; cursor: pointer;
}
.pt-val {
  min-width: 40px; text-align: right;
  font: 600 12px/1 ui-monospace, SFMono-Regular, Consolas, monospace;
  color: #5a3a28;
}
.pt-btn {
  border: 1px solid rgba(90, 58, 40, 0.4);
  background: #e8d3ac; color: #2a1a12;
  padding: 5px 12px; border-radius: 6px;
  font: 600 12px/1.2 Georgia, serif; cursor: pointer;
}
.pt-btn:hover { background: #d9a441; color: #fff; }
.pt-btn.on { background: #4f6b4a; color: #fbf6ea; border-color: #4f6b4a; }
.pt-select {
  border: 1px solid rgba(90, 58, 40, 0.4);
  background: #efe0c2; color: #2a1a12;
  padding: 4px 8px; border-radius: 6px;
  font: 600 12px/1.2 Georgia, serif; cursor: pointer;
}
#pt-settings-foot {
  display: flex; align-items: center; justify-content: space-between;
  padding: 10px 18px;
  background: #e7d2aa;
  border-top: 1px solid rgba(90, 58, 40, 0.25);
  font-size: 12px; color: #5a3a28;
}
#pt-fps-hud {
  position: fixed; top: 12px; right: 14px; z-index: 8000;
  padding: 5px 9px; border-radius: 6px;
  background: rgba(42, 26, 18, 0.72); color: #fbf6ea;
  font: 600 12px/1 ui-monospace, SFMono-Regular, Consolas, monospace;
  pointer-events: none; user-select: none; display: none;
}
#pt-fps-hud.on { display: block; }
`;

export function createSettingsUI({
  canvas,
  setRendererQuality,
  lights,
  materials,
  post,
  resize,
  daynight,
  views,
  follow,
  music,
  audio,
}) {
  const prefs = loadPrefs();
  let isOpen = false;
  let fpsFrames = 0;
  let fpsTimer = 0;
  let currentFps = 60;

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const fpsHud = document.createElement('div');
  fpsHud.id = 'pt-fps-hud';
  fpsHud.textContent = '-- FPS';
  document.body.appendChild(fpsHud);

  const backdrop = document.createElement('div');
  backdrop.id = 'pt-settings-backdrop';
  backdrop.innerHTML = `
    <div id="pt-settings-panel" role="dialog" aria-label="Cài đặt Papertrails">
      <div id="pt-settings-head">
        <div id="pt-settings-title">Cài đặt Papertrails (F4)</div>
        <div id="pt-settings-meta">
          <span id="pt-fps-badge">-- FPS</span>
          <button id="pt-settings-close" type="button" title="Đóng (F4 / Esc)">×</button>
        </div>
      </div>
      <div id="pt-settings-body"></div>
      <div id="pt-settings-foot">
        <span>Nhấn <b>F4</b> hoặc <b>Esc</b> để đóng/mở</span>
        <button id="pt-grove-btn" class="pt-btn" type="button">Vào rừng ven suối</button>
        <button id="pt-reset-btn" class="pt-btn" type="button">Khôi phục mặc định</button>
      </div>
    </div>
  `;
  document.body.appendChild(backdrop);

  const body = backdrop.querySelector('#pt-settings-body');
  const fpsBadge = backdrop.querySelector('#pt-fps-badge');
  const closeBtn = backdrop.querySelector('#pt-settings-close');
  const resetBtn = backdrop.querySelector('#pt-reset-btn');

  // Stop clicks/keys inside the panel from reaching the game canvas.
  const panel = backdrop.querySelector('#pt-settings-panel');
  for (const evt of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'wheel']) {
    backdrop.addEventListener(evt, (e) => e.stopPropagation());
  }
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) setOpen(false);
  });
  panel.addEventListener('click', (e) => e.stopPropagation());
  backdrop.querySelector('#pt-grove-btn').addEventListener('click',()=>{
    const url=new URL(location.href);
    url.searchParams.set('style','painted');url.searchParams.set('view','main');
    location.assign(url.href);
  });
  closeBtn.addEventListener('click', () => setOpen(false));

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
    v.dof = prefs.dof;
    v.ao = prefs.ao;
    v.sharpen = prefs.sharpen;
    v.grain = prefs.grain;
    v.vignette = prefs.vignette;
    post.enabled = prefs.postEnabled;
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
    if (!prefs.freecam && follow) follow.resetCamera();
    fpsHud.classList.toggle('on', !!prefs.showFpsHud);
  }

  // ---- UI Builders ----
  function makeSection(title) {
    const sec = document.createElement('div');
    sec.className = 'pt-sec';
    const h = document.createElement('div');
    h.className = 'pt-sec-title';
    h.textContent = title;
    sec.appendChild(h);
    body.appendChild(sec);
    return sec;
  }

  function makeRow(sec, labelText) {
    const row = document.createElement('div');
    row.className = 'pt-row';
    const lbl = document.createElement('label');
    lbl.textContent = labelText;
    const ctrl = document.createElement('div');
    ctrl.className = 'pt-ctrl';
    row.append(lbl, ctrl);
    sec.appendChild(row);
    return ctrl;
  }

  function addSlider(sec, labelText, key, min, max, step, fmt = (v) => v.toFixed(2)) {
    const ctrl = makeRow(sec, labelText);
    const input = document.createElement('input');
    input.type = 'range';
    input.className = 'pt-range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(prefs[key]);
    const val = document.createElement('span');
    val.className = 'pt-val';
    val.textContent = fmt(prefs[key]);
    input.addEventListener('input', () => {
      prefs[key] = parseFloat(input.value);
      val.textContent = fmt(prefs[key]);
      applyVisuals();
      savePrefs(prefs);
    });
    ctrl.append(input, val);
    return () => {
      input.value = String(prefs[key]);
      val.textContent = fmt(prefs[key]);
    };
  }

  function addToggle(sec, labelText, getVal, onToggle) {
    const ctrl = makeRow(sec, labelText);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pt-btn';
    const sync = () => {
      const on = !!getVal();
      btn.textContent = on ? 'Bật' : 'Tắt';
      btn.classList.toggle('on', on);
    };
    btn.addEventListener('click', () => {
      onToggle();
      sync();
    });
    sync();
    ctrl.appendChild(btn);
    return sync;
  }

  const updaters = [];

  function buildForm() {
    body.innerHTML = '';
    updaters.length = 0;

    // 1. Cấu hình & Hiệu năng
    const sPerf = makeSection('Cấu hình & Hiệu năng');

    const qCtrl = makeRow(sPerf, 'Chất lượng đồ họa');
    const qSeg = document.createElement('div');
    qSeg.className = 'pt-seg';
    const qOpts = [
      ['low', 'Thấp'],
      ['med', 'Trung bình'],
      ['high', 'Cao'],
    ];
    const qBtns = qOpts.map(([id, text]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.addEventListener('click', () => {
        prefs.quality = id;
        prefs.maxDpr = null;
        prefs.shadows = null;
        prefs.shadowMapSize = null;
        applyQualityPipeline();
        savePrefs(prefs);
        refreshUI();
      });
      qSeg.appendChild(b);
      return [id, b];
    });
    qCtrl.appendChild(qSeg);
    updaters.push(() => {
      for (const [id, b] of qBtns) b.classList.toggle('active', state.quality === id);
    });

    const dprCtrl = makeRow(sPerf, 'Tỷ lệ độ phân giải (DPR)');
    const dprSel = document.createElement('select');
    dprSel.className = 'pt-select';
    for (const val of [0.75, 1, 1.25, 1.5, 2]) {
      const o = document.createElement('option');
      o.value = String(val);
      o.textContent = `${val}x`;
      dprSel.appendChild(o);
    }
    dprSel.addEventListener('change', () => {
      prefs.maxDpr = parseFloat(dprSel.value);
      applyQualityPipeline();
      savePrefs(prefs);
    });
    dprCtrl.appendChild(dprSel);
    updaters.push(() => {
      dprSel.value = String(QUALITY[state.quality].maxDpr);
    });

    updaters.push(addToggle(sPerf, 'Đổ bóng (Shadows)', () => QUALITY[state.quality].shadows, () => {
      prefs.shadows = !QUALITY[state.quality].shadows;
      applyQualityPipeline();
      savePrefs(prefs);
    }));

    const smCtrl = makeRow(sPerf, 'Độ phân giải bóng');
    const smSel = document.createElement('select');
    smSel.className = 'pt-select';
    for (const val of [512, 1024, 2048, 4096]) {
      const o = document.createElement('option');
      o.value = String(val);
      o.textContent = `${val} px`;
      smSel.appendChild(o);
    }
    smSel.addEventListener('change', () => {
      prefs.shadowMapSize = parseInt(smSel.value, 10);
      applyQualityPipeline();
      savePrefs(prefs);
    });
    smCtrl.appendChild(smSel);
    updaters.push(() => {
      smSel.value = String(QUALITY[state.quality].shadowMapSize);
    });

    updaters.push(addToggle(sPerf, 'Hậu kỳ (Post-Processing)', () => prefs.postEnabled, () => {
      prefs.postEnabled = !prefs.postEnabled;
      applyVisuals();
      savePrefs(prefs);
    }));

    // 2. Hình ảnh & Hậu kỳ
    const sVis = makeSection('Hình ảnh & Màu sắc');
    updaters.push(addSlider(sVis, 'Độ sáng (Exposure)', 'exposure', 0.5, 1.5, 0.05));
    updaters.push(addSlider(sVis, 'Độ tương phản (Contrast)', 'contrast', 0.7, 1.4, 0.05));
    updaters.push(addSlider(sVis, 'Độ bão hòa màu (Saturation)', 'saturation', 0.4, 1.5, 0.05));
    updaters.push(addSlider(sVis, 'Phát sáng (Bloom)', 'bloom', 0, 2, 0.05));
    updaters.push(addSlider(sVis, 'Làm mờ nền (Tilt-Shift DoF)', 'dof', 0, 2, 0.05));
    updaters.push(addSlider(sVis, 'Đổ bóng tiếp xúc (AO)', 'ao', 0, 2, 0.05));
    updaters.push(addSlider(sVis, 'Độ sắc nét (Sharpen)', 'sharpen', 0, 2, 0.05));
    updaters.push(addSlider(sVis, 'Viền tối góc (Vignette)', 'vignette', 0, 2, 0.05));
    updaters.push(addSlider(sVis, 'Nhiễu hạt phim (Grain)', 'grain', 0, 2, 0.05));

    // 3. Thế giới, Âm thanh & Giao diện
    const sWorld = makeSection('Thế giới, Âm thanh & Giao diện');
    updaters.push(addToggle(sWorld, 'Chế độ Ban đêm (N)', () => daynight.night, () => daynight.toggle()));

    const camCtrl = makeRow(sWorld, 'Góc nhìn Camera (V)');
    const camBtn = document.createElement('button');
    camBtn.type = 'button';
    camBtn.className = 'pt-btn';
    camBtn.addEventListener('click', () => {
      views.next();
      camBtn.textContent = `Đổi (${views.name})`;
    });
    camCtrl.appendChild(camBtn);
    updaters.push(() => {
      camBtn.textContent = `Đổi (${views.name})`;
    });

    updaters.push(addToggle(sWorld, 'Camera tự do (Freecam: cuộn / chuột phải / R)', () => prefs.freecam, () => {
      prefs.freecam = !prefs.freecam;
      if (!prefs.freecam && follow) follow.resetCamera();
      savePrefs(prefs);
    }));

    updaters.push(addToggle(sWorld, 'Nhạc nền (M)', () => music.on, () => music.toggle()));
    updaters.push(addToggle(sWorld, 'Âm thanh tổng (Audio)', () => !audio.muted, () => audio.setMuted(!audio.muted)));
    updaters.push(addToggle(sWorld, 'Hiển thị con trỏ chuột', () => prefs.cursorVisible, () => {
      prefs.cursorVisible = !prefs.cursorVisible;
      applyCursor();
      savePrefs(prefs);
    }));
    updaters.push(addToggle(sWorld, 'Hiện bộ đếm FPS góc màn hình', () => prefs.showFpsHud, () => {
      prefs.showFpsHud = !prefs.showFpsHud;
      fpsHud.classList.toggle('on', prefs.showFpsHud);
      savePrefs(prefs);
    }));
  }

  function refreshUI() {
    for (const fn of updaters) fn();
  }

  function setOpen(next) {
    isOpen = !!next;
    backdrop.classList.toggle('open', isOpen);
    if (isOpen) {
      refreshUI();
      // Always show cursor while settings dialog is open.
      document.documentElement.style.cursor = 'default';
      document.body.style.cursor = 'default';
    } else {
      applyCursor();
    }
  }

  resetBtn.addEventListener('click', () => {
    Object.assign(prefs, DEFAULT_PREFS);
    savePrefs(prefs);
    applyAll();
    refreshUI();
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'F4') {
      e.preventDefault();
      e.stopPropagation();
      setOpen(!isOpen);
    } else if (e.code === 'Escape' && isOpen) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    }
  }, true);

  buildForm();
  applyAll();
  refreshUI();

  return {
    get open() { return isOpen; },
    get freecam() { return !!prefs.freecam; },
    toggle() { setOpen(!isOpen); },
    setOpen,
    update(rawDt) {
      fpsFrames++;
      fpsTimer += rawDt;
      if (fpsTimer >= 0.4) {
        currentFps = Math.round(fpsFrames / fpsTimer);
        fpsFrames = 0;
        fpsTimer = 0;
        const txt = `${currentFps} FPS`;
        fpsBadge.textContent = txt;
        if (prefs.showFpsHud) fpsHud.textContent = txt;
      }
    },
  };
}
