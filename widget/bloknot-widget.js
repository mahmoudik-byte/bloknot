// Блокнот · виджет для Scriptable (iPhone), версия 2.1 · 12.12.2026
// Оформление как в Блокноте: Цветные плитки, Наклейки, Дудл, Стекло; светлая/тёмная (меню скрипта → «Оформление»).
// Нажатия открывают сам скрипт в Scriptable: список с галочками, «⋯» — срочно/изменить/удалить.
// Данные — тот же файл, что синхронизирует Блокнот: github.com/mahmoudik-byte/dela → data/bloknot.json.
// Ключ GitHub — только в «Связке ключей» телефона (Keychain), в скрипте его нет.
//
// Параметр виджета (поле Parameter):
//   пусто / все   — общий список: срочное и сроки сверху, у каждого дела значок списка
//   сводка        — дела со сроками по порядку дат (просроченные красным)
//   сегодня       — срок сегодня или просрочено, плюс срочные
//   срочные       — только срочные
//   <название>    — один список, например: Работа, Покупки
// Несколько виджетов с разными параметрами кладутся стопкой и листаются вверх-вниз.
//
// Запись без окон: команда iPhone «В Блокнот» передаёт текст в этот скрипт (args.shortcutParameter).
// «Работа: текст», «в Работу текст», «срочно …», «по работе …» — выбор списка и срочности.

const VERSION = '2.1';
const REPO = 'mahmoudik-byte/dela', FILE = 'data/bloknot.json', KEY = 'bloknot-github-token';
const APP = 'https://mahmoudik-byte.github.io/bloknot/';
const CAPTURE_SHORTCUT = 'В Блокнот';

// цвета списков — те же, что у плиток Блокнота (PALETTE: светлый, насыщенный)
const PAL = { red: ['#ff6b6b', '#d93636'], orange: ['#ffa94d', '#d97f00'], yellow: ['#ffd43b', '#d9a800'], green: ['#69db7c', '#3f9c2a'],
  teal: ['#38d9a9', '#009985'], blue: ['#4dabf7', '#1690c9'], navy: ['#748ffc', '#3654ad'], purple: ['#cc8bf5', '#a865d6'],
  pink: ['#f78fb8', '#d9608f'], gray: ['#a3aeb8', '#6b7882'] };
const PALETTE = Object.fromEntries(Object.entries(PAL).map(([k, v]) => [k, v[1]]));
const THEMES = { solid: 'Цветные плитки', sticker: 'Наклейки', doodle: 'Дудл', glass: 'Стекло' };
const LIGHTS = { auto: 'Как на телефоне', light: 'Светлая', dark: 'Тёмная' };
const LOOK_KEY = 'bloknot-widget-look';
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
  if (theme === 'solid') C = {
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
    .sort((a, b) => Number(b.count > 0) - Number(a.count > 0)).slice(0, 3);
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
    plus.url = 'shortcuts://run-shortcut?name=' + encodeURIComponent(CAPTURE_SHORTCUT);
    const sym = SFSymbol.named('plus.circle.fill'); sym.applyFont(Font.semiboldSystemFont(24));
    const img = plus.addImage(sym.image); img.tintColor = C.accent; img.imageSize = new Size(26, 26);
  }
}
function plural(n) {
  const a = n % 10, b = n % 100;
  return a === 1 && b !== 11 ? 'дело' : a >= 2 && a <= 4 && (b < 10 || b >= 20) ? 'дела' : 'дел';
}

function chips(w, list) {
  const st = w.addStack();
  st.spacing = 6;
  for (const { list: l, count } of list) {
    const c = st.addStack();
    c.centerAlignContent();
    c.backgroundColor = C.chip; c.cornerRadius = 10; c.setPadding(5, 6, 5, 8);
    c.url = openUrl(l.name);
    badge(c, l.glyph, l.tint, 16);
    c.addSpacer(5);
    txt(c, l.name, Font.semiboldSystemFont(11.5), C.text);
    c.addSpacer(4);
    txt(c, String(count), Font.boldSystemFont(11.5), count ? (C.theme === 'solid' ? C.text : new Color(PALETTE[l.tint] || PALETTE.blue)) : C.faint);
  }
  st.addSpacer();
}

function row(w, item, v, family) {
  const { note, list } = item;
  const today = dayStart(), late = note.remindAt && note.remindAt < Date.now();
  const r = w.addStack();
  r.centerAlignContent();
  r.url = RUN + '?task=' + encodeURIComponent(note.id) + '&open=' + encodeURIComponent(v.key);
  if (family === 'small') {
    const dot = r.addStack(); dot.size = new Size(6, 6); dot.cornerRadius = 3;
    dot.backgroundColor = note.urgent || late ? C.red : (C.theme === 'solid' ? C.text : new Color(PALETTE[list.tint] || PALETTE.blue));
    r.addSpacer(6);
    txt(r, note.title || note.text || 'Без названия', Font.mediumSystemFont(12.5), C.text);
    r.addSpacer();
    return;
  }
  if (v.mixed || v.timeline) badge(r, list.glyph, list.tint, 17);
  else {
    const dot = r.addStack(); dot.size = new Size(8, 8); dot.cornerRadius = 4;
    dot.borderWidth = 1.5; dot.borderColor = C.theme === 'solid' ? C.text : new Color(PALETTE[list.tint] || PALETTE.blue);
  }
  r.addSpacer(8);
  // срок — слева от названия: короткий, не обрезается; обрезается длинное название
  const label = when(note.remindAt, true);
  if (label) { txt(r, label, Font.semiboldSystemFont(11.5), late ? C.red : C.date); r.addSpacer(5); }
  if (note.urgent) { txt(r, '⚡', Font.systemFont(11), C.red); r.addSpacer(2); }
  txt(r, note.title || note.text || 'Без названия', Font.mediumSystemFont(13.5), C.text);
  r.addSpacer();
}

async function bigWidget(token, param, family) {
  const w = new ListWidget();
  look('blue'); paint(w);
  w.setPadding(12, 14, 10, 14);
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
  header(w, v, family, stale);
  let max = family === 'small' ? 4 : family === 'medium' ? 4 : 11;
  w.addSpacer(family === 'small' ? 7 : 9);
  if (family === 'large' && v.chips && v.chips.length) { chips(w, v.chips); w.addSpacer(10); max -= 2; }
  const gap = family === 'small' ? 4 : family === 'large' ? 6.5 : 5;
  if (!v.items.length && !(v.rest && v.rest.length)) txt(w, v.timeline ? 'Дел нет' : 'Всё сделано ✓', Font.mediumSystemFont(13), C.muted);
  if (!v.items.length && v.timeline && v.rest && v.rest.length) { txt(w, 'Дел со сроком нет', Font.mediumSystemFont(12), C.muted); w.addSpacer(gap); max--; }
  let shown = 0;
  for (const item of v.items.slice(0, max)) { row(w, item, v, family); w.addSpacer(gap); shown++; }
  if (v.timeline && v.rest && v.rest.length && shown < max - 1) {
    w.addSpacer(2);
    txt(w, 'БЕЗ СРОКА', Font.semiboldSystemFont(9.5), C.faint);
    w.addSpacer(gap);
    for (const item of v.rest.slice(0, max - shown - 1)) { row(w, item, v, family); w.addSpacer(gap); shown++; }
  }
  w.addSpacer();
  const all = v.items.length + (v.timeline && v.rest ? v.rest.length : 0);
  if (all > shown) txt(w, 'ещё ' + (all - shown) + ' →', Font.semiboldSystemFont(10.5), C.muted);
  return w;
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
    w.url = 'shortcuts://run-shortcut?name=' + encodeURIComponent(CAPTURE_SHORTCUT);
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

// ---------- окно в Scriptable: список с галочками ----------
async function tell(title, message) { const a = new Alert(); a.title = title; a.message = message || ''; a.addAction('Ок'); await a.present(); }
async function sure(title, message, yes) {
  const a = new Alert(); a.title = title; a.message = message; a.addCancelAction('Отмена'); a.addDestructiveAction(yes);
  return (await a.present()) === 0;
}
function doneFor(data, v) {
  const lists = alive(data, data.lists), byId = new Map(lists.map(l => [l.id, l]));
  const one = v.listName && lists.find(l => l.name === v.listName);
  return alive(data, data.notes).filter(n => n.done && byId.has(n.listId) && (one ? n.listId === one.id : byId.get(n.listId).type === 'check'))
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 8).map(note => ({ note, list: byId.get(note.listId) }));
}
async function showApp(token, param, taskId) {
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
const param = args.widgetParameter || '';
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
      try { await showApp(token, q.open || 'все', q.task || ''); } catch (e) { await tell('Не загрузилось', e.message); }
    } else {
      const m = new Alert();
      m.title = 'Блокнот · виджет ' + VERSION;
      m.message = 'Ключ сохранён. Оформление: ' + THEMES[readLook().theme] + ', ' + LIGHTS[readLook().mode].toLowerCase() + '.';
      m.addAction('Открыть дела'); m.addAction('Оформление виджета'); m.addAction('Показать большой виджет'); m.addAction('Записать голосом');
      m.addDestructiveAction('Заменить ключ'); m.addCancelAction('Готово');
      const ch = await m.present();
      if (ch === 0) await showApp(token, 'все', '');
      if (ch === 1) await chooseLook(token);
      if (ch === 2) await (await bigWidget(token, '', 'large')).presentLarge();
      if (ch === 3) await sayInApp(token, '');
      if (ch === 4) { Keychain.remove(KEY); await getToken(true); }
    }
  }
}
Script.complete();
