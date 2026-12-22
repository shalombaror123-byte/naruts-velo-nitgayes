import * as THREE from 'three';
import { P, rng, pick, mesh, box } from './utils.js';
import * as T from './textures.js';
import * as B from './buildings.js';
import * as PR from './props.js';
import { CITIES } from './data.js';
import { Animator, randomPedestrian } from './characters.js';
import { imgTex } from './assets.js';

export const ROAD_HALF = 3.7;
export const LANE_W = 2.2;
export const START_Z = 16;
const AHEAD = 200, BEHIND = 40;

export class World {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer;
    this.root = new THREE.Group(); scene.add(this.root);
    this.city = null;
    this.seed = 1;
  }

  build(cityId, quality = 'high') {
    if (this.city === cityId && this.built) { this.reset(); return; }
    this.clear();
    this.city = cityId; this.quality = quality;
    const C = CITIES[cityId];
    this.sw = cityId === 'jerusalem' ? 2.8 : 3.6;
    this.front = ROAD_HALF + this.sw;
    this.setupSky(C);
    this.setupLights(C);
    this.setupGround();
    // templates
    this.templates = {};
    const mk = (k, fn) => { this.templates[k] = fn(); };
    const widths = [10, 12, 14, 11, 13];
    this.buildingKeys = [];
    for (let i = 0; i < 10; i++) {
      const W = widths[i % widths.length];
      const seed = (cityId === 'jerusalem' ? 500 : 100) + i * 17;
      const b = cityId === 'jerusalem' ? B.jerusalemBuilding(seed, W) : B.bneiBrakBuilding(seed, W);
      this.templates['b' + i] = b.obj; b.obj.userData.W = W; this.buildingKeys.push('b' + i);
    }
    if (cityId === 'jerusalem') {
      [['fac_ms1', 16, 0, false], ['fac_ms2', 12, 3.1, true]].forEach(([k, W, gh, tr], i) => {
        const b = B.photoBuilding(k, W, 900 + i * 13, gh, tr); if (!b) return;
        b.obj.userData.W = W; this.templates['ph' + i] = b.obj; this.buildingKeys.push('ph' + i);
      });
    }
    const syn = B.synagogue(cityId, 3); this.templates.syn = syn.obj; syn.obj.userData.W = syn.W;
    mk('lamp', () => PR.makeLamp(cityId));
    for (let i = 0; i < 3; i++) mk('tree' + i, () => PR.makeTree(cityId, i + 1));
    mk('stop', () => PR.makeBusStop(cityId));
    for (let i = 0; i < 4; i++) mk('pb' + i, () => PR.makePosterBoard(cityId === 'jerusalem' ? 40 + i : 30 + i));
    mk('bollards', () => PR.makeBollards());
    mk('container', () => PR.makeContainer());
    mk('tzedaka', () => PR.makeTzedakaBox());
    C.streets.forEach((s, i) => mk('ss' + i, () => PR.makeStreetSign(s)));
    mk('banner', () => this.makeBanner(cityId));
    mk('upole', () => PR.makeUtilityPole(cityId, ROAD_HALF * 2 + 1.1));
    mk('xing', () => {
      const g = PR.makeCrossing(cityId, ROAD_HALF, this.front);
      const span = this.front + 16 - ROAD_HALF;
      const st = T.sidewalkTex(cityId).clone(); st.needsUpdate = true; st.repeat.set(span / 3, 26 / 3);
      const swM = new THREE.MeshStandardMaterial({ map: st, roughness: 0.9 });
      for (const s of [-1, 1]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(span, 26), swM); m.rotation.x = -Math.PI / 2;
        m.position.set(s * (ROAD_HALF + span / 2), 0.165, 5.2); m.receiveShadow = true; g.add(m);
        const end = this.templates[this.buildingKeys[(s + 1) % this.buildingKeys.length]].clone();
        end.position.set(s * (this.front + 15), 0, 0); end.rotation.y = s < 0 ? 0 : Math.PI; g.add(end);
      }
      // houses closing the vista down the side street
      for (const s of [-1, 1]) for (const dz of [-1, 1]) {
        const b = this.templates[this.buildingKeys[(s + 1 + dz + 3) % this.buildingKeys.length]].clone();
        b.position.set(s * (this.front + 14), 0, dz * 9.5); b.rotation.y = s < 0 ? 0 : Math.PI; g.add(b);
      }
      return g;
    });
    this.pools = {};
    this.items = [];
    this.yeshiva = B.yeshivaStart(cityId);
    this.yeshiva.position.set(0, 0, START_Z);
    this.root.add(this.yeshiva);
    // interior light for the intro
    this.inLight = new THREE.PointLight('#ffd9a0', 18, 12, 1.6); this.inLight.position.set(0, 3, START_Z + 3); this.root.add(this.inLight);
    // ambient pedestrians
    this.peds = [];
    const nP = quality === 'low' ? 5 : 12;
    for (let i = 0; i < nP; i++) {
      const ch = randomPedestrian(); const an = new Animator(ch, { stride: 0.7 });
      const stand = !ch.stroller && i % 3 === 2;
      an.push = !!ch.stroller;
      if (stand) { an.setMode('idle'); an.idleStyle = pick(Math.random, ['chat', 'phone', 'watch', 'chat']); an.t = Math.random() * 10; } else an.setMode('walk');
      const p = { ch, an, stand, side: i % 2 ? 1 : -1, dir: Math.random() < 0.5 ? 1 : -1, speed: stand ? 0 : (ch.stroller ? 0.95 : 1.1) + Math.random() * 0.45 };
      this.root.add(ch.root); this.peds.push(p);
    }
    this.built = true;
    this.reset();
  }

  clear() {
    if (!this.built) return;
    this.root.clear();
    this.scene.remove(this.sky); this.scene.remove(this.skyline);
    this.built = false;
  }

  reset() {
    for (const it of this.items) this.release(it);
    this.items = [];
    this.cursor = { '-1': START_Z - 0.3, '1': START_Z - 0.3 };
    this.propCursor = { '-1': START_Z - 4, '1': START_Z - 4 };
    this.bannerZ = START_Z - 60;
    this.xings = []; this.nextXing = START_Z - 85;
    this.streetIdx = 0;
    this.r = rng(this.seed++ * 7919 + (this.city === 'jerusalem' ? 3 : 0));
    this.peds.forEach((p, i) => this.placePed(p, START_Z - 20 - i * 25));
    this.update(START_Z, 0);
  }

  setupSky(C) {
    const s = C.sky;
    const geo = new THREE.SphereGeometry(900, 32, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(s.top) }, hor: { value: new THREE.Color(s.horizon) }, sunCol: { value: new THREE.Color(s.sun) }, sunDir: { value: new THREE.Vector3(...s.sunPos).normalize() } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 sunCol; uniform vec3 sunDir; varying vec3 vP;
        void main(){ float h = clamp(vP.y,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.55));
        float sd = max(dot(normalize(vP), sunDir),0.0); c += sunCol * (pow(sd,350.0)*1.6 + pow(sd,8.0)*0.25);
        if (vP.y < 0.0) c = hor; gl_FragColor = vec4(c,1.0);
        #include <colorspace_fragment>
        }`,
    });
    this.sky = new THREE.Mesh(geo, mat); this.sky.renderOrder = -10; this.sky.frustumCulled = false;
    this.scene.add(this.sky);
    const sk = T.skylineTex(this.city);
    sk.wrapS = THREE.RepeatWrapping; sk.repeat.set(2, 1);
    const sMat = new THREE.MeshBasicMaterial({ map: sk, transparent: true, fog: false, depthWrite: false, side: THREE.BackSide, color: new THREE.Color(s.fog).lerp(new THREE.Color('#ffffff'), 0.25) });
    this.skyline = new THREE.Mesh(new THREE.CylinderGeometry(600, 600, 130, 48, 1, true), sMat);
    this.skyline.renderOrder = -9;
    this.scene.add(this.skyline);
    this.scene.fog = new THREE.Fog(s.fog, 60, 215);
    this.scene.background = new THREE.Color(s.horizon);
  }

  setupLights(C) {
    const s = C.sky;
    this.hemi = new THREE.HemisphereLight(s.hemiSky, s.hemiGround, this.env ? 0.55 : 1.15); this.root.add(this.hemi);
    this.scene.environment = this.env || null; this.scene.environmentIntensity = 0.55;
    this.sun = new THREE.DirectionalLight(s.sun, s.sunI);
    this.sunOff = new THREE.Vector3(...s.sunPos).normalize().multiplyScalar(60);
    this.sun.castShadow = true;
    const sz = this.quality === 'low' ? 1024 : 2048;
    this.sun.shadow.mapSize.set(sz, sz);
    const cam = this.sun.shadow.camera; cam.left = -22; cam.right = 22; cam.top = 30; cam.bottom = -30; cam.near = 1; cam.far = 160;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;
    this.root.add(this.sun); this.root.add(this.sun.target);
    this.renderer.toneMappingExposure = s.exposure;
  }

  setupGround() {
    const L = 480;
    const asp = T.asphaltTex(this.city).clone(); asp.needsUpdate = true; asp.repeat.set(1, L / 12);
    const nr = (k, rx, ry, sc) => { const t = imgTex(k, { repeat: true, color: false }); if (!t) return {}; t.repeat.set(rx, ry); return { normalMap: t, normalScale: new THREE.Vector2(sc, sc) }; };
    this.road = mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, L), new THREE.MeshStandardMaterial({ map: asp, roughness: 0.92, ...nr('asphalt_n', ROAD_HALF * 2 / 2.3, L / 2.3, 0.7) }), 0, 0, 0, this.root);
    this.road.rotation.x = -Math.PI / 2; this.road.castShadow = false;
    const sw = T.sidewalkTex(this.city).clone(); sw.needsUpdate = true; const tile = this.city === 'jerusalem' ? 3.2 : 3; sw.repeat.set(this.sw / tile, L / tile);
    const swMat = new THREE.MeshStandardMaterial({ map: sw, roughness: 0.9, ...nr('plaster_n', this.sw / 1.5, L / 1.5, 0.5) });
    const curbT = T.curbTex(this.city).clone(); curbT.needsUpdate = true; curbT.repeat.set(1, L / 2);
    const curbMat = new THREE.MeshStandardMaterial({ map: curbT, roughness: 0.7 });
    this.ground = [];
    for (const s of [-1, 1]) {
      const m = mesh(new THREE.PlaneGeometry(this.sw + 0.2, L), swMat, s * (ROAD_HALF + this.sw / 2), 0.16, 0, this.root); m.rotation.x = -Math.PI / 2; m.castShadow = false;
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.17, L), curbMat); c.position.set(s * (ROAD_HALF + 0.1), 0.085, 0); c.receiveShadow = true; this.root.add(c);
      this.ground.push(m, c);
    }
    const far = mesh(new THREE.PlaneGeometry(200, L), P(this.city === 'jerusalem' ? '#b8a47e' : '#9c9a92', 1), 0, -0.02, 0, this.root); far.rotation.x = -Math.PI / 2; far.castShadow = false;
    this.ground.push(this.road, far);
  }

  makeBanner(city) {
    const g = new THREE.Group();
    const txt = city === 'jerusalem' ? ['ירושלים עיר הקודש', 'ברוכים הבאים'] : ['ברוכים הבאים לבני ברק', 'עיר התורה והחסד'];
    const m = new THREE.MeshStandardMaterial({ map: T.textPanelTex(txt, { w: 1024, h: 200, bg: city === 'jerusalem' ? '#f2e6c8' : '#ffffff', fg: '#0e3a78', border: '#0e3a78' }), roughness: 0.6, side: THREE.DoubleSide });
    const p = mesh(new THREE.PlaneGeometry(6.5, 1.25), m, 0, 6.6, 0, g); p.castShadow = true;
    const back = mesh(new THREE.PlaneGeometry(6.5, 1.25), m, 0, 6.6, -0.01, g); back.rotation.y = Math.PI;
    for (const s of [-1, 1]) { mesh(new THREE.CylinderGeometry(0.07, 0.09, 7.6, 8), P('#6d7378', 0.4, 0.7), s * (ROAD_HALF + 0.5), 3.8, 0, g); box(0.02, 0.02, 0.02, P('#333'), 0, 0, 0, g); }
    const wire = box(ROAD_HALF * 2 + 1, 0.025, 0.025, P('#222', 0.5), 0, 7.25, 0, g);
    return g;
  }

  acquire(key) {
    const pool = this.pools[key] || (this.pools[key] = []);
    const o = pool.pop() || this.templates[key].clone();
    o.userData.key = key; this.root.add(o); return o;
  }
  release(it) { this.root.remove(it.obj); (this.pools[it.obj.userData.key] || (this.pools[it.obj.userData.key] = [])).push(it.obj); }
  place(key, x, z, rotY = 0, zMin = z - 6) {
    const o = this.acquire(key); o.position.set(x, 0, z); o.rotation.y = rotY;
    this.items.push({ obj: o, zMin: zMin });
    return o;
  }

  xingAt(z0, z1) { return this.xings.find((x) => z0 < x + 7.5 && z1 > x - 7.5); }
  genBuilding(side) {
    const r = this.r; const s = +side;
    let z = this.cursor[side];
    const xz = this.xingAt(z - 10, z);
    if (xz !== undefined) { // leave the side street open, corner street sign
      const name = 'ss' + (this.streetIdx++ % CITIES[this.city].streets.length);
      this.place(name, s * (ROAD_HALF + 0.5), xz + 5.2, s < 0 ? 0 : Math.PI, xz - 8);
      this.cursor[side] = xz - 7.6; return;
    }
    if (r() < 0.14) { // alley gap with stone wall / street sign
      const gap = 3 + r() * 3;
      const name = 'ss' + (this.streetIdx++ % CITIES[this.city].streets.length);
      this.place(name, s * (ROAD_HALF + 0.5), z - 0.4, s < 0 ? 0 : Math.PI, z - gap);
      this.cursor[side] = z - gap; return;
    }
    const key = r() < 0.06 ? 'syn' : pick(r, this.buildingKeys);
    const W = this.templates[key].userData.W;
    this.place(key, s * this.front, z - W / 2, s < 0 ? 0 : Math.PI, z - W);
    if (r() < (this.city === 'jerusalem' ? 0.3 : 0.5) && key !== 'syn') this.place('pb' + Math.floor(r() * 4), s * (this.front - 0.12), z - W / 2 + (r() - 0.5) * 3, s < 0 ? 0 : Math.PI, z - W);
    this.cursor[side] = z - W - (r() < 0.3 ? 0.5 : 0);
  }
  genProps(side) {
    const r = this.r; const s = +side; const z = this.propCursor[side];
    const rot = s < 0 ? 0 : Math.PI;
    const xz = this.xingAt(z - 2, z);
    if (xz !== undefined) { this.propCursor[side] = Math.min(z, xz - 6) - 2; return; }
    const roll = r();
    const curbX = s * (ROAD_HALF + 0.55);
    const midX = s * (ROAD_HALF + this.sw * 0.55);
    if (roll < 0.06) { this.place('stop', s * (ROAD_HALF + this.sw - 1.2), z - 3, rot, z - 6); this.propCursor[side] = z - 8; return; }
    this.place('lamp', curbX, z, s < 0 ? 0 : Math.PI, z - 1);
    if (r() < 0.75 && !this.xingAt(z - 8, z - 4)) this.place('tree' + Math.floor(r() * 3), midX, z - 6, 0, z - 8);
    if ((side === '-1' || this.city === 'jerusalem') && r() < (this.city === 'jerusalem' ? 0.25 : 0.7) && !this.xingAt(z - 10, z - 7)) this.place('upole', s * (ROAD_HALF + 0.35), z - 8.5, s < 0 ? 0 : Math.PI, z - 23);
    const extra = r();
    if (extra < 0.18) this.place('bollards', curbX, z - 11, 0, z - 14);
    else if (extra < 0.32) this.place('container', s * (ROAD_HALF + this.sw - 1.0), z - 10, rot + Math.PI / 2, z - 12);
    else if (extra < 0.42 && this.city === 'bneiBrak') this.place('tzedaka', s * (ROAD_HALF + 0.7), z - 3, s < 0 ? Math.PI / 2 : -Math.PI / 2, z - 4);
    this.propCursor[side] = z - 13 - r() * 4;
  }

  placePed(p, z) {
    if (p.stand) { // chatting near the shop fronts, angled to the street
      p.ch.root.position.set(p.side * (this.front - 0.8 - Math.random() * 0.6), 0.16, z);
      p.ch.root.rotation.y = (p.side < 0 ? Math.PI / 2 : -Math.PI / 2) + (Math.random() - 0.5) * 1.2; return;
    }
    p.ch.root.position.set(p.side * (ROAD_HALF + 0.9 + Math.random() * (this.sw - 1.8)), 0.16, z);
    p.ch.root.rotation.y = p.dir > 0 ? 0 : Math.PI;
  }

  update(playerZ, dt, camera, menu = false) {
    const limit = playerZ - AHEAD;
    while (this.nextXing > limit - 30) { this.xings.push(this.nextXing); this.place('xing', 0, this.nextXing, 0, this.nextXing - 30); this.nextXing -= 120 + this.r() * 110; }
    if (this.xings.length > 4 && this.xings[0] > playerZ + BEHIND + 30) this.xings.shift();
    for (const side of ['-1', '1']) {
      while (this.cursor[side] > limit) this.genBuilding(side);
      while (this.propCursor[side] > limit) this.genProps(side);
    }
    while (this.bannerZ > limit) { this.place('banner', 0, this.bannerZ, 0, this.bannerZ - 1); this.bannerZ -= 260 + this.r() * 200; }
    // recycle
    const cut = playerZ + BEHIND;
    for (let i = this.items.length - 1; i >= 0; i--) {
      if (this.items[i].zMin > cut) { this.release(this.items[i]); this.items[i] = this.items[this.items.length - 1]; this.items.pop(); }
    }
    // treadmill ground
    const snap = Math.round((playerZ - 160) / 12) * 12;
    for (const g of this.ground) g.position.z = snap;
    // lights follow
    this.sun.position.set(this.sunOff.x, this.sunOff.y, playerZ - 10 + (menu ? -Math.abs(this.sunOff.z) - 25 : Math.abs(this.sunOff.z)));
    this.sun.target.position.set(0, 0, playerZ - 10);
    if (camera) { this.sky.position.copy(camera.position); this.skyline.position.set(camera.position.x, 40, camera.position.z); }
    // pedestrians
    for (const p of this.peds) {
      if (dt) { p.ch.root.position.z += p.dir * p.speed * dt; p.an.update(dt, p.speed); }
      else if (p.stand && !p.posed) { p.posed = true; for (let k = 0; k < 10; k++) p.an.update(0.1, 0); }
      const pz = p.ch.root.position.z;
      if (pz > playerZ + 15 || pz < playerZ - 260) this.placePed(p, playerZ - 120 - Math.random() * 120);
    }
    this.inLight.visible = playerZ > START_Z - 30;
  }
}
