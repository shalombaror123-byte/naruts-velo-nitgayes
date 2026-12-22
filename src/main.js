import '@fontsource/rubik/400.css';
import '@fontsource/rubik/500.css';
import '@fontsource/rubik/700.css';
import '@fontsource/rubik/800.css';
import '@fontsource/rubik/900.css';
import '@fontsource/secular-one/400.css';
import '@fontsource/frank-ruhl-libre/700.css';
import '@fontsource/frank-ruhl-libre/900.css';
import './style.css';
import * as THREE from 'three';
import { save, persist } from './save.js';
import { World } from './world.js';
import { Game } from './game.js';
import { AudioSys } from './audio.js';
import { UI } from './ui.js';
import { getLevel } from './data.js';
import { loadAssets, loadEnvironment } from './assets.js';

const canvas = document.getElementById('gl');
const ui = new UI(document.getElementById('ui'), {});
ui.loading(true, 'טוען את השכונה...');

function pickQuality() {
  if (save.settings.quality !== 'auto') return save.settings.quality;
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && window.innerWidth < 1100);
  return mobile ? 'low' : 'high';
}
let quality = pickQuality();
const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'low', powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1400);
let pixelCap = quality === 'low' ? 1.25 : 2;
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelCap));
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = camera.aspect < 0.85 ? 72 : 60; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize); resize();

const audio = new AudioSys(save.settings);
const world = new World(scene, renderer);
const game = new Game(scene, camera, world, audio);

const A = ui.a = {
  click: () => { audio.unlock(); audio.onEnter(); audio.click(); },
  menuView: (v) => { game.menuSpin = v === 'shop';  if (game.state !== 'menu') { game.menuPose(v === 'shop'); } },
  preview: (id) => { game.setCharacter(id); },
  purchase: () => { audio.fanfare(); },
  setCity: async (id) => {
    save.city = id; persist();
    ui.loading(true, 'נוסעים ל' + (id === 'jerusalem' ? 'ירושלים' : 'בני ברק') + '...');
    await new Promise((r) => setTimeout(r, 60));
    world.build(id, quality); game.prepare(id); game.menuPose();
    ui.loading(false); ui.cities();
  },
  play: () => {
    audio.unlock();
    if (game.player.id !== save.selected) game.setCharacter(save.selected);
    const lv = getLevel(save.level);
    ui.hud(lv);
    game.startRun(save.level);
    if (!save.seenIntro) { save.seenIntro = true; persist(); ui.tutorial(); }
  },
  pause: () => { if (game.state === 'play' || game.state === 'intro') { game.paused = true; audio.stopMusic(); ui.pause(); } },
  resume: () => { game.paused = false; audio.startRunMusic(); ui.resumeHud(); last = performance.now(); },
  restart: () => { game.paused = false; A.play(); },
  toMenu: () => { game.paused = false; if (game.state === 'play' || game.state === 'intro' || game.state === 'dying' || game.state === 'jail') game.commitRun(); game.setCharacter(save.selected); game.menuPose(); audio.startMenuMusic(); ui.menu(); },
  settingsChanged: (q) => {
    audio.apply();
    if (q) { quality = pickQuality(); pixelCap = quality === 'low' ? 1.25 : 2; resize(); world.sun.shadow.mapSize.set(quality === 'low' ? 1024 : 2048, quality === 'low' ? 1024 : 2048); if (world.sun.shadow.map) { world.sun.shadow.map.dispose(); world.sun.shadow.map = null; } }
  },
  reset: () => { game.setCharacter(save.selected); if (world.city !== save.city) { world.build(save.city, quality); game.prepare(save.city); } game.menuPose(); ui.menu(); ui.toast('ההתקדמות אופסה'); },
};

game.on.hud = (d) => ui.updateHud(d);
game.on.say = (who, text) => ui.bubble(who, text);
game.on.collect = (type, v) => ui.pop(type, v);
game.on.objective = (i) => ui.objectiveDone(i, game.lv);
game.on.warn = () => ui.warn();
game.on.fade = (v) => ui.fade(v);
game.on.over = (r) => setTimeout(() => ui.gameOver(r), 250);
game.on.complete = (r) => setTimeout(() => ui.levelComplete(r), 500);

/* ---------- input ---------- */
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', Space: 'up', ArrowDown: 'down', KeyS: 'down' };
window.addEventListener('keydown', (e) => {
  if (KEYS[e.code]) { e.preventDefault(); if (!e.repeat) game.input(KEYS[e.code]); return; }
  if (e.code === 'Escape' || e.code === 'KeyP') { if (game.paused) A.resume(); else A.pause(); }
  if (game.state === 'menu' && document.querySelector('.screen.shop')) { if (e.code === 'ArrowLeft') ui.shopGo(1); }
});
let sw = null;
for (const ev of ['touchend', 'click', 'keydown']) window.addEventListener(ev, () => audio.unlock(), { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden && audio.ctx) audio.unlock(); });
window.addEventListener('pointerdown', (e) => { if (e.target.closest('button, .scroll, .card')) return; sw = { x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now() }; audio.unlock(); });
window.addEventListener('pointermove', (e) => {
  if (!sw || e.pointerId !== sw.id) return;
  const dx = e.clientX - sw.x, dy = e.clientY - sw.y; const th = Math.max(24, Math.min(window.innerWidth, window.innerHeight) * 0.045);
  if (Math.abs(dx) < th && Math.abs(dy) < th) return;
  const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  if (game.state === 'menu' && document.querySelector('.screen.shop') && (dir === 'left' || dir === 'right')) ui.shopGo(dir === 'left' ? 1 : -1);
  else game.input(dir);
  sw.x = e.clientX; sw.y = e.clientY; sw.used = true;
});
const endSwipe = (e) => { if (sw && e.pointerId === sw.id) sw = null; };
window.addEventListener('pointerup', endSwipe); window.addEventListener('pointercancel', endSwipe);
document.addEventListener('visibilitychange', () => { if (document.hidden) A.pause(); });
window.addEventListener('contextmenu', (e) => e.preventDefault());

/* ---------- loop ---------- */
let last = performance.now();
let fpsAcc = 0, fpsN = 0, lowFrames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  game.update(dt);
  renderer.render(scene, camera);
  // adaptive resolution when quality is auto
  if (save.settings.quality === 'auto' && game.state === 'play' && !game.paused) {
    fpsAcc += dt; fpsN++;
    if (fpsAcc > 2) { const fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; if (fps < 45 && pixelCap > 0.75) { lowFrames++; if (lowFrames >= 1) { pixelCap = Math.max(0.75, pixelCap - 0.25); resize(); lowFrames = 0; } } }
  }
}

async function boot() {
  try { await Promise.all(['400 20px Rubik', '700 20px Rubik', '400 20px "Secular One"', '700 20px "Frank Ruhl Libre"', '900 20px "Frank Ruhl Libre"'].map((f) => document.fonts.load(f, 'אבג'))); } catch { /* fonts optional */ }
  const [, env] = await Promise.all([loadAssets(), loadEnvironment(renderer)]);
  world.env = env;
  world.build(save.city, quality);
  game.prepare(save.city);
  game.setCharacter(save.selected);
  game.menuPose();
  renderer.compile(scene, camera);
  ui.menu();
  audio.startMenuMusic();
  requestAnimationFrame(frame);
  ui.loading(false);
}
boot();
window.__game = game; window.__A = A; window.__save = save; window.__renderer = renderer; window.__scene = scene;
