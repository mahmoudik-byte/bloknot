// Блокнот · виджет для приложения Scriptable (iPhone).
// Показывает дела из Блокнота: срочные (отметка «Срочно» или срок сегодня/прошёл) — из «Дел» и отдельно из «Работы»,
// и остальные дела. Диктовка, карточки и полный список открываются в Блокноте.
// Данные — тот же файл, что синхронизирует Блокнот: github.com/mahmoudik-byte/dela → data/bloknot.json.
// Ключ GitHub хранится только в «Связке ключей» телефона (Keychain), в скрипте его нет.
// Параметр: все, срочные, несрочные, сегодня или неделя.
// Экран блокировки (11.12.2026): виджеты «в строку», «прямоугольник» и «круг»; круг — кнопка «записать голосом».
// Быстрая запись: команда iPhone передаёт текст в скрипт (args.shortcutParameter) или ссылка scriptable:///run/Блокнот?say=1.

const REPO = 'mahmoudik-byte/dela', FILE = 'data/bloknot.json', KEY = 'bloknot-github-token';
const C = {
  bg: Color.dynamic(new Color('#eef0f4'), new Color('#15171c')),
  card: Color.dynamic(new Color('#ffffff'), new Color('#22252c')),
  text: Color.dynamic(new Color('#2f3237'), new Color('#eef0f4')),
  muted: Color.dynamic(new Color('#576272'), new Color('#aab6c5')),
  red: Color.dynamic(new Color('#aa2626'), new Color('#ff979b')),
  blue: Color.dynamic(new Color('#2055a3'), new Color('#a6caff')),
  navy: Color.dynamic(new Color('#354daf'), new Color('#b5c0ff')),
  control: Color.dynamic(new Color('#48566b'), new Color('#b7c5d8')),
  chip: Color.dynamic(new Color('#e1e8f2'), new Color('#2a3647')),
  selected: Color.dynamic(new Color('#c9dcfa'), new Color('#314e77')),
};
const norm = s => String(s || '').toLowerCase().replace(/ё/g, 'е').trim();
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, '0');

async function getToken(ask) {
  if (Keychain.contains(KEY)) return Keychain.get(KEY);
  if (!ask) return null;
  const a = new Alert();
  a.title = 'Ключ GitHub';
  a.message = 'Вставь ключ доступа к репозиторию «dela» — тот же, что вставлял в Блокноте (облачко ☁️). Он сохранится только в этом телефоне.';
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
  r.headers = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' };
  if (body) r.body = JSON.stringify(body);
  const j = await r.loadJSON();
  return { status: r.response.statusCode, j };
}
async function load(token) {
  const { status, j } = await gh(token, 'GET');
  if (status !== 200 || !j.content) throw new Error(status === 401 ? 'ключ не подходит' : (j.message || 'нет доступа') + ' (' + status + ')');
  const data = JSON.parse(Data.fromBase64String(j.content.replace(/\n/g, '')).toRawString());
  return { sha: j.sha, data };
}
// поменять файл: change(data) правит данные; если файл успели поменять (Блокнот синхронизировался) — заходим заново
async function update(token, change, message) {
  for (let i = 0; i < 3; i++) {
    const { sha, data } = await load(token);
    const res = change(data); if (res === false) return false;
    data.updatedAt = Date.now();
    const content = Data.fromString(JSON.stringify(data, null, 1) + '\n').toBase64String();
    const { status, j } = await gh(token, 'PUT', { message, content, sha });
    if (status === 200 || status === 201) return true;
    if (status !== 409 && status !== 422) throw new Error(j.message || ('ошибка ' + status));
  }
  throw new Error('файл всё время меняется — попробуй ещё раз');
}

// WidgetModes is embedded from ../widget-modes.js so the copied Scriptable file works on its own.
const WidgetModes = (() => {
  const labels = { 'все': 'Все', 'срочные': 'Срочные', 'несрочные': 'Обычные', 'сегодня': 'Сегодня', 'неделя': 'Неделя' };
  const normalize = value => String(value || '').toLowerCase().replace(/ё/g, 'е').trim();
  function select(value) {
    const mode = normalize(value);
    if (mode === 'обычные') return 'несрочные';
    if (mode === 'на неделе') return 'неделя';
    return Object.prototype.hasOwnProperty.call(labels, mode) ? mode : 'все';
  }
  function presentItems(data, items) {
    const deleted = new Map();
    for (const entry of data.deleted || []) {
      deleted.set(entry.id, Math.max(deleted.get(entry.id) || 0, entry.at));
    }
    return items.filter(item => !deleted.has(item.id) || deleted.get(item.id) < (item.updatedAt || item.createdAt || 0));
  }
  function groups(data, value, date = new Date()) {
    const mode = select(value);
    const today = new Date(date); today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
    const nextMonday = new Date(today); nextMonday.setDate(today.getDate() + (8 - (today.getDay() || 7)));
    const end = mode === 'сегодня' ? tomorrow : mode === 'неделя' ? nextMonday : null;
    const urgent = note => Boolean(note.urgent || (note.remindAt && note.remindAt < +tomorrow));
    const sort = (a, b) => Number(Boolean(b.urgent)) - Number(Boolean(a.urgent)) ||
      (a.remindAt || Infinity) - (b.remindAt || Infinity) || b.createdAt - a.createdAt;
    const lists = presentItems(data, data.lists);
    const notes = presentItems(data, data.notes).filter(note => !note.done &&
      (!end || (note.remindAt >= +today && note.remindAt < +end)));
    const items = name => {
      const list = lists.find(item => normalize(item.name) === name);
      return list ? notes.filter(note => note.listId === list.id) : [];
    };
    const personal = items('дела'), work = items('работа');
    const candidates = [
      { key: 'urgent', title: 'Срочно', items: personal.filter(urgent) },
      { key: 'urgentWork', title: 'Срочно · работа', items: work.filter(urgent) },
      { key: 'other', title: 'Другие дела', items: personal.filter(note => !urgent(note)) },
      { key: 'otherWork', title: 'Другая работа', items: work.filter(note => !urgent(note)) },
    ];
    const visible = mode === 'срочные' ? candidates.slice(0, 2) : mode === 'несрочные' ? candidates.slice(2) : candidates;
    return visible.filter(group => group.items.length).map(group => ({ ...group, items: group.items.sort(sort) }));
  }
  return Object.freeze({ labels: Object.freeze(labels), normalize, select, presentItems, groups });
})();

const { labels: MODES, select: selectedMode, presentItems } = WidgetModes;
const findList = (data, name) => presentItems(data, data.lists).find(l => norm(l.name) === norm(name));
const URL_BASE = 'https://mahmoudik-byte.github.io/bloknot/';
const CAPTURE_URL = URL_BASE + '?capture=1';
const groupColors = { urgent: C.red, urgentWork: C.navy, other: C.muted, otherWork: C.blue };
const modeKeys = Object.keys(MODES);

const SAY_URL = 'scriptable:///run/' + encodeURIComponent(Script.name()) + '?say=1';

function listUrl(mode) {
  return URL_BASE + '?widget=' + encodeURIComponent(mode);
}
function label(stack, text, size, color = C.text, bold = false, lines = 1) {
  const item = stack.addText(text);
  item.font = bold ? Font.boldSystemFont(size) : Font.systemFont(size);
  item.textColor = color;
  item.lineLimit = lines;
  return item;
}
function horizontal(stack, spacing = 6) {
  const line = stack.addStack();
  line.layoutHorizontally();
  line.centerAlignContent();
  line.spacing = spacing;
  return line;
}
function link(stack, text, url, color = C.blue) {
  const target = stack.addStack();
  target.url = url;
  target.setPadding(2, 4, 2, 4);
  label(target, text, 13, color, true);
}
function pill(stack, title, id, width, active = false, spokenTitle = title) {
  const target = horizontal(stack, 0);
  target.size = new Size(width, 24);
  target.backgroundColor = active ? C.selected : C.chip;
  target.cornerRadius = 8;
  target.addSpacer();
  label(target, title, 12, C.text, true);
  target.addSpacer();
  target.setAction(spokenTitle, { id });
}
function navigation(widget, state, custom) {
  const { mode, menu } = state;
  if (!custom || !menu) {
    const top = horizontal(widget);
    link(top, 'Блокнот', URL_BASE);
    top.addSpacer();
    link(top, 'Диктовка', CAPTURE_URL, C.red);
  }
  const bar = horizontal(widget);
  link(bar, MODES[mode] + ' ↗', listUrl(mode));
  bar.addSpacer();
  if (!custom) {
    link(bar, 'Режимы', listUrl(mode));
    return;
  }
  const next = modeKeys[(modeKeys.indexOf(mode) + 1) % modeKeys.length];
  if (!menu) pill(bar, '›', 'mode:' + next, 32, false, 'Следующий режим');
  pill(bar, menu ? 'Закрыть' : 'Режимы', menu ? 'menu:close' : 'menu:open', 76);
}
function modeMenu(widget, mode) {
  for (const modes of [modeKeys.slice(0, 2), modeKeys.slice(2, 4), modeKeys.slice(4)]) {
    const line = horizontal(widget);
    for (const key of modes) {
      pill(line, MODES[key], 'mode:' + key, 102, key === mode,
        key === mode ? MODES[key] + ', выбран' : MODES[key]);
    }
    if (modes.length === 1) pill(line, 'Обновить', 'refresh', 102);
  }
}
function row(widget, note, mode, compact, custom, interactive, large) {
  const title = note.title || note.text || 'Без названия';
  const line = horizontal(widget, 7);
  if (custom) {
    const target = horizontal(line, 0);
    target.size = new Size(32, large ? 34 : 30);
    target.addSpacer();
    const ring = target.addImage(SFSymbol.named('circle').image);
    ring.imageSize = new Size(17, 17);
    ring.tintColor = C.control;
    target.addSpacer();
    target.setAction('Выполнить: ' + title, { id: 'complete:' + note.id });
  } else if (interactive) {
    line.addButton('○', { id: 'complete:' + note.id });
  }
  const details = horizontal(line, 6);
  if (!compact) details.url = listUrl(mode) + '&task=' + encodeURIComponent(note.id);
  label(details, title, compact ? 12 : 13, C.text, false, compact ? 1 : 2);
  details.addSpacer();
  if (note.remindAt && large) {
    const late = note.remindAt < Date.now();
    const when = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' }).format(note.remindAt);
    label(details, when, 10, late ? C.red : C.muted);
  }
}

// экран блокировки: iOS сам красит в один цвет, места мало — только счёт и первые дела
async function accessoryWidget(token, state, fam) {
  const widget = new ListWidget();
  widget.refreshAfterDate = new Date(Date.now() + 10 * 60 * 1000);
  let urgent = [], other = [], error = '';
  if (token) {
    try {
      for (const g of WidgetModes.groups((await load(token)).data, state.mode)) {
        (g.key.startsWith('urgent') ? urgent : other).push(...g.items);
      }
    } catch (e) { error = e.message; }
  } else error = 'открой скрипт';
  const text = (s, size, bold = false) => { const t = widget.addText(s); t.font = bold ? Font.boldSystemFont(size) : Font.systemFont(size); t.lineLimit = 1; return t; };
  if (fam === 'accessoryCircular') {
    widget.url = SAY_URL;
    widget.addAccessoryWidgetBackground = true;
    const plus = text('+', 22, true); plus.centerAlignText();
    const n = text(error ? '!' : (urgent.length ? '⚡' + urgent.length : String(other.length)), 11); n.centerAlignText();
    return widget;
  }
  widget.url = listUrl(urgent.length ? 'срочные' : state.mode);
  if (fam === 'accessoryInline') {
    text(error ? 'Блокнот: ' + error : '⚡' + urgent.length + ' · дел ' + (urgent.length + other.length), 12);
    return widget;
  }
  text(error ? 'Блокнот' : (urgent.length ? '⚡ Срочно ' + urgent.length : 'Дела ' + other.length), 13, true);
  if (error) text(error, 11);
  for (const n of [...urgent, ...other].slice(0, 2)) text('• ' + (n.title || n.text || ''), 12);
  if (!error && !urgent.length && !other.length) text('дел нет', 12);
  return widget;
}

async function buildWidget(token, state, fam, feedback = '') {
  if (String(fam).startsWith('accessory')) return accessoryWidget(token, state, fam);
  const { mode, menu } = state;
  const compact = !['medium', 'large', 'extraLarge', 'extraLargePortrait'].includes(fam);
  const large = fam !== 'medium' && !compact;
  const widget = new ListWidget();
  widget.backgroundColor = C.bg;
  widget.setPadding(9, 12, 9, 12);
  widget.url = compact ? listUrl(mode) : URL_BASE;
  widget.refreshAfterDate = new Date(Date.now() + 10 * 60 * 1000);

  const body = widget.addStack();
  body.layoutVertically();
  body.spacing = large ? 4 : 3;
  const supportsActions = !compact && Number.parseInt(Device.systemVersion(), 10) >= 17;
  const custom = supportsActions && typeof body.setAction === 'function';
  const interactive = supportsActions && typeof body.addButton === 'function';
  if (compact) label(body, MODES[mode], 17, C.text, true);
  else navigation(body, state, custom);
  if (feedback) label(body, feedback, 10, C.red);
  if (custom && menu) {
    modeMenu(body, mode);
    body.addSpacer();
    return widget;
  }
  if (!token) {
    label(body, 'Подключи Блокнот в Scriptable', 11, C.muted);
    return widget;
  }

  let groups;
  try {
    groups = WidgetModes.groups((await load(token)).data, mode);
  } catch (error) {
    label(body, 'Не загрузилось: ' + error.message, 11, C.red);
    return widget;
  }
  if (!groups.length) label(body, 'В этом режиме дел нет', 12, C.muted);
  let remaining = compact ? 3 : large ? 6 : 2;
  for (const group of groups) {
    if (!remaining) break;
    if (large) {
      if (remaining === 1) break;
      label(body, group.title, 10, groupColors[group.key], true);
      remaining--;
    }
    for (const note of group.items) {
      if (!remaining) break;
      row(body, note, mode, compact, custom, interactive, large);
      remaining--;
    }
  }
  body.addSpacer();
  if (compact) label(body, 'Открыть список ↗', 10, C.blue, true);
  return widget;
}

function readWidgetState(key, fallback) {
  if (Keychain.contains(key)) {
    try {
      const saved = JSON.parse(Keychain.get(key));
      return { mode: selectedMode(saved.mode), menu: saved.menu === true };
    } catch {
      // Recover from invalid local preferences using the widget parameter.
    }
  }
  return { mode: fallback, menu: false };
}
function updateWidgetState(state, action) {
  if (action === 'menu:open') return { ...state, menu: true };
  if (action === 'menu:close' || action === 'refresh') return { ...state, menu: false };
  const mode = action?.startsWith('mode:') && action.slice(5);
  return modeKeys.includes(mode) ? { mode, menu: false } : state;
}

// «срочно …» и «по работе …» в начале фразы
function parseSpeech(raw) {
  let text = String(raw || '').trim(), urgent = false, work = false;
  for (let i = 0; i < 2; i++) {
    let m = text.match(/^(срочн(о|ое|ая|ый)?|важно)[\s,.:!—-]*(.*)$/i); if (m && m[3]) { urgent = true; text = m[3].trim(); }
    m = text.match(/^(по работе|работа)[\s,.:!—-]+(.*)$/i); if (m && m[2]) { work = true; text = m[2].trim(); }
  }
  return { text: text.charAt(0).toUpperCase() + text.slice(1), urgent, work };
}

// «в Покупки молоко» или «Покупки: молоко» — в существующий список с таким названием
function pickList(data, p) {
  const lists = presentItems(data, data.lists).sort((a, b) => String(b.name).length - String(a.name).length);
  const t = norm(p.text);
  for (const l of lists) {
    const name = norm(l.name);
    if (!name) continue;
    for (const pre of ['в ' + name, 'во ' + name, name + ':', name + ',']) {
      if (t.startsWith(pre) && (t.length === pre.length || /[\s,.:!—-]/.test(t[pre.length]) || pre.endsWith(':') || pre.endsWith(','))) {
        const rest = p.text.slice(pre.length).replace(/^[\s,.:!—-]+/, '');
        if (rest) return { list: l, text: rest.charAt(0).toUpperCase() + rest.slice(1) };
      }
    }
  }
  return { list: findList(data, p.work ? 'Работа' : 'Дела') || findList(data, 'Дела'), text: p.text };
}
async function addNote(token, p, message) {
  let saved = null;
  await update(token, data => {
    const { list, text } = pickList(data, p);
    if (!list) throw new Error('нет списка «Дела»');
    const now = Date.now();
    data.notes.push({ id: uid(), listId: list.id, title: text, text: '', category: '', done: false, urgent: p.urgent, photos: [], createdAt: now, updatedAt: now, remindAt: null });
    saved = { list: list.name, text };
  }, message);
  return saved;
}

async function say(token) {
  while (true) {
    let raw;
    try { raw = await Dictation.start('ru-RU'); } catch (e) { return; }
    if (!raw || !raw.trim()) return;
    const p = parseSpeech(raw);
    const a = new Alert();
    a.title = (p.urgent ? '⚡ Срочно · ' : '') + (p.work ? 'Работа' : 'Дела');
    a.message = p.text;
    a.addAction('Записать'); a.addAction('Записать срочно'); a.addAction(p.work ? 'Записать в Дела' : 'Записать в Работу');
    a.addCancelAction('Отмена');
    const ch = await a.present();
    if (ch === -1) return;
    if (ch === 1) p.urgent = true;
    if (ch === 2) p.work = !p.work;
    try {
      const s = await addNote(token, p, 'Дела: из виджета');
      p.listName = s.list; p.text = s.text;
    } catch (e) { const er = new Alert(); er.title = 'Не записалось'; er.message = e.message; er.addAction('Ок'); await er.present(); return; }
    const ok = new Alert(); ok.title = 'Записал ✓'; ok.message = p.listName + (p.urgent ? ' · срочно' : '') + '\n' + p.text;
    ok.addAction('Ещё одно'); ok.addCancelAction('Готово');
    if (await ok.present() === -1) return;
  }
}

async function markDone(token, id) {
  const { data } = await load(token);
  const n = presentItems(data, data.notes).find(x => x.id === id); if (!n || n.done) return;
  const a = new Alert(); a.title = 'Выполнено?'; a.message = n.title || n.text; a.addAction('Да, сделано'); a.addCancelAction('Нет');
  if (await a.present() === -1) return;
  await update(token, d => { const x = presentItems(d, d.notes).find(y => y.id === id); if (!x || x.done) return false; x.done = true; x.updatedAt = Date.now(); }, 'Дела: выполнено из виджета');
}

const q = args.queryParameters || {};
const family = config.widgetFamily || 'large';
const defaultMode = selectedMode(args.widgetParameter);
const stateKey = 'bloknot-widget-state:' + family + ':' + defaultMode;
const previousState = readWidgetState(stateKey, defaultMode);
if (config.runsInWidget) {
  const token = await getToken(false);
  const id = args.widgetAction?.id;
  const action = typeof id === 'string' ? id : '';
  const state = updateWidgetState(previousState, action);
  if (state !== previousState) Keychain.set(stateKey, JSON.stringify(state));
  let feedback = '';
  if (token && action.startsWith('complete:')) {
    try {
      await update(token, data => {
        const task = presentItems(data, data.notes).find(note => note.id === action.slice(9));
        if (!task || task.done) return false;
        task.done = true;
        task.updatedAt = Date.now();
      }, 'Дела: выполнено из виджета');
    } catch {
      feedback = 'Не удалось отметить дело';
    }
  }
  Script.setWidget(await buildWidget(token, state, family, feedback));
} else if (typeof args.shortcutParameter === 'string' || (typeof q.add === 'string' && !config.runsInApp)) {
  // запуск из команды iPhone («Команды»): без окон, ответ — текстом обратно в команду
  const raw = typeof args.shortcutParameter === 'string' ? args.shortcutParameter : q.add;
  let out;
  try {
    const token = await getToken(false);
    if (!token) throw new Error('сначала один раз открой скрипт «' + Script.name() + '» в Scriptable и вставь ключ');
    const p = parseSpeech(raw);
    if (!p.text) throw new Error('пустая запись');
    const s = await addNote(token, p, 'Блокнот: с экрана блокировки');
    out = 'Записал ✓ ' + s.list + (p.urgent ? ' · срочно' : '') + ': ' + s.text;
  } catch (e) { out = 'Не записалось: ' + e.message; }
  Script.setShortcutOutput(out);
} else {
  const token = await getToken(true);
  if (token) {
    if (q.say) await say(token);
    else if (q.add) { const s = await addNote(token, parseSpeech(q.add), 'Блокнот: с экрана блокировки'); const a = new Alert(); a.title = 'Записал ✓'; a.message = s.list + '\n' + s.text; a.addAction('Ок'); await a.present(); }
    else if (q.done) await markDone(token, q.done);
    else await (await buildWidget(token, previousState, family)).presentLarge();
  }
}
Script.complete();
