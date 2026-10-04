/**
 * sitesTab.js — Controlador da Aba de Sites (v6.0.0)
 */

const SitesTab = {
  currentFilter: 'all',
  currentLangFilter: 'all',

  init(manager) {
    this.manager = manager;
    this.bindEvents();
  },

  bindEvents() {
    const searchSiteInput = document.getElementById('searchSiteInput');
    const addSiteBtn = document.getElementById('addSiteBtn');
    const addSiteModal = document.getElementById('addSiteModal');
    const saveSiteBtn = document.getElementById('saveSiteBtn');
    const cancelSiteBtn = document.getElementById('cancelSiteBtn');
    const siteLangFilter = document.getElementById('siteLangFilter');

    searchSiteInput?.addEventListener('input', () => this.loadSites());

    addSiteBtn?.addEventListener('click', () => {
      this.manager.openModal(addSiteModal);
    });

    saveSiteBtn?.addEventListener('click', () => this.saveNewSite());
    cancelSiteBtn?.addEventListener('click', () => this.manager.closeModal(addSiteModal));

    document.querySelectorAll('.sites-filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.sites-filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.currentFilter = btn.dataset.filter || 'all';
        this.manager.currentPages.sites = 1;
        this.loadSites();
      });
    });

    siteLangFilter?.addEventListener('change', () => {
      this.currentLangFilter = siteLangFilter.value;
      this.manager.currentPages.sites = 1;
      this.loadSites();
    });
  },

  async loadSites() {
    const data = StorageManager.getData();
    let sites = data.sites || [];
    const searchSiteInput = document.getElementById('searchSiteInput');
    const query = searchSiteInput ? searchSiteInput.value.trim().toLowerCase() : '';

    if (query) {
      sites = sites.filter(s =>
        s.name.toLowerCase().includes(query) ||
        (s.language && s.language.toLowerCase().includes(query)) ||
        s.url.toLowerCase().includes(query)
      );
    }

    if (this.currentFilter === 'native') {
      sites = sites.filter(s => s.isNative && s.id !== 'official_manual');
    } else if (this.currentFilter === 'custom') {
      sites = sites.filter(s => !s.isNative);
    } else if (this.currentFilter === 'favorites') {
      sites = sites.filter(s => s.isFavorite);
    }

    if (this.currentLangFilter && this.currentLangFilter !== 'all') {
      sites = sites.filter(s => {
        const lang = (s.language || 'Português').toLowerCase();
        if (this.currentLangFilter === 'pt') return lang.includes('português') || lang.includes('portugues');
        if (this.currentLangFilter === 'en') return lang.includes('inglês') || lang.includes('ingles') || lang.includes('english');
        if (this.currentLangFilter === 'en_pt') return lang.includes('inglês/português') || lang.includes('ingles/portugues');
        if (this.currentLangFilter === 'es') return lang.includes('espanhol') || lang.includes('spanish');
        if (this.currentLangFilter === 'various') return lang.includes('vários') || lang.includes('varios');
        if (this.currentLangFilter === 'na') return lang === 'n/a' || lang === 'na';
        return true;
      });
    }

    // Ordenar favoritos primeiro, depois nativos, depois alfabético
    sites.sort((a, b) => {
      if (a.isFavorite && !b.isFavorite) return -1;
      if (!a.isFavorite && b.isFavorite) return 1;
      if (a.isNative && !b.isNative) return -1;
      if (!a.isNative && b.isNative) return 1;
      return a.name.localeCompare(b.name, 'pt-BR');
    });

    const sitesList = document.getElementById('sitesList');
    if (!sitesList) return;

    const paginatedSites = this.manager.getPaginatedSlice('sites', sites);

    if (paginatedSites.length === 0) {
      sitesList.textContent = '';
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = typeof window.t === 'function' ? window.t('empty_sites_found') : 'Nenhum site encontrado.';
      sitesList.appendChild(empty);
      return;
    }

    sitesList.textContent = '';
    const t = typeof window.t === 'function' ? window.t : (k => k);

    paginatedSites.forEach(site => {
      const siteCard = document.createElement('div');
      siteCard.className = 'site-bento-card';
      siteCard.dataset.id = site.id;

      const siteHeader = document.createElement('div');
      siteHeader.className = 'site-card-top';

      const titleDiv = document.createElement('div');
      titleDiv.style.cssText = 'display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0;';

      const title = document.createElement('h3');
      title.className = 'site-name-text';
      title.textContent = site.name;
      titleDiv.appendChild(title);

      const favBtn = document.createElement('button');
      favBtn.type = 'button';
      favBtn.className = `btn-favorite ${site.isFavorite ? 'active' : ''}`;
      favBtn.textContent = site.isFavorite ? '★' : '☆';
      favBtn.title = site.isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos';
      favBtn.style.cssText = 'background: none; border: none; font-size: 20px; color: #fbbf24; cursor: pointer; padding: 2px 6px;';
      favBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleFavorite(site.id);
      });

      siteHeader.append(titleDiv, favBtn);

      const badgesRow = document.createElement('div');
      badgesRow.className = 'site-card-badges';

      const categoryBadge = document.createElement('span');
      categoryBadge.className = `site-badge ${site.isNative ? 'native' : 'custom'}`;
      categoryBadge.textContent = site.isNative ? '🎌 Nativo' : '🏠 Custom';
      badgesRow.appendChild(categoryBadge);

      if (site.language) {
        const langBadge = document.createElement('span');
        langBadge.className = 'site-badge';
        langBadge.style.cssText = 'background: rgba(167, 139, 250, 0.15); color: #a78bfa; border: 1px solid rgba(167, 139, 250, 0.3);';
        langBadge.textContent = site.language;
        badgesRow.appendChild(langBadge);
      }

      const urlDiv = document.createElement('div');
      if (site.url && site.url.includes('manual-reading.invalid')) {
        urlDiv.innerHTML = `<span style="font-size: 12px; color: var(--text-dim); opacity: 0.6;">${t('notify_manual_reading_no_link') || 'Leitura Manual (Sem Link)'}</span>`;
      } else if (SiteAdapters.isSafeUrl(site.url)) {
        const link = document.createElement('a');
        link.className = 'site-url-link';
        link.href = new URL(site.url).href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = site.url;
        urlDiv.appendChild(link);
      } else {
        const invalidUrl = document.createElement('span');
        invalidUrl.className = 'site-url-link';
        invalidUrl.textContent = site.url || '';
        urlDiv.appendChild(invalidUrl);
      }

      const siteFooter = document.createElement('div');
      siteFooter.className = 'site-card-footer';

      const visitBtn = document.createElement('a');
      visitBtn.className = 'btn btn-secondary';
      const canVisit = SiteAdapters.isSafeUrl(site.url) && !site.url.includes('manual-reading.invalid');
      visitBtn.href = canVisit ? new URL(site.url).href : '#';
      visitBtn.target = '_blank';
      visitBtn.textContent = '🌐 ' + (t('card_btn_open') || 'Visitar');
      if (!canVisit) {
        visitBtn.style.opacity = '0.4';
        visitBtn.style.pointerEvents = 'none';
      }
      siteFooter.appendChild(visitBtn);

      if (!site.isNative) {
        const removeBtn = document.createElement('button');
        removeBtn.className = 'btn btn-danger btn-icon-only';
        removeBtn.dataset.id = site.id;
        removeBtn.title = t('card_btn_remove') || 'Remover';
        removeBtn.textContent = '🗑️';
        removeBtn.addEventListener('click', () => this.removeSite(site.id));
        siteFooter.appendChild(removeBtn);
      }

      siteCard.append(siteHeader, badgesRow, urlDiv, siteFooter);
      sitesList.appendChild(siteCard);
    });
  },

  async toggleFavorite(siteId) {
    const data = StorageManager.getData();
    const site = data.sites.find(s => s.id === siteId);
    if (site) {
      site.isFavorite = !site.isFavorite;
      await StorageManager.saveData();
      await this.loadSites();
    }
  },

  async saveNewSite() {
    const t = typeof window.t === 'function' ? window.t : (k => k);
    const siteNameInput = document.getElementById('siteNameInput');
    const siteUrlInput = document.getElementById('siteUrlInput');
    const sitePatternInput = document.getElementById('sitePatternInput');
    const siteLanguageInput = document.getElementById('siteLanguageInput');
    const addSiteModal = document.getElementById('addSiteModal');

    const name = siteNameInput?.value.trim();
    const url = siteUrlInput?.value.trim();
    const pattern = sitePatternInput?.value.trim() || '';
    const language = siteLanguageInput?.value.trim() || 'Português';

    if (!name || !url) {
      this.manager.showNotification(t('notify_select_site') || 'Preencha o nome e a URL do site!', true);
      return;
    }

    if (!SiteAdapters.isSafeUrl(url)) {
      this.manager.showNotification(t('notify_invalid_url_generic') || 'URL inválida!', true);
      return;
    }

    // Solicitar permissão dinâmica para o novo site
    try {
      const urlObj = new URL(url);
      const originPattern = `${urlObj.protocol}//${urlObj.hostname}/*`;

      const granted = await chrome.permissions.request({
        origins: [originPattern]
      });

      if (granted) {
        const site = await StorageManager.addSite({ name, url: urlObj.origin, pattern, language });
        const response = await chrome.runtime.sendMessage({ action: 'enableSite', data: { siteId: site.id } });
        if (!response?.success) {
          await StorageManager.removeSite(site.id);
          throw new Error(response?.error || 'Não foi possível ativar o rastreamento neste site.');
        }
        this.manager.closeModal(addSiteModal);
        await this.loadSites();
        this.manager.showNotification(t('site_added_success') || 'Site adicionado!');

        if (siteNameInput) siteNameInput.value = '';
        if (siteUrlInput) siteUrlInput.value = '';
        if (sitePatternInput) sitePatternInput.value = '';
        if (siteLanguageInput) siteLanguageInput.value = 'Português';
      } else {
        this.manager.showNotification(t('notify_permission_denied_user') || 'Permissão negada pelo usuário.', true);
      }
    } catch (e) {
      console.error('SitesTab: Erro ao solicitar permissão:', e);
      this.manager.showNotification(t('notify_permission_denied') || 'Permissão negada! Não foi possível adicionar.', true);
    }
  },

  async removeSite(siteId) {
    const t = typeof window.t === 'function' ? window.t : (k => k);
    const confirmMsg = t('notify_confirm_remove_site') || 'Tem certeza que deseja remover este site?';
    if (!confirm(confirmMsg)) return;

    try {
      await chrome.runtime.sendMessage({ action: 'disableSite', data: { siteId } });
    } catch (e) {
      console.warn('SitesTab: Não foi possível remover o script do site:', e);
    }
    await StorageManager.removeSite(siteId);
    await this.loadSites();
    this.manager.showNotification(t('site_removed_success') || 'Site removido!');
  }
};

if (typeof window !== 'undefined') {
  window.SitesTab = SitesTab;
}
