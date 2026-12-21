const KEY = 'naruts-save-v1';
const DEFAULT = () => ({
  v: 1,
  wallet: { torah: 0, gemara: 0, mishnah: 0, siddur: 0, tehillim: 0 },
  keter: 0,
  owned: ['bochur'],
  selected: 'bochur',
  city: 'bneiBrak',
  level: 1,
  maxLevel: 1,
  levelObj: {},
  levelDone: {},
  stats: { highScore: 0, bestDistance: 0, runs: 0, totalDistance: 0, totalBooks: 0, byType: { torah: 0, gemara: 0, mishnah: 0, siddur: 0, tehillim: 0 }, jumps: 0, slides: 0, caught: 0, playTime: 0, stumbles: 0, bestLevel: 1 },
  settings: { music: true, sfx: true, voice: true, quality: 'auto' },
  seenIntro: false,
});

function merge(def, src) {
  if (typeof def !== 'object' || def === null || Array.isArray(def)) return src === undefined ? def : src;
  const out = { ...def };
  for (const k of Object.keys(src || {})) out[k] = k in def ? merge(def[k], src[k]) : src[k];
  return out;
}

export const save = (() => {
  let data;
  try { data = merge(DEFAULT(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { data = DEFAULT(); }
  return data;
})();

export function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* storage full or disabled */ }
}
export function resetSave() {
  const d = DEFAULT();
  d.settings = { ...save.settings };
  for (const k of Object.keys(save)) delete save[k];
  Object.assign(save, d);
  persist();
}
