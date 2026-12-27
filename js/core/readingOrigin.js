// Shared by the popup, the reader and the statistics pane.
var ReadingOrigin = {
  tier(data, manga, chapter) {
    const n = Number(String(chapter).replace(',', '.'));
    if (!(n >= 15 && n <= 5000) || parseFloat(manga?.lastChapterRead) > 0) return 0;
    const title = manga?.title?.trim().toLowerCase();
    if (data.history?.some(row =>
      (manga?.id != null && String(row.mangaId) === String(manga.id)) ||
      (title && row.title?.trim().toLowerCase() === title))) return 0;
    return n >= 50 ? 50 : n >= 30 ? 30 : 15;
  },

  async ask(manga, chapter, tier, en) {
    if (this.open) return null;
    const headlines = en
      ? { 15: 'Getting lost in the story?', 30: 'What a reading streak!', 50: 'Now that’s a marathon!' }
      : { 15: 'A história te prendeu?', 30: 'Que foco na leitura!', 50: 'Que maratona impressionante!' };
    const host = document.createElement('div');
    const root = host.attachShadow({ mode: 'closed' });
    const dialog = document.createElement('dialog');
    dialog.setAttribute('aria-labelledby', 'heading');
    const style = document.createElement('style');
    style.textContent = `
      dialog {width:min(370px,90vw);max-height:90vh;box-sizing:border-box;padding:22px;
        background:#101623;color:#f2f6ff;font:15px/1.45 system-ui;text-align:left;
        border:1px solid #197895;border-radius:20px;overflow-wrap:anywhere}
      dialog::backdrop {background:#020610c9}
      strong {color:#4de3ff;font-size:13px} h2 {font-size:21px;margin:8px 0}
      p {margin:8px 0 16px;color:#c3d0e4}
      button {display:block;width:100%;border:1px solid #40516d;background:#202c42;
        color:white;padding:10px;border-radius:12px;margin-top:9px;font:600 14px system-ui;cursor:pointer}
      button:hover,button:focus-visible {outline:2px solid #5be6ff}
      button:first-of-type {background:#51dcfa;color:#071422}
      button:last-child {background:none;border:none;color:#c3d0e4}
      small {display:block;font-weight:400;margin-top:3px}`;
    root.append(style, dialog);
    function add(tag, text) {
      const el = document.createElement(tag);
      el.textContent = text;
      dialog.append(el);
      return el;
    }
    add('strong', manga.title + (en ? ' · Ch. ' : ' · Cap. ') + chapter);
    add('h2', headlines[tier]).id = 'heading';
    add('p', en ? 'Did you read from chapter 1 today, or were you already here before using Manga Tracker?'
      : 'Você leu desde o capítulo 1 hoje ou já estava aqui antes de usar o Manga Tracker?');
    function choice(value, text, hint) {
      const button = add('button', text);
      if (hint) {
        const small = document.createElement('small');
        small.textContent = hint;
        button.append(small);
      }
      button.onclick = () => dialog.close(value);
      return button;
    }
    choice('read', (en ? 'Mark as read · 1–' : 'Marcar como lidos · 1–') + chapter,
      en ? 'Counts toward today’s reads and XP' : 'Conta nas leituras de hoje e gera XP');
    choice('checkpoint', en ? 'Just save my place' : 'Só salvar onde parei',
      en ? 'Optional in totals, no reading XP' : 'Opcional nos totais, sem XP de leitura');
    choice('', en ? 'Cancel' : 'Cancelar').autofocus = true;
    this.open = true;
    document.body.append(host);
    try {
      const closed = new Promise(resolve => dialog.onclose = () => resolve(dialog.returnValue || null));
      dialog.showModal();
      return await closed;
    } finally {
      host.remove();
      this.open = false;
    }
  },

  record(data, manga, chapter, url, origin) {
    const now = new Date().toISOString();
    const last = String(chapter).replace(',', '.');
    Object.assign(manga, { lastChapterRead: last, lastChapterUrl: url, lastReadAt: now });
    if (!manga.status || manga.status === 'vou ler') manga.status = 'lendo';
    data.history ??= [];
    data.history.unshift({
      id: Date.now() + '_first_' + Math.random().toString(36).slice(2), mangaId: manga.id, title: manga.title, url,
      firstChapter: '1', lastChapter: last, chapter: last, chaptersCount: Math.ceil(Number(last)),
      readAt: now, endedAt: now, durationMinutes: 0, isBatch: true, origin
    });
    const limit = data.settings?.historyLimit || '5000';
    if (limit !== 'unlimited') XpCalculator.limitHistory(data, Number(limit));
  },

  // Review each session independently. A day may contain both real reads and an old bookmark.
  reviewRows(data) {
    const totals = new Map();
    const rows = [];
    for (const item of data.history || []) {
      const time = XpCalculator.getReadTimestamp(item);
      if (!Number.isFinite(time) || time > Date.now()) continue;
      const day = XpCalculator.toLocalDateKey(new Date(time));
      const count = XpCalculator.getChapterCount(item);
      if (item.origin !== 'checkpoint') totals.set(day, (totals.get(day) || 0) + count);
      rows.push({ item, day, count, time });
    }
    return rows.filter(r => r.item.origin || totals.get(r.day) > 50)
      .map(r => ({ ...r, total: totals.get(r.day) }));
  }
};
