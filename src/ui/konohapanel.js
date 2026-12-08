// Dedicated F3 Character Dev Panel for Konoha (Tinh Linh Lá & Đom Đóm)
// Completely separated from F4 Game Config panel (devpanel.js).
import { PALETTE_KEYS, BASE_PALETTES } from '../watercolor/palettes.js';

const CSS = `
#pt-konoha-wrap {
  position: fixed; top: 10px; left: 10px; z-index: 8510;
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 11.5px; color: #eef2f5;
  pointer-events: auto; user-select: none;
}
#pt-konoha-pill {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 5px 11px; border-radius: 999px;
  background: rgba(16, 25, 20, 0.86); color: #c8f3b2;
  border: 1px solid rgba(154, 214, 140, 0.5);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.38);
  cursor: pointer; font: inherit; font-weight: 700;
  backdrop-filter: blur(6px);
}
#pt-konoha-pill:hover { background: rgba(28, 44, 34, 0.96); }
#pt-konoha-panel {
  display: none; flex-direction: column;
  width: 344px; max-height: calc(100vh - 20px);
  background: rgba(14, 21, 18, 0.93);
  border: 1px solid rgba(154, 214, 140, 0.42);
  border-radius: 10px;
  box-shadow: 0 14px 40px rgba(0, 0, 0, 0.58);
  backdrop-filter: blur(10px);
  overflow: hidden;
}
#pt-konoha-wrap.open #pt-konoha-pill { display: none; }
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

#pt-konoha-body {
  padding: 8px 10px 12px; overflow-y: auto; flex: 1;
  display: flex; flex-direction: column; gap: 8px;
}
.pt-k-sec {
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 7px; padding: 7px 9px;
  display: flex; flex-direction: column; gap: 6px;
}
.pt-k-sec-t {
  font-size: 10px; font-weight: 700; text-transform: uppercase;
  letter-spacing: 0.08em; color: #9ad68c;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08); padding-bottom: 3px;
}
.pt-k-bar-head { display: flex; justify-content: space-between; font-size: 10.5px; color: #dce4ea; }
.pt-k-bar-track { height: 7px; border-radius: 999px; background: rgba(255, 255, 255, 0.1); overflow: hidden; }
#pt-k-bar-fill { height: 100%; width: 100%; border-radius: 999px; background: linear-gradient(90deg, #548554, #88df4e); }
#pt-k-tree-status { font-size: 10px; color: #b5ea9e; min-height: 14px; }
.pt-k-row {
  display: grid; grid-template-columns: 126px 1fr 40px; align-items: center; gap: 6px; font-size: 10.6px;
}
.pt-k-row label { color: #c9d4dd; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pt-k-row input[type=range] { width: 100%; accent-color: #88df4e; cursor: pointer; margin: 0; }
.pt-k-row span.val { text-align: right; color: #9ad68c; font-weight: 700; font-size: 10.4px; }
.pt-k-select {
  width: 100%; padding: 4px 6px; border-radius: 5px; font: inherit; font-size: 10.8px;
  background: #18231e; color: #eef2f5; border: 1px solid rgba(255, 255, 255, 0.2);
}
.pt-k-chk { display: flex; align-items: center; gap: 6px; font-size: 10.6px; color: #dce4ea; cursor: pointer; }
.pt-k-chk input { accent-color: #88df4e; margin: 0; cursor: pointer; }
.pt-k-cols { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; text-align: center; font-size: 9.8px; color: #9aa7b2; }
.pt-k-cols input[type=color] {
  width: 100%; height: 22px; border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px; background: none; padding: 0; cursor: pointer;
}
.pt-k-btns { display: flex; flex-wrap: wrap; gap: 5px; }
.pt-k-btn {
  padding: 4px 8px; border-radius: 5px; cursor: pointer; font: inherit; font-size: 10.4px;
  border: 1px solid rgba(154, 214, 140, 0.35); background: rgba(136, 223, 78, 0.12); color: #e2f5da;
}
.pt-k-btn:hover { background: rgba(136, 223, 78, 0.28); }
`;

const SLIDER_SPECS = [
  { key: 'leafCount', label: 'Số lượng lá', min: 60, max: 420, step: 10, fmt: (v) => String(Math.round(v)) },
  { key: 'leafScale', label: 'Cỡ lá tổng', min: 0.5, max: 1.9, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'leafSizeMin', label: 'Cỡ lá nhỏ nhất', min: 0.25, max: 1.6, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'leafSizeMax', label: 'Cỡ lá lớn nhất', min: 0.6, max: 2.6, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'hoverHeight', label: 'Độ cao bay cách đất', min: 0.15, max: 0.85, step: 0.02, fmt: (v) => v.toFixed(2) },
  { key: 'jumpDive', label: 'Độ cắm đầu khi nhảy', min: 0.0, max: 1.8, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'tailJumpReact', label: 'Phản ứng đuôi nhảy', min: 0.0, max: 1.5, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'tailLength', label: 'Độ dài đuôi lá', min: 0.15, max: 2.5, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'windWisps', label: 'Dải gió luồng khí', min: 0.0, max: 2.0, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'hollowness', label: 'Độ rỗng khối lá', min: 0.5, max: 1.7, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'swirlSpeed', label: 'Tốc độ xoáy nhẹ', min: 0.1, max: 2.2, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'amorphAmp', label: 'Độ bất định hình', min: 0.0, max: 2.0, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'shedRate', label: 'Tốc độ rụng lá', min: 0.2, max: 2.5, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'pileHeight', label: 'Chiều cao đống lá', min: 0.25, max: 0.85, step: 0.02, fmt: (v) => v.toFixed(2) },
  { key: 'playfulness', label: 'Độ tinh nghịch', min: 0.0, max: 2.5, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'leafVariance', label: 'Đa dạng sắc lá', min: 0.0, max: 2.0, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: 'glow', label: 'Đèn đom đóm & đêm', min: 0.0, max: 2.0, step: 0.05, fmt: (v) => v.toFixed(2) },
];

export function createKonohaPanel({ traveller, fpControl, settingsStore }) {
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
    <button id="pt-konoha-pill" type="button" title="Chỉnh nhân vật Konoha (F3)">F3 · KONOHA · <span id="pt-k-pill-pct">100%</span></button>
    <div id="pt-konoha-panel" role="dialog" aria-label="Konoha Character Dev Panel">
      <div id="pt-konoha-head">
        <strong>KONOHA STUDIO (F3)</strong>
        <div class="pt-k-acts">
          <button id="pt-k-reset" class="pt-k-mini" type="button" title="Khôi phục mặc định Konoha">Mặc định</button>
          <button id="pt-k-close" class="pt-k-mini" type="button" title="Đóng (F3 / Esc)">✕</button>
        </div>
      </div>
      <div id="pt-konoha-body"></div>
    </div>
  `;
  document.body.appendChild(wrap);

  for (const ev of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'wheel']) {
    wrap.addEventListener(ev, (e) => e.stopPropagation());
  }

  let open = false;
  const body = wrap.querySelector('#pt-konoha-body');
  const pillPctEl = wrap.querySelector('#pt-k-pill-pct');
  const syncFns = [];

  function makeSec(title) {
    const sec = document.createElement('div');
    sec.className = 'pt-k-sec';
    const t = document.createElement('div');
    t.className = 'pt-k-sec-t';
    t.textContent = title;
    sec.appendChild(t);
    body.appendChild(sec);
    return sec;
  }

  // 1. Leaf resource & nearby tree absorption section
  const sRes = makeSec('Lượng lá & Hút lá từ cây gần đó');
  const barHead = document.createElement('div');
  barHead.className = 'pt-k-bar-head';
  const barLbl = document.createElement('span');
  barLbl.textContent = 'Lượng lá hiện tại';
  const barValEl = document.createElement('span');
  barValEl.textContent = '100% (280 lá)';
  barHead.append(barLbl, barValEl);
  const barTrack = document.createElement('div');
  barTrack.className = 'pt-k-bar-track';
  const barFillEl = document.createElement('div');
  barFillEl.id = 'pt-k-bar-fill';
  barTrack.appendChild(barFillEl);
  const treeStatusEl = document.createElement('div');
  treeStatusEl.id = 'pt-k-tree-status';
  const speedStatusEl = document.createElement('div');
  speedStatusEl.style.fontSize = '10px';
  speedStatusEl.style.color = '#9ad6e8';
  const resBtns = document.createElement('div');
  resBtns.className = 'pt-k-btns';
  for (const [label, fn] of [
    ['Nạp 100%', () => traveller.setLeafResource && traveller.setLeafResource(1.0)],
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
  sRes.append(barHead, barTrack, treeStatusEl, speedStatusEl, resBtns);

  // 2. Quick actions
  const sActs = makeSec('Hoạt ảnh nhanh (Space / G / H / J / K)');
  const actBtns = document.createElement('div');
  actBtns.className = 'pt-k-btns';
  for (const [label, fn] of [
    ['Gió (G)', () => konoha.triggerGust()],
    ['Nhảy & Lướt dù', () => traveller.triggerJumpGlide && traveller.triggerJumpGlide()],
    ['Xếp đống', () => konoha.setForcePile(true)],
    ['Hợp thể (H)', () => konoha.triggerAssemble()],
    ['Lốc xoáy (J)', () => konoha.triggerDance()],
    ['Mầm (K)', () => { konoha.setForcePile(true); konoha.triggerSprout(); }],
  ]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pt-k-btn';
    b.textContent = label;
    b.addEventListener('click', () => { fn(); b.blur(); });
    actBtns.appendChild(b);
  }
  sActs.appendChild(actBtns);

  // 3. Palette & colors
  const sCol = makeSec('Màu lá & Hút màu tán cây');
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
  const autoChk = document.createElement('input');
  autoChk.type = 'checkbox';
  autoChk.addEventListener('change', () => { konoha.config.autoAbsorbColor = autoChk.checked; });
  syncFns.push(() => { autoChk.checked = !!konoha.config.autoAbsorbColor; });
  const autoTxt = document.createElement('span');
  autoTxt.textContent = 'Tự hút & nhuộm lá mới từ cây gần đó';
  autoLbl.append(autoChk, autoTxt);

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

  // 4. All 17 sliders
  const sSliders = makeSec('Thông số hình dáng, nhảy & đuôi lá');
  for (const sp of SLIDER_SPECS) {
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
    sSliders.appendChild(row);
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
    const maxCap = Math.round(ls.maxLeaves);
    pillPctEl.textContent = `${pct}%`;
    if (!open) return;
    barValEl.textContent = `${pct}% (${active}/${maxCap} lá)`;
    barFillEl.style.width = `${pct}%`;
    barFillEl.style.background =
      ls.resource < 0.35
        ? 'linear-gradient(90deg, #e89f43, #f5d15b)'
        : `linear-gradient(90deg, ${konoha.config.leafMid}, ${konoha.config.leafLight})`;
    if (ls.nearTree) {
      if (ls.resource >= 0.998) {
        treeStatusEl.textContent = `Gần tán cây ${ls.nearTree.label} — Đã đầy lá (${active}/${maxCap})`;
      } else if (ls.allowAbsorb) {
        treeStatusEl.textContent = `Gần tán cây ${ls.nearTree.label} — Đang hút thêm lá mới (${active}/${maxCap})`;
      } else {
        treeStatusEl.textContent = `Gần tán cây ${ls.nearTree.label} — Chuẩn bị hút lá (${(ls.absorbDelayLeft ?? 1).toFixed(1)}s)`;
      }
    } else {
      treeStatusEl.textContent = 'Di chuyển sẽ rụng lá dần (tối thiểu 16 lá); đi gần cây để hút thêm.';
    }
    const spdPct = Math.round((ls.totalSpeedMul ?? 1) * 100);
    const wetPct = Math.round((ls.wetness ?? 0) * 100);
    const wetSlowPct = Math.round((1 - (ls.wetMul ?? 1)) * 100);
    if (wetPct > 2) {
      speedStatusEl.textContent = `Tốc độ: ${spdPct}% · Ướt nước ${wetPct}% (-${wetSlowPct}% tốc độ)`;
      speedStatusEl.style.color = '#7fd4f5';
    } else if ((ls.leafSpeedMul ?? 1) < 0.98) {
      speedStatusEl.textContent = `Tốc độ: ${spdPct}% (giảm do lượng lá còn ${pct}%)`;
      speedStatusEl.style.color = '#f0c878';
    } else {
      speedStatusEl.textContent = `Tốc độ: ${spdPct}% (đầy lá)`;
      speedStatusEl.style.color = '#9ad68c';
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
