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
      historyCard.style.flexDirection = 'column';
      historyCard.style.alignItems = 'stretch';
      historyCard.style.gap = '8px';

      const mainRow = document.createElement('div');
      mainRow.style.cssText = 'display: flex; justify-content: space-between; align-items: center; width: 100%; gap: 16px; flex-wrap: wrap;';

      // Lado Esquerdo: Título e Capítulo JUNTOS + Data abaixo
      const leftDiv = document.createElement('div');
      leftDiv.className = 'history-left-group';

      const titleRow = document.createElement('div');
      titleRow.className = 'history-title-row';
      titleRow.style.cssText = 'display: flex; align-items: center; gap: 8px; flex-wrap: wrap;';

      const mangaTitle = document.createElement('h3');
      mangaTitle.className = 'history-manga-title';
      mangaTitle.textContent = item.title;

      const isMarathon = (item.chaptersCount && item.chaptersCount > 1) ||
                         (item.firstChapter && item.lastChapter && String(item.firstChapter) !== String(item.lastChapter));

      const chapterPill = document.createElement('span');
      chapterPill.className = 'history-chapter-pill';

      if (item.origin === 'checkpoint') {
        chapterPill.textContent = (window.I18n.isEn() ? 'Bookmark · Ch. ' : 'Ponto de parada · Cap. ') + (item.lastChapter ?? item.chapter);
        chapterPill.style.color = '#ffd766';
        titleRow.append(mangaTitle, chapterPill);
      } else if (isMarathon) {
        let sortedCaps = [];
        if (Array.isArray(item.chapters) && item.chapters.length > 0) {
          sortedCaps = [...item.chapters].sort((a, b) => {
            const numA = parseFloat(a);
            const numB = parseFloat(b);
            if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
            return String(a).localeCompare(String(b), undefined, { numeric: true });
          });
        } else if (item.firstChapter && item.lastChapter) {
          const numA = parseFloat(item.firstChapter);
          const numB = parseFloat(item.lastChapter);
          if (!isNaN(numA) && !isNaN(numB) && numA > numB) {
            sortedCaps = [item.lastChapter, item.firstChapter];
          } else {
            sortedCaps = [item.firstChapter, item.lastChapter];
          }
        }

        const fromCap = sortedCaps.length > 0 ? sortedCaps[0] : (item.firstChapter || item.chapter);
        const toCap = sortedCaps.length > 0 ? sortedCaps[sortedCaps.length - 1] : (item.lastChapter || item.chapter);
        const totalCount = XpCalculator.getChapterCount(item);

        chapterPill.textContent = `Cap. ${fromCap} ~ ${toCap} (${totalCount} caps)`;
        chapterPill.style.background = 'linear-gradient(135deg, rgba(0, 210, 255, 0.2), rgba(157, 80, 187, 0.3))';
        chapterPill.style.border = '1px solid rgba(0, 210, 255, 0.4)';
        chapterPill.style.color = '#00d2ff';
        chapterPill.style.fontWeight = '700';

        const badgeTag = document.createElement('span');
        badgeTag.className = 'rank-badge-pill';
        badgeTag.style.cssText = 'font-size: 10.5px; padding: 2px 7px; background: rgba(255, 107, 107, 0.15); border: 1px solid rgba(255, 107, 107, 0.35); color: #ff6b6b; font-weight: 700;';
        badgeTag.textContent = item.isBatch ? '📦 Lote' : '🚀 Maratona';
        titleRow.append(mangaTitle, chapterPill, badgeTag);
      } else {
        chapterPill.textContent = `Cap. ${item.chapter}`;
        titleRow.append(mangaTitle, chapterPill);
      }

      const dateP = document.createElement('p');
      dateP.className = 'history-date';
      dateP.textContent = this.manager.formatSessionDate(item);

      leftDiv.append(titleRow, dateP);

      // Lado Direito: Botões de Ação
      const rightDiv = document.createElement('div');
      rightDiv.className = 'history-actions-group';
      rightDiv.style.cssText = 'display: flex; align-items: center; gap: 8px;';

      // Botão de Detalhes / Acordeão se for maratona
      let drawer = null;
      if (isMarathon) {
        let sortedCaps = [];
        if (Array.isArray(item.chapters) && item.chapters.length > 0) {
          sortedCaps = [...item.chapters].sort((a, b) => {
            const numA = parseFloat(a);
            const numB = parseFloat(b);
            if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
            return String(a).localeCompare(String(b), undefined, { numeric: true });
          });
        } else if (item.firstChapter && item.lastChapter) {
          const numA = parseFloat(item.firstChapter);
          const numB = parseFloat(item.lastChapter);
          if (!isNaN(numA) && !isNaN(numB) && numA > numB) {
            sortedCaps = [item.lastChapter, item.firstChapter];
          } else {
            sortedCaps = [item.firstChapter, item.lastChapter];
          }
        }

        const fromCap = sortedCaps.length > 0 ? sortedCaps[0] : (item.firstChapter || item.chapter);
        const toCap = sortedCaps.length > 0 ? sortedCaps[sortedCaps.length - 1] : (item.lastChapter || item.chapter);
        const totalCount = XpCalculator.getChapterCount(item);
        const durText = item.durationMinutes ? `${item.durationMinutes} minutos` : 'Instantâneo (Marcação em lote)';

        const toggleDetailsBtn = document.createElement('button');
        toggleDetailsBtn.className = 'btn btn-secondary';
        toggleDetailsBtn.style.cssText = 'font-size: 11px; padding: 6px 10px; display: flex; align-items: center; gap: 4px;';
        toggleDetailsBtn.textContent = '📑 Detalhes ▼';

        drawer = document.createElement('div');
        drawer.style.cssText = 'display: none; width: 100%; margin-top: 6px; padding: 10px 14px; background: rgba(0,0,0,0.25); border-radius: 8px; border: 1px solid rgba(255,255,255,0.06); font-size: 12px; color: var(--text-dim);';
        
        const detailsRow = document.createElement('div');
        detailsRow.style.cssText = 'display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 6px;';
        const appendDetail = (label, value) => {
          const detail = document.createElement('span');
          const labelElement = document.createElement('strong');
          labelElement.textContent = `${label}:`;
          detail.append(labelElement, document.createTextNode(` ${value}`));
          detailsRow.appendChild(detail);
        };
        appendDetail('Capítulo Inicial', `Cap. ${fromCap}`);
        appendDetail('Último Capítulo', `Cap. ${toCap}`);
        appendDetail('Total de Capítulos', totalCount);
        appendDetail('Duração da Sessão', durText);
        drawer.appendChild(detailsRow);

        if (sortedCaps.length > 0 && sortedCaps.length <= 100) {
          const chaptersRow = document.createElement('div');
          chaptersRow.style.cssText = 'display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px;';
          sortedCaps.forEach(chapter => {
            const chapterTag = document.createElement('span');
            chapterTag.style.cssText = 'background: rgba(255,255,255,0.08); padding: 2px 6px; border-radius: 4px; font-size: 11px;';
            chapterTag.textContent = `Cap. ${chapter}`;
            chaptersRow.appendChild(chapterTag);
          });
          drawer.appendChild(chaptersRow);
        }

        toggleDetailsBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const isOpen = drawer.style.display === 'block';
          drawer.style.display = isOpen ? 'none' : 'block';
          toggleDetailsBtn.textContent = isOpen ? '📑 Detalhes ▼' : '📑 Ocultar ▲';
        });

        rightDiv.appendChild(toggleDetailsBtn);
      }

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

      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'btn btn-icon';
      deleteBtn.title = t('action_delete') || 'Excluir registro do histórico';
      deleteBtn.textContent = '🗑️';
      deleteBtn.style.cssText = 'background: rgba(245, 101, 101, 0.15); border: 1px solid rgba(245, 101, 101, 0.3); color: #f56565; padding: 7px 11px; border-radius: 8px; cursor: pointer; transition: all 0.2s ease;';

      deleteBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const labelText = isMarathon ? `Sessão de "${item.title} (Cap. ${item.firstChapter || item.chapter} ~ ${item.lastChapter || item.chapter})"` : `"${item.title} - Cap. ${item.chapter}"`;
        const confirmMsg = t('confirm_delete_history_item') || `Deseja remover ${labelText} do histórico?`;
        if (confirm(confirmMsg)) {
          await StorageManager.removeHistoryItem(item.id);
          this.manager.showNotification(t('notify_history_item_deleted') || 'Registro removido do histórico!');
          await this.loadHistory();
        }
      });
      rightDiv.appendChild(deleteBtn);

      mainRow.append(leftDiv, rightDiv);
      historyCard.appendChild(mainRow);
      if (drawer) {
        historyCard.appendChild(drawer);
      }

      historyList.appendChild(historyCard);
    });
  }
};

if (typeof window !== 'undefined') {
  window.HistoryTab = HistoryTab;
}
