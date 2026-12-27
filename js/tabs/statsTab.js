/**
 * statsTab.js — Controlador da Aba de Estatísticas e Ranks (v6.0.0)
 */

const StatsTab = {
  init(manager) {
    this.manager = manager;
    this.bindEvents();
  },

  bindEvents() {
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
        cardNicknameInput.value = result.readerNickname || '';
      }
      this.manager.openModal(statsCardModal);
    });

    generateCardBtn?.addEventListener('click', async () => {
      const cardNicknameInput = document.getElementById('cardNicknameInput');
      const nickname = cardNicknameInput?.value.trim() || 'Leitor';
      await chrome.storage.local.set({ readerNickname: nickname });
      this.manager.closeModal(statsCardModal);
      await CardGenerator.generateCard(nickname, (msg, isErr) => this.manager.showNotification(msg, isErr));
    });

    cancelCardBtn?.addEventListener('click', () => this.manager.closeModal(statsCardModal));

    viewPatentesBtn?.addEventListener('click', () => {
      this.manager.renderPatentesList();
      this.manager.openModal(patentesModal);
    });

    closePatentesModalBtn?.addEventListener('click', () => this.manager.closeModal(patentesModal));

    exportStatsCsvBtn?.addEventListener('click', () => this.exportHistoryCSV());
    exportStatsMdBtn?.addEventListener('click', async () => {
      const mdContent = StorageManager.exportToMarkdown();
      const fileName = await this.manager.getExportFileName('MangaTracker', 'md');
      this.manager.downloadFile(mdContent, fileName, 'text/markdown');
      const t = typeof window.t === 'function' ? window.t : (k => k);
      this.manager.showNotification(t('notify_export_md_success') || 'Exportação para Markdown (.md) concluída com sucesso!');
    });

    const weeklyChartCanvas = document.getElementById('weeklyChart');
    if (weeklyChartCanvas) {
      ChartRenderer.setupListeners(
        weeklyChartCanvas,
        () => XpCalculator.scoringHistory(StorageManager.getData())
      );
    }
  },

  async loadStats() {
    const data = StorageManager.getData();
    const history = XpCalculator.scoringHistory(data);
    const mangas = data.mangas || [];
    const sites = data.sites || [];

    const stats = XpCalculator.getGlobalStats(history, mangas, sites);
    this.renderXpStatement(stats, data);
    ChartRenderer.invalidateHistoryCache(history);

    const totalMangasStat = document.getElementById('totalMangasStat');
    const readsTodayStat = document.getElementById('readsTodayStat');
    const readsThisWeekStat = document.getElementById('readsThisWeekStat');
    const totalReadsStat = document.getElementById('totalReadsStat');
    const totalXpStat = document.getElementById('totalXpStat');
    const readingTimeStat = document.getElementById('readingTimeStat');

    if (totalMangasStat) totalMangasStat.textContent = stats.totalMangas;
    if (readsTodayStat) readsTodayStat.textContent = stats.readsToday;
    if (readsThisWeekStat) readsThisWeekStat.textContent = stats.readsThisWeek;
    if (totalReadsStat) totalReadsStat.textContent = stats.totalReadings;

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
    this.renderTopMangas(data.history || []);

    // Histórico de XP Semanal (Accordion)
    this.renderWeeklyXpAccordion(history, mangas);

    // Renderizar gráfico Canvas com animação garantida
    const weeklyChartCanvas = document.getElementById('weeklyChart');
    if (weeklyChartCanvas) {
      delete weeklyChartCanvas.dataset.animPercent;
      requestAnimationFrame(() => {
        ChartRenderer.renderWeeklyReadsChart(
          weeklyChartCanvas,
          history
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
      if (item.isBatch || !Number.isFinite(time) || time > Date.now()) return sum;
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
        const dayCell = document.createElement('div');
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
    const data = StorageManager.getData();
    const history = data.history || [];
    const locale = typeof window.I18n !== 'undefined' ? window.I18n.getLocale() : 'pt-BR';

    let csv = '\uFEFFTítulo,Capítulo,Data de Leitura,URL\n';
    history.forEach(item => {
      const title = `"${(item.title || '').replace(/"/g, '""')}"`;
      const ch = `"${(item.chapter || '').toString().replace(/"/g, '""')}"`;
      const date = item.readAt ? new Date(item.readAt).toLocaleString(locale) : '';
      const url = `"${(item.url || '').replace(/"/g, '""')}"`;
      csv += `${title},${ch},${date},${url}\n`;
    });

    const fileName = await this.manager.getExportFileName('MangaTracker', 'csv');
    this.manager.downloadFile(csv, fileName, 'text/csv;charset=utf-8;');
    this.manager.showNotification('Histórico exportado em CSV com sucesso!');
  }
};

if (typeof window !== 'undefined') {
  window.StatsTab = StatsTab;
}
