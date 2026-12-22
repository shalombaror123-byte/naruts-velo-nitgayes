import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { P, damp, clamp, bake, makeCanvas, canvasTex, shade } from './utils.js';
import { hairTex, furTex, textPanelTex } from './textures.js';

/* Character model faces +Z in local space. The game rotates the root to face the run direction (-Z). */

const matCache = new Map();
function M(color, rough = 0.75, metal = 0, extra = {}) {
  const key = color + rough + metal + JSON.stringify(Object.keys(extra));
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }));
  return matCache.get(key);
}
function hairMat(color) {
  const key = 'hair' + color;
  if (!matCache.has(key)) { const t = hairTex().clone(); t.needsUpdate = true; matCache.set(key, new THREE.MeshStandardMaterial({ color, map: hairTex(), roughness: 0.9 })); }
  return matCache.get(key);
}
function furMat(color) {
  const key = 'fur' + color;
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, map: furTex(), roughness: 1, bumpMap: furTex(), bumpScale: 2 }));
  return matCache.get(key);
}
/* Painted face skin: cheeks, lips, eye sockets, pores. Mapped on the head sphere (face centre at u=0.25). */
function faceMat(skin, look) {
  const key = 'face' + skin + (look.beard && look.beard !== 'none' ? 'b' : '') + (look.skirt || look.scarf || look.wig ? 'f' : '');
  if (matCache.has(key)) return matCache.get(key);
  const [c, x] = makeCanvas(512, 256);
  x.fillStyle = skin; x.fillRect(0, 0, 512, 256);
  const blob = (cx, cy, rx, ry, col, a) => {
    for (const ox of [0, 512]) {
      const g = x.createRadialGradient(cx + ox, cy, 0, cx + ox, cy, rx);
      g.addColorStop(0, col.replace('A', a)); g.addColorStop(1, col.replace('A', 0));
      x.save(); x.translate(cx + ox, cy); x.scale(1, ry / rx); x.translate(-cx - ox, -cy);
      x.fillStyle = g; x.fillRect(cx + ox - rx, cy - rx, rx * 2, rx * 2); x.restore();
    }
  };
  const fem = key.endsWith('f');
  // back of head & sides slightly darker, forehead highlight
  for (let i = 0; i < 512; i++) { const d = Math.min(Math.abs(i - 128), 512 - Math.abs(i - 128)) / 256; x.fillStyle = `rgba(70,35,20,${d * 0.1})`; x.fillRect(i, 0, 1, 256); }
  blob(128, 92, 34, 16, 'rgba(255,240,225,A)', 0.22);
  // eye sockets
  for (const s of [-1, 1]) { blob(128 + s * 19, 116, 14, 8, 'rgba(90,45,35,A)', 0.22); blob(128 + s * 19, 126, 12, 5, 'rgba(110,50,60,A)', 0.12); }
  // nose bridge shadow & tip warmth
  blob(128, 130, 6, 14, 'rgba(120,60,40,A)', 0.12);
  blob(128, 140, 8, 6, 'rgba(200,80,70,A)', 0.14);
  // cheeks
  for (const s of [-1, 1]) blob(128 + s * 42, 142, 22, 16, 'rgba(215,90,80,A)', fem ? 0.3 : 0.2);
  // lips & chin
  x.fillStyle = shade(skin, -0.28); x.globalAlpha = 0.85; x.beginPath(); x.ellipse(128, 157, 15, 4.5, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = fem ? '#b0545a' : shade(skin, -0.2); x.globalAlpha = fem ? 0.7 : 0.5; x.beginPath(); x.ellipse(128, 160, 13, 4, 0, 0, Math.PI); x.fill(); x.globalAlpha = 1;
  blob(128, 172, 18, 8, 'rgba(255,235,220,A)', 0.12);
  if (key.includes('b')) blob(128, 176, 70, 26, 'rgba(40,25,15,A)', 0.18);
  // pores / freckles
  for (let i = 0; i < 2500; i++) { x.fillStyle = Math.random() < 0.5 ? 'rgba(90,40,30,0.06)' : 'rgba(255,255,255,0.05)'; x.fillRect(Math.random() * 512, Math.random() * 256, 1.5, 1.5); }
  const m = new THREE.MeshStandardMaterial({ map: canvasTex(c), roughness: 0.58 });
  matCache.set(key, m); return m;
}
function add(parent, geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  m.castShadow = true; m.receiveShadow = false;
  parent.add(m); return m;
}
const G = {
  sphere: (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h),
  cap: (r, len, seg = 12) => new THREE.CapsuleGeometry(r, len, 4, seg),
  cyl: (rt, rb, h, seg = 16, open = false, ts = 0, tl = Math.PI * 2) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open, ts, tl),
};
function limb(r, len, seg = 12) { const g = G.cap(r, len, seg); g.translate(0, -len / 2 - r * 0.3, 0); return g; }
function pivot(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }

function helix(len, turns, radius, side) {
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const a = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(side * (radius * Math.cos(a)), -len * t, radius * Math.sin(a) * 0.8));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.0115, 6, false);
}

function buildHat(head, look) {
  const hm = M(look.hatColor || '#111', 0.62);
  const band = M('#050505', 0.35);
  const g = new THREE.Group(); g.position.set(0, 0.185, -0.005); head.add(g);
  const brim = (r, up = 0.018) => new THREE.LatheGeometry([new THREE.Vector2(0.1, 0.008), new THREE.Vector2(r * 0.85, 0.008), new THREE.Vector2(r, up), new THREE.Vector2(r - 0.008, up - 0.012), new THREE.Vector2(r * 0.85, -0.004), new THREE.Vector2(0.1, -0.006)], 32);
  switch (look.hat) {
    case 'fedora': case 'fedoraNarrow': case 'rabbi': {
      const tall = look.hat === 'rabbi' ? 0.035 : 0;
      add(g, new THREE.LatheGeometry([new THREE.Vector2(0, 0.105 + tall), new THREE.Vector2(0.05, 0.128 + tall), new THREE.Vector2(0.092, 0.122 + tall), new THREE.Vector2(0.106, 0.08), new THREE.Vector2(0.113, 0.0)], 28), hm);
      add(g, G.cyl(0.1135, 0.1145, 0.032, 28, true), band, 0, 0.018, 0);
      add(g, brim(look.hat === 'fedoraNarrow' ? 0.185 : look.hat === 'rabbi' ? 0.225 : 0.205, look.hat === 'rabbi' ? 0.01 : 0.022), hm);
      g.rotation.x = -0.06;
      break;
    }
    case 'hasidic': {
      add(g, new THREE.LatheGeometry([new THREE.Vector2(0, 0.17), new THREE.Vector2(0.06, 0.166), new THREE.Vector2(0.1, 0.135), new THREE.Vector2(0.112, 0.06), new THREE.Vector2(0.114, 0)], 28), hm);
      add(g, G.cyl(0.115, 0.116, 0.03, 28, true), band, 0, 0.016, 0);
      add(g, brim(look.hatBrim || 0.21, 0.008), hm);
      break;
    }
    case 'shtreimel': {
      add(g, new THREE.LatheGeometry([new THREE.Vector2(0, 0.1), new THREE.Vector2(0.09, 0.098), new THREE.Vector2(0.105, 0.05), new THREE.Vector2(0.105, 0)], 24), M('#0a0a0a', 0.5));
      add(g, new THREE.LatheGeometry([new THREE.Vector2(0.1, -0.01), new THREE.Vector2(0.17, -0.005), new THREE.Vector2(0.215, 0.03), new THREE.Vector2(0.21, 0.075), new THREE.Vector2(0.16, 0.098), new THREE.Vector2(0.104, 0.09)], 36), furMat('#5c3a1e'));
      for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; add(g, G.sphere(0.034, 8, 6), furMat('#5c3a1e'), Math.cos(a) * 0.19, 0.04 + (i % 2) * 0.012, Math.sin(a) * 0.19, 1, 0.85, 1); }
      g.position.y = 0.17;
      break;
    }
    case 'spodik': {
      add(g, new THREE.LatheGeometry([new THREE.Vector2(0.1, -0.01), new THREE.Vector2(0.135, 0.0), new THREE.Vector2(0.142, 0.12), new THREE.Vector2(0.138, 0.23), new THREE.Vector2(0.12, 0.25), new THREE.Vector2(0, 0.252)], 30), furMat('#1e140c'));
      g.position.y = 0.16;
      break;
    }
    case 'kippah': {
      add(g, new THREE.SphereGeometry(0.1, 20, 8, 0, Math.PI * 2, 0, Math.PI * 0.32), M('#111', 0.8), 0, -0.07, -0.02);
      break;
    }
    case 'cap': case 'policeCap': {
      if (look.hat === 'policeCap') g.position.y += 0.018;
      add(g, new THREE.SphereGeometry(0.116, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), hm, 0, -0.06, 0, 1, 0.75, 1.05);
      const visor = add(g, new THREE.CylinderGeometry(0.11, 0.11, 0.012, 20, 1, false, -Math.PI / 2.4, Math.PI / 1.2), hm, 0, -0.055, 0.05);
      visor.scale.set(1, 1, 1.15);
      if (look.hat === 'policeCap') add(g, G.cyl(0.022, 0.022, 0.006, 14), M('#d8b44a', 0.3, 0.85), 0, -0.02, 0.112).rotation.x = Math.PI / 2 - 0.35;
      break;
    }
    case 'beret': {
      const bm = M(look.hatColor, 0.95);
      add(g, G.sphere(0.125, 22, 12), bm, -0.018, 0.012, -0.005, 1.04, 0.4, 1.0).rotation.z = 0.2;
      add(g, G.cyl(0.088, 0.09, 0.022, 24, true), M('#15150f', 0.7), 0, -0.018, 0);
      add(g, G.cyl(0.017, 0.017, 0.006, 12), M('#c9a54a', 0.35, 0.8), 0.05, 0.0, 0.11).rotation.x = Math.PI / 2 - 0.25;
      break;
    }
    default: break;
  }
  return g;
}

function buildHead(neck, look) {
  const skin = M(look.skin, 0.62);
  const head = pivot(neck, 0, 0.06, 0);
  add(head, G.sphere(0.105, 28, 20), faceMat(look.skin, look), 0, 0.105, 0, 0.9, 1.06, 0.98);
  // cheekbones & brow ridge give the face real volume
  for (const s of [-1, 1]) add(head, G.sphere(0.03, 10, 8), skin, s * 0.052, 0.097, 0.066, 1, 0.75, 0.8);
  add(head, G.cap(0.012, 0.07, 6), skin, 0, 0.138, 0.084, 1, 1, 0.8).rotation.z = Math.PI / 2;
  // jaw
  add(head, G.sphere(0.08, 18, 12), skin, 0, 0.06, 0.018, 0.95, 0.9, 1);
  // ears
  for (const s of [-1, 1]) add(head, G.sphere(0.026, 10, 8), skin, s * 0.094, 0.105, -0.005, 0.45, 1, 0.8);
  // eyes
  const white = M('#f4f2ee', 0.3), pupil = M(look.eyes || '#2a1a10', 0.25);
  for (const s of [-1, 1]) {
    add(head, G.sphere(0.0155, 12, 10), white, s * 0.034, 0.122, 0.083);
    add(head, G.sphere(0.0095, 12, 8), pupil, s * 0.034, 0.122, 0.0915);
    add(head, G.sphere(0.0048, 8, 6), M('#050505', 0.2), s * 0.034, 0.122, 0.0985);
    const lid = add(head, new THREE.SphereGeometry(0.0172, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.42), skin, s * 0.034, 0.1225, 0.0835); lid.rotation.x = 0.75;
    const low = add(head, new THREE.SphereGeometry(0.0166, 12, 4, 0, Math.PI * 2, Math.PI * 0.72, Math.PI * 0.28), skin, s * 0.034, 0.122, 0.0835); low.rotation.x = -0.35;
    // eyebrow
    const b = add(head, new THREE.BoxGeometry(0.036, 0.009 * (look.brow || 1), 0.012), M(look.beardColor || look.hair, 0.9), s * 0.035, 0.146, 0.092);
    b.rotation.z = s * -0.12;
    if (look.age >= 2) add(head, G.sphere(0.014, 8, 6), M(look.skin, 0.7), s * 0.034, 0.107, 0.087, 1.2, 0.45, 0.6);
  }
  // nose
  const n = look.nose || 1;
  const nose = add(head, G.cap(0.0135 * n, 0.028 * n, 8), skin, 0, 0.104, 0.098);
  nose.rotation.x = 0.35;
  for (const s of [-1, 1]) add(head, G.sphere(0.0085 * n, 8, 6), skin, s * 0.01 * n, 0.093, 0.1, 1, 0.8, 1);
  // mouth
  const mouth = add(head, new THREE.BoxGeometry(0.034, 0.007, 0.01), M(look.skirt || look.scarf || look.wig ? '#9c4a4e' : '#8a4a3e', 0.5), 0, 0.066, 0.09);
  // hair
  const hm = hairMat(look.hair);
  add(head, new THREE.SphereGeometry(0.109, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), hm, 0, 0.11, -0.006, 0.92, 1.04, 1);
  add(head, new THREE.SphereGeometry(0.108, 20, 12, Math.PI, Math.PI, 0.3 * Math.PI, 0.45 * Math.PI), hm, 0, 0.1, -0.008, 0.93, 1.03, 1);
  if (look.wig) { // sheitel: shoulder-length styled wig
    const wm = hairMat(look.hair);
    add(head, new THREE.SphereGeometry(0.118, 24, 14, Math.PI / 2 + 0.8, Math.PI * 2 - 1.6, 0, Math.PI * 0.72), wm, 0, 0.11, -0.01, 0.98, 1.22, 1.04);
    add(head, new THREE.SphereGeometry(0.116, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.3), wm, 0, 0.118, 0, 0.96, 1.05, 1.02);
    const fr = add(head, G.cap(0.03, 0.12, 6), wm, 0.035, 0.175, 0.07); fr.rotation.z = Math.PI / 2 - 0.35;
  }
  // beard
  const bm = hairMat(look.beardColor || look.hair);
  const jaw = (r = 0.1) => new THREE.SphereGeometry(r, 22, 12, 0, Math.PI, Math.PI * 0.57, Math.PI * 0.4);
  if (look.beard === 'stubble') {
    add(head, jaw(0.098), M(new THREE.Color(look.skin).lerp(new THREE.Color(look.beardColor), 0.35).getStyle(), 0.9), 0, 0.104, 0.002, 0.92, 1.06, 1.0);
  } else if (look.beard === 'young') {
    const yb = M(new THREE.Color(look.skin).lerp(new THREE.Color(look.beardColor), 0.7).getStyle(), 0.95);
    add(head, jaw(0.099), yb, 0, 0.104, 0.002, 0.93, 1.07, 1.01);
    add(head, G.sphere(0.03, 12, 10), yb, 0, 0.03, 0.062, 1.35, 0.9, 0.75);
    for (const s of [-1, 1]) add(head, G.cap(0.008, 0.05, 6), yb, s * 0.09, 0.095, 0.025);
  } else if (look.beard === 'trim' || look.beard === 'short') {
    add(head, jaw(0.101), bm, 0, 0.104, 0.002, 0.93, 1.08, 1.02);
    add(head, G.sphere(0.045, 12, 10), bm, 0, 0.035, 0.06, 1.1, look.beard === 'short' ? 1.1 : 0.8, 0.8);
    add(head, G.cap(0.011, 0.04, 6), bm, 0, 0.078, 0.094).rotation.z = Math.PI / 2;
  } else if (look.beard === 'full' || look.beard === 'long') {
    const L = look.beardLen || 1;
    add(head, jaw(0.104), bm, 0, 0.104, 0.004, 0.95, 1.1, 1.05);
    const len = look.beard === 'long' ? 0.11 * L : 0.06 * L;
    add(head, G.sphere(0.07, 16, 14), bm, 0, 0.068 - 0.07 * (1 + len * 9), 0.045, 1.15, 1 + len * 9, 0.85);
    for (const s of [-1, 1]) {
      add(head, G.sphere(0.045, 12, 10), bm, s * 0.05, 0.045 - len * 0.3, 0.05, 1, 1 + len * 5, 0.85);
      add(head, G.cap(0.022, 0.07, 6), bm, s * 0.088, 0.1, 0.02, 1, 1, 0.8);
    }
    if (look.beard === 'long') add(head, G.sphere(0.04, 12, 10), bm, 0, -0.03 - len * 1.4, 0.06, 1, 1.6, 0.7);
    const ms = add(head, G.cap(0.014, 0.05, 6), bm, 0, 0.077, 0.096); ms.rotation.z = Math.PI / 2;
  }
  // peyot
  if (look.peyot === 'tucked') {
    for (const s of [-1, 1]) add(head, G.sphere(0.018, 8, 8), hm, s * 0.09, 0.1, 0.03, 0.5, 1.3, 0.8);
  } else if (look.peyot === 'short') {
    for (const s of [-1, 1]) add(head, G.cap(0.012, 0.05, 6), hm, s * 0.088, 0.075, 0.028);
  } else if (look.peyot === 'curly') {
    const L = look.peyotLen || 0.2;
    for (const s of [-1, 1]) add(head, helix(L, 3 + L * 10, 0.014, s), hm, s * 0.092, 0.11, 0.03);
  }
  // glasses
  if (look.glasses) {
    const gm = M(look.glassesColor || '#1c1c1c', 0.3, 0.6);
    for (const s of [-1, 1]) {
      add(head, new THREE.TorusGeometry(0.022, 0.0035, 6, 18), gm, s * 0.034, 0.122, 0.104);
      add(head, new THREE.BoxGeometry(0.004, 0.004, 0.1), gm, s * 0.062, 0.126, 0.055);
    }
    add(head, new THREE.BoxGeometry(0.022, 0.004, 0.004), gm, 0, 0.126, 0.106);
    const lens = new THREE.MeshPhysicalMaterial({ color: '#cfe0ea', transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0 });
    for (const s of [-1, 1]) add(head, new THREE.CircleGeometry(0.021, 16), lens, s * 0.034, 0.122, 0.105).castShadow = false;
  }
  if (look.hat) buildHat(head, look);
  return { head, mouth };
}

/**
 * Build a full character from a look description.
 * Returns { root, parts, look }
 */
/* Merge static meshes that share a parent pivot and material: far fewer draw calls per character. */
function compact(root, keep) {
  const groups = [];
  root.traverse((o) => { if (!o.isMesh) groups.push(o); });
  for (const g of groups) {
    const byMat = new Map();
    for (const c of g.children) {
      if (!c.isMesh || keep.has(c) || c.children.length) continue;
      if (!byMat.has(c.material)) byMat.set(c.material, []);
      byMat.get(c.material).push(c);
    }
    for (const [mat, list] of byMat) {
      if (list.length < 2) continue;
      const geos = list.map((m) => {
        m.updateMatrix();
        let ge = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        for (const k of Object.keys(ge.attributes)) if (!['position', 'normal', 'uv'].includes(k)) ge.deleteAttribute(k);
        if (!ge.attributes.uv) ge.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(ge.attributes.position.count * 2), 2));
        ge.clearGroups(); ge.applyMatrix4(m.matrix); return ge;
      });
      const merged = mergeGeometries(geos, false);
      if (!merged) continue;
      const shadow = list.some((m) => m.castShadow);
      for (const m of list) g.remove(m);
      const mm = new THREE.Mesh(merged, mat); mm.castShadow = shadow; g.add(mm);
    }
  }
}

export function buildCharacter(look) {
  const root = new THREE.Group();
  const H = look.height || 1, B = look.build || 1;
  const scaler = new THREE.Group(); scaler.scale.set(B, H, B); root.add(scaler);
  const body = pivot(scaler, 0, 0.95, 0);

  const shirt = M(look.shirt, 0.72);
  const pantsM = M(look.pants, 0.7);
  const skin = M(look.skin, 0.62);
  const coat = look.jacket && look.jacket !== 'none';
  const coatColor = look.jacketColor || '#111';
  const coatM = look.jacket === 'bekishe'
    ? new THREE.MeshPhysicalMaterial({ color: coatColor, roughness: 0.28, metalness: 0.15, sheen: 1, sheenColor: new THREE.Color(look.coatSheen ? '#8a6a2a' : '#4a4a5a'), sheenRoughness: 0.35, side: THREE.DoubleSide, clearcoat: 0.4 })
    : new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.68, side: THREE.DoubleSide });
  const sleeveM = coat && look.jacket !== 'vest' ? coatM : (look.soldier ? M(look.shirt, 0.85) : shirt);

  // pelvis
  add(body, G.sphere(0.155, 18, 12), pantsM, 0, 0, 0, 1.08, 0.62, 0.82);
  const torso = pivot(body, 0, 0.02, 0);
  add(torso, G.cap(0.158, 0.3, 16), look.soldier ? M(look.shirt, 0.85) : shirt, 0, 0.27, 0, 1.12, 1, 0.72);
  if (look.age >= 2 || B > 1.06) add(torso, G.sphere(0.15, 16, 12), coat ? coatM : shirt, 0, 0.16, 0.035, 1.05, 0.9, 0.8);
  // collar
  add(torso, new THREE.TorusGeometry(0.058, 0.014, 8, 16), look.soldier ? M(look.shirt, 0.85) : shirt, 0, 0.57, 0.004, 1, 1, 0.9).rotation.x = Math.PI / 2;
  if (!look.soldier && look.shirt === '#fff') for (const s of [-1, 1]) { const cp = add(torso, new THREE.BoxGeometry(0.05, 0.06, 0.008), shirt, s * 0.035, 0.535, 0.075); cp.rotation.set(-0.5, 0, s * 0.6); }
  if (look.tie) { const t = add(torso, new THREE.BoxGeometry(0.035, 0.32, 0.012), M(look.tie, 0.5), 0, 0.4, 0.118); t.rotation.x = -0.12; }
  if (coat) {
    const gap = look.jacket === 'vest' ? 0.95 : look.jacket === 'suit' ? 0.62 : 0.3;
    const jg = G.cyl(0.192, 0.186, 0.5, 26, true, gap / 2, Math.PI * 2 - gap);
    add(torso, jg, coatM, 0, 0.27, 0, 1.0, 1, 0.74);
    const sh = new THREE.SphereGeometry(0.193, 26, 10, Math.PI / 2 + gap / 2, Math.PI * 2 - gap, 0, Math.PI / 2);
    add(torso, sh, coatM, 0, 0.515, 0, 1.0, 0.34, 0.74);
    // lapels
    if (look.jacket !== 'vest') for (const s of [-1, 1]) { const l = add(torso, new THREE.BoxGeometry(0.045, 0.24, 0.01), coatM, s * 0.05, 0.42, 0.128); l.rotation.z = s * 0.28; l.rotation.x = -0.15; }
    // buttons
    const bm = M('#050505', 0.3);
    for (let i = 0; i < 3; i++) add(torso, G.sphere(0.008, 6, 6), bm, 0.03, 0.12 + i * 0.08, 0.138);
  }
  if (look.soldier && look.uniform) {
    // police / border-police duty uniform
    const dk = M('#111214', 0.55);
    const shirtDark = M('#' + new THREE.Color(look.shirt).multiplyScalar(0.78).getHexString(), 0.85);
    add(body, G.cyl(0.178, 0.178, 0.06, 22, true), dk, 0, 0.06, 0, 1.0, 1, 0.78);
    for (const a of [0.45, Math.PI - 0.45, Math.PI + 0.9, -0.9]) {
      const pch = add(body, new RoundedBoxGeometry(0.07, 0.08, 0.045, 2, 0.008), dk, Math.cos(a) * 0.182, 0.055, Math.sin(a) * 0.145);
      pch.rotation.y = Math.PI / 2 - a;
    }
    add(body, new THREE.BoxGeometry(0.05, 0.04, 0.012), M('#9a9a9a', 0.3, 0.8), 0, 0.06, 0.142);
    for (const s of [-1, 1]) {
      add(torso, new THREE.BoxGeometry(0.075, 0.085, 0.012), shirtDark, s * 0.072, 0.4, 0.112).rotation.x = -0.12;
      add(torso, new THREE.BoxGeometry(0.08, 0.025, 0.016), shirtDark, s * 0.072, 0.445, 0.116).rotation.x = -0.12;
      add(torso, new THREE.BoxGeometry(0.075, 0.014, 0.11), shirtDark, s * 0.15, 0.548, 0, 1, 1, 1).rotation.z = s * -0.38;
    }
    add(torso, new THREE.BoxGeometry(0.07, 0.018, 0.008), M('#0d0d0d', 0.5), -0.072, 0.475, 0.117).rotation.x = -0.12;
    add(torso, new THREE.BoxGeometry(0.05, 0.006, 0.009), M('#e8e2b0', 0.5), -0.072, 0.475, 0.121).rotation.x = -0.12;
    if (look.uniform === 'police') {
      const badge = add(torso, new THREE.CylinderGeometry(0.024, 0.02, 0.006, 6), M('#d8b44a', 0.3, 0.85), 0.072, 0.48, 0.117);
      badge.rotation.x = Math.PI / 2 - 0.12;
      add(torso, new RoundedBoxGeometry(0.035, 0.05, 0.022, 2, 0.006), dk, 0.115, 0.505, 0.1).rotation.x = -0.2;
    } else {
      add(torso, new THREE.BoxGeometry(0.06, 0.018, 0.008), M('#1d2a14', 0.6), 0.072, 0.475, 0.117).rotation.x = -0.12;
    }
  } else if (look.soldier) {
    // tactical vest + pouches
    const vestM = M('#4a4f30', 0.9);
    add(torso, G.cyl(0.19, 0.18, 0.34, 22, false), vestM, 0, 0.32, 0, 1.03, 1, 0.76);
    for (const s of [-1, 0, 1]) add(torso, new RoundedBoxGeometry(0.075, 0.1, 0.05, 2, 0.01), vestM, s * 0.085, 0.24, 0.14);
    // backpack
    const bp = M('#555a37', 0.9);
    add(torso, new RoundedBoxGeometry(0.3, 0.4, 0.17, 3, 0.04), bp, 0, 0.32, -0.19);
    add(torso, G.cyl(0.055, 0.055, 0.32, 12), M('#3e4228', 0.9), 0, 0.56, -0.2).rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) add(torso, new THREE.BoxGeometry(0.04, 0.42, 0.02), M('#2d301e', 0.8), s * 0.1, 0.36, 0.136);
    // rifle slung on the back, muzzle pointing down
    const rifle = pivot(torso, 0.06, 0.32, -0.29); rifle.rotation.z = 2.5; rifle.rotation.y = 0.1;
    const rm = M('#1f2124', 0.45, 0.4), rm2 = M('#2a2d30', 0.7, 0.1);
    add(rifle, new THREE.BoxGeometry(0.05, 0.34, 0.06), rm, 0, 0, 0);
    add(rifle, G.cyl(0.012, 0.012, 0.36, 8), rm, 0, 0.34, 0);
    add(rifle, new THREE.BoxGeometry(0.045, 0.2, 0.08), rm2, 0, -0.26, -0.005);
    add(rifle, new THREE.BoxGeometry(0.03, 0.1, 0.05), rm2, 0, 0.0, 0.05).rotation.x = 0.3;
    // belt
    add(body, G.cyl(0.175, 0.175, 0.045, 22, true), M('#2d301e', 0.7), 0, 0.06, 0, 1.0, 1, 0.78);
  }
  if (look.gartel) add(torso, new THREE.TorusGeometry(0.19, 0.012, 8, 30), M('#050505', 0.5), 0, 0.08, 0, 1, 0.74, 1).rotation.x = Math.PI / 2;

  // neck & head
  const neck = pivot(torso, 0, 0.58, 0);
  add(neck, G.cyl(0.048, 0.054, 0.09, 12), skin, 0, 0.03, 0);
  const { head, mouth } = buildHead(neck, look);
  head.scale.setScalar(look.kid ? 1.22 : look.soldier ? 1.03 : 1.08);

  // arms
  const arm = (s) => {
    const sh = pivot(torso, s * 0.205, 0.49, 0);
    const sl = coat && look.jacket !== 'vest' ? 0.058 : 0.052;
    add(sh, G.sphere(sl + 0.01, 12, 10), sleeveM, 0, 0, 0);
    add(sh, limb(sl, 0.2), sleeveM);
    const el = pivot(sh, 0, -0.285, 0);
    add(el, limb(sl * 0.88, 0.17), look.soldier && !look.longSleeve ? skin : sleeveM);
    if (look.uniform) {
      const pc = look.uniform === 'police' ? ['#2a4a8a', '#e9e2c0'] : ['#3a4a22', '#d6b43a'];
      add(sh, new THREE.BoxGeometry(0.012, 0.075, 0.06), M(pc[0], 0.7), s * (sl + 0.004), -0.07, 0);
      add(sh, new THREE.BoxGeometry(0.014, 0.03, 0.03), M(pc[1], 0.6), s * (sl + 0.006), -0.065, 0);
    }
    if (!look.soldier) add(el, G.cyl(0.042, 0.042, 0.03, 12), coat ? shirt : shirt, 0, -0.225, 0);
    const hand = pivot(el, 0, -0.26, 0.0);
    add(hand, G.sphere(0.042, 12, 10), skin, 0, -0.02, 0, 0.75, 1.15, 0.6);
    add(hand, G.cap(0.012, 0.03, 6), skin, -s * 0.03, -0.0, 0.015).rotation.z = s * 0.6;
    return { sh, el, hand };
  };
  const L = arm(1), R = arm(-1);

  // legs
  const leg = (s) => {
    const hip = pivot(body, s * 0.088, -0.02, 0);
    add(hip, limb(0.07, 0.3), pantsM);
    const knee = pivot(hip, 0, -0.44, 0);
    add(knee, G.sphere(0.064, 12, 10), pantsM, 0, 0.0, 0);
    const shinM = look.socks ? M(look.socks, 0.8) : look.soldier ? M(look.boots, 0.6) : pantsM;
    add(knee, limb(0.056, 0.3), look.soldier ? pantsM : shinM);
    if (look.soldier) add(knee, G.cyl(0.062, 0.058, 0.2, 12), M(look.boots, 0.55), 0, -0.33, 0);
    if (look.socks) add(knee, G.cyl(0.068, 0.064, 0.06, 12), pantsM, 0, -0.02, 0);
    const foot = pivot(knee, 0, -0.43, 0);
    add(foot, new RoundedBoxGeometry(0.1, 0.075, 0.26, 2, 0.03), look.soldier ? M(look.boots, 0.55) : M('#0b0b0b', 0.25, 0.1), 0, -0.02, 0.05);
    return { hip, knee, foot };
  };
  const LL = leg(1), RL = leg(-1);

  // long coat skirt halves follow thighs
  let skirtL = null, skirtR = null;
  if (['rekel', 'frock', 'bekishe'].includes(look.jacket)) {
    const len = look.coatLen || 0.6, gap = 0.22;
    skirtL = pivot(body, 0, 0.06, 0); skirtR = pivot(body, 0, 0.06, 0);
    const gL = G.cyl(0.19, 0.27, len, 16, true, gap / 2, Math.PI - gap / 2); gL.translate(0, -len / 2, 0);
    const gR = G.cyl(0.19, 0.27, len, 16, true, Math.PI, Math.PI - gap / 2); gR.translate(0, -len / 2, 0);
    add(skirtL, gL, coatM, 0, 0, 0, 1, 1, 0.8); add(skirtR, gR, coatM, 0, 0, 0, 1, 1, 0.8);
  } else if (look.skirt) {
    skirtL = pivot(body, 0, 0.06, 0);
    const g = G.cyl(0.17, 0.3, 0.85, 20, true); g.translate(0, -0.42, 0);
    add(skirtL, g, new THREE.MeshStandardMaterial({ color: look.skirt, roughness: 0.8, side: THREE.DoubleSide }), 0, 0, 0, 1, 1, 0.85);
  }
  // tzitzit
  const tzitzit = [];
  if (look.tzitzit) {
    const tm = M('#fbfbf6', 0.8);
    for (const s of [-1, 1]) for (const fz of [0.07, -0.07]) {
      const p = pivot(body, s * 0.165, 0.03, fz);
      for (let i = 0; i < 4; i++) { const g = G.cyl(0.0035, 0.0035, 0.26, 4); g.translate(0, -0.13, 0); add(p, g, tm, (i - 1.5) * 0.008, 0, 0).castShadow = false; }
      tzitzit.push(p);
    }
  }
  // props
  let prop = null;
  if (look.prop === 'briefcase') {
    prop = pivot(R.hand, 0, -0.06, 0);
    add(prop, new RoundedBoxGeometry(0.09, 0.28, 0.38, 2, 0.02), M('#3b2414', 0.45, 0.05), 0, -0.15, 0);
    add(prop, new THREE.TorusGeometry(0.035, 0.008, 6, 12, Math.PI), M('#c9a24a', 0.3, 0.8), 0, -0.005, 0).rotation.y = Math.PI / 2;
  } else if (look.prop === 'sefer') {
    prop = pivot(L.hand, 0.0, -0.04, 0.03);
    add(prop, new THREE.BoxGeometry(0.05, 0.26, 0.19), M('#5e2a14', 0.5), 0, -0.04, 0);
    add(prop, new THREE.BoxGeometry(0.052, 0.24, 0.17), M('#efe6cf', 0.8), -0.003, -0.04, 0.012);
  }
  if (look.soldier) {
    prop = pivot(L.hand, 0, -0.04, 0.03);
    add(prop, new RoundedBoxGeometry(0.05, 0.13, 0.035, 2, 0.008), M('#141414', 0.5), 0, -0.02, 0);
    add(prop, G.cyl(0.006, 0.006, 0.12, 6), M('#141414', 0.5), 0.012, 0.09, 0);
  }

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });

  compact(root, new Set([mouth]));
  const parts = { scaler, body, torso, neck, head, mouth, shL: L.sh, elL: L.el, handL: L.hand, shR: R.sh, elR: R.el, handR: R.hand, hipL: LL.hip, kneeL: LL.knee, footL: LL.foot, hipR: RL.hip, kneeR: RL.knee, footR: RL.foot, skirtL, skirtR, tzitzit, prop };
  return { root, parts, look };
}

/* ---------------- Animation ---------------- */
const JOINTS = ['bodyY', 'bodyRX', 'bodyRZ', 'torsoRX', 'torsoRY', 'headRX', 'headRY', 'hipL', 'hipR', 'kneeL', 'kneeR', 'footL', 'footR', 'shL', 'shR', 'shLz', 'shRz', 'shLy', 'shRy', 'elL', 'elR', 'bodyZ'];

export class Animator {
  constructor(ch, run = {}) {
    this.ch = ch; this.run = { stride: 1, lean: 0.2, bounce: 0.07, arms: 1, style: 'normal', ...run };
    this.phase = 0; this.t = 0; this.mode = 'idle'; this.idleStyle = 'shuckel';
    this.cur = {}; for (const j of JOINTS) this.cur[j] = 0; this.cur.bodyY = 0.95;
    this.mouthOpen = 0; this.lastStepSign = 0; this.onStep = null; this.talk = 0; this.radio = 0; this.blend = 18;
  }
  setMode(m) { if (this.mode !== m) { this.mode = m; this.modeT = 0; } }
  update(dt, speed = 0, vy = 0) {
    this.t += dt; this.modeT = (this.modeT || 0) + dt;
    const r = this.run; const T = {}; for (const j of JOINTS) T[j] = 0; T.bodyY = 0.95;
    const t = this.t;
    let lambda = this.blend;
    switch (this.mode) {
      case 'run': case 'walk': {
        const walk = this.mode === 'walk';
        const strideLen = walk ? 1.4 : 2.1 * r.stride;
        this.phase += dt * Math.max(walk ? 4 : 9, speed / strideLen * Math.PI);
        const p = this.phase;
        const A = (walk ? 0.45 : 0.95) * r.stride, K = walk ? 0.7 : 1.5;
        T.hipL = -Math.sin(p) * A; T.hipR = Math.sin(p) * A;
        T.kneeL = 0.12 + K * Math.max(0, Math.cos(p)) ** 1.3 + (walk ? 0 : 0.25);
        T.kneeR = 0.12 + K * Math.max(0, -Math.cos(p)) ** 1.3 + (walk ? 0 : 0.25);
        T.footL = -0.2 * Math.sin(p); T.footR = 0.2 * Math.sin(p);
        T.bodyY = 0.95 - (walk ? 0.02 : 0.06) + Math.abs(Math.cos(p)) * r.bounce * (walk ? 0.4 : 1);
        T.bodyRX = walk ? 0.03 : r.lean;
        T.torsoRY = Math.sin(p) * 0.16 * r.arms; T.headRY = -T.torsoRY * 0.8; T.headRX = -r.lean * 0.6;
        const aw = (walk ? 0.45 : 0.85) * r.arms;
        T.shL = Math.sin(p) * aw; T.shR = -Math.sin(p) * aw;
        T.elL = -(walk ? 0.25 : 1.35) - Math.max(0, -Math.sin(p)) * 0.4; T.elR = -(walk ? 0.25 : 1.35) - Math.max(0, Math.sin(p)) * 0.4;
        T.shLz = 0.12; T.shRz = -0.12;
        switch (r.style) {
          case 'pump': T.shL *= 1.2; T.shR *= 1.2; T.elL -= 0.2; T.elR -= 0.2; break;
          case 'flail': T.shLz = 0.55 + Math.sin(p * 2) * 0.25; T.shRz = -0.55 - Math.sin(p * 2) * 0.25; T.elL = -0.6; T.elR = -0.6; break;
          case 'holdHat': T.shR = -2.75; T.shRz = -0.25; T.elR = -1.5; T.shRy = 0.3; break;
          case 'briefcase': T.shR = -Math.sin(p) * 0.35; T.elR = -0.15; T.shRz = -0.18; break;
          case 'book': T.shL = -0.45; T.elL = -1.75; T.shLz = 0.05; T.shLy = -0.4; break;
          case 'elbows': T.shL *= 0.5; T.shR *= 0.5; T.elL = -1.8; T.elR = -1.8; T.shLz = 0.35; T.shRz = -0.35; break;
          case 'holdCoat': T.shL = 0.25; T.shR = 0.25; T.elL = -0.9; T.elR = -0.9; T.shLz = 0.3; T.shRz = -0.3; break;
          default: break;
        }
        if (this.radio > 0) { T.shL = -1.6; T.shLz = 0.25; T.elL = -2.3; T.shLy = -0.5; T.headRY = 0.25; }
        // footstep callback
        const s = Math.sign(Math.sin(p));
        if (s !== this.lastStepSign) { this.lastStepSign = s; if (this.onStep) this.onStep(); }
        break;
      }
      case 'jump': {
        const up = clamp(vy / 12, -1, 1);
        T.hipL = -1.2; T.kneeL = 1.9; T.hipR = -0.25 - up * 0.3; T.kneeR = 0.8 + up * 0.4;
        T.bodyY = 1.0; T.bodyRX = 0.25; T.shL = -2.2 * Math.max(0.3, up); T.shR = 0.5; T.elL = -0.8; T.elR = -1.2;
        T.shLz = 0.45; T.shRz = -0.4; T.headRX = -0.2; lambda = 14;
        if (this.run.style === 'holdHat') { T.shR = -2.75; T.shRz = -0.25; T.elR = -1.5; }
        break;
      }
      case 'slide': {
        T.bodyY = 0.42; T.bodyRX = -1.05; T.hipL = -1.45; T.hipR = -1.2; T.kneeL = 0.15; T.kneeR = 0.7;
        T.shL = -0.4; T.shR = -0.4; T.shLz = 0.9; T.shRz = -0.9; T.elL = -0.3; T.elR = -0.3; T.headRX = 0.75; T.bodyZ = 0.1; lambda = 22;
        break;
      }
      case 'stumble': {
        const k = Math.sin(t * 30) * 0.3;
        this.phase += dt * 14; const p = this.phase;
        T.hipL = -Math.sin(p) * 0.6; T.hipR = Math.sin(p) * 0.6; T.kneeL = 0.6; T.kneeR = 0.6;
        T.bodyRX = 0.5; T.bodyRZ = k * 0.4; T.shL = -1.8 + k; T.shR = -1.8 - k; T.shLz = 0.9; T.shRz = -0.9; T.elL = -0.4; T.elR = -0.4;
        T.headRX = 0.3; T.bodyY = 0.9;
        break;
      }
      case 'fall': {
        const k = clamp(this.modeT * 2.5, 0, 1);
        T.bodyY = 0.95 - k * 0.68; T.bodyRX = -1.25 * k; T.hipL = -1.5 * k; T.hipR = -1.3 * k; T.kneeL = 0.4 * k; T.kneeR = 0.9 * k;
        T.shL = -0.3; T.shR = -0.3; T.shLz = 1.2 * k; T.shRz = -1.2 * k; T.elL = -0.6; T.elR = -0.6; T.headRX = 0.6 * k; lambda = 10;
        break;
      }
      case 'sit': {
        T.bodyY = 0.55; T.hipL = -1.5; T.hipR = -1.5; T.kneeL = 1.5; T.kneeR = 1.5;
        T.bodyRX = 0.18 + Math.sin(t * 5) * 0.12; T.headRX = 0.35; T.shL = -0.7; T.shR = -0.7; T.elL = -0.9; T.elR = -0.9; T.shLz = 0.15; T.shRz = -0.15;
        break;
      }
      case 'startled': {
        T.bodyY = 1.0 + Math.max(0, Math.sin(this.modeT * 8)) * 0.15; T.shL = -2.6; T.shR = -2.6; T.shLz = 0.6; T.shRz = -0.6; T.elL = -0.4; T.elR = -0.4; T.headRX = -0.3; T.bodyRX = -0.15;
        T.hipL = -0.2; T.hipR = 0.1; T.kneeL = 0.3; T.kneeR = 0.2; lambda = 16;
        break;
      }
      case 'catch': {
        this.phase += dt * 10; const p = this.phase;
        T.hipL = -Math.sin(p) * 0.4; T.hipR = Math.sin(p) * 0.4; T.kneeL = 0.4; T.kneeR = 0.4;
        T.bodyRX = 0.35; T.shL = -1.7; T.shR = -1.5; T.elL = -0.2; T.elR = -0.3; T.shLz = 0.1; T.shRz = -0.1;
        break;
      }
      case 'victory': {
        T.shL = -1.6; T.shLz = 0.25; T.elL = -2.3; T.shLy = -0.5; T.headRY = 0.25;
        T.shR = -0.3; T.elR = -0.4; T.shRz = -0.4; T.bodyY = 0.95;
        break;
      }
      case 'celebrate': {
        const k = Math.sin(t * 8);
        T.bodyY = 0.95 + Math.abs(k) * 0.1; T.shL = -2.8; T.shR = -2.8; T.shLz = 0.4 + k * 0.2; T.shRz = -0.4 + k * 0.2; T.elL = -0.3; T.elR = -0.3; T.hipL = -0.3 * Math.max(0, k); T.kneeL = 0.6 * Math.max(0, k);
        break;
      }
      default: { // idle variants
        const s = this.idleStyle;
        T.shLz = 0.1; T.shRz = -0.1; T.elL = -0.15; T.elR = -0.15; T.bodyY = 0.95 + Math.sin(t * 2) * 0.004;
        if (s === 'shuckel') { T.bodyRX = 0.1 + Math.sin(t * 4.5) * 0.09; T.headRX = 0.1; T.shL = -0.5; T.shR = -0.5; T.elL = -1.2; T.elR = -1.2; T.shLy = 0.4; T.shRy = -0.4; }
        else if (s === 'bounce') { T.bodyY = 0.95 - Math.abs(Math.sin(t * 5)) * 0.03; T.kneeL = T.kneeR = Math.abs(Math.sin(t * 5)) * 0.1; T.hipL = T.hipR = -T.kneeL * 0.5; T.headRY = Math.sin(t) * 0.3; }
        else if (s === 'watch') { T.shL = -1.3; T.shLy = -0.9; T.elL = -1.6; T.headRX = 0.35; T.headRY = 0.25; }
        else if (s === 'dance') { const k = Math.sin(t * 6); T.bodyY = 0.95 + Math.abs(k) * 0.05; T.shL = -2.4; T.shR = -2.4; T.shLz = 0.5 + k * 0.2; T.shRz = -0.5 + k * 0.2; T.elL = -0.6; T.elR = -0.6; T.torsoRY = k * 0.2; T.hipL = -Math.max(0, k) * 0.4; T.kneeL = Math.max(0, k) * 0.8; T.hipR = -Math.max(0, -k) * 0.4; T.kneeR = Math.max(0, -k) * 0.8; }
        else if (s === 'beard') { T.shR = -1.1; T.shRy = 0.5; T.elR = -2.0; T.shRz = -0.1; T.headRX = Math.sin(t * 1.5) * 0.06 - 0.05; T.bodyRX = 0.05; }
        else if (s === 'read') { T.shL = -0.8; T.elL = -1.6; T.shLy = -0.3; T.headRX = 0.35; T.bodyRX = 0.08 + Math.sin(t * 3.5) * 0.05; }
        else if (s === 'bless') { T.shR = -1.9; T.shRz = -0.4; T.elR = -0.5; T.headRY = Math.sin(t * 0.8) * 0.3; T.bodyRX = Math.sin(t * 2) * 0.03; }
        else if (s === 'protest') { const k = Math.sin(t * 5); T.shR = -2.75 - k * 0.15; T.shRz = 0.1; T.elR = -0.25; T.shL = -2.3; T.shLz = -0.3; T.elL = -1.2 - k * 0.3; T.headRX = -0.12; T.bodyY = 0.95 + Math.abs(k) * 0.02; }
        else if (s === 'protestSign') { T.shL = -2.65; T.shLz = -0.22; T.elL = -0.3; T.shR = -2.65; T.shRz = 0.22; T.elR = -0.3; T.headRX = -0.1; }
        else if (s === 'chat') { const k = Math.sin(t * 2.3); T.shR = -0.55 + k * 0.25; T.shRz = -0.25; T.elR = -1.4 - k * 0.3; T.headRY = Math.sin(t * 0.7) * 0.25; T.headRX = Math.sin(t * 3.1) * 0.05; T.torsoRY = Math.sin(t * 0.7) * 0.1; }
        else if (s === 'phone') { T.shR = -0.35; T.shRz = -0.35; T.shRy = 0.35; T.elR = -2.45; T.headRX = 0.12; T.headRY = -0.2 + Math.sin(t * 0.9) * 0.15; T.shL = -0.25; T.elL = -0.9; T.shLy = 0.4; }
        else if (s === 'radio') { T.shL = -1.6; T.shLz = 0.25; T.elL = -2.3; T.shLy = -0.5; T.headRY = 0.25; T.shR = 0.1; }
        lambda = 8;
      }
    }
    if (this.cuffed) { T.shL = 0.55; T.shR = 0.55; T.elL = -1.0; T.elR = -1.0; T.shLz = -0.14; T.shRz = 0.14; T.shLy = 0; T.shRy = 0; }
    if (this.push) { T.shL = -0.95; T.shR = -0.95; T.elL = -0.6; T.elR = -0.6; T.shLz = 0.04; T.shRz = -0.04; T.shLy = 0; T.shRy = 0; T.torsoRY *= 0.3; }
    if (this.escort) { T.shR = -1.25; T.elR = -0.35; T.shRz = 0.3; T.shRy = 0; }
    if (this.grab === 1) { T.shL = -0.7; T.shLz = -0.45; T.shLy = 0; T.elL = -0.85; }
    else if (this.grab === -1) { T.shR = -0.7; T.shRz = 0.45; T.shRy = 0; T.elR = -0.85; }
    const c = this.cur; const P_ = this.ch.parts;
    for (const j of JOINTS) c[j] = damp(c[j], T[j], lambda, dt);
    P_.body.position.y = c.bodyY; P_.body.position.z = c.bodyZ; P_.body.rotation.x = c.bodyRX; P_.body.rotation.z = c.bodyRZ;
    P_.torso.rotation.y = c.torsoRY; P_.torso.rotation.x = c.torsoRX;
    P_.head.rotation.x = c.headRX; P_.head.rotation.y = c.headRY;
    P_.hipL.rotation.x = c.hipL; P_.hipR.rotation.x = c.hipR;
    P_.kneeL.rotation.x = c.kneeL; P_.kneeR.rotation.x = c.kneeR;
    P_.footL.rotation.x = c.footL; P_.footR.rotation.x = c.footR;
    P_.shL.rotation.set(c.shL, c.shLy, c.shLz); P_.shR.rotation.set(c.shR, c.shRy, c.shRz);
    P_.elL.rotation.x = c.elL; P_.elR.rotation.x = c.elR;
    if (P_.skirtL && P_.skirtR) { P_.skirtL.rotation.x = Math.min(0.1, c.hipL * 0.6); P_.skirtR.rotation.x = Math.min(0.1, c.hipR * 0.6); const fl = this.mode === 'run' ? -0.08 : 0; P_.skirtL.rotation.x += fl; P_.skirtR.rotation.x += fl; }
    else if (P_.skirtL) P_.skirtL.rotation.x = (c.hipL + c.hipR) * 0.15;
    for (let i = 0; i < P_.tzitzit.length; i++) P_.tzitzit[i].rotation.x = (this.mode === 'run' ? 0.5 : 0.05) + Math.sin(t * 14 + i) * (this.mode === 'run' ? 0.25 : 0.03);
    // mouth
    this.talk = Math.max(0, this.talk - dt);
    const mo = this.talk > 0 ? 0.6 + Math.abs(Math.sin(t * 22)) * 2.6 : 1;
    this.mouthOpen = damp(this.mouthOpen, mo, 20, dt);
    P_.mouth.scale.y = this.mouthOpen;
    this.radio = Math.max(0, this.radio - dt);
  }
}

/* Random pedestrians */
const PED_LOOKS = [
  () => ({ skin: '#ecc19c', hair: '#2a1a10', beard: 'full', beardColor: '#2a1a10', peyot: 'short', hat: 'fedora', hatColor: '#111', shirt: '#fff', jacket: 'frock', jacketColor: '#111', coatLen: 0.6, pants: '#111', tzitzit: false, height: 1, build: 1.05, age: 1, glasses: Math.random() < 0.5, nose: 1.1 }),
  () => ({ skin: '#e6b48e', hair: '#5a3a20', beard: 'none', peyot: 'tucked', hat: 'kippah', shirt: '#fff', jacket: 'none', pants: '#151515', tzitzit: true, height: 0.82, build: 0.85, age: 0 }),
  () => ({ skin: '#efc7a8', hair: '#3a2416', beard: 'none', peyot: 'none', hat: null, shirt: ['#2a3550', '#5a5a62', '#3c2a3a', '#1f3a3a'][Math.random() * 4 | 0], jacket: 'none', pants: '#222', skirt: ['#1d2540', '#2a2a2e', '#3a3040'][Math.random() * 3 | 0], tzitzit: false, height: 0.95, build: 0.9, age: 1, scarf: true }),
  () => ({ skin: '#d9a47c', hair: '#141010', beard: 'trim', beardColor: '#141010', peyot: 'none', hat: 'fedoraNarrow', hatColor: '#111', shirt: '#fff', jacket: 'suit', jacketColor: '#151515', pants: '#151515', tzitzit: false, height: 1, build: 1, age: 1 }),
];
/* Black-clad Haredi / Hasidic protesters */
const PROTEST_LOOKS = [
  () => ({ skin: '#f1c9a6', hair: '#1c120c', beard: 'full', beardColor: '#2a1a10', beardLen: 1, peyot: 'curly', peyotLen: 0.22, hat: 'hasidic', hatColor: '#0b0b0b', shirt: '#fff', jacket: 'rekel', jacketColor: '#0b0b0b', coatLen: 0.6, gartel: true, pants: '#0d0d0d', height: 1, build: 1, age: 1 }),
  () => ({ skin: '#e8b98f', hair: '#2a1a10', beard: 'full', beardColor: '#3a2616', peyot: 'short', hat: 'fedora', hatColor: '#111', shirt: '#fff', jacket: 'frock', jacketColor: '#101012', coatLen: 0.6, pants: '#111', glasses: true, height: 1.02, build: 1.05, age: 1 }),
  () => ({ skin: '#f5d2b4', hair: '#7a4a22', beard: 'none', peyot: 'curly', peyotLen: 0.2, hat: 'hasidic', hatColor: '#0d0d0d', shirt: '#fff', jacket: 'rekel', jacketColor: '#0b0b0b', coatLen: 0.55, pants: '#101010', height: 0.95, build: 0.92, age: 0 }),
  () => ({ skin: '#e3b08c', hair: '#9a9a96', beard: 'long', beardColor: '#b8b8b2', peyot: 'curly', peyotLen: 0.18, hat: 'shtreimel', hatColor: '#0c0c0c', shirt: '#fff', jacket: 'bekishe', jacketColor: '#0a0a0d', coatLen: 0.7, gartel: true, pants: '#0d0d0d', socks: '#fff', glasses: true, height: 0.97, build: 1.08, age: 2 }),
  () => ({ skin: '#ecc19c', hair: '#2a1a10', beard: 'trim', beardColor: '#2a1a10', peyot: 'tucked', hat: 'fedora', hatColor: '#121212', shirt: '#fff', jacket: 'suit', jacketColor: '#141414', pants: '#141414', tzitzit: true, height: 1, build: 1, age: 0 }),
];
export const RED_PROTESTER_LOOK = { skin: '#f3cbb0', hair: '#a8532a', beard: 'full', beardColor: '#b45e2e', beardLen: 1.25, peyot: 'curly', peyotLen: 0.2, hat: 'kippah', shirt: '#fbfbf8', jacket: 'suit', jacketColor: '#121214', pants: '#121212', tzitzit: true, eyes: '#4a6a7a', brow: 1.2, nose: 1.1, height: 1.0, build: 0.95, age: 0 };
PROTEST_LOOKS.push(() => ({ ...RED_PROTESTER_LOOK }));
PED_LOOKS.push(PROTEST_LOOKS[0], PROTEST_LOOKS[2]);
const PROTEST_SIGNS = [['נמות', 'ולא נתגייס'], ['לא', 'נתגייס!'], ['תורתו', 'אומנותו'], ['גיוס', '= גזירה'], ['אנחנו', 'לא הולכים!'], ['התורה', 'תגן עלינו']];
const signMats = new Map();
function signMat(i) {
  if (!signMats.has(i)) signMats.set(i, new THREE.MeshStandardMaterial({ map: textPanelTex(PROTEST_SIGNS[i], { w: 384, h: 240, bg: '#fbfbf4', fg: '#111', border: '#b3121f' }), roughness: 0.7, side: THREE.DoubleSide }));
  return signMats.get(i);
}
/** A static, baked group of protesters holding signs. Faces +Z. */
export function makeProtestGroup(n = 3, seed = 0) {
  const g = new THREE.Group();
  const stick = M('#8a6a44', 0.8);
  for (let i = 0; i < n; i++) {
    const look = PROTEST_LOOKS[(seed + i * 2) % PROTEST_LOOKS.length]();
    look.eyes = '#2a1a10'; look.brow = 1.1; look.beardColor = look.beardColor || look.hair;
    const ch = buildCharacter(look);
    const two = (i + seed) % 2 === 0;
    const an = new Animator(ch); an.setMode('idle'); an.idleStyle = two ? 'protestSign' : 'protest';
    for (let k = 0; k < 14; k++) an.update(0.5, 0);
    ch.root.position.set((i - (n - 1) / 2) * 0.62, 0, (i % 2) * 0.35 - 0.15);
    ch.root.rotation.y = (i - (n - 1) / 2) * 0.12;
    g.add(ch.root);
    g.updateMatrixWorld(true);
    const hr = new THREE.Vector3(), hl = new THREE.Vector3();
    ch.parts.handR.getWorldPosition(hr); ch.parts.handL.getWorldPosition(hl);
    const si = (seed * 3 + i) % PROTEST_SIGNS.length;
    if (two) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.52), signMat(si));
      m.position.set((hr.x + hl.x) / 2, Math.max(hr.y, hl.y) + 0.2, Math.max(hr.z, hl.z) + 0.04); g.add(m);
    } else {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.85, 6), stick); s.position.set(hr.x, hr.y + 0.32, hr.z); g.add(s);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.44), signMat(si)); m.position.set(hr.x, hr.y + 0.85, hr.z + 0.02); g.add(m);
    }
  }
  return { obj: bake(g), w: 1.9, len: 1.0, h: 2.2, kind: 'block' };
}
/** Handcuffs on a character's wrists (hidden until set(true)). */
export function attachCuffs(ch) {
  const m = M('#c9ccd2', 0.25, 0.9);
  const ring = (hand) => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 18), m); r.rotation.x = Math.PI / 2; r.position.set(0, 0.02, 0); hand.add(r); return r; };
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), m); chain.rotation.z = Math.PI / 2; chain.position.set(-0.08, 0.02, 0); ch.parts.handL.add(chain);
  const parts = [ring(ch.parts.handL), ring(ch.parts.handR), chain];
  parts.forEach((x) => { x.visible = false; x.castShadow = true; });
  return { set(v) { parts.forEach((x) => { x.visible = v; }); } };
}
const SKINS = ['#f1c9a6', '#ecc19c', '#e6b48e', '#f5d2b4', '#d9a47c', '#e8b98f', '#c98e66'];
const rs = (a) => a[(Math.random() * a.length) | 0];
const WOMEN_TOPS = ['#2a3550', '#5a5a62', '#3c2a3a', '#1f3a3a', '#6a5a4a', '#20202a', '#4a3a5a', '#7a6a5a'];
const WOMEN_SKIRTS = ['#1d2540', '#2a2a2e', '#3a3040', '#2a2622', '#44464c', '#1a1a1a'];
/* Everyday Haredi street life: mothers with strollers, kids from cheder, bochurim, shoppers. */
const LIFE_LOOKS = [
  () => ({ skin: rs(SKINS), hair: rs(['#4a2e1a', '#2a1a10', '#6a4428', '#1a1410', '#8a6a3a']), wig: true, beard: 'none', peyot: 'none', hat: null, shirt: rs(WOMEN_TOPS), jacket: 'none', pants: '#222', skirt: rs(WOMEN_SKIRTS), socks: '#2a2522', height: 0.93, build: 0.86, age: 1, stroller: Math.random() < 0.6, bags: Math.random() < 0.5 }),
  () => ({ skin: rs(SKINS), hair: '#2a1a10', scarf: true, beard: 'none', peyot: 'none', hat: null, shirt: rs(WOMEN_TOPS), jacket: 'none', pants: '#222', skirt: rs(WOMEN_SKIRTS), socks: '#2a2522', height: 0.92, build: 0.9, age: 1, bags: true }),
  () => ({ skin: rs(SKINS), hair: rs(['#5a3a20', '#2a1a10', '#8a5a2a', '#c08040']), beard: 'none', peyot: 'curly', peyotLen: 0.12, hat: 'kippah', shirt: '#fff', jacket: 'none', pants: '#151515', tzitzit: true, height: 0.62, build: 0.72, age: 0, kid: true }),
  () => ({ skin: rs(SKINS), hair: '#2a1a10', beard: rs(['none', 'stubble', 'trim']), beardColor: '#2a1a10', peyot: 'tucked', hat: 'fedora', hatColor: '#111', shirt: '#fff', jacket: rs(['none', 'suit']), jacketColor: '#141414', pants: '#141414', tzitzit: true, height: 0.98, build: 0.92, age: 0, glasses: Math.random() < 0.4, bags: Math.random() < 0.4 }),
  () => ({ skin: rs(SKINS), hair: '#7a7a76', beard: 'long', beardColor: '#a8a8a2', beardLen: 1.1, peyot: 'curly', peyotLen: 0.14, hat: 'rabbi', hatColor: '#0e0e0e', shirt: '#fff', jacket: 'frock', jacketColor: '#0c0c0e', coatLen: 0.65, pants: '#111', glasses: true, height: 0.95, build: 1.06, age: 2, prop: 'sefer' }),
];
function makeStroller() {
  const g = new THREE.Group();
  const frame = M('#1a1a1a', 0.4, 0.5), fab = M(rs(['#1d2540', '#2a2a2e', '#3a3040', '#4a5560', '#5a2a3a']), 0.85);
  add(g, new RoundedBoxGeometry(0.46, 0.3, 0.72, 3, 0.08), fab, 0, 0.62, 0.86);
  const hood = add(g, new THREE.SphereGeometry(0.27, 14, 8, 0, Math.PI, 0, Math.PI / 2), fab, 0, 0.72, 0.66, 0.85, 1, 1.1); hood.rotation.y = -Math.PI / 2; hood.rotation.z = 0; hood.rotation.x = 0;
  for (const s of [-1, 1]) {
    const tube = add(g, G.cyl(0.012, 0.012, 0.95, 6), frame, s * 0.21, 0.55, 0.62); tube.rotation.x = 0.85;
    const t2 = add(g, G.cyl(0.012, 0.012, 0.6, 6), frame, s * 0.21, 0.3, 0.92); t2.rotation.x = -0.5;
    for (const z of [0.6, 1.12]) { const w = add(g, G.cyl(0.09, 0.09, 0.04, 14), M('#111', 0.6), s * 0.24, 0.09, z); w.rotation.z = Math.PI / 2; }
  }
  const h = add(g, G.cyl(0.018, 0.018, 0.46, 8), M('#2a2a2a', 0.7), 0, 0.92, 0.34); h.rotation.z = Math.PI / 2;
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function addBags(ch, look) {
  const bagM = M(rs(['#f2f2ee', '#f2f2ee', '#1a1a1a', '#e8e0c8']), 0.55);
  const p = new THREE.Group(); p.position.set(0, -0.06, 0); ch.parts.handR.add(p);
  add(p, G.sphere(0.1, 12, 10), bagM, 0, -0.2, 0, 1, 1.5, 0.75);
  add(p, new THREE.TorusGeometry(0.035, 0.008, 6, 12), bagM, 0, -0.04, 0).rotation.y = Math.PI / 2;
  if (look.skirt) { const q = new THREE.Group(); q.position.set(0, -0.06, 0); ch.parts.handL.add(q); add(q, G.sphere(0.085, 12, 10), bagM, 0, -0.18, 0, 1, 1.4, 0.75); }
}
export function randomPedestrian(life = Math.random() < 0.6) {
  const pool = life ? LIFE_LOOKS : PED_LOOKS;
  const look = pool[(Math.random() * pool.length) | 0]();
  look.eyes = rs(['#2a1a10', '#3a2a18', '#2c3a2a', '#28384a']); look.brow = 1; look.beardColor = look.beardColor || look.hair;
  const ch = buildCharacter(look);
  if (look.scarf) {
    // tichel head covering
    const sm = new THREE.MeshStandardMaterial({ color: ['#6a2d4a', '#2d4a6a', '#3a5a3a', '#7a5a3a', '#1a1a1a'][Math.random() * 5 | 0], roughness: 0.85 });
    const scarf = new THREE.Mesh(new THREE.SphereGeometry(0.118, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.3), sm);
    scarf.position.set(0, 0.112, -0.004); scarf.scale.set(0.97, 1.08, 1.05); ch.parts.head.add(scarf);
    const back = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 12, Math.PI / 2 + 0.85, Math.PI * 2 - 1.7, 0, Math.PI * 0.68), sm);
    back.position.copy(scarf.position); back.scale.copy(scarf.scale); ch.parts.head.add(back);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), scarf.material); knot.position.set(0, 0.08, -0.11); ch.parts.head.add(knot);
  }
  if (look.stroller) { ch.stroller = makeStroller(); ch.root.add(ch.stroller); }
  else if (look.bags) addBags(ch, look);
  return ch;
}
