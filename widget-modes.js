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
