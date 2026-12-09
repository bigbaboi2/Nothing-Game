// Smart Contextual HUD & Subtle Whisper Hints for Leafpath.
// Styled in matte deep-forest glass & warm parchment trim to match menu.js seamlessly.

const HINT_STORAGE_KEY = 'leafpath:hints:v1';

const CSS = `
#lp-hud-root {
  position: fixed;
  inset: 0;
  z-index: 8190;
  pointer-events: none;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  color: #f2ead8;
  user-select: none;
}

/* ---- Bottom-Left Adaptive Ambient Status Pill ---- */
#lp-hud-status {
  position: fixed;
  left: 24px;
  bottom: 24px;
  min-width: 228px;
  max-width: 300px;
  padding: 11px 16px 12px;
  border-radius: 15px;
  background: rgba(22, 26, 21, 0.80);
  border: 1px solid rgba(226, 214, 186, 0.24);
  box-shadow: 0 12px 32px rgba(8, 10, 7, 0.36);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  display: flex;
  flex-direction: column;
  gap: 7px;
  opacity: 0;
  transform: translateY(8px);
  transition: opacity 0.42s ease, transform 0.42s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.35s ease;
}
#lp-hud-status.on {
  opacity: 0.58;
  transform: translateY(0);
}
#lp-hud-status.on.engaged {
  opacity: 0.96;
  border-color: rgba(226, 214, 186, 0.36);
}
.lp-hud-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 14.5px;
  font-weight: 600;
  line-height: 1.2;
}
.lp-hud-name {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #efe7d3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.lp-hud-leaf-ico {
  width: 18px;
  height: 18px;
  flex: 0 0 18px;
  color: #9ab886;
  transition: color 0.3s ease;
}
.lp-hud-metric {
  font-size: 13.5px;
  font-weight: 700;
  color: rgba(242, 234, 216, 0.88);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.lp-hud-track {
  width: 100%;
  height: 6px;
  border-radius: 999px;
  background: rgba(235, 224, 198, 0.14);
  overflow: hidden;
}
.lp-hud-fill {
  height: 100%;
  width: 100%;
  border-radius: 999px;
  background: #87a872;
  transition: width 0.16s ease-out, background-color 0.3s ease;
}
.lp-hud-boost-wrap {
  height: 0;
  opacity: 0;
  overflow: hidden;
  transition: height 0.25s ease, opacity 0.25s ease, margin-top 0.25s ease;
}
.lp-hud-boost-wrap.active {
  height: 4px;
  opacity: 1;
  margin-top: 1px;
}
.lp-hud-boost-track {
  width: 100%;
  height: 4px;
  border-radius: 999px;
  background: rgba(226, 214, 186, 0.12);
  overflow: hidden;
}
.lp-hud-boost-fill {
  height: 100%;
  width: 0%;
  border-radius: 999px;
  background: #c8b07a;
  transition: width 0.1s linear, background-color 0.25s ease;
}
.lp-hud-sub {
  display: none;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: rgba(230, 218, 190, 0.82);
  letter-spacing: 0.01em;
}
.lp-hud-sub.on {
  display: flex;
}

/* ---- Top-Center Whisper Hint & Action Toast ---- */
#lp-hud-whisper {
  position: fixed;
  left: 50%;
  top: 22px;
  transform: translateX(-50%) translateY(-8px);
  width: max-content;
  max-width: min(860px, calc(100vw - 44px));
  padding: 10px 19px 11px;
  border-radius: 999px;
  background: rgba(22, 26, 21, 0.85);
  border: 1px solid rgba(226, 214, 186, 0.30);
  box-shadow: 0 12px 32px rgba(8, 10, 7, 0.44);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  font-weight: 500;
  line-height: 1.35;
  color: #efe7d3;
  opacity: 0;
  overflow: hidden;
  transition: opacity 0.36s ease, transform 0.36s cubic-bezier(0.22, 1, 0.36, 1);
}
#lp-hud-whisper.on {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}
.lp-hud-w-ico {
  width: 18px;
  height: 18px;
  flex: 0 0 18px;
  color: #c8b07a;
}
#lp-hud-whisper.mode-hint .lp-hud-w-ico {
  color: #9ab886;
}
.lp-hud-w-text {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
}
.lp-hud-kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2px 9px;
  margin: 0 1px;
  border-radius: 6px;
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 12.5px;
  font-weight: 700;
  line-height: 1.35;
  color: #f4ebd4;
  background: rgba(235, 224, 198, 0.14);
  border: 1px solid rgba(226, 214, 186, 0.36);
  box-shadow: inset 0 -1px 0 rgba(0, 0, 0, 0.35);
}
.lp-hud-w-prog {
  position: absolute;
  left: 18px;
  right: 18px;
  bottom: 0;
  height: 2px;
  border-radius: 999px;
  background: rgba(200, 176, 122, 0.45);
  transform-origin: left center;
  transform: scaleX(1);
}
#lp-hud-whisper.mode-hint .lp-hud-w-prog {
  background: rgba(154, 184, 134, 0.45);
}
`;

const SVG_LEAF = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>`;
const SVG_WIND = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.8 19.6A2 2 0 1 0 14 16H2"/><path d="M17.5 8a2.5 2.5 0 1 1 2 4H2"/><path d="M9.8 4.4A2 2 0 1 1 11 8H2"/></svg>`;
const SVG_SPARK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.2L19 10l-5.1 1.8L12 17l-1.9-5.2L5 10l5.1-1.8z"/></svg>`;
const SVG_COMPASS = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5"/></svg>`;

const HINT_META = {
  airGlide: { icon: SVG_WIND, dur: 3.4, maxSession: 2 },
  lowLeaves: { icon: SVG_LEAF, dur: 5.0, maxSession: 2 },
  idleTab: { icon: SVG_SPARK, dur: 5.2, maxSession: 2 },
  moveBoost: { icon: SVG_WIND, dur: 5.2, maxSession: 2 },
  moveJump: { icon: SVG_WIND, dur: 4.8, maxSession: 2 },
  idleArt: { icon: SVG_SPARK, dur: 5.0, maxSession: 2 },
  idleSummon: { icon: SVG_LEAF, dur: 5.2, maxSession: 2 },
  exploreMap: { icon: SVG_COMPASS, dur: 5.0, maxSession: 1 },
};

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Converts `[Key]` tokens safely into crisp `<kbd class="lp-hud-kbd">Key</kbd>` badges. */
function formatRichText(raw) {
  const escaped = escapeHtml(raw || '');
  return escaped.replace(/\[([^\]]+)\]/g, '<kbd class="lp-hud-kbd">$1</kbd>');
}

function loadMastered() {
  try {
    const raw = localStorage.getItem(HINT_STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr) : new Set();
  } catch {
    return new Set();
  }
}

function saveMastered(set) {
  try {
    localStorage.setItem(HINT_STORAGE_KEY, JSON.stringify([...set]));
  } catch { /* ignore storage quota */ }
}

export function createSmartHud({ i18n, settingsStore }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'lp-hud-root';

  const statusEl = document.createElement('div');
  statusEl.id = 'lp-hud-status';
  statusEl.innerHTML = `
    <div class="lp-hud-top">
      <div class="lp-hud-name">
        <span class="lp-hud-leaf-ico">${SVG_LEAF}</span>
        <span id="lp-hud-title">Konoha</span>
      </div>
      <span id="lp-hud-metric" class="lp-hud-metric">100%</span>
    </div>
    <div class="lp-hud-track"><div id="lp-hud-fill" class="lp-hud-fill"></div></div>
    <div id="lp-hud-boost-wrap" class="lp-hud-boost-wrap">
      <div class="lp-hud-boost-track"><div id="lp-hud-boost-fill" class="lp-hud-boost-fill"></div></div>
    </div>
    <div id="lp-hud-sub" class="lp-hud-sub">
      <span id="lp-hud-sub-l"></span>
      <span id="lp-hud-sub-r"></span>
    </div>
  `;

  const whisperEl = document.createElement('div');
  whisperEl.id = 'lp-hud-whisper';
  whisperEl.innerHTML = `
    <span id="lp-hud-w-ico" class="lp-hud-w-ico">${SVG_LEAF}</span>
    <span id="lp-hud-w-text" class="lp-hud-w-text"></span>
    <span id="lp-hud-w-prog" class="lp-hud-w-prog"></span>
  `;

  root.append(statusEl, whisperEl);
  document.body.appendChild(root);

  const titleEl = statusEl.querySelector('#lp-hud-title');
  const leafIcoEl = statusEl.querySelector('.lp-hud-leaf-ico');
  const metricEl = statusEl.querySelector('#lp-hud-metric');
  const fillEl = statusEl.querySelector('#lp-hud-fill');
  const boostWrapEl = statusEl.querySelector('#lp-hud-boost-wrap');
  const boostFillEl = statusEl.querySelector('#lp-hud-boost-fill');
  const subEl = statusEl.querySelector('#lp-hud-sub');
  const subLEl = statusEl.querySelector('#lp-hud-sub-l');
  const subREl = statusEl.querySelector('#lp-hud-sub-r');

  const wIcoEl = whisperEl.querySelector('#lp-hud-w-ico');
  const wTextEl = whisperEl.querySelector('#lp-hud-w-text');
  const wProgEl = whisperEl.querySelector('#lp-hud-w-prog');

  const mastered = loadMastered();
  const sessionCounts = new Map();
  const hintCooldowns = new Map();

  let playElapsed = 0;
  let moveElapsed = 0;
  let idleElapsed = 0;
  let globalCooldown = 0;

  let activeWhisper = null; // { mode: 'hint' | 'notify', id: string|null, text: string, key: string|null, vars: object|null, timer: number, dur: number, elapsed: number }
  let lastCtx = null;

  function markMastered(id) {
    if (!id || mastered.has(id)) return;
    mastered.add(id);
    saveMastered(mastered);
    if (activeWhisper && activeWhisper.mode === 'hint' && activeWhisper.id === id) {
      dismissWhisper(false);
    }
  }

  function dismissWhisper(applyCooldown = true) {
    if (!activeWhisper) return;
    if (applyCooldown) {
      globalCooldown = activeWhisper.mode === 'notify' ? Math.max(globalCooldown, 8.0) : Math.max(globalCooldown, 16.0);
    }
    activeWhisper = null;
    whisperEl.classList.remove('on');
  }

  function showWhisper({ mode, id = null, text = '', i18nKey = null, vars = null, icon = SVG_LEAF, dur = 3.8 }) {
    const resolved = i18nKey ? i18n.t(i18nKey, vars) : text;
    activeWhisper = {
      mode,
      id,
      text: resolved,
      i18nKey,
      vars,
      icon,
      timer: dur,
      dur,
      elapsed: 0,
    };
    wIcoEl.innerHTML = icon;
    wTextEl.innerHTML = formatRichText(resolved);
    wProgEl.style.transform = 'scaleX(1)';
    whisperEl.classList.toggle('mode-hint', mode === 'hint');
    whisperEl.classList.add('on');
  }

  function notify(textOrKey, dur = 3.5, vars = null, icon = SVG_LEAF) {
    const isKey = typeof textOrKey === 'string' && (textOrKey.startsWith('toast.') || textOrKey.startsWith('hud.'));
    showWhisper({
      mode: 'notify',
      text: isKey ? '' : textOrKey,
      i18nKey: isKey ? textOrKey : null,
      vars,
      icon,
      dur,
    });
  }

  function triggerHint(id) {
    const meta = HINT_META[id];
    if (!meta) return false;
    showWhisper({
      mode: 'hint',
      id,
      i18nKey: `hud.hints.${id}`,
      icon: meta.icon,
      dur: meta.dur,
    });
    hintCooldowns.set(id, 65.0);
    sessionCounts.set(id, (sessionCounts.get(id) || 0) + 1);
    return true;
  }

  function isHintStillRelevant(id, ls, speed) {
    if (!ls) return true;
    if (id === 'airGlide') return !!(ls.isJumping && !ls.isGliding);
    if (id === 'lowLeaves') return ls.resource < 0.50 && !ls.nearTree;
    if (id === 'idleTab') return !!(ls.leafkinActive && !ls.controlledCreature);
    if (id === 'moveBoost') return !ls.controlledCreature && (speed > 0.2 || idleElapsed < 2.2);
    if (id === 'idleArt' || id === 'idleSummon') return !ls.controlledCreature && speed < 0.25;
    return true;
  }

  function evaluateOrganicHint(ls, speed) {
    if (!settingsStore.smartHints || activeWhisper || globalCooldown > 0 || playElapsed < 3.5) return;

    const canShow = (id) => {
      if (mastered.has(id)) return false;
      const meta = HINT_META[id];
      if (!meta) return false;
      if ((sessionCounts.get(id) || 0) >= meta.maxSession) return false;
      if ((hintCooldowns.get(id) || 0) > 0) return false;
      return true;
    };

    if (ls.isJumping && !ls.isGliding && (ls.jumpVel ?? 0) < -0.15 && canShow('airGlide')) {
      triggerHint('airGlide');
      return;
    }
    if (ls.resource < 0.42 && !ls.nearTree && canShow('lowLeaves')) {
      triggerHint('lowLeaves');
      return;
    }
    if (ls.leafkinActive && !ls.controlledCreature && canShow('idleTab')) {
      triggerHint('idleTab');
      return;
    }
    if (moveElapsed > 8.0 && speed > 0.35 && !ls.controlledCreature && canShow('moveBoost')) {
      triggerHint('moveBoost');
      return;
    }
    if (moveElapsed > 4.0 && speed > 0.35 && !ls.isJumping && !ls.controlledCreature && canShow('moveJump')) {
      triggerHint('moveJump');
      return;
    }
    if (idleElapsed > 3.5 && !ls.leafkinActive && !ls.controlledCreature && canShow('idleArt')) {
      triggerHint('idleArt');
      return;
    }
    if ((idleElapsed > 6.0 || ls.leafkinActive) && !ls.controlledCreature && canShow('idleSummon')) {
      triggerHint('idleSummon');
      return;
    }
    if (moveElapsed > 20.0 && !ls.controlledCreature && canShow('exploreMap')) {
      triggerHint('exploreMap');
    }
  }

  function renderStatus(ls) {
    if (!ls) return;
    const pct = Math.round((ls.resource ?? 1) * 100);
    const boost = ls.sprintBoost ?? 0;
    const charge = ls.sprintCharge ?? 0;
    const wetPct = Math.round((ls.wetness ?? 0) * 100);
    const ctrl = ls.controlledCreature;

    titleEl.textContent = ctrl ? ctrl.name : i18n.t('hud.konoha');
    metricEl.textContent = ctrl && ls.creatureCount > 0
      ? i18n.t('hud.creaturesCount', { n: ls.creatureCount })
      : (ls.leafkinActive && ls.creatureCount > 0 ? `${pct}% · ${ls.creatureCount}` : `${pct}%`);

    const moundRatio = ls.maxLeaves > 0
      ? Math.max(0.05, Math.min(1, (ls.activeLeaves ?? ls.maxLeaves) / ls.maxLeaves))
      : (ls.resource ?? 1);
    fillEl.style.width = `${Math.round(moundRatio * 100)}%`;

    if (ls.resource < 0.35) {
      fillEl.style.backgroundColor = '#d29a54';
      leafIcoEl.style.color = '#e0b06e';
    } else if (wetPct > 20) {
      fillEl.style.backgroundColor = '#77afc4';
      leafIcoEl.style.color = '#8bc4d9';
    } else {
      fillEl.style.backgroundColor = '#87a872';
      leafIcoEl.style.color = '#9ab886';
    }

    const showBoost = charge > 0.12 || boost > 0.05;
    boostWrapEl.classList.toggle('active', showBoost);
    if (showBoost) {
      const bPct = boost > 0.08 ? 100 : Math.min(100, Math.round((charge / 3.0) * 100));
      boostFillEl.style.width = `${bPct}%`;
      boostFillEl.style.backgroundColor = boost > 0.08 ? '#dfd188' : '#b7a46f';
    }

    let subLeft = '';
    let subRight = '';
    if (boost > 0.08) {
      subLeft = i18n.t('hud.boostReady', { pct: Math.round(boost * 15) });
    } else if (charge > 0.45) {
      subLeft = i18n.t('hud.boostCharging');
      subRight = `${Math.min(3.0, charge).toFixed(1)}s`;
    } else if (ls.allowAbsorb) {
      subLeft = i18n.t('hud.absorbing');
    } else if (ls.resource < 0.35) {
      subLeft = i18n.t('hud.leavesLow');
    }
    if (wetPct > 15) {
      subRight = i18n.t('hud.wet', { pct: wetPct });
    }
    subEl.classList.toggle('on', Boolean(subLeft || subRight));
    subLEl.textContent = subLeft;
    subREl.textContent = subRight;

    const engaged = Boolean(
      ctrl
      || ls.leafkinActive
      || ls.resource < 0.55
      || ls.allowAbsorb
      || showBoost
      || wetPct > 15
    );
    statusEl.classList.toggle('engaged', engaged);
  }

  const unsubLang = i18n.onChange(() => {
    if (lastCtx && lastCtx.leafState) renderStatus(lastCtx.leafState);
    if (activeWhisper && activeWhisper.i18nKey) {
      const resolved = i18n.t(activeWhisper.i18nKey, activeWhisper.vars);
      activeWhisper.text = resolved;
      wTextEl.innerHTML = formatRichText(resolved);
    }
  });

  function update(dt, ctx) {
    lastCtx = ctx;
    const visible = !!(ctx && ctx.visible);
    const ls = ctx && ctx.leafState;
    const speed = (ctx && ctx.speed) || 0;

    statusEl.classList.toggle('on', visible && !!ls);

    if (!visible) {
      if (activeWhisper && activeWhisper.mode === 'hint') dismissWhisper(false);
      else if (activeWhisper) whisperEl.classList.remove('on');
      return;
    }

    if (activeWhisper && !whisperEl.classList.contains('on')) {
      whisperEl.classList.add('on');
    }

    if (dt > 0) {
      playElapsed += dt;
      if (speed > 0.25) {
        moveElapsed += dt;
        idleElapsed = 0;
      } else {
        idleElapsed += dt;
      }
      if (globalCooldown > 0) globalCooldown = Math.max(0, globalCooldown - dt);
      for (const [k, v] of hintCooldowns) {
        if (v <= dt) hintCooldowns.delete(k);
        else hintCooldowns.set(k, v - dt);
      }
    }

    if (ls) {
      renderStatus(ls);

      // Telemetry-driven mastery
      if (ls.isGliding) {
        markMastered('airGlide');
        markMastered('moveJump');
      }
      if ((ls.sprintBoost ?? 0) > 0.25) markMastered('moveBoost');
      if (ls.allowAbsorb && ls.resource < 0.85) markMastered('lowLeaves');
      if (ls.controlledCreature) markMastered('idleTab');
      if (ctx.mapOpen) markMastered('exploreMap');
    }

    if (activeWhisper) {
      activeWhisper.elapsed += dt;
      activeWhisper.timer -= dt;
      const ratio = Math.max(0, Math.min(1, activeWhisper.timer / Math.max(0.1, activeWhisper.dur)));
      wProgEl.style.transform = `scaleX(${ratio.toFixed(4)})`;

      if (activeWhisper.mode === 'hint' && activeWhisper.elapsed > 1.1 && ls && !isHintStillRelevant(activeWhisper.id, ls, speed)) {
        dismissWhisper(true);
      } else if (activeWhisper.timer <= 0) {
        dismissWhisper(true);
      }
    } else if (ls) {
      evaluateOrganicHint(ls, speed);
    }
  }

  return {
    notify,
    markMastered,
    triggerHint,
    resetMastery() {
      mastered.clear();
      sessionCounts.clear();
      hintCooldowns.clear();
      globalCooldown = 0;
      saveMastered(mastered);
    },
    getState() {
      return {
        statusVisible: statusEl.classList.contains('on'),
        statusEngaged: statusEl.classList.contains('engaged'),
        whisperVisible: whisperEl.classList.contains('on'),
        activeWhisper: activeWhisper ? { mode: activeWhisper.mode, id: activeWhisper.id, text: activeWhisper.text } : null,
        mastered: [...mastered],
        globalCooldown,
        playElapsed,
        moveElapsed,
        idleElapsed,
      };
    },
    update,
    dispose() {
      unsubLang();
      root.remove();
      style.remove();
    },
  };
}
