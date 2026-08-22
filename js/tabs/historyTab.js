/**
 * historyTab.js — Controlador da Aba de Histórico de Leitura (v6.0.0)
 */

const HistoryTab = {
  init(manager) {
    this.manager = manager;
    this.bindEvents();
  },

  bindEvents() {
    const historyPeriodFilter = document.getElementById('historyPeriodFilter');
    const historyStartDateFilter = document.getElementById('historyStartDateFilter');
    const historyEndDateFilter = document.getElementById('historyEndDateFilter');
    const clearHistoryFiltersBtn = document.getElementById('clearHistoryFiltersBtn');

    historyPeriodFilter?.addEventListener('change', () => {
      const isCustom = historyPeriodFilter.value === 'custom';
      const dateRangeGroup = document.getElementById('historyDateRangeGroup');
      if (dateRangeGroup) dateRangeGroup.style.display = isCustom ? 'flex' : 'none';
      this.manager.currentPages.history = 1;
      this.loadHistory();
    });

    historyStartDateFilter?.addEventListener('change', () => {
      this.manager.currentPages.history = 1;
      this.loadHistory();
    });

    historyEndDateFilter?.addEventListener('change', () => {
      this.manager.currentPages.history = 1;
      this.loadHistory();
    });

    clearHistoryFiltersBtn?.addEventListener('click', () => {
      if (historyPeriodFilter) historyPeriodFilter.value = 'all';
      if (historyStartDateFilter) historyStartDateFilter.value = '';
      if (historyEndDateFilter) historyEndDateFilter.value = '';
      const dateRangeGroup = document.getElementById('historyDateRangeGroup');
      if (dateRangeGroup) dateRangeGroup.style.display = 'none';
      this.manager.currentPages.history = 1;
      this.loadHistory();
    });
  },

  async loadHistory() {
    const data = StorageManager.getData();
    let history = data.history || [];
    const historyPeriodFilter = document.getElementById('historyPeriodFilter');
    const filter = historyPeriodFilter ? historyPeriodFilter.value : 'all';

    if (filter !== 'all') {
      const now = new Date();
      let startDate, endDate;

      if (filter === 'custom') {
        const startEl = document.getElementById('historyStartDateFilter');
        const endEl = document.getElementById('historyEndDateFilter');
        startDate = startEl?.value ? new Date(startEl.value) : null;
        endDate = endEl?.value ? new Date(endEl.value) : null;
      } else if (filter === 'today') {
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
      } else if (filter === 'week') {
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        endDate = now;
      } else if (filter === 'month') {
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        endDate = now;
      }

      if (startDate || endDate) {
        history = history.filter(item => {
          if (!item.readAt) return false;
          const readDate = new Date(item.readAt);
          if (startDate && readDate < startDate) return false;
          if (endDate && readDate > endDate) return false;
          return true;
        });
      }
    }

    const historyList = document.getElementById('historyList');
    if (!historyList) return;

    const paginatedHistory = this.manager.getPaginatedSlice('history', history);

    if (paginatedHistory.length === 0) {
      historyList.textContent = '';
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = typeof window.t === 'function' ? window.t('empty_history_found') : 'Nenhuma leitura registrada ainda.';
      historyList.appendChild(empty);
      return;
    }

    historyList.textContent = '';
    const t = typeof window.t === 'function' ? window.t : (k => k);

    paginatedHistory.forEach(item => {
      const historyCard = document.createElement('div');
      historyCard.className = 'history-timeline-card';

      // Lado Esquerdo: Título e Capítulo JUNTOS + Data abaixo
      const leftDiv = document.createElement('div');
      leftDiv.className = 'history-left-group';

      const titleRow = document.createElement('div');
      titleRow.className = 'history-title-row';

      const mangaTitle = document.createElement('h3');
      mangaTitle.className = 'history-manga-title';
      mangaTitle.textContent = item.title;

      const chapterPill = document.createElement('span');
      chapterPill.className = 'history-chapter-pill';
      chapterPill.textContent = `Cap. ${item.chapter}`;

      titleRow.append(mangaTitle, chapterPill);

      const dateP = document.createElement('p');
      dateP.className = 'history-date';
      dateP.textContent = `${this.manager.formatRelativeDate(item.readAt)} (${this.manager.formatDate(item.readAt)})`;

      leftDiv.append(titleRow, dateP);

      // Lado Direito: Botão de Ação
      const rightDiv = document.createElement('div');
      rightDiv.className = 'history-actions-group';

      const openBtn = document.createElement('button');
      openBtn.className = 'btn btn-secondary';
      openBtn.textContent = '📖 ' + (t('card_btn_open') || 'Abrir');

      if (item.url && item.url.includes('manual-reading.invalid')) {
        openBtn.style.opacity = '0.4';
        openBtn.style.cursor = 'not-allowed';
        openBtn.title = t('notify_manual_reading_no_link') || 'Leitura Manual (Sem Link)';
      } else {
        openBtn.addEventListener('click', () => {
          if (!SiteAdapters.isSafeUrl(item.url)) {
            this.manager.showNotification('URL inválida ou insegura: ' + item.url, true);
            return;
          }
          window.open(item.url, '_blank', 'noopener');
        });
      }

      rightDiv.appendChild(openBtn);
      historyCard.append(leftDiv, rightDiv);
      historyList.appendChild(historyCard);
    });
  }
};

if (typeof window !== 'undefined') {
  window.HistoryTab = HistoryTab;
}
