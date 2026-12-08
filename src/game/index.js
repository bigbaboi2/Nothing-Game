// Gameplay layer: exploration progress & world map.
import { TILE_SIZE } from '../core/config.js';
import { biomeAt } from '../core/biomes.js';
import { createProgress } from './progress.js';
import { createAtlasMap } from './atlasmap.js';

export function createGame(deps) {
  const { seed, saveId = null, traveller, daynight, persist = true } = deps;
  const progress = createProgress({ saveId, seed, persist });
  const game = { progress };
  game.armed = false;
  game.tracking = false;
  const ctx = { ...deps, progress, game };
  game.atlasmap = createAtlasMap(ctx);
  const parts = [game.atlasmap];
  let lastCx = NaN;
  let lastCz = NaN;

  game.setTracking = (on) => {
    game.tracking = !!on;
    if (!game.tracking) {
      lastCx = NaN;
      lastCz = NaN;
    }
  };

  game.update = (dt) => {
    const p = traveller.position;
    if (game.tracking) {
      if (!game.armed) game.armed = true;
      const cx = Math.round(p.x / TILE_SIZE);
      const cz = Math.round(p.z / TILE_SIZE);
      const b = biomeAt(seed, cx, cz);
      if (cx !== lastCx || cz !== lastCz) {
        lastCx = cx;
        lastCz = cz;
        progress.explore(cx, cz, b);
      }
      progress.updateSnapshot({
        x: p.x,
        z: p.z,
        heading: traveller.heading,
        night: !!(daynight && daynight.night),
        biome: b,
        dt,
      });
    }
    for (const part of parts) part.update(dt);
  };

  game.settle = () => {
    for (const part of parts) if (part.settle) part.settle();
  };

  /** True while a full-screen game view (the world map) is open: walking input should be ignored. */
  game.modal = () => !!(game.atlasmap && game.atlasmap.open);

  game.dispose = () => {
    for (const part of parts) part.dispose();
  };

  return game;
}
