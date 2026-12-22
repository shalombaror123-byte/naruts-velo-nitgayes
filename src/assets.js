import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

/* Photo textures (Poly Haven CC0, Wikimedia Commons CC BY 2.5) preloaded before the world is built. */
export const IMG = {};
const LIST = ['asphalt', 'asphalt_n', 'plaster', 'plaster_n', 'stone', 'stone_n', 'pave_n', 'posters', 'fac_ms1', 'fac_ms2'];
const url = (f) => import.meta.env.BASE_URL + 'tex/' + f;

export function loadAssets() {
  return Promise.all(LIST.map((k) => new Promise((res) => {
    const im = new Image();
    im.onload = () => { IMG[k] = im; res(); };
    im.onerror = () => res();
    im.src = url(k + '.jpg');
  })));
}

export function imgTex(k, { repeat = false, color = true } = {}) {
  if (!IMG[k]) return null;
  const t = new THREE.Texture(IMG[k]);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

export async function loadEnvironment(renderer) {
  try {
    const hdr = await new RGBELoader().loadAsync(url('env.hdr'));
    const pm = new THREE.PMREMGenerator(renderer);
    const env = pm.fromEquirectangular(hdr).texture;
    hdr.dispose(); pm.dispose();
    return env;
  } catch { return null; }
}
