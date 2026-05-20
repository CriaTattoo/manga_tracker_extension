// Manager script - Manga Tracker Personal Library Journal
document.addEventListener('DOMContentLoaded', async () => {
  // Assinatura e versão dinâmicas imediatas
  const appSignatures = document.querySelectorAll('.app-signature');
  appSignatures.forEach(signature => {
    if (signature) {
      signature.textContent = `${APP_SIGNATURE} v${APP_VERSION}`;
    }
  });

  // Elementos das tabs
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');

  // Elementos gerais
  const exportDataBtn = document.getElementById('exportDataBtn');
  const importDataBtn = document.getElementById('importDataBtn');
  const importFileInput = document.getElementById('importFileInput');
  const helpBtn = document.getElementById('helpBtn');
  const helpModal = document.getElementById('helpModal');
  const closeHelpBtn = document.getElementById('closeHelpBtn');

  // Elementos da tab Mangás
  const searchMangaInput = document.getElementById('searchMangaInput');
  const mangasList = document.getElementById('mangasList');
  const addMangaBtn = document.getElementById('addMangaBtn');

  // Filtros de Mangás
  const statusFilter = document.getElementById('statusFilter');
  const ratingFilter = document.getElementById('ratingFilter');
  const periodFilter = document.getElementById('periodFilter');
  const startDateFilter = document.getElementById('startDateFilter');
  const endDateFilter = document.getElementById('endDateFilter');
  const dateRangeGroup = document.getElementById('dateRangeGroup');
  const clearFiltersBtn = document.getElementById('clearFiltersBtn');
  const mangasSortBy = document.getElementById('mangasSortBy');
  const mangasSortOrder = document.getElementById('mangasSortOrder');

  // Elementos da tab Sites
  const addSiteBtn = document.getElementById('addSiteBtn');
  const sitesList = document.getElementById('sitesList');
  const addSiteModal = document.getElementById('addSiteModal');
  const siteNameInput = document.getElementById('siteNameInput');
  const siteUrlInput = document.getElementById('siteUrlInput');
  const sitePatternInput = document.getElementById('sitePatternInput');
  const saveSiteBtn = document.getElementById('saveSiteBtn');
  const cancelSiteBtn = document.getElementById('cancelSiteBtn');

  // Elementos da tab Histórico
  const historyPeriodFilter = document.getElementById('historyPeriodFilter');
  const historyStartDate = document.getElementById('historyStartDate');
  const historyEndDate = document.getElementById('historyEndDate');
  const historyDateRangeGroup = document.getElementById('historyDateRangeGroup');
  const clearHistoryFiltersBtn = document.getElementById('clearHistoryFiltersBtn');
  const historyList = document.getElementById('historyList');

  // Elementos da tab Configurações
  const autoDetectCheckbox = document.getElementById('autoDetectCheckbox');
  const nicknameInput = document.getElementById('nicknameInput');
  const currentFileName = document.getElementById('currentFileName');
  const exportSizesInfo = document.getElementById('exportSizesInfo');
  const selectFileBtn = document.getElementById('selectFileBtn');
  const clearAllDataBtn = document.getElementById('clearAllDataBtn');

  // Modals
  const addMangaModal = document.getElementById('addMangaModal');
  const mangaTitleInput = document.getElementById('mangaTitleInput');
  const mangaUrlInput = document.getElementById('mangaUrlInput');
  const mangaSiteSelect = document.getElementById('mangaSiteSelect');
  const mangaStatusSelect = document.getElementById('mangaStatusSelect');
  const mangaRatingSelect = document.getElementById('mangaRatingSelect');
  const saveMangaBtn = document.getElementById('saveMangaBtn');
  const cancelMangaBtn = document.getElementById('cancelMangaBtn');

  // Modal de editar título
  const editTitleModal = document.getElementById('editTitleModal');
  const editTitleInput = document.getElementById('editTitleInput');
  const editStatusSelect = document.getElementById('editStatusSelect');
  const editRatingSelect = document.getElementById('editRatingSelect');
  const saveTitleBtn = document.getElementById('saveTitleBtn');
  const cancelTitleBtn = document.getElementById('cancelTitleBtn');

  // Modal de Card de Estatísticas
  const statsCardModal = document.getElementById('statsCardModal');
  const readerNameInput = document.getElementById('readerNameInput');
  const generateCardBtn = document.getElementById('generateCardBtn');
  const cancelStatsCardBtn = document.getElementById('cancelStatsCardBtn');
  const exportStatsCardBtn = document.getElementById('exportStatsCardBtn');
  const patentesListModal = document.getElementById('patentesListModal');
  const patentesListContainer = document.getElementById('patentesListContainer');
  const closePatentesBtn = document.getElementById('closePatentesBtn');
  const whatsNewModal = document.getElementById('whatsNewModal');
  const closeWhatsNewBtn = document.getElementById('closeWhatsNewBtn');
  const confirmWhatsNewBtn = document.getElementById('confirmWhatsNewBtn');
  const userRankHeader = document.getElementById('userRankHeader');

  let editingMangaId = null;
  let currentPages = { mangas: 1, sites: 1, history: 1 };

  console.log('Manager: Elementos carregados');

  // Inicializar
  await init();

  async function init() {
    console.log('Manager: Iniciando...');
    await StorageManager.init();
    console.log('Manager: Storage inicializado');
    
    // Load config de default pagination antes do data loading
    const data = StorageManager.getData();
    if (data.settings && data.settings.defaultItemsPerPage) {
      const defaultSelect = document.getElementById('defaultItemsPerPage');
      if (defaultSelect) defaultSelect.value = data.settings.defaultItemsPerPage;
    }

    await loadAllData();
    console.log('Manager: Dados carregados');
    setupEventListeners();
    console.log('Manager: Event listeners configurados');
    loadSettings();
    console.log('Manager: Inicialização completa');
    await maybeShowWhatsNewModal();
  }

  // --- Função auxiliar de Paginação ---
  function getPaginatedSlice(tabId, filteredArray) {
    const defaultSelect = document.getElementById('defaultItemsPerPage');
    const localSelect = document.getElementById(`${tabId}ItemsPerPage`);
    
    // Sincroniza selects se recém renderizados
    if (localSelect && !localSelect.dataset.initialized) {
      localSelect.value = defaultSelect ? defaultSelect.value : '24';
      localSelect.dataset.initialized = 'true';
    }

    if (!localSelect || localSelect.value === 'all') {
      const navEl = document.getElementById(`${tabId}PageNav`);
      if (navEl) navEl.innerHTML = '';
      return filteredArray;
    }

    const perPage = parseInt(localSelect.value, 10) || 24;
    const totalItems = filteredArray.length;
    let totalPages = Math.ceil(totalItems / perPage);
    if (totalPages < 1) totalPages = 1;

    let cPage = currentPages[tabId] || 1;
    if (cPage > totalPages) cPage = totalPages;
    if (cPage < 1) cPage = 1;
    currentPages[tabId] = cPage;

    const navEl = document.getElementById(`${tabId}PageNav`);
    if (navEl) {
      if (totalItems === 0 || totalPages <= 1) {
        navEl.innerHTML = '';
      } else {
        const prevStyle = cPage === 1 ? 'opacity: 0.5; cursor: not-allowed;' : 'cursor: pointer;';
        const nextStyle = cPage === totalPages ? 'opacity: 0.5; cursor: not-allowed;' : 'cursor: pointer;';
        navEl.innerHTML = `
          <button class="btn btn-secondary btn-sm page-nav-prev" data-target="${tabId}" style="${prevStyle}">&laquo; Anterior</button>
          <span style="margin: 0 10px; font-weight: bold;">Página ${cPage} de ${totalPages}</span>
          <button class="btn btn-secondary btn-sm page-nav-next" data-target="${tabId}" style="${nextStyle}">Próxima &raquo;</button>
        `;
      }
    }

    const startIndex = (cPage - 1) * perPage;
    return filteredArray.slice(startIndex, startIndex + perPage);
  }

  // Carregar todos os dados
  async function loadAllData() {
    console.log('Manager: Carregando todos os dados...');
    await loadMangas();
    console.log('Manager: Mangás carregados');
    await loadSites();
    console.log('Manager: Sites carregados');
    await loadHistory();
    console.log('Manager: Histórico carregado');
    await updateFileName();
    console.log('Manager: Nome do arquivo atualizado');
    await loadStatistics();
    console.log('Manager: Estatísticas carregadas');
    updateExportSizesInfo();
  }

  // Configurar event listeners
  function setupEventListeners() {
    // Tabs
    tabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const tabName = btn.dataset.tab;
        switchTab(tabName);
      });
    });

    // Ações gerais
    exportDataBtn.addEventListener('click', exportData);
    importDataBtn.addEventListener('click', () => importFileInput.click());
    importFileInput.addEventListener('change', importData);

    // Mangás
    searchMangaInput.addEventListener('input', filterMangas);
    statusFilter.addEventListener('change', filterMangas);
    ratingFilter.addEventListener('change', filterMangas);
    mangasSortBy.addEventListener('change', handleMangaSortChange);
    mangasSortOrder.addEventListener('change', handleMangaSortChange);
    addMangaBtn.addEventListener('click', () => openModal(addMangaModal));

    // Sites
    addSiteBtn.addEventListener('click', () => openModal(addSiteModal));
    saveSiteBtn.addEventListener('click', saveSite);
    cancelSiteBtn.addEventListener('click', () => closeModal(addSiteModal));

    // Filtros de Sites
    window.currentSiteFilter = 'all';
    document.querySelectorAll('.site-filter-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('.site-filter-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        window.currentSiteFilter = e.target.dataset.filter;
        loadSites();
      });
    });

    // Exportar Card de Estatísticas
    exportStatsCardBtn?.addEventListener('click', () => {
      const data = StorageManager.getData();
      if (data.settings && data.settings.nickname) {
        exportStatsCard(data.settings.nickname);
      } else {
        openModal(statsCardModal);
      }
    });
    cancelStatsCardBtn?.addEventListener('click', () => closeModal(statsCardModal));
    generateCardBtn?.addEventListener('click', () => {
      const name = readerNameInput.value.trim();
      if (!name) {
        showNotification('Por favor, digite seu nome de leitor!', true);
        return;
      }
      exportStatsCard(name);
      closeModal(statsCardModal);
    });

    // Histórico
    // historyFilter.addEventListener('change', loadHistory); // Removido - agora usa historyPeriodFilter

    // Configurações e Backup
    autoDetectCheckbox.addEventListener('change', saveSettings);
    nicknameInput.addEventListener('blur', saveSettings);
    selectFileBtn.addEventListener('click', selectFile);
    clearAllDataBtn.addEventListener('click', clearAllData);

    const defaultItemsSelect = document.getElementById('defaultItemsPerPage');
    if (defaultItemsSelect) {
      defaultItemsSelect.addEventListener('change', () => {
        saveSettings();
        document.querySelectorAll('.per-page-select').forEach(select => {
          if (select !== defaultItemsSelect) {
            select.value = defaultItemsSelect.value;
            const tabId = select.id.replace('ItemsPerPage', '');
            currentPages[tabId] = 1;
          }
        });
        loadMangas();
        loadSites();
        loadHistory();
      });
    }

    document.querySelectorAll('.per-page-select').forEach(select => {
      if (select.id !== 'defaultItemsPerPage') {
        select.addEventListener('change', (e) => {
          const tabId = e.target.id.replace('ItemsPerPage', '');
          currentPages[tabId] = 1;
          if (tabId === 'mangas') loadMangas();
          else if (tabId === 'sites') loadSites();
          else if (tabId === 'history') loadHistory();
        });
      }
    });

    document.body.addEventListener('click', (e) => {
      if (e.target.classList.contains('page-nav-prev')) {
        const tabId = e.target.dataset.target;
        if (currentPages[tabId] && currentPages[tabId] > 1) {
          currentPages[tabId]--;
          if (tabId === 'mangas') loadMangas();
          else if (tabId === 'sites') loadSites();
          else if (tabId === 'history') loadHistory();
        }
      } else if (e.target.classList.contains('page-nav-next')) {
        const tabId = e.target.dataset.target;
        if (e.target.style.cursor !== 'not-allowed') {
          currentPages[tabId]++;
          if (tabId === 'mangas') loadMangas();
          else if (tabId === 'sites') loadSites();
          else if (tabId === 'history') loadHistory();
        }
      }
    });

    const exportJsonBtn = document.getElementById('exportJsonBtn');
    const exportXmlBtn = document.getElementById('exportXmlBtn');
    const importBackupBtn = document.getElementById('importBackupBtn');
    const importBackupInput = document.getElementById('importBackupInput');

    exportJsonBtn?.addEventListener('click', () => {
      const dataStr = StorageManager.exportData();
      downloadStringAsFile(dataStr, generateBackupFilename('json'), 'application/json');
    });

    exportXmlBtn?.addEventListener('click', () => {
      const dataStr = StorageManager.exportToXML();
      downloadStringAsFile(dataStr, generateBackupFilename('xml'), 'application/xml');
    });

    importBackupBtn?.addEventListener('click', () => {
      importBackupInput.click();
    });

    importBackupInput?.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = async (event) => {
        const content = event.target.result;
        let success = false;
        if (file.name.endsWith('.xml')) {
          success = await StorageManager.importFromXML(content);
        } else {
          success = await StorageManager.importData(content);
        }

        if (success) {
          showNotification('Backup restaurado com sucesso!');
          location.reload(); // Recarrega para popular todas as abas perfeitamente
        } else {
          showNotification('Falha ao restaurar backup. Verifique o formato.', true);
        }
      };
      reader.readAsText(file);
      importBackupInput.value = '';
    });

    const donatePixManagerBtn = document.getElementById('donatePixManagerBtn');
    let donationManagerHoverShown = false;

    function openDonationFlow() {
      const confirmMsg = 'Você será redirecionado para doar via PayPal ao projeto MangaTracker. Deseja continuar?';
      if (confirm(confirmMsg)) {
        window.open('https://www.paypal.com/donate/?hosted_button_id=3VK8AGZ59P6WG', '_blank');
      }
    }

    donatePixManagerBtn?.addEventListener('mouseenter', () => {
      if (donationManagerHoverShown) return;
      donationManagerHoverShown = true;
      alert('Para proteger sua leitura de sites que caem e links que somem, eu trago ate você o MangaTracker. 📖\n\n' +
        'E para que o projeto continue existindo, ele precisa de energia — e essa energia vem de você!  o que \n' +
        'É o que chamamos de troca equivalente! \n\n' +
        'Uma doação simbólica via PayPal é o sacrifício ideal para mantermos essa ferramenta viva e livre e sem anúncios para todos. ⚙️🔥\n\n' +
        'Vamos manter esse projeto de pé juntos? 🙏');
      openDonationFlow();
    });
    donatePixManagerBtn?.addEventListener('click', () => {
      openDonationFlow();
    });

    // Patentes
    userRankHeader?.addEventListener('click', openPatentesModal);
    closePatentesBtn?.addEventListener('click', () => closeModal(patentesListModal));

    closeWhatsNewBtn?.addEventListener('click', acknowledgeWhatsNew);
    confirmWhatsNewBtn?.addEventListener('click', acknowledgeWhatsNew);

    // Modal de adicionar mangá

    // Modal de adicionar mangá
    saveMangaBtn.addEventListener('click', saveManga);
    cancelMangaBtn.addEventListener('click', () => closeModal(addMangaModal));

    // Modal de editar título
    saveTitleBtn.addEventListener('click', saveTitle);
    cancelTitleBtn.addEventListener('click', () => closeModal(editTitleModal));

    // Fechar modais ao clicar no X
    document.querySelectorAll('.close-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        closeModal(btn.closest('.modal'));
      });
    });

    // Fechar modais ao clicar fora
    document.querySelectorAll('.modal').forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          closeModal(modal);
        }
      });
    });
  }

  // Trocar tab
  async function switchTab(tabName) {
    tabBtns.forEach(btn => btn.classList.remove('active'));
    tabContents.forEach(content => content.classList.remove('active'));

    const activeBtn = document.querySelector(`[data-tab="${tabName}"]`);
    const activeContent = document.getElementById(`${tabName}Tab`);

    if (activeBtn) activeBtn.classList.add('active');
    if (activeContent) activeContent.classList.add('active');

    // Re-carregar dados ao trocar de aba para manter tudo sincronizado sem F5
    console.log(`Manager: Trocando para aba ${tabName}, recarregando dados...`);
    await StorageManager.loadData();
    await loadAllData();
  }

  function getMangaSortSettings() {
    const data = StorageManager.getData();
    const settings = data.settings || {};
    return {
      by: settings.mangaSortBy || 'readCount',
      order: settings.mangaSortOrder || 'desc'
    };
  }

  function getRatingWeight(rating) {
    const ratingMap = {
      'BRABISSIMO': 6,
      'brabo': 5,
      'brabin': 4,
      'fraquinho': 3,
      'fraco': 2,
      'fracassado': 1
    };
    return ratingMap[rating] || 0;
  }

  function getStatusWeight(status) {
    const statusMap = {
      'lido': 4,
      'lendo': 3,
      'vou ler': 2,
      'dropei': 1
    };
    return statusMap[status] || 0;
  }

  function getMangaReadCount(manga, history) {
    if (!manga || !Array.isArray(history)) return 0;
    return history.reduce((total, entry) => {
      return entry.mangaId === manga.id ? total + 1 : total;
    }, 0);
  }

  function sortMangas(mangas, history) {
    const { by, order } = getMangaSortSettings();
    const factor = order === 'asc' ? 1 : -1;

    return [...mangas].sort((a, b) => {
      let valueA = 0;
      let valueB = 0;

      if (by === 'readCount') {
        valueA = getMangaReadCount(a, history);
        valueB = getMangaReadCount(b, history);
      } else if (by === 'date') {
        valueA = new Date(a.lastReadAt || a.addedAt || 0).getTime() || 0;
        valueB = new Date(b.lastReadAt || b.addedAt || 0).getTime() || 0;
      } else if (by === 'status') {
        valueA = getStatusWeight(a.status || 'lendo');
        valueB = getStatusWeight(b.status || 'lendo');
      } else if (by === 'rating') {
        valueA = getRatingWeight(a.rating || '');
        valueB = getRatingWeight(b.rating || '');
      }

      if (valueA === valueB) {
        return (a.title || '').localeCompare(b.title || '', 'pt-BR') * factor;
      }

      return (valueA - valueB) * factor;
    });
  }

  async function maybeShowWhatsNewModal() {
    if (!whatsNewModal) return;
    const data = StorageManager.getData();
    const settings = data.settings || {};
    if (settings.lastSeenVersion === APP_VERSION) return;
    openModal(whatsNewModal);
  }

  async function acknowledgeWhatsNew() {
    const data = StorageManager.getData();
    const settings = data.settings || {};
    settings.lastSeenVersion = APP_VERSION;
    await StorageManager.updateSettings(settings);
    closeModal(whatsNewModal);
  }

  async function loadMangas(filter = '') {
    console.log('Manager: Carregando mangás...');
    const data = StorageManager.getData();
    console.log('Manager: Dados do storage:', data);
    let mangas = data.mangas;

    // Aplicar filtro de busca por texto
    if (filter) {
      mangas = mangas.filter(m =>
        m.title.toLowerCase().includes(filter.toLowerCase())
      );
    }

    // Aplicar filtro de status
    const statusFilterValue = statusFilter.value;
    if (statusFilterValue !== 'all') {
      mangas = mangas.filter(m => (m.status || 'lendo') === statusFilterValue);
    }

    // Aplicar filtro de avaliação
    const ratingFilterValue = ratingFilter.value;
    if (ratingFilterValue !== 'all') {
      mangas = mangas.filter(m => (m.rating || '') === ratingFilterValue);
    }

    // Aplicar filtro de período
    const periodFilterValue = periodFilter.value;
    if (periodFilterValue !== 'all') {
      const now = new Date();
      let startDate, endDate;

      if (periodFilterValue === 'custom') {
        startDate = startDateFilter.value ? new Date(startDateFilter.value) : null;
        endDate = endDateFilter.value ? new Date(endDateFilter.value) : null;
      } else {
        if (periodFilterValue === 'today') {
          startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
        } else if (periodFilterValue === 'week') {
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          endDate = now;
        } else if (periodFilterValue === 'month') {
          startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          endDate = now;
        }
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

    // Aplicar ordenação
    mangas = sortMangas(mangas, data.history || []);

    // --- Atualizando contadores de Mangas ---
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
      mangasSummary.innerHTML = `
        <span style="color: #4ade80;">Lidos: ${cLido}</span> | 
        <span style="color: #00d2ff;">Lendo: ${cLendo}</span> | 
        <span style="color: #fbbf24;">Vou Ler: ${cVouLer}</span> | 
        <span style="color: #f87171;">Dropados: ${cDropado}</span>
      `;
    }

    const paginatedMangas = getPaginatedSlice('mangas', mangas);

    if (paginatedMangas.length === 0) {
      mangasList.textContent = '';
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'Nenhum mangá encontrado.';
      mangasList.appendChild(empty);
      return;
    }

    mangasList.textContent = '';
    paginatedMangas.forEach(manga => {
      const mangaCard = document.createElement('div');
      mangaCard.className = 'manga-card';
      mangaCard.dataset.id = manga.id;

      const mangaHeader = document.createElement('div');
      mangaHeader.className = 'manga-header';
      const title = document.createElement('h3');
      title.className = 'manga-title';
      title.textContent = manga.title;

      const site = data.sites.find(s => s.id === manga.siteId);
      const siteTag = document.createElement('span');
      siteTag.className = 'manga-site';
      siteTag.textContent = site ? site.name : 'Desconhecido';

      mangaHeader.append(title, siteTag);

      const mangaInfo = document.createElement('div');
      mangaInfo.className = 'manga-info';

      const badgesDiv = document.createElement('div');
      badgesDiv.style.display = 'flex';
      badgesDiv.style.gap = '8px';
      badgesDiv.style.marginBottom = '8px';

      const statusBadge = document.createElement('span');
      statusBadge.style.padding = '3px 8px';
      statusBadge.style.borderRadius = '4px';
      statusBadge.style.fontSize = '12px';
      statusBadge.style.fontWeight = 'bold';

      const statusMap = {
        'lendo': { text: 'Lendo', color: '#00d2ff', bg: 'rgba(0, 210, 255, 0.2)' },
        'lido': { text: 'Lido', color: '#4ade80', bg: 'rgba(74, 222, 128, 0.2)' },
        'vou ler': { text: 'Vou Ler', color: '#fbbf24', bg: 'rgba(251, 191, 36, 0.2)' },
        'dropei': { text: 'Dropei', color: '#f87171', bg: 'rgba(248, 113, 113, 0.2)' }
      };

      const statusDef = statusMap[manga.status] || statusMap['lendo'];
      statusBadge.textContent = statusDef.text;
      statusBadge.style.color = statusDef.color;
      statusBadge.style.backgroundColor = statusDef.bg;
      badgesDiv.appendChild(statusBadge);

      if (manga.rating) {
        const ratingBadge = document.createElement('span');
        ratingBadge.style.padding = '3px 8px';
        ratingBadge.style.borderRadius = '4px';
        ratingBadge.style.fontSize = '12px';
        ratingBadge.style.fontWeight = 'bold';
        ratingBadge.style.backgroundColor = 'rgba(255, 255, 255, 0.1)';
        ratingBadge.style.color = '#fff';

        const ratingMap = {
          'BRABISSIMO': 'BRABÍSSIMO 🔥',
          'brabo': 'Brabo',
          'brabin': 'Brabin',
          'fraquinho': 'Fraquinho',
          'fraco': 'Fraco',
          'fracassado': 'Fracassado'
        };
        ratingBadge.textContent = ratingMap[manga.rating] || manga.rating;
        badgesDiv.appendChild(ratingBadge);
      }

      mangaInfo.appendChild(badgesDiv);

      const urlInfo = document.createElement('p');
      const strong = document.createElement('strong');
      strong.textContent = 'URL:';
      urlInfo.appendChild(strong);
      urlInfo.appendChild(document.createTextNode(' '));

      const urlText = document.createElement('span');
      urlText.style.fontSize = '11px';
      urlText.style.color = '#888';
      urlText.style.wordBreak = 'break-all';
      urlText.textContent = manga.url || 'URL inválida';
      urlInfo.appendChild(urlText);
      mangaInfo.appendChild(urlInfo);

      const lastChapter = document.createElement('p');
      if (manga.lastChapterRead) {
        lastChapter.innerHTML = '<strong>Último capítulo lido:</strong> ' + escapeHtml(manga.lastChapterRead);
      } else {
        lastChapter.className = 'info-missing';
        lastChapter.innerHTML = '<strong>Último capítulo lido:</strong> Não informado';
      }
      mangaInfo.appendChild(lastChapter);

      if (manga.lastReadAt) {
        const lastRead = document.createElement('p');
        lastRead.innerHTML = '<strong>Última leitura:</strong> ' + escapeHtml(formatDate(manga.lastReadAt));
        mangaInfo.appendChild(lastRead);
      }

      const mangaActions = document.createElement('div');
      mangaActions.className = 'manga-actions';

      const openBtn = document.createElement('button');
      openBtn.className = 'btn btn-primary btn-view';
      openBtn.dataset.id = manga.id;
      openBtn.textContent = 'Abrir';

      const editBtn = document.createElement('button');
      editBtn.className = 'btn btn-secondary btn-edit-title';
      editBtn.dataset.id = manga.id;
      editBtn.textContent = 'Editar';

      const removeBtn = document.createElement('button');
      removeBtn.className = 'btn btn-danger btn-remove';
      removeBtn.dataset.id = manga.id;
      removeBtn.textContent = 'Remover';

      mangaActions.append(openBtn, editBtn, removeBtn);

      mangaCard.append(mangaHeader, mangaInfo, mangaActions);
      mangasList.appendChild(mangaCard);
    });

    // Event listeners para ações dos mangás
    mangasList.querySelectorAll('.btn-view').forEach(btn => {
      btn.addEventListener('click', () => viewManga(btn.dataset.id));
    });

    mangasList.querySelectorAll('.btn-edit-title').forEach(btn => {
      btn.addEventListener('click', () => openEditTitleModal(btn.dataset.id));
    });

    mangasList.querySelectorAll('.btn-remove').forEach(btn => {
      btn.addEventListener('click', () => removeManga(btn.dataset.id));
    });
  }

  function filterMangas() {
    loadMangas(searchMangaInput.value);
  }

  function renderMangas() {
    loadMangas(searchMangaInput.value);
  }

  function viewManga(mangaId) {
    const data = StorageManager.getData();
    const manga = data.mangas.find(m => m.id === mangaId);
    if (manga) {
      if (!isSafeUrl(manga.url)) {
        showNotification('URL inválida ou insegura: ' + manga.url, true);
        return;
      }
      window.open(manga.url, '_blank', 'noopener');
    }
  }

  async function checkMangaUpdates(mangaId) {
    const data = StorageManager.getData();
    const manga = data.mangas.find(m => m.id === mangaId);
    if (!manga) {
      showNotification('Mangá não encontrado!', true);
      return;
    }

    console.log('checkMangaUpdates: Iniciando para', manga.title, manga.url);
    showNotification('Verificando atualizações...');

    try {
      // Buscar a página do mangá
      if (!isSafeUrl(manga.url)) {
        showNotification('URL inválida ou insegura: ' + manga.url, true);
        return;
      }

      const response = await fetch(manga.url, { method: 'GET', mode: 'cors' });
      console.log('checkMangaUpdates: resposta HTTP', response.status);

      if (!response.ok) {
        throw new Error(`Erro HTTP: ${response.status}`);
      }

      if (!response.ok) {
        throw new Error(`Erro HTTP: ${response.status}`);
      }

      const html = await response.text();
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');

      // Procurar por links de capítulos
      const chapterLinks = doc.querySelectorAll('a[href]');
      const chapterNumbers = [];

      chapterLinks.forEach(link => {
        const href = link.href;
        const url = new URL(href, manga.url); // Resolver URL relativa

        // Padrões comuns para capítulos
        const patterns = [
          /(?:capitulo|chapter|cap|ch|ler|read|episode|ep)(?:[-_]?|.*?\/)(\d+(?:\.\d+)?)(?:\/|$|\?)/i,
          /\/(\d+(?:\.\d+)?)(?:\/|$)/  // Para URLs como /123/
        ];

        for (const pattern of patterns) {
          const match = url.pathname.match(pattern);
          if (match) {
            const num = parseFloat(match[1]);
            if (!isNaN(num)) {
              chapterNumbers.push(num);
            }
          }
        }
      });

      console.log('checkMangaUpdates: capítulos detectados', chapterNumbers);

      if (chapterNumbers.length === 0) {
        showNotification('Nenhum capítulo encontrado na página.', true);
        return;
      }

      // Encontrar o capítulo mais alto
      const latestChapter = Math.max(...chapterNumbers);
      const previousLatest = manga.latestChapter || 0;
      const lastRead = parseFloat(manga.lastChapterRead) || 0;

      // Atualizar latestChapter
      await StorageManager.updateManga(mangaId, { latestChapter });

      // Calcular novos capítulos
      const newChapters = latestChapter - lastRead;
      const newSinceLastCheck = latestChapter - previousLatest;

      if (newChapters > 0) {
        showNotification(`Encontrados ${newChapters} novos capítulos! (até ${latestChapter})`);
      } else if (newSinceLastCheck > 0) {
        showNotification(`Atualização: capítulo ${latestChapter} disponível.`);
      } else {
        showNotification('Nenhuma atualização encontrada.');
      }

      // Recarregar lista para mostrar atualização
      await loadMangas(searchMangaInput.value);

    } catch (error) {
      console.error('Erro ao verificar atualizações:', error);
      showNotification('Erro ao verificar atualizações. Tente novamente.', true);
    }
  }

  async function removeManga(mangaId) {
    if (!confirm('Tem certeza que deseja remover este mangá?')) return;

    await StorageManager.removeManga(mangaId);
    await loadMangas();
    showNotification('Mangá removido!');
  }

  function openEditTitleModal(mangaId) {
    const data = StorageManager.getData();
    const manga = data.mangas.find(m => m.id === mangaId);
    if (!manga) return;

    editingMangaId = mangaId;
    editTitleInput.value = manga.title;
    editStatusSelect.value = manga.status || 'lendo';
    editRatingSelect.value = manga.rating || '';
    openModal(editTitleModal);
  }

  async function saveTitle() {
    if (!editingMangaId) return;

    const newTitle = editTitleInput.value.trim();
    const newStatus = editStatusSelect.value;
    const newRating = editRatingSelect.value;

    if (!newTitle) {
      showNotification('Digite um título válido!', true);
      return;
    }

    await StorageManager.updateManga(editingMangaId, { title: newTitle, status: newStatus, rating: newRating });
    closeModal(editTitleModal);
    await loadMangas();
    showNotification('Mangá atualizado com sucesso!');
    editingMangaId = null;
  }

  function openEditMangaModal(mangaId) {

    editingMangaId = mangaId;
    editMangaTitleInput.value = manga.title;
    editMangaUrlInput.value = manga.url;
    editLastChapterReadInput.value = manga.lastChapterRead || '';
    editLatestChapterInput.value = manga.latestChapter || '';

    openModal(editMangaModal);
  }

  async function saveEditManga() {
    if (!editingMangaId) return;

    const lastChapterRead = editLastChapterReadInput.value.trim();
    const latestChapter = editLatestChapterInput.value.trim();

    // Validar se valores são números válidos
    if (lastChapterRead && isNaN(parseFloat(lastChapterRead))) {
      showNotification('Último capítulo lido deve ser um número válido!', true);
      return;
    }

    if (latestChapter && isNaN(parseFloat(latestChapter))) {
      showNotification('Capítulo mais recente deve ser um número válido!', true);
      return;
    }

    // Preparar objeto de atualização
    const updates = {};
    if (lastChapterRead) {
      updates.lastChapterRead = parseFloat(lastChapterRead);
    }
    if (latestChapter) {
      updates.latestChapter = parseFloat(latestChapter);
    }

    if (Object.keys(updates).length === 0) {
      showNotification('Preencha pelo menos um campo!', true);
      return;
    }

    await StorageManager.updateManga(editingMangaId, updates);
    closeModal(editMangaModal);
    await loadMangas(searchMangaInput.value);
    showNotification('Mangá atualizado com sucesso!');
    editingMangaId = null;
  }

  async function saveManga() {
    const title = mangaTitleInput.value.trim();
    const url = mangaUrlInput.value.trim();
    const siteId = mangaSiteSelect.value;
    const status = mangaStatusSelect.value;
    const rating = mangaRatingSelect.value;

    if (!title || !url || !siteId) {
      showNotification('Preencha os campos obrigatórios (Título, URL e Site)!', true);
      return;
    }

    await StorageManager.addManga({ title, url, siteId, status, rating });
    closeModal(addMangaModal);
    await loadMangas();
    showNotification('Mangá adicionado!');

    // Limpar form
    mangaTitleInput.value = '';
    mangaUrlInput.value = '';
    mangaSiteSelect.value = '';
    mangaStatusSelect.value = 'lendo';
    mangaRatingSelect.value = '';
  }

  // ===== SITES =====
  async function loadSites() {
    const data = StorageManager.getData();
    let sites = data.sites;

    // Atualizar select de sites no modal de mangás
    mangaSiteSelect.innerHTML = '';
    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = 'Selecione um site';
    mangaSiteSelect.appendChild(defaultOption);

    data.sites.forEach(site => {
      const option = document.createElement('option');
      option.value = site.id;
      option.textContent = site.name;
      mangaSiteSelect.appendChild(option);
    });

    // Filtros
    if (window.currentSiteFilter === 'native') sites = sites.filter(s => s.isNative);
    if (window.currentSiteFilter === 'custom') sites = sites.filter(s => !s.isNative);
    if (window.currentSiteFilter === 'favorites') sites = sites.filter(s => s.isFavorite);

    // Ordenar (Favoritos primeiro, depois por nome)
    sites.sort((a, b) => (b.isFavorite ? 1 : 0) - (a.isFavorite ? 1 : 0) || a.name.localeCompare(b.name));

    // --- Atualizando contadores de Sites ---
    const sitesSummary = document.getElementById('sitesSummary');
    if (sitesSummary) {
      sitesSummary.innerHTML = `
        <span style="color: #667eea;">Total de Sites Listados: ${sites.length}</span>
      `;
    }

    const paginatedSites = getPaginatedSlice('sites', sites);

    if (paginatedSites.length === 0) {
      sitesList.textContent = '';
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'Nenhum site encontrado para o filtro atual.';
      sitesList.appendChild(empty);
      return;
    }

    sitesList.textContent = '';
    paginatedSites.forEach(site => {
      const siteCard = document.createElement('div');
      siteCard.className = 'site-card';
      siteCard.dataset.id = site.id;
      if (site.isNative) siteCard.style.borderLeft = '4px solid #667eea';

      const siteInfo = document.createElement('div');
      siteInfo.className = 'site-info';

      const heading = document.createElement('h3');
      heading.textContent = site.name + (site.isNative ? ' (Oficial)' : '');
      siteInfo.appendChild(heading);

      const url = document.createElement('p');
      const link = document.createElement('a');
      link.href = site.home || (site.url.startsWith('http') ? site.url : `https://${site.url}`);
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = site.url;
      link.style.color = '#4299e1';
      link.style.textDecoration = 'none';

      link.addEventListener('mouseover', () => link.style.textDecoration = 'underline');
      link.addEventListener('mouseout', () => link.style.textDecoration = 'none');

      url.appendChild(link);
      siteInfo.appendChild(url);

      if (site.pattern) {
        const pattern = document.createElement('p');
        const small = document.createElement('small');
        small.textContent = `Padrão: ${site.pattern}`;
        pattern.appendChild(small);
        siteInfo.appendChild(pattern);
      }

      siteCard.appendChild(siteInfo);

      const siteActions = document.createElement('div');
      siteActions.className = 'site-actions';

      // Favorite btn
      const favBtn = document.createElement('button');
      favBtn.className = 'btn btn-secondary btn-fav-site';
      favBtn.dataset.id = site.id;
      favBtn.textContent = site.isFavorite ? '⭐' : '☆';
      siteActions.appendChild(favBtn);

      if (site.isNative) {
        // Toggle btn para nativos
        const toggleBtn = document.createElement('button');
        toggleBtn.className = site.isActive ? 'btn btn-primary btn-toggle-site' : 'btn btn-secondary btn-toggle-site';
        toggleBtn.dataset.id = site.id;
        toggleBtn.textContent = site.isActive ? 'Desativar Rastreamento' : 'Ativar Rastreamento';
        siteActions.appendChild(toggleBtn);
      } else {
        // Remove btn para sites fechados
        const removeBtn = document.createElement('button');
        removeBtn.className = 'btn btn-danger btn-remove-site';
        removeBtn.dataset.id = site.id;
        removeBtn.textContent = 'Remover';
        siteActions.appendChild(removeBtn);
      }

      siteCard.appendChild(siteActions);
      sitesList.appendChild(siteCard);
    });

    // Event listeners
    sitesList.querySelectorAll('.btn-remove-site').forEach(btn => {
      btn.addEventListener('click', () => removeSite(btn.dataset.id));
    });

    sitesList.querySelectorAll('.btn-fav-site').forEach(btn => {
      btn.addEventListener('click', async () => {
        const site = data.sites.find(s => s.id === btn.dataset.id);
        await StorageManager.updateSite(site.id, { isFavorite: !site.isFavorite });
        loadSites();
      });
    });

    sitesList.querySelectorAll('.btn-toggle-site').forEach(btn => {
      btn.addEventListener('click', async () => {
        const site = data.sites.find(s => s.id === btn.dataset.id);
        await StorageManager.updateSite(site.id, { isActive: !site.isActive });
        loadSites();
      });
    });
  }

  async function saveSite() {
    const name = siteNameInput.value.trim();
    const url = siteUrlInput.value.trim();
    const pattern = sitePatternInput.value.trim();

    if (!name || !url) {
      showNotification('Preencha o nome e URL do site!', true);
      return;
    }

    try {
      const parsedUrl = new URL(url);
      const origin = `${parsedUrl.protocol}//*.${parsedUrl.hostname.replace(/^www\./, '')}/*`;

      const granted = await new Promise(resolve => {
        chrome.permissions.request({
          origins: [origin]
        }, resolve);
      });

      if (!granted) {
        showNotification('Permissão negada! Não foi possível adicionar.', true);
        return;
      }

      const newSite = await StorageManager.addSite({ name, url, pattern });

      try {
        await chrome.scripting.registerContentScripts([{
          id: `site_${newSite.id}`,
          js: ["js/content.js"],
          matches: [origin],
          runAt: "document_idle"
        }]);
      } catch (e) {
        console.log('Script dinâmico já registrado ou erro:', e);
      }
    } catch (e) {
      showNotification('URL inválida!', true);
      return;
    }

    closeModal(addSiteModal);
    await loadSites();
    showNotification('Site adicionado com permissões ativas!');

    // Limpar form
    siteNameInput.value = '';
    siteUrlInput.value = '';
    sitePatternInput.value = '';
  }

  async function removeSite(siteId) {
    if (!confirm('Tem certeza que deseja remover este site?')) return;

    await StorageManager.removeSite(siteId);

    try {
      await chrome.scripting.unregisterContentScripts({ ids: [`site_${siteId}`] });
    } catch (e) {
      console.log('Erro ao desregistrar script:', e);
    }

    await loadSites();
    showNotification('Site removido!');
  }

  // ===== HISTÓRICO =====
  async function loadHistory() {
    const data = StorageManager.getData();
    console.log('loadHistory: dados de histórico brutos', data.history);
    let history = [...data.history];

    // Filtrar por período
    const periodFilterValue = historyPeriodFilter.value;
    const now = new Date();

    if (periodFilterValue === 'custom') {
      const startDate = historyStartDate.value ? new Date(historyStartDate.value) : null;
      const endDate = historyEndDate.value ? new Date(historyEndDate.value) : null;

      if (startDate || endDate) {
        history = history.filter(h => {
          const readDate = new Date(h.readAt);
          if (startDate && readDate < startDate) return false;
          if (endDate && readDate > endDate) return false;
          return true;
        });
      }
    } else if (periodFilterValue === 'today') {
      const today = now.toDateString();
      history = history.filter(h => new Date(h.readAt).toDateString() === today);
    } else if (periodFilterValue === 'week') {
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      history = history.filter(h => new Date(h.readAt) >= weekAgo);
    } else if (periodFilterValue === 'month') {
      const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      history = history.filter(h => new Date(h.readAt) >= monthAgo);
    }

    const paginatedHistory = getPaginatedSlice('history', history);

    if (paginatedHistory.length === 0) {
      historyList.textContent = '';
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'Nenhuma leitura registrada ainda.';
      historyList.appendChild(empty);
      return;
    }

    historyList.textContent = '';
    paginatedHistory.forEach(item => {
      const historyItem = document.createElement('div');
      historyItem.className = 'history-item';

      const historyInfo = document.createElement('div');
      historyInfo.className = 'history-info';

      const title = document.createElement('h4');
      title.textContent = item.title;
      historyInfo.appendChild(title);

      const chapter = document.createElement('p');
      chapter.textContent = `Capítulo: ${item.chapter}`;
      historyInfo.appendChild(chapter);

      const linkP = document.createElement('p');
      const link = document.createElement('a');
      if (isSafeUrl(item.url)) {
        link.href = item.url;
      } else {
        link.href = '#';
      }
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Abrir capítulo';
      linkP.appendChild(link);
      historyInfo.appendChild(linkP);

      historyItem.appendChild(historyInfo);

      const historyDate = document.createElement('div');
      historyDate.className = 'history-date';
      historyDate.textContent = formatDate(item.readAt);
      historyItem.appendChild(historyDate);

      historyList.appendChild(historyItem);
    });
  }

  function renderHistory() {
    loadHistory();
  }

  // ===== ESTATÍSTICAS =====
  async function loadStatistics() {
    console.log('Manager: Carregando estatísticas...');
    const data = StorageManager.getData();
    const history = data.history || [];
    const mangas = data.mangas || [];

    // 1. Total de Mangás
    document.getElementById('totalMangasCount').textContent = mangas.length;

    // 2. Leituras (Diário, Semanal, Semana Anterior, Total)
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    // Início da semana (Últimos 7 dias)
    const rollingStartOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    rollingStartOfWeek.setDate(rollingStartOfWeek.getDate() - 6);
    const startOfWeekTime = rollingStartOfWeek.getTime();

    // Início da semana calendário (Segunda-feira) - Mantido para outros fins se necessário
    const dayOfWeek = now.getDay();
    const diffToMonday = now.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1);
    const startOfThisWeek = new Date(now.getFullYear(), now.getMonth(), diffToMonday).getTime();

    const startOfLastWeek = startOfThisWeek - (7 * 24 * 60 * 60 * 1000);
    const endOfLastWeek = startOfThisWeek - 1;

    let todayCount = 0;
    let weekCount = 0; // Calendário
    let rollingWeekCount = 0; // Patente (Últimos 7 dias)
    let lastWeekCount = 0;

    history.forEach(item => {
      const readAt = new Date(item.readAt).getTime();

      if (readAt >= today) todayCount++;
      if (readAt >= startOfThisWeek) weekCount++;
      if (readAt >= startOfWeekTime) rollingWeekCount++;
      if (readAt >= startOfLastWeek && readAt <= endOfLastWeek) lastWeekCount++;
    });

    document.getElementById('todayReadsCount').textContent = todayCount;
    document.getElementById('weekReadsCount').textContent = weekCount;
    document.getElementById('totalReadsCount').textContent = history.length;
    // --- Cálculo de Histórico Semanal ---
    const weeklyHistoryList = document.getElementById('weeklyHistoryList');
    if (weeklyHistoryList) {
      weeklyHistoryList.innerHTML = '';
      
      // Agrupar histórico por semanas (Segunda a Domingo)
      const weeksData = {};
      
      history.forEach(item => {
        const date = new Date(item.readAt);
        const day = date.getDay();
        // Ajuste para encontrar a segunda-feira daquela data
        const diff = date.getDate() - (day === 0 ? 6 : day - 1);
        const monday = new Date(date.getFullYear(), date.getMonth(), diff, 0, 0, 0, 0);
        
        const weekKey = monday.getTime();
        if (!weeksData[weekKey]) {
          const sunday = new Date(monday);
          sunday.setDate(monday.getDate() + 6);
          sunday.setHours(23, 59, 59, 999);
          
          weeksData[weekKey] = {
            start: monday,
            end: sunday,
            count: 0
          };
        }
        weeksData[weekKey].count++;
      });
      
      // Ordenar semanas (mais recente primeiro)
      const sortedWeeks = Object.values(weeksData).sort((a, b) => b.start - a.start);
      
      if (sortedWeeks.length === 0) {
        weeklyHistoryList.innerHTML = '<p class="empty-state">Sem histórico de leitura semanal.</p>';
      } else {
        sortedWeeks.forEach(week => {
          const rank = RankManager.getRank(week.count);
          const weekItem = document.createElement('div');
          weekItem.className = 'weekly-history-item';
          
          const startDate = week.start.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
          const endDate = week.end.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
          
          weekItem.innerHTML = `
            <div class="weekly-info">
              <span class="weekly-date-range">${startDate} — ${endDate}</span>
              <span class="weekly-count-tag">${week.count} capítulos</span>
            </div>
            <div class="rank-badge-small">
              <img src="icons/patentes_icons/${rank.icon}" alt="Patente" class="rank-icon-small">
              <span class="rank-name-small">${rank.patente}</span>
            </div>
          `;
          weeklyHistoryList.appendChild(weekItem);
        });
      }
    }

    // --- Atualizar Nick e Patente no Cabeçalho ---
    const nickname = (data.settings && data.settings.nickname) ? data.settings.nickname : 'Leitor Anônimo';
    const rank = RankManager.getRank(rollingWeekCount);

    const userRankHeader = document.getElementById('userRankHeader');
    const rankNickname = document.getElementById('rankNickname');
    const headerRankIcon = document.getElementById('headerRankIcon');
    const headerRankName = document.getElementById('headerRankName');
    const headerRankDesc = document.getElementById('headerRankDesc');
    const headerRankWeekly = document.getElementById('headerRankWeekly');

    if (userRankHeader) {
      if (rankNickname) rankNickname.textContent = nickname;
      if (headerRankIcon) headerRankIcon.src = `icons/patentes_icons/${rank.icon}`;
      if (headerRankName) headerRankName.textContent = rank.patente;
      if (headerRankDesc) headerRankDesc.textContent = rank.descricao;
      if (headerRankWeekly) headerRankWeekly.textContent = `${rollingWeekCount} capítulos lidos nos últimos 7 dias`;
      userRankHeader.style.display = 'flex';
    }

    // 3. Top 10 Mangás Mais Lidos
    const counts = {};
    history.forEach(item => {
      counts[item.title] = (counts[item.title] || 0) + 1;
    });

    const sorted = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);

    const rankingList = document.getElementById('topMangasRanking');
    rankingList.innerHTML = '';

    if (sorted.length === 0) {
      rankingList.innerHTML = '<p class="empty-state">Sem dados de leitura.</p>';
    } else {
      sorted.forEach(([title, count], index) => {
        const item = document.createElement('div');
        item.className = 'ranking-item';

        // Calcular porcentagem para a barra de progresso (baseado no #1)
        const maxCount = sorted[0][1];
        const percent = (count / maxCount) * 100;

        item.innerHTML = `
          <div class="ranking-info">
            <span class="ranking-pos">${index + 1}º</span>
            <span class="ranking-title">${title}</span>
            <span class="ranking-count">${count} <small>leituras</small></span>
          </div>
          <div class="ranking-bar-container">
            <div class="ranking-bar" style="width: ${percent}%"></div>
          </div>
        `;
        rankingList.appendChild(item);
      });
    }
  }

  async function handleMangaSortChange() {
    const data = StorageManager.getData();
    const settings = data.settings || {};

    settings.mangaSortBy = mangasSortBy.value;
    settings.mangaSortOrder = mangasSortOrder.value;

    await StorageManager.updateSettings(settings);
    currentPages.mangas = 1;
    renderMangas();
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    const kb = bytes / 1024;
    if (kb < 1024) return `${kb.toFixed(2)} KB`;
    const mb = kb / 1024;
    return `${mb.toFixed(2)} MB`;
  }

  function updateExportSizesInfo() {
    if (!exportSizesInfo) return;
    const jsonData = StorageManager.exportData();
    const xmlData = StorageManager.exportToXML();
    const jsonBytes = new Blob([jsonData], { type: 'application/json' }).size;
    const xmlBytes = new Blob([xmlData], { type: 'application/xml' }).size;
    exportSizesInfo.textContent = `Tamanho estimado: JSON ${formatBytes(jsonBytes)} | XML ${formatBytes(xmlBytes)}`;
  }

  // ===== CONFIGURAÇÕES =====
  function loadSettings() {
    const data = StorageManager.getData();
    const settings = data.settings || {};

    autoDetectCheckbox.checked = settings.autoDetect !== false;
    if (nicknameInput) nicknameInput.value = settings.nickname || '';

    const defaultSelect = document.getElementById('defaultItemsPerPage');
    if (defaultSelect && settings.defaultItemsPerPage) {
      defaultSelect.value = settings.defaultItemsPerPage;
    }

    if (mangasSortBy) mangasSortBy.value = settings.mangaSortBy || 'readCount';
    if (mangasSortOrder) mangasSortOrder.value = settings.mangaSortOrder || 'desc';
  }

  async function saveSettings() {
    const data = StorageManager.getData();
    const settings = data.settings || {};

    settings.autoDetect = autoDetectCheckbox.checked;
    if (nicknameInput) settings.nickname = nicknameInput.value.trim();

    const defaultSelect = document.getElementById('defaultItemsPerPage');
    if (defaultSelect) settings.defaultItemsPerPage = defaultSelect.value;

    await StorageManager.updateSettings(settings);
    await loadStatistics();
    showNotification('Configurações salvas!');
  }

  async function selectFile() {
    const success = await StorageManager.selectFile();
    if (success) {
      await updateFileName();
      showNotification('Arquivo configurado!');
    }
  }

  async function updateFileName() {
    const fileName = await StorageManager.getFileName();
    currentFileName.textContent = fileName;
  }

  async function clearAllData() {
    if (!confirm('ATENÇÃO: Isso irá remover TODOS os dados (mangás, sites, histórico). Esta ação é irreversível. Deseja continuar?')) {
      return;
    }

    if (!confirm('Tem certeza absoluta? Digite SIM para confirmar:') ||
      prompt('Digite SIM em maiúsculas:') !== 'SIM') {
      return;
    }

    await StorageManager.clearAllData();
    await loadAllData();
    showNotification('Todos os dados foram removidos!');
  }

  // Helper function para gerar o nome do arquivo de backup
  function generateBackupFilename(extension) {
    const data = StorageManager.getData();
    let nick = 'User';
    if (data && data.settings && data.settings.nickname) {
      nick = data.settings.nickname.trim().replace(/[^a-zA-Z0-9_\-]/g, '') || 'User';
    }

    const date = new Date();
    const d = String(date.getDate()).padStart(2, '0');
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const y = String(date.getFullYear()).slice(-2);
    const h = String(date.getHours()).padStart(2, '0');
    const min = String(date.getMinutes()).padStart(2, '0');

    return `MangaTrackerBKUP_${nick}_dia${d}${m}${y}h${h}${min}.${extension}`;
  }

  // ===== EXPORTAR/IMPORTAR =====
  function exportData() {
    const data = StorageManager.exportData();
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = generateBackupFilename('json');
    a.click();
    URL.revokeObjectURL(url);
    showNotification('Dados exportados!');
  }

  async function importData(e) {
    const file = e.target.files[0];
    if (!file) return;

    try {
      const text = await file.text();
      const success = await StorageManager.importData(text);

      if (success) {
        showNotification('Dados importados com sucesso!');
        location.reload(); // Recarrega para popular todas as abas perfeitamente
      } else {
        showNotification('Erro ao importar dados!', true);
      }
    } catch (error) {
      showNotification('Erro ao ler arquivo!', true);
    }

    importFileInput.value = '';
  }

  // ===== PATENTES =====
  function openPatentesModal() {
    console.log('Manager: Abrindo modal de patentes');
    const data = StorageManager.getData();
    const history = data.history || [];
    
    // Calcular leituras dos últimos 7 dias
    const now = new Date();
    const startOfWeekTime = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime();
    let rollingWeekCount = 0;
    history.forEach(item => {
      if (new Date(item.readAt).getTime() >= startOfWeekTime) rollingWeekCount++;
    });

    const currentRank = RankManager.getRank(rollingWeekCount);
    
    patentesListContainer.innerHTML = '';
    
    RANKS_DATA.forEach(rank => {
      const isCurrent = rank.nivel === currentRank.nivel;
      const item = document.createElement('div');
      item.className = `patente-item ${isCurrent ? 'current-rank' : ''}`;
      
      const rangeText = rank.cap_semana === '0' ? '0' : 
                        rank.cap_semana.includes('+') ? `LÊ ${rank.cap_semana} por semana!!` :
                        `LÊ entre ${rank.cap_semana.replace('-', ' — ')} por semana!!`;

      item.innerHTML = `
        <div class="patente-icon-container">
          <img src="icons/patentes_icons/${rank.icon}" alt="${rank.patente}">
        </div>
        <div class="patente-info">
          <div class="patente-header-row">
            <span class="patente-name">${rank.patente}</span>
            <span class="patente-range">${rangeText}</span>
          </div>
          <p class="patente-func">${rank.descricao}</p>
        </div>
      `;
      patentesListContainer.appendChild(item);
      
      if (isCurrent) {
        setTimeout(() => {
          item.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 300);
      }
    });

    openModal(patentesListModal);
  }

  // ===== UTILITÁRIOS =====
  function openModal(modal) {
    modal.classList.add('active');
  }

  function closeModal(modal) {
    modal.classList.remove('active');
  }

  function showNotification(message, isError = false) {
    const color = isError ? '#f56565' : '#48bb78';
    const notification = document.createElement('div');
    notification.textContent = message;
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: ${color};
      color: white;
      padding: 16px 24px;
      border-radius: 8px;
      font-size: 14px;
      z-index: 10000;
      box-shadow: 0 4px 16px rgba(0,0,0,0.2);
      animation: slideIn 0.3s ease;
    `;
    document.body.appendChild(notification);

    setTimeout(() => {
      notification.style.animation = 'slideOut 0.3s ease';
      setTimeout(() => notification.remove(), 300);
    }, 3000);
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function downloadStringAsFile(content, filename, contentType) {
    const blob = new Blob([content], { type: contentType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function isSafeUrl(url) {
    try {
      const parsed = new URL(url);
      return ['http:', 'https:'].includes(parsed.protocol);
    } catch (e) {
      return false;
    }
  }

  function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  // Inicializar animações CSS
  const style = document.createElement('style');
  style.textContent = `
    @keyframes slideIn {
      from { transform: translateX(400px); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
      from { transform: translateX(0); opacity: 1; }
      to { transform: translateX(400px); opacity: 0; }
    }
  `;
  document.head.appendChild(style);

  // Event listeners para filtros de mangás
  statusFilter.addEventListener('change', () => renderMangas());
  periodFilter.addEventListener('change', () => {
    const isCustom = periodFilter.value === 'custom';
    dateRangeGroup.style.display = isCustom ? 'flex' : 'none';
    renderMangas();
  });
  startDateFilter.addEventListener('change', () => renderMangas());
  endDateFilter.addEventListener('change', () => renderMangas());
  clearFiltersBtn.addEventListener('click', () => {
    statusFilter.value = 'all';
    periodFilter.value = 'all';
    startDateFilter.value = '';
    endDateFilter.value = '';
    dateRangeGroup.style.display = 'none';
    renderMangas();
  });

  // Event listeners para filtros de histórico
  historyPeriodFilter.addEventListener('change', () => {
    const isCustom = historyPeriodFilter.value === 'custom';
    historyDateRangeGroup.style.display = isCustom ? 'flex' : 'none';
    renderHistory();
  });
  historyStartDate.addEventListener('change', () => renderHistory());
  historyEndDate.addEventListener('change', () => renderHistory());
  clearHistoryFiltersBtn.addEventListener('click', () => {
    historyPeriodFilter.value = 'all';
    historyStartDate.value = '';
    historyEndDate.value = '';
    historyDateRangeGroup.style.display = 'none';
    renderHistory();
  });

  // Event listeners para modal de ajuda
  helpBtn.addEventListener('click', () => {
    openModal(helpModal);
  });

  closeHelpBtn.addEventListener('click', () => {
    closeModal(helpModal);
  });

  helpModal.addEventListener('click', (e) => {
    if (e.target === helpModal) {
      closeModal(helpModal);
    }
  });

  // ===== EXPORTAR CARD DE ESTATÍSTICAS (SUPER TRUNFO) =====
  async function exportStatsCard(readerName) {
    showNotification('Gerando seu Card Super Trunfo...');

    const data = StorageManager.getData();
    const history = data.history || [];
    const now = new Date();

    // 1. Coleta de Dados
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).getTime();
    const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).getTime();
    const startOfYear = new Date(now.getFullYear(), 0, 1).getTime();

    let weekCount = 0;
    let monthCount = 0;
    let yearCount = 0;

    const counts = {};
    history.forEach(item => {
      const readAt = new Date(item.readAt).getTime();
      if (readAt >= oneWeekAgo) weekCount++;
      if (readAt >= oneMonthAgo) monthCount++;
      if (readAt >= startOfYear) yearCount++;

      counts[item.title] = (counts[item.title] || 0) + 1;
    });

    const avgPerDay = (monthCount / 30).toFixed(1);
    const topMangas = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    // 1.1 Coleta de Status
    const statusCounts = { 'lendo': 0, 'lido': 0, 'vou ler': 0, 'dropei': 0 };
    (data.mangas || []).forEach(m => {
      const s = m.status || 'lendo';
      if (statusCounts.hasOwnProperty(s)) statusCounts[s]++;
    });

    // 1.2 Calcular Patente
    const rank = RankManager.getRank(weekCount);

    // 2. Configuração do Canvas
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 500;
    canvas.height = 750;

    // Antialiasing melhorado
    ctx.imageSmoothingEnabled = true;

    // 3. Desenho do Fundo (Gradiente Premium)
    const bgGradient = ctx.createLinearGradient(0, 0, 500, 750);
    bgGradient.addColorStop(0, '#00d2ff');  // Azul
    bgGradient.addColorStop(0.5, '#9d50bb'); // Roxo
    bgGradient.addColorStop(1, '#f06292');   // Rosa
    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, 500, 750);

    // Adicionar textura de ruído/brilho sutil
    ctx.globalAlpha = 0.05;
    for (let i = 0; i < 1000; i++) {
      const x = Math.random() * 500;
      const y = Math.random() * 750;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, 1, 1);
    }
    ctx.globalAlpha = 1.0;

    // 4. Borda do Card
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 15;
    drawRoundedRect(ctx, 20, 20, 460, 710, 30);
    ctx.stroke();

    // 5. Corpo do Card (Glassmorphism) - Retornado para 680 e Y padronizado (não vazar)
    ctx.fillStyle = 'rgba(15, 17, 26, 0.85)';
    drawRoundedRect(ctx, 35, 35, 430, 680, 20);
    ctx.fill();

    // 6. Cabeçalho (Logo + CARD)
    const logoImg = new Image();
    logoImg.src = 'icons/logo_horizontal.png';

    const rankIconImg = new Image();
    rankIconImg.src = `icons/patentes_icons/${rank.icon}`;

    await Promise.all([
      new Promise(resolve => { logoImg.onload = resolve; logoImg.onerror = resolve; }),
      new Promise(resolve => { rankIconImg.onload = resolve; rankIconImg.onerror = resolve; })
    ]);

    const headerY = 38; // Ponto Y exato para iniciar 3px abaixo do vidro e não estourar pelo teto!
    if (logoImg.complete && logoImg.naturalWidth > 0) {
      const maxLogoWidth = 280;
      // Expansão máxima saudável (58px) que cabe no vão sem esbarrar nas bordas!
      const logoScale = Math.min(maxLogoWidth / logoImg.naturalWidth, 58 / logoImg.naturalHeight);
      const logoWidth = logoImg.naturalWidth * logoScale;
      const logoHeight = logoImg.naturalHeight * logoScale;

      const cardText = 'CARD';
      ctx.font = 'bold 30px Outfit, sans-serif'; // Leve acomodação da fonte para não brigar com as extremidades
      const textWidth = ctx.measureText(cardText).width;
      const spacing = 18; // Gap maior entre a logo e a fonte expandida
      const totalHeaderWidth = logoWidth + spacing + textWidth;
      const startX = (500 - totalHeaderWidth) / 2;

      // Alinhamento verticalizado pelo meio da logo
      const centerY = headerY + (logoHeight / 2);

      ctx.drawImage(logoImg, startX, headerY, logoWidth, logoHeight);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      // Ajustando texto "CARD" para alinhar exatamente no meio da logo
      ctx.fillText(cardText, startX + logoWidth + spacing, centerY + 8);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MANGA TRACKER CARD', 250, headerY + 20);
    }

    // 6.5 Identidade do Leitor (Nick + Patente)
    const identityBoxY = 104; // Descemos míseros 4 pixels pra criar o vão de respiro pro monstrão acima!
    const identityBoxHeight = 96; // Altura perfeitamente simétrica para o conteúdo
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    drawRoundedRect(ctx, 50, identityBoxY, 400, identityBoxHeight, 15);
    ctx.fill();

    // Nickname (Y baseline calculado para ficar exatamente após o padding superior)
    const identityY = identityBoxY + 31;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px Outfit, sans-serif';
    ctx.fillText(readerName.toUpperCase(), 250, identityY);

    // Patente Badge (Cálculo com padding X e distanciamento Y Exatos)
    const badgeText = rank.patente;
    ctx.font = '700 12px Outfit, sans-serif';
    const badgeTextWidth = ctx.measureText(badgeText).width;
    const badgeIconSize = 14;
    const badgeGap = 8;
    const badgeInnerPaddingX = 12; // Mesma margem para esquerda e direita!

    // Largura total: [pad 12] + [icone 14] + [gap 8] + [texto] + [pad 12]
    const badgeWidth = badgeInnerPaddingX + badgeIconSize + badgeGap + badgeTextWidth + badgeInnerPaddingX;
    const badgeX = (500 - badgeWidth) / 2;
    const badgeY = identityBoxY + 41; // Exatos 10px abaixo da fonte do Nick

    const badgeGrad = ctx.createLinearGradient(badgeX, 0, badgeX + badgeWidth, 0);
    badgeGrad.addColorStop(0, '#00d2ff');
    badgeGrad.addColorStop(1, '#9d50bb');
    ctx.fillStyle = badgeGrad;
    drawRoundedRect(ctx, badgeX, badgeY, badgeWidth, 26, 13);
    ctx.fill();

    if (rankIconImg.complete && rankIconImg.naturalWidth > 0) {
      // Ícone perfeitamente centralizado verticalmente na barra de 26px
      ctx.drawImage(rankIconImg, badgeX + badgeInnerPaddingX, badgeY + 6, badgeIconSize, badgeIconSize);
    }

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(badgeText, badgeX + badgeInnerPaddingX + badgeIconSize + badgeGap, badgeY + 17);

    // Descrição da Patente (Y baseline)
    const descY = badgeY + 41; // Exatos 10px abaixo da barra da patente
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = 'italic 12px Outfit, sans-serif';
    ctx.fillText(rank.descricao, 250, descY);

    // 7. Estatísticas Principais (Precisão milimétrica)
    const stats = [
      { label: 'Sexta-Feira à Quinta', value: weekCount, color: '#00d2ff', title: 'NA SEMANA' },
      { label: 'Últimos 30 Dias', value: monthCount, color: '#9d50bb', title: 'NO MÊS' },
      { label: 'Ano Atual', value: yearCount, color: '#f06292', title: 'NO ANO' }
    ];

    let currentY = 210;
    stats.forEach(stat => {
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = '10px Outfit, sans-serif';
      ctx.fillText(stat.title, 55, currentY); // Alinhado ao eixo X: 55

      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      drawRoundedRect(ctx, 50, currentY + 6, 400, 36, 8);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px Outfit, sans-serif';
      ctx.fillText(stat.value, 65, currentY + 31);
      ctx.font = '12px Outfit, sans-serif';
      ctx.fillText('capítulos lidos', 125, currentY + 31);

      currentY += 58;
    });

    // 8. Média Diária
    currentY = 390; // Isolado para garantir espaçamento
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    drawRoundedRect(ctx, 50, currentY, 400, 40, 10);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#00d2ff';
    ctx.font = 'bold 15px Outfit, sans-serif';
    ctx.fillText(`MÉDIA DE ${avgPerDay} LIDOS POR DIA`, 250, currentY + 26);

    // 8.5 Contagem de Status
    const statusY = 460;
    ctx.font = 'bold 10px Outfit, sans-serif';
    const sTexts = [
      { label: 'LENDO', count: statusCounts['lendo'] || 0, color: '#00d2ff' },
      { label: 'LIDO', count: statusCounts['lido'] || 0, color: '#4ade80' },
      { label: 'VOU LER', count: statusCounts['vou ler'] || 0, color: '#fbbf24' },
      { label: 'DROPEI', count: statusCounts['dropei'] || 0, color: '#f87171' }
    ];

    // Cálculo dinâmico para espalhar os status perfeitamente entre X=55 e X=445
    let totalTextWidth = 0;
    const sSizes = sTexts.map(s => {
      const wLabel = ctx.measureText(s.label).width;
      const wCount = ctx.measureText(s.count.toString()).width;
      const wTotal = wLabel + 4 + wCount; // 4px de gap entre label e numero
      totalTextWidth += wTotal;
      return { label: s.label, count: s.count, color: s.color, wLabel, wTotal };
    });

    const targetRowWidth = 390; // (445 margem direita - 55 margem esquerda)
    const gapBetweenItems = (targetRowWidth - totalTextWidth) / 3;

    let currentStatusX = 55;
    sSizes.forEach(s => {
      ctx.textAlign = 'left';
      ctx.fillStyle = s.color;
      ctx.fillText(s.label, currentStatusX, statusY);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(s.count, currentStatusX + s.wLabel + 4, statusY);
      currentStatusX += s.wTotal + gapBetweenItems;
    });

    // 9. Top 5 Mangás
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f06292';
    ctx.font = 'bold 15px Outfit, sans-serif';
    ctx.fillText('TOP 5 MANGÁS MAIS LIDOS', 55, 495);

    ctx.font = '13px Outfit, sans-serif';
    topMangas.forEach(([title, count], idx) => {
      const y = 525 + (idx * 22);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.fillText(`${idx + 1}º ${truncateString(title, 35)}`, 55, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${count} lidos`, 445, y);
      ctx.textAlign = 'left';
    });

    // 10. Links e Rodapé
    ctx.textAlign = 'center';
    const footerStartY = 645;

    ctx.fillStyle = '#00d2ff';
    ctx.font = 'bold 22px Outfit, sans-serif'; // Aumentado para 22px (Tamanho Premium)
    ctx.fillText('BAIXE A EXTENSÃO:', 250, footerStartY);

    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '16px Outfit, sans-serif';
    ctx.fillText('github.com/CriaTattoo/manga_tracker_extension', 250, footerStartY + 25);
    ctx.fillText('sites.google.com/view/mangatrackerext', 250, footerStartY + 42);

    // Rodapé / Assinatura do app
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.font = '12px Outfit, sans-serif';
    ctx.fillText(`Manga Tracker v${APP_VERSION} • Gerado em ${new Date().toLocaleDateString('pt-BR')}`, 250, 706);

    // 11. Download
    try {
      const link = document.createElement('a');
      const now = new Date();
      const dateStr = String(now.getDate()).padStart(2, '0') +
        String(now.getMonth() + 1).padStart(2, '0') +
        String(now.getFullYear()).slice(-2) +
        String(now.getHours()).padStart(2, '0') +
        String(now.getMinutes()).padStart(2, '0') +
        String(now.getSeconds()).padStart(2, '0');
      link.download = `MangaTracker_${dateStr}_${readerName.replace(/\s+/g, '_')}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      showNotification('🚀 Card gerado com sucesso!');
    } catch (err) {
      console.error('Erro ao gerar imagem:', err);
      showNotification('Erro ao gerar imagem. Verifique as permissões.', true);
    }
  }

  // Helper: Desenhar Retângulo Arredondado
  function drawRoundedRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  // Helper: Truncar Strings longas
  function truncateString(str, num) {
    if (str.length <= num) return str;
    return str.slice(0, num) + '...';
  }
});
