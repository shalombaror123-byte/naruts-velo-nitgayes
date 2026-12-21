import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const smooth = (t) => t * t * (3 - 2 * t);

export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const pick = (r, arr) => arr[Math.floor(r() * arr.length) % arr.length];
export function weighted(r, entries) {
  let tot = 0;
  for (const e of entries) tot += e[1];
  let x = r() * tot;
  for (const e of entries) { x -= e[1]; if (x <= 0) return e[0]; }
  return entries[entries.length - 1][0];
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
export function canvasTex(c, { repeat = false, srgb = true, aniso = 8, mip = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (!mip) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
  t.needsUpdate = true;
  return t;
}
export function speckle(ctx, w, h, count, colors, sizeMin = 1, sizeMax = 3, alpha = 0.15) {
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = alpha * (0.4 + Math.random() * 0.6);
    ctx.fillStyle = colors[(Math.random() * colors.length) | 0];
    const s = sizeMin + Math.random() * (sizeMax - sizeMin);
    ctx.fillRect(Math.random() * w, Math.random() * h, s, s);
  }
  ctx.globalAlpha = 1;
}
export function shade(hex, amt) {
  const c = new THREE.Color(hex);
  const hsl = {}; c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, clamp(hsl.l + amt, 0, 1));
  return '#' + c.getHexString();
}

/* ---------- material helpers ---------- */
const plainCache = new Map();
/** Plain (untextured) material. Baked meshes merge these into shared vertex-colored materials. */
export function P(color, rough = 0.8, metal = 0, opts = {}) {
  const key = color + '|' + rough + '|' + metal + '|' + JSON.stringify(opts);
  let m = plainCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...opts });
    m.userData.plain = !opts.transparent && !opts.emissive && !opts.side;
    plainCache.set(key, m);
  }
  return m;
}
const VC = {};
function vcMaterial(bucket) {
  if (!VC[bucket]) {
    const [r, m] = bucket.split('_').map(Number);
    VC[bucket] = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: m });
  }
  return VC[bucket];
}
function bucketOf(mat) {
  const r = mat.roughness >= 0.72 ? 0.85 : mat.roughness >= 0.45 ? 0.6 : mat.roughness >= 0.2 ? 0.32 : 0.15;
  const m = mat.metalness >= 0.5 ? 0.8 : mat.metalness >= 0.15 ? 0.3 : 0;
  return r + '_' + m;
}

/**
 * Merge every mesh under root into as few meshes as possible
 * (one per textured material + one per vertex-color bucket).
 */
export function bake(root, { castShadow = true, receiveShadow = true } = {}) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const groups = new Map();
  const m4 = new THREE.Matrix4();
  const items = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    let g0 = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    if (Array.isArray(o.material)) {
      for (const gr of g0.groups) {
        const sub = new THREE.BufferGeometry();
        for (const k of Object.keys(g0.attributes)) {
          const a = g0.attributes[k];
          sub.setAttribute(k, new THREE.BufferAttribute(a.array.slice(gr.start * a.itemSize, (gr.start + gr.count) * a.itemSize), a.itemSize));
        }
        items.push([o, sub, o.material[gr.materialIndex]]);
      }
    } else items.push([o, g0, o.material]);
  });
  for (const [o, g0, mat] of items) {
    let g = g0;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.clearGroups();
    m4.multiplyMatrices(inv, o.matrixWorld);
    g.applyMatrix4(m4);
    let key, target;
    if (mat.userData && mat.userData.plain) {
      key = 'vc:' + bucketOf(mat);
      target = vcMaterial(bucketOf(mat));
      const n = g.attributes.position.count;
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { col[i * 3] = mat.color.r; col[i * 3 + 1] = mat.color.g; col[i * 3 + 2] = mat.color.b; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    } else {
      key = mat.uuid; target = mat;
    }
    if (!groups.has(key)) groups.set(key, { mat: target, geos: [], shadow: o.castShadow !== false });
    groups.get(key).geos.push(g);
  }
  const out = new THREE.Group();
  for (const { mat, geos } of groups.values()) {
    const hasColor = geos[0].attributes.color;
    const merged = mergeGeometries(geos.map((g) => { if (hasColor && !g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; }), false);
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = castShadow && !mat.transparent;
    mesh.receiveShadow = receiveShadow;
    out.add(mesh);
  }
  return out;
}
/** Bake into one geometry with groups + material array (for instancing). */
export function bakeSingle(root) {
  const g = bake(root);
  const geos = [], mats = [];
  for (const m of g.children) {
    const geo = m.geometry;
    if (!geo.attributes.color) geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3));
    geos.push(geo);
    let mat = m.material;
    if (!mat.vertexColors) { mat = mat.clone(); mat.vertexColors = true; }
    mats.push(mat);
  }
  const merged = mergeGeometries(geos, true);
  return { geometry: merged, materials: mats };
}

export function cloneShared(obj) {
  const c = obj.clone(true);
  return c;
}

/** Scale box UVs so textures repeat per `tile` meters. */
export function boxUV(geo, w, h, d, tileU = 3, tileV = 3) {
  const uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i;
      uv.setXY(idx, uv.getX(idx) * dims[f][0] / tileU, uv.getY(idx) * dims[f][1] / tileV);
    }
  }
  return geo;
}
/** Remap UVs of a box face (0..5 order px,nx,py,ny,pz,nz) into atlas rect [u0,v0,u1,v1]. */
export function boxFaceRegions(geo, regions) {
  const uv = geo.attributes.uv;
  for (let f = 0; f < 6; f++) {
    const r = regions[f];
    if (!r) continue;
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i;
      uv.setXY(idx, r[0] + uv.getX(idx) * (r[2] - r[0]), r[1] + uv.getY(idx) * (r[3] - r[1]));
    }
  }
  return geo;
}

export function mesh(geo, mat, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}
export function box(w, h, d, mat, x, y, z, parent) { return mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent); }

export function disposeTree(o) {
  o.traverse((c) => { if (c.isMesh) c.geometry.dispose(); });
}
