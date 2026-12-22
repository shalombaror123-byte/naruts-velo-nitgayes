export const BOOKS = {
  torah: { id: 'torah', name: 'ספר תורה', plural: 'ספרי תורה', en: 'Sefer Torah', value: 100, color: '#8a1428' },
  gemara: { id: 'gemara', name: 'גמרא', plural: 'גמרות', en: 'Gemara', value: 50, color: '#6b3318' },
  mishnah: { id: 'mishnah', name: 'משנה', plural: 'משניות', en: 'Mishnah', value: 30, color: '#1e3f78' },
  siddur: { id: 'siddur', name: 'סידור', plural: 'סידורים', en: 'Siddur', value: 20, color: '#1a1a1a' },
  tehillim: { id: 'tehillim', name: 'תהלים', plural: 'תהלים', en: 'Tehillim', value: 15, color: '#1e5c3a' },
};
export const BOOK_ORDER = ['torah', 'gemara', 'mishnah', 'siddur', 'tehillim'];
export const RARE = { id: 'keter', name: 'כתר תורה', en: 'Golden Keter', value: 500 };

/* Characters: look = appearance, run = running style, idle = menu animation */
export const CHARACTERS = [
  {
    id: 'bochur', name: 'בחור ישיבה', en: 'Yeshiva Bochur', price: null,
    desc: 'הבחור שלנו. היה באמצע סוגיא כשהכל התחיל.',
    look: { skin: '#f2cdb0', hair: '#3a2414', beard: 'young', beardColor: '#4a2e18', peyot: 'curly', peyotLen: 0.34, hat: 'hasidic', hatBrim: 0.23, hatColor: '#0c0c0c', shirt: '#f8f8f4', jacket: 'rekel', jacketColor: '#0e0e10', coatLen: 0.6, pants: '#121212', tzitzit: false, glasses: true, glassesColor: '#3a3a3a', eyes: '#3a2414', brow: 0.95, nose: 1.05, height: 1.03, build: 0.9, age: 0 },
    run: { stride: 1, lean: 0.2, bounce: 0.07, arms: 1, style: 'normal' }, idle: 'shuckel',
  },
  {
    id: 'sephardi', name: 'בחור ספרדי', en: 'Young Sephardi Bochur', price: { tehillim: 60 },
    desc: 'חליפה מגוהצת, מגבעת מדויקת, וזריזות של מי שרץ לכל מניין.',
    look: { skin: '#c9946b', hair: '#140c08', beard: 'stubble', beardColor: '#140c08', peyot: 'none', hat: 'fedoraNarrow', hatColor: '#0f0f0f', shirt: '#ffffff', jacket: 'suit', jacketColor: '#141414', pants: '#141414', tzitzit: true, glasses: false, eyes: '#1e120a', brow: 1.3, nose: 1.1, height: 0.98, build: 0.95, age: 0 },
    run: { stride: 1.05, lean: 0.22, bounce: 0.08, arms: 1.15, style: 'pump' }, idle: 'bounce',
  },
  {
    id: 'olderBochur', name: 'בחור מבוגר', en: 'Older Yeshiva Bochur', price: { siddur: 80 },
    desc: 'כבר כמה שנים בישיבה. מכיר כל קיצור דרך בשכונה.',
    look: { skin: '#eab993', hair: '#3a2616', beard: 'short', beardColor: '#3a2616', peyot: 'short', hat: 'fedora', hatColor: '#151515', shirt: '#f4f4ef', jacket: 'suit', jacketColor: '#1a1a1c', pants: '#18181a', tzitzit: true, glasses: true, glassesColor: '#1c1c1c', eyes: '#4a3020', brow: 1.1, nose: 1.15, height: 1.03, build: 1.05, age: 1 },
    run: { stride: 0.95, lean: 0.17, bounce: 0.06, arms: 0.9, style: 'holdHat' }, idle: 'shuckel',
  },
  {
    id: 'businessman', name: 'איש עסקים חרדי', en: 'Haredi Businessman', price: { mishnah: 100 },
    desc: 'רץ עם התיק, הטלפון הכשר מצלצל, והפגישה בעוד חמש דקות.',
    look: { skin: '#e8b98f', hair: '#2a2018', beard: 'trim', beardColor: '#2a2018', peyot: 'tucked', hat: 'fedora', hatColor: '#101010', shirt: '#eef3fb', jacket: 'suit', jacketColor: '#1c2638', pants: '#1c2638', tie: '#7a1622', tzitzit: false, glasses: false, eyes: '#2d4a6a', brow: 1, nose: 1, height: 1.02, build: 1.08, age: 1, prop: 'briefcase' },
    run: { stride: 1, lean: 0.24, bounce: 0.06, arms: 0.8, style: 'briefcase' }, idle: 'watch',
  },
  {
    id: 'hasidicBochur', name: 'בחור חסידי', en: 'Hasidic Bochur', price: { tehillim: 120, siddur: 40 },
    desc: 'פאות מסולסלות, רעקל ארוך ושמחה שאין לה גבול.',
    look: { skin: '#f5d2b4', hair: '#7a4a22', beard: 'none', beardColor: '#7a4a22', peyot: 'curly', peyotLen: 0.2, hat: 'hasidic', hatColor: '#0d0d0d', shirt: '#ffffff', jacket: 'rekel', jacketColor: '#0b0b0b', coatLen: 0.55, gartel: true, pants: '#101010', tzitzit: false, glasses: false, eyes: '#4a6a3a', brow: 0.9, nose: 0.95, height: 0.97, build: 0.92, age: 0 },
    run: { stride: 1.05, lean: 0.15, bounce: 0.1, arms: 1.35, style: 'flail' }, idle: 'dance',
  },
  {
    id: 'olderHaredi', name: 'חרדי מבוגר', en: 'Older Haredi Man', price: { gemara: 60 },
    desc: 'ראה הכל כבר. עדיין רץ מהר מכל חייל.',
    look: { skin: '#e3b08c', hair: '#9a9a96', beard: 'long', beardColor: '#a9a9a4', beardLen: 1, peyot: 'short', hat: 'fedora', hatColor: '#141414', shirt: '#f0f0ea', jacket: 'frock', jacketColor: '#121214', coatLen: 0.6, pants: '#141416', tzitzit: false, glasses: true, glassesColor: '#6b5a3a', eyes: '#3b2a1c', brow: 1.4, nose: 1.25, height: 0.96, build: 1.12, age: 2 },
    run: { stride: 0.78, lean: 0.27, bounce: 0.05, arms: 0.6, style: 'elbows' }, idle: 'beard',
  },
  {
    id: 'rabbi', name: 'רב', en: 'Rabbi', price: { gemara: 100 },
    desc: 'רץ עם הספר צמוד ללב. אף שיעור לא יתבטל.',
    look: { skin: '#ecbf9a', hair: '#3c2e24', beard: 'full', beardColor: '#4b3a2e', beardLen: 0.8, peyot: 'short', hat: 'rabbi', hatColor: '#0e0e0e', shirt: '#ffffff', jacket: 'frock', jacketColor: '#0f0f11', coatLen: 0.62, pants: '#111113', tzitzit: false, glasses: true, glassesColor: '#222', eyes: '#3a2a1a', brow: 1.2, nose: 1.1, height: 1.0, build: 1.05, age: 1, prop: 'sefer' },
    run: { stride: 0.85, lean: 0.2, bounce: 0.06, arms: 0.8, style: 'book' }, idle: 'read',
  },
  {
    id: 'hasidicMan', name: 'חסיד בבעקיטשע', en: 'Hasid in Bekishe', price: { siddur: 150, gemara: 60 },
    desc: 'שטריימל, בעקיטשע מבריקה וגארטל. בורח בסטייל של שבת.',
    look: { skin: '#f1c9a6', hair: '#1c120c', beard: 'full', beardColor: '#2a1a10', beardLen: 1, peyot: 'curly', peyotLen: 0.24, hat: 'shtreimel', hatColor: '#0c0c0c', shirt: '#ffffff', jacket: 'bekishe', jacketColor: '#09090c', coatLen: 0.72, gartel: true, pants: '#0d0d0d', socks: '#ffffff', tzitzit: false, glasses: false, eyes: '#2b1b10', brow: 1.1, nose: 1.05, height: 1.01, build: 1.0, age: 1 },
    run: { stride: 0.95, lean: 0.17, bounce: 0.09, arms: 0.9, style: 'holdHat' }, idle: 'shuckel',
  },
  {
    id: 'roshYeshiva', name: 'ראש ישיבה', en: 'Rosh Yeshiva', price: { mishnah: 150, torah: 3 },
    desc: 'מגיד שיעור כללי עם זקן לבן. הבחורים רצים אחריו, והוא רץ מהחייל.',
    look: { skin: '#e9b997', hair: '#e8e6e0', beard: 'long', beardColor: '#f1efe9', beardLen: 1.25, peyot: 'short', hat: 'rabbi', hatColor: '#0b0b0b', shirt: '#ffffff', jacket: 'frock', jacketColor: '#0b0b0d', coatLen: 0.72, pants: '#0f0f10', tzitzit: false, glasses: true, glassesColor: '#a08a50', eyes: '#30302a', brow: 1.5, nose: 1.2, height: 0.97, build: 1.0, age: 3 },
    run: { stride: 0.8, lean: 0.22, bounce: 0.05, arms: 0.7, style: 'holdCoat' }, idle: 'beard',
  },
  {
    id: 'admor', name: 'אדמו"ר', en: 'Admor', price: { torah: 5, gemara: 150 },
    desc: 'הרבי בכבודו ובעצמו, בספודיק גבוה ובבעקיטשע משי. כל השכונה מפנה לו דרך.',
    look: { skin: '#efc4a0', hair: '#d9d6cf', beard: 'long', beardColor: '#e9e6df', beardLen: 1.45, peyot: 'curly', peyotLen: 0.3, hat: 'spodik', hatColor: '#0a0a0a', shirt: '#ffffff', jacket: 'bekishe', jacketColor: '#14100a', coatSheen: true, coatLen: 0.8, gartel: true, pants: '#0d0d0d', socks: '#ffffff', tzitzit: false, glasses: false, eyes: '#2d241a', brow: 1.6, nose: 1.15, height: 1.0, build: 1.08, age: 3 },
    run: { stride: 0.75, lean: 0.12, bounce: 0.045, arms: 0.7, style: 'holdHat' }, idle: 'bless',
  },
];
export const charById = (id) => CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];

export const SOLDIER_LOOK = {
  skin: '#d9a47c', hair: '#1c140e', beard: 'stubble', beardColor: '#1c140e', peyot: 'none', hat: 'cap', hatColor: '#4f5536',
  shirt: '#5a5f3d', jacket: 'none', pants: '#565b3a', tzitzit: false, glasses: false, eyes: '#2a1a10', brow: 1.3, nose: 1.1,
  height: 1.04, build: 1.1, age: 0, soldier: true, boots: '#5a321c',
};

export const POLICE_LOOK = {
  skin: '#deae88', hair: '#1a120c', beard: 'stubble', beardColor: '#1a120c', peyot: 'none', hat: 'policeCap', hatColor: '#1a2236',
  shirt: '#25314f', jacket: 'none', pants: '#1c2338', tzitzit: false, glasses: false, eyes: '#2a1a10', brow: 1.25, nose: 1.12,
  height: 1.02, build: 1.12, age: 1, soldier: true, uniform: 'police', longSleeve: true, boots: '#121212',
};
export const MAGAV_LOOK = {
  skin: '#c48c64', hair: '#120c08', beard: 'stubble', beardColor: '#120c08', peyot: 'none', hat: 'beret', hatColor: '#2c3e25',
  shirt: '#5c6046', jacket: 'none', pants: '#555a3f', tzitzit: false, glasses: false, eyes: '#1e140c', brow: 1.35, nose: 1.1,
  height: 1.05, build: 1.02, age: 0, soldier: true, uniform: 'magav', longSleeve: true, boots: '#17140f',
};

export const CITIES = {
  bneiBrak: {
    id: 'bneiBrak', name: 'בני ברק', en: 'Bnei Brak',
    desc: 'רחוב רבי עקיבא, מרפסות סוכה, פשקווילים ואוטובוסים עמוסים.',
    streets: ['רבי עקיבא', 'חזון איש', 'ז\'בוטינסקי', 'הרב כהנמן', 'ירושלים', 'סוקולוב', 'השומר', 'דסלר', 'רבי טרפון', 'אהרונוביץ'],
    sky: { top: '#5a9fd8', horizon: '#dfe8ec', sun: '#fff2d6', fog: '#d6dfe2', hemiSky: '#cfe4ff', hemiGround: '#8a7f6a', sunI: 2.6, sunPos: [-30, 60, 20], exposure: 1.0 },
  },
  jerusalem: {
    id: 'jerusalem', name: 'ירושלים', en: 'Jerusalem',
    desc: 'אבן ירושלמית, סמטאות צרות, עליות וירידות בשקיעה זהובה.',
    streets: ['מאה שערים', 'בר אילן', 'שמואל הנביא', 'מלכי ישראל', 'יחזקאל', 'סורוצקין', 'חגי', 'שבטי ישראל', 'עזרת תורה', 'פנים מאירות'],
    sky: { top: '#4f86c6', horizon: '#efe4cc', sun: '#ffe6c0', fog: '#e6dcc8', hemiSky: '#fbeedb', hemiGround: '#8a7a62', sunI: 2.8, sunPos: [40, 34, -30], exposure: 1.0 },
  },
};

/* ---------- Levels ---------- */
const LEVEL_NAMES = ['מתחיל', 'מתחמם', 'בינוני', 'קשה', 'מומחה', 'אלוף השכונה', 'חמקן', 'רוח רפאים', 'בלתי נתפס', 'אגדה'];
const LEVEL_EN = ['Beginner', 'Getting Harder', 'Intermediate', 'Hard', 'Expert', 'Neighborhood Champ', 'Escape Artist', 'Ghost', 'Uncatchable', 'Legend'];

const FIXED_OBJECTIVES = {
  1: [{ type: 'distance', n: 500 }, { type: 'books', n: 40 }, { type: 'jumps', n: 5 }],
  2: [{ type: 'distance', n: 1000 }, { type: 'collect', book: 'mishnah', n: 25 }, { type: 'slides', n: 8 }],
  3: [{ type: 'distance', n: 1500 }, { type: 'collect', book: 'gemara', n: 25 }, { type: 'survive', n: 120 }],
  4: [{ type: 'distance', n: 2000 }, { type: 'jumps', n: 30 }, { type: 'collect', book: 'torah', n: 3 }],
  5: [{ type: 'survive', n: 180 }, { type: 'collect', book: 'torah', n: 5 }, { type: 'score', n: 20000 }],
};
const FIXED_REWARDS = {
  1: { tehillim: 40, siddur: 20 },
  2: { mishnah: 40, siddur: 30 },
  3: { gemara: 30, mishnah: 30 },
  4: { torah: 2, gemara: 40 },
  5: { torah: 3, gemara: 80, mishnah: 60 },
};

export function getLevel(n) {
  n = Math.max(1, n | 0);
  const i = n - 1;
  const name = n <= LEVEL_NAMES.length ? LEVEL_NAMES[i] : `${LEVEL_NAMES[LEVEL_NAMES.length - 1]} ${n - LEVEL_NAMES.length + 1}`;
  const en = n <= LEVEL_EN.length ? LEVEL_EN[i] : `Legend ${n - LEVEL_EN.length + 1}`;
  let objectives = FIXED_OBJECTIVES[n];
  let reward = FIXED_REWARDS[n];
  if (!objectives) {
    const k = n - 5;
    const pool = [
      { type: 'distance', n: 2000 + k * 400 },
      { type: 'collect', book: 'gemara', n: 50 + k * 10 },
      { type: 'jumps', n: 30 + k * 5 },
      { type: 'collect', book: 'torah', n: 5 + Math.floor(k / 2) },
      { type: 'survive', n: 180 + k * 20 },
      { type: 'score', n: 20000 + k * 6000 },
      { type: 'slides', n: 20 + k * 4 },
      { type: 'books', n: 200 + k * 30 },
      { type: 'clean', n: 800 + k * 150 },
    ];
    objectives = [pool[(k * 2) % pool.length], pool[(k * 2 + 3) % pool.length], pool[(k * 2 + 7) % pool.length]];
    if (objectives[0].type === objectives[1].type || objectives[1].type === objectives[2].type || objectives[0].type === objectives[2].type) {
      objectives = [pool[k % pool.length], pool[(k + 1) % pool.length], pool[(k + 4) % pool.length]];
    }
    reward = { torah: 2 + Math.floor(k / 2), gemara: 60 + k * 10, mishnah: 60 + k * 10 };
  }
  return {
    n, name, en, objectives, reward,
    speedStart: Math.min(26, 10.5 + i * 1.6),
    speedMax: Math.min(42, 19 + i * 2.3),
    accel: 0.11 + i * 0.025,
    rowTime: Math.max(0.62, 1.55 - i * 0.13),
    multi: Math.min(0.75, 0.22 + i * 0.09),
    moving: n >= 2 ? Math.min(0.35, 0.06 + (n - 2) * 0.06) : 0,
    movingCars: n >= 4,
    combos: n >= 3 ? Math.min(0.5, 0.15 + (n - 3) * 0.08) : 0,
    soft: Math.max(0.12, 0.3 - i * 0.02),
    narrow: n >= 3,
    chaseDecay: Math.max(0.02, 0.06 - i * 0.006),
    stumbleHit: Math.min(0.6, 0.38 + i * 0.03),
    torahChance: Math.min(0.12, 0.04 + i * 0.008),
    rare: n >= 5,
    multiplier: Math.round((1 + i * 0.25) * 100) / 100,
  };
}

export function objectiveText(o) {
  switch (o.type) {
    case 'distance': return `רוץ ${o.n.toLocaleString()} מטר`;
    case 'books': return `אסוף ${o.n} ספרים`;
    case 'collect': return `אסוף ${o.n} ${o.n === 1 ? BOOKS[o.book].name : BOOKS[o.book].plural}`;
    case 'jumps': return `קפוץ מעל ${o.n} מכשולים`;
    case 'slides': return `החלק מתחת ל-${o.n} מחסומים`;
    case 'survive': return `שרוד ${Math.floor(o.n / 60)}:${String(o.n % 60).padStart(2, '0')} דקות`;
    case 'score': return `השג ${o.n.toLocaleString()} נקודות`;
    case 'clean': return `רוץ ${o.n} מטר בלי להיתקל`;
    default: return '';
  }
}
export function objectiveValue(o, run) {
  switch (o.type) {
    case 'distance': return run.distance;
    case 'books': return run.booksTotal;
    case 'collect': return run.books[o.book];
    case 'jumps': return run.jumps;
    case 'slides': return run.slides;
    case 'survive': return run.time;
    case 'score': return run.score;
    case 'clean': return run.cleanDistance;
    default: return 0;
  }
}

export const SOLDIER_LINES = {
  start: ['HEY! STOP! COME HERE!', 'עצור! בוא הנה!'],
  radio: ['Suspect running! I need backup!', 'אני צריך תגבורת!', 'כאן נשר, החשוד בתנועה! עבור!', 'Suspect escaping!', 'החשוד בורח לכיוון רחוב {street}!'],
  chase: ['עצור! בוא הנה!', 'לאן אתה חושב שאתה בורח?', 'Get back here!', 'רק רוצה לדבר איתך!', 'יש לך צו ראשון!', 'אני אתפוס אותך!', 'עצור בשם החוק!', 'הוא מהיר יותר מטנק!'],
  close: ['כמעט! כמעט תפסתי!', 'אני עליך!', 'Gotcha... almost!', 'עוד צעד אחד!'],
  far: ['אני... צריך... מים...', 'איך הוא רץ ככה עם חליפה?!', 'He\'s too fast!', 'מישהו ראה לאן הוא הלך?'],
  caught: ['תפסתי אותו! תשלחו ג\'יפ!', 'Got him! Over!', 'נו, עכשיו נלך לבקו"ם.'],
  protest: ['אני תקוע בהפגנה!', 'תזוזו! תנו לעבור!', 'Let me through!', 'איפה הוא נעלם בתוך ההמון?!'],
  jail: ['עוד אחד בכלא! עבור.', 'כאן נשר, העציר בתא. עבור!', 'נו, תכיר את השותפים החדשים שלך.'],
};
export const POLICE_LINES = {
  start: ['משטרה! עצור במקום!', 'Police! Stop!'],
  chase: ['מג"ב, תחסמו אותו מימין!', 'משטרה! לעצור בצד!', 'יש לנו אותו בעין!', 'הוא לא יברח לנו!', 'Police! Don\'t move!'],
  grab: ['תפסנו אותו! אל תזוז!', 'משטרה! ידיים מאחורי הגב!', 'יאללה, בוא איתנו.'],
};
export const CROWD_LINES = ['נמות ולא נתגייס!', 'לא נתגייס!', 'תורתו אומנותו!', 'גזירה! גזירה!'];
export const INMATE_LINES = ['ברוך הבא! עכשיו יש לנו מניין!', 'נו, איזו מסכת לומדים בחוץ?', 'עוד בחור? מצוין, יש חברותא!'];
export const PLAYER_LINES = {
  start: ['אוי ואבוי!', 'אני באמצע סוגיא!', 'מה, עכשיו?'],
  learn: ['אמר אביי...', 'תא שמע...', 'איבעיא להו...'],
  hit: ['אוי!', 'סליחה!', 'ריבונו של עולם!'],
  cuffed: ['אזיקים?! על בחור ישיבה?!', 'רגע, עוד לא התפללתי מנחה!', 'אוי, מה תגיד אמא...'],
};
