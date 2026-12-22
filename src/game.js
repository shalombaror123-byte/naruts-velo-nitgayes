import * as THREE from 'three';
import { buildCharacter, Animator, randomPedestrian, makeProtestGroup, attachCuffs, RED_PROTESTER_LOOK } from './characters.js';
import { charById, SOLDIER_LOOK, POLICE_LOOK, MAGAV_LOOK, POLICE_LINES, getLevel, BOOKS, BOOK_ORDER, RARE, SOLDIER_LINES, PLAYER_LINES, CROWD_LINES, INMATE_LINES, objectiveValue, CITIES } from './data.js';
import * as PR from './props.js';
import * as T from './textures.js';
import { clamp, damp, lerp, smooth, pick } from './utils.js';
import { LANE_W, START_Z, ROAD_HALF } from './world.js';
import { save, persist } from './save.js';

const GRAV = 36, JUMP_V = 11.6, SLIDE_T = 0.72, PW = 0.28;
const laneX = (l) => (l - 1) * LANE_W;
const CUMULATIVE = { books: 1, collect: 1, jumps: 1, slides: 1 };
const rnd = Math.random;
const rr = (a, b) => a + rnd() * (b - a);

export class Game {
  constructor(scene, camera, world, audio) {
    this.scene = scene; this.camera = camera; this.world = world; this.audio = audio;
    this.root = new THREE.Group(); scene.add(this.root);
    this.state = 'menu'; this.paused = false;
    this.on = {};
    this.camPos = new THREE.Vector3(0, 2, 0); this.camLook = new THREE.Vector3();
    this.shake = 0;
    this.obstacles = []; this.books = []; this.pools = {};
    this.inmates = []; this.inmateMap = {};
    this.setupBooks();
    this.setupFx();
  }
  emit(ev, ...a) { if (this.on[ev]) this.on[ev](...a); }

  /* ---------------- setup ---------------- */
  prepare(city) {
    if (this.city === city) return;
    this.city = city;
    for (const o of this.obstacles) this.root.remove(o.obj);
    this.obstacles = []; this.pools = {};
    const t = {};
    ['#b3121f', '#f2f2ee', '#1d4f9c', '#2a2a2c', '#9aa0a6', '#c9b27a'].forEach((c, i) => { t['car' + i] = PR.makeCar(c, 'sedan'); });
    t.minivan0 = PR.makeCar('#e8e8e4', 'minivan'); t.minivan1 = PR.makeCar('#4a5a6a', 'minivan');
    t.van0 = PR.makeVan('משלוחי השכונה', '#f4f4f0'); t.van1 = PR.makeVan('הובלות הצדיק', '#f2e2a8');
    t.bus = PR.makeBus(city, false); t.busMoving = PR.makeBus(city, true);
    t.bin = PR.makeBin(); t.cones = PR.makeCones(); t.bench = PR.makeBench(); t.cart = PR.makeCart();
    t.barrierLow = PR.makeBarrierLow(); t.streetBarrier = PR.makeStreetBarrier(); t.overhead = PR.makeOverhead();
    t.roadworks = PR.makeRoadworks(); t.ramp = PR.makeRamp(t.bus.h, 5.6);
    t.protest0 = makeProtestGroup(3, 0); t.protest1 = makeProtestGroup(3, 1);
    t.tram = PR.makeTram();
    PR.addTaxiSign(t.car1);
    this.tpl = t;
    this.pedPool = [];
    for (let i = 0; i < 4; i++) { const ch = randomPedestrian(); const an = new Animator(ch, { stride: 0.7 }); an.push = !!ch.stroller; this.pedPool.push({ ch, an }); }
  }

  setupBooks() {
    this.inst = {};
    const cap = 140;
    for (const type of ['gemara', 'mishnah', 'siddur', 'tehillim']) {
      const m = new THREE.InstancedMesh(PR.makeBookGeometry(type), PR.makeBookMaterial(type), cap);
      m.castShadow = true; m.frustumCulled = false; m.count = 0; this.root.add(m); this.inst[type] = m;
    }
    const tor = PR.makeTorah(); const tm = new THREE.InstancedMesh(tor.geometry, tor.materials, 30); tm.castShadow = true; tm.frustumCulled = false; tm.count = 0; this.root.add(tm); this.inst.torah = tm;
    const k = PR.makeKeter(); const km = new THREE.InstancedMesh(k.geometry, k.materials, 6); km.frustumCulled = false; km.count = 0; this.root.add(km); this.inst.keter = km;
    this.glowMat = new THREE.SpriteMaterial({ map: T.glowTex(), color: '#ffe9a8', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.glows = [];
    for (let i = 0; i < 24; i++) { const s = new THREE.Sprite(this.glowMat); s.visible = false; this.root.add(s); this.glows.push(s); }
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._s = new THREE.Vector3(); this._p = new THREE.Vector3();
  }
  setupFx() {
    this.sparks = [];
    const mat = new THREE.SpriteMaterial({ map: T.sparkTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(mat.clone()); s.visible = false; this.root.add(s); this.sparks.push({ s, t: 0, v: new THREE.Vector3() }); }
    const blob = new THREE.MeshBasicMaterial({ map: T.shadowBlobTex(), transparent: true, depthWrite: false });
    this.pShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), blob); this.pShadow.rotation.x = -Math.PI / 2; this.root.add(this.pShadow);
  }

  setCharacter(id) {
    if (this.player && this.player.id === id) return;
    if (this.player) this.root.remove(this.player.ch.root);
    const c = charById(id);
    const ch = buildCharacter(c.look);
    const an = new Animator(ch, c.run); an.idleStyle = c.idle;
    an.onStep = () => { if (this.state === 'play' && this.p && this.p.grounded) this.audio.step(); };
    this.player = { id, ch, an, def: c, cuffs: attachCuffs(ch) };
    this.root.add(ch.root);
    if (this.state === 'menu') this.menuPose();
  }
  ensureSoldier() {
    if (this.soldier) return;
    const ch = buildCharacter(SOLDIER_LOOK);
    const an = new Animator(ch, { stride: 1.05, lean: 0.24, bounce: 0.08, arms: 1.05 }); an.idleStyle = 'radio';
    this.soldier = { ch, an }; this.root.add(ch.root);
    const mk = (look, side, dz) => {
      const c = buildCharacter(look);
      const a = new Animator(c, { stride: 1.0, lean: 0.22, bounce: 0.075, arms: 1.0 }); a.idleStyle = 'radio';
      c.root.visible = false; this.root.add(c.root);
      return { ch: c, an: a, side, dz };
    };
    this.cops = [mk(POLICE_LOOK, 1, 1.5), mk(MAGAV_LOOK, -1, 2.6)];
  }
  copX(c, x) { return clamp(x + c.side * 1.15, -ROAD_HALF + 0.4, ROAD_HALF - 0.4); }
  resetCops(vis) {
    const sr = this.soldier.ch.root;
    for (const c of this.cops) {
      c.ch.root.visible = vis; c.an.grab = 0; c.an.idleStyle = 'radio'; c.an.setMode('idle');
      c.ch.root.position.set(this.copX(c, sr.position.x), 0, sr.position.z + c.dz); c.ch.root.rotation.set(0, sr.rotation.y, 0);
    }
  }
  followCops(dt, speed, mode) {
    const sr = this.soldier.ch.root;
    for (const c of this.cops) {
      const r = c.ch.root, tz = sr.position.z + c.dz;
      r.visible = sr.visible || (this.gap + c.dz < 14 && this.state !== 'menu');
      r.position.x = damp(r.position.x, this.copX(c, sr.position.x), 3, dt); r.position.z = tz;
      r.position.y = damp(r.position.y, this.supportAt(r.position.x, tz, 5), 10, dt);
      r.rotation.set(0, sr.rotation.y, 0);
      if (mode) c.an.setMode(mode);
      c.an.update(dt, speed);
    }
  }

  /* ---------------- menu ---------------- */
  menuPose(spin = false) {
    this.state = 'menu';
    this.ensureSoldier(); this.soldier.ch.root.visible = false; this.resetCops(false);
    const r = this.player.ch.root; r.position.set(0, 0, START_Z - 7); r.rotation.set(0, Math.PI + 0.35, 0);
    this.player.an.setMode('idle'); this.player.ch.root.visible = true;
    this.menuSpin = spin;
    this.clearRun();
    this.world.update(START_Z - 7, 0, this.camera);
  }
  updateMenu(dt) {
    const r = this.player.ch.root;
    if (this.menuSpin) r.rotation.y += dt * 0.6; else r.rotation.y = damp(r.rotation.y, Math.PI + 0.35 + Math.sin(performance.now() / 2500) * 0.15, 3, dt);
    this.player.an.update(dt, 0);
    const portrait = this.camera.aspect < 1;
    const target = new THREE.Vector3(portrait ? 0 : -1.7, portrait ? 1.3 : 1.3, START_Z - 11.2 - (portrait ? 1.6 : 0));
    if (this.camOverride) { this.camera.position.set(...this.camOverride.pos); this.camera.lookAt(...this.camOverride.look); }
    else {
      this.camera.position.lerp(target, 1 - Math.exp(-6 * dt));
      this.camera.lookAt(portrait ? 0 : -1.7, portrait ? 1.45 : 1.25, START_Z - 5);
    }
    this.world.update(START_Z - 7, dt, this.camera, true);
    this.pShadow.position.set(r.position.x, 0.02, r.position.z);
  }

  /* ---------------- run lifecycle ---------------- */
  clearRun(keepJail = false) {
    if (!keepJail) this.exitJail();
    for (const o of this.obstacles) this.releaseObs(o);
    this.obstacles = []; this.books = [];
    for (const k in this.inst) this.inst[k].count = 0;
    for (const g of this.glows) g.visible = false;
  }
  startRun(levelN) {
    this.clearRun();
    this.world.reset();
    this.ensureSoldier();
    this.lv = getLevel(levelN);
    const base = save.levelObj[levelN] || [0, 0, 0];
    this.objBase = base.slice();
    this.objDone = this.lv.objectives.map((o, i) => base[i] >= o.n);
    this.run = { level: levelN, distance: 0, score: 0, books: { torah: 0, gemara: 0, mishnah: 0, siddur: 0, tehillim: 0 }, booksTotal: 0, booksValue: 0, jumps: 0, slides: 0, jumpCount: 0, slideCount: 0, time: 0, cleanDistance: 0, keter: 0, stumbles: 0 };
    this.p = { lane: 1, prevLane: 1, x: 0, y: 0, vy: 0, z: START_Z + 3, grounded: true, slideT: 0, slideQueued: false, stumbleT: 0, slowT: 0, speed: 0, lean: 0, lastZ: START_Z + 3 };
    this.closeT = 0; this.gap = 4.5; this.sx = 1.05; this.sOff = 1.05;
    this.spawnZ = START_Z - 45; this.bookZ = START_Z - 30; this.occ = [Infinity, Infinity, Infinity];
    this.lineT = 4; this.farT = 0;
    this.cuffedOn = false; this.fadeOut = false; this.caughtSaid = false; this.copSaid2 = false;
    this.state = 'intro'; this.introT = 0; this.paused = false;
    const pr = this.player.ch.root; pr.position.set(0, 0.0, START_Z + 3.0); pr.rotation.set(0, Math.PI, 0); pr.visible = true;
    this.player.an.setMode('sit');
    const sr = this.soldier.ch.root; sr.visible = true; sr.position.set(2.6, 0, START_Z + 7.4); sr.rotation.set(0, Math.PI, 0);
    this.soldier.an.setMode('idle'); this.soldier.an.idleStyle = 'radio';
    this.resetCops(true); this.copSaid = false;
    this.camera.position.set(1.7, 1.9, START_Z - 4.2); this.camPos.copy(this.camera.position);
    this.camLook.set(0, 1.0, START_Z + 3);
    this.introSaid = 0;
    this.emit('say', 'player', pick(rnd, PLAYER_LINES.learn));
    this.player.an.talk = 1.2;
    this.audio.startRunMusic(this.city);
    this.emitHud();
  }

  input(a) {
    if (this.state !== 'play' || this.paused) return;
    const p = this.p;
    if (a === 'left' && p.lane > 0) { p.prevLane = p.lane; p.lane--; this.audio.whoosh(0.6); }
    else if (a === 'right' && p.lane < 2) { p.prevLane = p.lane; p.lane++; this.audio.whoosh(0.6); }
    else if (a === 'up') {
      if (p.grounded) { p.vy = JUMP_V; p.grounded = false; p.slideT = 0; this.run.jumpCount++; this.audio.jump(); }
    } else if (a === 'down') {
      if (p.grounded) { if (p.slideT <= 0) this.audio.slide(); p.slideT = SLIDE_T; this.run.slideCount++; }
      else { p.vy = Math.min(p.vy, -22); p.slideQueued = true; }
    }
  }

  /* ---------------- spawning ---------------- */
  acquireObs(key) {
    const pool = this.pools[key] || (this.pools[key] = []);
    const obj = pool.pop() || this.tpl[key].obj.clone();
    obj.visible = true; obj.rotation.set(0, 0, 0); obj.position.set(0, 0, 0); this.root.add(obj); return obj;
  }
  releaseObs(o) {
    this.root.remove(o.obj);
    if (o.ped) { this.pedPool.push(o.ped); return; }
    (this.pools[o.key] || (this.pools[o.key] = [])).push(o.obj);
  }
  addDeco(key, side, z) {
    const obj = this.acquireObs(key);
    const x = side * (ROAD_HALF + 1.15);
    obj.position.set(x, 0, z); obj.rotation.set(0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
    this.obstacles.push({ key, obj, lane: -1, x, z, len: 1, w: 2, h: 2, kind: 'deco', vz: 0 });
  }
  addObs(key, lane, zFront, extra = {}) {
    const t = this.tpl[key];
    const obj = this.acquireObs(key);
    const o = { key, obj, lane, x: laneX(lane), z: zFront - t.len / 2, len: t.len, w: t.w, h: t.h, kind: t.kind, walkable: !!t.walkable, minY: t.minY || 0, vz: 0, ...extra };
    obj.position.set(o.x, 0, o.z);
    this.obstacles.push(o);
    this.occ[lane] = Math.min(this.occ[lane], o.z - o.len / 2);
    return o;
  }
  pickKey(group) {
    const lv = this.lv;
    const G = {
      soft: ['bin', 'cones', 'bench', 'cart', 'bin'],
      low: ['barrierLow', 'streetBarrier'],
      high: ['overhead'],
      block: ['car0', 'car1', 'car2', 'car3', 'car4', 'car5', 'minivan0', 'minivan1', 'van0', 'van1', 'roadworks'],
    };
    return pick(rnd, G[group]);
  }
  spawnRow() {
    const lv = this.lv; const z = this.spawnZ;
    const avail = [0, 1, 2].filter((l) => this.occ[l] > z + 2.5);
    let used = 0;
    if (avail.length === 0) { this.spawnZ -= 6; return; }
    const shuffle = avail.sort(() => rnd() - 0.5);
    const progress = clamp(this.run.distance / 2500, 0, 1);
    const roll = rnd();
    const passable = () => { const r = rnd(); return r < lv.soft ? this.pickKey('soft') : r < 0.62 ? this.pickKey('low') : this.pickKey('high'); };
    if (roll < 0.16 + lv.combos * 0.2 && avail.length >= 2) {
      // bus "train": one or two lanes of buses, maybe a ramp
      const n = avail.length === 3 && rnd() < 0.35 + lv.combos ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const l = shuffle[i];
        let zf = z;
        if (rnd() < 0.55) { this.addObs('ramp', l, zf); zf -= this.tpl.ramp.len; }
        const busCount = rnd() < 0.3 + progress * 0.3 ? 2 : 1;
        const veh = this.city === 'jerusalem' && rnd() < 0.5 ? 'tram' : 'bus';
        for (let b = 0; b < (veh === 'tram' ? 1 : busCount); b++) { this.addObs(veh, l, zf); zf -= this.tpl[veh].len + 0.4; }
      }
      used = n;
    } else if (roll < 0.28 && lv.moving > 0 && rnd() < lv.moving * 2.2) {
      // oncoming vehicle
      const l = shuffle[0];
      const key = lv.movingCars && rnd() < 0.4 ? 'busMoving' : pick(rnd, ['car0', 'car2', 'car4', 'minivan0', 'van0']);
      const vz = key === 'busMoving' ? rr(6, 8) : rr(7, 10);
      const lead = vz * 2.5;
      const o = this.addObs(key, l, z - lead, { vz });
      this.occ[l] = -Infinity; // keep its lane clear until it passes
      o.clearsOcc = true;
      if (avail.length > 1 && rnd() < lv.multi) this.addObs(passable(), shuffle[1], z);
      used = 1;
    } else if (roll < 0.36 && lv.n >= 2) {
      // pedestrian crossing
      if (this.pedPool.length) {
        const side = rnd() < 0.5 ? -1 : 1;
        const ped = this.pedPool.pop();
        const x0 = side * (ROAD_HALF + 0.6);
        ped.ch.root.position.set(x0, 0, z); ped.ch.root.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        ped.an.setMode('walk');
        this.root.add(ped.ch.root);
        const o = { key: 'ped', ped, obj: ped.ch.root, lane: -1, x: x0, z, len: 0.5, w: 0.6, h: 1.45, kind: 'soft', vx: -side * rr(1.3, 1.8), vz: 0 };
        this.obstacles.push(o);
      }
      if (rnd() < lv.multi) this.addObs(passable(), shuffle[0], z - 2);
      used = 1;
    } else if (roll < 0.47 && avail.length >= 2 && this.run.distance > 60 && rnd() < 0.6) {
      // Haredi protest blocking one or two lanes, with crowds on both sidewalks
      const n = avail.length === 3 && rnd() < 0.45 ? 2 : 1;
      for (let i = 0; i < n; i++) { const o = this.addObs(rnd() < 0.5 ? 'protest0' : 'protest1', shuffle[i], z); if (i === 0) o.protestRow = true; }
      for (const side of [-1, 1]) this.addDeco(rnd() < 0.5 ? 'protest0' : 'protest1', side, z - rr(-1, 2));
      used = n;
    } else {
      // standard row: blockers in up to avail-1 lanes, passables elsewhere
      const nObs = avail.length === 1 ? 1 : (rnd() < lv.multi ? (avail.length === 3 && rnd() < lv.multi * 0.8 ? 3 : 2) : 1);
      let blockersLeft = avail.length - 1;
      for (let i = 0; i < Math.min(nObs, avail.length); i++) {
        const l = shuffle[i];
        let key;
        if (blockersLeft > 0 && rnd() < 0.42 + progress * 0.2) { key = this.pickKey('block'); blockersLeft--; }
        else key = passable();
        this.addObs(key, l, z);
      }
      used = nObs;
    }
    const gap = Math.max(10, this.p.speed * lv.rowTime * rr(0.9, 1.25)) + (used === 0 ? 0 : 0);
    this.spawnZ -= gap;
  }

  surfaceAt(lane, z) {
    let y = 0, kind = 'none';
    for (const o of this.obstacles) {
      if (o.lane !== lane || o.vz) continue;
      const zf = o.z + o.len / 2, zb = o.z - o.len / 2;
      if (z > zf + 1.2 || z < zb - 1.2) continue;
      if (o.kind === 'ramp') { const k = clamp((zf - z) / o.len, 0, 1); y = Math.max(y, k * o.h); kind = 'ramp'; }
      else if (o.kind === 'high') { if (kind === 'none') kind = 'high'; }
      else { y = Math.max(y, o.h); kind = o.walkable ? 'top' : o.kind; }
    }
    return { y, kind };
  }
  spawnBooks() {
    const lv = this.lv; const z0 = this.bookZ;
    const lane = Math.floor(rnd() * 3);
    if (rnd() < lv.torahChance * 3) {
      // a Torah in a tricky spot
      const s = this.surfaceAt(lane, z0);
      this.addBook('torah', lane, s.kind === 'high' ? 0.7 : s.y + 1.1, z0);
    } else {
      const r = rnd();
      const type = r < 0.36 ? 'tehillim' : r < 0.64 ? 'siddur' : r < 0.84 ? 'mishnah' : 'gemara';
      const n = 6 + Math.floor(rnd() * 6);
      for (let i = 0; i < n; i++) {
        const z = z0 - i * 2.3;
        const s = this.surfaceAt(lane, z);
        let y = 0.95;
        if (s.kind === 'high') y = 0.55;
        else if (s.kind === 'ramp' || s.kind === 'top') y = s.y + 0.95;
        else if (s.kind !== 'none') y = s.y + 0.9;
        this.addBook(type, lane, y, z);
      }
    }
    if (lv.rare && rnd() < 0.035) this.addBook('keter', Math.floor(rnd() * 3), 2.4, z0 - 8);
    this.bookZ -= rr(18, 34);
  }
  addBook(type, lane, y, z) { this.books.push({ type, x: laneX(lane), y, z, alive: true, t: 0, ph: rnd() * 6 }); }

  /* ---------------- update ---------------- */
  update(dt) {
    if (this.state === 'menu') { this.updateMenu(dt); return; }
    if (this.paused) return;
    dt = Math.min(dt, 1 / 20);
    if (this.state === 'intro') this.updateIntro(dt);
    else if (this.state === 'play') this.updatePlay(dt);
    else if (this.state === 'dying') this.updateDying(dt);
    else if (this.state === 'jail') this.updateJail(dt);
    else if (this.state === 'over' || this.state === 'complete') this.updateIdleEnd(dt);
    this.updateObstacles(dt);
    this.updateBooks(dt);
    this.updateFx(dt);
    this.world.update(this.p.z, dt, this.camera);
  }

  updateIntro(dt) {
    this.introT += dt; const t = this.introT;
    const pr = this.player.ch.root, sr = this.soldier.ch.root, pa = this.player.an, sa = this.soldier.an;
    if (t > 1.0 && this.introSaid === 0) { this.introSaid = 1; sa.setMode('walk'); }
    if (t > 1.0 && t < 2.4) { sr.position.z -= dt * 1.8; sr.position.x = damp(sr.position.x, 1.2, 2, dt); sa.update(dt, 1.8); }
    else if (t <= 1.0) sa.update(dt, 0);
    if (t > 2.0 && this.introSaid === 1) { this.introSaid = 2; this.say('soldier', SOLDIER_LINES.start[0], true); sa.setMode('catch'); this.audio.radioBeep(); }
    if (t > 2.3 && this.introSaid === 2) { this.introSaid = 3; pa.setMode('startled'); this.say('player', pick(rnd, PLAYER_LINES.start)); pr.position.y = 0; }
    if (t > 3.1 && this.introSaid === 3) { this.introSaid = 4; pa.setMode('run'); sa.setMode('run'); }
    if (t >= 2.4 && t < 3.1) sa.update(dt, 0);
    const p = this.p;
    if (t > 3.1) {
      const k = clamp((t - 3.1) / 1.4, 0, 1);
      p.speed = lerp(6, this.lv.speedStart, k);
      p.z -= p.speed * dt;
      pr.position.z = p.z;
      sr.position.z = Math.min(sr.position.z - p.speed * 1.02 * dt, sr.position.z);
      sr.position.x = damp(sr.position.x, 1.05, 3, dt);
      this.gap = sr.position.z - p.z;
      pa.update(dt, p.speed); sa.update(dt, p.speed);
      const ck = smooth(clamp((t - 3.3) / 1.5, 0, 1));
      const cp = this.playCam();
      const intro = new THREE.Vector3(1.7, 1.9, START_Z - 4.2);
      this.camPos.lerpVectors(intro, cp.pos, ck);
      this.camLook.lerpVectors(new THREE.Vector3(0, 1.0, p.z), cp.look, ck);
      if (t > 4.6) { this.state = 'play'; this.emit('play'); this.say('soldier', pick(rnd, SOLDIER_LINES.radio).replace('{street}', CITIES[this.city].streets[0]), true); this.soldier.an.radio = 2.5; }
    } else {
      pa.update(dt, 0);
      pr.position.y = pa.mode === 'sit' ? -0.0 : 0;
    }
    if (t > 2.7 && !this.copSaid) { this.copSaid = true; this.say('police', pick(rnd, POLICE_LINES.start)); }
    this.followCops(dt, sa.mode === 'run' ? Math.max(p.speed, 6) : sa.mode === 'walk' ? 1.8 : 0, sa.mode === 'catch' ? 'idle' : sa.mode);
    this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook);
    this.pShadow.position.set(pr.position.x, 0.03, pr.position.z);
  }

  playCam() {
    const p = this.p;
    const portrait = this.camera.aspect < 0.85;
    const back = portrait ? 7.4 : 6.2, up = portrait ? 4.3 : 3.4;
    return {
      pos: new THREE.Vector3(p.x * 0.6, up + p.y * 0.6, p.z + back),
      look: new THREE.Vector3(p.x * 0.75, (portrait ? 0.9 : 1.1) + p.y * 0.55, p.z - 7),
    };
  }

  updatePlay(dt) {
    const p = this.p, lv = this.lv, run = this.run;
    run.time += dt;
    const target = Math.min(lv.speedMax, lv.speedStart + lv.accel * run.time);
    p.slowT = Math.max(0, p.slowT - dt);
    p.speed = damp(p.speed, p.slowT > 0 ? target * 0.62 : target, p.slowT > 0 ? 10 : 2, dt);
    p.lastZ = p.z;
    p.z -= p.speed * dt;
    const d = START_Z + 3 - p.z;
    const dd = d - run.distance; run.distance = d; run.cleanDistance += dd;
    // lateral
    const tx = laneX(p.lane);
    const oldX = p.x;
    p.x = damp(p.x, tx, 16, dt);
    p.lean = damp(p.lean, (tx - p.x) * 0.25, 12, dt);
    // vertical
    p.slideT = Math.max(0, p.slideT - dt);
    p.vy -= GRAV * (p.vy < 0 ? 1.25 : 1) * dt;
    p.y += p.vy * dt;
    const support = this.supportAt(p.x, p.z, p.y);
    if (p.y <= support) {
      if (!p.grounded && p.vy < -4) { this.audio.land(); if (p.slideQueued) { p.slideT = SLIDE_T; p.slideQueued = false; this.audio.slide(); } }
      p.y = support; p.vy = 0; p.grounded = true;
    } else if (p.y > support + 0.05) {
      if (p.grounded && p.vy === 0) p.vy = 0; p.grounded = false;
    }
    if (p.grounded && support > 0 && p.y < support) p.y = support;
    this.collide(oldX);
    if (this.state !== 'play') return;
    // spawn
    while (this.spawnZ > p.z - 150) this.spawnRow();
    while (this.bookZ > this.spawnZ + 22) this.spawnBooks();
    // scoring
    run.score = Math.floor((run.distance * 2 + run.booksValue) * lv.multiplier);
    // chase
    this.closeT = Math.max(0, this.closeT - dt * (1 + (1 - lv.chaseDecay * 10)));
    const gapT = this.closeT > 0 ? 2.3 : run.time < 5 ? 4.6 : 15;
    this.gap = damp(this.gap, gapT, this.closeT > 0 ? 3 : 0.5, dt);
    this.chaseLines(dt);
    this.updateCharacters(dt);
    this.checkObjectives();
    // camera
    const cp = this.playCam();
    this.camPos.lerp(cp.pos, 1 - Math.exp(-9 * dt));
    this.camLook.lerp(cp.look, 1 - Math.exp(-12 * dt));
    this.applyCam(dt);
    this.hudT = (this.hudT || 0) - dt;
    if (this.hudT <= 0) { this.hudT = 0.1; this.emitHud(); }
    if (rnd() < dt * 0.04) this.audio.horn();
  }
  /* ---------------- capture cutscene: jail ---------------- */
  inmate(id) {
    if (!this.inmateMap[id]) {
      const c = id === 'redProtester' ? { look: RED_PROTESTER_LOOK, run: {} } : charById(id);
      const ch = buildCharacter(c.look);
      const an = new Animator(ch, c.run);
      this.root.add(ch.root);
      this.inmateMap[id] = { ch, an }; this.inmates.push(this.inmateMap[id]);
    }
    return this.inmateMap[id];
  }
  enterJail() {
    this.clearRun(true);
    if (!this.jail) { this.jail = PR.makeJail(); this.root.add(this.jail.obj); }
    const J = this.jail;
    J.z0 = this.p.z - 2; J.obj.position.set(0, 0, J.z0); J.obj.visible = true; J.gate.position.x = -1.6;
    this.inJail = true; this.state = 'jail'; this.jailT = 0; this.jailStep = 0;
    this.pShadow.visible = false;
    const pa = this.player.an, sa = this.soldier.an;
    pa.cuffed = true; pa.idleStyle = 'none'; this.player.cuffs.set(true); sa.escort = true; sa.idleStyle = 'none';
    this.soldier.ch.root.visible = true; this.player.ch.root.visible = true;
    for (const m of this.inmates) m.ch.root.visible = false;
    const ids = ['redProtester', ...['hasidicMan', 'rabbi', 'olderHaredi'].filter((id) => id !== this.player.id)].slice(0, 3);
    for (const [i, c] of this.cops.entries()) { c.ch.root.visible = true; c.an.grab = i ? -1 : 1; c.an.idleStyle = 'none'; c.an.setMode('walk'); }
    const spots = [[1.5, -3.5, 0, 'sit'], [0.95, -2.2, -0.6, 'read'], [-1.7, -3.3, Math.PI, 'shuckel']];
    ids.forEach((id, i) => {
      const m = this.inmate(id); const [x, z, ry, st] = spots[i];
      m.ch.root.position.set(x, 0, J.z0 + z); m.ch.root.rotation.set(0, ry, 0); m.ch.root.visible = true;
      if (st === 'sit') m.an.setMode('sit'); else { m.an.setMode('idle'); m.an.idleStyle = st; }
      m.act = st;
    });
    this.jailCam(true);
    this.updateJail(0);
    this.emit('fade', false);
  }
  exitJail() {
    if (this.jail) this.jail.obj.visible = false;
    for (const m of this.inmates) m.ch.root.visible = false;
    this.inJail = false;
    if (this.player) { this.player.an.cuffed = false; this.player.an.idleStyle = this.player.def.idle; this.player.cuffs.set(false); }
    if (this.soldier) { this.soldier.an.escort = false; this.soldier.an.idleStyle = 'radio'; for (const c of this.cops) { c.an.grab = 0; c.an.idleStyle = 'radio'; } }
    if (this.pShadow) this.pShadow.visible = true;
  }
  jailCam(snap) {
    const z0 = this.jail.z0, portrait = this.camera.aspect < 1;
    const pos = new THREE.Vector3(portrait ? -0.3 : -0.2, portrait ? 2.3 : 2.1, z0 + (portrait ? 9.0 : 7.4));
    const look = new THREE.Vector3(-0.4, 1.25, z0 - 1.3);
    if (snap) { this.camPos.copy(pos); this.camLook.copy(look); }
    else { this.camPos.lerp(pos, 0.05); this.camLook.lerp(look, 0.05); }
  }
  updateJail(dt) {
    this.jailT += dt; const t = this.jailT, z0 = this.jail.z0;
    const ease = (a, b, x) => smooth(clamp((x - a) / (b - a), 0, 1));
    const pr = this.player.ch.root, sr = this.soldier.ch.root, pa = this.player.an, sa = this.soldier.an;
    const P0 = [-3.1, 3.3], P1 = [-1.6, 0.95], P2 = [-0.25, -1.6];
    const k1 = ease(0, 2.4, t), k2 = ease(2.4, 3.9, t);
    const px = lerp(lerp(P0[0], P1[0], k1), P2[0], k2), pz = lerp(lerp(P0[1], P1[1], k1), P2[1], k2);
    const sxT = lerp(P0[0] - 0.35, P1[0] - 0.45, k1), szT = lerp(P0[1] + 0.75, P1[1] + 0.75, k1);
    const pMove = (t < 2.4) || (t > 2.4 && t < 3.9);
    const ox = pr.position.x, oz = pr.position.z;
    pr.position.set(px, 0, z0 + pz);
    const sox = sr.position.x, soz = sr.position.z;
    sr.position.set(sxT, 0, z0 + szT);
    const face = (r, dx, dz, fallback, rate) => { const tgt = Math.hypot(dx, dz) > 1e-4 ? Math.atan2(dx, dz) : fallback; let d = tgt - r.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); r.rotation.y += d * Math.min(1, rate * Math.max(dt, 0.016)); };
    if (dt === 0) { pr.rotation.set(0, Math.atan2(P1[0] - P0[0], P1[1] - P0[1]), 0); sr.rotation.set(0, pr.rotation.y, 0); }
    else {
      face(pr, pMove ? px - ox : 0, pMove ? z0 + pz - oz : 0, 0, 8);
      face(sr, t < 2.4 ? sxT - sox : 0, t < 2.4 ? z0 + szT - soz : 0, Math.atan2(P2[0] - P1[0], P2[1] - P1[1]), 6);
    }
    if (pMove) { if (pa.mode !== 'walk') pa.setMode('walk'); } else if (pa.mode !== 'idle') pa.setMode('idle');
    if (t < 2.4) { if (sa.mode !== 'walk') sa.setMode('walk'); } else if (sa.mode !== 'idle') { sa.setMode('idle'); }
    if (t > 2.6) sa.escort = false;
    pa.update(dt, pMove ? 1.4 : 0); sa.update(dt, t < 2.4 ? 1.4 : 0);
    const ry = pr.rotation.y, lx = Math.cos(ry), lz = -Math.sin(ry);
    const STAND = [[2.2, 1.9], [-3.3, 1.2]];
    this.cops.forEach((c, i) => {
      const r = c.ch.root, sgn = i ? 1 : -1;
      const hx = px + sgn * 0.48 * lx, hz = pz + sgn * 0.48 * lz;
      if (t < 2.4) {
        const ox2 = r.position.x, oz2 = r.position.z;
        r.position.set(hx, 0, z0 + hz);
        if (dt === 0) r.rotation.set(0, ry, 0); else face(r, r.position.x - ox2, r.position.z - oz2, ry, 8);
        if (c.an.mode !== 'walk') c.an.setMode('walk');
      } else {
        c.an.grab = 0;
        const k = ease(2.5, 4.2, t);
        if (c.from === undefined || t < 2.45) c.from = [r.position.x - z0 * 0, r.position.z - z0];
        const ox2 = r.position.x, oz2 = r.position.z;
        r.position.set(lerp(c.from[0], STAND[i][0], k), 0, z0 + lerp(c.from[1], STAND[i][1], k));
        const moving = k > 0 && k < 1;
        face(r, moving ? r.position.x - ox2 : 0, moving ? r.position.z - oz2 : 0, Math.PI, 5);
        if (moving) { if (c.an.mode !== 'walk') c.an.setMode('walk'); } else if (c.an.mode !== 'idle') { c.an.setMode('idle'); c.an.idleStyle = i ? 'none' : 'radio'; }
      }
      c.an.update(dt, c.an.mode === 'walk' ? 1.4 : 0);
    });
    if (t < 2.4) for (const c of this.cops) c.from = undefined;
    for (const m of this.inmates) if (m.ch.root.visible) m.an.update(dt, 0);
    this.jail.gate.position.x = lerp(-1.6, 0, ease(3.9, 4.5, t));
    if (this.jailStep === 0 && t > 4.5) { this.jailStep = 1; this.audio.gate(); this.shake = 0.35; }
    if (this.jailStep === 1 && t > 5.0) { this.jailStep = 2; this.soldier.an.idleStyle = 'radio'; this.say('soldier', pick(rnd, SOLDIER_LINES.jail), true); this.soldier.an.radio = 2; }
    if (this.jailStep === 2 && t > 6.4) {
      this.jailStep = 3; this.say('inmate', pick(rnd, INMATE_LINES));
      const dancer = this.inmates.find((m) => m.ch.root.visible && m.act === 'shuckel'); if (dancer) { dancer.an.idleStyle = 'dance'; dancer.ch.root.rotation.y = 0.4; }
    }
    if (this.jailStep === 3 && t > 8.0 && this.state === 'jail') { this.jailStep = 4; this.finish(); }
    this.jailCam(dt === 0);
    this.applyCam(Math.max(dt, 0.001));
  }
  applyCam(dt) {
    this.shake = Math.max(0, this.shake - dt * 2.5);
    const s = this.shake * this.shake * 0.35;
    this.camera.position.set(this.camPos.x + (rnd() - 0.5) * s, this.camPos.y + (rnd() - 0.5) * s, this.camPos.z);
    const fovT = (this.camera.aspect < 0.85 ? 72 : 60) + clamp((this.p.speed - 12) * 0.35, 0, 8);
    if (Math.abs(this.camera.fov - fovT) > 0.05) { this.camera.fov = damp(this.camera.fov, fovT, 3, dt); this.camera.updateProjectionMatrix(); }
    this.camera.lookAt(this.camLook);
  }

  supportAt(x, z, y) {
    let s = 0;
    for (const o of this.obstacles) {
      if (!(o.walkable || o.kind === 'ramp')) continue;
      if (Math.abs(x - o.x) > o.w / 2 + 0.05) continue;
      const zf = o.z + o.len / 2, zb = o.z - o.len / 2;
      if (z > zf + 0.2 || z < zb - 0.2) continue;
      if (o.kind === 'ramp') { const k = clamp((zf - z) / o.len, 0, 1); const h = k * o.h; if (y >= h - 0.7) s = Math.max(s, h); }
      else if (y >= o.h - 0.35) s = Math.max(s, o.h);
    }
    return s;
  }

  collide(oldX) {
    const p = this.p;
    const top = p.y + (p.slideT > 0 ? 0.8 : 1.7);
    for (const o of this.obstacles) {
      if (o.hit || o.kind === 'deco') continue;
      const zf = o.z + o.len / 2, zb = o.z - o.len / 2;
      // passed: count jumps/slides over obstacles in the player's lane
      if (!o.passed && p.z < zb) {
        o.passed = true;
        if (o.protestRow) this.protestPass();
        if (Math.abs(p.x - o.x) < o.w / 2 + 0.2) {
          if ((o.kind === 'soft' || o.kind === 'block') && !o.walkable && p.y > 0.3) this.run.jumps++;
          else if (o.kind === 'high' && p.slideT > 0) this.run.slides++;
        }
      }
      if (p.z - 0.25 > zf || p.z + 0.25 < zb) continue;
      if (Math.abs(p.x - o.x) > o.w / 2 + PW) continue;
      if (o.kind === 'ramp') {
        const h = clamp((zf - p.z) / o.len, 0, 1) * o.h;
        if (p.y < h - 0.7) this.sideHit(o, oldX);
        continue;
      }
      if (o.kind === 'high') { if (top > o.minY + 0.05 && p.y < o.h) this.crash(o); continue; }
      if (p.y >= o.h - 0.1) continue;
      if (o.walkable && p.y >= o.h - 0.35) continue;
      const wasFront = p.lastZ - 0.25 > zf + o.vz * 0.05 || (o.vz && p.lastZ - 0.25 > zf - o.vz * 0.05);
      if (wasFront || p.lastZ - 0.25 > zf - (p.speed + o.vz) * 0.034) {
        if (o.kind === 'soft') this.softHit(o); else this.crash(o);
      } else this.sideHit(o, oldX);
      if (this.state !== 'play') return;
    }
  }
  sideHit(o, oldX) {
    const p = this.p;
    p.lane = p.prevLane === p.lane ? clamp(p.lane + (p.x < o.x ? -1 : 1), 0, 2) : p.prevLane;
    p.prevLane = p.lane;
    p.x = oldX + (p.x < o.x ? -0.15 : 0.15);
    this.stumble(o, 0.35);
  }
  softHit(o) {
    o.hit = true; o.fly = { vy: 6, vz: -this.p.speed * 0.6, vx: (rnd() - 0.5) * 6, rx: rr(-6, 6), rz: rr(-6, 6) };
    if (o.ped) o.ped.an.setMode('startled');
    this.audio.thud(o.ped ? 0.6 : 1);
    this.stumble(o, 1);
  }
  stumble(o, strength) {
    const p = this.p;
    this.run.stumbles++; this.run.cleanDistance = 0;
    this.shake = 0.6 * strength + 0.3;
    this.audio.stumble();
    if (this.closeT > 0) { this.caught('stumble'); return; }
    p.slowT = 0.5 * strength + 0.25;
    p.stumbleT = 0.5;
    this.closeT = 7.5;
    this.say('player', pick(rnd, PLAYER_LINES.hit));
    setTimeout(() => { if (this.state === 'play') this.say('soldier', pick(rnd, SOLDIER_LINES.close), true); }, 500);
    this.emit('warn');
  }
  crash(o) {
    this.shake = 1.4;
    this.audio.crash();
    this.p.vy = Math.max(this.p.vy, 0);
    this.caught('crash');
  }
  caught(why) {
    const p = this.p;
    this.state = 'dying'; this.dieT = 0; this.dieWhy = why;
    this.player.an.setMode('fall');
    this.soldier.an.setMode('run');
    this.say('player', pick(rnd, PLAYER_LINES.hit));
    p.vy = Math.min(p.vy, 0);
    this.emit('dying');
  }
  updateDying(dt) {
    const p = this.p; this.dieT += dt;
    p.speed = damp(p.speed, 0, 5, dt);
    if (this.dieWhy === 'crash') p.speed = Math.min(p.speed, 1);
    p.z -= p.speed * dt;
    p.vy -= GRAV * dt; p.y = Math.max(this.supportAt(p.x, p.z, p.y), p.y + p.vy * dt); if (p.y <= this.supportAt(p.x, p.z, p.y)) p.vy = 0;
    this.gap = damp(this.gap, 1.0, 2.5, dt);
    if (this.gap < 1.6 && !this.cuffedOn && this.soldier.an.mode !== 'catch') { this.soldier.an.setMode('catch'); this.audio.radioBeep(); }
    if (this.dieT > 1.1 && !this.caughtSaid) { this.caughtSaid = true; this.say('soldier', pick(rnd, SOLDIER_LINES.caught), true); this.soldier.an.radio = 2; }
    this.updateCharacters(dt);
    const cp = this.playCam();
    cp.pos.x += 2.2; cp.pos.z -= 1.5; cp.pos.y -= 0.8;
    cp.look.set(p.x, 1 + p.y, p.z + 1);
    this.camPos.lerp(cp.pos, 1 - Math.exp(-3 * dt)); this.camLook.lerp(cp.look, 1 - Math.exp(-4 * dt));
    this.applyCam(dt);
    if (this.dieT > 1.5 && !this.cuffedOn) {
      this.cuffedOn = true;
      const pa = this.player.an; pa.setMode('idle'); pa.idleStyle = 'none'; pa.cuffed = true; this.player.cuffs.set(true);
      this.soldier.an.setMode('idle'); this.soldier.an.escort = true;
      this.audio.cuffs();
      setTimeout(() => { if (this.state === 'dying') this.say('player', pick(rnd, PLAYER_LINES.cuffed)); }, 350);
    }
    if (this.dieT > 2.3 && !this.copSaid2) { this.copSaid2 = true; this.say('police', pick(rnd, POLICE_LINES.grab)); }
    if (this.dieT > 3.3 && !this.fadeOut) { this.fadeOut = true; this.emit('fade', true); }
    if (this.dieT > 3.85) this.enterJail();
  }
  updateIdleEnd(dt) {
    if (this.inJail) { this.updateJail(dt); return; }
    this.updateCharacters(dt);
    this.applyCam(dt);
  }

  updateCharacters(dt) {
    const p = this.p, pa = this.player.an, pr = this.player.ch.root;
    if (this.state === 'play') {
      p.stumbleT = Math.max(0, p.stumbleT - dt);
      if (p.stumbleT > 0) pa.setMode('stumble');
      else if (p.slideT > 0) pa.setMode('slide');
      else if (!p.grounded) pa.setMode('jump');
      else pa.setMode('run');
    }
    pa.update(dt, p.speed, p.vy);
    pr.position.set(p.x, p.y, p.z);
    pr.rotation.set(0, Math.PI - p.lean * 0.9, -p.lean * 0.5);
    const sp = this.supportAt(p.x, p.z, p.y);
    this.pShadow.position.set(p.x, sp + 0.03, p.z); const sc = clamp(1 - (p.y - sp) * 0.25, 0.4, 1); this.pShadow.scale.set(sc, sc, sc);
    // soldier
    const sr = this.soldier.ch.root, sa = this.soldier.an;
    this.sOff = damp(this.sOff || 1.05, p.lane === 2 ? -1.05 : 1.05, 2.5, dt);
    this.sx = damp(this.sx, p.x + this.sOff * clamp((this.gap - 1.2) / 2, 0, 1), 4, dt);
    const sz = p.z + this.gap;
    sr.visible = this.gap < 12;
    const sy = this.supportAt(this.sx, sz, 5);
    sr.position.set(this.sx, damp(sr.position.y, sy, 10, dt), sz);
    sr.rotation.y = Math.PI - (p.x - this.sx) * 0.15;
    if (this.state === 'play') sa.setMode('run');
    sa.update(dt, this.state === 'dying' ? Math.max(p.speed, 4) : p.speed);
    if (this.state === 'dying') { if (this.gap > 1.0) sr.position.z = p.z + this.gap; }
    if (this.state === 'dying') this.copsGrab(dt);
    else this.followCops(dt, p.speed, this.state === 'play' ? 'run' : null);
  }
  copsGrab(dt) {
    const p = this.p, k = smooth(clamp((this.dieT - 0.3) / 1.1, 0, 1));
    for (const c of this.cops) {
      const r = c.ch.root, sr = this.soldier.ch.root;
      const fx = this.copX(c, sr.position.x), fz = sr.position.z + c.dz;
      r.visible = true;
      r.position.set(lerp(fx, p.x + c.side * 0.48, k), damp(r.position.y, p.y, 8, dt), lerp(fz, p.z + 0.12, k));
      r.rotation.set(0, Math.PI, 0);
      if (k < 0.98) c.an.setMode('run'); else { c.an.setMode('idle'); c.an.idleStyle = 'none'; c.an.grab = c.side; }
      c.an.update(dt, k < 0.98 ? Math.max(p.speed, 4) : 0);
    }
  }

  chaseLines(dt) {
    this.lineT -= dt;
    if (this.lineT > 0) return;
    this.lineT = rr(7, 12);
    let pool = SOLDIER_LINES.chase;
    if (this.closeT > 0) pool = SOLDIER_LINES.close;
    else if (this.run.time > 40 && rnd() < 0.3) pool = SOLDIER_LINES.far;
    else if (rnd() < 0.4) { pool = SOLDIER_LINES.radio; this.soldier.an.radio = 2.2; }
    const streets = CITIES[this.city].streets;
    if (rnd() < 0.25 && this.closeT <= 0) { this.say('police', pick(rnd, POLICE_LINES.chase)); return; }
    this.say('soldier', pick(rnd, pool).replace('{street}', pick(rnd, streets)), true);
  }
  protestPass() {
    this.closeT = Math.max(0, this.closeT - 4);
    this.gap = Math.min(this.gap + 3, 16);
    this.say('soldier', pick(rnd, SOLDIER_LINES.protest), true);
  }
  say(who, text, radio = false) {
    if (who === 'soldier') { this.soldier.an.talk = 1.4; if (radio) this.audio.radioBeep(); }
    else if (who === 'player') this.player.an.talk = 1.0;
    else if (who === 'police') { this.cops[0].an.talk = 1.4; this.audio.radioBeep(); }
    this.audio.voice(who, text, radio);
    this.emit('say', who, text);
  }

  updateObstacles(dt) {
    const pz = this.p ? this.p.z : START_Z;
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      if (o.vz && this.state !== 'over') { o.z += o.vz * dt; o.obj.position.z = o.z; }
      if (o.key === 'protest0' || o.key === 'protest1') {
        o.obj.position.y = Math.abs(Math.sin(performance.now() / 190 + o.z)) * 0.045;
        if (o.protestRow && !o.chanted && this.state === 'play' && o.z > pz - 55) { o.chanted = true; this.audio.chant(); this.say('crowd', pick(rnd, CROWD_LINES)); }
      }
      if (o.ped) {
        if (!o.hit) { o.x += o.vx * dt; o.obj.position.x = o.x; o.ped.an.update(dt, Math.abs(o.vx)); if (Math.abs(o.x) > ROAD_HALF + 1.5) o.vx = 0; }
      }
      if (o.fly) {
        o.fly.vy -= GRAV * dt;
        o.obj.position.x += o.fly.vx * dt; o.obj.position.y = Math.max(0, o.obj.position.y + o.fly.vy * dt); o.obj.position.z += o.fly.vz * dt;
        o.obj.rotation.x += o.fly.rx * dt; o.obj.rotation.z += o.fly.rz * dt;
        if (o.ped) o.ped.an.update(dt, 0);
      }
      if (o.z - o.len / 2 > pz + 12) {
        this.releaseObs(o); this.obstacles[i] = this.obstacles[this.obstacles.length - 1]; this.obstacles.pop();
        if (o.clearsOcc) this.occ[o.lane] = Infinity;
      }
    }
    // recompute lane occupancy from long static obstacles
    if (this.state === 'play') {
      const occ = [Infinity, Infinity, Infinity];
      for (const o of this.obstacles) if (o.lane >= 0) occ[o.lane] = Math.min(occ[o.lane], o.clearsOcc ? -Infinity : o.z - o.len / 2);
      this.occ = occ;
    }
  }

  updateBooks(dt) {
    const p = this.p; const counts = {}; for (const k in this.inst) counts[k] = 0;
    const now = performance.now() / 1000;
    const pc = p ? new THREE.Vector3(p.x, p.y + 0.9, p.z) : null;
    for (let i = this.books.length - 1; i >= 0; i--) {
      const b = this.books[i];
      if (p && b.z > p.z + 10) { this.books[i] = this.books[this.books.length - 1]; this.books.pop(); continue; }
      let sc = 1, x = b.x, y = b.y + Math.sin(now * 3 + b.ph) * 0.08, z = b.z;
      if (b.alive && p && this.state === 'play') {
        if (Math.abs(pc.z - b.z) < 0.9 && Math.abs(pc.x - b.x) < 0.95 && Math.abs(pc.y - b.y) < 1.15) this.collect(b);
      }
      if (!b.alive) {
        b.t += dt; const k = b.t / 0.3;
        if (k >= 1) { this.books[i] = this.books[this.books.length - 1]; this.books.pop(); continue; }
        x = lerp(b.x, p.x, k); y = lerp(b.y, p.y + 2.6, k); z = lerp(b.z, p.z - 0.5, k); sc = 1 - k * 0.7;
      }
      const m = this.inst[b.type]; const idx = counts[b.type]++;
      if (idx >= m.instanceMatrix.count) continue;
      const big = b.type === 'torah' ? 1.25 : b.type === 'keter' ? 1.5 : 1.15;
      this._e.set(b.type === 'torah' ? 0 : -0.12, now * 2.2 + b.ph, b.type === 'torah' ? Math.sin(now * 2 + b.ph) * 0.15 : 0.1);
      this._q.setFromEuler(this._e); this._s.setScalar(sc * big); this._p.set(x, y, z);
      this._m.compose(this._p, this._q, this._s); m.setMatrixAt(idx, this._m);
    }
    for (const k in this.inst) { this.inst[k].count = Math.min(counts[k], this.inst[k].instanceMatrix.count); this.inst[k].instanceMatrix.needsUpdate = true; }
    // glow halos on torah/keter
    let gi = 0;
    for (const b of this.books) {
      if (gi >= this.glows.length) break;
      if (!b.alive || (b.type !== 'torah' && b.type !== 'keter')) continue;
      const g = this.glows[gi++]; g.visible = true; g.position.set(b.x, b.y, b.z - 0.2); const s = 2.2 + Math.sin(now * 4) * 0.2; g.scale.set(s, s, 1);
    }
    for (; gi < this.glows.length; gi++) this.glows[gi].visible = false;
  }
  collect(b) {
    b.alive = false; b.t = 0;
    const run = this.run;
    if (b.type === 'keter') { run.keter++; run.booksValue += RARE.value; this.audio.collect(5); this.emit('collect', 'keter', RARE.value); }
    else {
      run.books[b.type]++; run.booksTotal++; run.booksValue += BOOKS[b.type].value;
      this.audio.collect(BOOK_ORDER.length - BOOK_ORDER.indexOf(b.type));
      this.emit('collect', b.type, BOOKS[b.type].value);
    }
    this.burst(b.x, b.y, b.z, b.type === 'torah' || b.type === 'keter' ? 10 : 4);
  }
  burst(x, y, z, n) {
    let k = 0;
    for (const s of this.sparks) {
      if (s.t > 0) continue;
      s.t = 0.5; s.s.visible = true; s.s.position.set(x, y, z); s.v.set(rr(-3, 3), rr(1, 5), rr(-3, 3)); s.s.material.opacity = 1;
      if (++k >= n) break;
    }
  }
  updateFx(dt) {
    for (const s of this.sparks) {
      if (s.t <= 0) continue;
      s.t -= dt; s.v.y -= 8 * dt; s.s.position.addScaledVector(s.v, dt);
      if (this.p) s.s.position.z -= this.p.speed * dt * 0.8;
      const sc = 0.5 * s.t / 0.5 + 0.15; s.s.scale.set(sc, sc, 1); s.s.material.opacity = clamp(s.t / 0.5, 0, 1);
      if (s.t <= 0) s.s.visible = false;
    }
  }

  /* ---------------- objectives / results ---------------- */
  objValues() {
    return this.lv.objectives.map((o, i) => {
      const v = objectiveValue(o, this.run);
      return CUMULATIVE[o.type] ? this.objBase[i] + v : Math.max(this.objBase[i], v);
    });
  }
  checkObjectives() {
    const vals = this.objValues();
    let all = true;
    this.lv.objectives.forEach((o, i) => {
      if (!this.objDone[i] && vals[i] >= o.n) { this.objDone[i] = true; this.audio.objective(); this.emit('objective', i); }
      if (!this.objDone[i]) all = false;
    });
    if (all && !this.completeFired) { this.completeFired = true; this.completeLevel(); }
  }
  commitRun() {
    const run = this.run, st = save.stats;
    for (const k of BOOK_ORDER) { save.wallet[k] += run.books[k]; st.byType[k] += run.books[k]; }
    save.keter += run.keter;
    st.runs++; st.totalDistance += Math.floor(run.distance); st.totalBooks += run.booksTotal;
    st.jumps += run.jumpCount; st.slides += run.slideCount; st.playTime += Math.floor(run.time); st.stumbles += run.stumbles;
    const best = run.score > st.highScore; if (best) st.highScore = run.score;
    st.bestDistance = Math.max(st.bestDistance, Math.floor(run.distance));
    save.levelObj[run.level] = this.objValues().map((v, i) => Math.min(v, this.lv.objectives[i].n));
    persist();
    return best;
  }
  completeLevel() {
    this.state = 'complete';
    const best = this.commitRun();
    const lvN = this.run.level;
    const reward = this.lv.reward;
    for (const k in reward) save.wallet[k] += reward[k];
    save.levelDone[lvN] = true;
    save.maxLevel = Math.max(save.maxLevel, lvN + 1);
    save.level = lvN + 1;
    save.stats.bestLevel = Math.max(save.stats.bestLevel, lvN + 1);
    persist();
    this.player.an.setMode('celebrate');
    this.soldier.an.setMode('idle'); this.soldier.an.idleStyle = 'radio';
    for (const c of this.cops) { c.an.setMode('idle'); c.an.idleStyle = 'radio'; }
    this.say('soldier', pick(rnd, SOLDIER_LINES.far), true);
    this.audio.fanfare();
    this.emit('complete', { run: this.run, level: this.lv, reward, best });
  }
  finish() {
    this.state = 'over';
    const best = this.commitRun();
    save.stats.caught++; persist();
    if (!this.inJail) { this.player.an.setMode('fall'); this.soldier.an.setMode('victory'); for (const c of this.cops) c.an.setMode('victory'); }
    this.audio.stopMusic(); this.audio.caught();
    this.emit('over', { run: this.run, level: this.lv, best, objVals: this.objValues(), objDone: this.objDone.slice() });
  }
  emitHud() {
    if (!this.run) return;
    this.emit('hud', { run: this.run, lv: this.lv, objVals: this.objValues(), objDone: this.objDone, chase: this.closeT > 0 ? 1 : clamp(1 - (this.gap - 2.3) / 12.7, 0, 1), speed: this.p.speed });
  }
}
