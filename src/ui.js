import { BOOKS, BOOK_ORDER, RARE, CHARACTERS, charById, CITIES, getLevel, objectiveText } from './data.js';
import { save, persist, resetSave } from './save.js';
import { bookCoverDataURL } from './textures.js';

const $ = (sel, root = document) => root.querySelector(sel);
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
  return el;
}
const fmt = (n) => Math.floor(n).toLocaleString('he-IL');

/* ---------- icons ---------- */
const ICONS = {
  play: '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><rect x="6" y="4" width="4.5" height="16" rx="1.2" fill="currentColor"/><rect x="13.5" y="4" width="4.5" height="16" rx="1.2" fill="currentColor"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  shop: '<svg viewBox="0 0 24 24"><circle cx="12" cy="7" r="4" fill="currentColor"/><path d="M4 21c0-5 3.6-8 8-8s8 3 8 8z" fill="currentColor"/><path d="M6.5 5.2h11l-1.2-2.4H7.7z" fill="currentColor"/></svg>',
  city: '<svg viewBox="0 0 24 24"><path d="M3 21V9l5-3v15M8 21V4h8v17M16 21V10l5 2v9" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M10.5 7h3M10.5 10h3M10.5 13h3" stroke="currentColor" stroke-width="1.6"/></svg>',
  levels: '<svg viewBox="0 0 24 24"><path d="M4 20h4v-6H4zM10 20h4V9h-4zM16 20h4V4h-4z" fill="currentColor"/></svg>',
  books: '<svg viewBox="0 0 24 24"><path d="M4 4h5v16H4zM10 4h4v16h-4z" fill="currentColor"/><path d="M15.5 5.2l3.8-1 3.4 14.6-3.8 1z" fill="currentColor"/></svg>',
  stats: '<svg viewBox="0 0 24 24"><path d="M3 20h18" stroke="currentColor" stroke-width="2"/><path d="M5 16l4-5 4 3 6-8" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  settings: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M19.4 13a7.6 7.6 0 000-2l2-1.6-2-3.4-2.4 1a7.4 7.4 0 00-1.7-1L15 3.5h-4l-.4 2.5a7.4 7.4 0 00-1.7 1l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 000 2l-2 1.6 2 3.4 2.4-1a7.4 7.4 0 001.7 1l.4 2.5h4l.4-2.5a7.4 7.4 0 001.7-1l2.4 1 2-3.4zM12 15.5A3.5 3.5 0 1112 8.5a3.5 3.5 0 010 7z"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2" fill="currentColor"/><path d="M8 10V7a4 4 0 018 0v3" stroke="currentColor" stroke-width="2.4" fill="none"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  replay: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 108-8H8" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M9 1L5 4l4 3" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  home: '<svg viewBox="0 0 24 24"><path d="M3 11l9-7 9 7v9h-6v-6H9v6H3z" fill="currentColor"/></svg>',
  radio: '<svg viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="15" rx="2" fill="currentColor"/><path d="M14 7V1.5" stroke="currentColor" stroke-width="2"/><rect x="9" y="10" width="6" height="4" rx="1" fill="#0007"/></svg>',
};
const icon = (n) => h('span', { class: 'ic', html: ICONS[n] });

let coverCache = {};
export function bookImg(type, cls = 'bk') {
  if (type === 'torah') return h('span', { class: cls + ' torah', html: '<svg viewBox="0 0 40 52"><rect x="9" y="2" width="3.5" height="48" rx="1.5" fill="#6b3e1e"/><rect x="27.5" y="2" width="3.5" height="48" rx="1.5" fill="#6b3e1e"/><circle cx="10.7" cy="4" r="3.6" fill="#e6e8ea"/><circle cx="29.3" cy="4" r="3.6" fill="#e6e8ea"/><path d="M6 12q14-5 28 0v32q-14 4-28 0z" fill="#8a1428"/><path d="M6 12q14-5 28 0v4q-14-5-28 0z" fill="#5a0a18"/><rect x="14" y="20" width="12" height="11" rx="1.5" fill="#d8dadc"/><path d="M20 33l-5 8h10z" fill="#f0c44a"/><path d="M7 41q13 4 26 0" stroke="#f0c44a" stroke-width="1.6" fill="none"/></svg>' });
  if (type === 'keter') return h('span', { class: cls + ' keter', html: '<svg viewBox="0 0 40 40"><path d="M5 30L3 11l9 8 8-14 8 14 9-8-2 19z" fill="#ffcf4a" stroke="#a8761c" stroke-width="1.5"/><rect x="5" y="30" width="30" height="6" rx="1.5" fill="#e2b44a"/><circle cx="20" cy="22" r="3" fill="#e2203a"/><circle cx="11" cy="24" r="2" fill="#2a6ae2"/><circle cx="29" cy="24" r="2" fill="#2a6ae2"/></svg>' });
  if (!coverCache[type]) coverCache[type] = bookCoverDataURL(type);
  return h('img', { class: cls, src: coverCache[type], alt: BOOKS[type].name, draggable: 'false' });
}
function priceChips(price, wallet) {
  return h('div', { class: 'chips' }, Object.entries(price).map(([k, v]) => h('span', { class: 'chip' + (wallet && wallet[k] < v ? ' short' : '') }, bookImg(k, 'bk sm'), h('b', {}, fmt(v)))));
}
function canAfford(price) { return Object.entries(price).every(([k, v]) => save.wallet[k] >= v); }

export class UI {
  constructor(root, actions) {
    this.root = root; this.a = actions;
    this.layers = {};
    for (const n of ['screen', 'hud', 'modal', 'toast']) { this.layers[n] = h('div', { class: 'layer layer-' + n }); root.append(this.layers[n]); }
    root.addEventListener('click', (e) => { if (e.target.closest('button')) this.a.click(); });
  }
  clear(layer) { this.layers[layer].replaceChildren(); }
  set(layer, el) { this.layers[layer].replaceChildren(el); }

  walletBar() {
    const bar = h('div', { class: 'wallet' }, BOOK_ORDER.map((k) => h('div', { class: 'wchip', title: BOOKS[k].name }, bookImg(k, 'bk sm'), h('b', {}, fmt(save.wallet[k])))));
    if (save.keter > 0) bar.append(h('div', { class: 'wchip gold', title: RARE.name }, bookImg('keter', 'bk sm'), h('b', {}, save.keter)));
    return bar;
  }
  header(title, onBack) {
    return h('div', { class: 'hdr' }, h('button', { class: 'btn icon ghost', 'aria-label': 'חזרה', onclick: onBack }, icon('back')), h('h2', {}, title), this.walletBar());
  }

  /* ---------- menu ---------- */
  menu() {
    this.clear('hud'); this.clear('modal');
    const ch = charById(save.selected), lv = getLevel(save.level), city = CITIES[save.city];
    const nav = [
      ['shop', 'דמויות', () => this.shop()], ['city', 'עיר', () => this.cities()], ['levels', 'שלבים', () => this.levels()],
      ['books', 'אוסף', () => this.inventory()], ['stats', 'סטטיסטיקה', () => this.stats()], ['settings', 'הגדרות', () => this.settings()],
    ];
    const el = h('div', { class: 'screen menu' },
      h('div', { class: 'menu-top' }, this.walletBar()),
      h('div', { class: 'logo' },
        h('div', { class: 'logo-main' }, h('span', { class: 'l1' }, 'נרוץ'), h('span', { class: 'l2' }, 'ולא'), h('span', { class: 'l3' }, 'נתגייס')),
        h('div', { class: 'tagline' }, 'בורחים מהצבא'),
      ),
      h('div', { class: 'menu-bottom' },
        h('div', { class: 'char-tag' }, h('b', {}, ch.name), h('span', {}, ch.en)),
        h('button', { class: 'btn play', onclick: () => this.a.play() }, icon('play'), h('span', { class: 'pl' }, 'רוץ!'), h('small', {}, `שלב ${lv.n} · ${lv.name} · ${city.name}`)),
        h('div', { class: 'nav' }, nav.map(([ic, label, fn]) => h('button', { class: 'btn nav-btn', onclick: fn }, icon(ic), h('span', {}, label)))),
        h('div', { class: 'best' }, `שיא: ${fmt(save.stats.highScore)} · מרחק מקסימלי: ${fmt(save.stats.bestDistance)} מ׳`),
      ),
    );
    this.set('screen', el);
    this.a.preview(save.selected); this.a.menuView('menu');
  }

  /* ---------- shop ---------- */
  shop(startId = save.selected) {
    let idx = CHARACTERS.findIndex((c) => c.id === startId);
    const panel = h('div', { class: 'shop-panel card' });
    const dots = h('div', { class: 'dots' });
    const render = () => {
      const c = CHARACTERS[idx];
      this.a.preview(c.id);
      const owned = save.owned.includes(c.id), sel = save.selected === c.id;
      let btn;
      if (sel) btn = h('button', { class: 'btn wide done', disabled: true }, icon('check'), 'נבחר');
      else if (owned) btn = h('button', { class: 'btn wide primary', onclick: () => { save.selected = c.id; persist(); render(); } }, 'בחר דמות');
      else {
        const ok = canAfford(c.price);
        btn = h('button', { class: 'btn wide ' + (ok ? 'buy' : 'disabled'), disabled: !ok, onclick: () => {
          if (!canAfford(c.price)) return;
          for (const [k, v] of Object.entries(c.price)) save.wallet[k] -= v;
          save.owned.push(c.id); save.selected = c.id; persist(); this.a.purchase(); this.toast('נפתחה דמות חדשה: ' + c.name, 'good');
          el.querySelector('.hdr').replaceWith(this.header('חנות דמויות', () => { this.a.preview(save.selected); this.menu(); })); render();
        } }, ok ? 'קנה ובחר' : 'אין מספיק ספרים');
      }
      panel.replaceChildren(
        h('div', { class: 'shop-name' }, h('h3', {}, c.name), h('span', { class: 'en' }, c.en)),
        h('p', { class: 'desc' }, c.desc),
        h('div', { class: 'shop-meta' }, owned ? h('span', { class: 'owned' }, icon('check'), 'ברשותך') : c.price ? priceChips(c.price, save.wallet) : h('span', { class: 'owned' }, 'חינם')),
        btn,
      );
      dots.replaceChildren(...CHARACTERS.map((cc, i) => h('i', { class: (i === idx ? 'on ' : '') + (save.owned.includes(cc.id) ? 'own' : '') })));
    };
    const go = (d) => { idx = (idx + d + CHARACTERS.length) % CHARACTERS.length; render(); };
    const el = h('div', { class: 'screen shop' },
      this.header('חנות דמויות', () => { this.a.preview(save.selected); this.menu(); }),
      h('div', { class: 'shop-stage' },
        h('button', { class: 'btn icon round arrow prev', 'aria-label': 'הקודם', onclick: () => go(-1) }, icon('back')),
        h('button', { class: 'btn icon round arrow next', 'aria-label': 'הבא', onclick: () => go(1) }, icon('next')),
      ),
      h('div', { class: 'shop-bottom' }, dots, panel),
    );
    this.shopGo = go;
    this.set('screen', el);
    this.a.menuView('shop');
    render();
  }

  /* ---------- cities ---------- */
  cities() {
    const card = (c) => h('button', { class: 'city-card ' + c.id + (save.city === c.id ? ' sel' : ''), onclick: () => { if (save.city !== c.id) this.a.setCity(c.id); else this.menu(); } },
      h('div', { class: 'city-art' }, h('div', { class: 'sky' }), h('div', { class: 'bld b1' }), h('div', { class: 'bld b2' }), h('div', { class: 'bld b3' }), h('div', { class: 'bld b4' }), h('div', { class: 'road' })),
      h('div', { class: 'city-info' }, h('h3', {}, c.name), h('span', { class: 'en' }, c.en), h('p', {}, c.desc), save.city === c.id ? h('span', { class: 'badge' }, icon('check'), 'נבחרה') : h('span', { class: 'badge go' }, 'בחר עיר')));
    this.set('screen', h('div', { class: 'screen panel-screen' }, this.header('בחירת עיר', () => this.menu()), h('div', { class: 'scroll' }, h('div', { class: 'cities' }, Object.values(CITIES).map(card)))));
    this.a.menuView('dim');
  }

  /* ---------- levels ---------- */
  levels(selN = save.level) {
    const max = save.maxLevel;
    const detail = h('div', { class: 'level-detail card' });
    const grid = h('div', { class: 'level-grid' });
    const show = (n) => {
      const lv = getLevel(n); const prog = save.levelObj[n] || [0, 0, 0];
      grid.querySelectorAll('.lv').forEach((b) => b.classList.toggle('sel', +b.dataset.n === n));
      detail.replaceChildren(
        h('div', { class: 'ld-head' }, h('h3', {}, `שלב ${n} — ${lv.name}`), h('span', { class: 'en' }, lv.en)),
        h('div', { class: 'ld-meta' }, h('span', {}, `מהירות ×${(lv.speedStart / 10.5).toFixed(1)}`), h('span', {}, `מכפיל ניקוד ×${lv.multiplier}`)),
        h('ul', { class: 'objs' }, lv.objectives.map((o, i) => {
          const v = Math.min(prog[i] || 0, o.n), done = v >= o.n || save.levelDone[n];
          return h('li', { class: done ? 'done' : '' }, h('span', { class: 'ob-ic' }, done ? icon('check') : String(i + 1)), h('div', { class: 'ob-t' }, h('span', {}, objectiveText(o)), h('div', { class: 'bar' }, h('i', { style: `width:${done ? 100 : (v / o.n) * 100}%` }))));
        })),
        h('div', { class: 'ld-reward' }, h('span', {}, 'פרס:'), priceChips(lv.reward)),
        h('button', { class: 'btn wide primary', onclick: () => { save.level = n; persist(); this.a.play(); } }, icon('play'), `שחק שלב ${n}`),
      );
    };
    const count = Math.max(10, max + 3);
    for (let n = 1; n <= count; n++) {
      const locked = n > max, done = !!save.levelDone[n];
      grid.append(h('button', { class: 'lv' + (locked ? ' locked' : '') + (done ? ' done' : ''), 'data-n': n, disabled: locked, onclick: () => show(n) },
        locked ? icon('lock') : h('b', {}, n), h('small', {}, locked ? 'נעול' : getLevel(n).name), done ? h('span', { class: 'star' }, '★') : null));
    }
    this.set('screen', h('div', { class: 'screen panel-screen' }, this.header('שלבים', () => this.menu()), h('div', { class: 'scroll' }, grid, detail)));
    this.a.menuView('dim');
    show(Math.min(selN, max));
  }

  /* ---------- inventory ---------- */
  inventory() {
    const st = save.stats;
    const rows = BOOK_ORDER.map((k) => h('div', { class: 'inv-row card' }, bookImg(k, 'bk lg'), h('div', { class: 'inv-t' }, h('h3', {}, BOOKS[k].name), h('span', { class: 'en' }, BOOKS[k].en), h('span', { class: 'val' }, `${BOOKS[k].value} נקודות`)),
      h('div', { class: 'inv-n' }, h('b', {}, fmt(save.wallet[k])), h('small', {}, `נאספו: ${fmt(st.byType[k])}`))));
    rows.push(h('div', { class: 'inv-row card gold' }, bookImg('keter', 'bk lg'), h('div', { class: 'inv-t' }, h('h3', {}, RARE.name), h('span', { class: 'en' }, 'פריט נדיר · משלב 5'), h('span', { class: 'val' }, `${RARE.value} נקודות`)), h('div', { class: 'inv-n' }, h('b', {}, save.keter), h('small', {}, 'נמצאו'))));
    this.set('screen', h('div', { class: 'screen panel-screen' }, this.header('האוסף שלי', () => this.menu()), h('div', { class: 'scroll' }, h('p', { class: 'hint' }, 'הספרים שאספת הם המטבע לקניית דמויות.'), h('div', { class: 'inv' }, rows))));
    this.a.menuView('dim');
  }

  /* ---------- stats ---------- */
  stats() {
    const s = save.stats;
    const t = s.playTime; const tt = `${Math.floor(t / 3600)}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
    const items = [['שיא ניקוד', fmt(s.highScore)], ['המרחק הארוך ביותר', fmt(s.bestDistance) + ' מ׳'], ['מרחק כולל', fmt(s.totalDistance) + ' מ׳'], ['ספרים שנאספו', fmt(s.totalBooks)], ['ריצות', fmt(s.runs)], ['פעמים שנתפסת', fmt(s.caught)], ['קפיצות', fmt(s.jumps)], ['החלקות', fmt(s.slides)], ['היתקלויות', fmt(s.stumbles)], ['זמן משחק', tt], ['השלב הגבוה', fmt(save.maxLevel)], ['דמויות', `${save.owned.length}/${CHARACTERS.length}`]];
    this.set('screen', h('div', { class: 'screen panel-screen' }, this.header('סטטיסטיקה', () => this.menu()), h('div', { class: 'scroll' }, h('div', { class: 'stats-grid' }, items.map(([k, v]) => h('div', { class: 'stat card' }, h('small', {}, k), h('b', {}, v)))))));
    this.a.menuView('dim');
  }

  /* ---------- settings ---------- */
  toggle(label, key) {
    const b = h('button', { class: 'switch' + (save.settings[key] ? ' on' : ''), role: 'switch', 'aria-checked': String(!!save.settings[key]), onclick: () => { save.settings[key] = !save.settings[key]; persist(); this.a.settingsChanged(); b.classList.toggle('on', save.settings[key]); b.setAttribute('aria-checked', String(save.settings[key])); } }, h('i'));
    return h('div', { class: 'set-row' }, h('span', {}, label), b);
  }
  settings() {
    const q = h('div', { class: 'seg' }, [['auto', 'אוטומטי'], ['high', 'גבוהה'], ['low', 'חסכונית']].map(([v, l]) => h('button', { class: save.settings.quality === v ? 'on' : '', onclick: (e) => { save.settings.quality = v; persist(); this.a.settingsChanged(true); q.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.currentTarget)); } }, l)));
    this.set('screen', h('div', { class: 'screen panel-screen' }, this.header('הגדרות', () => this.menu()), h('div', { class: 'scroll' },
      h('div', { class: 'card settings' }, this.toggle('מוזיקה', 'music'), this.toggle('אפקטים קוליים', 'sfx'), this.toggle('קריאות קוליות', 'voice'), h('div', { class: 'set-row' }, h('span', {}, 'איכות גרפיקה'), q)),
      h('div', { class: 'card settings' }, h('div', { class: 'set-row' }, h('span', {}, 'שליטה'), h('small', {}, 'החלקה באצבע · חצים / WASD · רווח לקפיצה · P להשהיה'))),
      h('div', { class: 'card settings credits' }, h('div', { class: 'set-row' }, h('span', {}, 'קרדיטים'), h('small', {}, 'תמונות חזיתות ומודעות ממאה שערים: שלמה רודד, אתר פיקיויקי, דרך ויקישיתוף (CC BY 2.5). טקסטורות אספלט, טיח ואבן ותאורת רחוב: Poly Haven (CC0).'))),
      h('button', { class: 'btn wide danger', onclick: () => this.confirm('לאפס את כל ההתקדמות?', 'כל הספרים, הדמויות והשיאים יימחקו.', () => { resetSave(); this.a.reset(); }) }, 'איפוס התקדמות'),
      h('p', { class: 'fine' }, 'נרוץ ולא נתגייס · משחק הומוריסטי. כל הדמויות, המקומות והאירועים בדיוניים.'),
    )));
    this.a.menuView('dim');
  }
  confirm(title, text, yes) {
    const close = () => this.clear('modal');
    this.set('modal', h('div', { class: 'modal-back' }, h('div', { class: 'modal card' }, h('h2', {}, title), h('p', {}, text), h('div', { class: 'row' }, h('button', { class: 'btn danger', onclick: () => { close(); yes(); } }, 'כן, אפס'), h('button', { class: 'btn ghost', onclick: close }, 'ביטול')))));
  }

  /* ---------- HUD ---------- */
  hud(lv) {
    this.clear('screen'); this.clear('modal');
    this.h = {};
    const H = this.h;
    H.score = h('b', {}, '0'); H.dist = h('span', {}, '0 מ׳'); H.books = h('b', {}, '0');
    H.chase = h('i'); H.chaseWrap = h('div', { class: 'chase' }, h('span', { class: 'soldier-ic', html: '<svg viewBox="0 0 24 24"><circle cx="12" cy="7" r="4" fill="#5a5f3d"/><path d="M7 5.5q5-4 10 0v-1q-5-4-10 0z" fill="#4f5536"/><path d="M5 22c0-5 3-8 7-8s7 3 7 8z" fill="#5a5f3d"/></svg>' }), h('div', { class: 'cbar' }, H.chase), h('span', { class: 'runner-ic', html: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4" fill="#f0c6a2"/><path d="M6 5.5h12l-1.4-3H7.4z" fill="#111"/><path d="M5 22c0-5 3-8 7-8s7 3 7 8z" fill="#151515"/><path d="M11 14h2v8h-2z" fill="#fff"/></svg>' }));
    H.objs = h('div', { class: 'hud-objs' });
    H.lv = lv;
    const el = h('div', { class: 'hud' },
      h('div', { class: 'hud-top' },
        h('button', { class: 'btn icon round pause', 'aria-label': 'השהה', onclick: () => this.a.pause() }, icon('pause')),
        H.chaseWrap,
        h('div', { class: 'scorebox' }, H.score, H.dist),
      ),
      h('div', { class: 'hud-sub' }, h('div', { class: 'bookbox' }, bookImg('gemara', 'bk sm'), H.books), h('div', { class: 'lvtag' }, `שלב ${lv.n}`), H.objs),
      H.pops = h('div', { class: 'pops' }),
      H.bubbles = h('div', { class: 'bubbles' }),
    );
    this.set('hud', el);
    this.objEls = lv.objectives.map((o) => { const bar = h('i'); const row = h('div', { class: 'hobj' }, h('span', {}, objectiveText(o)), h('div', { class: 'bar' }, bar)); H.objs.append(row); return { row, bar }; });
  }
  updateHud(d) {
    const H = this.h; if (!H) return;
    H.score.textContent = fmt(d.run.score);
    H.dist.textContent = fmt(d.run.distance) + ' מ׳';
    H.books.textContent = fmt(d.run.booksTotal);
    H.chase.style.width = Math.round(d.chase * 100) + '%';
    H.chaseWrap.classList.toggle('hot', d.chase > 0.8);
    d.lv.objectives.forEach((o, i) => { const e = this.objEls[i]; const v = Math.min(1, d.objVals[i] / o.n); e.bar.style.width = (v * 100) + '%'; e.row.classList.toggle('done', d.objDone[i]); });
  }
  pop(type, value) {
    if (!this.h) return;
    const p = h('div', { class: 'pop ' + type }, bookImg(type, 'bk sm'), `+${value}`);
    this.h.pops.append(p); setTimeout(() => p.remove(), 900);
    this.h.books.parentElement.classList.remove('bump'); void this.h.books.offsetWidth; this.h.books.parentElement.classList.add('bump');
  }
  bubble(who, text) {
    const host = this.h ? this.h.bubbles : this.layers.toast;
    const b = h('div', { class: 'bubble ' + who, dir: /[\u0590-\u05FF]/.test(text) ? 'rtl' : 'ltr' }, who === 'soldier' ? h('span', { class: 'who' }, icon('radio'), 'החייל') : h('span', { class: 'who' }, { player: 'אתה', crowd: 'המפגינים', inmate: 'עציר', police: 'משטרה' }[who] || who), h('span', { class: 'tx' }, text));
    host.querySelectorAll('.bubble.' + who).forEach((x) => x.remove());
    host.append(b); setTimeout(() => b.classList.add('out'), 2600); setTimeout(() => b.remove(), 3000);
  }
  fade(on) {
    if (!this.fadeEl) { this.fadeEl = h('div', { class: 'fade' }); this.layers.modal.before(this.fadeEl); }
    this.fadeEl.classList.toggle('on', !!on);
  }
  objectiveDone(i, lv) { this.toast('✓ ' + objectiveText(lv.objectives[i]), 'good'); }
  warn() { const w = h('div', { class: 'warn-flash' }); this.layers.toast.append(w); setTimeout(() => w.remove(), 700); }
  toast(text, kind = '') {
    const t = h('div', { class: 'toast ' + kind }, text);
    this.layers.toast.append(t); setTimeout(() => t.classList.add('out'), 2200); setTimeout(() => t.remove(), 2600);
  }
  tutorial() {
    const steps = [['↔', 'החלק ימינה ושמאלה כדי להחליף נתיב'], ['↑', 'החלק למעלה כדי לקפוץ'], ['↓', 'החלק למטה כדי להתגלגל מתחת למחסומים'], ['★', 'אסוף ספרים — הם המטבע בחנות!']];
    steps.forEach(([ic, tx], i) => setTimeout(() => { if (this.h) { const el = h('div', { class: 'tut' }, h('b', {}, ic), h('span', {}, tx)); this.h.pops.append(el); setTimeout(() => el.remove(), 2600); } }, 600 + i * 2900));
  }

  /* ---------- pause / over / complete ---------- */
  pause() {
    this.set('modal', h('div', { class: 'modal-back' }, h('div', { class: 'modal card pause-m' },
      h('h2', {}, 'הפסקה'),
      h('button', { class: 'btn wide primary', onclick: () => this.a.resume() }, icon('play'), 'המשך'),
      h('button', { class: 'btn wide', onclick: () => this.a.restart() }, icon('replay'), 'התחל מחדש'),
      h('button', { class: 'btn wide ghost', onclick: () => this.a.toMenu() }, icon('home'), 'תפריט ראשי'),
      h('div', { class: 'mini-set' }, this.toggle('מוזיקה', 'music'), this.toggle('אפקטים', 'sfx')),
    )));
  }
  resumeHud() { this.clear('modal'); }
  gameOver(r) {
    const run = r.run;
    this.clear('hud');
    const books = h('div', { class: 'chips' }, BOOK_ORDER.filter((k) => run.books[k] > 0).map((k) => h('span', { class: 'chip' }, bookImg(k, 'bk sm'), h('b', {}, run.books[k]))), run.keter ? h('span', { class: 'chip gold' }, bookImg('keter', 'bk sm'), h('b', {}, run.keter)) : null);
    this.set('modal', h('div', { class: 'modal-back over-back' }, h('div', { class: 'modal card over' },
      h('div', { class: 'stamp' }, 'נתפסת!'),
      r.best ? h('div', { class: 'record' }, '★ שיא חדש! ★') : null,
      h('div', { class: 'res-grid' },
        h('div', {}, h('small', {}, 'ניקוד'), h('b', {}, fmt(run.score))),
        h('div', {}, h('small', {}, 'מרחק'), h('b', {}, fmt(run.distance) + ' מ׳')),
        h('div', {}, h('small', {}, 'ספרים'), h('b', {}, fmt(run.booksTotal))),
        h('div', {}, h('small', {}, 'שיא'), h('b', {}, fmt(save.stats.highScore))),
        h('div', {}, h('small', {}, 'שלב'), h('b', {}, `${r.level.n} · ${r.level.name}`)),
        h('div', {}, h('small', {}, 'זמן'), h('b', {}, `${Math.floor(run.time / 60)}:${String(Math.floor(run.time % 60)).padStart(2, '0')}`)),
      ),
      run.booksTotal || run.keter ? books : h('p', { class: 'fine' }, 'לא נאספו ספרים בריצה הזו'),
      h('ul', { class: 'objs small' }, r.level.objectives.map((o, i) => h('li', { class: r.objDone[i] ? 'done' : '' }, h('span', { class: 'ob-ic' }, r.objDone[i] ? icon('check') : String(i + 1)), h('div', { class: 'ob-t' }, h('span', {}, objectiveText(o)), h('div', { class: 'bar' }, h('i', { style: `width:${Math.min(100, r.objVals[i] / o.n * 100)}%` })))))),
      h('div', { class: 'row' },
        h('button', { class: 'btn primary big', onclick: () => this.a.restart() }, icon('replay'), 'שוב!'),
        h('button', { class: 'btn ghost big', onclick: () => this.a.toMenu() }, icon('home'), 'תפריט'),
      ),
    )));
  }
  levelComplete(r) {
    this.clear('hud');
    this.set('modal', h('div', { class: 'modal-back' }, h('div', { class: 'modal card complete' },
      h('div', { class: 'stars' }, h('span', {}, '★'), h('span', {}, '★'), h('span', {}, '★')),
      h('h2', {}, `שלב ${r.level.n} הושלם!`),
      h('p', {}, 'החייל איבד את העקבות שלך... בינתיים.'),
      h('div', { class: 'res-grid' },
        h('div', {}, h('small', {}, 'ניקוד'), h('b', {}, fmt(r.run.score))),
        h('div', {}, h('small', {}, 'מרחק'), h('b', {}, fmt(r.run.distance) + ' מ׳')),
        h('div', {}, h('small', {}, 'ספרים'), h('b', {}, fmt(r.run.booksTotal))),
      ),
      h('div', { class: 'ld-reward' }, h('span', {}, 'פרס השלב:'), priceChips(r.reward)),
      h('div', { class: 'row' },
        h('button', { class: 'btn primary big', onclick: () => this.a.play() }, icon('play'), `לשלב ${r.level.n + 1}`),
        h('button', { class: 'btn ghost big', onclick: () => this.a.toMenu() }, icon('home'), 'תפריט'),
      ),
    )));
  }
  loading(on, text = 'טוען...') {
    let l = $('#loading');
    if (on) {
      if (!l) { l = h('div', { id: 'loading' }, h('div', { class: 'logo small' }, h('div', { class: 'logo-main' }, h('span', { class: 'l1' }, 'נרוץ'), h('span', { class: 'l2' }, 'ולא'), h('span', { class: 'l3' }, 'נתגייס'))), h('div', { class: 'spinner' }), h('p', {}, text)); document.body.append(l); }
      else l.querySelector('p').textContent = text;
    } else if (l) { l.classList.add('out'); setTimeout(() => l.remove(), 400); }
  }
}
