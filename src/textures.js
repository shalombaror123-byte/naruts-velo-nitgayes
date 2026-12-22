import * as THREE from 'three';
import { makeCanvas, canvasTex, speckle, shade, rng, pick } from './utils.js';
import { IMG } from './assets.js';

export const FONT_SIGN = '"Secular One", "Rubik", "Arial Hebrew", Arial, sans-serif';
export const FONT_UI = '"Rubik", "Arial Hebrew", Arial, sans-serif';
export const FONT_SERIF = '"Frank Ruhl Libre", "David", "Times New Roman", serif';

const cache = new Map();
function tileImg(x, img, cw, ch, tw, th = tw, alpha = 1, op = 'source-over') {
  if (!img) return false;
  x.save(); x.globalAlpha = alpha; x.globalCompositeOperation = op;
  for (let yy = 0; yy < ch; yy += th) for (let xx = 0; xx < cw; xx += tw) x.drawImage(img, xx, yy, tw, th);
  x.restore(); return true;
}
/** Draws one real pashkevil (Wikimedia Commons photo) from the atlas. */
function drawPashkevil(x, i, px, py, pw, ph) {
  if (!IMG.posters) return false;
  x.drawImage(IMG.posters, (i % 6) * 256, 0, 256, 342, px, py, pw, ph); return true;
}
const memo = (key, fn) => { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); };

function fitText(ctx, text, maxW, size, font, weight = '700') {
  let s = size;
  do { ctx.font = `${weight} ${s}px ${font}`; s -= 2; } while (ctx.measureText(text).width > maxW && s > 8);
}

/* ---------------- generic ---------------- */
export function leafTex(hue = 0) {
  return memo('leaf' + hue, () => {
    const [c, x] = makeCanvas(256, 256); const r = rng(11 + hue);
    for (let i = 0; i < 900; i++) {
      const px = 128 + (r() - 0.5) * 230 * Math.sqrt(r()), py = 128 + (r() - 0.5) * 230 * Math.sqrt(r());
      x.save(); x.translate(px, py); x.rotate(r() * Math.PI * 2);
      x.fillStyle = `hsl(${95 + hue * 8 + r() * 25},${35 + r() * 25}%,${18 + r() * 24}%)`;
      x.beginPath(); x.ellipse(0, 0, 5 + r() * 4, 2.4 + r() * 1.6, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = 'rgba(255,255,230,0.18)'; x.beginPath(); x.ellipse(-1, -1, 3, 1, 0, 0, Math.PI * 2); x.fill();
      x.restore();
    }
    return canvasTex(c);
  });
}
export function hairTex() {
  return memo('hair', () => {
    const [c, x] = makeCanvas(128, 256);
    x.fillStyle = '#bdbdbd'; x.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 700; i++) {
      const v = 120 + Math.random() * 135 | 0;
      x.strokeStyle = `rgb(${v},${v},${v})`; x.lineWidth = 0.6 + Math.random() * 1.4; x.globalAlpha = 0.6;
      const sx = Math.random() * 128; x.beginPath(); x.moveTo(sx, Math.random() * 40 - 20);
      x.bezierCurveTo(sx + Math.random() * 16 - 8, 80, sx + Math.random() * 16 - 8, 170, sx + Math.random() * 10 - 5, 256 + Math.random() * 20); x.stroke();
    }
    x.globalAlpha = 1;
    return canvasTex(c, { repeat: true });
  });
}
export function furTex() {
  return memo('fur', () => {
    const [c, x] = makeCanvas(256, 64);
    x.fillStyle = '#7a7a7a'; x.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 1600; i++) {
      const v = 70 + Math.random() * 185 | 0;
      x.strokeStyle = `rgb(${v},${v},${v})`; x.lineWidth = 1 + Math.random() * 1.5; x.globalAlpha = 0.5;
      const sx = Math.random() * 256, sy = Math.random() * 64;
      x.beginPath(); x.moveTo(sx, sy); x.quadraticCurveTo(sx + 4, sy - 6, sx + Math.random() * 8 - 4, sy - 12); x.stroke();
    }
    x.globalAlpha = 1;
    const t = canvasTex(c, { repeat: true }); t.repeat.set(4, 1); return t;
  });
}
export function stripeTex(c1 = '#d8261f', c2 = '#f4f4f4', n = 6, diag = true) {
  return memo('stripe' + c1 + c2 + n + diag, () => {
    const [c, x] = makeCanvas(256, 64);
    x.fillStyle = c2; x.fillRect(0, 0, 256, 64);
    x.fillStyle = c1;
    const w = 256 / n;
    for (let i = -2; i < n + 2; i++) {
      x.beginPath();
      if (diag) { x.moveTo(i * w, 64); x.lineTo(i * w + w / 2, 64); x.lineTo(i * w + w / 2 + 32, 0); x.lineTo(i * w + 32, 0); }
      else { x.rect(i * w, 0, w / 2, 64); }
      x.fill();
    }
    speckle(x, 256, 64, 300, ['#000', '#555'], 1, 3, 0.12);
    return canvasTex(c);
  });
}
export function railTex(color = '#2c2c2c', spacing = 12) {
  return memo('rail' + color + spacing, () => {
    const [c, x] = makeCanvas(256, 128);
    x.clearRect(0, 0, 256, 128);
    x.fillStyle = color;
    x.fillRect(0, 0, 256, 10); x.fillRect(0, 118, 256, 10);
    for (let i = 0; i < 256; i += spacing) x.fillRect(i, 0, 4, 128);
    const t = canvasTex(c, { repeat: true }); return t;
  });
}
export function gridTex(color = '#9aa0a6') {
  return memo('grid' + color, () => {
    const [c, x] = makeCanvas(128, 128);
    x.clearRect(0, 0, 128, 128); x.strokeStyle = color; x.lineWidth = 3;
    for (let i = 0; i <= 128; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 128); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(128, i); x.stroke(); }
    return canvasTex(c, { repeat: true });
  });
}

/* ---------------- road ---------------- */
export function asphaltTex(city) {
  return memo('asphalt' + city, () => {
    const W = 512, H = 1024; // 7.4m x 12m
    const [c, x] = makeCanvas(W, H);
    const base = city === 'jerusalem' ? '#4a4846' : '#434547';
    x.fillStyle = base; x.fillRect(0, 0, W, H);
    if (tileImg(x, IMG.asphalt, W, H, 160)) { x.fillStyle = 'rgba(38,38,40,0.42)'; x.fillRect(0, 0, W, H); }
    else speckle(x, W, H, 14000, ['#2a2a2a', '#5e5e5e', '#6c6a66', '#353535'], 1, 3, 0.5);
    // patches
    for (let i = 0; i < 5; i++) {
      x.fillStyle = Math.random() < 0.5 ? 'rgba(30,30,30,0.35)' : 'rgba(90,90,88,0.25)';
      const pw = 40 + Math.random() * 160, ph = 40 + Math.random() * 200;
      x.fillRect(Math.random() * (W - pw), Math.random() * (H - ph), pw, ph);
    }
    // cracks
    x.strokeStyle = 'rgba(20,20,20,0.55)'; x.lineWidth = 1.5;
    for (let i = 0; i < 10; i++) {
      let px = Math.random() * W, py = Math.random() * H; x.beginPath(); x.moveTo(px, py);
      for (let k = 0; k < 8; k++) { px += Math.random() * 30 - 15; py += Math.random() * 30 - 15; x.lineTo(px, py); } x.stroke();
    }
    // tire tracks
    for (const lx of [-2.2, 0, 2.2]) for (const off of [-0.6, 0.6]) {
      const px = (lx + off + 3.7) / 7.4 * W; const g = x.createLinearGradient(px - 18, 0, px + 18, 0);
      g.addColorStop(0, 'rgba(20,20,20,0)'); g.addColorStop(0.5, 'rgba(20,20,20,0.22)'); g.addColorStop(1, 'rgba(20,20,20,0)');
      x.fillStyle = g; x.fillRect(px - 18, 0, 36, H);
    }
    // lane dashes
    x.fillStyle = '#e9e6dc';
    for (const lx of [-1.1, 1.1]) {
      const px = (lx + 3.7) / 7.4 * W;
      x.globalAlpha = 0.9; x.fillRect(px - 6, 0, 12, H * 0.42);
      x.globalAlpha = 0.25; speckle(x, W, H, 0, ['#000']);
    }
    x.globalAlpha = 1;
    // edge lines
    x.fillStyle = '#e9e6dc'; x.globalAlpha = 0.85;
    x.fillRect(6, 0, 7, H); x.fillRect(W - 13, 0, 7, H); x.globalAlpha = 1;
    // manhole
    x.fillStyle = '#2b2b2b'; x.beginPath(); x.arc(W * 0.66, H * 0.72, 26, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#555'; x.lineWidth = 2; for (let r = 8; r < 26; r += 6) { x.beginPath(); x.arc(W * 0.66, H * 0.72, r, 0, Math.PI * 2); x.stroke(); }
    const t = canvasTex(c, { repeat: true, aniso: 16 });
    return t;
  });
}
export function sidewalkTex(city) {
  return memo('sidewalk' + city, () => {
    const [c, x] = makeCanvas(512, 512);
    const jer = city === 'jerusalem';
    const cols = jer ? ['#bdb8ad', '#c8c2b6', '#b2aca0', '#c4beb2', '#aaa497'] : ['#a9a39c', '#b3aca4', '#9f9890', '#b9b2a8', '#9a8a82'];
    const tw = jer ? 64 : 48, th = jer ? 42 : 48;
    for (let yy = 0; yy < 512; yy += th) for (let xx = 0; xx < 512; xx += tw) {
      const off = ((yy / th) % 2) * tw / 2;
      x.fillStyle = cols[(Math.random() * cols.length) | 0];
      x.fillRect((xx + off) % 512, yy, tw - 3, th - 3);
      if (xx + off + tw > 512) x.fillRect(0, yy, (xx + off + tw) % 512 - 3, th - 3);
    }
    x.fillStyle = jer ? '#7d786e' : '#6d6b66';
    x.globalAlpha = 0.6;
    for (let yy = 0; yy < 512; yy += th) x.fillRect(0, yy - 2, 512, 3);
    x.globalAlpha = 1;
    if (!jer) { // red accent tiles row
      x.fillStyle = '#9a4a3c'; for (let xx = 0; xx < 512; xx += tw) x.fillRect(xx, 512 - th, tw - 3, th - 3);
    }
    if (!tileImg(x, IMG.plaster, 512, 512, 256, 256, 0.85, 'multiply')) speckle(x, 512, 512, 5000, ['#000', '#fff', '#777'], 1, 2, 0.18);
    else { x.fillStyle = 'rgba(255,250,240,0.18)'; x.fillRect(0, 0, 512, 512); speckle(x, 512, 512, 2500, ['#000', '#555'], 1, 2, 0.12); }
    return canvasTex(c, { repeat: true });
  });
}
export function curbTex(city) {
  return memo('curb' + city, () => {
    const [c, x] = makeCanvas(64, 256);
    const col = city === 'jerusalem' ? '#2c5ea8' : '#c8302a';
    for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? '#efefe8' : col; x.fillRect(0, i * 64, 64, 64); }
    speckle(x, 64, 256, 500, ['#000', '#666'], 1, 3, 0.25);
    return canvasTex(c, { repeat: true });
  });
}

/* ---------------- facades ---------------- */
const PLASTER = ['#ebe6da', '#e7dcc2', '#dcd8cf', '#ece0b8', '#e8d6c6', '#d7dbd6', '#efe9dd'];
const STONE = ['#e2d8c2', '#e8dfcb', '#d9ccb0', '#ece4d2', '#d3c4a6', '#e4d7bd', '#cfc2a8'];

function drawWindow(x, wx, wy, ww, wh, opt) {
  // frame
  x.fillStyle = opt.frame; x.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
  // glass
  const g = x.createLinearGradient(wx, wy, wx + ww, wy + wh);
  g.addColorStop(0, '#5b7488'); g.addColorStop(0.5, '#9fb6c6'); g.addColorStop(1, '#3d5162');
  x.fillStyle = g; x.fillRect(wx, wy, ww, wh);
  // reflection streak
  x.fillStyle = 'rgba(255,255,255,0.15)'; x.beginPath(); x.moveTo(wx + ww * 0.2, wy); x.lineTo(wx + ww * 0.45, wy); x.lineTo(wx + ww * 0.1, wy + wh); x.lineTo(wx - ww * 0.15 + 1, wy + wh); x.fill();
  // mullion
  x.fillStyle = opt.frame; x.fillRect(wx + ww / 2 - 2, wy, 4, wh);
  // rolling shutter (trisim)
  const sh = opt.shutter * wh;
  if (sh > 0) {
    x.fillStyle = opt.shutterCol; x.fillRect(wx, wy, ww, sh);
    x.fillStyle = 'rgba(0,0,0,0.18)'; for (let yy = wy; yy < wy + sh; yy += 5) x.fillRect(wx, yy, ww, 1);
    x.fillStyle = shade(opt.shutterCol, -0.15); x.fillRect(wx - 4, wy - 10, ww + 8, 10);
  }
  // sill + stain
  x.fillStyle = 'rgba(255,255,255,0.7)'; x.fillRect(wx - 6, wy + wh + 4, ww + 12, 5);
  if (opt.stains) {
    const sg = x.createLinearGradient(0, wy + wh + 8, 0, wy + wh + 50);
    sg.addColorStop(0, 'rgba(60,50,40,0.25)'); sg.addColorStop(1, 'rgba(60,50,40,0)');
    x.fillStyle = sg; x.fillRect(wx, wy + wh + 8, ww, 42);
  }
}

/** Bnei Brak plastered "shikun" facade. Returns texture covering W x H meters. */
export function plasterFacade(seed, W, floors, floorH, opts = {}) {
  return memo('pf' + seed + W + floors, () => {
    const r = rng(seed);
    const ppm = 28; const cw = Math.round(W * ppm), ch = Math.round(floors * floorH * ppm);
    const [c, x] = makeCanvas(cw, ch);
    const base = opts.color || pick(r, PLASTER);
    x.fillStyle = base; x.fillRect(0, 0, cw, ch);
    // plaster mottling
    for (let i = 0; i < 60; i++) {
      x.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '90,80,60'},${0.04 + r() * 0.05})`;
      x.beginPath(); x.ellipse(r() * cw, r() * ch, 20 + r() * 80, 20 + r() * 80, 0, 0, Math.PI * 2); x.fill();
    }
    if (!tileImg(x, IMG.plaster, cw, ch, 70, 70, 0.9, 'multiply')) speckle(x, cw, ch, cw * ch / 40, ['#000', '#fff', '#6b5d48'], 1, 2, 0.12);
    else { x.fillStyle = 'rgba(255,252,245,0.22)'; x.fillRect(0, 0, cw, ch); }
    // floor bands
    x.fillStyle = 'rgba(0,0,0,0.07)';
    for (let f = 1; f < floors; f++) x.fillRect(0, ch - f * floorH * ppm - 6, cw, 8);
    // stone cladding ground floor
    const shutterCol = pick(r, ['#c9c4b8', '#b8bec2', '#d5ccb4', '#9ea7ad']);
    const frame = pick(r, ['#f2f2f0', '#cfd3d6', '#8b8f92']);
    const bays = Math.max(2, Math.round(W / 3.3));
    const bw = cw / bays;
    for (let f = 1; f < floors; f++) {
      const fy = ch - (f + 1) * floorH * ppm;
      for (let b = 0; b < bays; b++) {
        const ww = bw * (0.42 + r() * 0.12), wh = floorH * ppm * 0.46;
        drawWindow(x, b * bw + (bw - ww) / 2, fy + floorH * ppm * 0.22, ww, wh, { frame, shutterCol, shutter: r() < 0.6 ? r() * 0.8 : 0, stains: r() < 0.6 });
      }
    }
    // ground floor storefronts
    const gy = ch - floorH * ppm;
    x.fillStyle = shade(base, -0.12); x.fillRect(0, gy, cw, floorH * ppm);
    for (let b = 0; b < bays; b++) {
      const sx = b * bw + 10, sw = bw - 20;
      const g = x.createLinearGradient(0, gy + 30, 0, ch);
      g.addColorStop(0, '#26323a'); g.addColorStop(1, '#55646c');
      x.fillStyle = '#5a5a58'; x.fillRect(sx - 4, gy + 26, sw + 8, floorH * ppm - 26);
      x.fillStyle = g; x.fillRect(sx, gy + 30, sw, floorH * ppm - 34);
      // goods silhouettes
      for (let k = 0; k < 6; k++) { x.fillStyle = `hsla(${r() * 360},40%,${40 + r() * 30}%,0.6)`; x.fillRect(sx + r() * sw * 0.8, gy + 50 + r() * 30, 10 + r() * 20, 14 + r() * 20); }
      if (r() < 0.4) { x.fillStyle = '#8d9396'; x.fillRect(sx, gy + 30, sw, (floorH * ppm - 34) * (0.3 + r() * 0.5)); x.fillStyle = 'rgba(0,0,0,0.2)'; for (let yy = gy + 30; yy < gy + 30 + (floorH * ppm - 34) * 0.8; yy += 4) x.fillRect(sx, yy, sw, 1); }
    }
    // posters on ground floor pier
    if (opts.posters !== false) {
      for (let i = 0; i < 6; i++) {
        x.fillStyle = r() < 0.7 ? '#f3f0e6' : '#f6e98a';
        const px = r() * (cw - 40), py = gy + 30 + r() * 30, pw = 18 + r() * 10;
        if (!drawPashkevil(x, (r() * 6) | 0, px, py, pw, pw * 1.33)) x.fillRect(px, py, pw, 24 + r() * 10);
      }
    }
    const t = canvasTex(c);
    return t;
  });
}

/** Jerusalem stone facade with arched windows. */
export function stoneFacade(seed, W, floors, floorH) {
  return memo('sf' + seed + W + floors, () => {
    const r = rng(seed);
    const ppm = 28; const cw = Math.round(W * ppm), ch = Math.round(floors * floorH * ppm);
    const [c, x] = makeCanvas(cw, ch);
    stoneBlocks(x, cw, ch, r);
    const bays = Math.max(2, Math.round(W / 3.2)); const bw = cw / bays;
    const shutterCol = pick(r, ['#3f6b4a', '#2f5a7a', '#6b4a2f', '#4c6e6a']);
    for (let f = 1; f < floors; f++) {
      const fy = ch - (f + 1) * floorH * ppm;
      for (let b = 0; b < bays; b++) {
        const ww = bw * 0.38, wh = floorH * ppm * 0.52, wx = b * bw + (bw - ww) / 2, wy = fy + floorH * ppm * 0.22;
        // dressed stone surround
        x.fillStyle = 'rgba(255,245,220,0.35)'; x.beginPath(); x.rect(wx - 8, wy, ww + 16, wh + 8); x.arc(wx + ww / 2, wy, ww / 2 + 8, Math.PI, 0); x.fill();
        x.fillStyle = '#2d3a40'; x.beginPath(); x.rect(wx, wy, ww, wh); x.arc(wx + ww / 2, wy, ww / 2, Math.PI, 0); x.fill();
        if (r() < 0.55) { // wooden/iron shutters open
          x.fillStyle = shutterCol; x.fillRect(wx - ww * 0.5, wy - 4, ww * 0.45, wh + 4); x.fillRect(wx + ww * 1.05, wy - 4, ww * 0.45, wh + 4);
          x.fillStyle = 'rgba(0,0,0,0.25)'; for (let yy = wy; yy < wy + wh; yy += 6) { x.fillRect(wx - ww * 0.5, yy, ww * 0.45, 2); x.fillRect(wx + ww * 1.05, yy, ww * 0.45, 2); }
        } else {
          x.strokeStyle = '#1d2a24'; x.lineWidth = 2;
          for (let k = 1; k < 4; k++) { x.beginPath(); x.moveTo(wx + ww * k / 4, wy - ww / 2); x.lineTo(wx + ww * k / 4, wy + wh); x.stroke(); }
          x.beginPath(); x.moveTo(wx, wy + wh / 2); x.lineTo(wx + ww, wy + wh / 2); x.stroke();
        }
        const g = x.createLinearGradient(0, wy + wh + 8, 0, wy + wh + 60); g.addColorStop(0, 'rgba(70,55,35,0.2)'); g.addColorStop(1, 'rgba(70,55,35,0)');
        x.fillStyle = g; x.fillRect(wx, wy + wh + 8, ww, 52);
      }
    }
    // ground: arches with green metal doors
    const gy = ch - floorH * ppm;
    for (let b = 0; b < bays; b++) {
      const sw = bw * 0.7, sx = b * bw + (bw - sw) / 2, top = gy + floorH * ppm * 0.38;
      x.fillStyle = 'rgba(255,240,210,0.35)'; x.beginPath(); x.rect(sx - 8, top, sw + 16, ch - top); x.arc(sx + sw / 2, top, sw / 2 + 8, Math.PI, 0); x.fill();
      const door = r() < 0.5;
      x.fillStyle = door ? pick(r, ['#2f5d45', '#355c78', '#5d4630']) : '#26323a';
      x.beginPath(); x.rect(sx, top, sw, ch - top); x.arc(sx + sw / 2, top, sw / 2, Math.PI, 0); x.fill();
      if (door) { x.fillStyle = 'rgba(0,0,0,0.25)'; for (let yy = top - sw / 2; yy < ch; yy += 6) x.fillRect(sx, yy, sw, 2); }
      else { for (let k = 0; k < 6; k++) { x.fillStyle = `hsla(${r() * 360},40%,${40 + r() * 30}%,0.6)`; x.fillRect(sx + r() * sw * 0.8, top + 10 + r() * 30, 10 + r() * 16, 12 + r() * 18); } }
    }
    return canvasTex(c);
  });
}
function stoneBlocks(x, cw, ch, r, rowH = 14, tilePx = 84) {
  x.fillStyle = '#b9ad94'; x.fillRect(0, 0, cw, ch);
  if (tileImg(x, IMG.stone, cw, ch, tilePx)) {
    x.fillStyle = 'rgba(246,232,200,0.3)'; x.fillRect(0, 0, cw, ch);
    for (let i = 0; i < cw / 18; i++) { const sx = r() * cw, sy = r() * ch * 0.8, g = x.createLinearGradient(0, sy, 0, sy + 80 + r() * 120); g.addColorStop(0, 'rgba(70,60,45,0.1)'); g.addColorStop(1, 'rgba(70,60,45,0)'); x.fillStyle = g; x.fillRect(sx, sy, 3 + r() * 8, 200); }
    return;
  }
  for (let yy = 0; yy < ch; yy += rowH) {
    let xx = -r() * 30;
    while (xx < cw) {
      const bw = 22 + r() * 30;
      const col = STONE[(r() * STONE.length) | 0];
      x.fillStyle = col; x.fillRect(xx + 1, yy + 1, bw - 2, rowH - 2);
      // chiseled texture
      x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(xx + 2, yy + 2, bw - 4, 2);
      x.fillStyle = 'rgba(80,60,30,0.12)'; x.fillRect(xx + 2, yy + rowH - 4, bw - 4, 2);
      xx += bw;
    }
  }
  speckle(x, cw, ch, cw * ch / 25, ['#7a6c54', '#fffaf0', '#a09478'], 1, 2, 0.2);
  // weathering streaks and soot near the bottom
  for (let i = 0; i < cw / 18; i++) { const sx = r() * cw, sy = r() * ch * 0.8, g = x.createLinearGradient(0, sy, 0, sy + 80 + r() * 120); g.addColorStop(0, 'rgba(70,60,45,0.12)'); g.addColorStop(1, 'rgba(70,60,45,0)'); x.fillStyle = g; x.fillRect(sx, sy, 3 + r() * 8, 200); }
  const gg = x.createLinearGradient(0, ch - 60, 0, ch); gg.addColorStop(0, 'rgba(50,45,40,0)'); gg.addColorStop(1, 'rgba(50,45,40,0.22)'); x.fillStyle = gg; x.fillRect(0, ch - 60, cw, 60);
}
export function stoneTex() {
  return memo('stone', () => { const [c, x] = makeCanvas(256, 256); stoneBlocks(x, 256, 256, rng(7), 14, 256); return canvasTex(c, { repeat: true }); });
}
export function sideWallTex(city) {
  return memo('side' + city, () => {
    const [c, x] = makeCanvas(256, 256); // 6m x 6m: 2 floors x 2 windows
    if (city === 'jerusalem') stoneBlocks(x, 256, 256, rng(3), 14, 128); else { x.fillStyle = '#e4dfd2'; x.fillRect(0, 0, 256, 256); speckle(x, 256, 256, 3000, ['#000', '#fff', '#6b5d48'], 1, 2, 0.12); }
    for (let f = 0; f < 2; f++) for (let b = 0; b < 2; b++) {
      drawWindow(x, b * 128 + 40, f * 128 + 34, 48, 54, { frame: '#e8e8e8', shutterCol: '#bfbab0', shutter: Math.random() * 0.6, stains: true });
    }
    return canvasTex(c, { repeat: true });
  });
}
export function roofTex() {
  return memo('roof', () => { const [c, x] = makeCanvas(128, 128); x.fillStyle = '#8f8c86'; x.fillRect(0, 0, 128, 128); speckle(x, 128, 128, 2500, ['#555', '#bbb', '#333'], 1, 3, 0.35); return canvasTex(c, { repeat: true }); });
}
export function tileRoofTex() {
  return memo('tileroof', () => {
    const [c, x] = makeCanvas(128, 128); x.fillStyle = '#a4472c'; x.fillRect(0, 0, 128, 128);
    for (let yy = 0; yy < 128; yy += 16) for (let xx = (yy / 16) % 2 * 8; xx < 128; xx += 16) { x.fillStyle = `hsl(${12 + Math.random() * 8},${45 + Math.random() * 15}%,${34 + Math.random() * 10}%)`; x.beginPath(); x.arc(xx + 8, yy + 4, 8, 0, Math.PI); x.fill(); }
    return canvasTex(c, { repeat: true });
  });
}

/* ---------------- signs atlas ---------------- */
const SIGNS = {
  bneiBrak: ['ספרי קודש', 'מכולת השכונה', 'פיצה כשרה למהדרין', 'גמ"ח כלי שבת', 'סלולר כשר', 'בגדי גברים', 'חליפות ומגבעות', 'מאפיית השכונה', 'צילום מסמכים', 'אופטיקה', 'ממתקים לשבת', 'כלי בית', 'מעדניית מהדרין', 'שטיבלעך', 'ירקות ופירות', 'תכשיטים'],
  jerusalem: ['ספרי קודש', 'יודאיקה', 'תשמישי קדושה', 'פלאפל חם', 'חומוס ירושלמי', 'כובעים ושטריימלים', 'מאפייה', 'מרכז סת"ם', 'פירות וירקות', 'כולל אברכים', 'בית מדרש', 'ממתקים', 'שעונים', 'בגדי ילדים', 'מכולת', 'ספרים משומשים'],
};
export function signAtlas(city) {
  return memo('signs' + city, () => {
    const [c, x] = makeCanvas(1024, 1024);
    const list = SIGNS[city];
    const palettes = [['#0e3d7a', '#fff'], ['#b3121f', '#fff'], ['#f2c230', '#1a1a1a'], ['#1b6b3a', '#fff'], ['#f4f1e6', '#0e3d7a'], ['#2a2a2a', '#f2c230'], ['#6a1b5e', '#fff'], ['#e86a1c', '#fff']];
    for (let i = 0; i < 16; i++) {
      const col = i % 2, row = (i / 2) | 0;
      const sx = col * 512, sy = row * 128;
      const [bg, fg] = palettes[(i * 3) % palettes.length];
      const g = x.createLinearGradient(0, sy, 0, sy + 128); g.addColorStop(0, shade(bg, 0.08)); g.addColorStop(1, shade(bg, -0.08));
      x.fillStyle = g; x.fillRect(sx, sy, 512, 128);
      x.strokeStyle = fg; x.globalAlpha = 0.6; x.lineWidth = 4; x.strokeRect(sx + 8, sy + 8, 496, 112); x.globalAlpha = 1;
      x.fillStyle = fg; x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle';
      fitText(x, list[i], 460, 78, FONT_SIGN, '400');
      x.fillText(list[i], sx + 256, sy + 68);
    }
    const t = canvasTex(c); return t;
  });
}
export function streetSignTex(name) {
  return memo('street' + name, () => {
    const [c, x] = makeCanvas(256, 96);
    x.fillStyle = '#f6f6f2'; x.fillRect(0, 0, 256, 96);
    x.strokeStyle = '#0e3a78'; x.lineWidth = 6; x.strokeRect(5, 5, 246, 86);
    x.fillStyle = '#0e3a78'; x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle';
    fitText(x, 'רח\' ' + name, 230, 40, FONT_SIGN, '400'); x.fillText('רח\' ' + name, 128, 40);
    x.font = `500 16px ${FONT_UI}`; x.fillText('STREET', 128, 74);
    return canvasTex(c);
  });
}
export function textPanelTex(lines, { w = 512, h = 256, bg = '#f4f1e6', fg = '#111', border = '#111', font = FONT_SIGN, sizes } = {}) {
  const key = 'tp' + lines.join('|') + w + h + bg + fg;
  return memo(key, () => {
    const [c, x] = makeCanvas(w, h);
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    if (border) { x.strokeStyle = border; x.lineWidth = 8; x.strokeRect(6, 6, w - 12, h - 12); }
    x.fillStyle = fg; x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const n = lines.length;
    lines.forEach((ln, i) => { fitText(x, ln, w - 40, sizes ? sizes[i] : h / (n + 0.8), font, '400'); x.fillText(ln, w / 2, h * (i + 0.5 + 0.1) / (n + 0.2)); });
    return canvasTex(c);
  });
}
/** Pashkevilim wall: a board of black-bordered Haredi street notices. */
export function posterBoardTex(seed) {
  return memo('poster' + seed, () => {
    const r = rng(seed);
    const [c, x] = makeCanvas(512, 256);
    x.fillStyle = '#d8d2c2'; x.fillRect(0, 0, 512, 256);
    const heads = ['קול קורא', 'הודעה חשובה', 'מזל טוב!', 'שיעור תורה', 'אסיפת עם', 'הכרזה', 'עצרת תפילה', 'גמ"ח חדש', 'אבדה', 'מבצע ענק', 'מודעה', 'לתשומת לב', 'גזירת הגיוס', 'זעקה גדולה', 'מודעה רבה', 'אזהרה!', 'ברוך דיין האמת', 'עצרת זעקה', 'בס"ד', 'יום תענית'];
    let xx = 4;
    if (IMG.posters) {
      while (xx < 508) {
        const ph = 200 + r() * 50, pw = ph * 0.75, py = 2 + r() * (254 - ph);
        x.save(); x.translate(xx + pw / 2, py + ph / 2); x.rotate((r() - 0.5) * 0.06);
        drawPashkevil(x, (seed * 7 + xx) % 6 | 0, -pw / 2, -ph / 2, pw, ph); x.restore();
        xx += pw - 6 + r() * 8;
      }
      speckle(x, 512, 256, 1500, ['#6b5d48', '#000'], 1, 2, 0.08);
      return canvasTex(c);
    }
    while (xx < 508) {
      const pw = 70 + r() * 60, ph = 110 + r() * 120, py = 4 + r() * (252 - ph);
      x.save(); x.translate(xx + pw / 2, py + ph / 2); x.rotate((r() - 0.5) * 0.05); x.translate(-pw / 2, -ph / 2);
      x.fillStyle = r() < 0.75 ? '#f7f4ea' : pick(r, ['#f6e98a', '#f3c4c4', '#c9e3f6']); x.fillRect(0, 0, pw, ph);
      x.strokeStyle = '#111'; x.lineWidth = r() < 0.5 ? 5 : 2; x.strokeRect(3, 3, pw - 6, ph - 6);
      x.fillStyle = '#111'; x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'top';
      const h = pick(r, heads); fitText(x, h, pw - 12, 24, FONT_SIGN, '400'); x.fillText(h, pw / 2, 10);
      for (let ly = 44; ly < ph - 10; ly += 7) { x.fillRect(8 + r() * 8, ly, pw - 16 - r() * 16, 2.5); }
      x.restore();
      xx += pw + 2 + r() * 6;
    }
    speckle(x, 512, 256, 2000, ['#6b5d48', '#000'], 1, 2, 0.1);
    return canvasTex(c);
  });
}

/* ---------------- books ---------------- */
// Atlas layout (1024x512): front [0..400], back [400..800], spine [800..900], pages [900..1024]
export const BOOK_REGIONS = {
  front: [0, 0, 400 / 1024, 1], back: [400 / 1024, 0, 800 / 1024, 1], spine: [800 / 1024, 0, 900 / 1024, 1], pages: [900 / 1024, 0, 1, 1], edge: [801 / 1024, 0.02, 802 / 1024, 0.03],
};
const BOOK_STYLE = {
  gemara: { base: '#5e2a14', title: 'גמרא', sub: 'תלמוד בבלי', vol: 'מסכת ברכות', frame: 'ornate' },
  mishnah: { base: '#1e3f78', title: 'משניות', sub: 'ששה סדרי משנה', vol: 'סדר זרעים', frame: 'double' },
  siddur: { base: '#151515', title: 'סידור', sub: 'תפלה למשה', vol: 'נוסח אשכנז', frame: 'corner' },
  tehillim: { base: '#1d5a38', title: 'תהלים', sub: 'עם פירוש', vol: '', frame: 'arch' },
};
function goldGrad(x, y0, y1) {
  const g = x.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, '#fff1b0'); g.addColorStop(0.4, '#e2b44a'); g.addColorStop(0.7, '#a8761c'); g.addColorStop(1, '#f0cf6a');
  return g;
}
function drawBookAtlas(x, type, mode) {
  // mode: 'color' or 'mr' (roughness in G, metalness in B)
  const st = BOOK_STYLE[type];
  const gold = (y0, y1) => (mode === 'color' ? goldGrad(x, y0, y1) : 'rgb(0,70,255)');
  const base = mode === 'color' ? st.base : 'rgb(0,150,0)';
  x.fillStyle = base; x.fillRect(0, 0, 900, 512);
  if (mode === 'color') {
    // leather grain
    speckle(x, 900, 512, 9000, ['#000', '#fff'], 1, 2, 0.08);
    const vg = x.createRadialGradient(200, 230, 40, 200, 256, 320); vg.addColorStop(0, 'rgba(255,255,255,0.10)'); vg.addColorStop(1, 'rgba(0,0,0,0.25)');
    x.fillStyle = vg; x.fillRect(0, 0, 400, 512); x.save(); x.translate(400, 0); x.fillRect(0, 0, 400, 512); x.restore();
  }
  // front cover (x 0..400)
  x.save();
  x.strokeStyle = gold(0, 512); x.fillStyle = gold(0, 512);
  if (st.frame === 'ornate') {
    x.lineWidth = 6; x.strokeRect(22, 22, 356, 468); x.lineWidth = 2; x.strokeRect(36, 36, 328, 440);
    for (const [cx, cy] of [[36, 36], [364, 36], [36, 476], [364, 476]]) { x.beginPath(); x.arc(cx, cy, 16, 0, Math.PI * 2); x.fill(); }
    x.beginPath(); x.ellipse(200, 250, 120, 150, 0, 0, Math.PI * 2); x.lineWidth = 4; x.stroke();
  } else if (st.frame === 'double') {
    x.lineWidth = 8; x.strokeRect(20, 20, 360, 472); x.lineWidth = 3; x.strokeRect(40, 40, 320, 432);
  } else if (st.frame === 'corner') {
    x.lineWidth = 3; x.strokeRect(28, 28, 344, 456);
    for (const [cx, cy, sx, sy] of [[28, 28, 1, 1], [372, 28, -1, 1], [28, 484, 1, -1], [372, 484, -1, -1]]) { x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + 60 * sx, cy); x.quadraticCurveTo(cx + 20 * sx, cy + 20 * sy, cx, cy + 60 * sy); x.fill(); }
  } else {
    x.lineWidth = 5; x.beginPath(); x.moveTo(40, 480); x.lineTo(40, 170); x.arc(200, 170, 160, Math.PI, 0); x.lineTo(360, 480); x.closePath(); x.stroke();
  }
  x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `900 ${type === 'mishnah' ? 84 : 96}px ${FONT_SERIF}`; x.fillText(st.title, 200, 210);
  x.font = `700 36px ${FONT_SERIF}`; x.fillText(st.sub, 200, 300);
  if (st.vol) { x.font = `700 30px ${FONT_SERIF}`; x.fillText(st.vol, 200, 360); }
  // back cover (x 400..800)
  x.lineWidth = 3; x.strokeRect(430, 30, 340, 452);
  // spine (800..900)
  x.fillRect(800, 40, 100, 6); x.fillRect(800, 466, 100, 6); x.fillRect(800, 120, 100, 4); x.fillRect(800, 390, 100, 4);
  x.save(); x.translate(850, 256); x.rotate(Math.PI / 2); x.font = `900 46px ${FONT_SERIF}`; x.fillText(st.title, 0, 0); x.restore();
  x.restore();
  // pages (900..1024)
  if (mode === 'color') {
    x.fillStyle = '#efe6cf'; x.fillRect(900, 0, 124, 512);
    for (let i = 0; i < 124; i += 3) { x.fillStyle = `rgba(120,100,60,${0.1 + Math.random() * 0.15})`; x.fillRect(900 + i, 0, 1, 512); }
    if (type === 'gemara' || type === 'siddur') { x.fillStyle = 'rgba(180,30,30,0.55)'; x.fillRect(900, 0, 124, 512); for (let i = 0; i < 124; i += 3) { x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(900 + i, 0, 1, 512); } }
  } else { x.fillStyle = 'rgb(0,230,0)'; x.fillRect(900, 0, 124, 512); }
}
export function bookTextures(type) {
  return memo('book' + type, () => {
    const [c, x] = makeCanvas(1024, 512); drawBookAtlas(x, type, 'color');
    const [c2, x2] = makeCanvas(1024, 512); drawBookAtlas(x2, type, 'mr');
    const map = canvasTex(c); const mr = canvasTex(c2, { srgb: false });
    return { map, mr };
  });
}
export function bookCoverDataURL(type) {
  const [c, x] = makeCanvas(1024, 512); drawBookAtlas(x, type, 'color');
  const [o, ox] = makeCanvas(100, 128); ox.drawImage(c, 0, 0, 400, 512, 0, 0, 100, 128);
  return o.toDataURL();
}
export function torahMantleTex(color = '#7a0f22') {
  return memo('mantle' + color, () => {
    const mk = (mode) => {
      const [c, x] = makeCanvas(512, 512);
      x.fillStyle = mode === 'color' ? color : 'rgb(0,200,0)'; x.fillRect(0, 0, 512, 512);
      if (mode === 'color') {
        for (let i = 0; i < 512; i += 2) { x.fillStyle = `rgba(0,0,0,${0.05 + Math.random() * 0.06})`; x.fillRect(i, 0, 1, 512); }
      }
      const gold = mode === 'color' ? goldGrad(x, 0, 512) : 'rgb(0,60,255)';
      x.fillStyle = gold; x.strokeStyle = gold;
      x.fillRect(0, 20, 512, 14); x.fillRect(0, 470, 512, 18);
      for (let i = 0; i < 512; i += 24) { x.beginPath(); x.arc(i + 12, 488, 10, 0, Math.PI); x.fill(); }
      // two front panels (wrap) — crown + text
      for (const cx of [128, 384]) {
        x.save(); x.translate(cx, 0);
        x.lineWidth = 6; x.beginPath(); x.moveTo(-60, 200); x.lineTo(-60, 150); x.lineTo(-30, 180); x.lineTo(0, 130); x.lineTo(30, 180); x.lineTo(60, 150); x.lineTo(60, 200); x.closePath(); x.fill();
        for (const dx of [-60, 0, 60]) { x.beginPath(); x.arc(dx, dx === 0 ? 124 : 144, 9, 0, Math.PI * 2); x.fill(); }
        x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.font = `900 46px ${FONT_SERIF}`; x.fillText('כתר', 0, 250); x.fillText('תורה', 0, 300);
        x.lineWidth = 3; x.strokeRect(-90, 90, 180, 250);
        // lions of Judah suggestion: two small ovals
        x.beginPath(); x.ellipse(-55, 390, 20, 26, 0, 0, Math.PI * 2); x.ellipse(55, 390, 20, 26, 0, 0, Math.PI * 2); x.fill();
        x.restore();
      }
      return c;
    };
    return { map: canvasTex(mk('color')), mr: canvasTex(mk('mr'), { srgb: false }) };
  });
}

/* ---------------- vehicles ---------------- */
export function busSideTex(city, flip = false) {
  return memo('busside' + city + flip, () => {
    const [c, x] = makeCanvas(1024, 256); // 12m x 3m
    const body = city === 'jerusalem' ? '#1f7a44' : '#1d4f9c';
    x.fillStyle = '#f3f3ef'; x.fillRect(0, 0, 1024, 256);
    x.fillStyle = body; x.fillRect(0, 190, 1024, 66);
    x.fillStyle = shade(body, 0.15); x.fillRect(0, 180, 1024, 10);
    // windows
    const g = x.createLinearGradient(0, 40, 0, 150); g.addColorStop(0, '#1d2933'); g.addColorStop(0.6, '#3f5a6c'); g.addColorStop(1, '#1d2933');
    x.fillStyle = g; x.fillRect(20, 40, 984, 108);
    x.fillStyle = '#e8e8e4'; for (let i = 0; i < 8; i++) x.fillRect(20 + i * 123, 40, 6, 108);
    // passengers silhouettes
    for (let i = 0; i < 9; i++) { if (Math.random() < 0.4) continue; x.fillStyle = 'rgba(10,10,10,0.6)'; const px = 60 + i * 110; x.beginPath(); x.arc(px, 100, 16, 0, Math.PI * 2); x.fill(); x.fillRect(px - 18, 112, 36, 40); x.fillStyle = 'rgba(0,0,0,0.85)'; x.fillRect(px - 22, 80, 44, 6); x.fillRect(px - 12, 70, 24, 12); }
    // door
    x.fillStyle = '#2b3a44'; x.fillRect(flip ? 140 : 820, 36, 70, 210); x.fillStyle = '#c9c9c9'; x.fillRect(flip ? 173 : 853, 36, 4, 210);
    // text
    x.fillStyle = '#fff'; x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `400 40px ${FONT_SIGN}`; x.fillText(city === 'jerusalem' ? 'תחבורה ציבורית · ירושלים' : 'תחבורה ציבורית · בני ברק', 480, 224);
    speckle(x, 1024, 256, 1500, ['#000', '#777'], 1, 2, 0.08);
    return canvasTex(c);
  });
}
export function busFrontTex(city) {
  return memo('busfront' + city, () => {
    const [c, x] = makeCanvas(256, 256);
    const body = city === 'jerusalem' ? '#1f7a44' : '#1d4f9c';
    x.fillStyle = '#f3f3ef'; x.fillRect(0, 0, 256, 256);
    x.fillStyle = '#111'; x.fillRect(10, 8, 236, 30);
    x.fillStyle = '#ffb21a'; x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `400 22px ${FONT_SIGN}`; x.fillText(city === 'jerusalem' ? '1  הכותל המערבי' : '402  ירושלים', 128, 24);
    const g = x.createLinearGradient(0, 44, 0, 150); g.addColorStop(0, '#16222b'); g.addColorStop(1, '#4b6577');
    x.fillStyle = g; x.fillRect(14, 44, 228, 110);
    x.fillStyle = body; x.fillRect(0, 190, 256, 66);
    x.fillStyle = '#ccc'; x.fillRect(60, 200, 136, 30);
    x.fillStyle = '#fffbe0'; x.fillRect(16, 168, 40, 18); x.fillRect(200, 168, 40, 18);
    return canvasTex(c);
  });
}
export function plateTex() {
  return memo('plate', () => {
    const [c, x] = makeCanvas(256, 56);
    x.fillStyle = '#f4c51b'; x.fillRect(0, 0, 256, 56); x.fillStyle = '#1b4da0'; x.fillRect(0, 0, 34, 56);
    x.fillStyle = '#fff'; x.font = `700 14px ${FONT_UI}`; x.textAlign = 'center'; x.fillText('IL', 17, 46);
    x.fillStyle = '#111'; x.font = `700 38px ${FONT_UI}`; x.textBaseline = 'middle'; x.fillText(`${10 + (Math.random() * 89 | 0)}-${100 + (Math.random() * 899 | 0)}-${10 + (Math.random() * 89 | 0)}`, 146, 30);
    x.strokeStyle = '#111'; x.lineWidth = 3; x.strokeRect(1.5, 1.5, 253, 53);
    return canvasTex(c);
  });
}
export function vanTex(label, color) {
  return memo('van' + label + color, () => {
    const [c, x] = makeCanvas(512, 256);
    x.fillStyle = color; x.fillRect(0, 0, 512, 256);
    x.fillStyle = '#1b4da0'; x.fillRect(0, 170, 512, 20);
    x.fillStyle = '#c8102e'; x.fillRect(0, 196, 512, 10);
    x.fillStyle = '#1b2a50'; x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle';
    fitText(x, label, 460, 64, FONT_SIGN, '400'); x.fillText(label, 256, 100);
    x.font = `500 26px ${FONT_UI}`; x.fillText('03-5' + (100000 + Math.random() * 899999 | 0), 256, 150);
    speckle(x, 512, 256, 800, ['#000', '#777'], 1, 2, 0.08);
    return canvasTex(c);
  });
}

/* ---------------- sky ---------------- */
export function skylineTex(city) {
  return memo('skyline' + city, () => {
    const W = 4096, H = 512;
    const [c, x] = makeCanvas(W, H);
    x.clearRect(0, 0, W, H);
    const r = rng(city === 'jerusalem' ? 11 : 5);
    if (city === 'jerusalem') {
      // far hills
      for (let layer = 0; layer < 3; layer++) {
        const base = H - 120 + layer * 50; const col = ['#b9a98c', '#a99878', '#8f7f60'][layer];
        x.fillStyle = col; x.beginPath(); x.moveTo(0, H);
        for (let xx = 0; xx <= W; xx += 16) x.lineTo(xx, base - 120 * Math.sin(xx / W * Math.PI * (4 + layer * 2) + layer) * (0.5 + 0.5 * Math.sin(xx / 600 + layer * 3)) - 60);
        x.lineTo(W, H); x.fill();
        // stone houses on hills
        for (let i = 0; i < 260; i++) {
          const hx = r() * W; const hy = base - 120 * Math.sin(hx / W * Math.PI * (4 + layer * 2) + layer) * (0.5 + 0.5 * Math.sin(hx / 600 + layer * 3)) - 60;
          const hw = 10 + r() * 18 + layer * 6, hh = 8 + r() * 14 + layer * 6;
          x.fillStyle = ['#d9c9a6', '#e3d5b6', '#cdb994'][(r() * 3) | 0]; x.globalAlpha = 0.85; x.fillRect(hx, hy + r() * 40, hw, hh);
          x.fillStyle = 'rgba(60,50,40,0.5)'; for (let k = 0; k < 2; k++) x.fillRect(hx + 3 + k * hw / 2, hy + r() * 40 + 3, 2, 3);
        }
        for (let i = 0; i < 70; i++) { const tx = r() * W; const ty = base - 40 - r() * 60; x.fillStyle = '#4d5a32'; x.globalAlpha = 0.8; x.beginPath(); x.ellipse(tx, ty, 3 + layer, 14 + layer * 4, 0, 0, Math.PI * 2); x.fill(); }
        x.globalAlpha = 1;
      }
    } else {
      // Ramat Gan towers + Bnei Brak blocks
      for (let i = 0; i < 46; i++) {
        const tx = r() * W, tw = 40 + r() * 70, th = 120 + r() * 300;
        const g = x.createLinearGradient(tx, 0, tx + tw, 0); g.addColorStop(0, '#8fa4b5'); g.addColorStop(0.5, '#b9c9d4'); g.addColorStop(1, '#7a8e9e');
        x.fillStyle = g; x.globalAlpha = 0.8; x.fillRect(tx, H - th, tw, th);
        x.fillStyle = 'rgba(255,255,255,0.18)'; for (let yy = H - th + 6; yy < H; yy += 8) x.fillRect(tx + 2, yy, tw - 4, 2);
      }
      x.globalAlpha = 1;
      for (let i = 0; i < 320; i++) {
        const tx = r() * W, tw = 30 + r() * 60, th = 50 + r() * 110;
        x.fillStyle = ['#d7d2c6', '#cfcabe', '#e0dbcf', '#c6c1b4'][(r() * 4) | 0]; x.fillRect(tx, H - th, tw, th);
        x.fillStyle = 'rgba(70,70,70,0.35)'; for (let yy = H - th + 8; yy < H - 6; yy += 14) for (let xx = tx + 4; xx < tx + tw - 6; xx += 12) x.fillRect(xx, yy, 6, 7);
        if (r() < 0.5) { x.fillStyle = '#5a6670'; x.fillRect(tx + 6, H - th - 6, 14, 6); x.fillStyle = '#eee'; x.fillRect(tx + 22, H - th - 8, 6, 8); }
      }
    }
    const t = canvasTex(c); t.wrapS = THREE.RepeatWrapping; return t;
  });
}
export function glowTex() {
  return memo('glow', () => {
    const [c, x] = makeCanvas(128, 128);
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,240,200,0.6)'); g.addColorStop(1, 'rgba(255,220,150,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); return canvasTex(c);
  });
}
export function sparkTex() {
  return memo('spark', () => {
    const [c, x] = makeCanvas(64, 64);
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,230,140,0.8)'); g.addColorStop(1, 'rgba(255,200,80,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    x.fillStyle = 'rgba(255,255,255,0.9)'; x.fillRect(30, 4, 4, 56); x.fillRect(4, 30, 56, 4);
    return canvasTex(c);
  });
}
export function shadowBlobTex() {
  return memo('blob', () => {
    const [c, x] = makeCanvas(64, 64);
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); return canvasTex(c);
  });
}
export function shelfTex() {
  return memo('shelf', () => {
    const [c, x] = makeCanvas(512, 512);
    x.fillStyle = '#4a2e1a'; x.fillRect(0, 0, 512, 512);
    for (let sy = 0; sy < 512; sy += 102) {
      x.fillStyle = '#6b4426'; x.fillRect(0, sy + 92, 512, 10);
      let sx = 4; while (sx < 508) { const bw = 10 + Math.random() * 12, bh = 60 + Math.random() * 28; x.fillStyle = pick(Math.random, ['#5e2a14', '#1e3f78', '#151515', '#1d5a38', '#6b1a1a', '#3a2a18']); x.fillRect(sx, sy + 92 - bh, bw, bh); x.fillStyle = 'rgba(230,190,90,0.8)'; x.fillRect(sx + 2, sy + 92 - bh + 10, bw - 4, 3); x.fillRect(sx + 2, sy + 92 - 16, bw - 4, 3); sx += bw + 1; }
    }
    return canvasTex(c);
  });
}

/* ---------------- Jerusalem light rail (Citadis) ---------------- */
export function tramSideTex(flip = false) {
  return memo('tramside' + flip, () => {
    const [c, x] = makeCanvas(1024, 256); // 15m x 3m
    const g0 = x.createLinearGradient(0, 0, 0, 256); g0.addColorStop(0, '#d9dcdf'); g0.addColorStop(0.5, '#b9bec3'); g0.addColorStop(1, '#8e9499');
    x.fillStyle = g0; x.fillRect(0, 0, 1024, 256);
    const g = x.createLinearGradient(0, 40, 0, 170); g.addColorStop(0, '#1a232a'); g.addColorStop(0.55, '#40576a'); g.addColorStop(1, '#141c22');
    x.fillStyle = g; x.fillRect(0, 46, 1024, 118);
    for (let i = 0; i < 9; i++) { x.fillStyle = '#7d858b'; x.fillRect(i * 114, 46, 5, 118); }
    for (let i = 0; i < 10; i++) { if (Math.random() < 0.35) continue; x.fillStyle = 'rgba(8,8,8,0.6)'; const px = 40 + i * 100; x.beginPath(); x.arc(px, 110, 15, 0, Math.PI * 2); x.fill(); x.fillRect(px - 17, 122, 34, 40); }
    for (const dx of flip ? [120, 520, 900] : [70, 450, 850]) { x.fillStyle = '#5c646a'; x.fillRect(dx, 40, 74, 216); x.fillStyle = '#2a3238'; x.fillRect(dx + 6, 46, 29, 200); x.fillRect(dx + 39, 46, 29, 200); x.fillStyle = '#0e5b9c'; x.fillRect(dx + 30, 200, 14, 14); }
    x.fillStyle = '#3d4246'; x.fillRect(0, 230, 1024, 26);
    x.fillStyle = '#b3121f'; x.fillRect(0, 176, 1024, 6);
    x.fillStyle = '#0e3a78'; x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `400 26px ${FONT_SIGN}`;
    x.fillText('הרכבת הקלה · ירושלים', 300, 205);
    speckle(x, 1024, 256, 1500, ['#000', '#fff'], 1, 2, 0.06);
    return canvasTex(c);
  });
}
export function tramFrontTex() {
  return memo('tramfront', () => {
    const [c, x] = makeCanvas(256, 256);
    x.fillStyle = '#c3c8cc'; x.fillRect(0, 0, 256, 256);
    x.fillStyle = '#16181a'; x.fillRect(16, 8, 224, 26);
    x.fillStyle = '#ffb21a'; x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `400 18px ${FONT_SIGN}`;
    x.fillText('L1  הר הרצל', 128, 22);
    const g = x.createLinearGradient(0, 40, 0, 170); g.addColorStop(0, '#0f171d'); g.addColorStop(1, '#46606f');
    x.fillStyle = g; x.beginPath(); x.moveTo(20, 40); x.lineTo(236, 40); x.lineTo(226, 172); x.lineTo(30, 172); x.fill();
    x.fillStyle = '#26292c'; x.fillRect(10, 176, 236, 70);
    x.fillStyle = '#fffbe0'; x.beginPath(); x.arc(46, 196, 10, 0, Math.PI * 2); x.arc(210, 196, 10, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#d01a22'; x.beginPath(); x.arc(70, 198, 6, 0, Math.PI * 2); x.arc(186, 198, 6, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#eee'; x.font = `700 30px Arial`; x.fillText('53', 128, 222);
    return canvasTex(c);
  });
}
export function taxiSignTex() {
  return memo('taxisign', () => {
    const [c, x] = makeCanvas(256, 64);
    x.fillStyle = '#ffd21a'; x.fillRect(0, 0, 256, 64);
    x.fillStyle = '#111'; x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `400 40px ${FONT_SIGN}`; x.fillText('מונית', 128, 34);
    return canvasTex(c);
  });
}
