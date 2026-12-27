/**
 * mangasTab.js — Controlador da Aba de Mangás (v6.0.0)
 */

const MangasTab = {
  editingMangaId: null,

  init(manager) {
    this.manager = manager;
    this.bindEvents();
  },

  bindEvents() {
    const searchInput = document.getElementById('searchMangaInput');
    const statusFilter = document.getElementById('statusFilter');
    const ratingFilter = document.getElementById('ratingFilter');
    const periodFilter = document.getElementById('periodFilter');
    const startDateFilter = document.getElementById('startDateFilter');
    const endDateFilter = document.getElementById('endDateFilter');
    const clearFiltersBtn = document.getElementById('clearFiltersBtn');
    const mangasSortBy = document.getElementById('mangasSortBy');
    const mangasSortOrder = document.getElementById('mangasSortOrder');
    const addMangaBtn = document.getElementById('addMangaBtn');
    const addMangaModal = document.getElementById('addMangaModal');
    const addMangaSitesContainer = document.getElementById('addMangaSitesContainer');
    const addMangaAddSiteRowBtn = document.getElementById('addMangaAddSiteRowBtn');
    const saveMangaBtn = document.getElementById('saveMangaBtn');
    const cancelMangaBtn = document.getElementById('cancelMangaBtn');

    const editTitleModal = document.getElementById('editTitleModal');
    const editMangaSitesContainer = document.getElementById('editMangaSitesContainer');
    const editMangaAddSiteRowBtn = document.getElementById('editMangaAddSiteRowBtn');
    const saveTitleBtn = document.getElementById('saveTitleBtn');
    const cancelTitleBtn = document.getElementById('cancelTitleBtn');

    searchInput?.addEventListener('input', () => this.filterMangas());
    statusFilter?.addEventListener('change', () => this.filterMangas());
    ratingFilter?.addEventListener('change', () => this.filterMangas());

    periodFilter?.addEventListener('change', () => {
      const isCustom = periodFilter.value === 'custom';
      const dateRangeGroup = document.getElementById('dateRangeGroup');
      if (dateRangeGroup) dateRangeGroup.style.display = isCustom ? 'flex' : 'none';
      this.filterMangas();
    });

    startDateFilter?.addEventListener('change', () => this.filterMangas());
    endDateFilter?.addEventListener('change', () => this.filterMangas());

    clearFiltersBtn?.addEventListener('click', () => {
      if (statusFilter) statusFilter.value = 'all';
      if (ratingFilter) ratingFilter.value = 'all';
      if (periodFilter) periodFilter.value = 'all';
      if (startDateFilter) startDateFilter.value = '';
      if (endDateFilter) endDateFilter.value = '';
      const dateRangeGroup = document.getElementById('dateRangeGroup');
      if (dateRangeGroup) dateRangeGroup.style.display = 'none';
      this.filterMangas();
    });

    mangasSortBy?.addEventListener('change', () => this.handleSortChange());
    mangasSortOrder?.addEventListener('change', () => this.handleSortChange());

    addMangaBtn?.addEventListener('click', () => {
      if (addMangaSitesContainer) {
        addMangaSitesContainer.innerHTML = '';
        addMangaSitesContainer.appendChild(this.createSiteRow('', '', true, 'addMangaPrimary'));
      }
      this.manager.openModal(addMangaModal);
    });

    addMangaAddSiteRowBtn?.addEventListener('click', () => {
      if (addMangaSitesContainer) {
        addMangaSitesContainer.appendChild(this.createSiteRow('', '', false, 'addMangaPrimary'));
      }
    });

    editMangaAddSiteRowBtn?.addEventListener('click', () => {
      if (editMangaSitesContainer) {
        const hasRows = editMangaSitesContainer.children.length > 0;
        editMangaSitesContainer.appendChild(this.createSiteRow('', '', !hasRows, 'editMangaPrimary'));
      }
    });

    saveMangaBtn?.addEventListener('click', () => this.saveNewManga());
    cancelMangaBtn?.addEventListener('click', () => this.manager.closeModal(addMangaModal));

    saveTitleBtn?.addEventListener('click', () => this.saveEditedManga());
    cancelTitleBtn?.addEventListener('click', () => this.manager.closeModal(editTitleModal));
  },

  getRatingWeight(rating) {
    const map = { 'BRABISSIMO': 6, 'brabo': 5, 'brabin': 4, 'fraco': 3, 'fraquinho': 2, 'fracassado': 1 };
    return map[rating] || 0;
  },

  getStatusWeight(status) {
    const map = { 'lido': 4, 'lendo': 3, 'vou ler': 2, 'dropei': 1 };
    return map[status] || 0;
  },

  getMangaReadCount(manga, history) {
    if (!manga || !Array.isArray(history)) return 0;
    const mangaId = manga.id === null || manga.id === undefined ? '' : String(manga.id);
    const mangaTitle = String(manga.title || '').trim().toLowerCase();
    const nowTime = Date.now();
    return history.reduce((total, entry) => {
      if (!entry) return total;
      const timestamp = XpCalculator.getReadTimestamp(entry);
      if (!Number.isFinite(timestamp) || timestamp > nowTime) return total;
      const entryId = entry.mangaId === null || entry.mangaId === undefined ? '' : String(entry.mangaId);
      const sameId = mangaId && entryId && entryId === mangaId;
      const sameTitleFallback = (!mangaId || !entryId) && mangaTitle && String(entry.title || '').trim().toLowerCase() === mangaTitle;
      return total + (sameId || sameTitleFallback ? XpCalculator.getChapterCount(entry) : 0);
    }, 0);
  },

  buildReadCountIndexes(history) {
    const countsById = new Map();
    const countsByLegacyTitle = new Map();
    const countsByTitle = new Map();
    const nowTime = Date.now();

    (Array.isArray(history) ? history : []).forEach(entry => {
      if (!entry) return;
      const timestamp = XpCalculator.getReadTimestamp(entry);
      if (!Number.isFinite(timestamp) || timestamp > nowTime) return;
      const title = String(entry.title || '').trim().toLowerCase();
      if (title) countsByTitle.set(title, (countsByTitle.get(title) || 0) + XpCalculator.getChapterCount(entry));
      if (entry.mangaId !== null && entry.mangaId !== undefined && String(entry.mangaId) !== '') {
        const id = String(entry.mangaId);
        countsById.set(id, (countsById.get(id) || 0) + XpCalculator.getChapterCount(entry));
      } else if (entry.title) {
        countsByLegacyTitle.set(title, (countsByLegacyTitle.get(title) || 0) + XpCalculator.getChapterCount(entry));
      }
    });

    return { countsById, countsByLegacyTitle, countsByTitle };
  },

  sortMangas(mangas, history) {
    const data = StorageManager.getData();
    const settings = data.settings || {};
    const by = settings.mangaSortBy || 'readCount';
    const order = settings.mangaSortOrder || 'desc';
    const factor = order === 'asc' ? 1 : -1;
    const readCounts = by === 'readCount' ? this.buildReadCountIndexes(history) : null;
    const getReadCount = manga => {
      const id = manga.id === null || manga.id === undefined ? '' : String(manga.id);
      const title = String(manga.title || '').trim().toLowerCase();
      return id
        ? (readCounts.countsById.get(id) || 0) + (readCounts.countsByLegacyTitle.get(title) || 0)
        : (readCounts.countsByTitle.get(title) || 0);
    };

    return [...mangas].sort((a, b) => {
      let valueA = 0;
      let valueB = 0;

      if (by === 'readCount') {
        valueA = getReadCount(a);
        valueB = getReadCount(b);
      } else if (by === 'date') {
        valueA = new Date(a.lastReadAt || a.addedAt || 0).getTime() || 0;
        valueB = new Date(b.lastReadAt || b.addedAt || 0).getTime() || 0;
      } else if (by === 'status') {
        valueA = this.getStatusWeight(a.status || 'lendo');
        valueB = this.getStatusWeight(b.status || 'lendo');
      } else if (by === 'rating') {
        valueA = this.getRatingWeight(a.rating || '');
        valueB = this.getRatingWeight(b.rating || '');
      }

      if (valueA === valueB) {
        return (a.title || '').localeCompare(b.title || '', 'pt-BR') * factor;
      }
      return (valueA - valueB) * factor;
    });
  },

  async loadMangas(filterText = '') {
    const data = StorageManager.getData();
    let mangas = data.mangas || [];
    const history = (data.history || []).filter(row => row.origin !== 'checkpoint');

    if (filterText) {
      mangas = mangas.filter(m => m.title.toLowerCase().includes(filterText.toLowerCase()));
    }

    const statusFilter = document.getElementById('statusFilter');
    if (statusFilter && statusFilter.value !== 'all') {
      mangas = mangas.filter(m => (m.status || 'lendo') === statusFilter.value);
    }

    const ratingFilter = document.getElementById('ratingFilter');
    if (ratingFilter && ratingFilter.value !== 'all') {
      mangas = mangas.filter(m => (m.rating || '') === ratingFilter.value);
    }

    const periodFilter = document.getElementById('periodFilter');
    if (periodFilter && periodFilter.value !== 'all') {
      const now = new Date();
      let startDate, endDate;

      if (periodFilter.value === 'custom') {
        const startEl = document.getElementById('startDateFilter');
        const endEl = document.getElementById('endDateFilter');
        startDate = startEl?.value ? new Date(startEl.value) : null;
        endDate = endEl?.value ? new Date(endEl.value) : null;
      } else if (periodFilter.value === 'today') {
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
      } else if (periodFilter.value === 'week') {
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        endDate = now;
      } else if (periodFilter.value === 'month') {
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        endDate = now;
      }

      if (startDate || endDate) {
        mangas = mangas.filter(manga => {
          if (!manga.lastReadAt) return false;
          const readDate = new Date(manga.lastReadAt);
          if (startDate && readDate < startDate) return false;
          if (endDate && readDate > endDate) return false;
          return true;
        });
      }
    }

    mangas = this.sortMangas(mangas, history);

    // Atualizar sumário de contadores
    const mangasSummary = document.getElementById('mangasSummary');
    if (mangasSummary) {
      let cLendo = 0, cLido = 0, cVouLer = 0, cDropado = 0;
      mangas.forEach(m => {
        const s = m.status || 'lendo';
        if (s === 'lendo') cLendo++;
        else if (s === 'lido') cLido++;
        else if (s === 'vou ler') cVouLer++;
        else if (s === 'dropei') cDropado++;
      });
      const t = typeof window.t === 'function' ? window.t : (k => k);
      mangasSummary.innerHTML = `
        <div class="summary-chip">${t('status_summary_total') || 'Total'}: <strong>${mangas.length}</strong></div>
        <div class="summary-chip">${t('status_summary_reading') || 'Lendo'}: <strong style="color: #4ade80;">${cLendo}</strong></div>
        <div class="summary-chip">${t('status_summary_read') || 'Lidos'}: <strong style="color: #60a5fa;">${cLido}</strong></div>
        <div class="summary-chip">${t('status_summary_want_to_read') || 'Vou Ler'}: <strong style="color: #facc15;">${cVouLer}</strong></div>
        <div class="summary-chip">${t('status_summary_dropped') || 'Dropados'}: <strong style="color: #f87171;">${cDropado}</strong></div>
      `;
    }

    const mangasList = document.getElementById('mangasList');
    if (!mangasList) return;

    const paginatedMangas = this.manager.getPaginatedSlice('mangas', mangas);

    if (paginatedMangas.length === 0) {
      mangasList.textContent = '';
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = typeof window.t === 'function' ? window.t('empty_mangas_found') : 'Nenhum mangá encontrado.';
      mangasList.appendChild(empty);
      return;
    }

    mangasList.textContent = '';
    const t = typeof window.t === 'function' ? window.t : (k => k);

    paginatedMangas.forEach(manga => {
      const mangaCard = document.createElement('div');
      mangaCard.className = 'manga-bento-card';
      mangaCard.dataset.id = manga.id;
      mangaCard.tabIndex = 0;
      mangaCard.title = (window.I18n.isEn() ? 'View stats - ' : 'Ver estat\u00edsticas - ') + manga.title;
      mangaCard.addEventListener('click', event => {
        if (!event.target.closest('a, button, input, select, textarea')) StatsTab.openManga(manga.id);
      });
      mangaCard.addEventListener('keydown', event => {
        if (event.target === mangaCard && event.key === 'Enter') StatsTab.openManga(manga.id);
      });

      // Header: Título + Obs + Pills
      const mangaHeader = document.createElement('div');
      mangaHeader.className = 'manga-card-header';

      const title = document.createElement('h3');
      title.className = 'manga-card-title';
      title.textContent = manga.title;
      mangaHeader.appendChild(title);

      if (manga.obs) {
        const obs = document.createElement('p');
        obs.className = 'manga-card-obs';
        obs.textContent = manga.obs;
        mangaHeader.appendChild(obs);
      }

      const pillsRow = document.createElement('div');
      pillsRow.className = 'manga-pills-row';

      const statusMap = {
        'lendo': { text: t('filter_status_reading') || '🟢 Lendo', cls: 'reading' },
        'lido': { text: t('filter_status_read') || '🔵 Lido', cls: 'read' },
        'vou ler': { text: t('filter_status_want_to_read') || '🟡 Vou Ler', cls: 'want_to_read' },
        'dropei': { text: t('filter_status_dropped') || '🔴 Dropei', cls: 'dropped' }
      };

      const statusDef = statusMap[manga.status] || statusMap['lendo'];
      const statusPill = document.createElement('span');
      statusPill.className = `status-pill ${statusDef.cls}`;
      statusPill.textContent = statusDef.text;
      pillsRow.appendChild(statusPill);

      if (manga.rating) {
        const ratingMap = {
          'BRABISSIMO': t('filter_rating_brabissimo') || 'BRABÍSSIMO 🔥🔥🔥',
          'brabo': t('filter_rating_brabo') || 'Brabo 🔥🔥',
          'brabin': t('filter_rating_brabin') || 'Brabin 🔥',
          'fraquinho': t('filter_rating_fraquinho') || 'Fraquinho ❄️❄️',
          'fraco': t('filter_rating_fraco') || 'Fraco ❄️',
          'fracassado': t('filter_rating_fracassado') || 'Fracassado ❄️❄️❄️'
        };
        const ratingPill = document.createElement('span');
        ratingPill.className = 'rating-pill';
        ratingPill.textContent = ratingMap[manga.rating] || manga.rating;
        pillsRow.appendChild(ratingPill);
      }
      mangaHeader.appendChild(pillsRow);

      // Chapter Highlight Box
      const chapterBox = document.createElement('div');
      chapterBox.className = 'chapter-highlight-box';

      const chapterTag = document.createElement('div');
      chapterTag.className = 'chapter-number-tag';

      const chLabel = document.createElement('span');
      chLabel.className = 'chapter-label';
      chLabel.textContent = (t('card_last_read') || 'Capítulo') + ':';

      const chVal = document.createElement('span');
      chVal.className = 'chapter-val';
      chVal.textContent = manga.lastChapterRead || '---';

      chapterTag.append(chLabel, chVal);

      const timeTag = document.createElement('span');
      timeTag.className = 'chapter-time-tag';
      timeTag.textContent = manga.lastReadAt ? this.manager.formatRelativeDate(manga.lastReadAt) : (t('not_informed') || 'Não lido');

      chapterBox.append(chapterTag, timeTag);

      // Channels list
      const mangaSites = manga.sites || [{ siteId: manga.siteId, url: manga.url }];
      const channelsRow = document.createElement('div');
      channelsRow.className = 'manga-channels-row';

      const channelsLabel = document.createElement('span');
      channelsLabel.className = 'channels-label';
      channelsLabel.textContent = (t('card_read_in') || 'Canais') + ':';
      channelsRow.appendChild(channelsLabel);

      const isEnLang = typeof window.I18n !== 'undefined' && window.I18n.isEn();
      const otherSiteLabel = isEnLang ? 'Other Site' : 'Outro Site';

      mangaSites.forEach(s => {
        if (!s.siteId || !s.url) return;
        const siteObj = data.sites.find(site => site.id === s.siteId);
        const siteName = siteObj ? siteObj.name : otherSiteLabel;
        const isPrimary = s.isPrimary || (s.siteId === manga.siteId && s.url === manga.url);
        const isManual = s.url && s.url.includes('manual-reading.invalid');

        if (isManual || !SiteAdapters.isSafeUrl(s.url)) {
          const span = document.createElement('span');
          span.className = 'channel-tag';
          span.style.opacity = '0.5';
          span.textContent = siteName;
          channelsRow.appendChild(span);
        } else {
          const link = document.createElement('a');
          link.href = new URL(s.url).href;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.className = 'channel-tag';
          link.textContent = isPrimary ? `${siteName} ★` : siteName;
          channelsRow.appendChild(link);
        }
      });

      // Actions Toolbar
      const mangaActions = document.createElement('div');
      mangaActions.className = 'manga-card-actions';

      const openBtn = document.createElement('button');
      openBtn.className = 'btn btn-mark-read btn-view';
      openBtn.dataset.id = manga.id;
      openBtn.textContent = '📖 ' + (t('card_btn_open') || 'Abrir / Ler');
      if (manga.url && manga.url.includes('manual-reading.invalid')) {
        openBtn.style.opacity = '0.4';
        openBtn.style.cursor = 'not-allowed';
        openBtn.title = t('notify_manual_reading_no_link') || 'Leitura Manual (Sem Link)';
      }

      const editBtn = document.createElement('button');
      editBtn.className = 'btn btn-secondary btn-edit-title';
      editBtn.dataset.id = manga.id;
      editBtn.textContent = '✏️ ' + (t('card_btn_edit') || 'Editar');

      const removeBtn = document.createElement('button');
      removeBtn.className = 'btn btn-danger btn-icon-only btn-remove';
      removeBtn.dataset.id = manga.id;
      removeBtn.title = t('card_btn_remove') || 'Remover';
      removeBtn.textContent = '🗑️';

      mangaActions.append(openBtn, editBtn, removeBtn);
      mangaCard.append(mangaHeader, chapterBox, channelsRow, mangaActions);
      mangasList.appendChild(mangaCard);
    });

    mangasList.querySelectorAll('.btn-view').forEach(btn => {
      btn.addEventListener('click', () => this.viewManga(btn.dataset.id));
    });

    mangasList.querySelectorAll('.btn-edit-title').forEach(btn => {
      btn.addEventListener('click', () => this.openEditModal(btn.dataset.id));
    });

    mangasList.querySelectorAll('.btn-remove').forEach(btn => {
      btn.addEventListener('click', () => this.removeManga(btn.dataset.id));
    });
  },

  filterMangas() {
    const searchInput = document.getElementById('searchMangaInput');
    this.loadMangas(searchInput ? searchInput.value : '');
  },

  async handleSortChange() {
    const mangasSortBy = document.getElementById('mangasSortBy');
    const mangasSortOrder = document.getElementById('mangasSortOrder');
    const data = StorageManager.getData();
    const settings = data.settings || {};

    if (mangasSortBy) settings.mangaSortBy = mangasSortBy.value;
    if (mangasSortOrder) settings.mangaSortOrder = mangasSortOrder.value;

    await StorageManager.updateSettings(settings);
    this.manager.currentPages.mangas = 1;
    this.filterMangas();
  },

  viewManga(mangaId) {
    const data = StorageManager.getData();
    const manga = data.mangas.find(m => m.id === mangaId);
    if (manga) {
      if (manga.url && manga.url.includes('manual-reading.invalid')) return;
      if (!SiteAdapters.isSafeUrl(manga.url)) {
        this.manager.showNotification('URL inválida ou insegura: ' + manga.url, true);
        return;
      }
      window.open(manga.url, '_blank', 'noopener');
    }
  },

  async removeManga(mangaId) {
    const t = typeof window.t === 'function' ? window.t : (k => k);
    const confirmMsg = t('notify_confirm_remove') || 'Tem certeza que deseja remover este mangá?';
    if (!confirm(confirmMsg)) return;

    await StorageManager.removeManga(mangaId);
    await this.loadMangas();
    this.manager.showNotification(t('manga_removed_success') || 'Mangá removido!');
  },

  createSiteSelectElement(selectedSiteId = '') {
    const select = document.createElement('select');
    select.className = 'manga-site-select-row';
    select.style.cssText = 'padding: 8px; border-radius: 6px; border: 1px solid #4a5568; background-color: #2d3748; color: white; flex: 1;';

    const isEn = typeof window.I18n !== 'undefined' && window.I18n.isEn();
    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = isEn ? 'Select a site' : 'Selecione um site';
    select.appendChild(defaultOption);

    const data = StorageManager.getData();
    const activeSites = (data.sites || []).filter(s => s.isActive !== false);
    activeSites.forEach(site => {
      const option = document.createElement('option');
      option.value = site.id;
      option.textContent = site.name;
      if (site.id === selectedSiteId) option.selected = true;
      select.appendChild(option);
    });

    return select;
  },

  createSiteRow(selectedSiteId = '', urlValue = '', isPrimary = false, groupName = 'addMangaPrimary') {
    const row = document.createElement('div');
    row.className = 'manga-site-row';
    row.style.cssText = 'display: flex; gap: 8px; align-items: center; width: 100%;';

    const isEn = typeof window.I18n !== 'undefined' && window.I18n.isEn();
    const radioLabel = document.createElement('label');
    radioLabel.style.cssText = 'display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0 4px;';
    radioLabel.title = isEn ? 'Mark as Primary Channel' : 'Marcar como Canal Principal';

    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = groupName;
    radio.className = 'manga-primary-radio-row';
    radio.checked = isPrimary;
    radio.style.cssText = 'width: 18px; height: 18px; cursor: pointer; accent-color: #00d2ff;';
    radioLabel.appendChild(radio);

    const select = this.createSiteSelectElement(selectedSiteId);

    const input = document.createElement('input');
    input.type = 'url';
    input.placeholder = 'https://...';
    input.value = urlValue;
    input.style.cssText = 'flex: 2; padding: 8px; border-radius: 6px; border: 1px solid #4a5568; background-color: #2d3748; color: white;';
    input.className = 'manga-url-input-row';

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn btn-danger';
    removeBtn.style.cssText = 'padding: 8px 12px; font-size: 14px;';
    removeBtn.textContent = '🗑️';

    removeBtn.addEventListener('click', () => {
      const wasChecked = radio.checked;
      const container = row.parentNode;
      row.remove();
      if (wasChecked && container) {
        const firstRadio = container.querySelector('.manga-primary-radio-row');
        if (firstRadio) firstRadio.checked = true;
      }
    });

    row.append(radioLabel, select, input, removeBtn);
    return row;
  },

  openEditModal(mangaId) {
    const data = StorageManager.getData();
    const manga = data.mangas.find(m => m.id === mangaId);
    if (!manga) return;

    this.editingMangaId = mangaId;
    const editTitleInput = document.getElementById('editTitleInput');
    const editObsInput = document.getElementById('editObsInput');
    const editStatusSelect = document.getElementById('editStatusSelect');
    const editRatingSelect = document.getElementById('editRatingSelect');
    const editMangaSitesContainer = document.getElementById('editMangaSitesContainer');
    const editTitleModal = document.getElementById('editTitleModal');

    if (editTitleInput) editTitleInput.value = manga.title || '';
    if (editObsInput) editObsInput.value = manga.obs || '';
    if (editStatusSelect) editStatusSelect.value = manga.status || 'lendo';
    if (editRatingSelect) editRatingSelect.value = manga.rating || '';

    if (editMangaSitesContainer) {
      editMangaSitesContainer.innerHTML = '';
      const mangaSites = manga.sites || [{ siteId: manga.siteId, url: manga.url }];
      const hasPrimary = mangaSites.some(s => s.isPrimary);

      mangaSites.forEach((s, idx) => {
        if (s.siteId && s.url) {
          const isPrimary = hasPrimary ? !!s.isPrimary : (idx === 0);
          editMangaSitesContainer.appendChild(this.createSiteRow(s.siteId, s.url, isPrimary, 'editMangaPrimary'));
        }
      });

      if (editMangaSitesContainer.children.length === 0) {
        editMangaSitesContainer.appendChild(this.createSiteRow('', '', true, 'editMangaPrimary'));
      }
    }

    this.manager.openModal(editTitleModal);
  },

  async saveNewManga() {
    const t = typeof window.t === 'function' ? window.t : (k => k);
    const mangaTitleInput = document.getElementById('mangaTitleInput');
    const mangaStatusSelect = document.getElementById('mangaStatusSelect');
    const mangaRatingSelect = document.getElementById('mangaRatingSelect');
    const addMangaSitesContainer = document.getElementById('addMangaSitesContainer');
    const addMangaModal = document.getElementById('addMangaModal');

    const title = mangaTitleInput?.value.trim();
    const status = mangaStatusSelect?.value || 'lendo';
    const rating = mangaRatingSelect?.value || '';

    if (!title) {
      this.manager.showNotification(t('notify_enter_title') || 'Preencha o título do mangá!', true);
      return;
    }

    const siteRows = addMangaSitesContainer?.querySelectorAll('.manga-site-row') || [];
    const sites = [];
    siteRows.forEach(row => {
      const siteSelect = row.querySelector('.manga-site-select-row');
      const urlInput = row.querySelector('.manga-url-input-row');
      const radio = row.querySelector('.manga-primary-radio-row');
      const siteId = siteSelect?.value;
      const url = urlInput?.value.trim();
      const isPrimary = radio ? radio.checked : false;

      if (siteId && url) {
        sites.push({ siteId, url, isPrimary });
      }
    });

    if (sites.length === 0) {
      this.manager.showNotification(t('notify_add_site_url') || 'Adicione pelo menos um canal de leitura com URL válida!', true);
      return;
    }

    const hasPrimary = sites.some(s => s.isPrimary);
    if (!hasPrimary && sites.length > 0) {
      sites[0].isPrimary = true;
    }

    await StorageManager.addManga({ title, sites, status, rating });
    this.manager.closeModal(addMangaModal);
    await this.loadMangas();
    this.manager.showNotification(t('manga_added_success') || 'Mangá adicionado com sucesso!');

    if (mangaTitleInput) mangaTitleInput.value = '';
    if (addMangaSitesContainer) addMangaSitesContainer.innerHTML = '';
  },

  async saveEditedManga() {
    if (!this.editingMangaId) return;
    const t = typeof window.t === 'function' ? window.t : (k => k);
    const editTitleInput = document.getElementById('editTitleInput');
    const editObsInput = document.getElementById('editObsInput');
    const editStatusSelect = document.getElementById('editStatusSelect');
    const editRatingSelect = document.getElementById('editRatingSelect');
    const editMangaSitesContainer = document.getElementById('editMangaSitesContainer');
    const editTitleModal = document.getElementById('editTitleModal');

    const newTitle = editTitleInput?.value.trim();
    const newStatus = editStatusSelect?.value || 'lendo';
    const newRating = editRatingSelect?.value || '';
    const newObs = editObsInput?.value.trim().substring(0, 50) || '';

    if (!newTitle) {
      this.manager.showNotification(t('notify_enter_title') || 'Digite um título válido!', true);
      return;
    }

    const siteRows = editMangaSitesContainer?.querySelectorAll('.manga-site-row') || [];
    const sites = [];
    siteRows.forEach(row => {
      const siteSelect = row.querySelector('.manga-site-select-row');
      const urlInput = row.querySelector('.manga-url-input-row');
      const radio = row.querySelector('.manga-primary-radio-row');
      const siteId = siteSelect?.value;
      const url = urlInput?.value.trim();
      const isPrimary = radio ? radio.checked : false;

      if (siteId && url) {
        sites.push({ siteId, url, isPrimary });
      }
    });

    if (sites.length === 0) {
      this.manager.showNotification(t('notify_add_site_url') || 'Adicione pelo menos um canal de leitura com URL válida!', true);
      return;
    }

    const hasPrimary = sites.some(s => s.isPrimary);
    if (!hasPrimary && sites.length > 0) {
      sites[0].isPrimary = true;
    }

    await StorageManager.updateManga(this.editingMangaId, {
      title: newTitle,
      status: newStatus,
      rating: newRating,
      obs: newObs,
      sites: sites
    });

    this.manager.closeModal(editTitleModal);
    await this.loadMangas();
    this.manager.showNotification(t('manga_updated_success') || 'Mangá atualizado com sucesso!');
    this.editingMangaId = null;
  }
};

if (typeof window !== 'undefined') {
  window.MangasTab = MangasTab;
}
