/**
 * manager.js — Coordenador Central da Dashboard do Manga Tracker (v6.0.0 Modular Edition)
 */

const MangaManager = {
  currentTab: 'mangas',
  paginationLimit: '24',
  rankingHudCache: null,
  rankingHudCacheAt: 0,
  rankingHudRequest: null,
  currentPages: {
    mangas: 1,
    sites: 1,
    history: 1
  },

  async init() {
    // 1. Inicializar internacionalização
    await I18n.init();
    I18n.setupSwitcher();

    // 2. Inicializar storage
    await StorageManager.init();

    // 3. Restaurar preferências de paginação
    const settings = StorageManager.getData().settings || {};
    this.paginationLimit = settings.defaultItemsPerPage || '24';
    const paginationSelect = document.getElementById('paginationSelect');
    if (paginationSelect) paginationSelect.value = this.paginationLimit;

    // 4. Inicializar módulos das abas
    MangasTab.init(this);
    SitesTab.init(this);
    HistoryTab.init(this);
    StatsTab.init(this);
    SettingsTab.init(this);

    // 5. Vincular eventos globais da interface
    this.bindGlobalEvents();

    // 6. Carregar dados iniciais e HUD do Leitor
    await this.loadAllData();
    await this.updateHeroHUD();

    // 7. Checar se há novidades de versão a exibir
    this.checkWhatsNew();
  },

  bindGlobalEvents() {
    // Abas de navegação flutuantes
    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;
        this.switchTab(tab);
      });
    });

    // Seletor de Paginação Global
    const paginationSelect = document.getElementById('paginationSelect');
    paginationSelect?.addEventListener('change', () => {
      this.paginationLimit = paginationSelect.value;
      this.currentPages[this.currentTab] = 1;
      this.refreshCurrentTab();
    });

    // Botões do Header Global
    const exportDataBtn = document.getElementById('exportDataBtn');
    const importDataBtn = document.getElementById('importDataBtn');
    const globalFileInput = document.getElementById('globalFileInput');
    const helpBtn = document.getElementById('helpBtn');
    const helpModal = document.getElementById('helpModal');
    const closeHelpModalBtn = document.getElementById('closeHelpModalBtn');
    const donateBtn = document.getElementById('donateBtn');
    const userRankHeader = document.getElementById('userRankHeader');
    const patentesModal = document.getElementById('patentesModal');
    const closePatentesModalBtn = document.getElementById('closePatentesModalBtn');

    exportDataBtn?.addEventListener('click', async () => {
      const jsonContent = StorageManager.exportData();
      const fileName = await this.getExportFileName('MangaTracker', 'json');
      this.downloadFile(jsonContent, fileName, 'application/json');
      this.showNotification('Dados exportados com sucesso!');
    });

    importDataBtn?.addEventListener('click', () => {
      globalFileInput?.click();
    });

    globalFileInput?.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      const t = typeof window.t === 'function' ? window.t : (k => k);

      reader.onload = async (event) => {
        try {
          const content = event.target.result;
          let success = false;
          if (file.name.endsWith('.xml')) {
            success = await StorageManager.importFromXML(content);
          } else {
            success = await StorageManager.importData(content);
          }

          if (success) {
            this.showNotification(t('notify_import_success') || 'Dados importados com sucesso!');
            await this.loadAllData();
            await this.updateHeroHUD();
          } else {
            this.showNotification(t('notify_import_error') || 'Erro ao importar dados.', true);
          }
        } catch (err) {
          this.showNotification(t('notify_import_error') || 'Erro ao importar dados.', true);
        }
      };
      reader.readAsText(file);
      globalFileInput.value = '';
    });

    const shareRankingBtn = document.getElementById('shareRankingBtn');
    shareRankingBtn?.addEventListener('click', () => this.handleShareRanking());

    helpBtn?.addEventListener('click', () => this.openModal(helpModal));
    closeHelpModalBtn?.addEventListener('click', () => this.closeModal(helpModal));

    userRankHeader?.addEventListener('click', () => {
      this.renderPatentesList();
      this.openModal(patentesModal);
    });

    closePatentesModalBtn?.addEventListener('click', () => this.closeModal(patentesModal));

    donateBtn?.addEventListener('click', () => this.handleDonation());

    // Fechar modais ao clicar no botão 'X' (.modal-close-btn), no overlay ou pressionar ESC
    document.querySelectorAll('.modal-close-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const modal = btn.closest('.modal-backdrop');
        if (modal) this.closeModal(modal);
      });
    });

    const whatsNewOkBtn = document.getElementById('whatsNewOkBtn');
    const whatsNewModal = document.getElementById('whatsNewModal');
    whatsNewOkBtn?.addEventListener('click', () => this.closeModal(whatsNewModal));

    document.querySelectorAll('.modal-backdrop').forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) this.closeModal(modal);
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop.active').forEach(modal => this.closeModal(modal));
      }
    });

    // Re-aplicar traduções quando o idioma for alterado
    window.addEventListener('languageChanged', () => this.refreshCurrentTab());

    // Sincronização reativa instantânea em tempo real
    window.addEventListener('mangaDataChanged', () => this.refreshCurrentTab());
  },

  async updateHeroHUD() {
    const data = StorageManager.getData();
    const history = XpCalculator.scoringHistory(data);
    const mangas = Array.isArray(data.mangas) ? data.mangas : [];
    const sites = Array.isArray(data.sites) ? data.sites : [];

    // Calcular estatísticas globais centralizadas
    const stats = XpCalculator.getGlobalStats(history, mangas, sites);

    // Atualizar Contadores das Abas
    const mangasBadge = document.getElementById('mangasTabBadge');
    const sitesBadge = document.getElementById('sitesTabBadge');
    const historyBadge = document.getElementById('historyTabBadge');

    if (mangasBadge) mangasBadge.textContent = stats.totalMangas;
    if (sitesBadge) sitesBadge.textContent = stats.totalSites;
    if (historyBadge) historyBadge.textContent = stats.totalReadings;

    const rank = stats.rank;
    const totalXP = stats.totalXP;

    const userRankHeader = document.getElementById('userRankHeader');
    const rankNickname = document.getElementById('rankNickname');
    const headerRankIcon = document.getElementById('headerRankIcon');
    const headerRankName = document.getElementById('headerRankName');
    const headerRankDesc = document.getElementById('headerRankDesc');
    const headerRankWeekly = document.getElementById('headerRankWeekly');
    const headerXpProgressBar = document.getElementById('headerXpProgressBar');

    if (userRankHeader) {
      const settings = data.settings || {};
      const t = typeof window.t === 'function' ? window.t : (k => k);
      const nickResult = await chrome.storage.local.get(['readerNickname']);
      const nickname = nickResult.readerNickname || settings.nickname || t('anonymous_reader') || 'Leitor';

      if (rankNickname) rankNickname.textContent = nickname;
      if (headerRankIcon) headerRankIcon.src = `icons/patentes_icons/${rank.icon}`;
      if (headerRankName) headerRankName.textContent = `${rank.patente} • ${totalXP} XP`;
      if (headerRankDesc) headerRankDesc.textContent = rank.funcao;
      if (headerRankWeekly) headerRankWeekly.textContent = `⚡ ${stats.readsThisWeek} lidos na semana`;

      // Barra de progresso para a próxima patente
      if (headerXpProgressBar) {
        const nextRank = RankManager.getNextRank ? RankManager.getNextRank(totalXP) : null;
        if (nextRank && typeof nextRank.minXP === 'number') {
          const currentMin = rank.minXP || 0;
          const range = nextRank.minXP - currentMin;
          const progress = range > 0 ? Math.min(100, Math.max(8, Math.round(((totalXP - currentMin) / range) * 100))) : 100;
          headerXpProgressBar.style.width = `${progress}%`;
        } else {
          headerXpProgressBar.style.width = '100%';
        }
      }

      userRankHeader.style.display = 'flex';
      this.updateLiveRankingHUD();
    }
  },

  async updateLiveRankingHUD(forceRefresh = false) {
    const rankingHudIcon = document.getElementById('rankingHudIcon');
    const rankingHudTitle = document.getElementById('rankingHudTitle');
    const rankingHudBadge = document.getElementById('rankingHudBadge');
    const rankingHudDesc = document.getElementById('rankingHudDesc');
    const rankingHudArrow = document.getElementById('rankingHudArrow');

    if (!rankingHudIcon || typeof RankingSync === 'undefined') return;

    try {
      let myRank;
      if (!forceRefresh && Date.now() - this.rankingHudCacheAt < 60_000) {
        myRank = this.rankingHudCache;
      } else if (!forceRefresh && this.rankingHudRequest) {
        myRank = await this.rankingHudRequest;
      } else {
        const request = RankingSync.getMyCurrentRank();
        this.rankingHudRequest = request;
        try {
          myRank = await request;
          this.rankingHudCache = myRank;
          this.rankingHudCacheAt = Date.now();
        } finally {
          if (this.rankingHudRequest === request) this.rankingHudRequest = null;
        }
      }
      if (myRank) {
        let medal = '🎖️';
        let badgeText = `${myRank.position}º Lugar`;
        if (myRank.position === 1) {
          medal = '🥇';
          badgeText = 'TOP 1';
        } else if (myRank.position === 2) {
          medal = '🥈';
          badgeText = 'TOP 2';
        } else if (myRank.position === 3) {
          medal = '🥉';
          badgeText = 'TOP 3';
        }

        if (rankingHudIcon) rankingHudIcon.textContent = medal;
        if (rankingHudTitle) rankingHudTitle.textContent = 'Ranking';
        if (rankingHudBadge) rankingHudBadge.textContent = badgeText;
        if (rankingHudDesc) rankingHudDesc.textContent = 'Compartilhe aqui';
        if (rankingHudArrow) rankingHudArrow.textContent = '🚀';
      } else {
        if (rankingHudIcon) rankingHudIcon.textContent = '🌐';
        if (rankingHudTitle) rankingHudTitle.textContent = 'Ranking';
        if (rankingHudBadge) rankingHudBadge.textContent = 'Semanal';
        if (rankingHudDesc) rankingHudDesc.textContent = 'Compartilhe aqui';
        if (rankingHudArrow) rankingHudArrow.textContent = '🚀';
      }
    } catch (e) {
      console.warn('Erro ao atualizar HUD do Ranking:', e);
    }
  },

  renderPatentesList() {
    const container = document.getElementById('patentesList');
    if (!container) return;

    const data = StorageManager.getData();
    const scoreObj = XpCalculator.calculateReaderScore(XpCalculator.scoringHistory(data), data.mangas || []);
    const currentXP = scoreObj.totalXP;
    const currentRank = RankManager.getRank(currentXP);
    const allRanks = RankManager.getAllRanks ? RankManager.getAllRanks() : (RankManager.PATENTES || []);

    container.innerHTML = allRanks.map(p => {
      const isCurrent = p.nivel === currentRank.nivel;
      const maxText = p.maxXP === Infinity ? '+' : ` - ${p.maxXP}`;
      return `
        <div class="glass-panel" style="padding: 14px 20px; display: flex; align-items: center; gap: 16px; ${isCurrent ? 'border-color: var(--primary-cyan); background: rgba(0, 210, 255, 0.12); box-shadow: 0 0 25px rgba(0, 210, 255, 0.25);' : ''}">
          <div style="width: 44px; height: 44px; border-radius: 12px; background: var(--gradient-neon); display: flex; align-items: center; justify-content: center; flex-shrink: 0; box-shadow: 0 0 12px rgba(0, 210, 255, 0.4);">
            <img src="icons/patentes_icons/${p.icon}" alt="${p.patente}" style="width: 22px; height: 22px; filter: brightness(0) invert(1);">
          </div>
          <div style="flex: 1;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 3px;">
              <h4 style="font-size: 15px; font-weight: 800; color: ${isCurrent ? 'var(--primary-cyan)' : 'var(--text-main)'};">${p.patente} ${isCurrent ? '⭐ (VOCÊ)' : ''}</h4>
              <span class="status-pill reading" style="font-size: 11px;">${p.minXP}${maxText} XP</span>
            </div>
            <p style="font-size: 12.5px; color: var(--text-dim);">${p.funcao || p.descricao}</p>
          </div>
        </div>
      `;
    }).join('');
  },

  switchTab(tabName) {
    this.currentTab = tabName;

    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });

    document.querySelectorAll('.tab-pane').forEach(pane => {
      pane.classList.toggle('active', pane.id === `${tabName}Tab`);
    });

    requestAnimationFrame(() => {
      this.refreshCurrentTab();
    });
  },

  async refreshCurrentTab() {
    await this.updateHeroHUD();
    switch (this.currentTab) {
      case 'mangas':
        await MangasTab.loadMangas();
        break;
      case 'sites':
        await SitesTab.loadSites();
        break;
      case 'history':
        await HistoryTab.loadHistory();
        break;
      case 'stats':
        await StatsTab.loadStats();
        break;
      case 'settings':
        await SettingsTab.loadSettings();
        break;
    }
  },

  async loadAllData() {
    await MangasTab.loadMangas();
    await SitesTab.loadSites();
    await HistoryTab.loadHistory();
    await StatsTab.loadStats();
    await SettingsTab.loadSettings();
  },

  getPaginatedSlice(tabName, items) {
    const limit = this.paginationLimit === 'all' ? Infinity : parseInt(this.paginationLimit, 10);
    const totalItems = items.length;
    const totalPages = limit === Infinity ? 1 : Math.max(1, Math.ceil(totalItems / limit));

    if (this.currentPages[tabName] > totalPages) {
      this.currentPages[tabName] = totalPages;
    }

    const currentPage = this.currentPages[tabName] || 1;
    this.renderPagination(tabName, totalItems, totalPages, currentPage);

    if (limit === Infinity) return items;

    const start = (currentPage - 1) * limit;
    return items.slice(start, start + limit);
  },

  renderPagination(tabName, totalItems, totalPages, currentPage) {
    const containerId = `${tabName}Pagination`;
    const container = document.getElementById(containerId);
    if (!container) return;

    if (totalPages <= 1) {
      container.innerHTML = '';
      container.style.display = 'none';
      return;
    }

    container.style.display = 'flex';
    const t = typeof window.t === 'function' ? window.t : (k => k);
    const prevText = t('page_prev') || '« Anterior';
    const nextText = t('page_next') || 'Próxima »';
    const pageText = t('page_label') || 'Página';
    const ofText = t('page_of') || 'de';

    container.innerHTML = `
      <button class="btn btn-secondary btn-prev" ${currentPage <= 1 ? 'disabled' : ''}>${prevText}</button>
      <span class="pagination-info">${pageText} <strong>${currentPage}</strong> ${ofText} <strong>${totalPages}</strong> (${totalItems} itens)</span>
      <button class="btn btn-secondary btn-next" ${currentPage >= totalPages ? 'disabled' : ''}>${nextText}</button>
    `;

    container.querySelector('.btn-prev')?.addEventListener('click', () => {
      if (this.currentPages[tabName] > 1) {
        this.currentPages[tabName]--;
        this.refreshCurrentTab();
      }
    });

    container.querySelector('.btn-next')?.addEventListener('click', () => {
      if (this.currentPages[tabName] < totalPages) {
        this.currentPages[tabName]++;
        this.refreshCurrentTab();
      }
    });
  },

  openModal(modal) {
    if (modal) modal.classList.add('active');
  },

  closeModal(modal) {
    if (modal) modal.classList.remove('active');
  },

  showNotification(message, isError = false) {
    const notification = document.getElementById('notification');
    if (!notification) return;

    notification.textContent = message;
    notification.className = `notification-toast ${isError ? 'error' : 'success'} active`;

    setTimeout(() => {
      notification.classList.remove('active');
    }, 4000);
  },

  getExportTimestamp(isBackup = false) {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const y = now.getFullYear();
    const m = pad(now.getMonth() + 1);
    const d = pad(now.getDate());
    const hh = pad(now.getHours());
    const mm = pad(now.getMinutes());
    if (isBackup) return `dia${d}${m}${String(y).slice(-2)}h${hh}${mm}`;
    return `${y}.${m}.${d}_${hh}-${mm}`;
  },

  async getExportFileName(prefix = 'MangaTracker', ext = 'json') {
    const isBackup = ext === 'json' || ext === 'xml';
    const ts = this.getExportTimestamp(isBackup);
    let nick = '';
    try {
      const res = await chrome.storage.local.get(['readerNickname']);
      if (res && res.readerNickname) {
        nick = res.readerNickname.trim().replace(/[\\/:*?"<>|\s]+/g, '_');
      }
    } catch (e) {}

    if (!nick) {
      const data = StorageManager.getData();
      if (data && data.settings && data.settings.nickname) {
        nick = data.settings.nickname.trim().replace(/[\\/:*?"<>|\s]+/g, '_');
      }
    }

    if (isBackup) {
      return [`${prefix}BKUP`, nick, ts].filter(Boolean).join('_') + '.' + ext;
    }
    const mid = nick || 'Backup';
    return `${prefix}_${mid}_${ts}.${ext}`;
  },

  downloadFile(content, fileName, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  formatDate(dateString) {
    if (!dateString) return typeof window.t === 'function' ? window.t('not_informed') : 'Não informado';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return typeof window.t === 'function' ? window.t('not_informed') : 'Não informado';
    const locale = typeof window.I18n !== 'undefined' ? window.I18n.getLocale() : 'pt-BR';
    return date.toLocaleString(locale);
  },

  formatRelativeDate(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '';
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 5) return 'Agora há pouco';
    if (diffMins < 60) return `Há ${diffMins} min`;
    if (diffHours < 24 && now.getDate() === date.getDate()) return `Hoje às ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    if (diffDays === 1 || (diffHours < 48 && now.getDate() - date.getDate() === 1)) return 'Ontem';
    if (diffDays < 7) return `Há ${diffDays} dias`;
    return date.toLocaleDateString();
  },

  formatSessionDate(item) {
    if (!item || !item.readAt) return '';
    const startDate = new Date(item.readAt);
    if (isNaN(startDate.getTime())) return '';
    const locale = typeof window.I18n !== 'undefined' ? window.I18n.getLocale() : 'pt-BR';
    const datePart = startDate.toLocaleDateString(locale);
    const startTimePart = startDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (item.endedAt && item.endedAt !== item.readAt && item.durationMinutes && item.durationMinutes > 0) {
      const endDate = new Date(item.endedAt);
      const endTimePart = endDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      return `${this.formatRelativeDate(item.endedAt || item.readAt)} (${datePart} • ${startTimePart} às ${endTimePart} • ⏱️ ${item.durationMinutes} min)`;
    }
    return `${this.formatRelativeDate(item.readAt)} (${datePart}, ${startTimePart})`;
  },

  handleDonation() {
    const t = typeof window.t === 'function' ? window.t : (k => k);
    alert(t('notify_donation_alert') || 'Considere apoiar o Manga Tracker com uma doação via PayPal!');
    if (confirm(t('notify_donation_confirm') || 'Deseja abrir a página do PayPal agora?')) {
      window.open('https://www.paypal.com/donate/?business=cria.tattoo%40gmail.com&no_recurring=0&currency_code=BRL', '_blank');
    }
  },

  async handleShareRanking() {
    try {
      const confirmSync = confirm('Deseja compartilhar suas leituras da semana atual no Ranking Comunitário?');
      if (!confirmSync) return;

      this.showNotification('Sincronizando com o Ranking Comunitário...');
      const data = StorageManager.getData() || {};
      const mangas = data.mangas || [];
      const history = XpCalculator.scoringHistory(data);
      const settings = data.settings || {};
      const res = await chrome.storage.local.get(['readerNickname']);
      const nick = res.readerNickname || settings.nickname || 'Reader';

      const result = await RankingSync.uploadCurrentWeek(mangas, history, nick);
      if (result.success) {
        this.showNotification(`Publicado com sucesso! Tag ID: ${result.tagId}`);
        this.rankingHudCacheAt = 0;
        await this.updateLiveRankingHUD(true);
        
        if (confirm('Leituras sincronizadas com sucesso!\nDeseja abrir a página do seu perfil no ranking agora?')) {
          window.open(result.profileUrl, '_blank');
        }
      }
    } catch (err) {
      console.error('Erro ao compartilhar no ranking:', err);
      this.showNotification('Erro ao conectar ao ranking: ' + err.message, true);
    }
  },

  async checkWhatsNew() {
    const result = await chrome.storage.local.get(['lastSeenVersion']);
    const lastSeen = result.lastSeenVersion;

    if (lastSeen !== APP_VERSION) {
      const whatsNewModal = document.getElementById('whatsNewModal');
      if (whatsNewModal) {
        this.openModal(whatsNewModal);
        const closeBtn = document.getElementById('closeWhatsNewModalBtn');
        closeBtn?.addEventListener('click', async () => {
          this.closeModal(whatsNewModal);
          await chrome.storage.local.set({ lastSeenVersion: APP_VERSION });
        });
      }
    }
  }
};

document.addEventListener('DOMContentLoaded', () => {
  window.MangaManager = MangaManager;
  MangaManager.init();
});
