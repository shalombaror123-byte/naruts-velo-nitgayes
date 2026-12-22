import * as THREE from 'three';
import { P, bake, boxUV, mesh, box, rng, pick } from './utils.js';
import * as T from './textures.js';
import { IMG, imgTex } from './assets.js';

/* Buildings: local front face at x=0 facing +X, body extends to -X. Centered on z. */
const matCache = new Map();
function nrm(key, rx, ry, k = 1) {
  const t = imgTex(key, { repeat: true, color: false }); if (!t) return {};
  t.repeat.set(rx, ry); return { normalMap: t, normalScale: new THREE.Vector2(k, k) };
}
function TM(key, make) { if (!matCache.has(key)) matCache.set(key, make()); return matCache.get(key); }
const sideMat = (city) => TM('side' + city, () => new THREE.MeshStandardMaterial({ map: T.sideWallTex(city), roughness: 0.9, ...nrm(city === 'jerusalem' ? 'stone_n' : 'plaster_n', 2, 2, 0.6) }));
const roofMat = () => TM('roof', () => new THREE.MeshStandardMaterial({ map: T.roofTex(), roughness: 0.95 }));
const signMat = (city) => TM('signs' + city, () => new THREE.MeshStandardMaterial({ map: T.signAtlas(city), roughness: 0.45, emissive: '#ffffff', emissiveMap: T.signAtlas(city), emissiveIntensity: 0.12 }));
const solarMat = () => TM('solar', () => new THREE.MeshStandardMaterial({ color: '#1c2a44', roughness: 0.15, metalness: 0.7 }));

function signBox(parent, city, idx, w, h, x, y, z) {
  const col = idx % 2, row = (idx >> 1) % 8;
  const u0 = col * 0.5, u1 = u0 + 0.5, v1 = 1 - row / 8, v0 = v1 - 1 / 8;
  const g = new THREE.BoxGeometry(0.14, h, w);
  const uv = g.attributes.uv;
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i;
    if (f === 0) uv.setXY(k, u0 + uv.getX(k) * (u1 - u0), v0 + uv.getY(k) * (v1 - v0));
    else uv.setXY(k, u0 + 0.002, v0 + 0.002);
  }
  return mesh(g, signMat(city), x, y, z, parent);
}

function solarHeaters(g, r, H, W, D) {
  const n = 2 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const z = -W / 2 + 1.5 + (i / Math.max(1, n - 1)) * (W - 3), x = -D * (0.3 + r() * 0.4);
    const p = box(1.0, 0.06, 1.9, solarMat(), x, H + 0.7, z, g); p.rotation.z = 0.55;
    const tank = new THREE.CylinderGeometry(0.28, 0.28, 1.6, 12); tank.rotateX(Math.PI / 2);
    mesh(tank, P('#f2f2ee', 0.4), x - 0.6, H + 1.15, z, g);
    for (const s of [-1, 1]) box(0.05, 0.9, 0.05, P('#888', 0.5, 0.6), x - 0.6, H + 0.45, z + s * 0.7, g);
  }
  if (r() < 0.6) { mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.5, 5), P('#777', 0.5, 0.6), -D * 0.5, H + 1.25, -W * 0.3, g); box(1.2, 0.03, 0.03, P('#777', 0.5, 0.6), -D * 0.5, H + 2.2, -W * 0.3, g); }
}
function parapet(g, H, W, D, mat) {
  box(0.25, 0.7, W, mat, -0.12, H + 0.35, 0, g);
  box(0.25, 0.7, W, mat, -D + 0.12, H + 0.35, 0, g);
  box(D, 0.7, 0.25, mat, -D / 2, H + 0.35, W / 2 - 0.12, g);
  box(D, 0.7, 0.25, mat, -D / 2, H + 0.35, -W / 2 + 0.12, g);
  const rf = new THREE.PlaneGeometry(D, W); rf.rotateX(-Math.PI / 2); rf.rotateY(0);
  mesh(rf, roofMat(), -D / 2, H + 0.02, 0, g);
}
function laundry(g, r, x, y, z, w) {
  box(0.02, 0.02, w, P('#ddd', 0.6), x, y, z, g);
  let zz = z - w / 2 + 0.2;
  while (zz < z + w / 2 - 0.3) {
    const cw = 0.3 + r() * 0.5;
    const col = pick(r, ['#ffffff', '#f4f4f0', '#1d2a48', '#2a2a2a', '#7a1a2a', '#8fb7d9', '#e8d8b0']);
    box(0.02, 0.4 + r() * 0.5, cw, P(col, 0.9), x, y - 0.35, zz + cw / 2, g);
    zz += cw + 0.08;
  }
}

export function bneiBrakBuilding(seed, W) {
  const r = rng(seed);
  const floors = 4 + Math.floor(r() * 4), fh = 2.9, H = floors * fh, D = 10;
  const g = new THREE.Group();
  const bodyGeo = boxUV(new THREE.BoxGeometry(D, H, W), D, H, W, 6, 6);
  mesh(bodyGeo, sideMat('bneiBrak'), -D / 2, H / 2, 0, g);
  const color = pick(r, ['#ebe6da', '#e7dcc2', '#dcd8cf', '#ece0b8', '#e8d6c6', '#d7dbd6']);
  const facade = new THREE.MeshStandardMaterial({ map: T.plasterFacade(seed, W, floors, fh, { color }), roughness: 0.88, ...nrm('plaster_n', W / 2.5, H / 2.5, 0.6) });
  const fp = mesh(new THREE.PlaneGeometry(W, H), facade, 0.02, H / 2, 0, g); fp.rotation.y = Math.PI / 2;
  const plaster = P(color, 0.85);
  parapet(g, H, W, D, plaster);
  const bays = Math.max(2, Math.round(W / 3.3)), bw = W / bays;
  const railM = TM('railBB', () => new THREE.MeshStandardMaterial({ map: T.railTex('#d9d9d4', 14), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.4, metalness: 0.5 }));
  const glassRail = r() < 0.5;
  for (let f = 1; f < floors; f++) {
    for (let b = 0; b < bays; b++) {
      const z = -W / 2 + bw * (b + 0.5);
      const y = f * fh;
      if ((b + f) % 2 === 0 && r() < 0.85) { // staggered "sukkah" balconies
        const bd = 1.3, bwid = bw * 0.86;
        box(bd, 0.16, bwid, plaster, bd / 2, y, z, g);
        if (glassRail) {
          box(0.08, 0.9, bwid, plaster, bd - 0.04, y + 0.53, z, g);
          for (const s of [-1, 1]) box(bd, 0.9, 0.08, plaster, bd / 2, y + 0.53, z + s * (bwid / 2 - 0.04), g);
        } else {
          const rp = mesh(new THREE.PlaneGeometry(bwid, 0.95), railM, bd, y + 0.55, z, g); rp.rotation.y = Math.PI / 2;
          box(0.06, 0.06, bwid, P('#d9d9d4', 0.4, 0.5), bd, y + 1.03, z, g);
        }
        if (r() < 0.35) laundry(g, r, bd + 0.15, y + 1.9, z, bwid * 0.9);
        if (r() < 0.25) { // sukkah frame / plants
          for (let k = 0; k < 3; k++) mesh(new THREE.SphereGeometry(0.22, 8, 6), P(pick(r, ['#3d6b2c', '#5a8a3a', '#b8326a']), 0.9), bd - 0.3, y + 0.4, z - bwid / 3 + k * bwid / 3, g);
        }
      } else if (r() < 0.55) { // AC unit
        const ac = box(0.32, 0.55, 0.8, P('#efefea', 0.5), 0.17, y + 0.35, z + bw * 0.25, g);
        box(0.02, 0.4, 0.4, P('#555', 0.6), 0.34, y + 0.35, z + bw * 0.2, g);
      }
    }
  }
  // ground floor shop
  const sIdx = Math.floor(r() * 16);
  signBox(g, 'bneiBrak', sIdx, Math.min(W * 0.8, 7.5), 0.85, 0.12, fh * 0.86, 0, g);
  if (r() < 0.6) {
    const aw = box(1.3, 0.06, W * 0.85, P(pick(r, ['#b3121f', '#1d4f9c', '#1b6b3a', '#e86a1c']), 0.8), 0.65, fh * 0.68, 0, g);
    aw.rotation.z = -0.3;
  }
  if (r() < 0.4) { const pb = T.posterBoardTex(seed % 5); const m = TM('pbm' + (seed % 5), () => new THREE.MeshStandardMaterial({ map: pb, roughness: 0.8 })); const pp = mesh(new THREE.PlaneGeometry(3, 1.4), m, 0.05, 1.3, W / 2 - 1.8, g); pp.rotation.y = Math.PI / 2; }
  solarHeaters(g, r, H, W, D);
  return { obj: bake(g), W, H };
}

export function jerusalemBuilding(seed, W) {
  const r = rng(seed);
  const floors = 3 + Math.floor(r() * 3), fh = 3.1, H = floors * fh, D = 10;
  const g = new THREE.Group();
  mesh(boxUV(new THREE.BoxGeometry(D, H, W), D, H, W, 6, 6), sideMat('jerusalem'), -D / 2, H / 2, 0, g);
  const facade = new THREE.MeshStandardMaterial({ map: T.stoneFacade(seed, W, floors, fh), roughness: 0.92, ...nrm('stone_n', W / 3, H / 3, 0.8) });
  const fp = mesh(new THREE.PlaneGeometry(W, H), facade, 0.02, H / 2, 0, g); fp.rotation.y = Math.PI / 2;
  const stone = TM('stoneMat', () => new THREE.MeshStandardMaterial({ map: T.stoneTex(), roughness: 0.9 }));
  // cornice
  box(0.35, 0.3, W + 0.2, P('#e3d2ae', 0.85), 0.1, H - 0.1, 0, g);
  for (let f = 1; f < floors; f++) box(0.18, 0.12, W, P('#dcc7a0', 0.85), 0.06, f * fh, 0, g);
  const railM = TM('railJ', () => new THREE.MeshStandardMaterial({ map: T.railTex('#2f5a40', 10), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.4 }));
  const bays = Math.max(2, Math.round(W / 3.2)), bw = W / bays;
  for (let f = 1; f < floors; f++) for (let b = 0; b < bays; b++) {
    if (r() < 0.35) {
      const z = -W / 2 + bw * (b + 0.5), y = f * fh, bd = 0.8, bwid = bw * 0.7;
      box(bd, 0.14, bwid, P('#d9c5a0', 0.85), bd / 2, y, z, g);
      for (let k = 0; k < 3; k++) box(0.3, 0.25, 0.12, P('#cdb48c', 0.9), 0.15, y - 0.18, z - bwid / 3 + k * bwid / 3, g);
      const rp = mesh(new THREE.PlaneGeometry(bwid, 0.9), railM, bd, y + 0.52, z, g); rp.rotation.y = Math.PI / 2;
      box(0.05, 0.05, bwid, P('#2f5a40', 0.5, 0.4), bd, y + 0.98, z, g);
      if (r() < 0.3) laundry(g, r, bd + 0.1, y + 1.9, z, bwid);
      if (r() < 0.4) for (let k = 0; k < 2; k++) mesh(new THREE.SphereGeometry(0.25, 8, 6), P(pick(r, ['#3d6b2c', '#b8326a', '#d9682a']), 0.9), bd - 0.3, y + 0.35, z - bwid / 4 + k * bwid / 2, g);
    }
  }
  signBox(g, 'jerusalem', Math.floor(r() * 16), Math.min(W * 0.75, 7), 0.75, 0.1, fh * 0.32 + 0.2, 0, g);
  if (r() < 0.45) {
    // red tiled roof (old Jerusalem style)
    const roof = new THREE.CylinderGeometry(D * 0.62, D * 0.62, W + 0.4, 3, 1); roof.rotateX(Math.PI / 2); roof.rotateZ(Math.PI / 2);
    const rm = TM('tileRoof', () => new THREE.MeshStandardMaterial({ map: T.tileRoofTex(), roughness: 0.8 }));
    const rmesh = mesh(roof, rm, -D / 2, H + D * 0.31 * 0.5, 0, g); rmesh.scale.set(0.55, 1, 1);
  } else {
    parapet(g, H, W, D, stone);
    solarHeaters(g, r, H, W, D);
  }
  return { obj: bake(g), W, H };
}

/** Building whose street face is a rectified photo of a real Mea Shearim facade (Wikimedia Commons, CC BY 2.5). */
export function photoBuilding(key, W, seed, groundH = 0, tileRoof = false) {
  const img = IMG[key]; if (!img) return null;
  const ph = W * img.height / img.width, H = groundH + ph, D = 10;
  const g = new THREE.Group();
  mesh(boxUV(new THREE.BoxGeometry(D, H, W), D, H, W, 6, 6), sideMat('jerusalem'), -D / 2, H / 2, 0, g);
  const pm = TM('photo' + key, () => new THREE.MeshStandardMaterial({ map: imgTex(key), roughness: 0.9, ...nrm('stone_n', W / 3, ph / 3, 0.35) }));
  const fp = mesh(new THREE.PlaneGeometry(W, ph), pm, 0.02, groundH + ph / 2, 0, g); fp.rotation.y = Math.PI / 2;
  if (groundH > 0) {
    const gm = new THREE.MeshStandardMaterial({ map: T.stoneFacade(seed, W, 1, groundH), roughness: 0.92, ...nrm('stone_n', W / 3, groundH / 3, 0.8) });
    const gp = mesh(new THREE.PlaneGeometry(W, groundH), gm, 0.02, groundH / 2, 0, g); gp.rotation.y = Math.PI / 2;
    box(0.18, 0.14, W, P('#dcc7a0', 0.85), 0.06, groundH, 0, g);
    signBox(g, 'jerusalem', seed % 16, Math.min(W * 0.75, 7), 0.75, 0.1, groundH * 0.32 + 0.2, 0, g);
  }
  if (tileRoof) {
    const roof = new THREE.CylinderGeometry(D * 0.62, D * 0.62, W + 0.4, 3, 1); roof.rotateX(Math.PI / 2); roof.rotateZ(Math.PI / 2);
    const rm = TM('tileRoof', () => new THREE.MeshStandardMaterial({ map: T.tileRoofTex(), roughness: 0.8 }));
    const rmesh = mesh(roof, rm, -D / 2, H + D * 0.31 * 0.5, 0, g); rmesh.scale.set(0.55, 1, 1);
  } else {
    parapet(g, H, W, D, TM('stoneMat', () => new THREE.MeshStandardMaterial({ map: T.stoneTex(), roughness: 0.9 })));
    solarHeaters(g, rng(seed), H, W, D);
  }
  return { obj: bake(g), W, H };
}

export function synagogue(city, seed) {
  const r = rng(seed);
  const W = 14, H = 11, D = 12;
  const g = new THREE.Group();
  const wallM = city === 'jerusalem' ? TM('stoneMat', () => new THREE.MeshStandardMaterial({ map: T.stoneTex(), roughness: 0.9 })) : P('#eae4d4', 0.85);
  mesh(boxUV(new THREE.BoxGeometry(D, H, W), D, H, W, 4, 4), wallM, -D / 2, H / 2, 0, g);
  // big arched windows
  const glass = TM('synGlass', () => new THREE.MeshStandardMaterial({ color: '#4a6c8a', roughness: 0.1, metalness: 0.5, emissive: '#1a2a3a', emissiveIntensity: 0.3 }));
  for (let i = 0; i < 3; i++) {
    const z = -4 + i * 4;
    box(0.1, 4.2, 1.6, glass, 0.02, 6.2, z, g);
    const arch = new THREE.CylinderGeometry(0.8, 0.8, 0.1, 16, 1, false, 0, Math.PI); arch.rotateZ(Math.PI / 2); arch.rotateY(0);
    mesh(arch, glass, 0.02, 8.3, z, g).rotation.x = -Math.PI / 2;
    box(0.2, 0.25, 2.0, P('#d9cba8', 0.8), 0.08, 4.0, z, g);
  }
  // star of David medallion
  const starShape = (rad) => { const s = new THREE.Shape(); for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3 + Math.PI / 2; const fn = k ? 'lineTo' : 'moveTo'; s[fn](Math.cos(a) * rad, Math.sin(a) * rad); } return s; };
  const sg = new THREE.ShapeGeometry([starShape(0.9)]); const sg2 = new THREE.ShapeGeometry([starShape(0.9)]); sg2.rotateZ(Math.PI);
  for (const geo of [sg, sg2]) { geo.rotateY(Math.PI / 2); mesh(geo, P('#2a5aa8', 0.4, 0.3, { side: THREE.DoubleSide }), 0.06, 9.9, 0, g); }
  const sign = TM('synSign' + city, () => new THREE.MeshStandardMaterial({ map: T.textPanelTex([city === 'jerusalem' ? 'בית הכנסת הגדול' : 'בית כנסת ובית מדרש', 'זכרון מאיר'], { w: 1024, h: 200, bg: '#1d2a48', fg: '#f2d27a', border: '#f2d27a' }), roughness: 0.4 }));
  const sp = mesh(new THREE.PlaneGeometry(9, 1.6), sign, 0.08, 2.9, 0, g); sp.rotation.y = Math.PI / 2;
  // doors
  box(0.12, 2.4, 2.2, P('#5a3a20', 0.6), 0.04, 1.2, 0, g);
  // steps
  for (let i = 0; i < 3; i++) box(0.5, 0.15, 4, P('#cfc6b4', 0.9), 0.25 + i * 0.4, 0.075 + i * 0.0, 0, g).position.y = 0.075 * (3 - i);
  box(0.4, 1.2, W + 0.2, wallM, 0.1, H + 0.6, 0, g);
  return { obj: bake(g), W, H };
}

export function yeshivaStart(city) {
  // Facade spans the full street at the start; front faces -Z. Doorway opening at x in [-1.5, 1.5].
  const g = new THREE.Group();
  const wallM = city === 'jerusalem' ? TM('stoneMat', () => new THREE.MeshStandardMaterial({ map: T.stoneTex(), roughness: 0.9 })) : P('#e8e1cf', 0.85);
  const H = 9, Wd = 40, D = 8;
  // left & right of doorway
  mesh(boxUV(new THREE.BoxGeometry(Wd / 2 - 1.5, H, 0.6), Wd / 2 - 1.5, H, 0.6, 4, 4), wallM, -(Wd / 4 + 0.75), H / 2, 0, g);
  mesh(boxUV(new THREE.BoxGeometry(Wd / 2 - 1.5, H, 0.6), Wd / 2 - 1.5, H, 0.6, 4, 4), wallM, (Wd / 4 + 0.75), H / 2, 0, g);
  mesh(boxUV(new THREE.BoxGeometry(3.4, H - 3.3, 0.56), 3.4, H - 3.3, 0.56, 4, 4), wallM, 0, 3.3 + (H - 3.3) / 2, 0, g);
  // interior room
  const shelf = TM('shelf', () => new THREE.MeshStandardMaterial({ map: T.shelfTex(), roughness: 0.8 }));
  const inner = P('#c9a876', 0.9);
  mesh(new THREE.BoxGeometry(10, 0.1, D), P('#6b4a2e', 0.7), 0, 0.02, D / 2 + 0.3, g);
  const back = mesh(new THREE.PlaneGeometry(10, 3.6), shelf, 0, 1.8, D + 0.25, g); back.rotation.y = Math.PI;
  for (const s of [-1, 1]) { const w = mesh(new THREE.PlaneGeometry(D, 3.6), shelf, s * 5, 1.8, D / 2 + 0.3, g); w.rotation.y = -s * Math.PI / 2; }
  mesh(new THREE.BoxGeometry(10, 0.1, D), inner, 0, 3.6, D / 2 + 0.3, g);
  // lamps inside
  for (let i = 0; i < 3; i++) {
    const z = 3.2 + i * 2.0;
    mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.4, 4), P('#222', 0.5), 0, 3.35, z, g);
    mesh(new THREE.CylinderGeometry(0.06, 0.28, 0.16, 16, 1, true), P('#2b2b2b', 0.5, 0.4, { side: THREE.DoubleSide }), 0, 3.1, z, g);
    mesh(new THREE.SphereGeometry(0.08, 10, 8), TM('warmLamp', () => new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffd79a', emissiveIntensity: 2 })), 0, 3.02, z, g);
  }
  // tables with books
  for (const x of [-3, 3]) for (const z of [2.5, 5]) { box(1.6, 0.06, 0.9, P('#7a5232', 0.6), x, 0.78, z, g); for (const sx of [-0.6, 0.6]) box(0.06, 0.78, 0.06, P('#5a3a20', 0.6), x + sx, 0.39, z, g); box(0.4, 0.06, 0.3, P('#5e2a14', 0.6), x + 0.3, 0.84, z, g); }
  // shtender for the bochur
  box(0.5, 0.04, 0.4, P('#6b4426', 0.6), 0, 1.05, 2.2, g).rotation.x = 0.35;
  box(0.08, 1.0, 0.08, P('#5a3a20', 0.6), 0, 0.5, 2.3, g);
  box(0.45, 0.04, 0.35, P('#5e2a14', 0.6), 0, 1.1, 2.18, g).rotation.x = 0.35;
  box(0.9, 0.45, 0.4, P('#6b4426', 0.6), 0, 0.22, 3.0, g);
  // sign
  const sign = TM('yeshivaSign' + city, () => new THREE.MeshStandardMaterial({ map: T.textPanelTex(['ישיבת תפארת בחורים', 'בית המדרש'], { w: 1024, h: 220, bg: '#1d2a48', fg: '#f2d27a', border: '#f2d27a' }), roughness: 0.4 }));
  const sp = mesh(new THREE.PlaneGeometry(8, 1.7), sign, 0, 4.6, -0.32, g); sp.rotation.y = Math.PI;
  // door frame
  box(3.4, 0.3, 0.8, P('#cbbd9a', 0.8), 0, 3.4, -0.05, g);
  for (const s of [-1, 1]) box(0.25, 3.3, 0.8, P('#cbbd9a', 0.8), s * 1.6, 1.65, -0.05, g);
  // windows on facade
  const win = TM('yWin', () => new THREE.MeshStandardMaterial({ color: '#7d9db4', roughness: 0.08, metalness: 0.6, emissive: '#1c2a36', emissiveIntensity: 0.4 }));
  const frameM = P(city === 'jerusalem' ? '#efe3c6' : '#f7f3e8', 0.7), barM = P('#f4f1ea', 0.5);
  const shutterM = P(city === 'jerusalem' ? '#2f5a7a' : '#3a6b52', 0.7);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) for (let f = 0; f < 2; f++) {
    const x = s * (4 + i * 4), y = 2 + f * 3.6;
    box(1.5, 1.9, 0.12, frameM, x, y, -0.33, g);
    box(1.2, 1.6, 0.1, win, x, y, -0.36, g);
    box(0.06, 1.6, 0.04, barM, x, y, -0.42, g); box(1.2, 0.06, 0.04, barM, x, y + 0.25, -0.42, g);
    box(1.75, 0.12, 0.3, frameM, x, y - 0.98, -0.42, g);
    if (city === 'jerusalem') { const a = mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.12, 20, 1, false, -Math.PI / 2, Math.PI), frameM, x, y + 0.95, -0.33, g); a.rotation.x = Math.PI / 2; }
    for (const k of [-1, 1]) box(0.55, 1.6, 0.05, shutterM, x + k * 0.92, y, -0.4, g);
  }
  // cornice and plinth
  box(Wd, 0.35, 0.5, frameM, 0, H - 0.2, -0.4, g);
  box(Wd, 0.6, 0.15, P(city === 'jerusalem' ? '#b8a27c' : '#b9b2a2', 0.9), 0, 0.3, -0.36, g);
  return bake(g);
}
