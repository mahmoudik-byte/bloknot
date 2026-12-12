// Блокнот · виджет для Scriptable (iPhone), версия 2 · 12.12.2026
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

const VERSION = '2.0';
const REPO = 'mahmoudik-byte/dela', FILE = 'data/bloknot.json', KEY = 'bloknot-github-token';
const APP = 'https://mahmoudik-byte.github.io/bloknot/';
const CAPTURE_SHORTCUT = 'В Блокнот';

const dyn = (l, d) => Color.dynamic(new Color(l), new Color(d));
const C = {
  bg: dyn('#f2f4f8', '#16181d'),
  text: dyn('#24272c', '#eef0f4'),
  muted: dyn('#6b7584', '#9aa6b5'),
  faint: dyn('#9aa3af', '#5f6875'),
  red: dyn('#d93636', '#ff8a8a'),
  line: dyn('#e3e7ee', '#272b33'),
  chip: dyn('#ffffff', '#22262d'),
};
// цвета и значки — те же, что у плиток Блокнота (PALETTE / WICONS)
const PALETTE = { red: '#d93636', orange: '#d97f00', yellow: '#d9a800', green: '#3f9c2a', teal: '#009985',
  blue: '#1690c9', navy: '#3654ad', purple: '#a865d6', pink: '#d9608f', gray: '#6b7882' };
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
    return { title: 'Сводка', glyph: 'calendar', tint: 'purple', url: APP + '?summary=1', items: wrap(dated), rest: wrap(undated),
      total: dated.length + undated.length, urgent: urgentCount(open), timeline: true, chips: chipsFor(lists, open) };
  }
  if (p === 'сегодня' || p === 'срочные') {
    const pick = open.filter(n => p === 'срочные' ? n.urgent : hot(n, tomorrow)).sort(hotSort);
    return { title: p === 'срочные' ? 'Срочное' : 'Сегодня', glyph: p === 'срочные' ? 'flame' : 'sun', tint: p === 'срочные' ? 'red' : 'orange',
      url: APP + '?widget=' + encodeURIComponent(p), items: wrap(pick), total: pick.length, urgent: urgentCount(pick), mixed: true };
  }
  const one = p && p !== 'все' && (lists.find(l => norm(l.name) === p) || lists.find(l => norm(l.name).startsWith(p)));
  if (one) {
    const mine = open.filter(n => n.listId === one.id);
    const first = mine.filter(n => hot(n, tomorrow)).sort(hotSort);
    const rest = summaryOrder(mine.filter(n => !hot(n, tomorrow)));
    return { title: one.name, glyph: one.glyph, tint: one.tint, url: APP + '?list=' + encodeURIComponent(one.id), listName: one.name,
      items: wrap([...first, ...rest]), total: mine.length, urgent: first.length };
  }
  // общий: дела из списков-задач + срочное/со сроком из любых списков
  const pool = open.filter(n => byId.get(n.listId).type === 'check' || n.urgent || n.remindAt);
  const first = pool.filter(n => hot(n, tomorrow)).sort(hotSort);
  const rest = pool.filter(n => !hot(n, tomorrow)).sort((a, b) => (a.remindAt || 9e15) - (b.remindAt || 9e15) || (b.createdAt || 0) - (a.createdAt || 0));
  return { title: 'Блокнот', glyph: 'checklist', tint: 'blue', url: APP, items: wrap([...first, ...rest]), total: pool.length, urgent: first.length, mixed: true,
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
  box.backgroundColor = new Color(PALETTE[tint] || PALETTE.blue);
  box.centerAlignContent();
  const sym = SFSymbol.named(SF[glyph] || 'circle.fill') || SFSymbol.named('circle.fill');
  sym.applyFont(Font.semiboldSystemFont(size * 0.55));
  const img = box.addImage(sym.image);
  img.tintColor = Color.white();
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
    const img = plus.addImage(sym.image); img.tintColor = new Color(PALETTE[v.tint] || PALETTE.blue); img.imageSize = new Size(26, 26);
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
    c.url = APP + '?list=' + encodeURIComponent(l.id);
    badge(c, l.glyph, l.tint, 16);
    c.addSpacer(5);
    txt(c, l.name, Font.semiboldSystemFont(11.5), C.text);
    c.addSpacer(4);
    txt(c, String(count), Font.boldSystemFont(11.5), count ? new Color(PALETTE[l.tint] || PALETTE.blue) : C.faint);
  }
  st.addSpacer();
}

function row(w, item, v, family) {
  const { note, list } = item;
  const today = dayStart(), late = note.remindAt && note.remindAt < Date.now();
  const r = w.addStack();
  r.centerAlignContent();
  r.url = APP + '?task=' + encodeURIComponent(note.id);
  if (family === 'small') {
    const dot = r.addStack(); dot.size = new Size(6, 6); dot.cornerRadius = 3;
    dot.backgroundColor = note.urgent || late ? C.red : new Color(PALETTE[list.tint] || PALETTE.blue);
    r.addSpacer(6);
    txt(r, note.title || note.text || 'Без названия', Font.mediumSystemFont(12.5), C.text);
    r.addSpacer();
    return;
  }
  if (v.mixed || v.timeline) badge(r, list.glyph, list.tint, 17);
  else {
    const dot = r.addStack(); dot.size = new Size(8, 8); dot.cornerRadius = 4;
    dot.borderWidth = 1.5; dot.borderColor = new Color(PALETTE[list.tint] || PALETTE.blue);
  }
  r.addSpacer(8);
  // срок — слева от названия: короткий, не обрезается; обрезается длинное название
  const label = when(note.remindAt, true);
  if (label) { txt(r, label, Font.semiboldSystemFont(11.5), late ? C.red : new Color(PALETTE.purple)); r.addSpacer(5); }
  if (note.urgent) { txt(r, '⚡', Font.systemFont(11), C.red); r.addSpacer(2); }
  txt(r, note.title || note.text || 'Без названия', Font.mediumSystemFont(13.5), C.text);
  r.addSpacer();
}

async function bigWidget(token, param, family) {
  const w = new ListWidget();
  w.backgroundColor = C.bg;
  w.setPadding(12, 14, 10, 14);
  w.refreshAfterDate = new Date(Date.now() + 10 * 60 * 1000);
  let data = null, stale = false, err = '';
  if (token) {
    try { data = (await load(token)).data; }
    catch (e) { const c = readCache(); if (c) { data = c.data; stale = true; } else err = e.message; }
  } else err = 'Открой скрипт «Блокнот» в Scriptable и вставь ключ';
  if (!data) {
    w.url = APP;
    txt(w, 'Блокнот', Font.boldRoundedSystemFont(16), C.text);
    w.addSpacer(6);
    txt(w, err, Font.systemFont(12), C.red, 4);
    return w;
  }
  const v = view(data, param);
  w.url = v.url;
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
  w.url = v ? v.url : APP;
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
      const a = new Alert(); a.title = 'Записал ✓'; a.message = s.list + '\n' + s.text; a.addAction('Ок'); await a.present();
    } else {
      const m = new Alert();
      m.title = 'Блокнот · виджет ' + VERSION;
      m.message = 'Ключ сохранён. Добавь виджет Scriptable на экран и выбери скрипт «' + Script.name() + '».';
      m.addAction('Показать большой'); m.addAction('Показать средний'); m.addAction('Сводка'); m.addAction('Записать голосом');
      m.addDestructiveAction('Заменить ключ'); m.addCancelAction('Готово');
      const ch = await m.present();
      if (ch === 0) await (await bigWidget(token, '', 'large')).presentLarge();
      if (ch === 1) await (await bigWidget(token, '', 'medium')).presentMedium();
      if (ch === 2) await (await bigWidget(token, 'сводка', 'large')).presentLarge();
      if (ch === 3) await sayInApp(token, '');
      if (ch === 4) { Keychain.remove(KEY); await getToken(true); }
    }
  }
}
Script.complete();
