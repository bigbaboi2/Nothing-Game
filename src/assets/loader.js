// Lightweight procedural asset manifest (legacy GLTF/paper cardstock files removed).
import { MODEL_IDS } from '../core/models.js';

export async function loadAssets() {
  return {
    getTilePrototype() { return null; },
    textures: {},
    modelIds: [...MODEL_IDS],
    source: 'procedural',
    meta: null,
    materials: {},
    warnings: [],
    stats: {},
  };
}
