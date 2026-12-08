// Multi-save persistence in localStorage under 'leafpath:saves:v1'.
//
// Events on the app bus (src/core/events.js):
//   'game:explore'  { cx, cz, biome, count }
//   'game:reset'    {}
import { bus } from '../core/events.js';

const STORAGE_KEY = 'leafpath:saves:v1';

function readStore() {
  try {
    if (typeof localStorage === 'undefined') return { version: 1, latestId: null, saves: {} };
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { version: 1, latestId: null, saves: {} };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.saves || typeof parsed.saves !== 'object') {
      return { version: 1, latestId: null, saves: {} };
    }
    return {
      version: 1,
      latestId: typeof parsed.latestId === 'string' && parsed.saves[parsed.latestId] ? parsed.latestId : null,
      saves: parsed.saves,
    };
  } catch {
    return { version: 1, latestId: null, saves: {} };
  }
}

function writeStore(store) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    /* ignore storage quota / private mode */
  }
}

function makeId() {
  return 's_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 0xffff).toString(36);
}

export const saveStore = {
  generateRandomSeed() {
    return Math.floor(1 + Math.random() * 999998);
  },

  listSaves() {
    const store = readStore();
    return Object.values(store.saves)
      .filter((s) => s && typeof s === 'object' && typeof s.id === 'string')
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  },

  getLatestSave() {
    const store = readStore();
    if (store.latestId && store.saves[store.latestId]) return store.saves[store.latestId];
    const list = this.listSaves();
    return list[0] || null;
  },

  getSave(id) {
    if (!id) return null;
    const store = readStore();
    return store.saves[id] || null;
  },

  createSave({ seed, x = 0, z = 0, heading = Math.PI, night = false, biome = 'heartland', name = null } = {}) {
    const store = readStore();
    const now = Date.now();
    const index = Object.keys(store.saves).length + 1;
    const id = makeId();
    const entry = {
      id,
      index,
      name: name || String(index),
      seed: Number.isFinite(seed) ? seed : this.generateRandomSeed(),
      x: Number.isFinite(x) ? x : 0,
      z: Number.isFinite(z) ? z : 0,
      heading: Number.isFinite(heading) ? heading : Math.PI,
      night: !!night,
      biome: typeof biome === 'string' ? biome : 'heartland',
      cells: {},
      cellCount: 0,
      playTime: 0,
      createdAt: now,
      updatedAt: now,
    };
    store.saves[id] = entry;
    store.latestId = id;
    writeStore(store);
    return entry;
  },

  deleteSave(id) {
    if (!id) return false;
    const store = readStore();
    if (!store.saves[id]) return false;
    delete store.saves[id];
    if (store.latestId === id) {
      const rest = Object.values(store.saves).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      store.latestId = rest[0] ? rest[0].id : null;
    }
    writeStore(store);
    return true;
  },

  setLatest(id) {
    const store = readStore();
    if (!store.saves[id]) return false;
    store.latestId = id;
    writeStore(store);
    return true;
  },
};

export function createProgress({ saveId = null, seed = 0, persist = true } = {}) {
  let activeId = saveId || null;
  let activeSeed = seed;
  let cells = {};
  let cellCount = 0;
  let playTime = 0;
  let snap = { x: 0, z: 0, heading: Math.PI, night: false, biome: 'heartland' };
  let dirty = false;
  let timer = 0;

  function loadFromId(id) {
    if (!persist || !id) return false;
    const entry = saveStore.getSave(id);
    if (!entry) return false;
    activeId = entry.id;
    activeSeed = entry.seed;
    cells = entry.cells && typeof entry.cells === 'object' ? { ...entry.cells } : {};
    cellCount = Object.keys(cells).length;
    playTime = Number.isFinite(entry.playTime) ? entry.playTime : 0;
    snap = {
      x: Number.isFinite(entry.x) ? entry.x : 0,
      z: Number.isFinite(entry.z) ? entry.z : 0,
      heading: Number.isFinite(entry.heading) ? entry.heading : Math.PI,
      night: !!entry.night,
      biome: typeof entry.biome === 'string' ? entry.biome : 'heartland',
    };
    return true;
  }

  if (activeId) loadFromId(activeId);

  function saveNow() {
    if (timer) {
      clearTimeout(timer);
      timer = 0;
    }
    if (!persist || !activeId) return false;
    const store = readStore();
    const existing = store.saves[activeId];
    if (!existing) return false;
    dirty = false;
    store.saves[activeId] = {
      ...existing,
      seed: activeSeed,
      x: +snap.x.toFixed(3),
      z: +snap.z.toFixed(3),
      heading: +snap.heading.toFixed(4),
      night: !!snap.night,
      biome: snap.biome || existing.biome || 'heartland',
      cells,
      cellCount,
      playTime: +playTime.toFixed(1),
      updatedAt: Date.now(),
    };
    store.latestId = activeId;
    writeStore(store);
    return true;
  }

  function touch() {
    dirty = true;
    if (persist && activeId && !timer) {
      timer = setTimeout(saveNow, 2000);
    }
  }

  if (persist && typeof window !== 'undefined') {
    window.addEventListener('pagehide', saveNow);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && dirty) saveNow();
    });
  }

  const ck = (cx, cz) => cx + ',' + cz;

  const api = {
    persist,
    get saveId() { return activeId; },
    get seed() { return activeSeed; },
    get snapshot() { return { ...snap, playTime }; },

    bindSave(entryOrId) {
      const id = typeof entryOrId === 'string' ? entryOrId : entryOrId && entryOrId.id;
      if (!id) return false;
      const ok = loadFromId(id);
      if (ok) bus.emit('game:reset', {});
      return ok;
    },

    bindFresh({ seed: nextSeed, x = 0, z = 0, heading = Math.PI, night = false, biome = 'heartland' } = {}) {
      const created = saveStore.createSave({
        seed: nextSeed ?? activeSeed,
        x, z, heading, night, biome,
      });
      loadFromId(created.id);
      bus.emit('game:reset', {});
      return created;
    },

    /** Mark a cell as walked. @returns true if new */
    explore(cx, cz, biome) {
      const k = ck(cx, cz);
      if (cells[k]) return false;
      cells[k] = typeof biome === 'string' ? biome : 'heartland';
      cellCount++;
      touch();
      bus.emit('game:explore', { cx, cz, biome: cells[k], count: cellCount });
      return true;
    },

    explored(cx, cz) { return !!cells[ck(cx, cz)]; },

    /** Biome id stored for an explored cell, or null. */
    cellBiome(cx, cz) {
      const v = cells[ck(cx, cz)];
      return typeof v === 'string' ? v : null;
    },

    /** Iterate explored cells: fn(cx, cz, biome). */
    eachCell(fn) {
      for (const k in cells) {
        const i = k.indexOf(',');
        fn(+k.slice(0, i), +k.slice(i + 1), cells[k]);
      }
    },

    cellCount() { return cellCount; },

    updateSnapshot({ x, z, heading, night, biome, dt = 0 } = {}) {
      if (!activeId) return;
      if (dt > 0) playTime += dt;
      const moved = Number.isFinite(x) && Number.isFinite(z)
        && (Math.abs(x - snap.x) > 0.05 || Math.abs(z - snap.z) > 0.05);
      if (Number.isFinite(x)) snap.x = x;
      if (Number.isFinite(z)) snap.z = z;
      if (Number.isFinite(heading)) snap.heading = heading;
      if (typeof night === 'boolean') snap.night = night;
      if (typeof biome === 'string') snap.biome = biome;
      if (moved) touch();
    },

    summary() {
      return { cells: cellCount };
    },

    save: saveNow,
    saveNow,

    reset() {
      cells = {};
      cellCount = 0;
      playTime = 0;
      dirty = true;
      saveNow();
      bus.emit('game:reset', {});
    },
  };

  return api;
}
