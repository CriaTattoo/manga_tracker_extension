/**
 * statsTab.js — Controlador da Aba de Estatísticas e Ranks (v6.0.0)
 */

const StatsTab = {
  includeBookmarks: false,

  visibleHistory(data) {
    return (data.history || []).filter(row => this.includeBookmarks || row.origin !== 'checkpoint');
  },

  renderOrigins(data) {
    const box = document.getElementById('originReview');
    if (!box) return;
    const en = window.I18n.isEn();
    const scope = new Set(data.history || []);
    const rows = ReadingOrigin.reviewRows(StorageManager.getData()).filter(r => scope.has(r.item));
    const wasOpen = box.querySelector('details')?.open;
    box.replaceChildren();
    if (!rows.length) return;
    const add = (parent, tag, text) => {
      const el = document.createElement(tag);
      if (text) el.textContent = text;
      parent.append(el);
      return el;
    };
    const count = XpCalculator.checkpointCount(data);
    if (count) {
      const label = add(box, 'label');
      const toggle = add(label, 'input');
      toggle.type = 'checkbox';
      toggle.checked = this.includeBookmarks;
      toggle.onchange = () => {
        this.includeBookmarks = toggle.checked;
        this.loadStats();
      };
      label.append((en ? ' Include prior chapters in totals and top manga' : ' Incluir capítulos dos pontos de parada no total e no ranking de obras') + ' (+' + count + ')');
      add(box, 'p', en ? 'Bookmarks never earn reading XP or affect dated activity.' :
        'Pontos de parada não geram XP de leitura nem entram nas leituras por dia ou semana.');
    }
    const pending = rows.filter(r => !r.item.origin);
    const details = add(box, 'details');
    details.open = !!wasOpen;
    const summary = add(details, 'summary', pending.length
      ? (en ? '⚠ Days above 50 chapters · Review sessions' : '⚠ Dias com mais de 50 capítulos · Revisar registros') + ' (' + pending.length + ')'
      : (en ? 'Review saved choices' : 'Rever escolhas salvas'));
    if (pending.length) summary.className = 'pending';
    add(details, 'p', en ? 'Did you read these chapters that day or was this your place before Manga Tracker?'
      : 'Você leu esses capítulos nesse dia ou já estava nesse ponto antes de usar o Manga Tracker?');
    const list = add(details, 'section');
    for (const {item, time, total, count} of [...pending, ...rows.filter(r => r.item.origin)]) {
      const line = add(list, 'article');
      const date = new Date(time).toLocaleDateString(window.I18n.getLocale());
      const day = item.origin ? '' : ' (' + total + (en ? ' that day)' : ' no dia)');
      const last = item.lastChapter ?? item.chapter ?? '—';
      add(line, 'span', date + day + ' · ' + item.title + ' · Cap. ' + last + ' (' + count + ')');
      for (const [value, text] of [['read', en ? 'Read that day' : 'Li nesse dia'], ['checkpoint', en ? 'Bookmark' : 'Ponto de parada']]) {
        const selected = value === item.origin;
        const btn = add(line, 'button', (selected ? '✓ ' : '') + text);
        btn.className = selected ? 'btn btn-mark-read' : 'btn btn-secondary';
        btn.disabled = selected;
        btn.onclick = async () => {
          const live = StorageManager.getData();
          if (!live.history.includes(item)) return this.loadStats();
          btn.disabled = true;
          const previous = { origin: item.origin, originAt: item.originAt };
          Object.assign(item, { origin: value, originAt: Date.now() });
          if (!await StorageManager.saveData()) {
            Object.assign(item, previous);
            this.manager.showNotification(en ? 'Save failed' : 'Não foi possível salvar', true);
          }
          await this.manager.refreshCurrentTab();
        };
      }
    }
  },

  selectedMangaId: '',

  openManga(id) {
    this.selectedMangaId = String(id);
    this.manager.switchTab('stats');
    document.getElementById('statsTab')?.scrollIntoView({ block: 'start' });
  },

  filteredData() {
    const data = StorageManager.getData();
    if (!this.selectedMangaId) return data;
    const library = data.mangas || [];
    const manga = library.find(m => String(m.id) === this.selectedMangaId);
    if (!manga) {
      this.selectedMangaId = '';
      return data;
    }
    const ids = new Set(library.map(m => String(m.id)));
    const key = item => String(item.title || '').trim().toLowerCase();
    const title = key(manga);
    const unique = title && library.filter(m => key(m) === title).length === 1;
    const history = (data.history || []).filter(item =>
      ids.has(String(item.mangaId)) ? String(item.mangaId) === this.selectedMangaId
        : unique && key(item) === title
    );
    // Daily archive totals cannot be attributed to a single manga.
    return { ...data, mangas: [manga], history, sites: manga.sites || [], xpArchive: [] };
  },

  renderFilter() {
    const select = document.getElementById('statsMangaFilter');
    if (!select) return;
    const en = window.I18n.isEn();
    document.getElementById('statsMangaLabel').textContent = en ? 'Manga' : 'Mang\u00e1';
    const library = [...(StorageManager.getData().mangas || [])];
    library.sort((a,b) => a.title.localeCompare(b.title, window.I18n.getLocale(), { numeric: true }));
    select.replaceChildren(new Option(en ? 'All manga' : 'Todos os mang\u00e1s', ''),
      ...library.map(m => new Option(m.title, m.id)));
    select.value = this.selectedMangaId;
  },

  init(manager) {
    this.manager = manager;
    this.bindEvents();
  },

  chartRows(data) {
    return data.settings?.hideChartBookmarks === false
      ? [...(data.history || []), ...(data.xpArchive || [])]
      : XpCalculator.scoringHistory(data);
  },

  syncChartControls() {
    const hidden = StorageManager.getData().settings?.hideChartBookmarks !== false;
    for (const id of ['chartHideBookmarks', 'settingsHideBookmarks']) {
      const input = document.getElementById(id);
      if (input) input.checked = hidden;
    }
  },

  bindEvents() {
    for (const id of ['chartHideBookmarks', 'settingsHideBookmarks']) {
      document.getElementById(id)?.addEventListener('change', async event => {
        const saved = await StorageManager.updateSettings({ hideChartBookmarks: event.target.checked });
        this.syncChartControls();
        if (!saved) this.manager.showNotification(window.I18n.isEn() ? 'Save failed' : 'Não foi possível salvar', true);
        if (this.manager.currentTab === 'stats') await this.loadStats();
      });
    }
    document.getElementById('statsMangaFilter')?.addEventListener('change', event => {
      this.selectedMangaId = event.target.value;
      this.loadStats();
    });
    const exportStatsCardBtn = document.getElementById('exportStatsCardBtn');
    const statsCardModal = document.getElementById('statsCardModal');
    const generateCardBtn = document.getElementById('generateCardBtn');
    const cancelCardBtn = document.getElementById('cancelCardBtn');
    const viewPatentesBtn = document.getElementById('viewPatentesBtn');
    const patentesModal = document.getElementById('patentesModal');
    const closePatentesModalBtn = document.getElementById('closePatentesModalBtn');
    const exportStatsCsvBtn = document.getElementById('exportStatsCsvBtn');
    const exportStatsMdBtn = document.getElementById('exportStatsMdBtn');

    exportStatsCardBtn?.addEventListener('click', async () => {
      const cardNicknameInput = document.getElementById('cardNicknameInput');
      if (cardNicknameInput) {
        const result = await chrome.storage.local.get(['readerNickname']);
        cardNicknameInput.value = result.readerNickname || StorageManager.getData().settings.nickname || '';
      }
      this.manager.openModal(statsCardModal);
    });

    generateCardBtn?.addEventListener('click', async () => {
      const cardNicknameInput = document.getElementById('cardNicknameInput');
      const nickname = cardNicknameInput?.value.trim() || 'Leitor';
      await StorageManager.setNickname(nickname);
      this.manager.closeModal(statsCardModal);
      await CardGenerator.generateCard(nickname, (msg, isErr) => this.manager.showNotification(msg, isErr), this.filteredData(), this.includeBookmarks);
    });

    cancelCardBtn?.addEventListener('click', () => this.manager.closeModal(statsCardModal));

    viewPatentesBtn?.addEventListener('click', () => {
      this.manager.renderPatentesList();
      this.manager.openModal(patentesModal);
    });

    closePatentesModalBtn?.addEventListener('click', () => this.manager.closeModal(patentesModal));

    exportStatsCsvBtn?.addEventListener('click', () => this.exportHistoryCSV());
    exportStatsMdBtn?.addEventListener('click', async () => {
      const mdContent = StorageManager.exportToMarkdown(this.filteredData(), this.includeBookmarks);
      const fileName = await this.manager.getExportFileName('MangaTracker', 'md');
      this.manager.downloadFile(mdContent, fileName, 'text/markdown');
      const t = typeof window.t === 'function' ? window.t : (k => k);
      this.manager.showNotification(t('notify_export_md_success') || 'Exportação para Markdown (.md) concluída com sucesso!');
    });

    const weeklyChartCanvas = document.getElementById('weeklyChart');
    if (weeklyChartCanvas) {
      ChartRenderer.setupListeners(
        weeklyChartCanvas,
        () => this.chartHistory || [],
        ({ start, end }, rows) => this.openReadingDay(rows, start, end)
      );
    }
  },

  async loadStats() {
    const data = this.filteredData();
    this.renderFilter();
    this.renderOrigins(data);
    const history = XpCalculator.scoringHistory(data);
    const mangas = data.mangas || [];
    const sites = data.sites || [];

    const stats = XpCalculator.getGlobalStats(history, mangas, sites);
    this.renderXpStatement(stats, data);
    this.syncChartControls();
    this.chartHistory = this.chartRows(data);
    ChartRenderer.invalidateHistoryCache(this.chartHistory);

    const totalMangasStat = document.getElementById('totalMangasStat');
    const readsTodayStat = document.getElementById('readsTodayStat');
    const readsThisWeekStat = document.getElementById('readsThisWeekStat');
    const totalReadsStat = document.getElementById('totalReadsStat');
    const totalXpStat = document.getElementById('totalXpStat');
    const readingTimeStat = document.getElementById('readingTimeStat');

    if (totalMangasStat) totalMangasStat.textContent = stats.totalMangas;
    if (readsTodayStat) readsTodayStat.textContent = stats.readsToday;
    if (readsThisWeekStat) readsThisWeekStat.textContent = stats.readsThisWeek;
    if (totalReadsStat) totalReadsStat.textContent = stats.totalReadings + (this.includeBookmarks ? XpCalculator.checkpointCount(data) : 0);

    if (readingTimeStat) {
      const mins = stats.totalReadingMinutes || 0;
      if (mins >= 60) {
        const h = Math.floor(mins / 60);
        const m = mins % 60;
        readingTimeStat.textContent = `${h}h ${m}m`;
      } else {
        readingTimeStat.textContent = `${mins}m`;
      }
    }

    if (totalXpStat) {
      totalXpStat.innerHTML = `
        <span>${stats.totalXP}</span> <span style="font-size: 13px; color: var(--primary-violet); font-weight: normal; margin-left: 2px;">XP</span>
        <div style="font-size: 12px; color: var(--primary-cyan); font-weight: 700; margin-top: 4px; display: flex; align-items: center; justify-content: center; gap: 6px;">
          <img src="icons/patentes_icons/${stats.rank.icon}" style="width: 16px; height: 16px; filter: drop-shadow(0 0 6px rgba(0, 210, 255, 0.6));" />
          ${stats.rank.patente}
        </div>
      `;
    }

    // Top 10 Mangás
    this.renderTopMangas(this.visibleHistory(data));

    // Histórico de XP Semanal (Accordion)
    this.renderWeeklyXpAccordion(history, mangas);

    // Renderizar gráfico Canvas com animação garantida
    const weeklyChartCanvas = document.getElementById('weeklyChart');
    if (weeklyChartCanvas) {
      delete weeklyChartCanvas.dataset.animPercent;
      requestAnimationFrame(() => {
        ChartRenderer.renderWeeklyReadsChart(
          weeklyChartCanvas,
          this.chartHistory
        );
      });
    }
  },

  renderTopMangas(history) {
    const topMangasList = document.getElementById('topMangasList');
    if (!topMangasList) return;

    const mangaCounts = {};
    const nowTime = Date.now();
    history.forEach(item => {
      if (item && item.title) {
        const timestamp = XpCalculator.getReadTimestamp(item);
        if (!Number.isFinite(timestamp) || timestamp > nowTime) return;
        const count = XpCalculator.getChapterCount(item);
        mangaCounts[item.title] = (mangaCounts[item.title] || 0) + count;
      }
    });

    const sortedMangas = Object.entries(mangaCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);

    topMangasList.textContent = '';

    if (sortedMangas.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = typeof window.t === 'function' ? window.t('empty_history_found') : 'Nenhuma leitura registrada ainda.';
      topMangasList.appendChild(empty);
      return;
    }

    const maxCount = sortedMangas[0][1];
    const isEn = typeof window.I18n !== 'undefined' && window.I18n.isEn();

    sortedMangas.forEach(([title, count], idx) => {
      const item = document.createElement('div');
      item.className = 'podium-item';

      const rankBadge = document.createElement('span');
      rankBadge.className = `podium-rank-badge podium-rank-${idx + 1}`;
      if (idx === 0) rankBadge.textContent = '🥇';
      else if (idx === 1) rankBadge.textContent = '🥈';
      else if (idx === 2) rankBadge.textContent = '🥉';
      else rankBadge.textContent = `${idx + 1}º`;

      const infoDiv = document.createElement('div');
      infoDiv.className = 'podium-info';

      const headerDiv = document.createElement('div');
      headerDiv.className = 'podium-title-row';

      const titleSpan = document.createElement('span');
      titleSpan.className = 'podium-manga-title';
      titleSpan.textContent = title;

      const countSpan = document.createElement('span');
      countSpan.className = 'podium-manga-count';
      countSpan.textContent = isEn ? `${count} ch.` : `${count} cap.`;

      headerDiv.append(titleSpan, countSpan);

      const barBg = document.createElement('div');
      barBg.className = 'podium-bar-track';

      const barFill = document.createElement('div');
      barFill.className = 'podium-bar-fill';
      const percentage = (count / maxCount) * 100;
      barFill.style.width = `${percentage}%`;

      barBg.appendChild(barFill);
      infoDiv.append(headerDiv, barBg);
      item.append(rankBadge, infoDiv);
      topMangasList.appendChild(item);
    });
  },

  renderXpStatement(stats, data) {
    const en = window.I18n.isEn();
    const format = new Intl.NumberFormat(window.I18n.getLocale()).format;
    const rows = document.getElementById('xpStatementRows');
    rows.replaceChildren();
    document.getElementById('xpStatementTitle').textContent = en ? 'XP breakdown' : 'Demonstrativo de XP';
    document.getElementById('xpStatementTotal').textContent = format(stats.totalXP) + ' XP';
    const labels = en
      ? ['This week', 'Last week', '2 weeks ago', '3 weeks ago', '4 weeks ago', '5+ weeks ago']
      : ['Esta semana', 'Semana passada', 'Há 2 semanas', 'Há 3 semanas', 'Há 4 semanas', 'Há 5 semanas ou mais'];
    const group = (title, total, names, values) => {
      const section = document.createElement('section');
      const addRow = (tag, ...cells) => {
        const row = document.createElement(tag);
        for (const text of cells) {
          const cell = document.createElement('span');
          cell.textContent = text;
          row.append(cell);
        }
        section.append(row);
      };
      addRow('h4', title, format(total) + ' XP');
      values.forEach(({ count, rate, xp }, i) =>
        addRow('div', names[i], format(count) + ' × ' + rate, format(xp) + ' XP'));
      rows.append(section);
    };
    group(en ? 'Chapters' : 'Capítulos', stats.readXP, labels, stats.bands);
    group(en ? 'Library bonus' : 'Bônus da biblioteca', stats.libraryXP,
      en ? ['Read', 'Plan to read'] : ['Lido', 'Vou ler'], stats.bonuses);
    const notes = [en
      ? 'Each Monday, chapters lose 1 XP down to a minimum of 3 XP. Library bonuses depend on current status.'
      : 'A cada segunda-feira, o valor por capítulo diminui 1 XP até chegar a 3 XP. O bônus depende do status atual de cada obra.'];
    const unlisted = (data.history || []).reduce((sum, item) => {
      const time = XpCalculator.getReadTimestamp(item);
      if (item.origin === 'checkpoint' || item.isBatch || !Number.isFinite(time) || time > Date.now()) return sum;
      return sum + XpCalculator.getChapterCount(item) - XpCalculator.chapterLabels(item).length;
    }, 0);
    if (unlisted) notes.push(en
      ? `Reads without a separate chapter number included in the total: ${format(unlisted)}.`
      : `Leituras já incluídas no total sem número de capítulo individual na lista: ${format(unlisted)}.`);
    const archived = XpCalculator.getReadingCounts(data.xpArchive || []).totalCount;
    if (archived) notes.push(en
      ? `Archived chapters included in the total: ${format(archived)}.`
      : `Capítulos arquivados pelo limite de histórico já incluídos no total: ${format(archived)}.`);
    document.getElementById('xpStatementNote').textContent = notes.join(' ');
  },

  readingDays(rows, start, end = start) {
    const from = new Date(start).setHours(0, 0, 0, 0);
    const until = new Date(end).setHours(23, 59, 59, 999);
    const days = new Map();
    for (const row of rows) {
      const time = XpCalculator.getReadTimestamp(row);
      if (!Number.isFinite(time) || time < from || time > until || time > Date.now()) continue;
      const key = new Date(time).setHours(0, 0, 0, 0);
      if (!days.has(key)) days.set(key, { date: new Date(key), count: 0, entries: [] });
      const day = days.get(key);
      const count = XpCalculator.getChapterCount(row);
      day.count += count;
      day.entries.push({ row, time, count });
    }
    return [...days.values()].sort((a,b) => b.date - a.date);
  },

  openReadingDay(rows, start, end = start) {
    const days = this.readingDays(rows, start, end);
    const en = window.I18n.isEn();
    const locale = window.I18n.getLocale();
    const dialog = document.createElement('dialog');
    dialog.id = 'readingDay';
    dialog.setAttribute('aria-labelledby', 'readingDayTitle');
    const add = (parent, tag, text) => {
      const node = document.createElement(tag);
      if (text) node.textContent = text;
      parent.append(node);
      return node;
    };
    const header = add(dialog, 'header');
    add(header, 'h2', en ? 'Daily reading' : 'Leituras do dia').id = 'readingDayTitle';
    const close = add(header, 'button', '×');
    close.type = 'button';
    close.setAttribute('aria-label', en ? 'Close' : 'Fechar');
    close.onclick = () => dialog.close();
    const format = d => d.toLocaleDateString(locale, { dateStyle: 'full' });
    const unit = en ? ' ch.' : ' cap.';
    const dateLabel = day => format(day.date) + ' · ' + day.count + unit;
    let select;
    if (days.length > 1) {
      select = add(dialog, 'select');
      select.className = 'select-pill';
      select.setAttribute('aria-label', en ? 'Reading date' : 'Dia de leitura');
      days.forEach((day, i) => select.add(new Option(dateLabel(day), i)));
    } else {
      const range = start.toLocaleDateString(locale) + ' – ' + end.toLocaleDateString(locale);
      add(dialog, 'strong', days.length ? dateLabel(days[0]) : (+start === +end ? format(start) : range));
    }
    const list = add(dialog, 'section');
    const show = day => {
      list.replaceChildren();
      if (!day) {
        add(list, 'p', en ? 'No readings in this period.' : 'Nenhuma leitura nesse período.');
        return;
      }
      for (const { row, time, count } of day.entries.slice().sort((a,b) => b.time - a.time)) {
        const card = add(list, 'article');
        add(card, 'b', row.title || (en ? 'Archived readings' : 'Leituras arquivadas'));
        add(card, 'strong', count + unit);
        const labels = XpCalculator.chapterLabels(row);
        const details = [];
        if (row.origin === 'checkpoint') details.push(en ? 'Bookmark' : 'Ponto de parada');
        if (labels.length) {
          const chapters = row.isBatch ? labels.join('–') : labels.join(', ');
          details.push((en ? 'Ch. ' : 'Cap. ') + chapters);
        }
        if (!labels.length || (!row.isBatch && count > labels.length))
          details.push(en ? 'Some chapter numbers unavailable' : 'Numeração incompleta no histórico');
        if (row.title) details.push(new Date(time).toLocaleTimeString(locale, {hour:'2-digit',minute:'2-digit'}));
        add(card, 'p', details.join(' · '));
      }
      list.scrollTop = 0;
    };
    if (select) select.onchange = () => show(days[select.selectedIndex]);
    show(days[0]);
    dialog.onclose = () => dialog.remove();
    dialog.onclick = event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    };
    document.body.append(dialog);
    dialog.showModal();
  },

  renderWeeklyXpAccordion(history, mangas) {
    const weeklyXpList = document.getElementById('weeklyXpList');
    if (!weeklyXpList) return;

    const continuousWeeks = XpCalculator.getContinuousWeeks(history);

    weeklyXpList.textContent = '';

    if (continuousWeeks.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = typeof window.t === 'function' ? window.t('empty_history_found') : 'Nenhuma leitura registrada ainda.';
      weeklyXpList.appendChild(empty);
      return;
    }

    const locale = typeof window.I18n !== 'undefined' ? window.I18n.getLocale() : 'pt-BR';
    const isEn = typeof window.I18n !== 'undefined' && window.I18n.isEn();

    continuousWeeks.forEach((w, idx) => {
      const item = document.createElement('div');
      // Abre os 2 primeiros por padrão
      item.className = `weekly-item-card ${idx < 2 ? 'open' : ''}`;

      const header = document.createElement('div');
      header.className = 'weekly-item-header';

      const dateRangeStr = `${w.start.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' })} — ${w.end.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' })}`;

      const titleSpan = document.createElement('span');
      titleSpan.className = 'weekly-item-title';
      titleSpan.innerHTML = `<span style="color: var(--primary-cyan); margin-right: 6px;">🗓️</span> ${dateRangeStr}`;

      const summaryDiv = document.createElement('div');
      summaryDiv.style.cssText = 'display: flex; align-items: center; gap: 10px;';

      const countBadge = document.createElement('span');
      countBadge.className = 'weekly-count-badge';
      const rate = XpCalculator.rates[Math.min(idx, XpCalculator.rates.length - 1)];
      countBadge.textContent = `${w.count} ${isEn ? 'ch.' : 'cap.'} · ${w.count * rate} XP`;

      const chevron = document.createElement('span');
      chevron.className = 'weekly-chevron-icon';
      chevron.textContent = '▼';

      summaryDiv.append(countBadge, chevron);
      header.append(titleSpan, summaryDiv);

      const content = document.createElement('div');
      content.className = 'weekly-item-content';

      const daysTable = document.createElement('div');
      daysTable.className = 'weekly-heatmap-grid';

      const dayNames = isEn 
        ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
        : ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

      const dayKeys = [1, 2, 3, 4, 5, 6, 0];

      dayKeys.forEach((key, dayIdx) => {
        const dayCount = w.days[key] || 0;
        const dayCell = document.createElement('button');
        dayCell.type = 'button';
        const date = new Date(w.start);
        date.setDate(date.getDate() + dayIdx);
        dayCell.title = (isEn ? 'View readings · ' : 'Ver leituras · ') + date.toLocaleDateString(locale);
        dayCell.setAttribute('aria-label', dayCell.title + ' · ' + dayCount);
        dayCell.addEventListener('click', () => this.openReadingDay(history, date));
        dayCell.className = `weekly-heatmap-cell ${dayCount > 0 ? 'active' : ''}`;

        const nameSpan = document.createElement('span');
        nameSpan.className = 'heatmap-day-label';
        nameSpan.textContent = dayNames[dayIdx];

        const valSpan = document.createElement('span');
        valSpan.className = 'heatmap-day-val';
        valSpan.textContent = dayCount;

        dayCell.append(nameSpan, valSpan);
        daysTable.appendChild(dayCell);
      });

      content.appendChild(daysTable);
      item.append(header, content);

      header.addEventListener('click', () => {
        const isOpen = item.classList.contains('open');
        item.classList.toggle('open', !isOpen);
      });

      weeklyXpList.appendChild(item);
    });
  },

  renderPatentesList() {
    this.manager.renderPatentesList();
  },

  async exportHistoryCSV() {
    const data = this.filteredData();
    const history = this.visibleHistory(data);
    const locale = typeof window.I18n !== 'undefined' ? window.I18n.getLocale() : 'pt-BR';

    let csv = '\uFEFFTítulo,Capítulo,Data de Registro,URL,Tipo,Quantidade\n';
    history.forEach(item => {
      const title = `"${(item.title || '').replace(/"/g, '""')}"`;
      const ch = `"${(item.chapter || '').toString().replace(/"/g, '""')}"`;
      const date = item.readAt ? new Date(item.readAt).toLocaleString(locale) : '';
      const url = `"${(item.url || '').replace(/"/g, '""')}"`;
      csv += `${title},${ch},${date},${url},${item.origin === 'checkpoint' ? 'Ponto de parada' : 'Leitura'},${XpCalculator.getChapterCount(item)}\n`;
    });

    const fileName = await this.manager.getExportFileName('MangaTracker', 'csv');
    this.manager.downloadFile(csv, fileName, 'text/csv;charset=utf-8;');
    this.manager.showNotification('Histórico exportado em CSV com sucesso!');
  }
};

if (typeof window !== 'undefined') {
  window.StatsTab = StatsTab;
}
