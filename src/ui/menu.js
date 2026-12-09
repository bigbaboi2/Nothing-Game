// Deep Forest Frosted Glass Menu System (Main Menu, Left Loading Widget, Load, Settings, Help, Pause Menu).
import { createLeafLogo } from './leafLogo.js';
import { saveStore } from '../game/progress.js';

const CSS = `
#lp-ui-root {
  position: fixed;
  inset: 0;
  z-index: 9000;
  pointer-events: none;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  color: #f2ead8;
  user-select: none;
}

/* ---- Bottom-left non-blocking loading bar over live 3D scene ---- */
#lp-loader {
  position: fixed;
  left: 34px;
  bottom: 32px;
  width: min(360px, calc(100vw - 68px));
  z-index: 9100;
  pointer-events: auto;
  padding: 16px 18px 15px;
  border-radius: 12px;
  background: rgba(22, 26, 21, 0.84);
  border: 1px solid rgba(226, 214, 186, 0.24);
  box-shadow: 0 18px 46px rgba(8, 10, 7, 0.48);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  display: flex;
  flex-direction: column;
  gap: 10px;
  opacity: 1;
  transform: translateY(0);
  transition: opacity 0.48s ease, transform 0.48s ease;
}
#lp-loader.done {
  opacity: 0;
  transform: translateY(10px);
  pointer-events: none;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}
.lp-load-head {
  display: flex;
  align-items: center;
  gap: 11px;
}
.lp-load-ring {
  width: 22px;
  height: 22px;
  flex: 0 0 22px;
  border-radius: 50%;
  border: 2.5px solid rgba(226, 214, 186, 0.18);
  border-top-color: #c8b07a;
  border-right-color: #7d996c;
  animation: lp-spin 0.9s linear infinite;
}
@keyframes lp-spin { to { transform: rotate(360deg); } }
.lp-load-status {
  flex: 1;
  font-size: 12.5px;
  font-weight: 500;
  color: #e6decb;
  line-height: 1.35;
}
.lp-load-pct {
  font-size: 12px;
  font-weight: 700;
  color: #dfd3b4;
  font-variant-numeric: tabular-nums;
}
.lp-load-track {
  width: 100%;
  height: 6px;
  border-radius: 999px;
  background: rgba(235, 224, 198, 0.12);
  overflow: hidden;
}
.lp-load-bar {
  width: 4%;
  height: 100%;
  border-radius: 999px;
  background: #7d996c;
  transition: width 0.18s ease-out;
}
.lp-load-err {
  display: none;
  flex-direction: column;
  gap: 8px;
  margin-top: 4px;
  font-size: 12px;
  color: #eab3a8;
}
.lp-load-err.on { display: flex; }

/* ---- Main Menu Slanted Right Frosted Panel (diagonal / from upper-right to lower-left) ---- */
#lp-main-menu {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(620px, 50vw);
  min-width: 390px;
  pointer-events: auto;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 28px 38px 30px 210px;
  box-sizing: border-box;
  contain: layout style paint;
  opacity: 0;
  transform: translateX(26px);
  transition: opacity 0.42s ease, transform 0.42s cubic-bezier(0.22, 1, 0.36, 1);
}
#lp-main-menu::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background: linear-gradient(
    102deg,
    rgba(22, 25, 20, 0.0) 12%,
    rgba(22, 25, 20, 0.56) 28%,
    rgba(23, 27, 22, 0.88) 44%,
    rgba(20, 24, 19, 0.94) 100%
  );
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  -webkit-clip-path: polygon(30% 0%, 100% 0%, 100% 100%, 0% 100%);
  clip-path: polygon(30% 0%, 100% 0%, 100% 100%, 0% 100%);
}
#lp-main-menu.open {
  opacity: 1;
  transform: translateX(0);
}
#lp-main-menu.hidden {
  display: none;
}

.lp-logo-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-bottom: 14px;
}
.lp-logo-canvas {
  display: block;
  max-width: 100%;
  cursor: default;
}
.lp-tagline {
  margin-top: -6px;
  font-size: 10.5px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: rgba(230, 218, 190, 0.66);
}

.lp-panel-body {
  display: flex;
  flex-direction: column;
  gap: 9px;
  max-height: calc(100vh - 205px);
  overflow-y: auto;
  padding-right: 4px;
}
.lp-panel-body::-webkit-scrollbar { width: 5px; }
.lp-panel-body::-webkit-scrollbar-thumb {
  background: rgba(226, 214, 186, 0.24);
  border-radius: 999px;
}

/* ---- Painterly Woodland Buttons (matte, warm parchment trim, zero neon) ---- */
.lp-btn {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  width: 100%;
  padding: 12px 18px 12px 20px;
  border-radius: 8px;
  border: 1px solid rgba(226, 214, 186, 0.22);
  background: rgba(36, 40, 33, 0.68);
  color: #f2ead8;
  font-family: 'Cambria', 'Palatino Linotype', 'Noto Serif', 'Times New Roman', serif;
  font-size: 15.5px;
  font-weight: 600;
  letter-spacing: 0.025em;
  cursor: pointer;
  text-align: left;
  overflow: hidden;
  transition: background 0.18s ease, border-color 0.18s ease, transform 0.16s ease, box-shadow 0.18s ease;
}
.lp-btn::before {
  content: '';
  position: absolute;
  left: 0;
  top: 7px;
  bottom: 7px;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: #8aa378;
  opacity: 0.6;
  transition: background 0.18s ease, opacity 0.18s ease;
}
.lp-btn:hover:not(:disabled) {
  background: rgba(54, 60, 48, 0.86);
  border-color: rgba(222, 196, 146, 0.52);
  transform: translateX(-3px);
  box-shadow: 0 6px 18px rgba(8, 10, 7, 0.34);
}
.lp-btn:hover:not(:disabled)::before {
  background: #d4a259;
  opacity: 1;
}
.lp-btn.primary {
  background: #4a6244;
  border-color: rgba(232, 216, 178, 0.44);
  color: #f7f1e1;
}
.lp-btn.primary::before {
  background: #d4b678;
  opacity: 0.9;
}
.lp-btn.primary:hover:not(:disabled) {
  background: #597552;
  border-color: rgba(238, 224, 190, 0.72);
}
.lp-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}
.lp-btn-sub {
  margin-top: 2px;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  font-size: 11.5px;
  font-weight: 400;
  color: rgba(232, 222, 198, 0.72);
}
.lp-btn.center {
  align-items: center;
  text-align: center;
  padding: 12px 18px;
}
.lp-btn.center::before {
  display: none;
}

.lp-sub-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 10px;
  margin-bottom: 4px;
  border-bottom: 1px solid rgba(226, 214, 186, 0.18);
}
.lp-sub-title {
  font-family: 'Cambria', 'Palatino Linotype', 'Noto Serif', 'Times New Roman', serif;
  font-size: 16.5px;
  font-weight: 700;
  color: #efe5cf;
  letter-spacing: 0.02em;
}
.lp-mini-btn {
  padding: 6px 12px;
  border-radius: 7px;
  border: 1px solid rgba(226, 214, 186, 0.28);
  background: rgba(238, 228, 204, 0.08);
  color: #efe5cf;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.16s ease, border-color 0.16s ease;
}
.lp-mini-btn:hover {
  background: rgba(222, 196, 146, 0.2);
  border-color: rgba(226, 214, 186, 0.54);
}
.lp-mini-btn.danger {
  border-color: rgba(218, 128, 114, 0.38);
  color: #eab3a8;
}
.lp-mini-btn.danger:hover {
  background: rgba(156, 73, 62, 0.36);
  border-color: rgba(228, 144, 130, 0.68);
}
.lp-mini-btn.accent {
  background: #4a6244;
  border-color: rgba(232, 216, 178, 0.45);
  color: #f7f1e1;
}
.lp-mini-btn.accent:hover {
  background: #597552;
  border-color: rgba(238, 224, 190, 0.7);
}

/* ---- Load Saves List ---- */
.lp-save-card {
  padding: 11px 13px;
  border-radius: 9px;
  background: rgba(32, 36, 29, 0.62);
  border: 1px solid rgba(226, 214, 186, 0.2);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.lp-save-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.lp-save-name {
  font-family: 'Cambria', 'Palatino Linotype', 'Noto Serif', 'Times New Roman', serif;
  font-size: 14px;
  font-weight: 700;
  color: #f2ead8;
}
.lp-save-biome {
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 600;
  background: rgba(138, 163, 120, 0.2);
  border: 1px solid rgba(186, 198, 162, 0.36);
  color: #dfe6cf;
}
.lp-save-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  font-size: 11.5px;
  color: rgba(230, 220, 196, 0.72);
}
.lp-save-acts {
  display: flex;
  gap: 7px;
  justify-content: flex-end;
}
.lp-empty {
  padding: 20px 14px;
  text-align: center;
  font-size: 13px;
  line-height: 1.5;
  color: rgba(230, 220, 196, 0.72);
  border-radius: 9px;
  background: rgba(32, 36, 29, 0.48);
  border: 1px dashed rgba(226, 214, 186, 0.22);
}

/* ---- Settings Controls ---- */
.lp-sec {
  padding: 11px 13px;
  border-radius: 9px;
  background: rgba(32, 36, 29, 0.56);
  border: 1px solid rgba(226, 214, 186, 0.18);
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.lp-sec-title {
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: #cbb68a;
}
.lp-set-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 13px;
  color: #ebe3d0;
}
.lp-slider-row {
  display: grid;
  grid-template-columns: 1fr 112px 38px;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: #e6decb;
}
.lp-slider-row input[type=range] {
  width: 100%;
  accent-color: #9ab082;
  cursor: pointer;
}
.lp-slider-val {
  text-align: right;
  font-size: 11.5px;
  font-weight: 600;
  color: #dfd3b4;
  font-variant-numeric: tabular-nums;
}
.lp-toggle {
  position: relative;
  width: 40px;
  height: 22px;
  flex: 0 0 40px;
  appearance: none;
  -webkit-appearance: none;
  border-radius: 999px;
  background: rgba(238, 228, 204, 0.14);
  border: 1px solid rgba(226, 214, 186, 0.26);
  cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease;
}
.lp-toggle::after {
  content: '';
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #f4ede0;
  transition: transform 0.18s ease;
}
.lp-toggle:checked {
  background: #5c7752;
  border-color: rgba(218, 208, 180, 0.48);
}
.lp-toggle:checked::after {
  transform: translateX(18px);
}
.lp-seg {
  display: inline-flex;
  padding: 2px;
  border-radius: 8px;
  background: rgba(16, 19, 15, 0.62);
  border: 1px solid rgba(226, 214, 186, 0.22);
  gap: 2px;
}
.lp-seg button {
  padding: 5px 10px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: rgba(230, 220, 196, 0.72);
  font: inherit;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}
.lp-seg button.active {
  background: #4e6847;
  color: #f7f1e1;
}

/* ---- Help Cards ---- */
.lp-help-intro {
  font-size: 12.5px;
  line-height: 1.5;
  color: rgba(232, 222, 198, 0.84);
  margin: 0 0 4px;
}
.lp-help-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.lp-help-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 11px;
  border-radius: 8px;
  background: rgba(32, 36, 29, 0.56);
  border: 1px solid rgba(226, 214, 186, 0.16);
  font-size: 12.5px;
}
.lp-kbd {
  padding: 3px 8px;
  border-radius: 6px;
  background: rgba(138, 163, 120, 0.18);
  border: 1px solid rgba(186, 198, 162, 0.34);
  color: #dfe6cf;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

/* ---- Pause Menu Overlay ---- */
#lp-pause {
  position: fixed;
  inset: 0;
  z-index: 9050;
  pointer-events: auto;
  display: none;
  align-items: center;
  justify-content: center;
  background: rgba(14, 17, 13, 0.5);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  opacity: 0;
  transition: opacity 0.22s ease;
}
#lp-pause.open {
  display: flex;
  opacity: 1;
}
.lp-pause-card {
  width: min(410px, calc(100vw - 36px));
  max-height: calc(100vh - 48px);
  padding: 24px 26px;
  box-sizing: border-box;
  border-radius: 14px;
  background: rgba(22, 26, 21, 0.88);
  border: 1px solid rgba(226, 214, 186, 0.26);
  box-shadow: 0 24px 60px rgba(6, 8, 5, 0.62);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.lp-pause-head {
  text-align: center;
  margin-bottom: 4px;
}
.lp-pause-head h2 {
  margin: 0;
  font-family: 'Cambria', 'Palatino Linotype', 'Noto Serif', 'Times New Roman', serif;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: #f4ecda;
}
.lp-pause-head p {
  margin: 4px 0 0;
  font-size: 12px;
  color: rgba(226, 214, 186, 0.68);
}

@media (max-width: 780px) {
  #lp-main-menu {
    width: 100%;
    min-width: 0;
    padding: 24px 22px;
  }
  #lp-main-menu::before {
    background: rgba(20, 24, 19, 0.9);
    -webkit-clip-path: none;
    clip-path: none;
  }
  #lp-loader {
    left: 18px;
    bottom: 18px;
    width: calc(100vw - 36px);
  }
}

/* ---- Subtle Main Menu Music Pill (inside main menu panel) ---- */
#lp-menu-music {
  align-self: center;
  margin-top: 6px;
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid rgba(226, 214, 186, 0.26);
  background: rgba(22, 26, 21, 0.78);
  color: #efe5cf;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
  cursor: pointer;
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  box-shadow: 0 10px 26px rgba(8, 10, 7, 0.38);
  transition: opacity 0.28s ease, transform 0.22s ease, background 0.18s ease, border-color 0.18s ease;
}
#lp-menu-music:hover {
  background: rgba(38, 44, 34, 0.9);
  border-color: rgba(222, 196, 146, 0.56);
  transform: translateY(-1px);
}
#lp-menu-music.prompt {
  border-color: rgba(212, 182, 120, 0.62);
  color: #f6ebd2;
}
#lp-menu-music.muted {
  opacity: 0.72;
  color: rgba(226, 214, 186, 0.72);
}
#lp-menu-music.hidden {
  opacity: 0;
  pointer-events: none;
  transform: translateY(-6px);
}
`;

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function createMenuUI({
  i18n,
  settingsStore,
  audio = null,
  music = null,
  activeSaveId = null,
  onContinue,
  onNewGame,
  onLoadSave,
  onResume,
  onQuitToMenu,
  onPreviewVisualChange,
}) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'lp-ui-root';
  root.setAttribute('translate', 'no');
  root.className = 'notranslate';

  // ---- Bottom-left loader ----
  const loaderEl = document.createElement('div');
  loaderEl.id = 'lp-loader';
  loaderEl.setAttribute('role', 'status');
  loaderEl.setAttribute('aria-live', 'polite');
  loaderEl.innerHTML = `
    <div class="lp-load-head">
      <div class="lp-load-ring"></div>
      <div class="lp-load-status" id="lp-load-status"></div>
      <div class="lp-load-pct" id="lp-load-pct">5%</div>
    </div>
    <div class="lp-load-track"><div class="lp-load-bar" id="lp-load-bar"></div></div>
    <div class="lp-load-err" id="lp-load-err">
      <span id="lp-load-err-msg"></span>
      <button type="button" class="lp-mini-btn" id="lp-load-reload"></button>
    </div>
  `;
  root.appendChild(loaderEl);

  const loadStatusEl = loaderEl.querySelector('#lp-load-status');
  const loadPctEl = loaderEl.querySelector('#lp-load-pct');
  const loadBarEl = loaderEl.querySelector('#lp-load-bar');
  const loadErrEl = loaderEl.querySelector('#lp-load-err');
  const loadErrMsgEl = loaderEl.querySelector('#lp-load-err-msg');
  const loadReloadBtn = loaderEl.querySelector('#lp-load-reload');
  loadReloadBtn.addEventListener('click', () => location.reload());

  // ---- Main Menu ----
  const mainEl = document.createElement('aside');
  mainEl.id = 'lp-main-menu';
  mainEl.className = 'open';
  const logoWrap = document.createElement('div');
  logoWrap.className = 'lp-logo-wrap';
  const logo = createLeafLogo({ width: 372, height: 118 });
  const taglineEl = document.createElement('div');
  taglineEl.className = 'lp-tagline';
  logoWrap.append(logo.canvas, taglineEl);

  const mainBody = document.createElement('div');
  mainBody.className = 'lp-panel-body';
  mainEl.append(logoWrap, mainBody);
  root.appendChild(mainEl);

  // ---- Subtle Main Menu Music Pill ----
  const menuMusicBtn = document.createElement('button');
  menuMusicBtn.id = 'lp-menu-music';
  menuMusicBtn.type = 'button';
  mainEl.appendChild(menuMusicBtn);

  // ---- Pause Menu ----
  const pauseEl = document.createElement('div');
  pauseEl.id = 'lp-pause';
  const pauseCard = document.createElement('div');
  pauseCard.className = 'lp-pause-card';
  const pauseBody = document.createElement('div');
  pauseBody.className = 'lp-panel-body';
  pauseCard.appendChild(pauseBody);
  pauseEl.appendChild(pauseCard);
  root.appendChild(pauseEl);

  document.body.appendChild(root);

  // Stop pointer/wheel propagation on interactive panels so 3D canvas never receives stray clicks/scrolls
  for (const el of [loaderEl, mainEl, pauseEl, menuMusicBtn]) {
    for (const ev of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'wheel']) {
      el.addEventListener(ev, (e) => e.stopPropagation());
    }
  }

  let worldReady = false;
  let mainOpen = true;
  let pauseOpen = false;
  let mainSubView = 'root'; // 'root' | 'load' | 'settings' | 'help'
  let pauseSubView = 'root'; // 'root' | 'settings' | 'help'
  let currentSaveId = activeSaveId;
  let confirmDeleteId = null;

  function setLoadingProgress(pct, statusText) {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    loadBarEl.style.width = `${clamped}%`;
    loadPctEl.textContent = `${clamped}%`;
    if (statusText) loadStatusEl.textContent = statusText;
  }

  function showLoadError(err) {
    loaderEl.classList.remove('done');
    loadStatusEl.textContent = i18n.t('loading.failed');
    loadErrMsgEl.textContent = String((err && err.message) || err || i18n.t('loading.unknownErr'));
    loadReloadBtn.textContent = i18n.t('loading.reload');
    loadErrEl.classList.add('on');
  }

  function markReady() {
    worldReady = true;
    loaderEl.classList.add('done');
    setTimeout(() => {
      if (loaderEl.parentNode) loaderEl.style.display = 'none';
    }, 520);
    renderMain();
    if (mainOpen && !document.hidden) logo.start();
  }

  function buildSubHeader(title, onBack) {
    const head = document.createElement('div');
    head.className = 'lp-sub-head';
    const t = document.createElement('div');
    t.className = 'lp-sub-title';
    t.textContent = title;
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'lp-mini-btn';
    back.textContent = i18n.t('menu.back');
    back.addEventListener('click', onBack);
    head.append(t, back);
    return head;
  }

  function makeToggleRow(label, checked, onChange) {
    const row = document.createElement('label');
    row.className = 'lp-set-row';
    const sp = document.createElement('span');
    sp.textContent = label;
    const inp = document.createElement('input');
    inp.type = 'checkbox';
    inp.className = 'lp-toggle';
    inp.checked = !!checked;
    inp.addEventListener('change', () => onChange(inp.checked));
    row.append(sp, inp);
    return row;
  }

  function makeSliderRow(label, value, onChange) {
    const row = document.createElement('div');
    row.className = 'lp-slider-row';
    const lbl = document.createElement('span');
    lbl.textContent = label;
    const inp = document.createElement('input');
    inp.type = 'range';
    inp.min = '0';
    inp.max = '1';
    inp.step = '0.01';
    inp.value = String(value);
    const valEl = document.createElement('span');
    valEl.className = 'lp-slider-val';
    valEl.textContent = `${Math.round(value * 100)}%`;
    inp.addEventListener('input', () => {
      const v = parseFloat(inp.value);
      valEl.textContent = `${Math.round(v * 100)}%`;
      onChange(v);
    });
    row.append(lbl, inp, valEl);
    return row;
  }

  function makeSegmentedRow(label, options, currentVal, onSelect) {
    const row = document.createElement('div');
    row.className = 'lp-set-row';
    const sp = document.createElement('span');
    sp.textContent = label;
    const seg = document.createElement('div');
    seg.className = 'lp-seg';
    for (const opt of options) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = opt.label;
      if (opt.value === currentVal) b.classList.add('active');
      b.addEventListener('click', () => {
        for (const child of seg.children) child.classList.remove('active');
        b.classList.add('active');
        onSelect(opt.value);
      });
      seg.appendChild(b);
    }
    row.append(sp, seg);
    return row;
  }

  function renderSettingsContent(container, onBack) {
    container.innerHTML = '';
    container.appendChild(buildSubHeader(i18n.t('settings.title'), onBack));

    const prefs = settingsStore.prefs;
    const notifyVisual = () => {
      if (onPreviewVisualChange) onPreviewVisualChange();
    };

    // Audio Section
    const sAudio = document.createElement('div');
    sAudio.className = 'lp-sec';
    const aTitle = document.createElement('div');
    aTitle.className = 'lp-sec-title';
    aTitle.textContent = i18n.t('settings.audioTitle');
    sAudio.appendChild(aTitle);
    sAudio.appendChild(makeToggleRow(i18n.t('settings.muteAll'), !!prefs.masterMuted, (v) => {
      prefs.masterMuted = v;
      settingsStore.applyAudio();
      settingsStore.save();
      syncAudioState();
    }));
    sAudio.appendChild(makeSliderRow(i18n.t('settings.masterVol'), prefs.masterVolume ?? 0.85, (v) => {
      prefs.masterVolume = v;
      settingsStore.applyAudio();
      settingsStore.save();
    }));
    sAudio.appendChild(makeToggleRow(i18n.t('settings.musicEnabled'), prefs.musicEnabled !== false, (v) => {
      prefs.musicEnabled = v;
      settingsStore.applyAudio();
      settingsStore.save();
      syncAudioState();
    }));
    sAudio.appendChild(makeSliderRow(i18n.t('settings.musicVol'), prefs.musicVolume ?? 0.75, (v) => {
      prefs.musicVolume = v;
      settingsStore.applyAudio();
      settingsStore.save();
    }));
    sAudio.appendChild(makeSliderRow(i18n.t('settings.sfxVol'), prefs.sfxVolume ?? 0.85, (v) => {
      prefs.sfxVolume = v;
      settingsStore.applyAudio();
      settingsStore.save();
    }));
    container.appendChild(sAudio);

    // Graphics Section
    const sGfx = document.createElement('div');
    sGfx.className = 'lp-sec';
    const gTitle = document.createElement('div');
    gTitle.className = 'lp-sec-title';
    gTitle.textContent = i18n.t('settings.graphicsTitle');
    sGfx.appendChild(gTitle);

    const curQuality = prefs.quality || 'high';
    sGfx.appendChild(makeSegmentedRow(
      i18n.t('settings.quality'),
      [
        { value: 'low', label: i18n.t('settings.qualityLow') },
        { value: 'med', label: i18n.t('settings.qualityMed') },
        { value: 'high', label: i18n.t('settings.qualityHigh') },
      ],
      curQuality,
      (val) => {
        prefs.quality = val;
        prefs.maxDpr = null;
        prefs.shadows = null;
        prefs.shadowMapSize = null;
        settingsStore.applyQualityPipeline();
        settingsStore.save();
        notifyVisual();
      },
    ));
    sGfx.appendChild(makeToggleRow(i18n.t('settings.shadows'), prefs.shadows !== false, (v) => {
      prefs.shadows = v;
      prefs.treeShadows = v;
      prefs.travellerShadow = v;
      settingsStore.applyQualityPipeline();
      settingsStore.save();
      notifyVisual();
    }));
    sGfx.appendChild(makeToggleRow(i18n.t('settings.postFx'), prefs.postEnabled !== false, (v) => {
      prefs.postEnabled = v;
      settingsStore.applyVisuals();
      settingsStore.save();
      notifyVisual();
    }));
    sGfx.appendChild(makeToggleRow(i18n.t('settings.dof'), prefs.dofEnabled !== false, (v) => {
      prefs.dofEnabled = v;
      settingsStore.applyVisuals();
      settingsStore.save();
      notifyVisual();
    }));
    sGfx.appendChild(makeToggleRow(i18n.t('settings.showFps'), !!prefs.showFpsHud, (v) => {
      settingsStore.setShowFpsHud(v);
    }));
    container.appendChild(sGfx);

    // General Section
    const sGen = document.createElement('div');
    sGen.className = 'lp-sec';
    const genTitle = document.createElement('div');
    genTitle.className = 'lp-sec-title';
    genTitle.textContent = i18n.t('settings.generalTitle');
    sGen.appendChild(genTitle);
    sGen.appendChild(makeSegmentedRow(
      i18n.t('settings.language'),
      [
        { value: 'en', label: 'English' },
        { value: 'vi', label: 'Tiếng Việt' },
      ],
      i18n.lang,
      (lang) => {
        prefs.language = lang;
        settingsStore.applyAudio();
        settingsStore.save();
      },
    ));
    sGen.appendChild(makeToggleRow(i18n.t('settings.freecam'), !!prefs.freecam, (v) => {
      settingsStore.setFreecam(v);
    }));
    sGen.appendChild(makeToggleRow(i18n.t('settings.smartHints'), settingsStore.smartHints, (v) => {
      settingsStore.setSmartHints(v);
    }));
    container.appendChild(sGen);
  }

  function renderHelpContent(container, onBack) {
    container.innerHTML = '';
    container.appendChild(buildSubHeader(i18n.t('help.title'), onBack));

    const intro = document.createElement('p');
    intro.className = 'lp-help-intro';
    intro.textContent = i18n.t('help.intro');
    container.appendChild(intro);

    const list = document.createElement('div');
    list.className = 'lp-help-list';
    for (const [keyText, desc] of i18n.t('help.controls')) {
      const item = document.createElement('div');
      item.className = 'lp-help-item';
      const d = document.createElement('span');
      d.textContent = desc;
      const k = document.createElement('span');
      k.className = 'lp-kbd';
      k.textContent = keyText;
      item.append(d, k);
      list.appendChild(item);
    }
    container.appendChild(list);
  }

  function renderLoadContent(container, onBack) {
    container.innerHTML = '';
    container.appendChild(buildSubHeader(i18n.t('load.title'), onBack));

    const saves = saveStore.listSaves();
    if (!saves.length) {
      const empty = document.createElement('div');
      empty.className = 'lp-empty';
      empty.textContent = i18n.t('load.empty');
      container.appendChild(empty);
      return;
    }

    for (const sv of saves) {
      const card = document.createElement('div');
      card.className = 'lp-save-card';

      const top = document.createElement('div');
      top.className = 'lp-save-top';
      const name = document.createElement('div');
      name.className = 'lp-save-name';
      const labelNum = sv.name || '?';
      name.textContent = `${i18n.t('load.journeyPrefix')} #${labelNum}`;
      const biomePill = document.createElement('span');
      biomePill.className = 'lp-save-biome';
      biomePill.textContent = i18n.t(`biomes.${sv.biome || 'heartland'}`);
      top.append(name, biomePill);

      const meta = document.createElement('div');
      meta.className = 'lp-save-meta';
      const dateStr = sv.updatedAt ? new Date(sv.updatedAt).toLocaleString(i18n.lang === 'vi' ? 'vi-VN' : 'en-US', {
        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
      }) : '';
      meta.innerHTML = `
        <span>${i18n.t('load.explored', { n: sv.cellCount || 0 })}</span>
        <span>${i18n.t('load.playtime', { t: formatTime(sv.playTime) })}</span>
        <span>${dateStr}</span>
      `;

      const acts = document.createElement('div');
      acts.className = 'lp-save-acts';

      if (confirmDeleteId === sv.id) {
        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'lp-mini-btn';
        cancelBtn.textContent = i18n.t('load.cancelBtn');
        cancelBtn.addEventListener('click', () => {
          confirmDeleteId = null;
          renderLoadContent(container, onBack);
        });
        const yesBtn = document.createElement('button');
        yesBtn.type = 'button';
        yesBtn.className = 'lp-mini-btn danger';
        yesBtn.textContent = i18n.t('load.confirmDelete');
        yesBtn.addEventListener('click', () => {
          saveStore.deleteSave(sv.id);
          if (currentSaveId === sv.id) currentSaveId = null;
          confirmDeleteId = null;
          renderLoadContent(container, onBack);
        });
        acts.append(cancelBtn, yesBtn);
      } else {
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'lp-mini-btn danger';
        delBtn.textContent = i18n.t('load.deleteBtn');
        delBtn.addEventListener('click', () => {
          confirmDeleteId = sv.id;
          renderLoadContent(container, onBack);
        });
        const loadBtn = document.createElement('button');
        loadBtn.type = 'button';
        loadBtn.className = 'lp-mini-btn accent';
        loadBtn.textContent = i18n.t('load.loadBtn');
        loadBtn.disabled = !worldReady;
        loadBtn.addEventListener('click', () => {
          if (onLoadSave) onLoadSave(sv);
        });
        acts.append(delBtn, loadBtn);
      }

      card.append(top, meta, acts);
      container.appendChild(card);
    }
  }

  function renderMain() {
    taglineEl.textContent = i18n.t('tagline');
    if (mainSubView === 'load') {
      renderLoadContent(mainBody, () => { mainSubView = 'root'; confirmDeleteId = null; renderMain(); });
      return;
    }
    if (mainSubView === 'settings') {
      renderSettingsContent(mainBody, () => { mainSubView = 'root'; renderMain(); });
      return;
    }
    if (mainSubView === 'help') {
      renderHelpContent(mainBody, () => { mainSubView = 'root'; renderMain(); });
      return;
    }

    mainBody.innerHTML = '';
    const latest = saveStore.getLatestSave();

    const contBtn = document.createElement('button');
    contBtn.type = 'button';
    contBtn.className = 'lp-btn primary';
    contBtn.disabled = !worldReady || !latest;
    const contTitle = document.createElement('span');
    contTitle.textContent = i18n.t('menu.continue');
    const contSub = document.createElement('span');
    contSub.className = 'lp-btn-sub';
    contSub.textContent = latest
      ? i18n.t('menu.continueMeta', {
          biome: i18n.t(`biomes.${latest.biome || 'heartland'}`),
          cells: latest.cellCount || 0,
        })
      : i18n.t('menu.noSaveYet');
    contBtn.append(contTitle, contSub);
    contBtn.addEventListener('click', () => {
      if (latest && onContinue) onContinue(latest);
    });

    const newBtn = document.createElement('button');
    newBtn.type = 'button';
    newBtn.className = latest ? 'lp-btn' : 'lp-btn primary';
    newBtn.disabled = !worldReady;
    newBtn.textContent = i18n.t('menu.newGame');
    newBtn.addEventListener('click', () => {
      if (onNewGame) onNewGame();
    });

    const loadBtn = document.createElement('button');
    loadBtn.type = 'button';
    loadBtn.className = 'lp-btn';
    loadBtn.textContent = i18n.t('menu.load');
    loadBtn.addEventListener('click', () => {
      mainSubView = 'load';
      confirmDeleteId = null;
      renderMain();
    });

    const setBtn = document.createElement('button');
    setBtn.type = 'button';
    setBtn.className = 'lp-btn';
    setBtn.textContent = i18n.t('menu.settings');
    setBtn.addEventListener('click', () => {
      mainSubView = 'settings';
      renderMain();
    });

    const helpBtn = document.createElement('button');
    helpBtn.type = 'button';
    helpBtn.className = 'lp-btn';
    helpBtn.textContent = i18n.t('menu.help');
    helpBtn.addEventListener('click', () => {
      mainSubView = 'help';
      renderMain();
    });

    mainBody.append(contBtn, newBtn, loadBtn, setBtn, helpBtn);
  }

  function renderPause() {
    if (pauseSubView === 'settings') {
      renderSettingsContent(pauseBody, () => { pauseSubView = 'root'; renderPause(); });
      return;
    }
    if (pauseSubView === 'help') {
      renderHelpContent(pauseBody, () => { pauseSubView = 'root'; renderPause(); });
      return;
    }

    pauseBody.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'lp-pause-head';
    head.innerHTML = `<h2>${i18n.t('menu.pausedTitle')}</h2><p>${i18n.t('menu.pausedSubtitle')}</p>`;
    pauseBody.appendChild(head);

    const makePauseBtn = (label, cls, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `lp-btn center ${cls || ''}`;
      b.textContent = label;
      b.addEventListener('click', fn);
      return b;
    };

    pauseBody.append(
      makePauseBtn(i18n.t('menu.resume'), 'primary', () => onResume && onResume()),
      makePauseBtn(i18n.t('menu.settings'), '', () => { pauseSubView = 'settings'; renderPause(); }),
      makePauseBtn(i18n.t('menu.help'), '', () => { pauseSubView = 'help'; renderPause(); }),
      makePauseBtn(i18n.t('menu.quitToMenu'), '', () => onQuitToMenu && onQuitToMenu()),
    );
  }

  function syncAudioState() {
    const prefs = settingsStore.prefs;
    const enabled = prefs.musicEnabled !== false && !prefs.masterMuted;
    const running = !!(audio && audio.context && audio.context.state === 'running');
    menuMusicBtn.classList.toggle('hidden', !mainOpen);
    menuMusicBtn.classList.toggle('muted', !enabled);
    menuMusicBtn.classList.toggle('prompt', enabled && !running);
    if (!enabled) {
      menuMusicBtn.textContent = `♪ ${i18n.t('menu.musicOff')}`;
    } else if (!running) {
      menuMusicBtn.textContent = `♪ ${i18n.t('menu.musicPrompt')}`;
    } else {
      menuMusicBtn.textContent = `♪ ${i18n.t('menu.musicOn')}`;
    }
  }

  menuMusicBtn.addEventListener('click', () => {
    const prefs = settingsStore.prefs;
    const enabled = prefs.musicEnabled !== false && !prefs.masterMuted;
    const running = !!(audio && audio.context && audio.context.state === 'running');
    if (!enabled) {
      prefs.musicEnabled = true;
      prefs.masterMuted = false;
      settingsStore.applyAudio();
      settingsStore.save();
      if (audio && audio.unlock) audio.unlock();
      if (music && music.refresh) music.refresh();
    } else if (!running) {
      if (audio && audio.unlock) audio.unlock();
      if (music && music.refresh) music.refresh();
    } else {
      prefs.musicEnabled = false;
      settingsStore.applyAudio();
      settingsStore.save();
    }
    syncAudioState();
  });

  function showMainMenu(v) {
    mainOpen = !!v;
    if (mainOpen) {
      mainSubView = 'root';
      confirmDeleteId = null;
      mainEl.classList.remove('hidden');
      renderMain();
      requestAnimationFrame(() => mainEl.classList.add('open'));
      logo.start();
    } else {
      logo.stop();
      mainEl.classList.remove('open');
      setTimeout(() => {
        if (!mainOpen) mainEl.classList.add('hidden');
      }, 420);
    }
    syncAudioState();
  }

  function showPauseMenu(v) {
    pauseOpen = !!v;
    if (pauseOpen) {
      pauseSubView = 'root';
      renderPause();
      pauseEl.classList.add('open');
    } else {
      pauseEl.classList.remove('open');
    }
  }

  const offLang = i18n.onChange(() => {
    if (mainOpen) renderMain();
    if (pauseOpen) renderPause();
    syncAudioState();
  });

  renderMain();
  syncAudioState();

  return {
    get mainOpen() { return mainOpen; },
    get pauseOpen() { return pauseOpen; },
    get mainSubView() { return mainSubView; },
    get pauseSubView() { return pauseSubView; },
    setActiveSaveId(id) { currentSaveId = id; },
    setLoadingProgress,
    showLoadError,
    markReady,
    showMainMenu,
    showPauseMenu,
    syncAudioState,
    handleEscape() {
      if (mainOpen && mainSubView !== 'root') {
        mainSubView = 'root';
        confirmDeleteId = null;
        renderMain();
        return true;
      }
      if (pauseOpen && pauseSubView !== 'root') {
        pauseSubView = 'root';
        renderPause();
        return true;
      }
      return false;
    },
    pauseLogo() { logo.stop(); },
    resumeLogoIfOpen() { if (mainOpen) logo.start(); },
    dispose() {
      offLang();
      logo.dispose();
      root.remove();
      style.remove();
    },
  };
}
