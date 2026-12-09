// Dedicated F3 Character Dev Panel for Konoha (Tinh Linh Lá & Sinh Vật Lá)
// Clean 4-tab layout matching F4 Dev Studio (devpanel.js).
import { PALETTE_KEYS, BASE_PALETTES } from '../watercolor/palettes.js';

const CSS = `
#pt-konoha-wrap {
  position: fixed; top: 10px; left: 10px; z-index: 8510;
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 11.5px; color: #eef2f5;
  pointer-events: auto; user-select: none;
}
#pt-konoha-pill { display: none !important; }
#pt-konoha-panel {
  display: none; flex-direction: column;
  width: 360px; max-height: calc(100vh - 20px);
  background: rgba(14, 21, 18, 0.94);
  border: 1px solid rgba(154, 214, 140, 0.42);
  border-radius: 10px;
  box-shadow: 0 14px 40px rgba(0, 0, 0, 0.58);
  backdrop-filter: blur(10px);
  overflow: hidden;
}
#pt-konoha-wrap.open #pt-konoha-panel { display: flex; }

#pt-konoha-head {
  display: flex; align-items: center; justify-content: space-between; gap: 6px;
  padding: 8px 10px; background: rgba(22, 34, 28, 0.96);
  border-bottom: 1px solid rgba(255, 255, 255, 0.09);
}
#pt-konoha-head strong { color: #b5ea9e; letter-spacing: 0.05em; font-size: 11.5px; }
.pt-k-acts { display: flex; align-items: center; gap: 4px; }
.pt-k-mini {
  border: 1px solid rgba(255, 255, 255, 0.18); background: rgba(255, 255, 255, 0.07);
  color: #dbe5ec; border-radius: 5px; padding: 2px 7px; cursor: pointer; font: inherit; font-size: 10.5px;
}
.pt-k-mini:hover { background: rgba(136, 223, 78, 0.25); color: #fff; }

#pt-k-status {
  padding: 7px 10px;
  background: rgba(18, 27, 23, 0.90);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  display: flex; flex-direction: column; gap: 5px;
}
.pt-k-bar-head { display: flex; justify-content: space-between; font-size: 10.2px; color: #dce4ea; }
.pt-k-bar-track { height: 6px; border-radius: 999px; background: rgba(255, 255, 255, 0.10); overflow: hidden; }
#pt-k-bar-fill { height: 100%; width: 100%; border-radius: 999px; background: linear-gradient(90deg, #548554, #88df4e); }
#pt-k-boost-fill { height: 100%; width: 0%; border-radius: 999px; background: linear-gradient(90deg, #64d6c4, #d2ff8e); }
.pt-k-meta { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 9.8px; color: #9ec4b0; }
#pt-k-ctrl-badge {
  padding: 1px 6px; border-radius: 999px; font-weight: 700; font-size: 9.6px;
  background: rgba(136, 223, 78, 0.16); color: #bdf29d; border: 1px solid rgba(136, 223, 78, 0.35);
}
#pt-k-tree-status { font-size: 9.8px; color: #b5ea9e; line-height: 1.3; }

#pt-k-tabs {
  display: grid; grid-template-columns: repeat(4, 1fr); gap: 3px;
  padding: 6px 8px; background: rgba(19, 28, 24, 0.95);
  border-bottom: 1px solid rgba(255, 255, 255, 0.09);
}
.pt-k-tab {
  border: 1px solid rgba(255, 255, 255, 0.12); background: rgba(255, 255, 255, 0.04);
  color: #aab7c2; border-radius: 6px; padding: 5px 3px;
  cursor: pointer; font: inherit; font-size: 10.2px; font-weight: 600; text-align: center;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.pt-k-tab:hover { background: rgba(255, 255, 255, 0.10); color: #eef2f5; }
.pt-k-tab.active {
  background: rgba(136, 223, 78, 0.22); border-color: rgba(154, 214, 140, 0.65); color: #c8f3b2;
}

#pt-konoha-body {
  padding: 8px 10px 12px; overflow-y: auto; flex: 1;
  display: flex; flex-direction: column; gap: 8px;
}
.pt-k-pane { display: none; flex-direction: column; gap: 8px; }
.pt-k-pane.active { display: flex; }

.pt-k-sec {
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 7px; padding: 7px 9px;
  display: flex; flex-direction: column; gap: 6px;
}
.pt-k-sec-head {
  display: flex; align-items: center; justify-content: space-between; gap: 6px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08); padding-bottom: 3px;
}
.pt-k-sec-t {
  font-size: 10px; font-weight: 700; text-transform: uppercase;
  letter-spacing: 0.08em; color: #9ad68c;
}
.pt-k-pills { display: flex; gap: 3px; flex-shrink: 0; }
.pt-k-pill-btn {
  padding: 2px 6px; border-radius: 4px; cursor: pointer; font: inherit; font-size: 9.8px;
  border: 1px solid rgba(255, 255, 255, 0.16); background: rgba(255, 255, 255, 0.06); color: #cad8e0;
  white-space: nowrap;
}
.pt-k-pill-btn.active {
  background: rgba(136, 223, 78, 0.28); border-color: rgba(154, 214, 140, 0.72); color: #fff;
}

.pt-k-row {
  display: grid; grid-template-columns: 128px 1fr 40px; align-items: center; gap: 6px; font-size: 10.4px;
}
.pt-k-row label { color: #c9d4dd; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pt-k-row input[type=range] { width: 100%; accent-color: #88df4e; cursor: pointer; margin: 0; }
.pt-k-row span.val { text-align: right; color: #9ad68c; font-weight: 700; font-size: 10.2px; }
.pt-k-select {
  width: 100%; padding: 4px 6px; border-radius: 5px; font: inherit; font-size: 10.6px;
  background: #18231e; color: #eef2f5; border: 1px solid rgba(255, 255, 255, 0.2);
}
.pt-k-chk { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 10.4px; color: #dce4ea; cursor: pointer; }
.pt-k-chk input { accent-color: #88df4e; margin: 0; cursor: pointer; }
.pt-k-cols { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; text-align: center; font-size: 9.8px; color: #9aa7b2; }
.pt-k-cols input[type=color] {
  width: 100%; height: 22px; border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px; background: none; padding: 0; cursor: pointer;
}
.pt-k-btns { display: flex; flex-wrap: wrap; gap: 5px; }
.pt-k-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; }
.pt-k-grid3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; }
.pt-k-btn {
  padding: 4px 7px; border-radius: 5px; cursor: pointer; font: inherit; font-size: 10.2px; text-align: center;
  border: 1px solid rgba(154, 214, 140, 0.30); background: rgba(136, 223, 78, 0.10); color: #e2f5da;
}
.pt-k-btn:hover { background: rgba(136, 223, 78, 0.24); }
.pt-k-btn.active {
  background: rgba(136, 223, 78, 0.32); border-color: rgba(164, 244, 112, 0.85); color: #ffffff; font-weight: 700;
}
.pt-k-hint { font-size: 9.8px; color: #96aab6; line-height: 1.35; }
`;

const SLIDER_GROUPS = [
  {
    title: 'Lá & Kích thước',
    specs: [
      { key: 'leafCount', label: 'Số lượng lá', min: 60, max: 420, step: 10, fmt: (v) => String(Math.round(v)) },
      { key: 'leafScale', label: 'Cỡ lá tổng', min: 0.5, max: 1.9, step: 0.05, fmt: (v) => v.toFixed(2) },
      { key: 'leafSizeMin', label: 'Cỡ lá nhỏ nhất', min: 0.25, max: 1.6, step: 0.05, fmt: (v) => v.toFixed(2) },
      { key: 'leafSizeMax', label: 'Cỡ lá lớn nhất', min: 0.6, max: 2.6, step: 0.05, fmt: (v) => v.toFixed(2) },
      { key: 'hollowness', label: 'Độ rỗng khối lá', min: 0.5, max: 1.7, step: 0.05, fmt: (v) => v.toFixed(2) },
      { key: 'amorphAmp', label: 'Độ bất định hình', min: 0.0, max: 2.0, step: 0.05, fmt: (v) => v.toFixed(2) },
    ],
  },
  {
    title: 'Bay, Nhảy & Đuôi lá',
    specs: [
      { key: 'hoverHeight', label: 'Độ cao bay cách đất', min: 0.15, max: 0.85, step: 0.02, fmt: (v) => v.toFixed(2) },
      { key: 'jumpDive', label: 'Độ cắm đầu khi nhảy', min: 0.0, max: 1.8, step: 0.05, fmt: (v) => v.toFixed(2) },
      { key: 'tailJumpReact', label: 'Phản ứng đuôi nhảy', min: 0.0, max: 1.5, step: 0.05, fmt: (v) => v.toFixed(2) },
      { key: 'tailLength', label: 'Độ dài đuôi lá', min: 0.15, max: 2.5, step: 0.05, fmt: (v) => v.toFixed(2) },
      { key: 'windWisps', label: 'Dải gió luồng khí', min: 0.0, max: 2.0, step: 0.05, fmt: (v) => v.toFixed(2) },
    ],
  },
  {
    title: 'Xoáy, Đống lá & Đêm',
    specs: [
      { key: 'swirlSpeed', label: 'Tốc độ xoáy nhẹ', min: 0.1, max: 2.2, step: 0.05, fmt: (v) => v.toFixed(2) },
      { key: 'shedRate', label: 'Tốc độ rụng lá', min: 0.2, max: 2.5, step: 0.05, fmt: (v) => v.toFixed(2) },
      { key: 'pileHeight', label: 'Chiều cao đống lá', min: 0.25, max: 0.85, step: 0.02, fmt: (v) => v.toFixed(2) },
      { key: 'playfulness', label: 'Độ tinh nghịch', min: 0.0, max: 2.5, step: 0.05, fmt: (v) => v.toFixed(2) },
      { key: 'leafVariance', label: 'Đa dạng sắc lá', min: 0.0, max: 2.0, step: 0.05, fmt: (v) => v.toFixed(2) },
      { key: 'glow', label: 'Đèn đom đóm & đêm', min: 0.0, max: 2.0, step: 0.05, fmt: (v) => v.toFixed(2) },
    ],
  },
];

const MOUND_SPECS = [
  ['random', 'Ngẫu nhiên'],
  ['mound', 'Chóp lá'],
  ['nest', 'Tổ lá'],
  ['spiral', 'Xoáy ốc'],
  ['ripple', 'Thảm sóng'],
  ['spire', 'Tháp lá'],
];

const EXPR_SPECS = [
  ['random', 'Ngẫu nhiên'],
  ['smiley', 'Cười vui'],
  ['cute', 'Đáng yêu'],
  ['happy_eyes', 'Tít mắt'],
  ['wink', 'Nháy mắt'],
  ['surprised', 'Ngạc nhiên'],
  ['sleepy', 'Buồn ngủ'],
  ['cat', 'Mặt mèo'],
  ['heart_eyes', 'Mắt tim'],
  ['cheeky', 'Lè lưỡi'],
];

const ANIMAL_SPECS = [
  ['butterfly', 'Bướm bay'],
  ['bird', 'Chim bay'],
  ['deer', 'Hươu nai'],
  ['rabbit', 'Thỏ con'],
];

const KIN_BEHAVIOR_SPECS = [
  ['auto', 'Tự nhiên'],
  ['chase', 'Đuổi bắt'],
  ['chase_butterfly', 'Bắt bướm'],
  ['pickup_leaf', 'Nhặt lá'],
  ['climb_art', 'Leo biểu cảm'],
  ['trip_fall', 'Ngã & Đỡ'],
  ['hiphop', 'Nhảy Hiphop'],
  ['tantrum', 'Ăn vạ'],
  ['climb_konoha', 'Trèo Konoha'],
  ['rest', 'Ngồi đất'],
];

export function createKonohaPanel({
  traveller,
  fpControl,
  settingsStore,
  canOpenDev,
  i18n = null,
  onCreatureControlChanged = null,
  onNotify = null,
}) {
  const konoha = traveller && traveller.konoha;
  if (!konoha) {
    return { open: () => false, setOpen: () => {}, update: () => {}, dispose: () => {} };
  }

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const wrap = document.createElement('div');
  wrap.id = 'pt-konoha-wrap';
  wrap.innerHTML = `
    <button id="pt-konoha-pill" type="button">F3 · KONOHA · <span id="pt-k-pill-pct">100%</span></button>
    <div id="pt-konoha-panel" role="dialog" aria-label="Konoha Character Dev Panel">
      <div id="pt-konoha-head">
        <strong>KONOHA STUDIO (F3)</strong>
        <div class="pt-k-acts">
          <button id="pt-k-reset" class="pt-k-mini" type="button" title="Khôi phục mặc định Konoha">Mặc định</button>
          <button id="pt-k-close" class="pt-k-mini" type="button" title="Đóng (F3 / Esc)">✕</button>
        </div>
      </div>
      <div id="pt-k-status">
        <div class="pt-k-bar-head"><span>Lượng lá</span><span id="pt-k-bar-val">100%</span></div>
        <div class="pt-k-bar-track"><div id="pt-k-bar-fill"></div></div>
        <div class="pt-k-bar-head"><span>Tích Boost (Shift &gt;3s)</span><span id="pt-k-boost-val">0.0s / 3.0s</span></div>
        <div class="pt-k-bar-track"><div id="pt-k-boost-fill"></div></div>
        <div class="pt-k-meta">
          <span id="pt-k-ctrl-badge">Konoha (Chính)</span>
          <span id="pt-k-spd-status">Tốc độ: 100%</span>
        </div>
        <div id="pt-k-tree-status"></div>
      </div>
      <div id="pt-k-tabs">
        <button class="pt-k-tab active" data-tab="basic" type="button">Cơ bản</button>
        <button class="pt-k-tab" data-tab="art" type="button">Đống &amp; 2D</button>
        <button class="pt-k-tab" data-tab="kin" type="button">Sinh Vật</button>
        <button class="pt-k-tab" data-tab="tune" type="button">Thông số</button>
      </div>
      <div id="pt-konoha-body"></div>
    </div>
  `;
  document.body.appendChild(wrap);

  for (const ev of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'wheel']) {
    wrap.addEventListener(ev, (e) => e.stopPropagation());
  }

  let open = false;
  let activeTab = 'basic';
  let selectedCircleMode = 'random';
  const body = wrap.querySelector('#pt-konoha-body');
  const pillPctEl = wrap.querySelector('#pt-k-pill-pct');
  const barValEl = wrap.querySelector('#pt-k-bar-val');
  const barFillEl = wrap.querySelector('#pt-k-bar-fill');
  const boostValEl = wrap.querySelector('#pt-k-boost-val');
  const boostFillEl = wrap.querySelector('#pt-k-boost-fill');
  const ctrlBadgeEl = wrap.querySelector('#pt-k-ctrl-badge');
  const spdStatusEl = wrap.querySelector('#pt-k-spd-status');
  const treeStatusEl = wrap.querySelector('#pt-k-tree-status');
  const syncFns = [];

  const panes = {};
  for (const key of ['basic', 'art', 'kin', 'tune']) {
    const pane = document.createElement('div');
    pane.className = 'pt-k-pane' + (key === activeTab ? ' active' : '');
    body.appendChild(pane);
    panes[key] = pane;
  }

  wrap.querySelectorAll('.pt-k-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.tab;
      wrap.querySelectorAll('.pt-k-tab').forEach((b) => b.classList.toggle('active', b === btn));
      for (const k in panes) panes[k].classList.toggle('active', k === activeTab);
      btn.blur();
    });
  });

  function makeSec(paneKey, title, rightNode = null) {
    const sec = document.createElement('div');
    sec.className = 'pt-k-sec';
    const head = document.createElement('div');
    head.className = 'pt-k-sec-head';
    const t = document.createElement('div');
    t.className = 'pt-k-sec-t';
    t.textContent = title;
    head.appendChild(t);
    if (rightNode) head.appendChild(rightNode);
    sec.appendChild(head);
    panes[paneKey].appendChild(sec);
    return sec;
  }

  // ---- TAB 1: Cơ bản ----
  const sRes = makeSec('basic', 'Lượng lá & Làm sạch');
  const resBtns = document.createElement('div');
  resBtns.className = 'pt-k-grid2';
  for (const [label, fn] of [
    ['Nạp đầy 100%', () => traveller.setLeafResource && traveller.setLeafResource(1.0)],
    ['Thử thưa 25%', () => traveller.setLeafResource && traveller.setLeafResource(0.25)],
    ['Thử 16 lá', () => traveller.setLeafResource && traveller.setLeafResource(0.01)],
    ['Dọn lá rơi', () => traveller.clearLeafTrails && traveller.clearLeafTrails()],
  ]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pt-k-btn';
    b.textContent = label;
    b.addEventListener('click', () => { fn(); b.blur(); });
    resBtns.appendChild(b);
  }
  sRes.appendChild(resBtns);

  const sActs = makeSec('basic', 'Hoạt ảnh & Kỹ năng');
  const actBtns = document.createElement('div');
  actBtns.className = 'pt-k-grid2';
  for (const [label, fn] of [
    ['Gió thổi (G)', () => konoha.triggerGust()],
    ['Nhảy & Lướt', () => traveller.triggerJumpGlide && traveller.triggerJumpGlide()],
    ['Xếp đống', () => konoha.setForcePile(true)],
    ['Hợp thể (H)', () => konoha.triggerAssemble()],
    ['Lốc xoáy (J)', () => konoha.triggerDance()],
    ['Mọc mầm (K)', () => { konoha.setForcePile(true); konoha.triggerSprout(); }],
  ]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pt-k-btn';
    b.textContent = label;
    b.addEventListener('click', () => { fn(); b.blur(); });
    actBtns.appendChild(b);
  }
  const basicHint = document.createElement('div');
  basicHint.className = 'pt-k-hint';
  basicHint.textContent = 'Giữ Shift + di chuyển >3s để tích Boost xoáy gió (+15% tốc độ). Phím P bật/tắt Camera tự do.';
  sActs.append(actBtns, basicHint);

  // ---- TAB 2: Đống & 2D ----
  const sMound = makeSec('art', 'Kiểu đống lá (Idle · Phím O)');
  const moundGrid = document.createElement('div');
  moundGrid.className = 'pt-k-grid3';
  const moundButtons = [];
  for (const [key, label] of MOUND_SPECS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pt-k-btn' + (key === 'random' ? ' active' : '');
    b.textContent = label;
    b.addEventListener('click', () => {
      moundButtons.forEach((x) => x.classList.toggle('active', x === b));
      traveller.triggerPileStyle ? traveller.triggerPileStyle(key) : konoha.triggerPileStyle(key);
      b.blur();
    });
    moundButtons.push(b);
    moundGrid.appendChild(b);
  }
  sMound.appendChild(moundGrid);

  const modePills = document.createElement('div');
  modePills.className = 'pt-k-pills';
  const modeButtons = [];
  for (const [mKey, mLbl] of [['random', 'Ngẫu nhiên'], ['sweep', 'Quét'], ['train', 'Vòng']]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pt-k-pill-btn' + (mKey === selectedCircleMode ? ' active' : '');
    b.textContent = mLbl;
    b.addEventListener('click', () => {
      selectedCircleMode = mKey;
      modeButtons.forEach((x) => x.classList.toggle('active', x === b));
      b.blur();
    });
    modeButtons.push(b);
    modePills.appendChild(b);
  }
  const sExpr = makeSec('art', 'Biểu cảm 2D (x3 · L)', modePills);
  const exprGrid = document.createElement('div');
  exprGrid.className = 'pt-k-grid3';
  const artButtons = [];
  const trigger2D = (shape, opts = null) => {
    if (traveller.triggerIdleArt) traveller.triggerIdleArt(shape, opts || { circleMode: selectedCircleMode });
    else {
      konoha.setForcePile(true);
      konoha.triggerIdleArt(shape, opts || { circleMode: selectedCircleMode });
    }
  };
  for (const [key, label] of EXPR_SPECS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pt-k-btn' + (key === 'random' ? ' active' : '');
    b.textContent = label;
    b.addEventListener('click', () => {
      artButtons.forEach((x) => x.classList.toggle('active', x === b));
      trigger2D(key);
      b.blur();
    });
    artButtons.push(b);
    exprGrid.appendChild(b);
  }
  sExpr.appendChild(exprGrid);

  const sAnimal = makeSec('art', 'Động vật lá 2D & Chỉ hướng');
  const animalGrid = document.createElement('div');
  animalGrid.className = 'pt-k-grid2';
  for (const [key, label] of ANIMAL_SPECS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pt-k-btn';
    b.textContent = label;
    b.addEventListener('click', () => {
      artButtons.forEach((x) => x.classList.toggle('active', x === b));
      trigger2D(key, { circleMode: 'sweep' });
      b.blur();
    });
    artButtons.push(b);
    animalGrid.appendChild(b);
  }
  const arrowRow = document.createElement('div');
  arrowRow.className = 'pt-k-grid2';
  for (const [shape, label] of [['arrow_left', '⬅ Mũi tên trái'], ['arrow_right', 'Mũi tên phải ➡']]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pt-k-btn';
    b.textContent = label;
    b.addEventListener('click', () => {
      artButtons.forEach((x) => x.classList.toggle('active', x === b));
      trigger2D(shape, { circleMode: 'sweep' });
      b.blur();
    });
    artButtons.push(b);
    arrowRow.appendChild(b);
  }
  sAnimal.append(animalGrid, arrowRow);

  // ---- TAB 3: Sinh Vật ----
  const sKinCtrl = makeSec('kin', 'Tự tách & Điều khiển (T / R / Tab)');
  const autoKinLbl = document.createElement('label');
  autoKinLbl.className = 'pt-k-chk';
  const autoKinTxt = document.createElement('span');
  autoKinTxt.textContent = 'Tự tách Sinh Vật khi đứng yên >7.5s (T)';
  const autoKinChk = document.createElement('input');
  autoKinChk.type = 'checkbox';
  autoKinChk.addEventListener('change', () => {
    if (traveller.setAutoSpawnLeafkin) traveller.setAutoSpawnLeafkin(autoKinChk.checked);
    if (onNotify && i18n) onNotify(i18n.t(autoKinChk.checked ? 'toast.autoKinOn' : 'toast.autoKinOff'));
  });
  syncFns.push(() => { autoKinChk.checked = !!traveller.autoSpawnLeafkin; });
  autoKinLbl.append(autoKinTxt, autoKinChk);

  const kinBtns = document.createElement('div');
  kinBtns.className = 'pt-k-grid2';
  const btnManualToggle = document.createElement('button');
  btnManualToggle.type = 'button';
  btnManualToggle.className = 'pt-k-btn';
  btnManualToggle.textContent = 'Gọi Sinh Vật (R)';
  btnManualToggle.addEventListener('click', () => {
    const wasActive = traveller.leafkin && traveller.leafkin.isActive();
    const res = traveller.toggleLeafkinManual && traveller.toggleLeafkinManual();
    if (onCreatureControlChanged) onCreatureControlChanged(false);
    if (onNotify && i18n) {
      if (wasActive && !res) onNotify(i18n.t('toast.manualKinRecall'));
      else if (res) {
        const n = traveller.leafkin ? traveller.leafkin.getActiveCreatures().length : 0;
        onNotify(n > 0 ? i18n.t('toast.manualKinSpawn', { n }) : i18n.t('toast.manualKinLow'));
      }
    }
    btnManualToggle.blur();
  });

  const btnSwitchCtrl = document.createElement('button');
  btnSwitchCtrl.type = 'button';
  btnSwitchCtrl.className = 'pt-k-btn';
  btnSwitchCtrl.textContent = 'Đổi lái (Tab)';
  btnSwitchCtrl.addEventListener('click', () => {
    if (traveller.cycleControlTarget) traveller.cycleControlTarget();
    if (onCreatureControlChanged) onCreatureControlChanged(true);
    btnSwitchCtrl.blur();
  });

  const btnBackKonoha = document.createElement('button');
  btnBackKonoha.type = 'button';
  btnBackKonoha.className = 'pt-k-btn';
  btnBackKonoha.textContent = 'Về Konoha (Esc)';
  btnBackKonoha.addEventListener('click', () => {
    if (traveller.returnToKonoha && traveller.returnToKonoha()) {
      if (onCreatureControlChanged) onCreatureControlChanged(true);
    }
    btnBackKonoha.blur();
  });

  const kinCapLabel = document.createElement('div');
  kinCapLabel.className = 'pt-k-btn';
  kinCapLabel.style.cursor = 'default';
  kinCapLabel.style.opacity = '0.88';
  kinCapLabel.textContent = 'Tối đa 5/5 bé lá';

  kinBtns.append(btnManualToggle, btnSwitchCtrl, btnBackKonoha, kinCapLabel);
  const kinHint = document.createElement('div');
  kinHint.className = 'pt-k-hint';
  kinHint.textContent = 'Khi lái Sinh Vật: Chuột trái khóa xoay · Lăn giữa thả chuột · Cuộn zoom · Esc về Konoha.';
  sKinCtrl.append(autoKinLbl, kinBtns, kinHint);

  const sKinBeh = makeSec('kin', 'Điệu bộ Bé Lá Tý Hon');
  const kinGrid = document.createElement('div');
  kinGrid.className = 'pt-k-grid2';
  const kinButtons = [];
  for (const [key, label] of KIN_BEHAVIOR_SPECS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pt-k-btn' + (key === 'auto' ? ' active' : '');
    b.textContent = label;
    b.addEventListener('click', () => {
      kinButtons.forEach((x) => x.classList.toggle('active', x === b));
      if (key === 'climb_art' && konoha.getIdleArtState && konoha.getIdleArtState() === 'idle') {
        trigger2D('smiley', { circleMode: 'sweep' });
      }
      if (traveller.setKinBehavior) traveller.setKinBehavior(key);
      b.blur();
    });
    kinButtons.push(b);
    kinGrid.appendChild(b);
  }
  sKinBeh.appendChild(kinGrid);

  // ---- TAB 4: Thông số ----
  const sCol = makeSec('tune', 'Màu lá & Hút màu tán cây');
  const palSel = document.createElement('select');
  palSel.className = 'pt-k-select';
  for (const key of PALETTE_KEYS) {
    const opt = document.createElement('option');
    opt.value = key;
    opt.textContent = (BASE_PALETTES[key] && BASE_PALETTES[key].label) || key;
    palSel.appendChild(opt);
  }
  palSel.addEventListener('change', () => {
    konoha.applyPalette(palSel.value);
    syncAll();
  });
  syncFns.push(() => { palSel.value = konoha.config.paletteKey; });

  const autoLbl = document.createElement('label');
  autoLbl.className = 'pt-k-chk';
  const autoTxt = document.createElement('span');
  autoTxt.textContent = 'Tự hút & nhuộm lá mới từ cây gần đó';
  const autoChk = document.createElement('input');
  autoChk.type = 'checkbox';
  autoChk.addEventListener('change', () => { konoha.config.autoAbsorbColor = autoChk.checked; });
  syncFns.push(() => { autoChk.checked = !!konoha.config.autoAbsorbColor; });
  autoLbl.append(autoTxt, autoChk);

  const colsGrid = document.createElement('div');
  colsGrid.className = 'pt-k-cols';
  for (const [key, label] of [['leafLight', 'Sáng'], ['leafMid', 'Giữa'], ['leafShadow', 'Tối']]) {
    const wrapC = document.createElement('div');
    const inp = document.createElement('input');
    inp.type = 'color';
    inp.addEventListener('input', () => {
      konoha.config[key] = inp.value;
      konoha.applyManualColors();
    });
    syncFns.push(() => { inp.value = konoha.config[key]; });
    const sp = document.createElement('div');
    sp.textContent = label;
    wrapC.append(inp, sp);
    colsGrid.appendChild(wrapC);
  }
  sCol.append(palSel, autoLbl, colsGrid);

  for (const grp of SLIDER_GROUPS) {
    const sec = makeSec('tune', grp.title);
    for (const sp of grp.specs) {
      const row = document.createElement('div');
      row.className = 'pt-k-row';
      const lbl = document.createElement('label');
      lbl.textContent = sp.label;
      lbl.title = sp.label;
      const inp = document.createElement('input');
      inp.type = 'range';
      inp.min = String(sp.min);
      inp.max = String(sp.max);
      inp.step = String(sp.step);
      const valEl = document.createElement('span');
      valEl.className = 'val';
      inp.addEventListener('input', () => {
        const v = Number(inp.value);
        konoha.config[sp.key] = v;
        if (sp.key === 'leafSizeMin' && v > konoha.config.leafSizeMax) {
          konoha.config.leafSizeMax = v;
          syncAll();
          return;
        }
        if (sp.key === 'leafSizeMax' && v < konoha.config.leafSizeMin) {
          konoha.config.leafSizeMin = v;
          syncAll();
          return;
        }
        valEl.textContent = sp.fmt(v);
      });
      syncFns.push(() => {
        const v = konoha.config[sp.key];
        inp.value = String(v);
        valEl.textContent = sp.fmt(v);
      });
      row.append(lbl, inp, valEl);
      sec.appendChild(row);
    }
  }

  function syncAll() {
    for (const fn of syncFns) fn();
  }
  syncAll();

  function setOpen(v) {
    open = !!v;
    wrap.classList.toggle('open', open);
    if (open) {
      if (fpControl && fpControl.active) fpControl.set(false);
      if (document.pointerLockElement) {
        try { document.exitPointerLock(); } catch {}
      }
      syncAll();
      document.documentElement.style.cursor = 'default';
      document.body.style.cursor = 'default';
    } else if (settingsStore && settingsStore.applyCursor) {
      settingsStore.applyCursor();
    }
  }

  wrap.querySelector('#pt-konoha-pill').addEventListener('click', () => setOpen(true));
  wrap.querySelector('#pt-k-close').addEventListener('click', () => setOpen(false));
  wrap.querySelector('#pt-k-reset').addEventListener('click', () => {
    konoha.resetConfig();
    syncAll();
  });

  const onKeyDown = (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'F3') {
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
    }
  };
  window.addEventListener('keydown', onKeyDown, true);

  let uiAcc = 0;
  function update(dt) {
    uiAcc += dt || 0;
    if (uiAcc < 0.12 && dt > 0) return;
    uiAcc = 0;
    if (!traveller.getLeafState) return;
    const ls = traveller.getLeafState();
    const pct = Math.round(ls.resource * 100);
    const active = Math.round(ls.activeLeaves);
    const totalOwned = Math.round(ls.totalOwnedLeaves ?? active);
    const maxCap = Math.round(ls.maxLeaves);
    const lent = Math.round(ls.lentLeaves || 0);
    pillPctEl.textContent = `${pct}%`;
    if (!open) return;

    const moundPct = Math.max(0, Math.min(100, Math.round((active / Math.max(1, maxCap)) * 100)));
    barValEl.textContent = lent > 0
      ? `${moundPct}% (${active}/${totalOwned} lá · -${lent} sinh vật)`
      : `${pct}% (${active}/${maxCap} lá)`;
    barFillEl.style.width = `${moundPct}%`;
    barFillEl.style.background =
      ls.resource < 0.35
        ? 'linear-gradient(90deg, #e89f43, #f5d15b)'
        : `linear-gradient(90deg, ${konoha.config.leafMid}, ${konoha.config.leafLight})`;

    const chargeRatio = Math.min(1, (ls.sprintCharge || 0) / 3.0);
    boostFillEl.style.width = `${Math.round(chargeRatio * 100)}%`;
    if ((ls.sprintBoost || 0) > 0.08) {
      boostValEl.textContent = `BOOST XOÁY +${Math.round(ls.sprintBoost * 15)}%`;
      boostFillEl.style.background = 'linear-gradient(90deg, #57ebd8, #f3ff82)';
    } else {
      boostValEl.textContent = `${(ls.sprintCharge || 0).toFixed(1)}s / 3.0s`;
      boostFillEl.style.background = 'linear-gradient(90deg, #64d6c4, #b7f5a3)';
    }

    autoKinChk.checked = !!ls.autoSpawnLeafkin;
    ctrlBadgeEl.textContent = ls.controlledCreature ? `${ls.controlledCreature.name} (Tab)` : 'Konoha (Chính)';
    btnManualToggle.textContent = ls.leafkinActive
      ? `Thu Sinh Vật (${ls.leafkinCount} bé · R)`
      : `Gọi Sinh Vật (max ${ls.kinCap ?? 0} · R)`;
    btnManualToggle.classList.toggle('active', !!ls.leafkinActive);
    kinCapLabel.textContent = `Sức chứa: ${ls.kinCap ?? 0}/5 bé lá`;

    if (ls.nearTree) {
      if (ls.resource >= 0.998) {
        treeStatusEl.textContent = `Gần tán cây ${ls.nearTree.label} — Đã đầy lá (${totalOwned}/${maxCap})`;
      } else if (ls.allowAbsorb) {
        treeStatusEl.textContent = `Gần tán cây ${ls.nearTree.label} — Đang hút lá mới (${totalOwned}/${maxCap})`;
      } else {
        treeStatusEl.textContent = `Gần tán cây ${ls.nearTree.label} — Chuẩn bị hút lá (${(ls.absorbDelayLeft ?? 1).toFixed(1)}s)`;
      }
    } else {
      treeStatusEl.textContent = 'Di chuyển sẽ rụng lá dần (tối thiểu 16 lá); gần cây sẽ hút lá.';
    }

    const spdPct = Math.round((ls.totalSpeedMul ?? 1) * 100);
    const wetPct = Math.round((ls.wetness ?? 0) * 100);
    const wetSlowPct = Math.round((1 - (ls.wetMul ?? 1)) * 100);
    if (wetPct > 2) {
      spdStatusEl.textContent = `Tốc độ ${spdPct}% · Ướt ${wetPct}% (-${wetSlowPct}%)`;
      spdStatusEl.style.color = '#7fd4f5';
    } else if ((ls.leafSpeedMul ?? 1) < 0.98) {
      spdStatusEl.textContent = `Tốc độ ${spdPct}% (ít lá)`;
      spdStatusEl.style.color = '#f0c878';
    } else {
      spdStatusEl.textContent = `Tốc độ ${spdPct}%`;
      spdStatusEl.style.color = '#9ad68c';
    }
  }

  return {
    open: () => open,
    setOpen,
    update,
    dispose() {
      window.removeEventListener('keydown', onKeyDown, true);
      wrap.remove();
      style.remove();
    },
  };
}
