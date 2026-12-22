import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { P, bake, bakeSingle, box, mesh, boxFaceRegions } from './utils.js';
import * as T from './textures.js';

const texMat = new Map();
function TM(key, make) { if (!texMat.has(key)) texMat.set(key, make()); return texMat.get(key); }
const GLASS = () => TM('glass', () => new THREE.MeshStandardMaterial({ color: '#1b252d', roughness: 0.08, metalness: 0.6 }));
const RUBBER = P('#151515', 0.9);
const CHROME = P('#c8ccd0', 0.25, 0.9);

function rbox(w, h, d, r, mat, x, y, z, parent) { return mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z, parent); }
function wheel(parent, x, y, z, r = 0.33, w = 0.24) {
  const g = new THREE.CylinderGeometry(r, r, w, 18); g.rotateZ(Math.PI / 2);
  mesh(g, RUBBER, x, y, z, parent);
  const h = new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.02, 14); h.rotateZ(Math.PI / 2);
  mesh(h, P('#9aa0a5', 0.35, 0.8), x, y, z, parent);
}
function paint(color) { return TM('paint' + color, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.15 })); }
const HEAD = () => TM('headl', () => new THREE.MeshStandardMaterial({ color: '#fffbe8', emissive: '#fff4cc', emissiveIntensity: 1.4, roughness: 0.2 }));
const TAIL = () => TM('taill', () => new THREE.MeshStandardMaterial({ color: '#c0101a', emissive: '#a00010', emissiveIntensity: 0.8, roughness: 0.3 }));
const AMBER = () => TM('amber', () => new THREE.MeshStandardMaterial({ color: '#ffae1a', emissive: '#ff9a00', emissiveIntensity: 1.6, roughness: 0.3 }));
const plateMat = () => TM('plate', () => new THREE.MeshStandardMaterial({ map: T.plateTex(), roughness: 0.5 }));

function plates(g, z, h) {
  const geo = new THREE.PlaneGeometry(0.52, 0.11);
  const f = mesh(geo, plateMat(), 0, h, z, g); if (z < 0) f.rotation.y = Math.PI;
}

/* ---------- vehicles (front faces +Z, toward the runner) ---------- */
export function makeCar(color, kind = 'sedan') {
  const g = new THREE.Group();
  const pm = paint(color);
  if (kind === 'sedan') {
    rbox(1.76, 0.62, 4.3, 0.2, pm, 0, 0.56, 0, g);
    rbox(1.56, 0.56, 2.25, 0.18, GLASS(), 0, 1.08, -0.2, g);
    rbox(1.5, 0.08, 1.85, 0.04, pm, 0, 1.37, -0.25, g);
    for (const s of [-1, 1]) box(0.08, 0.5, 0.08, pm, s * 0.74, 1.1, 0.88, g).rotation.x = -0.5;
  } else { // minivan
    rbox(1.88, 0.8, 4.9, 0.22, pm, 0, 0.66, 0, g);
    rbox(1.8, 0.74, 3.5, 0.2, GLASS(), 0, 1.38, -0.45, g);
    rbox(1.76, 0.08, 3.3, 0.04, pm, 0, 1.76, -0.5, g);
    for (const z of [-2.1, -0.5, 1.1]) for (const s of [-1, 1]) box(0.06, 0.66, 0.1, pm, s * 0.89, 1.38, z, g);
  }
  const L = kind === 'sedan' ? 4.3 : 4.9;
  for (const s of [-1, 1]) for (const z of [-L / 2 + 0.85, L / 2 - 0.85]) wheel(g, s * 0.82, 0.33, z);
  for (const s of [-1, 1]) { box(0.36, 0.13, 0.05, HEAD(), s * 0.6, 0.72, L / 2 + 0.005, g); box(0.34, 0.13, 0.05, TAIL(), s * 0.62, 0.78, -L / 2 - 0.005, g); box(0.06, 0.08, 0.18, pm, s * 0.93, 1.05, 0.7, g); }
  box(1.7, 0.18, 0.12, P('#222', 0.6), 0, 0.36, L / 2, g); box(1.7, 0.18, 0.12, P('#222', 0.6), 0, 0.36, -L / 2, g);
  box(0.9, 0.12, 0.04, P('#111', 0.5), 0, 0.6, L / 2 + 0.01, g);
  plates(g, L / 2 + 0.07, 0.42); plates(g, -L / 2 - 0.07, 0.48);
  const out = bake(g);
  return { obj: out, w: kind === 'sedan' ? 1.76 : 1.88, len: L, h: kind === 'sedan' ? 1.42 : 1.8, kind: 'block', walkable: true };
}
export function makeVan(label, color = '#f4f4f0') {
  const g = new THREE.Group();
  const pm = paint(color);
  const side = TM('vanSide' + label, () => new THREE.MeshStandardMaterial({ map: T.vanTex(label, color), roughness: 0.4 }));
  const cargo = new THREE.BoxGeometry(2.0, 2.2, 3.7);
  mesh(cargo, pm, 0, 1.45, -0.9, g);
  for (const s of [-1, 1]) { const p = mesh(new THREE.PlaneGeometry(3.6, 2.1), side, s * 1.005, 1.45, -0.9, g); p.rotation.y = s * Math.PI / 2; }
  rbox(2.0, 1.35, 1.6, 0.18, pm, 0, 1.0, 1.75, g);
  rbox(1.9, 0.6, 0.9, 0.12, GLASS(), 0, 1.38, 1.95, g);
  for (const s of [-1, 1]) for (const z of [-2.0, 1.75]) wheel(g, s * 0.9, 0.36, z, 0.36, 0.26);
  for (const s of [-1, 1]) { box(0.3, 0.14, 0.05, HEAD(), s * 0.68, 0.78, 2.56, g); box(0.15, 0.4, 0.05, TAIL(), s * 0.85, 0.9, -2.76, g); }
  box(1.96, 0.2, 0.14, P('#2a2a2a', 0.6), 0, 0.4, 2.56, g);
  plates(g, 2.64, 0.5); plates(g, -2.78, 0.5);
  return { obj: bake(g), w: 2.0, len: 5.5, h: 2.56, kind: 'block', walkable: true };
}
export function makeBus(city, moving = false) {
  const g = new THREE.Group();
  const L = 11.6, W = 2.15, H = 3.0;
  const white = paint('#f3f3ef');
  mesh(new RoundedBoxGeometry(W, H - 0.35, L, 3, 0.12), white, 0, 0.35 + (H - 0.35) / 2, 0, g);
  const sideM = TM('busSide' + city, () => new THREE.MeshStandardMaterial({ map: T.busSideTex(city), roughness: 0.35, metalness: 0.1 }));
  const sideM2 = TM('busSide2' + city, () => new THREE.MeshStandardMaterial({ map: T.busSideTex(city, true), roughness: 0.35, metalness: 0.1 }));
  const frontM = TM('busFront' + city, () => new THREE.MeshStandardMaterial({ map: T.busFrontTex(city), roughness: 0.3, metalness: 0.1 }));
  const p1 = mesh(new THREE.PlaneGeometry(L - 0.2, H - 0.4), sideM, W / 2 + 0.006, 0.35 + (H - 0.35) / 2, 0, g); p1.rotation.y = Math.PI / 2;
  const p2 = mesh(new THREE.PlaneGeometry(L - 0.2, H - 0.4), sideM2, -W / 2 - 0.006, 0.35 + (H - 0.35) / 2, 0, g); p2.rotation.y = -Math.PI / 2;
  mesh(new THREE.PlaneGeometry(W - 0.1, H - 0.4), frontM, 0, 0.35 + (H - 0.35) / 2, L / 2 + 0.006, g);
  const back = mesh(new THREE.PlaneGeometry(W - 0.1, H - 0.4), frontM, 0, 0.35 + (H - 0.35) / 2, -L / 2 - 0.006, g); back.rotation.y = Math.PI;
  box(1.4, 0.3, 2.4, P('#d6d6d2', 0.5), 0, H + 0.1, -1.5, g);
  for (const s of [-1, 1]) for (const z of [-L / 2 + 2.0, L / 2 - 2.4]) wheel(g, s * 0.95, 0.48, z, 0.48, 0.3);
  if (moving) { for (const s of [-1, 1]) box(0.36, 0.2, 0.06, HEAD(), s * 0.72, 0.68, L / 2 + 0.02, g); }
  for (const s of [-1, 1]) { const m = box(0.06, 0.06, 0.5, P('#111', 0.5), s * 1.2, 2.3, L / 2 - 0.1, g); m.rotation.y = s * 0.3; box(0.05, 0.35, 0.2, P('#111', 0.4), s * 1.42, 2.05, L / 2 + 0.12, g); }
  return { obj: bake(g), w: W, len: L, h: H, kind: 'block', walkable: true };
}

/* ---------- street obstacles ---------- */
export function makeBin() {
  const g = new THREE.Group();
  const green = P('#2f6b3a', 0.55);
  rbox(1.25, 1.05, 0.95, 0.08, green, 0, 0.6, 0, g);
  const lid = new THREE.CylinderGeometry(0.5, 0.5, 1.28, 18, 1, false, 0, Math.PI); lid.rotateZ(Math.PI / 2); lid.rotateX(Math.PI / 2);
  mesh(lid, P('#27593a', 0.5), 0, 1.12, 0, g).scale.set(1, 1, 0.38);
  for (const s of [-1, 1]) for (const z of [-0.35, 0.35]) wheel(g, s * 0.5, 0.08, z, 0.08, 0.06);
  box(1.0, 0.18, 0.02, P('#f2f2f2', 0.7), 0, 0.7, 0.48, g);
  return { obj: bake(g), w: 1.25, len: 0.95, h: 1.25, kind: 'soft' };
}
export function makeCones() {
  const g = new THREE.Group();
  const or = P('#ff6a13', 0.55), wh = P('#f6f6f6', 0.5);
  for (const x of [-0.65, 0, 0.65]) {
    mesh(new THREE.ConeGeometry(0.2, 0.7, 16), or, x, 0.37, 0, g);
    mesh(new THREE.CylinderGeometry(0.115, 0.15, 0.12, 16), wh, x, 0.4, 0, g);
    box(0.44, 0.04, 0.44, P('#222', 0.8), x, 0.02, 0, g);
  }
  return { obj: bake(g), w: 1.9, len: 0.5, h: 0.72, kind: 'soft' };
}
export function makeBench() {
  const g = new THREE.Group();
  const wood = P('#8a5a32', 0.8), metal = P('#2d2f31', 0.5, 0.6);
  for (let i = 0; i < 3; i++) box(1.8, 0.05, 0.12, wood, 0, 0.46, -0.16 + i * 0.14, g);
  for (let i = 0; i < 2; i++) box(1.8, 0.11, 0.04, wood, 0, 0.65 + i * 0.16, -0.27, g);
  for (const s of [-1, 1]) { box(0.06, 0.46, 0.45, metal, s * 0.8, 0.23, 0, g); box(0.06, 0.45, 0.06, metal, s * 0.8, 0.65, -0.28, g); }
  return { obj: bake(g), w: 1.8, len: 0.55, h: 0.9, kind: 'soft' };
}
export function makeCart() {
  const g = new THREE.Group();
  const wire = TM('cartWire', () => new THREE.MeshStandardMaterial({ map: T.gridTex('#b9bec2'), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.3, metalness: 0.8 }));
  const metal = P('#b9bec2', 0.3, 0.8);
  const bw = 0.58, bl = 0.9, bh = 0.5, by = 0.75;
  for (const s of [-1, 1]) { const p = mesh(new THREE.PlaneGeometry(bl, bh), wire, s * bw / 2, by, 0, g); p.rotation.y = Math.PI / 2; }
  mesh(new THREE.PlaneGeometry(bw, bh), wire, 0, by, bl / 2, g); mesh(new THREE.PlaneGeometry(bw, bh), wire, 0, by, -bl / 2, g);
  const bot = mesh(new THREE.PlaneGeometry(bw, bl), wire, 0, by - bh / 2, 0, g); bot.rotation.x = Math.PI / 2;
  box(0.62, 0.03, 0.03, P('#d6202a', 0.5), 0, 1.05, -0.55, g);
  for (const s of [-1, 1]) { box(0.025, 0.3, 0.025, metal, s * 0.29, 0.92, -0.5, g); box(0.025, 0.55, 0.025, metal, s * 0.27, 0.3, 0.38, g); box(0.025, 0.55, 0.025, metal, s * 0.27, 0.3, -0.38, g); }
  for (const s of [-1, 1]) for (const z of [-0.38, 0.38]) wheel(g, s * 0.27, 0.06, z, 0.06, 0.04);
  // groceries: challah, bottles, bags
  mesh(new THREE.CapsuleGeometry(0.08, 0.28, 4, 10), P('#c9822e', 0.6), 0.05, 0.92, 0.1, g).rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.3, 10), P(['#2b6a2a', '#7a1a1a', '#e9e9e9'][i], 0.2), -0.15 + i * 0.08, 0.95, -0.2, g);
  rbox(0.25, 0.25, 0.2, 0.05, P('#f4f4f4', 0.8), -0.12, 0.88, 0.25, g);
  return { obj: bake(g), w: 0.7, len: 1.0, h: 1.1, kind: 'soft' };
}
export function makeBarrierLow() {
  const g = new THREE.Group();
  const stripe = TM('stripeMat', () => new THREE.MeshStandardMaterial({ map: T.stripeTex(), roughness: 0.55 }));
  const board = new THREE.BoxGeometry(2.05, 0.32, 0.06);
  mesh(board, stripe, 0, 0.8, 0, g); mesh(board, stripe, 0, 0.42, 0, g);
  const leg = P('#f0f0f0', 0.6);
  for (const s of [-1, 1]) { const a = box(0.07, 1.0, 0.07, leg, s * 0.9, 0.5, 0.12, g); a.rotation.x = 0.18; const b = box(0.07, 1.0, 0.07, leg, s * 0.9, 0.5, -0.12, g); b.rotation.x = -0.18; }
  mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.1, 12), AMBER(), 0.85, 1.02, 0, g);
  return { obj: bake(g), w: 2.05, len: 0.4, h: 1.0, kind: 'block' };
}
export function makeStreetBarrier() {
  const g = new THREE.Group();
  const rail = TM('railMat', () => new THREE.MeshStandardMaterial({ map: T.railTex('#9aa2a8', 16), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.35, metalness: 0.8 }));
  const metal = P('#9aa2a8', 0.35, 0.8);
  mesh(new THREE.PlaneGeometry(2.0, 0.85), rail, 0, 0.62, 0, g);
  box(2.05, 0.05, 0.05, metal, 0, 1.06, 0, g); box(2.05, 0.05, 0.05, metal, 0, 0.2, 0, g);
  for (const s of [-1, 1]) { box(0.05, 1.08, 0.05, metal, s * 1.0, 0.56, 0, g); box(0.06, 0.04, 0.6, metal, s * 0.95, 0.03, 0, g); }
  const sign = TM('policeSign', () => new THREE.MeshStandardMaterial({ map: T.textPanelTex(['מחסום', 'אין מעבר'], { w: 256, h: 128, bg: '#1c3f8a', fg: '#fff', border: '#fff' }), roughness: 0.5 }));
  mesh(new THREE.PlaneGeometry(0.7, 0.35), sign, 0, 0.62, 0.02, g);
  return { obj: bake(g), w: 2.05, len: 0.3, h: 1.1, kind: 'block' };
}
export function makeOverhead() {
  const g = new THREE.Group();
  const stripe = TM('stripeMatY', () => new THREE.MeshStandardMaterial({ map: T.stripeTex('#1a1a1a', '#f2c230', 8), roughness: 0.55 }));
  const sign = TM('workSign', () => new THREE.MeshStandardMaterial({ map: T.textPanelTex(['זהירות!', 'עבודות בכביש'], { w: 512, h: 160, bg: '#f2c230', fg: '#111', border: '#111' }), roughness: 0.5 }));
  const pole = P('#e4e4e0', 0.5, 0.2);
  for (const s of [-1, 1]) { box(0.1, 2.75, 0.1, pole, s * 1.02, 1.375, 0, g); box(0.5, 0.06, 0.5, P('#333', 0.7), s * 1.02, 0.03, 0, g); }
  mesh(new THREE.BoxGeometry(2.15, 0.4, 0.08), stripe, 0, 1.38, 0, g);
  mesh(new THREE.BoxGeometry(2.15, 0.6, 0.06), sign, 0, 2.12, 0, g);
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.07, 10, 8), AMBER(), s * 0.85, 1.65, 0.05, g);
  return { obj: bake(g), w: 2.15, len: 0.3, h: 2.8, kind: 'high', minY: 1.12 };
}
export function makeRoadworks() {
  const g = new THREE.Group();
  const fence = TM('fenceMat', () => new THREE.MeshStandardMaterial({ map: T.stripeTex('#ff6a13', '#fafafa', 4, false), roughness: 0.6 }));
  const L = 3.0;
  for (const s of [-1, 1]) { const p = box(0.06, 1.15, L, fence, s * 0.95, 0.68, 0, g); }
  box(1.9, 1.15, 0.06, fence, 0, 0.68, L / 2, g); box(1.9, 1.15, 0.06, fence, 0, 0.68, -L / 2, g);
  const dirt = new THREE.SphereGeometry(1.0, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2); mesh(dirt, P('#7a5a3a', 1), 0, 0, 0, g).scale.set(0.8, 0.7, 1.3);
  box(1.6, 0.04, 2.6, P('#2a2724', 1), 0, 0.02, 0, g);
  mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 6), P('#8a6a3a', 0.8), 0.3, 0.9, 0.2, g).rotation.z = 0.4;
  box(0.4, 0.2, 0.08, P('#9aa', 0.4, 0.8), 0.6, 1.62, 0.2, g);
  const sign = TM('workSign2', () => new THREE.MeshStandardMaterial({ map: T.textPanelTex(['עבודות', 'סלילה'], { w: 256, h: 256, bg: '#f2c230', fg: '#111', border: '#c8102e' }), roughness: 0.5 }));
  mesh(new THREE.PlaneGeometry(0.8, 0.8), sign, 0, 1.55, L / 2 + 0.05, g);
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.07, 10, 8), AMBER(), s * 0.9, 1.32, L / 2 + 0.04, g);
  return { obj: bake(g), w: 1.95, len: L, h: 1.3, kind: 'block' };
}
export function makeRamp(top = 3.0, len = 5.6) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0); shape.lineTo(len, 0); shape.lineTo(0, top); shape.lineTo(0, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.9, bevelEnabled: false });
  geo.rotateY(-Math.PI / 2); geo.translate(0.95, 0, -len / 2);
  // geo now: z from -len/2 (high end at z=-len/2) to +len/2 (low end)
  const mat = TM('rampMat', () => new THREE.MeshStandardMaterial({ map: T.stripeTex('#1a1a1a', '#f2c230', 10), roughness: 0.5, metalness: 0.3 }));
  const g = new THREE.Group();
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m);
  const metal = P('#6d7378', 0.4, 0.7);
  for (const s of [-1, 1]) box(0.06, 0.06, len * 1.05, metal, s * 0.95, top / 2 + 0.05, 0, g).rotation.x = Math.atan2(top, len);
  return { obj: bake(g), w: 1.9, len, h: top, kind: 'ramp' };
}

/* ---------- collectibles ---------- */
const BOOK_DIMS = { gemara: [0.5, 0.68, 0.15], mishnah: [0.44, 0.6, 0.12], siddur: [0.36, 0.5, 0.1], tehillim: [0.32, 0.44, 0.09] };
export function makeBookGeometry(type) {
  const [w, h, d] = BOOK_DIMS[type];
  const R = T.BOOK_REGIONS;
  const cov = 0.022;
  const parts = [];
  const add = (geo, x, y, z) => { geo.translate(x, y, z); parts.push(geo.index ? geo.toNonIndexed() : geo); };
  // page block
  add(boxFaceRegions(new THREE.BoxGeometry(w - 0.03, h - 0.035, d - cov * 2), [R.pages, R.pages, R.pages, R.pages, R.pages, R.pages]), -0.012, 0, 0);
  // front & back covers
  add(boxFaceRegions(new THREE.BoxGeometry(w, h, cov), [R.edge, R.edge, R.edge, R.edge, R.front, R.edge]), 0, 0, d / 2 - cov / 2);
  const back = boxFaceRegions(new THREE.BoxGeometry(w, h, cov), [R.edge, R.edge, R.edge, R.edge, R.edge, R.back]);
  add(back, 0, 0, -d / 2 + cov / 2);
  // spine on +x (Hebrew books bind on the right)
  add(boxFaceRegions(new THREE.BoxGeometry(cov, h, d), [R.spine, R.edge, R.edge, R.edge, R.edge, R.edge]), w / 2 - cov / 2, 0, 0);
  const merged = mergeAll(parts);
  return merged;
}
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
function mergeAll(parts) { const g = mergeGeometries(parts, false); g.computeBoundingSphere(); return g; }

export function makeBookMaterial(type) {
  const { map, mr } = T.bookTextures(type);
  return new THREE.MeshStandardMaterial({ map, roughnessMap: mr, metalnessMap: mr, roughness: 1, metalness: 1, emissive: '#2a1a00', emissiveIntensity: 0.25 });
}
export function makeTorah() {
  const g = new THREE.Group();
  const { map, mr } = T.torahMantleTex();
  const mantle = new THREE.MeshStandardMaterial({ map, roughnessMap: mr, metalnessMap: mr, roughness: 1, metalness: 1, emissive: '#200008', emissiveIntensity: 0.3 });
  const wood = P('#6b3e1e', 0.5), silver = P('#e6e8ea', 0.2, 1);
  const m = mesh(new THREE.CylinderGeometry(0.2, 0.21, 0.64, 28), mantle, 0, 0, 0, g); m.scale.z = 0.62;
  mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 28), P('#5a0a18', 0.6), 0, 0.33, 0, g).scale.z = 0.62;
  for (const s of [-1, 1]) {
    mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.25, 10), wood, s * 0.09, 0.45, 0, g);
    mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 10), wood, s * 0.09, -0.42, 0, g);
    mesh(new THREE.SphereGeometry(0.055, 14, 10), silver, s * 0.09, 0.6, 0, g).scale.y = 1.4;
    mesh(new THREE.ConeGeometry(0.03, 0.08, 10), silver, s * 0.09, 0.71, 0, g);
    mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 14), silver, s * 0.09, -0.34, 0, g);
  }
  // breastplate
  mesh(new THREE.BoxGeometry(0.16, 0.18, 0.012), silver, 0, 0.08, 0.135, g);
  return bakeSingle(g);
}
export function makeKeter() {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: '#ffcf4a', roughness: 0.18, metalness: 1, emissive: '#6a4200', emissiveIntensity: 0.5 });
  const ring = new THREE.CylinderGeometry(0.3, 0.26, 0.2, 32, 1, true);
  mesh(ring, gold, 0, 0, 0, g).material.side = THREE.DoubleSide;
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const sp = mesh(new THREE.ConeGeometry(0.05, 0.22, 8), gold, Math.cos(a) * 0.29, 0.2, Math.sin(a) * 0.29, g);
    mesh(new THREE.SphereGeometry(0.035, 10, 8), P(i % 2 ? '#e2203a' : '#2a6ae2', 0.1, 0.2), Math.cos(a) * 0.29, 0.33, Math.sin(a) * 0.29, g);
    mesh(new THREE.SphereGeometry(0.025, 8, 6), P('#ffffff', 0.05, 0.3), Math.cos(a + 0.4) * 0.3, 0.0, Math.sin(a + 0.4) * 0.3, g);
  }
  return bakeSingle(g);
}

/* ---------- street furniture (sidewalk decoration) ---------- */
export function makeLamp(city) {
  const g = new THREE.Group();
  const pole = P(city === 'jerusalem' ? '#2d3a32' : '#8d9296', 0.45, 0.6);
  mesh(new THREE.CylinderGeometry(0.06, 0.1, 6, 10), pole, 0, 3, 0, g);
  if (city === 'jerusalem') {
    box(0.04, 0.04, 0.8, pole, 0, 5.4, 0.35, g);
    mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.45, 6), P('#1d2622', 0.4, 0.6), 0, 5.2, 0.75, g);
    mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.3, 6), TM('lampGlassJ', () => new THREE.MeshStandardMaterial({ color: '#fff1c8', emissive: '#ffd890', emissiveIntensity: 0.6, roughness: 0.3 })), 0, 5.15, 0.75, g);
  } else {
    const arm = box(0.05, 0.05, 1.6, pole, 0, 5.9, 0.75, g); arm.rotation.x = -0.15;
    box(0.35, 0.1, 0.6, P('#5a5f63', 0.4, 0.6), 0, 5.95, 1.5, g);
    box(0.28, 0.02, 0.5, TM('lampGlass', () => new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff6dd', emissiveIntensity: 0.5 })), 0, 5.89, 1.5, g);
  }
  return bake(g);
}
export function makeTree(city, seed = 0) {
  const g = new THREE.Group();
  const r = Math.sin(seed * 12.9898) * 43758.5453 % 1;
  if (city === 'jerusalem' && Math.abs(r) < 0.5) {
    mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.2, 8), P('#5a4030', 0.9), 0, 0.6, 0, g);
    mesh(new THREE.SphereGeometry(0.7, 12, 10), P('#2f4a24', 0.95), 0, 3.2, 0, g).scale.set(0.7, 4, 0.7);
  } else {
    mesh(new THREE.CylinderGeometry(0.14, 0.2, 2.6, 8), P('#6b5643', 0.9), 0, 1.3, 0, g);
    const greens = city === 'jerusalem' ? ['#5d7a3a', '#4f6e34', '#6b8445'] : ['#3d6b2c', '#4a7a33', '#2f5d25'];
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2;
      mesh(new THREE.IcosahedronGeometry(0.9 + (i % 3) * 0.2, 1), P(greens[i % 3], 0.95), Math.cos(a) * 0.8, 3.2 + (i % 2) * 0.6, Math.sin(a) * 0.8, g);
    }
    mesh(new THREE.IcosahedronGeometry(1.1, 1), P(greens[0], 0.95), 0, 4.0, 0, g);
    mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.12, 16), P('#7a7570', 0.9), 0, 0.06, 0, g);
  }
  return bake(g);
}
export function makeBusStop(city) {
  const g = new THREE.Group();
  const metal = P('#5d666d', 0.4, 0.7);
  for (const z of [-1.6, 1.6]) for (const x of [-0.6, 0.6]) box(0.07, 2.5, 0.07, metal, x, 1.25, z, g);
  box(1.6, 0.08, 3.6, P('#d8dcdf', 0.4, 0.3), 0, 2.52, 0, g);
  const glass = TM('stopGlass', () => new THREE.MeshStandardMaterial({ color: '#a8c4d4', transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.2 }));
  const back = mesh(new THREE.PlaneGeometry(3.2, 1.8), glass, -0.62, 1.4, 0, g); back.rotation.y = Math.PI / 2; back.castShadow = false;
  box(0.4, 0.06, 3.0, P('#8a5a32', 0.7), -0.35, 0.5, 0, g);
  const sign = TM('stopSign' + city, () => new THREE.MeshStandardMaterial({ map: T.textPanelTex(['תחנה', city === 'jerusalem' ? 'קווים 1, 2, 40' : 'קווים 402, 1, 29'], { w: 256, h: 256, bg: '#f4f4f0', fg: '#0e3a78', border: '#0e3a78' }), roughness: 0.4 }));
  mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.1, 8), metal, 0.7, 1.55, 1.9, g);
  const s = mesh(new THREE.PlaneGeometry(0.6, 0.6), sign, 0.7, 2.8, 1.92, g);
  const ad = TM('stopAd' + city, () => new THREE.MeshStandardMaterial({ map: T.posterBoardTex(city === 'jerusalem' ? 21 : 22), roughness: 0.6 }));
  const adp = mesh(new THREE.PlaneGeometry(1.8, 1.1), ad, -0.6, 1.5, 0, g); adp.rotation.y = Math.PI / 2; adp.position.x = -0.58;
  return bake(g);
}
export function makeStreetSign(name) {
  const g = new THREE.Group();
  const metal = P('#8d9296', 0.45, 0.6);
  mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.8, 8), metal, 0, 1.4, 0, g);
  const m = TM('ss' + name, () => new THREE.MeshStandardMaterial({ map: T.streetSignTex(name), roughness: 0.4 }));
  const p = mesh(new THREE.BoxGeometry(0.03, 0.36, 0.95), [m, m, metal, metal, metal, metal], 0.04, 2.6, 0, g);
  return bake(g);
}
export function makePosterBoard(seed) {
  const g = new THREE.Group();
  const m = TM('pb' + seed, () => new THREE.MeshStandardMaterial({ map: T.posterBoardTex(seed), roughness: 0.75 }));
  box(0.15, 2.0, 4.0, P('#c9c2b0', 0.9), 0, 1.0, 0, g);
  const p = mesh(new THREE.PlaneGeometry(3.8, 1.85), m, 0.08, 1.0, 0, g); p.rotation.y = Math.PI / 2;
  return bake(g);
}
export function makeBollards() {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.8, 10), P('#5f6468', 0.5, 0.5), 0, 0.4, i * 1.4 - 2.1, g);
    mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 10), P('#d8d8d0', 0.4), 0, 0.72, i * 1.4 - 2.1, g);
  }
  return bake(g);
}
export function makeContainer() {
  const g = new THREE.Group();
  rbox(1.4, 1.2, 1.1, 0.06, P('#3f7a46', 0.55), 0, 0.65, 0, g);
  const lid = new THREE.CylinderGeometry(0.55, 0.55, 1.42, 16, 1, false, 0, Math.PI); lid.rotateZ(Math.PI / 2); lid.rotateX(Math.PI / 2);
  mesh(lid, P('#356a3c', 0.5), 0, 1.24, 0, g).scale.set(1, 1, 0.35);
  for (const s of [-1, 1]) for (const z of [-0.4, 0.4]) wheel(g, s * 0.55, 0.08, z, 0.08, 0.06);
  return bake(g);
}
export function makeTzedakaBox() {
  const g = new THREE.Group();
  mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 8), P('#5f6468', 0.5, 0.5), 0, 0.6, 0, g);
  const m = TM('tzedaka', () => new THREE.MeshStandardMaterial({ map: T.textPanelTex(['צדקה', 'תציל ממוות'], { w: 128, h: 160, bg: '#1d4f9c', fg: '#fff', border: '#f2c230' }), roughness: 0.4, metalness: 0.3 }));
  mesh(new THREE.BoxGeometry(0.28, 0.36, 0.2), [P('#1d4f9c', 0.4, 0.3), P('#1d4f9c', 0.4, 0.3), P('#1d4f9c', 0.4, 0.3), P('#1d4f9c', 0.4, 0.3), m, m], 0, 1.38, 0, g).rotation.y = Math.PI / 2;
  return bake(g);
}

/* ---------- military jail (capture cutscene) ---------- */
export function makeJail() {
  const g = new THREE.Group();
  const outer = P('#aaa396', 0.95), inner = P('#d6cdb6', 0.9), floor = P('#8d8a84', 0.9), dark = P('#5f5a52', 0.9);
  const metal = P('#34373c', 0.35, 0.8);
  box(5.6, 7, 0.35, outer, -5.2, 3.5, 0, g); box(5.6, 7, 0.35, outer, 5.2, 3.5, 0, g); box(4.8, 4.2, 0.35, outer, 0, 4.9, 0, g);
  box(16, 0.35, 0.55, dark, 0, 7.1, 0, g);
  for (let i = 0; i < 16; i++) mesh(new THREE.TorusGeometry(0.2, 0.012, 4, 12), metal, -7.5 + i, 7.5, 0, g);
  const signM = TM('jailSign', () => new THREE.MeshStandardMaterial({ map: T.textPanelTex(['כלא צבאי'], { w: 512, h: 128, bg: '#4f5536', fg: '#fff', border: '#e6e1c8' }), roughness: 0.6 }));
  mesh(new THREE.PlaneGeometry(3.2, 0.8), signM, 0, 3.55, 0.19, g);
  box(5.2, 0.06, 4.2, floor, 0, 0.03, -2.1, g);
  box(5.2, 3.2, 0.2, inner, 0, 1.6, -4.2, g);
  box(0.2, 3.2, 4.2, inner, -2.6, 1.6, -2.1, g); box(0.2, 3.2, 4.2, inner, 2.6, 1.6, -2.1, g);
  box(5.4, 0.2, 4.4, dark, 0, 3.0, -2.1, g);
  box(4.2, 0.08, 0.55, P('#6b4a2c', 0.8), 0, 0.46, -3.8, g);
  for (const s of [-1, 1]) box(0.1, 0.44, 0.5, dark, s * 1.9, 0.22, -3.8, g);
  const posterM = TM('jailPoster', () => new THREE.MeshStandardMaterial({ map: T.textPanelTex(['שיעור דף יומי', 'כל ערב 20:00'], { w: 512, h: 256, bg: '#f4f1e6', fg: '#1c2c44', border: '#1c2c44' }), roughness: 0.7 }));
  mesh(new THREE.PlaneGeometry(1.3, 0.65), posterM, -1.2, 1.9, -4.09, g);
  box(0.9, 0.5, 0.04, P('#9fc4e0', 0.2), 1.2, 2.3, -4.09, g);
  for (let i = 0; i < 4; i++) box(0.03, 0.5, 0.06, metal, 0.9 + i * 0.2, 2.3, -4.06, g);
  box(0.8, 0.06, 0.2, TM('jailLamp', () => new THREE.MeshStandardMaterial({ color: '#fffbe8', emissive: '#fff1c0', emissiveIntensity: 2 })), 0, 2.87, -2, g);
  box(0.4, 4.5, 9, outer, -4.3, 2.25, 4.5, g); box(0.4, 4.5, 9, outer, 4.3, 2.25, 4.5, g);
  box(8.2, 0.05, 9, P('#8b877e', 0.95), 0, 0.025, 4.5, g);
  const barGeo = new THREE.CylinderGeometry(0.028, 0.028, 2.8, 8);
  for (let x = -0.7; x <= 2.36; x += 0.22) mesh(barGeo, metal, x, 1.4, 0.05, g);
  for (const y of [0.15, 1.4, 2.7]) box(3.2, 0.05, 0.05, metal, 0.8, y, 0.05, g);
  const out = bake(g);
  const gate = new THREE.Group();
  for (let x = -2.35; x <= -0.84; x += 0.22) mesh(barGeo, metal, x, 1.4, 0.12, gate);
  for (const y of [0.15, 1.4, 2.7]) box(1.6, 0.05, 0.05, metal, -1.6, y, 0.12, gate);
  const gateB = bake(gate); out.add(gateB);
  const light = new THREE.PointLight('#ffe7b8', 5, 7, 1.5); light.position.set(0, 2.6, -2); out.add(light);
  return { obj: out, gate: gateB };
}
