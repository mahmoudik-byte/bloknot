// Блокнот · виджет для Scriptable (iPhone), версия 2.5 · 12.12.2026
// Оформление как в Блокноте: Цветные плитки, Наклейки, Дудл, Стекло; светлая/тёмная (меню скрипта → «Оформление»).
// Нажатия открывают сам скрипт в Scriptable: страница в стиле Блокнота — разделы, галочки, «Новое дело…»,
// правка текста, срок, срочно, удаление с подтверждением.
// Данные — тот же файл, что синхронизирует Блокнот: github.com/mahmoudik-byte/dela → data/bloknot.json.
// Ключ GitHub — только в «Связке ключей» телефона (Keychain), в скрипте его нет.
//
// Параметр виджета (поле Parameter):
//   пусто / все   — общий список: срочное и сроки сверху, у каждого дела значок списка
//   сводка        — дела со сроками по порядку дат (просроченные красным)
//   сегодня       — срок сегодня или просрочено, плюс срочные
//   срочные       — только срочные
//   <название>    — один список, например: Работа, Покупки
// Поле пустое — показывается выбранное в меню скрипта → «Что показывает виджет» (выбор из списка, без набора).
// Стопка без набора: меню → «Стопка виджетов» делает копии скрипта «Блокнот · Работа», «Блокнот · Сводка»…
// Копия показывает то, что в её имени; в настройке виджета её выбирают в строке Script (это список).
// Несколько виджетов с разными параметрами кладутся стопкой и листаются вверх-вниз.
//
// Запись без окон: команда iPhone «В Блокнот» передаёт текст в этот скрипт (args.shortcutParameter).
// «Работа: текст», «в Работу текст», «срочно …», «по работе …» — выбор списка и срочности.

const VERSION = '2.9';
const REPO = 'mahmoudik-byte/dela', FILE = 'data/bloknot.json', KEY = 'bloknot-github-token';
const APP = 'https://mahmoudik-byte.github.io/bloknot/';
const CAPTURE_SHORTCUT = 'В Блокнот';

// цвета списков — те же, что у плиток Блокнота (PALETTE: светлый, насыщенный)
const PAL = { red: ['#ff6b6b', '#d93636'], orange: ['#ffa94d', '#d97f00'], yellow: ['#ffd43b', '#d9a800'], green: ['#69db7c', '#3f9c2a'],
  teal: ['#38d9a9', '#009985'], blue: ['#4dabf7', '#1690c9'], navy: ['#748ffc', '#3654ad'], purple: ['#cc8bf5', '#a865d6'],
  pink: ['#f78fb8', '#d9608f'], gray: ['#a3aeb8', '#6b7882'] };
const PALETTE = Object.fromEntries(Object.entries(PAL).map(([k, v]) => [k, v[1]]));
const THEMES = { solid: 'Цветные плитки', clean: 'Белый / чёрный (как iOS)', sticker: 'Наклейки', doodle: 'Дудл', glass: 'Стекло' };
const LIGHTS = { auto: 'Как на телефоне', light: 'Светлая', dark: 'Тёмная' };
const LOOK_KEY = 'bloknot-widget-look', VIEW_KEY = 'bloknot-widget-view';
// что показывать виджетам с пустым Parameter (выбор в меню скрипта)
function readView() { try { return Keychain.contains(VIEW_KEY) ? Keychain.get(VIEW_KEY) : ''; } catch (e) { return ''; } }
// копии для стопки: «Блокнот · <что показать>»
const STACK_PREFIX = 'Блокнот · ';
const STACK_SPECIAL = { 'все дела': 'все', 'сводка': 'сводка', 'сегодня': 'сегодня', 'срочное': 'срочные' };
function nameView() {
  const n = Script.name();
  if (!n.startsWith(STACK_PREFIX)) return '';
  const rest = n.slice(STACK_PREFIX.length).trim();
  return STACK_SPECIAL[rest.toLowerCase().replace(/ё/g, 'е')] || rest;
}
function scriptsFm() { return FileManager.iCloud().fileExists(module.filename) ? FileManager.iCloud() : FileManager.local(); }
function stackFiles() {
  const f = scriptsFm(), dir = f.documentsDirectory();
  return f.listContents(dir).filter(x => x.startsWith(STACK_PREFIX) && x.endsWith('.js')).map(x => f.joinPath(dir, x));
}
function readLook() {
  try { const l = JSON.parse(Keychain.get(LOOK_KEY)); return { theme: THEMES[l.theme] ? l.theme : 'solid', mode: LIGHTS[l.mode] ? l.mode : 'auto' }; }
  catch (e) { return { theme: 'solid', mode: 'auto' }; }
}
function mix(a, b, t) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
// C — цвета текущего рисунка, задаются look(tint) под стиль и цвет вида
let C = {};
function look(tint) {
  const { theme, mode } = readLook();
  const [c0, c1] = PAL[tint] || PAL.blue;
  const col = (l, la, d, da) => mode === 'light' ? new Color(l, la) : mode === 'dark' ? new Color(d, da)
    : Color.dynamic(new Color(l, la), new Color(d, da));
  const one = (l, d) => col(l, 1, d, 1);
  if (theme === 'clean') C = {  // белый/чёрный фон как у виджетов iOS, цвет — только значкам и срокам
    bg: one('#ffffff', '#1c1c1e'),
    text: one('#1c1c1e', '#f2f2f7'), muted: one('#6e6e73', '#98989f'), faint: one('#a1a1a6', '#636366'),
    red: one('#e03131', '#ff6b6b'), date: one(c1, c0), chip: one('#f2f2f7', '#2c2c2e'),
    badgeBg: t => new Color(PALETTE[t] || c1), badgeFg: () => Color.white(), accent: one(c1, c0) };
  else if (theme === 'solid') C = {
    bg: [one(c0, mix(c1, '#000000', 0.35)), one(c1, mix(c1, '#000000', 0.62))],
    text: one('#ffffff', '#ffffff'), muted: col('#ffffff', 0.82, '#ffffff', 0.75), faint: col('#ffffff', 0.62, '#ffffff', 0.5),
    red: one('#fff3bf', '#ffe066'), date: one('#ffffff', '#ffffff'), chip: col('#ffffff', 0.22, '#ffffff', 0.14),
    badgeBg: () => col('#ffffff', 0.95, '#ffffff', 0.9), badgeFg: t => new Color(PALETTE[t] || c1), accent: one('#ffffff', '#ffffff') };
  else if (theme === 'sticker') C = {
    bg: one(mix(c0, '#ffffff', 0.8), mix(c1, '#22252c', 0.8)),
    text: one('#2f3237', '#eef0f4'), muted: one(mix(c1, '#2f3237', 0.55), mix(c0, '#eef0f4', 0.55)), faint: one('#8a9099', '#7d8591'),
    red: one('#d93636', '#ff8a8a'), date: one(c1, c0), chip: col('#ffffff', 0.7, '#ffffff', 0.08),
    badgeBg: t => new Color(PALETTE[t] || c1), badgeFg: () => Color.white(), accent: one(c1, c0) };
  else if (theme === 'doodle') C = {
    bg: one(mix('#fffdf7', '#c9b98f', 0.12), '#141a26'),
    text: one('#2b2733', '#f1f4fa'), muted: one('#6d6475', '#a9b3c4'), faint: one('#a59d8b', '#68738a'),
    red: one('#c92a2a', '#ff8a8a'), date: one(c1, c0), chip: one('#fffdf7', '#222b3b'),
    badgeBg: t => one(mix((PAL[t] || PAL.blue)[0], '#fffdf7', 0.55), mix((PAL[t] || PAL.blue)[1], '#222b3b', 0.45)),
    badgeFg: t => one((PAL[t] || PAL.blue)[1], '#ffffff'), accent: one(c1, c0) };
  else C = {
    bg: [one(mix(c0, '#ffffff', 0.4), mix(c1, '#16181d', 0.5)), one(mix(c0, '#ffffff', 0.12), mix(c1, '#16181d', 0.78))],
    text: one('#1f2a37', '#ffffff'), muted: col('#1f2a37', 0.7, '#ffffff', 0.75), faint: col('#1f2a37', 0.5, '#ffffff', 0.5),
    red: one('#c92a2a', '#ffb3b3'), date: one(mix(c1, '#1f2a37', 0.35), '#ffffff'), chip: col('#ffffff', 0.5, '#ffffff', 0.12),
    badgeBg: t => new Color(PALETTE[t] || c1), badgeFg: () => Color.white(), accent: one(c1, '#ffffff') };
  C.theme = theme;
  return C;
}
function paint(w) {
  if (Array.isArray(C.bg)) {
    const g = new LinearGradient();
    g.colors = C.bg; g.locations = [0, 1]; g.startPoint = new Point(0, 0); g.endPoint = new Point(1, 1);
    w.backgroundGradient = g;
  } else w.backgroundColor = C.bg;
}
const RUN = 'scriptable:///run/' + encodeURIComponent(Script.name());
const openUrl = param => RUN + '?open=' + encodeURIComponent(param || 'все');
// микрофон: диктовка в самом Scriptable (команда «В Блокнот» не нужна); в виде списка — сразу в этот список
const sayUrl = v => RUN + '?say=1' + (v && v.listName ? '&list=' + encodeURIComponent(v.listName) : '');
const SF = { heart: 'heart.fill', medkit: 'cross.case.fill', cross: 'cross.fill', crosscircle: 'cross.circle.fill',
  shield: 'shield.fill', pill: 'pills.fill', syringe: 'syringe.fill', thermo: 'thermometer.medium',
  checklist: 'checklist', checkcircle: 'checkmark.circle.fill', note: 'note.text', briefcase: 'briefcase.fill',
  plane: 'airplane', luggage: 'suitcase.fill', globe: 'globe', pin: 'mappin', car: 'car.fill', bag: 'bag.fill',
  cart: 'cart.fill', basket: 'basket.fill', card: 'creditcard.fill', wallet: 'wallet.pass.fill', money: 'banknote.fill',
  people: 'person.2.fill', teddy: 'teddybear.fill', robot: 'cpu', sparkles: 'sparkles', bulb: 'lightbulb.fill',
  moon: 'moon.fill', bed: 'bed.double.fill', apps: 'square.grid.2x2.fill', phone: 'iphone', laptop: 'laptopcomputer',
  quote: 'quote.opening', music: 'music.note', noentry: 'nosign', calendar: 'calendar', bell: 'bell.fill',
  gift: 'gift.fill', cake: 'birthday.cake.fill', house: 'house.fill', book: 'book.fill', cap: 'graduationcap.fill',
  star: 'star.fill', plant: 'leaf.fill', flower: 'camera.macro', coffee: 'cup.and.saucer.fill',
  utensils: 'fork.knife', paw: 'pawprint.fill', dumbbell: 'dumbbell.fill', trophy: 'trophy.fill',
  camera: 'camera.fill', film: 'film', gamepad: 'gamecontroller.fill', gem: 'diamond.fill', shirt: 'tshirt.fill',
  sun: 'sun.max.fill', flame: 'flame.fill', rocket: 'paperplane.fill', key: 'key.fill', lock: 'lock.fill', folder: 'folder.fill' };

const norm = s => String(s || '').toLowerCase().replace(/ё/g, 'е').trim();
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

// ---------- GitHub ----------
async function getToken(ask) {
  if (Keychain.contains(KEY)) return Keychain.get(KEY);
  if (!ask) return null;
  const a = new Alert();
  a.title = 'Ключ GitHub';
  a.message = 'Вставь ключ доступа к «dela» — тот же, что в Блокноте (облачко ☁️). Он останется только в этом телефоне.';
  a.addSecureTextField('github_pat_… или ghp_…');
  a.addAction('Сохранить'); a.addCancelAction('Отмена');
  if (await a.present() === -1) return null;
  const t = a.textFieldValue(0).trim();
  if (t) Keychain.set(KEY, t);
  return t || null;
}
async function gh(token, method, body) {
  const r = new Request(`https://api.github.com/repos/${REPO}/contents/${FILE}`);
  r.method = method;
  r.timeoutInterval = 20;
  r.headers = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' };
  if (body) r.body = JSON.stringify(body);
  const j = await r.loadJSON();
  return { status: r.response.statusCode, j };
}
async function load(token) {
  const { status, j } = await gh(token, 'GET');
  if (status !== 200 || !j.content) throw new Error(status === 401 ? 'ключ не подходит' : 'GitHub ' + status);
  const data = JSON.parse(Data.fromBase64String(j.content.replace(/\n/g, '')).toRawString());
  saveCache(data);
  return { sha: j.sha, data };
}
// правка файла: change(data) меняет данные; если файл успели поменять — читаем заново (до 3 раз)
async function update(token, change, message) {
  for (let i = 0; i < 3; i++) {
    const { sha, data } = await load(token);
    if (change(data) === false) return false;
    data.updatedAt = Date.now();
    const content = Data.fromString(JSON.stringify(data, null, 1) + '\n').toBase64String();
    const { status, j } = await gh(token, 'PUT', { message, content, sha });
    if (status === 200 || status === 201) { saveCache(data); return true; }
    if (status !== 409 && status !== 422) throw new Error(j.message || ('ошибка ' + status));
  }
  throw new Error('файл всё время меняется — попробуй ещё раз');
}

// ---------- кэш: если нет сети, виджет показывает последние данные ----------
const fm = FileManager.local();
const cachePath = fm.joinPath(fm.cacheDirectory(), 'bloknot-widget-cache.json');
function saveCache(data) { try { fm.writeString(cachePath, JSON.stringify({ at: Date.now(), data })); } catch (e) {} }
function readCache() { try { return fm.fileExists(cachePath) ? JSON.parse(fm.readString(cachePath)) : null; } catch (e) { return null; } }

// ---------- данные ----------
function alive(data, items) {
  const tomb = new Map();
  for (const t of data.deleted || []) tomb.set(t.id, Math.max(tomb.get(t.id) || 0, t.at || 0));
  return (items || []).filter(x => !tomb.has(x.id) || tomb.get(x.id) < (x.updatedAt || x.createdAt || 0));
}
const dayStart = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return +x; };
const DAY = 864e5;
function summaryOrder(items) {
  return [...items].sort((a, b) => {
    const ao = Number.isFinite(a.order), bo = Number.isFinite(b.order);
    if (ao !== bo) return ao ? 1 : -1;
    if (ao && a.order !== b.order) return a.order - b.order;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });
}
function hot(n, tomorrow) { return Boolean(n.urgent || (n.remindAt && n.remindAt < tomorrow)); }

// что показать: { title, glyph, tint, url, items: [{note, list}], total, urgent }
function view(data, param) {
  const lists = alive(data, data.lists).sort((a, b) => (a.order || 0) - (b.order || 0));
  const byId = new Map(lists.map(l => [l.id, l]));
  const open = alive(data, data.notes).filter(n => !n.done && byId.has(n.listId));
  const today = dayStart(), tomorrow = today + DAY;
  const p = norm(param);
  const wrap = arr => arr.map(note => ({ note, list: byId.get(note.listId) }));
  const hotSort = (a, b) => (a.remindAt || 9e15) - (b.remindAt || 9e15) || Number(!!b.urgent) - Number(!!a.urgent) || (b.createdAt || 0) - (a.createdAt || 0);
  const urgentCount = arr => arr.filter(n => hot(n, tomorrow)).length;

  if (p === 'сводка') {
    const dated = open.filter(n => n.remindAt).sort((a, b) => a.remindAt - b.remindAt);
    const undated = open.filter(n => !n.remindAt && byId.get(n.listId).type === 'check')
      .sort((a, b) => Number(!!b.urgent) - Number(!!a.urgent) || (b.createdAt || 0) - (a.createdAt || 0));
    return { key: 'сводка', title: 'Сводка', glyph: 'calendar', tint: 'purple', url: APP + '?summary=1', items: wrap(dated), rest: wrap(undated),
      total: dated.length + undated.length, urgent: urgentCount(open), timeline: true, chips: chipsFor(lists, open) };
  }
  if (p === 'сегодня' || p === 'срочные') {
    const pick = open.filter(n => p === 'срочные' ? n.urgent : hot(n, tomorrow)).sort(hotSort);
    return { key: p, title: p === 'срочные' ? 'Срочное' : 'Сегодня', glyph: p === 'срочные' ? 'flame' : 'sun', tint: p === 'срочные' ? 'red' : 'orange',
      url: APP + '?widget=' + encodeURIComponent(p), items: wrap(pick), total: pick.length, urgent: urgentCount(pick), mixed: true };
  }
  const one = p && p !== 'все' && (lists.find(l => norm(l.name) === p) || lists.find(l => norm(l.name).startsWith(p)));
  if (one) {
    const mine = open.filter(n => n.listId === one.id);
    const first = mine.filter(n => hot(n, tomorrow)).sort(hotSort);
    const rest = summaryOrder(mine.filter(n => !hot(n, tomorrow)));
    return { key: one.name, title: one.name, glyph: one.glyph, tint: one.tint, url: APP + '?list=' + encodeURIComponent(one.id), listName: one.name,
      items: wrap([...first, ...rest]), total: mine.length, urgent: first.length };
  }
  // общий: дела из списков-задач + срочное/со сроком из любых списков
  const pool = open.filter(n => byId.get(n.listId).type === 'check' || n.urgent || n.remindAt);
  const first = pool.filter(n => hot(n, tomorrow)).sort(hotSort);
  const rest = pool.filter(n => !hot(n, tomorrow)).sort((a, b) => (a.remindAt || 9e15) - (b.remindAt || 9e15) || (b.createdAt || 0) - (a.createdAt || 0));
  return { key: 'все', title: 'Блокнот', glyph: 'checklist', tint: 'blue', url: APP, items: wrap([...first, ...rest]), total: pool.length, urgent: first.length, mixed: true,
    chips: chipsFor(lists, open) };
}
// плашки списков-задач для большого виджета: значок, название, сколько открыто
function chipsFor(lists, open) {
  return lists.filter(l => l.type === 'check').map(l => ({ list: l, count: open.filter(n => n.listId === l.id).length }))
    .sort((a, b) => Number(b.count > 0) - Number(a.count > 0)).slice(0, 6);
}

const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
function when(ms, withToday = true) {
  if (!ms) return '';
  const d = new Date(ms), today = dayStart();
  const hm = d.getHours() || d.getMinutes() ? d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0') : '';
  const day = dayStart(d), diff = Math.round((day - today) / DAY);
  let date;
  if (diff === 0) date = withToday ? 'сегодня' : '';
  else if (diff === 1) date = 'завтра';
  else if (diff === -1) date = 'вчера';
  else if (diff > 1 && diff < 7) date = WD[d.getDay()];
  else date = d.getDate() + '.' + String(d.getMonth() + 1).padStart(2, '0');
  return [date, hm].filter(Boolean).join(' ');
}

// ---------- рисование ----------
function badge(stack, glyph, tint, size) {
  const box = stack.addStack();
  box.size = new Size(size, size);
  box.cornerRadius = Math.round(size * 0.3);
  box.backgroundColor = C.badgeBg(tint);
  box.centerAlignContent();
  const sym = SFSymbol.named(SF[glyph] || 'circle.fill') || SFSymbol.named('circle.fill');
  sym.applyFont(Font.semiboldSystemFont(size * 0.55));
  const img = box.addImage(sym.image);
  img.tintColor = C.badgeFg(tint);
  img.imageSize = new Size(size * 0.6, size * 0.6);
  return box;
}
function txt(stack, s, font, color, lines = 1) {
  const t = stack.addText(s);
  t.font = font; t.textColor = color; t.lineLimit = lines;
  return t;
}

function header(w, v, family, stale) {
  const h = w.addStack();
  h.centerAlignContent();
  h.url = v.url;
  badge(h, v.glyph, v.tint, family === 'small' ? 20 : 22);
  h.addSpacer(7);
  const tt = h.addStack(); tt.layoutVertically();
  txt(tt, v.title, Font.boldRoundedSystemFont(family === 'small' ? 15 : 16), C.text);
  const info = [v.urgent ? '⚡' + v.urgent : '', v.total ? v.total + ' ' + plural(v.total) : 'пусто'].filter(Boolean).join(' · ');
  txt(tt, stale ? 'нет сети · ' + info : info, Font.mediumSystemFont(10.5), stale ? C.red : C.muted);
  h.addSpacer();
  if (family !== 'small') {
    const plus = h.addStack();
    plus.url = sayUrl(v);
    const sym = SFSymbol.named('plus.circle.fill'); sym.applyFont(Font.semiboldSystemFont(24));
    const img = plus.addImage(sym.image); img.tintColor = C.accent; img.imageSize = new Size(26, 26);
  }
}
function plural(n) {
  const a = n % 10, b = n % 100;
  return a === 1 && b !== 11 ? 'дело' : a >= 2 && a <= 4 && (b < 10 || b >= 20) ? 'дела' : 'дел';
}

function chips(w, list, perRow) {
  for (let i = 0; i < list.length; i += perRow) {
    if (i) w.addSpacer(6);
    const st = w.addStack();
    st.spacing = 6;
    for (const { list: l, count } of list.slice(i, i + perRow)) {
      const c = st.addStack();
      c.centerAlignContent();
      c.backgroundColor = C.chip; c.cornerRadius = 11; c.setPadding(6, 7, 6, 9);
      c.url = openUrl(l.name);
      badge(c, l.glyph, l.tint, 18);
      c.addSpacer(5);
      const n = txt(c, l.name, Font.semiboldSystemFont(12.5), C.text); n.minimumScaleFactor = 0.7;
      c.addSpacer(4);
      txt(c, String(count), Font.boldSystemFont(12.5), count ? (C.theme === 'solid' ? C.text : new Color(PALETTE[l.tint] || PALETTE.blue)) : C.faint);
    }
    st.addSpacer();
  }
}

// подробности под названием: список, начало текста, фото, давность записи (если нет срока)
function details(note, list, v, age) {
  const title = note.title || note.text || '';
  const body = note.title && note.text ? String(note.text).replace(/\s+/g, ' ').trim() : '';
  const ph = (note.photos || []).length;
  const days = note.createdAt ? Math.floor((dayStart(Date.now()) - dayStart(note.createdAt)) / DAY) : -1;
  const ago = !age || days < 0 ? '' : days === 0 ? 'записано сегодня' : days === 1 ? 'записано вчера' : 'записано ' + days + ' дн. назад';
  return [v.mixed || v.timeline || !v.listName ? list.name : '', ph ? '📷 ' + ph : '', body, ago].filter(Boolean).join(' · ') || list.name;
}

// roomy — дел мало, места много: крупнее, в две строки, под названием — список и срок
function row(w, item, v, family, roomy) {
  const { note, list } = item;
  const late = note.remindAt && note.remindAt < Date.now();
  const r = w.addStack();
  r.centerAlignContent();
  r.url = RUN + '?task=' + encodeURIComponent(note.id) + '&open=' + encodeURIComponent(v.key);
  const title = note.title || note.text || 'Без названия';
  if (family === 'small') {
    const dot = r.addStack(); dot.size = new Size(6, 6); dot.cornerRadius = 3;
    dot.backgroundColor = note.urgent || late ? C.red : (C.theme === 'solid' ? C.text : new Color(PALETTE[list.tint] || PALETTE.blue));
    r.addSpacer(6);
    txt(r, title, Font.mediumSystemFont(12.5), C.text);
    r.addSpacer();
    return;
  }
  const label = when(note.remindAt, true);
  if (roomy) {
    const mid = roomy === 'mid';  // large: строка короче — одна строка названия и подробности под ней
    badge(r, list.glyph, list.tint, mid ? 22 : 26);
    r.addSpacer(mid ? 8 : 10);
    const col = r.addStack(); col.layoutVertically();
    txt(col, (note.urgent ? '⚡ ' : '') + title, Font.semiboldSystemFont(mid ? 14.5 : 16), C.text, mid ? 1 : 2);
    col.addSpacer(2);
    const sub = col.addStack(); sub.centerAlignContent();
    if (label) { const d = txt(sub, label, Font.semiboldSystemFont(mid ? 11.5 : 12.5), late ? C.red : C.date); d.minimumScaleFactor = 1; sub.addSpacer(6); }
    txt(sub, details(note, list, v, !label), Font.mediumSystemFont(mid ? 11.5 : 12.5), C.muted);
    r.addSpacer();
    return;
  }
  if (v.mixed || v.timeline) badge(r, list.glyph, list.tint, 18);
  else {
    const dot = r.addStack(); dot.size = new Size(8, 8); dot.cornerRadius = 4;
    dot.borderWidth = 1.5; dot.borderColor = C.theme === 'solid' ? C.text : new Color(PALETTE[list.tint] || PALETTE.blue);
  }
  r.addSpacer(8);
  // срок — слева от названия: короткий, не обрезается; обрезается длинное название
  if (label) { txt(r, label, Font.semiboldSystemFont(12), late ? C.red : C.date); r.addSpacer(5); }
  if (note.urgent) { txt(r, '⚡', Font.systemFont(11.5), C.red); r.addSpacer(2); }
  txt(r, title, Font.mediumSystemFont(14), C.text);
  r.addSpacer();
}

// нижние кнопки большого виджета: записать голосом (в самом Scriptable) и открыть все дела
function actions(w, v) {
  const st = w.addStack(); st.spacing = 8;
  const btn = (label, sym, url) => {
    const b = st.addStack(); b.centerAlignContent(); b.backgroundColor = C.chip; b.cornerRadius = 12; b.setPadding(9, 10, 9, 10); b.url = url;
    b.addSpacer();
    const s = SFSymbol.named(sym); s.applyFont(Font.semiboldSystemFont(14)); const im = b.addImage(s.image); im.tintColor = C.text; im.imageSize = new Size(16, 16);
    b.addSpacer(6); txt(b, label, Font.semiboldSystemFont(13.5), C.text); b.addSpacer();
  };
  btn('Записать', 'mic.fill', sayUrl(v));
  btn('Все дела', 'list.bullet', openUrl('все'));
}

async function bigWidget(token, param, family) {
  const w = new ListWidget();
  look('blue'); paint(w);
  w.setPadding(12, 14, 12, 14);
  w.refreshAfterDate = new Date(Date.now() + 10 * 60 * 1000);
  let data = null, stale = false, err = '';
  if (token) {
    try { data = (await load(token)).data; }
    catch (e) { const c = readCache(); if (c) { data = c.data; stale = true; } else err = e.message; }
  } else err = 'Открой скрипт «Блокнот» в Scriptable и вставь ключ';
  if (!data) {
    w.url = openUrl('все');
    txt(w, 'Блокнот', Font.boldRoundedSystemFont(16), C.text);
    w.addSpacer(6);
    txt(w, err, Font.systemFont(12), C.red, 4);
    return w;
  }
  const v = view(data, param);
  look(v.tint); paint(w);
  v.url = openUrl(v.key); w.url = v.url;
  if (family !== 'small' && family !== 'medium' && !v.timeline) return tidyBig(w, v, family, stale);
  // small/medium — как раньше; large и всё крупнее (в том числе высокие виджеты новых iOS) — с плашками и кнопками
  const big = family !== 'small' && family !== 'medium';
  const tall = big && family !== 'large';
  header(w, v, family, stale);
  let cap = family === 'small' || family === 'medium' ? 4 : tall ? 15 : 9;
  w.addSpacer(family === 'small' ? 7 : 10);
  if (big && v.chips && v.chips.length) {
    const cs = v.chips.slice(0, tall ? 6 : 3);
    chips(w, cs, 3); w.addSpacer(12); cap -= cs.length > 3 ? 3 : 2;
  }
  const all = v.items.length + (v.timeline && v.rest ? v.rest.length : 0);
  // крупные строки помещаются: в large — до 4, в высоком — до 8 (при плашках в два ряда — на одну меньше)
  const roomy = !big || !all ? false : tall ? all <= 8 - (v.chips && v.chips.length > 3 ? 1 : 0) && 'big'
    : all <= 5 - (v.chips && v.chips.length > 3 ? 1 : 0) ? (all <= 4 ? 'big' : 'mid') : false;
  const gap = family === 'small' ? 4 : roomy === 'big' ? 12 : roomy ? 4 : big ? 7 : 5;
  if (roomy === 'mid') cap = Math.min(cap, 5);
  if (!all) txt(w, v.timeline ? 'Дел нет' : 'Всё сделано ✓', Font.mediumSystemFont(14), C.muted);
  if (!v.items.length && v.timeline && v.rest && v.rest.length) { txt(w, 'Дел со сроком нет', Font.mediumSystemFont(12), C.muted); w.addSpacer(gap); cap--; }
  let shown = 0;
  for (const item of v.items.slice(0, cap)) { row(w, item, v, family, roomy); w.addSpacer(gap); shown++; }
  if (v.timeline && v.rest && v.rest.length && shown < cap - 1) {
    w.addSpacer(2);
    txt(w, 'БЕЗ СРОКА', Font.semiboldSystemFont(10), C.faint);
    w.addSpacer(gap);
    for (const item of v.rest.slice(0, cap - shown - 1)) { row(w, item, v, family, roomy); w.addSpacer(gap); shown++; }
  }
  w.addSpacer();
  if (all > shown) { txt(w, 'ещё ' + (all - shown) + ' →', Font.semiboldSystemFont(11), C.muted); w.addSpacer(8); }
  if (big) actions(w, v);
  return w;
}

// ---------- большой виджет 2.9: разделы «Срочно / Сегодня / Дальше», строки по месту ----------
// высота содержимого (pt) — примерно; строки ужимаются, чтобы кнопки внизу всегда влезали
const BIG_H = { large: 372, tall: 560 };
function tidyBig(w, v, family, stale) {
  const tall = family !== 'large';
  let room = BIG_H[tall ? 'tall' : 'large'];
  w.setPadding(14, 15, 12, 15);
  // шапка: значок, название, дата и счёт; справа — микрофон
  const h = w.addStack(); h.centerAlignContent(); h.url = v.url;
  badge(h, v.glyph, v.tint, 26); h.addSpacer(9);
  const tt = h.addStack(); tt.layoutVertically();
  txt(tt, v.title, Font.boldRoundedSystemFont(17), C.text);
  const d = new Date(), info = [WD[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()],
    v.total ? v.total + ' ' + plural(v.total) : 'пусто'].join(' · ');
  txt(tt, stale ? 'нет сети · ' + info : info, Font.mediumSystemFont(11.5), stale ? C.red : C.muted);
  h.addSpacer();
  const mic = h.addStack(); mic.size = new Size(34, 34); mic.cornerRadius = 17; mic.backgroundColor = C.chip; mic.centerAlignContent(); mic.url = sayUrl(v);
  const ms = SFSymbol.named('mic.fill'); ms.applyFont(Font.semiboldSystemFont(15)); const mi = mic.addImage(ms.image); mi.tintColor = C.accent; mi.imageSize = new Size(16, 16);
  room -= 36;
  // плашки — только списки, где что-то есть
  const cs = (v.chips || []).filter(c => c.count > 0).slice(0, tall ? 6 : 3);
  if (cs.length) { w.addSpacer(10); chips(w, cs, 3); room -= 10 + (cs.length > 3 ? 64 : 30); }
  room -= 44; // кнопки внизу
  // разделы
  const today = dayStart(), tomorrow = today + DAY, now = Date.now();
  const sec = [['СРОЧНО', []], ['СЕГОДНЯ', []], ['ДАЛЬШЕ', []]];
  for (const it of v.items) {
    const n = it.note;
    if (n.urgent || (n.remindAt && n.remindAt < now)) sec[0][1].push(it);
    else if (n.remindAt && n.remindAt < tomorrow) sec[1][1].push(it);
    else sec[2][1].push(it);
  }
  const used = sec.filter(s => s[1].length);
  if (!used.length) {
    w.addSpacer();
    const e = txt(w, 'Всё сделано ✓', Font.semiboldRoundedSystemFont(17), C.muted); e.centerAlignText();
    w.addSpacer(); bigButtons(w, v); return w;
  }
  // раскладка по месту: заголовок раздела 22, строка подробная 46, короткая 26
  const HEAD = 22, FULL = 44, SHORT = 24;
  const plan = []; let left = room - used.length * HEAD - 16;
  const flat = used.flatMap(s => s[1]);
  let fit = 0; for (const _ of flat) { if (left - SHORT < 0) break; left -= SHORT; fit++; }
  if (fit < flat.length) { // не влезли все: место под строку «ещё N», подробных строк нет
    left += 0; while (fit > 1 && left < 20) { fit--; left += SHORT; }
    left = 0;
    // разделы, которые не попадут на экран, не занимают места под заголовок
    let k = 0, need = 0; for (const s of used) { if (k >= fit) break; need++; k += s[1].length; }
    const extra = (used.length - need) * HEAD; let add = Math.floor(extra / SHORT);
    while (add-- > 0 && fit < flat.length - 1) fit++;
  }
  // сначала подробные строки получают верхние дела
  const full = new Set(); for (let i = 0; i < fit && left >= FULL - SHORT; i++) { full.add(flat[i]); left -= FULL - SHORT; }
  // все строки подробные и место ещё есть — раздвигаем, чтобы низ не пустовал
  const air = full.size === fit && fit === flat.length ? Math.min(10, Math.floor(left / (fit + used.length))) : 0;
  let shown = 0;
  w.addSpacer(8);
  for (const [name, arr] of used) {
    if (shown >= fit) break;
    w.addSpacer(4 + air);
    const hd = txt(w, name + (arr.length > 1 ? ' · ' + arr.length : ''), Font.boldSystemFont(10.5), name === 'СРОЧНО' ? C.red : name === 'СЕГОДНЯ' ? C.date : C.faint);
    w.addSpacer(3);
    for (const it of arr) { if (shown >= fit) break; tidyRow(w, it, v, full.has(it)); w.addSpacer((full.has(it) ? 6 : 4) + air); shown++; }
  }
  w.addSpacer();
  if (flat.length > shown) { const m = txt(w, 'ещё ' + (flat.length - shown) + ' ' + plural(flat.length - shown) + ' — открыть все →', Font.semiboldSystemFont(11.5), C.muted); w.addSpacer(7); }
  bigButtons(w, v);
  return w;
}
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
// строка: цветная полоска слева (красная — срочно/просрочено, иначе цвет списка), название, подробности
function tidyRow(w, item, v, full) {
  const { note, list } = item;
  const late = note.remindAt && note.remindAt < Date.now();
  const hotOne = note.urgent || late;
  const r = w.addStack(); r.url = RUN + '?task=' + encodeURIComponent(note.id) + '&open=' + encodeURIComponent(v.key);
  r.centerAlignContent();
  const bar = r.addStack(); bar.size = new Size(4, full ? 32 : 15); bar.cornerRadius = 2;
  bar.backgroundColor = hotOne ? C.red : C.theme === 'solid' ? C.muted : new Color(PALETTE[list.tint] || PALETTE.blue);
  r.addSpacer(9);
  const col = r.addStack(); col.layoutVertically();
  const title = note.title || note.text || 'Без названия';
  const label = when(note.remindAt, true);
  if (!full) {
    const line = col.addStack(); line.centerAlignContent();
    if (label) { txt(line, label, Font.semiboldSystemFont(12), late ? C.red : C.date); line.addSpacer(6); }
    txt(line, title, Font.mediumSystemFont(14), C.text);
    // где лежит: в общем виде — название списка справа
    if (v.mixed && title.length + (label ? label.length : 0) < 34) { line.addSpacer(); line.addSpacer(6); txt(line, list.name.length > 11 ? list.name.slice(0, 10) + '…' : list.name, Font.mediumSystemFont(11.5), C.faint); }
  } else {
    txt(col, title, Font.semiboldSystemFont(15), C.text, 1);
    col.addSpacer(2);
    const sub = col.addStack(); sub.centerAlignContent();
    if (label) { txt(sub, label, Font.semiboldSystemFont(12), late ? C.red : C.date); sub.addSpacer(6); }
    txt(sub, details(note, list, v, !label), Font.systemFont(12), C.muted);
  }
  r.addSpacer();
}
function bigButtons(w, v) {
  const st = w.addStack(); st.spacing = 8;
  const btn = (label, sym, url, strong) => {
    const b = st.addStack(); b.centerAlignContent(); b.cornerRadius = 13; b.setPadding(10, 10, 10, 10); b.url = url;
    b.backgroundColor = strong ? C.accent : C.chip;
    const fg = strong ? (C.theme === 'solid' ? new Color(PALETTE[v.tint] || PALETTE.blue) : Color.white()) : C.text;
    b.addSpacer();
    const s = SFSymbol.named(sym); s.applyFont(Font.semiboldSystemFont(14)); const im = b.addImage(s.image); im.tintColor = fg; im.imageSize = new Size(16, 16);
    b.addSpacer(6); txt(b, label, Font.semiboldSystemFont(14), fg); b.addSpacer();
  };
  btn('Записать', 'mic.fill', sayUrl(v), true);
  btn(v.listName ? 'Весь список' : 'Все дела', 'list.bullet', v.url, false);
}

// экран блокировки: iOS красит сам, места мало
async function lockWidget(token, param, family) {
  const w = new ListWidget();
  w.refreshAfterDate = new Date(Date.now() + 10 * 60 * 1000);
  let data = null;
  try { data = token ? (await load(token)).data : null; } catch (e) { const c = readCache(); data = c && c.data; }
  const v = data ? view(data, param) : null;
  const t = (s, f) => { const x = w.addText(s); x.font = f; x.lineLimit = 1; return x; };
  if (family === 'accessoryCircular') {
    w.addAccessoryWidgetBackground = true;
    w.url = sayUrl(null);
    const sym = SFSymbol.named('plus'); sym.applyFont(Font.boldSystemFont(20));
    const st = w.addStack(); st.addSpacer(); const im = st.addImage(sym.image); im.imageSize = new Size(20, 20); st.addSpacer();
    const n = t(v ? (v.urgent ? '⚡' + v.urgent : String(v.total)) : '…', Font.semiboldSystemFont(11)); n.centerAlignText();
    return w;
  }
  w.url = openUrl(v ? v.key : 'все');
  if (family === 'accessoryInline') { t(v ? (v.urgent ? '⚡' + v.urgent + ' · ' : '') + v.total + ' ' + plural(v.total) : 'Блокнот', Font.systemFont(12)); return w; }
  if (!v) { t('Блокнот', Font.boldSystemFont(13)); t('нет данных', Font.systemFont(12)); return w; }
  t((v.urgent ? '⚡ ' + v.urgent + ' срочно · ' : '') + v.total + ' ' + plural(v.total), Font.boldSystemFont(13));
  for (const { note } of v.items.slice(0, 2)) {
    const label = v.timeline ? when(note.remindAt, false) : '';
    t('• ' + (label ? label + ' ' : '') + (note.title || note.text || ''), Font.systemFont(12));
  }
  return w;
}

// ---------- запись ----------
// «срочно …», «по работе …» в начале фразы
function parseSpeech(raw) {
  let text = String(raw || '').trim(), urgent = false, work = false;
  for (let i = 0; i < 2; i++) {
    let m = text.match(/^(срочн(о|ое|ая|ый)?|важно)[\s,.:!—-]*(.*)$/i); if (m && m[3]) { urgent = true; text = m[3].trim(); }
    m = text.match(/^(по работе)[\s,.:!—-]+(.*)$/i); if (m && m[2]) { work = true; text = m[2].trim(); }
  }
  return { text: cap(text), urgent, work };
}
// «Работа: текст» или «в Работу текст» (падеж не важен) — в существующий список
const stem = w => w.length > 3 ? w.slice(0, -1) : w;
function pickList(data, p, forced) {
  const lists = alive(data, data.lists).sort((a, b) => String(b.name).length - String(a.name).length);
  const fallback = () => lists.find(l => norm(l.name) === (p.work ? 'работа' : 'дела')) || lists.find(l => norm(l.name) === 'дела');
  if (forced) { const f = lists.find(l => norm(l.name) === norm(forced)); if (f) return { list: f, text: p.text }; }
  const t = norm(p.text);
  for (const l of lists) {
    const name = norm(l.name); if (!name) continue;
    for (const sep of [':', ',']) if (t.startsWith(name + sep)) {
      const rest = p.text.slice(name.length + 1).trim(); if (rest) return { list: l, text: cap(rest) };
    }
    const m = t.match(/^во?\s+(.*)$/); if (!m) continue;
    const words = m[1].split(/\s+/), nw = name.split(/\s+/);
    if (words.length <= nw.length) continue;
    if (nw.every((w, i) => words[i] === w || (stem(w).length >= 3 && words[i].startsWith(stem(w)) && words[i].length <= w.length + 2))) {
      const restWords = p.text.trim().split(/\s+/).slice(1 + nw.length).join(' ').replace(/^[\s,.:!—-]+/, '');
      if (restWords) return { list: l, text: cap(restWords) };
    }
  }
  return { list: fallback(), text: p.text };
}
async function addNote(token, p, message, forced) {
  let saved = null;
  await update(token, data => {
    const { list, text } = pickList(data, p, forced);
    if (!list) throw new Error('нет списка «Дела»');
    const now = Date.now();
    data.notes.push({ id: uid(), listId: list.id, title: text, text: '', category: '', done: false, urgent: p.urgent,
      photos: [], createdAt: now, updatedAt: now, remindAt: null });
    saved = { list: list.name, text };
  }, message);
  return saved;
}
async function sayInApp(token, forced) {
  while (true) {
    let raw;
    try { raw = await Dictation.start('ru-RU'); } catch (e) { return; }
    if (!raw || !raw.trim()) return;
    const p = parseSpeech(raw);
    const a = new Alert();
    a.title = (p.urgent ? '⚡ Срочно · ' : '') + (forced || (p.work ? 'Работа' : 'Дела'));
    a.message = p.text;
    a.addAction('Записать'); a.addAction('Записать срочно'); a.addCancelAction('Отмена');
    const ch = await a.present();
    if (ch === -1) return;
    if (ch === 1) p.urgent = true;
    let s;
    try { s = await addNote(token, p, 'Блокнот: из виджета', forced); }
    catch (e) { const er = new Alert(); er.title = 'Не записалось'; er.message = e.message; er.addAction('Ок'); await er.present(); return; }
    const ok = new Alert(); ok.title = 'Записал ✓'; ok.message = s.list + (p.urgent ? ' · срочно' : '') + '\n' + s.text;
    ok.addAction('Ещё одно'); ok.addCancelAction('Готово');
    if (await ok.present() === -1) return;
  }
}

// ---------- окно в Scriptable: страница в стиле Блокнота ----------
// Страница рисует и меняет всё сама (сразу), а скрипт по очереди сохраняет правки в GitHub.
// Ключ на страницу не передаётся: она только присылает действия, сохраняет скрипт.
// обновление скрипта из меню: берёт новую версию с сайта Блокнота и заменяет себя
async function selfUpdate() {
  let code;
  try {
    const r = new Request('https://raw.githubusercontent.com/mahmoudik-byte/bloknot/main/widget/bloknot-widget.js?t=' + Date.now());
    r.timeoutInterval = 20; code = await r.loadString();
    if (r.response.statusCode !== 200) throw new Error('сайт ответил ' + r.response.statusCode);
  } catch (e) { return tell('Не обновилось', e.message); }
  const v = (code.match(/const VERSION = '([^']+)'/) || [])[1];
  if (!v || !code.includes('Script.complete()')) return tell('Не обновилось', 'файл пришёл неполным — попробуй ещё раз');
  if (v === VERSION) return tell('Уже последняя версия', 'Блокнот · виджет ' + VERSION);
  const f = scriptsFm();
  f.writeString(module.filename, code);
  let copies = 0;
  try { for (const p of stackFiles()) if (p !== module.filename) { f.writeString(p, code); copies++; } } catch (e) {}
  await tell('Обновлено ✓', 'Было ' + VERSION + ', стало ' + v + (copies ? '. Копии для стопки тоже обновлены: ' + copies : '') + '. Виджеты обновятся сами.');
}
async function tell(title, message) { const a = new Alert(); a.title = title; a.message = message || ''; a.addAction('Ок'); await a.present(); }
function doneFor(data, v) {
  const lists = alive(data, data.lists), byId = new Map(lists.map(l => [l.id, l]));
  const one = v.listName && lists.find(l => l.name === v.listName);
  return alive(data, data.notes).filter(n => n.done && byId.has(n.listId) && (one ? n.listId === one.id : byId.get(n.listId).type === 'check'))
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 8).map(note => ({ note, list: byId.get(note.listId) }));
}
// для страницы: только живые списки и дела, без фото
function slim(data) {
  const lists = alive(data, data.lists).map(({ id, name, type, glyph, tint, order }) => ({ id, name, type, glyph, tint, order }));
  const notes = alive(data, data.notes).map(({ id, listId, title, text, done, urgent, remindAt, order, createdAt, updatedAt, photos }) =>
    ({ id, listId, title, text, done, urgent, remindAt, order, createdAt, updatedAt, pc: (photos || []).length }));
  return { lists, notes, deleted: [] };
}
const EMOJI = { heart: '❤️', medkit: '🩺', cross: '✚', crosscircle: '✚', shield: '🛡️', pill: '💊', syringe: '💉', thermo: '🌡️',
  checklist: '✓', checkcircle: '✓', note: '📝', briefcase: '💼', plane: '✈️', luggage: '🧳', globe: '🌍', pin: '📍', car: '🚗',
  bag: '👜', cart: '🛒', basket: '🧺', card: '💳', wallet: '👛', money: '💵', people: '👥', teddy: '🧸', robot: '🤖', sparkles: '✨',
  bulb: '💡', moon: '🌙', bed: '🛏️', apps: '▦', phone: '📱', laptop: '💻', quote: '❝', music: '🎵', noentry: '⛔', calendar: '📅',
  bell: '🔔', gift: '🎁', cake: '🎂', house: '🏠', book: '📖', cap: '🎓', star: '⭐', plant: '🌿', flower: '🌸', coffee: '☕',
  utensils: '🍴', paw: '🐾', dumbbell: '🏋️', trophy: '🏆', camera: '📷', film: '🎬', gamepad: '🎮', gem: '💎', shirt: '👕',
  sun: '☀️', flame: '🔥', rocket: '🚀', key: '🔑', lock: '🔒', folder: '📁' };

function appHtml(data, key, taskId) {
  const shared = [`const APP=${JSON.stringify(APP)};`, `const DAY=${DAY};`, `const WD=${JSON.stringify(WD)};`,
    `const dayStart=${dayStart.toString()};`, `const norm=${norm.toString()};`,
    alive, summaryOrder, hot, view, chipsFor, when, plural, doneFor].map(x => typeof x === 'function' ? x.toString() : x).join('\n');
  const boot = JSON.stringify({ data: slim(data), key, taskId, look: readLook(), pal: PAL, emoji: EMOJI }).replace(/</g, '\\u003c');
  return `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover">
<style>
:root{--bg:#f2f3f7;--card:#fff;--text:#24272c;--muted:#7a818c;--line:rgba(0,0,0,.07);--field:#e9ebf0;--red:#d93636;--c0:#4dabf7;--c1:#1690c9;color-scheme:light dark}
@media (prefers-color-scheme:dark){:root:not(.light){--bg:#0e1014;--card:#1a1d24;--text:#eef0f4;--muted:#8b93a1;--line:rgba(255,255,255,.07);--field:#262a33;--red:#ff7b7b}}
:root.dark{--bg:#0e1014;--card:#1a1d24;--text:#eef0f4;--muted:#8b93a1;--line:rgba(255,255,255,.07);--field:#262a33;--red:#ff7b7b}
:root.doodle{--bg:#fbf8ef;--card:#fffdf7}
@media (prefers-color-scheme:dark){:root.doodle:not(.light){--bg:#141a26;--card:#1d2533}}
:root.dark.doodle{--bg:#141a26;--card:#1d2533}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;background:var(--bg);color:var(--text);font:16px/1.3 -apple-system,system-ui,sans-serif;-webkit-user-select:none;user-select:none}
header{position:sticky;top:0;z-index:5;padding:calc(env(safe-area-inset-top) + 14px) 18px 14px;color:#fff;
  background:linear-gradient(135deg,var(--c0),var(--c1));border-radius:0 0 26px 26px;box-shadow:0 6px 24px rgba(0,0,0,.18);transition:background .3s}
:root.sticker header,:root.glass header{color:#1f2a37;background:linear-gradient(135deg,color-mix(in srgb,var(--c0) 45%,#fff),color-mix(in srgb,var(--c0) 20%,#fff))}
.top{display:flex;align-items:center;gap:12px}
.hb{width:44px;height:44px;border-radius:14px;display:grid;place-items:center;font-size:22px;background:rgba(255,255,255,.25)}
.ht{flex:1;min-width:0}.ht h1{margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font:800 25px/1.1 ui-rounded,-apple-system,sans-serif;letter-spacing:-.3px}
.ht p{margin:3px 0 0;font-size:13.5px;opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fbtn{border:0;background:rgba(255,255,255,.22);color:inherit;height:40px;border-radius:20px;padding:0 12px;font-size:13.5px;font-weight:600;margin-right:6px;white-space:nowrap;flex:none}
.ibtn{border:0;background:rgba(255,255,255,.22);color:inherit;width:40px;height:40px;border-radius:50%;font-size:19px}
.ibtn.spin{animation:spin 1s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}
.chips{display:flex;gap:8px;overflow-x:auto;margin:14px -18px 0;padding:0 18px 2px;scrollbar-width:none}.chips::-webkit-scrollbar{display:none}
.chip{flex:none;display:flex;align-items:center;gap:6px;border:0;border-radius:14px;padding:8px 12px 8px 8px;font:600 14px -apple-system,sans-serif;
  background:rgba(255,255,255,.2);color:inherit;transition:transform .15s,background .2s}
.chip:active{transform:scale(.95)}.chip.on{background:#fff;color:#24272c}
.chip i{font-style:normal;width:24px;height:24px;border-radius:8px;display:grid;place-items:center;font-size:13px;background:var(--cc);color:#fff}
.chip b{font-weight:700;opacity:.7}
main{padding:14px 14px calc(env(safe-area-inset-bottom) + 96px)}
.sec{margin:16px 6px 7px;font:700 12px -apple-system,sans-serif;letter-spacing:.6px;color:var(--muted);text-transform:uppercase;display:flex;justify-content:space-between}
.item{display:flex;align-items:center;gap:12px;background:var(--card);border-radius:16px;padding:10px 8px 10px 13px;margin-bottom:7px;
  box-shadow:0 1px 3px rgba(0,0,0,.06);animation:in .28s cubic-bezier(.22,.8,.3,1) both;transition:opacity .3s,transform .3s}
@keyframes in{from{opacity:0;transform:translateY(8px)}}
.item.urgent{box-shadow:inset 4px 0 0 var(--red),0 1px 3px rgba(0,0,0,.06)}
.chk{flex:none;width:28px;height:28px;border-radius:50%;border:2.5px solid var(--cc);background:transparent;display:grid;place-items:center;color:#fff;font-size:15px;padding:0}
.done .chk{background:var(--cc)}.done .chk::after{content:'✓';font-weight:800}
.pop .chk{animation:pop .35s}@keyframes pop{50%{transform:scale(1.25)}}
.done .t{color:var(--muted);text-decoration:line-through}
.body{flex:1;min-width:0}.t{font-weight:600;font-size:16px;word-wrap:break-word}
 .x{margin-top:3px;font-size:13.5px;color:var(--muted);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.s{margin-top:4px;font-size:13px;color:var(--muted);display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.s .d{color:var(--c1);font-weight:600}.s .late{color:var(--red)}
 .sec.hot{color:var(--red)}.sec.today{color:var(--c1)}
.dot{width:8px;height:8px;border-radius:50%;background:var(--cc)}
.more{flex:none;border:0;background:none;color:var(--muted);font-size:22px;width:34px;height:34px;border-radius:50%}
.empty{text-align:center;color:var(--muted);padding:40px 0;font-size:17px}
.leaving{opacity:0;transform:scale(.96)}
footer{position:fixed;left:0;right:0;bottom:0;z-index:6;padding:10px 12px calc(env(safe-area-inset-bottom) + 10px);background:color-mix(in srgb,var(--bg) 88%,transparent);
  -webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);border-top:1px solid var(--line)}
.compose{display:flex;gap:8px;align-items:center;background:var(--card);border-radius:22px;padding:5px 5px 5px 6px;box-shadow:0 2px 10px rgba(0,0,0,.08)}
.compose select{flex:none;max-width:38%;border:0;border-radius:16px;padding:9px 10px;font:600 14px -apple-system,sans-serif;background:var(--field);color:var(--text);-webkit-appearance:none}
.compose input{flex:1;min-width:0;border:0;background:none;color:var(--text);font:16px -apple-system,sans-serif;padding:8px 4px;outline:none;-webkit-user-select:text;user-select:text}
.send{flex:none;width:40px;height:40px;border-radius:50%;border:0;background:var(--c1);color:#fff;font-size:20px;font-weight:700;transition:transform .15s,opacity .2s}
.send:disabled{opacity:.35}.send:active{transform:scale(.9)}
.urg{flex:none;border:0;background:none;font-size:19px;opacity:.35;padding:0 2px}.urg.on{opacity:1}
#ov{position:fixed;inset:0;z-index:10;background:rgba(0,0,0,.4);display:none;align-items:flex-end;animation:fade .2s}
#ov.show{display:flex}#ov.center{align-items:center;justify-content:center}@keyframes fade{from{opacity:0}}
.sheet{width:100%;background:var(--card);border-radius:24px 24px 0 0;padding:10px 18px calc(env(safe-area-inset-bottom) + 18px);animation:up .3s cubic-bezier(.22,.8,.3,1)}
@keyframes up{from{transform:translateY(100%)}}
.sheet::before{content:'';display:block;width:40px;height:5px;border-radius:3px;background:var(--line);margin:0 auto 14px}
.sheet textarea.sm{min-height:58px;margin-top:8px;font-size:15px}
 .mv{width:100%;margin-top:8px;border:0;border-radius:14px;padding:11px 12px;font:600 15px -apple-system,sans-serif;background:var(--field);color:var(--text);-webkit-appearance:none}
 .sheet textarea{width:100%;min-height:60px;border:0;border-radius:14px;background:var(--field);color:var(--text);font:17px/1.35 -apple-system,sans-serif;padding:12px;resize:none;outline:none;-webkit-user-select:text;user-select:text}
.row{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
.pill{border:0;border-radius:14px;padding:11px 14px;font:600 15px -apple-system,sans-serif;background:var(--field);color:var(--text)}
.pill.on{background:var(--red);color:#fff}.pill.del{color:var(--red)}.pill.main{background:var(--c1);color:#fff;flex:1}
.pill input{border:0;background:none;color:inherit;font:inherit}
.three{display:grid;grid-template-columns:1fr 1.25fr 1fr}.three .pill{padding:11px 6px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.date{position:relative}.date input{position:absolute;inset:0;width:100%;height:100%;opacity:0}
.clr{border:0;background:none;color:var(--muted);font-size:14px;padding:6px 2px 0}
.dlg{width:min(320px,86vw);background:var(--card);border-radius:22px;padding:22px 18px 16px;text-align:center;animation:dlg .22s cubic-bezier(.22,.8,.3,1)}
@keyframes dlg{from{opacity:0;transform:scale(.92)}}
.dlg h3{margin:0 0 6px;font-size:18px}.dlg p{margin:0 0 16px;color:var(--muted);font-size:14.5px}
.dlg .row{flex-wrap:nowrap}.dlg .pill{flex:1}.dlg .pill.danger{background:var(--red);color:#fff}.dlg .pill:disabled{opacity:.4}
#toast{position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 10px);transform:translate(-50%,-80px);z-index:20;background:#2b2f38;color:#fff;
  padding:10px 16px;border-radius:14px;font-size:14px;transition:transform .3s;max-width:90vw}
#toast.show{transform:translate(-50%,0)}
</style></head><body>
<header><div class="top"><div class="hb" id="hb"></div><div class="ht"><h1 id="title"></h1><p id="sub"></p></div>
<button class="fbtn" id="full" aria-label="Открыть полный Блокнот">Блокнот ↗</button><button class="ibtn" id="refresh" aria-label="Обновить">↻</button></div><div class="chips" id="chips"></div></header>
<main id="main"></main>
<footer><div class="compose"><select id="target"></select><input id="new" placeholder="Новое дело…" enterkeyhint="send" autocomplete="off">
<button class="urg" id="urg" aria-label="Срочно">⚡</button><button class="send" id="send" disabled>↑</button></div></footer>
<div id="ov"></div><div id="toast"></div>
<script>
${shared}
const B=${boot};
let data=B.data,key=B.key||'все',inflight=0,out=[],showDone=false,urgNew=false;
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const pal=t=>B.pal[t]||B.pal.blue, ico=g=>B.emoji[g]||'•';
const root=document.documentElement;
if(B.look.mode!=='auto')root.classList.add(B.look.mode);root.classList.add(B.look.theme);
// мост со Scriptable: скрипт раз в треть секунды забирает действие (takeAction), выполняет, отвечает ack(...)
function takeAction(){return out.length?JSON.stringify(out.shift()):'';}
function send(a){inflight++;sync();out.push(a);}
function ack(r){inflight=Math.max(0,inflight-1);if(r.error){toast('Не сохранилось: '+r.error);data=r.data||data;render();}
  else if(!inflight&&r.data){data=r.data;render();}sync();}
function sync(){$('refresh').classList.toggle('spin',inflight>0);}
let tt;function toast(m){const t=$('toast');t.textContent=m;t.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('show'),2600);}
const find=id=>data.notes.find(n=>n.id===id);
function touch(id,f){const n=find(id);if(n){f(n);n.updatedAt=Date.now();}}
function lists(){return data.lists.slice().sort((a,b)=>(a.order||0)-(b.order||0));}

function render(){
  const v=view(data,key),[c0,c1]=pal(v.tint);
  root.style.setProperty('--c0',c0);root.style.setProperty('--c1',c1);
  $('hb').textContent=ico(v.glyph);$('title').textContent=v.title;
  $('sub').textContent=[v.total?v.total+' '+plural(v.total):'пусто',v.urgent?'🔥 '+v.urgent+' горят':''].filter(Boolean).join(' · ');
  const views=[['все','Все','checklist','blue'],['сводка','Сводка','calendar','purple'],['сегодня','Сегодня','sun','orange'],['срочные','Срочное','flame','red']]
    .concat(lists().map(l=>[l.name,l.name,l.glyph,l.tint]));
  const open=data.notes.filter(n=>!n.done);
  $('chips').innerHTML=views.map(([k,label,g,t],i)=>{const cnt=i>3?open.filter(n=>{const l=data.lists.find(x=>x.name===k);return l&&n.listId===l.id;}).length:'';
    return '<button class="chip'+(norm(k)===norm(v.key)?' on':'')+'" data-k="'+esc(k)+'" style="--cc:'+pal(t)[1]+'"><i>'+ico(g)+'</i>'+esc(label)+(cnt?' <b>'+cnt+'</b>':'')+'</button>';}).join('');
  const items=v.items.concat(v.rest||[]);
  let h='';
  if(v.timeline){if(v.items.length)h+='<div class="sec"><span>Со сроком</span></div>';v.items.forEach(it=>h+=card(it,false,v));}
  else{
    const now=Date.now(),tm=dayStart()+DAY,g=[['Срочно','hot',[]],['Сегодня','today',[]],['Дальше','',[]]];
    v.items.forEach(it=>{const n=it.note;(n.urgent||(n.remindAt&&n.remindAt<now)?g[0]:n.remindAt&&n.remindAt<tm?g[1]:g[2])[2].push(it);});
    const many=g.filter(x=>x[2].length).length>1;
    g.forEach(([name,cls,arr])=>{if(!arr.length)return;if(many)h+='<div class="sec '+cls+'"><span>'+name+' · '+arr.length+'</span></div>';arr.forEach(it=>h+=card(it,false,v));});
  }
  if(v.timeline&&v.rest&&v.rest.length){h+='<div class="sec"><span>Без срока</span></div>';v.rest.forEach(it=>h+=card(it,false,v));}
  if(!items.length)h+='<div class="empty">'+(v.timeline?'Дел нет':'Всё сделано ✓')+'</div>';
  const done=doneFor(data,v);
  if(done.length){h+='<div class="sec" id="dh"><span>Сделано · '+done.length+'</span><span>'+(showDone?'скрыть':'показать')+'</span></div>';if(showDone)done.forEach(it=>h+=card(it,true,v));}
  $('main').innerHTML=h;
  // куда записывать новое: открытый список, иначе «Дела»
  const ls=lists(),cur=v.listName?ls.find(l=>l.name===v.listName):null,keep=$('target').value;
  $('target').innerHTML=ls.map(l=>'<option value="'+l.id+'">'+ico(l.glyph)+' '+esc(l.name)+'</option>').join('');
  const def=cur||ls.find(l=>norm(l.name)==='дела')||ls[0];
  $('target').value=cur?cur.id:(keep&&ls.some(l=>l.id===keep)?keep:def&&def.id);
}
function card({note,list},done,v){
  const late=!done&&note.remindAt&&note.remindAt<Date.now(),d=when(note.remindAt,true);
  return '<div class="item'+(done?' done':'')+(note.urgent&&!done?' urgent':'')+'" data-id="'+note.id+'" style="--cc:'+pal(list.tint)[1]+'">'+
    '<button class="chk" aria-label="Готово"></button><div class="body"><div class="t">'+(note.urgent&&!done?'⚡ ':'')+esc(note.title||note.text||'Без названия')+'</div>'+
    (note.title&&note.text?'<div class="x">'+esc(note.text)+'</div>':'')+
    '<div class="s">'+(d?'<span class="d'+(late?' late':'')+'">'+esc(d)+'</span>':'')+(v.listName?'':'<span class="dot"></span>'+esc(list.name))+(note.pc?'<span>📷 '+note.pc+'</span>':'')+'</div></div><button class="more">⋯</button></div>';
}

document.addEventListener('click',e=>{
  const chip=e.target.closest('.chip');if(chip){key=chip.dataset.k;render();scrollTo(0,0);return;}
  if(e.target.closest('#dh')){showDone=!showDone;render();return;}
  const item=e.target.closest('.item');if(!item)return;const id=item.dataset.id;
  if(e.target.closest('.chk')){const n=find(id),val=!n.done;item.classList.toggle('done',val);item.classList.add('pop');
    touch(id,x=>x.done=val);send({t:'done',id,v:val});setTimeout(()=>{item.classList.add('leaving');setTimeout(render,280);},550);return;}
  editSheet(id);
});
$('refresh').onclick=()=>send({t:'refresh'});
$('full').onclick=()=>{out.push({t:'safari',url:view(data,key).url});toast('Открываю полный Блокнот в Safari…');};
const inp=$('new');
inp.oninput=()=>$('send').disabled=!inp.value.trim();
inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();add();}};
$('send').onclick=add;
$('urg').onclick=()=>{urgNew=!urgNew;$('urg').classList.toggle('on',urgNew);};
function add(){
  const title=inp.value.trim();if(!title)return;
  const listId=$('target').value,now=Date.now(),id=now.toString(36)+Math.random().toString(36).slice(2,7);
  data.notes.push({id,listId,title,text:'',done:false,urgent:urgNew,remindAt:null,createdAt:now,updatedAt:now});
  send({t:'add',id,listId,title,urgent:urgNew});
  inp.value='';$('send').disabled=true;urgNew=false;$('urg').classList.remove('on');
  const l=data.lists.find(x=>x.id===listId);toast('Записал в «'+(l?l.name:'')+'»');render();
}
const ov=$('ov');
function close(){ov.className='';ov.innerHTML='';}
ov.addEventListener('click',e=>{if(e.target===ov)close();});
const pad=n=>String(n).padStart(2,'0');
const toLocal=ms=>{if(!ms)return'';const d=new Date(ms);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes());};
function editSheet(id){
  const n=find(id);if(!n)return;let urg=!!n.urgent;
  ov.className='show';
  const two=!!(n.title&&n.text)||!!n.title;
  ov.innerHTML='<div class="sheet"><textarea id="et" rows="2">'+esc(n.title||n.text||'')+'</textarea>'+
    (two?'<textarea id="eb" class="sm" placeholder="Подробности (необязательно)">'+esc(n.title?n.text||'':'')+'</textarea>':'')+
    '<select id="el" class="mv">'+lists().map(l=>'<option value="'+l.id+'"'+(l.id===n.listId?' selected':'')+'>'+ico(l.glyph)+' '+esc(l.name)+'</option>').join('')+'</select>'+
    '<div class="row three"><button class="pill'+(urg?' on':'')+'" id="eu">⚡ Срочно</button>'+
    '<label class="pill date"><span id="edl"></span><input type="datetime-local" id="ed" value="'+toLocal(n.remindAt)+'"></label>'+
    '<button class="pill" id="en">'+(n.done?'↩︎ Вернуть':'✓ Сделано')+'</button></div>'+
    '<button class="clr" id="ec">убрать срок</button>'+
    '<div class="row"><button class="pill del" id="ex">Удалить</button><button class="pill main" id="es">Сохранить</button></div></div>';
  $('eu').onclick=()=>{urg=!urg;$('eu').classList.toggle('on',urg);};
  const dl=()=>{const v=$('ed').value;$('edl').textContent=v?'📅 '+when(new Date(v).getTime(),true):'📅 Срок';$('ec').style.display=v?'':'none';};
  $('ed').onchange=$('ed').oninput=dl;$('ec').onclick=()=>{$('ed').value='';dl();};dl();
  $('en').onclick=()=>{const val=!n.done;touch(id,x=>x.done=val);send({t:'done',id,v:val});close();render();};
  $('ex').onclick=()=>confirmDel(n);
  $('es').onclick=()=>{
    const t=$('et').value.trim(),dv=$('ed').value,when2=dv?new Date(dv).getTime():null;
    if(t&&t!==(n.title||n.text||'')){touch(id,x=>{if(x.title||!x.text)x.title=t;else x.text=t;});send({t:'edit',id,title:t});}
    const eb=$('eb');if(eb&&n.title&&eb.value.trim()!==(n.text||'').trim()){const b=eb.value.trim();touch(id,x=>x.text=b);send({t:'body',id,v:b});}
    const nl=$('el').value;if(nl&&nl!==n.listId){touch(id,x=>x.listId=nl);send({t:'move',id,v:nl});const l=data.lists.find(x=>x.id===nl);toast('Перенёс в «'+(l?l.name:'')+'»');}
    if(urg!==!!n.urgent){touch(id,x=>x.urgent=urg);send({t:'urgent',id,v:urg});}
    if((when2||null)!==(n.remindAt||null)){touch(id,x=>x.remindAt=when2);send({t:'date',id,v:when2});}
    close();render();
  };
}
function confirmDel(n){
  ov.className='show center';
  ov.innerHTML='<div class="dlg"><h3>Удалить дело?</h3><p>'+esc(n.title||n.text||'')+'<br>Отменить будет нельзя.</p>'+
    '<div class="row"><button class="pill" id="cn">Отмена</button><button class="pill danger" id="cy" disabled>Удалить</button></div></div>';
  setTimeout(()=>{const b=$('cy');if(b)b.disabled=false;},500);
  $('cn').onclick=close;
  $('cy').onclick=()=>{data.notes=data.notes.filter(x=>x.id!==n.id);send({t:'del',id:n.id});close();render();toast('Удалено');};
}
render();
if(B.taskId&&find(B.taskId))editSheet(B.taskId);
</script></body></html>`;
}

// одно действие страницы → правка файла в GitHub
function applyAction(d, a) {
  const x = a.id && d.notes.find(n => n.id === a.id), now = Date.now();
  if (a.t === 'add') {
    if (d.notes.some(n => n.id === a.id)) return false;
    const list = alive(d, d.lists).find(l => l.id === a.listId) || alive(d, d.lists).find(l => norm(l.name) === 'дела');
    if (!list) throw new Error('нет такого списка');
    const p = parseSpeech(a.title);
    d.notes.push({ id: a.id, listId: list.id, title: p.text || a.title, text: '', category: '', done: false, urgent: !!(a.urgent || p.urgent),
      photos: [], createdAt: now, updatedAt: now, remindAt: null });
    return;
  }
  if (a.t === 'del') { d.notes = d.notes.filter(n => n.id !== a.id); (d.deleted = d.deleted || []).push({ id: a.id, at: now }); return; }
  if (!x) return false;
  if (a.t === 'done') x.done = !!a.v;
  else if (a.t === 'urgent') x.urgent = !!a.v;
  else if (a.t === 'date') x.remindAt = a.v || null;
  else if (a.t === 'edit') { if (x.title || !x.text) x.title = a.title; else x.text = a.title; }
  else if (a.t === 'body') { if (!x.title) return false; x.text = String(a.v || ''); }
  else if (a.t === 'move') { if (!alive(d, d.lists).some(l => l.id === a.v)) throw new Error('нет такого списка'); x.listId = a.v; }
  else return false;
  x.updatedAt = now;
}
const MSG = { add: 'Блокнот: записано из виджета', done: 'Блокнот: отмечено из виджета', urgent: 'Блокнот: срочность из виджета',
  date: 'Блокнот: срок из виджета', edit: 'Блокнот: правка из виджета', body: 'Блокнот: подробности из виджета', move: 'Блокнот: перенос из виджета', del: 'Блокнот: удалено из виджета' };

const sleep = ms => new Promise(r => Timer.schedule(ms, false, r));
async function showApp(token, param, taskId) {
  let data = (await load(token)).data;
  const wv = new WebView();
  await wv.loadHTML(appHtml(data, param || 'все', taskId || ''));
  let open = true;
  // сначала показать, потом спрашивать страницу: ожидающий evaluateJavaScript до показа даёт чёрный экран
  wv.present(true).then(() => { open = false; }, () => { open = false; });
  await sleep(700);
  while (open) {
    let raw = '';
    try { raw = await wv.evaluateJavaScript('takeAction()'); } catch (e) { raw = ''; }
    if (!open) break;
    if (!raw) { await sleep(350); continue; }
    let reply;
    try {
      const a = JSON.parse(raw);
      if (a.t === 'safari') { if (/^https:\/\/mahmoudik-byte\.github\.io\/bloknot\//.test(a.url || '')) Safari.open(a.url); continue; }
      if (a.t === 'refresh') data = (await load(token)).data;
      else { await update(token, d => applyAction(d, a), MSG[a.t] || 'Блокнот: из виджета'); data = readCache().data; }
      reply = { data: slim(data) };
    } catch (e) {
      try { data = (await load(token)).data; } catch (e2) {}
      reply = { error: e.message, data: slim(data) };
    }
    if (open) { try { await wv.evaluateJavaScript('ack(' + JSON.stringify(reply).replace(/</g, '\\u003c') + ')'); } catch (e) {} }
  }
}

// ключ синхронизации — только в буфер обмена телефона, по нажатию владельца; на экран и в ссылки не выводится
async function keyForSafari(token) {
  const a = new Alert(); a.title = 'Ключ для Safari';
  a.message = 'Ключ скопируется в буфер обмена. Дальше: Safari откроет Блокнот → нажми ☁️ → долгое нажатие в поле ключа → «Вставить» → «Включить». Потом скопируй любое слово, чтобы ключ не остался в буфере.';
  a.addAction('Скопировать и открыть Safari'); a.addCancelAction('Отмена');
  if (await a.present() !== 0) return;
  Pasteboard.copy(token); Safari.open(APP);
}

async function sure(title, message, yes) {
  const a = new Alert(); a.title = title; a.message = message; a.addCancelAction('Отмена'); a.addDestructiveAction(yes);
  return (await a.present()) === 0;
}
// запасное окно: простой список (как в 2.1), если страница не открылась
async function showList(token, param, taskId) {
  let data = (await load(token)).data, key = param || 'все', queue = Promise.resolve();
  const table = new UITable();
  table.showSeparators = true;
  // правка: сразу на экране, потом в GitHub по очереди; не сохранилось — вернуть как было
  const change = (local, remote, message) => {
    const backup = JSON.stringify(data);
    local(data); draw();
    queue = queue.then(() => update(token, remote, message)).catch(async e => {
      data = JSON.parse(backup); draw(); await tell('Не сохранилось', e.message);
    });
  };
  const find = (d, id) => d.notes.find(x => x.id === id);
  const setDone = (id, done) => {
    const f = d => { const x = find(d, id); if (!x) return false; x.done = done; x.updatedAt = Date.now(); };
    change(f, f, done ? 'Блокнот: выполнено из виджета' : 'Блокнот: снова в деле');
  };
  async function menu(note) {
    const a = new Alert();
    a.title = note.title || note.text || 'Дело';
    a.addAction(note.done ? '↩︎ Не выполнено' : '✓ Выполнено');
    a.addAction(note.urgent ? 'Снять «Срочно»' : '⚡ Срочно');
    a.addAction('✎ Изменить текст');
    a.addDestructiveAction('Удалить');
    a.addCancelAction('Отмена');
    const ch = await a.presentSheet();
    if (ch === 0) setDone(note.id, !note.done);
    if (ch === 1) { const val = !note.urgent; const f = d => { const x = find(d, note.id); if (!x) return false; x.urgent = val; x.updatedAt = Date.now(); }; change(f, f, 'Блокнот: срочность из виджета'); }
    if (ch === 2) {
      const e = new Alert(); e.title = 'Изменить'; e.addTextField('Текст', note.title || note.text || ''); e.addAction('Сохранить'); e.addCancelAction('Отмена');
      if (await e.present() === 0) {
        const t = e.textFieldValue(0).trim();
        if (t) { const f = d => { const x = find(d, note.id); if (!x) return false; if (x.title) x.title = t; else x.text = t; x.updatedAt = Date.now(); }; change(f, f, 'Блокнот: правка из виджета'); }
      }
    }
    if (ch === 3 && await sure('Удалить это дело?', (note.title || note.text || '') + '\n\nОтменить будет нельзя.', 'Да, удалить')) {
      const f = d => { d.notes = d.notes.filter(x => x.id !== note.id); (d.deleted = d.deleted || []).push({ id: note.id, at: Date.now() }); };
      change(f, f, 'Блокнот: удалено из виджета');
    }
  }
  async function pickView() {
    const lists = alive(data, data.lists).filter(l => l.type === 'check').sort((a, b) => (a.order || 0) - (b.order || 0));
    const keys = ['все', 'сводка', 'сегодня', 'срочные', ...lists.map(l => l.name)];
    const a = new Alert(); a.title = 'Что показать';
    for (const k of ['Все дела', 'Сводка по датам', 'Сегодня', 'Срочное', ...lists.map(l => l.name)]) a.addAction(k);
    a.addCancelAction('Отмена');
    const ch = await a.presentSheet();
    if (ch >= 0) { key = keys[ch]; draw(); }
  }
  function itemRow(item, done) {
    const { note, list } = item;
    const r = new UITableRow(); r.height = 56; r.dismissOnSelect = false;
    const b = r.addButton(done ? '✅' : '⚪️'); b.widthWeight = 12; b.centerAligned(); b.onTap = () => setDone(note.id, !done);
    const late = !done && note.remindAt && note.remindAt < Date.now();
    const sub = [when(note.remindAt), list.name].filter(Boolean).join(' · ');
    const t = r.addText((note.urgent && !done ? '⚡ ' : '') + (note.title || note.text || 'Без названия'), sub);
    t.widthWeight = 76; t.titleFont = Font.mediumSystemFont(16); t.subtitleFont = Font.systemFont(12);
    t.titleColor = done ? Color.gray() : Color.dynamic(new Color('#24272c'), new Color('#eef0f4'));
    t.subtitleColor = late ? new Color('#d93636') : Color.gray();
    const m = r.addButton('⋯'); m.widthWeight = 12; m.centerAligned(); m.onTap = () => menu(note);
    r.onSelect = () => menu(note);
    table.addRow(r);
  }
  function draw() {
    table.removeAllRows();
    const v = view(data, key);
    const [c0, c1] = PAL[v.tint] || PAL.blue;
    const h = new UITableRow(); h.isHeader = true; h.height = 74; h.backgroundColor = new Color(readLook().theme === 'solid' ? c1 : mix(c0, '#ffffff', 0.55));
    const ht = h.addText(v.title, [v.urgent ? '⚡ ' + v.urgent + ' срочно' : '', v.total + ' ' + plural(v.total)].filter(Boolean).join(' · '));
    ht.titleFont = Font.boldRoundedSystemFont(24); ht.subtitleFont = Font.mediumSystemFont(13);
    const onHead = readLook().theme === 'solid' ? Color.white() : new Color('#1f2a37');
    ht.titleColor = onHead; ht.subtitleColor = onHead;
    table.addRow(h);
    const bar = new UITableRow(); bar.height = 50;
    const say = bar.addButton('🎤 Записать'); say.onTap = async () => { await sayInApp(token, v.listName || ''); data = (await load(token)).data; draw(); };
    const views = bar.addButton('☰ Вид'); views.onTap = pickView;
    const re = bar.addButton('↻ Обновить'); re.onTap = async () => { try { data = (await load(token)).data; draw(); } catch (e) { await tell('Нет связи', e.message); } };
    table.addRow(bar);
    const open = [...v.items, ...(v.rest || [])];
    if (!open.length) { const e = new UITableRow(); e.addText('Всё сделано ✓').titleColor = Color.gray(); table.addRow(e); }
    for (const item of open) itemRow(item, false);
    const done = doneFor(data, v);
    if (done.length) {
      const dh = new UITableRow(); dh.height = 36; const dt = dh.addText('СДЕЛАНО'); dt.titleFont = Font.semiboldSystemFont(12); dt.titleColor = Color.gray(); table.addRow(dh);
      for (const item of done) itemRow(item, true);
    }
    table.reload();
  }
  draw();
  if (taskId) { const n = find(data, taskId); if (n) await menu(n); }
  await table.present(true);
  await queue;
}
// выбор вида списком: сохраняется для виджетов с пустым Parameter, слово — в буфер для отдельного виджета
async function chooseView(token) {
  let data;
  try { data = (await load(token)).data; } catch (e) { const c = readCache(); if (!c) return tell('Нет связи', e.message); data = c.data; }
  const lists = alive(data, data.lists).sort((a, b) => (a.order || 0) - (b.order || 0));
  const opts = [['все', 'Все дела'], ['сводка', 'Сводка по датам'], ['сегодня', 'Сегодня'], ['срочные', 'Срочное'], ...lists.map(l => [l.name, l.name])];
  const cur = norm(readView() || 'все');
  const a = new Alert(); a.title = 'Что показывает виджет';
  a.message = 'Для виджетов, у которых поле Parameter пустое.';
  for (const [k, label] of opts) a.addAction((norm(k) === cur ? '✓ ' : '') + label);
  a.addCancelAction('Отмена');
  const ch = await a.presentSheet(); if (ch === -1) return;
  const [k, label] = opts[ch];
  Keychain.set(VIEW_KEY, k);
  Pasteboard.copy(k);
  await tell('Готово ✓', 'Виджеты с пустым Parameter теперь показывают «' + label + '». Обновятся сами за 10–15 минут.' +
    '\n\nСлово «' + k + '» скопировано. Чтобы только один виджет показывал другое: держи палец на виджете → «Изменить виджет» → Parameter → вставить.');
  await (await bigWidget(token, k, 'large')).presentLarge();
}
// стопка: по одной копии скрипта на каждый вид; выбирать их потом в строке Script настройки виджета
async function makeStack(token) {
  let data;
  try { data = (await load(token)).data; } catch (e) { const c = readCache(); if (!c) return tell('Нет связи', e.message); data = c.data; }
  const lists = alive(data, data.lists).sort((a, b) => (a.order || 0) - (b.order || 0));
  const safe = s => String(s).replace(/[\/\\:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim();
  const opts = ['Все дела', 'Сводка', 'Сегодня', 'Срочное', ...lists.map(l => safe(l.name))].filter(Boolean);
  const f = scriptsFm(), dir = f.documentsDirectory(), code = f.readString(module.filename);
  const made = [];
  for (;;) {
    const have = new Set(stackFiles().map(p => f.fileName(p, false)));
    const a = new Alert(); a.title = 'Стопка виджетов';
    a.message = 'Нажми, что добавить в стопку (✓ — уже есть, нажми ещё раз — убрать). Потом «Готово».';
    for (const o of opts) a.addAction((have.has(STACK_PREFIX + o) ? '✓ ' : '') + o);
    a.addCancelAction('Готово');
    const ch = await a.presentSheet(); if (ch === -1) break;
    const name = STACK_PREFIX + opts[ch], path = f.joinPath(dir, name + '.js');
    if (have.has(name)) { if (await sure('Убрать «' + name + '»?', 'Виджет, который её показывает, станет пустым.', 'Убрать')) f.remove(path); }
    else { f.writeString(path, code); made.push(name); }
  }
  if (made.length) await tell('Готово ✓', 'Сделано: ' + made.join(', ') + '.\n\nДальше на экране «Домой»: держи палец на пустом месте → Править → Добавить виджет → Scriptable → тот же размер. ' +
    'Нажми на новый виджет → Script → выбери «' + made[0] + '». Parameter оставь пустым. Повтори для остальных и перетащи виджеты друг на друга — сложатся в стопку, листается вверх-вниз.');
}
async function chooseLook(token) {
  const cur = readLook();
  const a = new Alert(); a.title = 'Оформление виджета'; a.message = 'Как в Блокноте: ⋮ → Оформление.';
  const tk = Object.keys(THEMES); for (const k of tk) a.addAction((cur.theme === k ? '✓ ' : '') + THEMES[k]); a.addCancelAction('Отмена');
  const t = await a.presentSheet(); if (t === -1) return;
  const b = new Alert(); b.title = 'Светлая или тёмная';
  const mk = Object.keys(LIGHTS); for (const k of mk) b.addAction((cur.mode === k ? '✓ ' : '') + LIGHTS[k]); b.addCancelAction('Отмена');
  const m = await b.presentSheet();
  Keychain.set(LOOK_KEY, JSON.stringify({ theme: tk[t], mode: m === -1 ? cur.mode : mk[m] }));
  await (await bigWidget(token, '', 'large')).presentLarge();
}

// ---------- запуск ----------
const q = args.queryParameters || {};
const param = args.widgetParameter || nameView() || readView();
if (config.runsInWidget) {
  const token = await getToken(false);
  const fam = config.widgetFamily || 'medium';
  Script.setWidget(fam.startsWith('accessory') ? await lockWidget(token, param, fam) : await bigWidget(token, param, fam));
} else if (typeof args.shortcutParameter === 'string' || (args.plainTexts && args.plainTexts.length && !config.runsInApp)) {
  // из команды iPhone: без окон, ответ — текстом в уведомление
  const raw = typeof args.shortcutParameter === 'string' ? args.shortcutParameter : args.plainTexts.join(' ');
  let out;
  try {
    const token = await getToken(false);
    if (!token) throw new Error('один раз открой скрипт «' + Script.name() + '» в Scriptable и вставь ключ');
    const p = parseSpeech(raw);
    if (!p.text) throw new Error('пустая запись');
    const s = await addNote(token, p, 'Блокнот: с экрана блокировки');
    out = 'Записал ✓ ' + s.list + (p.urgent ? ' · срочно' : '') + ': ' + s.text;
  } catch (e) { out = 'Не записалось: ' + e.message; }
  Script.setShortcutOutput(out);
} else {
  const token = await getToken(true);
  if (token) {
    if (q.say) await sayInApp(token, q.list || '');
    else if (q.add) {
      const s = await addNote(token, parseSpeech(q.add), 'Блокнот: с экрана блокировки', q.list || '');
      await tell('Записал ✓', s.list + '\n' + s.text);
    } else if (q.open || q.task) {
      try { await showApp(token, q.open || 'все', q.task || ''); }
      catch (e) { try { await showList(token, q.open || 'все', q.task || ''); } catch (e2) { await tell('Не загрузилось', e2.message); } }
    } else {
      const m = new Alert();
      m.title = 'Блокнот · виджет ' + VERSION;
      m.message = 'Ключ сохранён. Оформление: ' + THEMES[readLook().theme] + ', ' + LIGHTS[readLook().mode].toLowerCase() + '.';
      const items = [
        ['Открыть дела', () => showApp(token, 'все', '')],
        ['Что показывает виджет', () => chooseView(token)],
        ['Стопка виджетов', () => makeStack(token)],
        ['Оформление виджета', () => chooseLook(token)],
        ['Показать большой виджет', async () => (await bigWidget(token, readView(), 'large')).presentLarge()],
        ['Записать голосом', () => sayInApp(token, '')],
        ['Простой список', () => showList(token, 'все', '')],
        ['Полный Блокнот (Safari)', () => Safari.open(APP)],
        ['Ключ для Блокнота в Safari', () => keyForSafari(token)],
        ['Обновить скрипт', () => selfUpdate()],
      ];
      for (const [label] of items) m.addAction(label);
      m.addDestructiveAction('Заменить ключ'); m.addCancelAction('Готово');
      const ch = await m.present();
      if (ch >= 0 && ch < items.length) await items[ch][1]();
      if (ch === items.length) { Keychain.remove(KEY); await getToken(true); }
    }
  }
}
Script.complete();
