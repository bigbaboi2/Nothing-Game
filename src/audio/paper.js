// Shared Web Audio hub (AudioContext lifecycle, master mute/pause/volume) powering music & leaf SFX.
import { CONFIG } from '../core/config.js';
import { bus } from '../core/events.js';

export function createPaperAudio({ muted = false } = {}) {
  const A = CONFIG.audio;
  let ctx = null;
  let isMuted = !!muted;
  let paused = false;
  let masterVol = 0.85;
  let sfxVol = 0.85;
  let gestureSeen = false;

  function ensure() {
    if (ctx || isMuted) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC({ sampleRate: A.sampleRate, latencyHint: 'interactive' });
    } catch {
      ctx = new AC();
    }
  }

  const offFirst = bus.on('input:first', () => { api.unlock(); });

  const api = {
    get context() { return ctx; },
    get muted() { return isMuted; },
    get masterVolume() { return masterVol; },
    get sfxVolume() { return sfxVol; },
    get paused() { return paused; },
    unlock() {
      gestureSeen = true;
      ensure();
      if (ctx && !paused && ctx.state !== 'running') ctx.resume().catch(() => {});
    },
    setMuted(m) {
      isMuted = !!m;
      if (!isMuted && !paused && gestureSeen) {
        ensure();
        if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
      }
    },
    setMasterVolume(v) {
      masterVol = Math.max(0, Math.min(1, Number.isFinite(+v) ? +v : 0.85));
    },
    setVolume(v) {
      sfxVol = Math.max(0, Math.min(1, Number.isFinite(+v) ? +v : 0.85));
    },
    setPaused(p) {
      paused = !!p;
      if (!ctx) return;
      if (paused) {
        if (ctx.state === 'running' && typeof ctx.suspend === 'function') {
          ctx.suspend().catch(() => {});
        }
      } else if (!isMuted && gestureSeen) {
        if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
          ctx.resume().catch(() => {});
        }
      }
    },
    stats() {
      return {
        live: ctx
          ? { played: 0, dropped: 0, stolen: 0, skipped: 0, maxConcurrent: 0, nodes: 0, synthMs: 0, state: ctx.state, sampleRate: ctx.sampleRate, time: ctx.currentTime }
          : null,
      };
    },
    dispose() {
      offFirst();
      if (ctx) ctx.close().catch(() => {});
      ctx = null;
    },
  };
  return api;
}
