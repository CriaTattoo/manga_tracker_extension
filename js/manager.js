// Manager script - Manga Tracker Personal Library Journal
document.addEventListener('DOMContentLoaded', async () => {
  const isEn = window.isEn;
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
  const siteLanguageInput = document.getElementById('siteLanguageInput');
  const siteLanguageFilter = document.getElementById('siteLanguageFilter');
  const siteCategoryFilter = document.getElementById('siteCategoryFilter');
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
  const addMangaSitesContainer = document.getElementById('addMangaSitesContainer');
  const addMangaAddSiteRowBtn = document.getElementById('addMangaAddSiteRowBtn');
  const mangaStatusSelect = document.getElementById('mangaStatusSelect');
  const mangaRatingSelect = document.getElementById('mangaRatingSelect');
  const saveMangaBtn = document.getElementById('saveMangaBtn');
  const cancelMangaBtn = document.getElementById('cancelMangaBtn');

  // Modal de editar título e sites
  const editTitleModal = document.getElementById('editTitleModal');
  const editTitleInput = document.getElementById('editTitleInput');
  const editObsInput = document.getElementById('editObsInput');
  const editMangaSitesContainer = document.getElementById('editMangaSitesContainer');
  const editMangaAddSiteRowBtn = document.getElementById('editMangaAddSiteRowBtn');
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
  const exportStatsJsonBtn = document.getElementById('exportStatsJsonBtn');
  const patentesListModal = document.getElementById('patentesListModal');
  const patentesListContainer = document.getElementById('patentesListContainer');
  const closePatentesBtn = document.getElementById('closePatentesBtn');
  const whatsNewModal = document.getElementById('whatsNewModal');
  const closeWhatsNewBtn = document.getElementById('closeWhatsNewBtn');
  const confirmWhatsNewBtn = document.getElementById('confirmWhatsNewBtn');
  const userRankHeader = document.getElementById('userRankHeader');

  let editingMangaId = null;
  let currentPages = { mangas: 1, sites: 1, history: 1 };
  let currentWeeksData = {};
  let currentHistoryData = [];
  let importedSitesReferences = [];

  console.log('Manager: Elementos carregados');

  // Inicializar
  await init();

  async function init() {
    await loadSitesReferences();
    // Initialize the custom i18n module
    await I18n.init();
    I18n.setupSwitcher();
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

    // Re-render everything when language changes
    window.addEventListener('languageChanged', async () => {
      applyTranslations();
      await loadAllData();
    });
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
        const prevLabel = t('page_prev') || '&laquo; Anterior';
        const nextLabel = t('page_next') || 'Próxima &raquo;';
        const pageLabel = t('page_label') || 'Página';
        const ofLabel = t('page_of') || 'de';
        navEl.innerHTML = `
          <button class="btn btn-secondary btn-sm page-nav-prev" data-target="${tabId}" style="${prevStyle}">${prevLabel}</button>
          <span style="margin: 0 10px; font-weight: bold;">${pageLabel} ${cPage} ${ofLabel} ${totalPages}</span>
          <button class="btn btn-secondary btn-sm page-nav-next" data-target="${tabId}" style="${nextStyle}">${nextLabel}</button>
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
    addMangaBtn.addEventListener('click', () => {
      addMangaSitesContainer.innerHTML = '';
      addMangaSitesContainer.appendChild(createSiteRow('', '', true, 'addMangaPrimary'));
      openModal(addMangaModal);
    });

    // Adicionar linhas dinâmicas de sites nos modais
    addMangaAddSiteRowBtn.addEventListener('click', () => {
      addMangaSitesContainer.appendChild(createSiteRow('', '', false, 'addMangaPrimary'));
    });

    editMangaAddSiteRowBtn.addEventListener('click', () => {
      const hasRows = editMangaSitesContainer.children.length > 0;
      editMangaSitesContainer.appendChild(createSiteRow('', '', !hasRows, 'editMangaPrimary'));
    });

    // Sites
    addSiteBtn.addEventListener('click', () => openModal(addSiteModal));
    saveSiteBtn.addEventListener('click', saveSite);
    cancelSiteBtn.addEventListener('click', () => closeModal(addSiteModal));

    // Filtros de Sites
    window.currentSiteFilter = 'all';
    siteCategoryFilter?.addEventListener('change', (e) => {
      window.currentSiteFilter = e.target.value;
      loadSites();
    });

    siteLanguageFilter?.addEventListener('change', () => {
      loadSites();
    });

    // Exportar Estatísticas em JSON ou CSV
    exportStatsJsonBtn?.addEventListener('click', () => {
      try {
        const formatSelect = document.getElementById('statsExportFormat');
        const format = formatSelect ? formatSelect.value : 'json';

        const data = StorageManager.getData();
        const history = data.history || [];
        const mangas = data.mangas || [];
        const locale = getLocale();
        const isEnActive = isEn();

        // 1. Contadores básicos
        const totalMangasCount = mangas.length;
        const totalReadsCount = history.length;

        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        
        const dayOfWeek = now.getDay();
        const diffToMonday = now.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1);
        const startOfWeek = new Date(now.getFullYear(), now.getMonth(), diffToMonday);

        let dailyCount = 0;
        let weeklyCount = 0;

        history.forEach(entry => {
          if (!entry.readAt) return;
          const readAtDate = new Date(entry.readAt);
          if (isNaN(readAtDate)) return;

          if (readAtDate >= startOfToday) dailyCount++;
          if (readAtDate >= startOfWeek) weeklyCount++;
        });

        // 2. Histórico de XP Semanais com detalhe por dia
        const weeksData = {};
        history.forEach(item => {
          const date = new Date(item.readAt);
          const day = date.getDay();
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
              count: 0,
              days: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 0: 0 }
            };
          }
          weeksData[weekKey].days[day]++;
          weeksData[weekKey].count++;
        });

        const sortedWeeks = Object.values(weeksData).sort((a, b) => b.start - a.start);
        const formattedWeeks = sortedWeeks.map(w => {
          const startDate = w.start.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
          const endDate = w.end.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
          return {
            periodo: `${startDate} — ${endDate}`,
            xp_obtido: w.count * 8,
            total_leituras: w.count,
            detalhe_por_dia: isEnActive ? {
              Monday: w.days[1] || 0,
              Tuesday: w.days[2] || 0,
              Wednesday: w.days[3] || 0,
              Thursday: w.days[4] || 0,
              Friday: w.days[5] || 0,
              Saturday: w.days[6] || 0,
              Sunday: w.days[0] || 0
            } : {
              Segunda: w.days[1] || 0,
              Terca: w.days[2] || 0,
              Quarta: w.days[3] || 0,
              Quinta: w.days[4] || 0,
              Sexta: w.days[5] || 0,
              Sabado: w.days[6] || 0,
              Domingo: w.days[0] || 0
            }
          };
        });

        // 3. Top 10 Mangás Mais Lidos
        const counts = {};
        history.forEach(item => { counts[item.title] = (counts[item.title] || 0) + 1; });
        const top10 = Object.entries(counts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 10)
          .map(([title, count]) => ({
            manga: title,
            leituras: count
          }));

        // 4. Evolução de Leituras por Semana (todas as semanas cronológicas)
        const evolutionWeeks = Object.values(weeksData)
          .sort((a, b) => a.start - b.start)
          .map(w => {
            const startDate = w.start.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
            const endDate = w.end.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
            return {
              semana: `${startDate} — ${endDate}`,
              leituras: w.count
            };
          });

        // 5. Evolução de Leituras por Mês (ordenados cronologicamente)
        const monthsData = {};
        history.forEach(item => {
          const date = new Date(item.readAt);
          const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
          if (!monthsData[monthKey]) {
            monthsData[monthKey] = {
              mes_rotulo: date.toLocaleDateString(locale, { month: 'long', year: 'numeric' }),
              leituras: 0
            };
          }
          monthsData[monthKey].leituras++;
        });
        const evolutionMonths = Object.keys(monthsData)
          .sort()
          .map(k => ({
            mes: monthsData[k].mes_rotulo,
            leituras: monthsData[k].leituras
          }));

        if (format === 'csv') {
          let csv = 'sep=,\r\n'; // Excel metadata
          const lineBreak = '\r\n';

          // 1. Resumo Geral
          csv += `"${isEnActive ? 'SUMMARY' : 'RESUMO GERAL'}"${lineBreak}`;
          csv += `"${isEnActive ? 'Metric' : 'Métrica'}","${isEnActive ? 'Value' : 'Valor'}"${lineBreak}`;
          csv += `"${isEnActive ? 'Total Manga in Library' : 'Total de Mangás na Biblioteca'}",${totalMangasCount}${lineBreak}`;
          csv += `"${isEnActive ? 'Chapters Read Today' : 'Capítulos Lidos Hoje'}",${dailyCount}${lineBreak}`;
          csv += `"${isEnActive ? 'Chapters Read This Week' : 'Capítulos Lidos Esta Semana'}",${weeklyCount}${lineBreak}`;
          csv += `"${isEnActive ? 'Total Chapters Read' : 'Total de Capítulos Lidos'}",${totalReadsCount}${lineBreak}`;
          csv += lineBreak;

          // 2. Top 10 Mangás Mais Lidos
          csv += `"${isEnActive ? 'TOP 10 MOST READ MANGA' : 'TOP 10 MANGÁS MAIS LIDOS'}"${lineBreak}`;
          csv += `"${isEnActive ? 'Rank' : 'Posição'}","${isEnActive ? 'Manga' : 'Mangá'}","${isEnActive ? 'Readings' : 'Leituras'}"${lineBreak}`;
          top10.forEach((item, idx) => {
            const rankLabel = isEnActive ? `${idx + 1}` : `${idx + 1}º`;
            const escapedManga = item.manga.replace(/"/g, '""');
            csv += `"${rankLabel}","${escapedManga}",${item.leituras}${lineBreak}`;
          });
          csv += lineBreak;

          // 3. Histórico de XP e Leituras Semanal
          csv += `"${isEnActive ? 'WEEKLY XP AND READINGS HISTORY' : 'HISTÓRICO SEMANAL DE XP E LEITURAS'}"${lineBreak}`;
          csv += `"${isEnActive ? 'Period' : 'Período'}","${isEnActive ? 'XP Earned' : 'XP Obtido'}","${isEnActive ? 'Total Readings' : 'Total Leituras'}","${isEnActive ? 'Monday' : 'Segunda'}","${isEnActive ? 'Tuesday' : 'Terça'}","${isEnActive ? 'Wednesday' : 'Quarta'}","${isEnActive ? 'Thursday' : 'Quinta'}","${isEnActive ? 'Friday' : 'Sexta'}","${isEnActive ? 'Saturday' : 'Sábado'}","${isEnActive ? 'Sunday' : 'Domingo'}"${lineBreak}`;
          sortedWeeks.forEach(w => {
            const startDate = w.start.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
            const endDate = w.end.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
            const periodStr = `${startDate} — ${endDate}`;
            const xp = w.count * 8;
            const total = w.count;
            const mon = w.days[1] || 0;
            const tue = w.days[2] || 0;
            const wed = w.days[3] || 0;
            const thu = w.days[4] || 0;
            const fri = w.days[5] || 0;
            const sat = w.days[6] || 0;
            const sun = w.days[0] || 0;
            csv += `"${periodStr}",${xp},${total},${mon},${tue},${wed},${thu},${fri},${sat},${sun}${lineBreak}`;
          });
          csv += lineBreak;

          // 4. Evolução de Leituras por Semana
          csv += `"${isEnActive ? 'WEEKLY READINGS EVOLUTION' : 'EVOLUÇÃO DE LEITURAS POR SEMANA'}"${lineBreak}`;
          csv += `"${isEnActive ? 'Week' : 'Semana'}","${isEnActive ? 'Readings' : 'Leituras'}"${lineBreak}`;
          evolutionWeeks.forEach(w => {
            csv += `"${w.semana}",${w.leituras}${lineBreak}`;
          });
          csv += lineBreak;

          // 5. Evolução de Leituras por Mês
          csv += `"${isEnActive ? 'MONTHLY READINGS EVOLUTION' : 'EVOLUÇÃO DE LEITURAS POR MÊS'}"${lineBreak}`;
          csv += `"${isEnActive ? 'Month' : 'Mês'}","${isEnActive ? 'Readings' : 'Leituras'}"${lineBreak}`;
          evolutionMonths.forEach(m => {
            csv += `"${m.mes}",${m.leituras}${lineBreak}`;
          });

          // 6. Rodapé / Assinatura
          csv += lineBreak;
          csv += `"${isEnActive ? 'OFFICIAL SOURCE' : 'FONTE OFICIAL'}"${lineBreak}`;
          csv += `"${isEnActive ? 'App Name' : 'Nome da Extensão'}","Manga Tracker - Personal Library Journal"${lineBreak}`;
          csv += `"${isEnActive ? 'Chrome Web Store' : 'Disponível na Chrome Web Store'}","https://chromewebstore.google.com/detail/manga-tracker-personal-li/elbdegdejebkjhimmalbgghlalkledgj?authuser=2&hl=pt-BR"${lineBreak}`;
          csv += `"${isEnActive ? 'GitHub Repository' : 'Repositório GitHub'}","https://github.com/CriaTattoo/manga_tracker_extension"${lineBreak}`;
          csv += `"${isEnActive ? 'Google Sites' : 'Página do Google Sites'}","https://sites.google.com/view/mangatrackerext"${lineBreak}`;
          csv += `"${isEnActive ? 'Exported At' : 'Exportado em'}","${new Date().toLocaleString(locale)}"${lineBreak}`;

          downloadStringAsFile(
            csv, 
            `MangaTracker_Stats_${new Date().toISOString().slice(0, 10)}.csv`, 
            'text/csv'
          );
          showNotification(isEnActive ? '📊 Statistics exported to CSV successfully!' : '📊 Estatísticas exportadas para CSV com sucesso!');
        } else {
          // Compilar relatório completo JSON
          const statsReport = isEnActive ? {
            report_title: "Manga Tracker - Reading Statistics Report",
            app_name: "Manga Tracker - Personal Library Journal",
            official_chrome_web_store_link: "https://chromewebstore.google.com/detail/manga-tracker-personal-li/elbdegdejebkjhimmalbgghlalkledgj?authuser=2&hl=pt-BR",
            github_link: "https://github.com/CriaTattoo/manga_tracker_extension",
            google_sites_link: "https://sites.google.com/view/mangatrackerext",
            exported_at: new Date().toLocaleString(locale),
            summary: {
              total_manga_in_library: totalMangasCount,
              chapters_read_today: dailyCount,
              chapters_read_this_week: weeklyCount,
              total_chapters_read: totalReadsCount
            },
            top_10_most_read_manga: top10,
            weekly_xp_and_readings_history: formattedWeeks,
            weekly_readings_evolution: evolutionWeeks,
            monthly_readings_evolution: evolutionMonths
          } : {
            titulo_relatorio: "Manga Tracker - Relatório de Estatísticas de Leitura Pessoal",
            nome_extensao: "Manga Tracker - Personal Library Journal",
            chrome_web_store_oficial: "https://chromewebstore.google.com/detail/manga-tracker-personal-li/elbdegdejebkjhimmalbgghlalkledgj?authuser=2&hl=pt-BR",
            repositorio_github: "https://github.com/CriaTattoo/manga_tracker_extension",
            pagina_google_sites: "https://sites.google.com/view/mangatrackerext",
            gerado_em: new Date().toLocaleString(locale),
            resumo: {
              total_mangas_na_biblioteca: totalMangasCount,
              capitulos_lidos_hoje: dailyCount,
              capitulos_lidos_esta_semana: weeklyCount,
              total_capitulos_lidos: totalReadsCount
            },
            top_10_mangas_mais_lidos: top10,
            historico_xp_e_leituras_semanal: formattedWeeks,
            evolucao_leituras_semanal: evolutionWeeks,
            evolucao_leituras_mensal: evolutionMonths
          };

          const jsonStr = JSON.stringify(statsReport, null, 2);
          downloadStringAsFile(
            jsonStr, 
            `MangaTracker_Stats_${new Date().toISOString().slice(0, 10)}.json`, 
            'application/json'
          );
          showNotification(isEnActive ? '📊 Statistics exported successfully!' : '📊 Estatísticas exportadas com sucesso!');
        }
      } catch (err) {
        console.error('Erro ao exportar estatísticas:', err);
        showNotification('Erro ao exportar estatísticas!', true);
      }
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

    // Eventos do Gráfico de Leituras Semanais (Hover & Tooltip)
    const chartCanvas = document.getElementById('weeklyReadsChart');
    if (chartCanvas) {
      chartCanvas.addEventListener('mousemove', (e) => {
        const rect = chartCanvas.getBoundingClientRect();
        chartCanvas.dataset.mouseX = (e.clientX - rect.left).toString();
        chartCanvas.dataset.mouseY = (e.clientY - rect.top).toString();
        renderWeeklyReadsChart(currentWeeksData);
      });

      chartCanvas.addEventListener('mouseleave', () => {
        chartCanvas.dataset.mouseX = '-1';
        chartCanvas.dataset.mouseY = '-1';
        renderWeeklyReadsChart(currentWeeksData);
      });

      // Redimensionar o gráfico de forma responsiva ao alterar tamanho da tela
      window.addEventListener('resize', () => {
        const activeTab = document.querySelector('.tab-btn.active');
        if (activeTab && activeTab.dataset.tab === 'stats') {
          renderWeeklyReadsChart(currentWeeksData);
        }
      });

      // Seletor de período do gráfico
      const chartPeriodSelect = document.getElementById('chartPeriodSelect');
      chartPeriodSelect?.addEventListener('change', () => {
        delete chartCanvas.dataset.animPercent;
        renderWeeklyReadsChart(currentWeeksData);
      });
    }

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
          showNotification(t('notify_import_success') || 'Backup restaurado com sucesso!');
          location.reload(); // Recarrega para popular todas as abas perfeitamente
        } else {
          showNotification(t('notify_import_error') || 'Falha ao restaurar backup. Verifique o formato.', true);
        }
      };
      reader.readAsText(file);
      importBackupInput.value = '';
    });

    const donatePixManagerBtn = document.getElementById('donatePixManagerBtn');
    let donationManagerHoverShown = false;

    function openDonationFlow() {
      const confirmMsg = t('notify_donation_confirm') || 'Você será redirecionado para doar via PayPal ao projeto MangaTracker. Deseja continuar?';
      if (confirm(confirmMsg)) {
        window.open('https://www.paypal.com/donate/?hosted_button_id=3VK8AGZ59P6WG', '_blank');
      }
    }

    donatePixManagerBtn?.addEventListener('mouseenter', () => {
      if (donationManagerHoverShown) return;
      donationManagerHoverShown = true;
      const alertMsg = t('notify_donation_alert') ||
        ('Para proteger sua leitura de sites que caem e links que somem, eu trago ate você o MangaTracker. 📖\n\n' +
          'E para que o projeto continue existindo, ele precisa de energia — e essa energia vem de você!  o que \n' +
          'É o que chamamos de troca equivalente! \n\n' +
          'Uma doação simbólica via PayPal é o sacrifício ideal para mantermos essa ferramenta viva e livre e sem anúncios para todos. ⚙️🔥\n\n' +
          'Vamos manter esse projeto de pé juntos? 🙏');
      alert(alertMsg);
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
      'fraco': 3,
      'fraquinho': 2,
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
      const tTotal = t('status_summary_total') || 'Total';
      const tLidos = t('status_summary_read') || 'Lidos';
      const tLendo = t('status_summary_reading') || 'Lendo';
      const tVouLer = t('status_summary_want_to_read') || 'Vou Ler';
      const tDropados = t('status_summary_dropped') || 'Dropados';
      mangasSummary.innerHTML = `
        <span style="color: #a78bfa;">${tTotal}: ${mangas.length}</span> | 
        <span style="color: #4ade80;">${tLidos}: ${cLido}</span> | 
        <span style="color: #00d2ff;">${tLendo}: ${cLendo}</span> | 
        <span style="color: #fbbf24;">${tVouLer}: ${cVouLer}</span> | 
        <span style="color: #f87171;">${tDropados}: ${cDropado}</span>
      `;
    }

    const paginatedMangas = getPaginatedSlice('mangas', mangas);

    if (paginatedMangas.length === 0) {
      mangasList.textContent = '';
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = t('empty_mangas_found') || 'Nenhum mangá encontrado.';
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
      mangaHeader.append(title);

      if (manga.obs) {
        const obs = document.createElement('p');
        obs.className = 'manga-obs';
        obs.textContent = manga.obs;
        mangaHeader.append(obs);
      }

      const mangaInfo = document.createElement('div');
      mangaInfo.className = 'manga-info';

      const badgesDiv = document.createElement('div');
      badgesDiv.className = 'manga-badges';

      const statusBadge = document.createElement('span');
      statusBadge.style.padding = '3px 8px';
      statusBadge.style.borderRadius = '4px';
      statusBadge.style.fontSize = '12px';
      statusBadge.style.fontWeight = 'bold';

      const statusMap = {
        'lendo': { text: t('filter_status_reading') || 'Lendo', color: '#00d2ff', bg: 'rgba(0, 210, 255, 0.2)' },
        'lido': { text: t('filter_status_read') || 'Lido', color: '#4ade80', bg: 'rgba(74, 222, 128, 0.2)' },
        'vou ler': { text: t('filter_status_want_to_read') || 'Vou Ler', color: '#fbbf24', bg: 'rgba(251, 191, 36, 0.2)' },
        'dropei': { text: t('filter_status_dropped') || 'Dropei', color: '#f87171', bg: 'rgba(248, 113, 113, 0.2)' }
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
          'BRABISSIMO': t('filter_rating_brabissimo') || 'BRABÍSSIMO 🔥',
          'brabo': t('filter_rating_brabo') || 'Brabo',
          'brabin': t('filter_rating_brabin') || 'Brabin',
          'fraquinho': t('filter_rating_fraquinho') || 'Fraquinho',
          'fraco': t('filter_rating_fraco') || 'Fraco',
          'fracassado': t('filter_rating_fracassado') || 'Fracassado'
        };
        ratingBadge.textContent = ratingMap[manga.rating] || manga.rating;
        badgesDiv.appendChild(ratingBadge);
      }

      mangaInfo.appendChild(badgesDiv);

      const lastChapter = document.createElement('p');
      const lastReadLabel = t('card_last_read') || 'Último capítulo lido:';
      const notInformedLabel = t('not_informed') || 'Não informado';
      if (manga.lastChapterRead) {
        lastChapter.innerHTML = `<strong>${lastReadLabel}</strong> ` + escapeHtml(manga.lastChapterRead);
      } else {
        lastChapter.className = 'info-missing';
        lastChapter.innerHTML = `<strong>${lastReadLabel}</strong> ${notInformedLabel}`;
      }
      mangaInfo.appendChild(lastChapter);

      if (manga.lastReadAt) {
        const lastRead = document.createElement('p');
        const lastReadingLabel = t('card_last_reading') || 'Última leitura:';
        lastRead.innerHTML = `<strong>${lastReadingLabel}</strong> ` + escapeHtml(formatDate(manga.lastReadAt));
        mangaInfo.appendChild(lastRead);
      }

      // Leitura em: inline compacto
      const mangaSites = manga.sites || [{ siteId: manga.siteId, url: manga.url }];
      const readInRow = document.createElement('p');
      readInRow.className = 'manga-read-in-row';

      const readInLabel = document.createElement('strong');
      readInLabel.textContent = (t('card_read_in') || 'Ler em') + ': ';
      readInLabel.style.cssText = 'color: var(--text-dim); font-weight: 600; font-size: 12px;';
      readInRow.appendChild(readInLabel);

      const otherSiteLabel = isEn() ? 'Other Site' : 'Outro Site';
      const siteLinks = [];

      mangaSites.forEach(s => {
        if (!s.siteId || !s.url) return;
        const siteObj = data.sites.find(site => site.id === s.siteId);
        const siteName = siteObj ? siteObj.name : otherSiteLabel;
        const isPrimary = s.isPrimary || (s.siteId === manga.siteId && s.url === manga.url);
        const isManual = s.url && s.url.includes('manual-reading.invalid');

        if (isManual) {
          const span = document.createElement('span');
          span.textContent = siteName;
          span.style.cssText = 'color: var(--text-dim); font-size: 12px; opacity:0.55;';
          siteLinks.push(span);
        } else {
          const link = document.createElement('a');
          link.href = s.url;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.textContent = isPrimary ? `${siteName} ★` : siteName;
          link.style.cssText = `
            color: ${isPrimary ? 'var(--primary-teal)' : 'var(--text-dim)'};
            font-size: 12px;
            font-weight: ${isPrimary ? '600' : '400'};
            text-decoration: none;
            transition: color 0.18s;
          `;
          link.addEventListener('mouseover', () => { link.style.color = 'var(--primary-teal)'; link.style.textDecoration = 'underline'; });
          link.addEventListener('mouseout', () => { link.style.color = isPrimary ? 'var(--primary-teal)' : 'var(--text-dim)'; link.style.textDecoration = 'none'; });
          siteLinks.push(link);
        }
      });

      siteLinks.forEach((el, i) => {
        readInRow.appendChild(el);
        if (i < siteLinks.length - 1) {
          const sep = document.createElement('span');
          sep.textContent = ' · ';
          sep.style.cssText = 'color: var(--text-dim); opacity: 0.4; font-size: 11px;';
          readInRow.appendChild(sep);
        }
      });

      mangaInfo.appendChild(readInRow);

      const mangaActions = document.createElement('div');
      mangaActions.className = 'manga-actions';

      const openBtn = document.createElement('button');
      openBtn.className = 'btn btn-primary btn-view';
      openBtn.dataset.id = manga.id;
      openBtn.textContent = t('card_btn_open') || 'Abrir';
      if (manga.url && manga.url.includes('manual-reading.invalid')) {
        openBtn.style.opacity = '0.4';
        openBtn.style.cursor = 'not-allowed';
        openBtn.title = t('notify_manual_reading_no_link') || 'Leitura Manual (Sem Link)';
      }

      const editBtn = document.createElement('button');
      editBtn.className = 'btn btn-secondary btn-edit-title';
      editBtn.dataset.id = manga.id;
      editBtn.textContent = t('card_btn_edit') || 'Editar';

      const removeBtn = document.createElement('button');
      removeBtn.className = 'btn btn-danger btn-remove';
      removeBtn.dataset.id = manga.id;
      removeBtn.textContent = t('card_btn_remove') || 'Remover';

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
      if (manga.url && manga.url.includes('manual-reading.invalid')) {
        return; // Identifica esse link e não faz nada!
      }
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
      showNotification(t('notify_manga_not_found') || 'Mangá não encontrado!', true);
      return;
    }

    if (manga.url && manga.url.includes('manual-reading.invalid')) {
      showNotification(t('notify_manual_reading_no_updates') || 'Leitura manual: não há atualizações automáticas para este mangá.');
      return;
    }

    console.log('checkMangaUpdates: Iniciando para', manga.title, manga.url);
    showNotification(t('notify_checking_updates') || 'Verificando atualizações...');

    try {
      // Buscar a página do mangá
      if (!isSafeUrl(manga.url)) {
        showNotification((t('notify_invalid_url') || 'URL inválida ou insegura: ') + manga.url, true);
        return;
      }

      const response = await fetch(manga.url, { method: 'GET', mode: 'cors' });
      console.log('checkMangaUpdates: resposta HTTP', response.status);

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
        showNotification(t('notify_no_chapters_found') || 'Nenhum capítulo encontrado na página.', true);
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
        let msg = t('notify_found_new_chapters') || '';
        if (msg) {
          msg = msg.replace('$ch$', newChapters).replace('$latest$', latestChapter);
        } else {
          msg = `Encontrados ${newChapters} novos capítulos! (até ${latestChapter})`;
        }
        showNotification(msg);
      } else if (newSinceLastCheck > 0) {
        let msg = t('notify_chapter_available') || '';
        if (msg) {
          msg = msg.replace('$latest$', latestChapter);
        } else {
          msg = `Atualização: capítulo ${latestChapter} disponível.`;
        }
        showNotification(msg);
      } else {
        showNotification(t('notify_no_updates_found') || 'Nenhuma atualização encontrada.');
      }

      // Recarregar lista para mostrar atualização
      await loadMangas(searchMangaInput.value);

    } catch (error) {
      console.error('Erro ao verificar atualizações:', error);
      showNotification(t('notify_error_checking_updates') || 'Erro ao verificar atualizações. Tente novamente.', true);
    }
  }

  async function removeManga(mangaId) {
    const confirmMsg = t('notify_confirm_remove') || 'Tem certeza que deseja remover este mangá?';
    if (!confirm(confirmMsg)) return;

    await StorageManager.removeManga(mangaId);
    await loadMangas();
    showNotification(t('manga_removed_success') || 'Mangá removido!');
  }

  function createSiteSelectElement(selectedSiteId = '') {
    const select = document.createElement('select');
    select.className = 'manga-site-select-row';
    select.style.cssText = 'padding: 8px; border-radius: 6px; border: 1px solid #4a5568; background-color: #2d3748; color: white; flex: 1;';

    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = isEn() ? 'Select a site' : 'Selecione um site';
    select.appendChild(defaultOption);

    const data = StorageManager.getData();
    const activeSites = data.sites.filter(s => s.isActive !== false);
    activeSites.forEach(site => {
      const option = document.createElement('option');
      option.value = site.id;
      option.textContent = site.name;
      if (site.id === selectedSiteId) option.selected = true;
      select.appendChild(option);
    });

    return select;
  }

  function createSiteRow(selectedSiteId = '', urlValue = '', isPrimary = false, groupName = 'addMangaPrimary') {
    const row = document.createElement('div');
    row.className = 'manga-site-row';
    row.style.cssText = 'display: flex; gap: 8px; align-items: center; width: 100%;';

    const radioLabel = document.createElement('label');
    radioLabel.style.cssText = 'display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0 4px;';
    radioLabel.title = isEn() ? 'Mark as Primary Channel' : 'Marcar como Canal Principal';

    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = groupName;
    radio.className = 'manga-primary-radio-row';
    radio.checked = isPrimary;
    radio.style.cssText = 'width: 18px; height: 18px; cursor: pointer; accent-color: #00d2ff;';
    radioLabel.appendChild(radio);

    const select = createSiteSelectElement(selectedSiteId);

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
  }

  function openEditTitleModal(mangaId) {
    const data = StorageManager.getData();
    const manga = data.mangas.find(m => m.id === mangaId);
    if (!manga) return;

    editingMangaId = mangaId;
    editTitleInput.value = manga.title;
    editObsInput.value = manga.obs || '';
    editStatusSelect.value = manga.status || 'lendo';
    editRatingSelect.value = manga.rating || '';

    // Carregar múltiplos sites do mangá
    editMangaSitesContainer.innerHTML = '';
    const mangaSites = manga.sites || [{ siteId: manga.siteId, url: manga.url }];

    // Garantir que haja pelo menos um site primário
    const hasPrimary = mangaSites.some(s => s.isPrimary);

    mangaSites.forEach((s, idx) => {
      if (s.siteId && s.url) {
        const isPrimary = hasPrimary ? !!s.isPrimary : (idx === 0);
        editMangaSitesContainer.appendChild(createSiteRow(s.siteId, s.url, isPrimary, 'editMangaPrimary'));
      }
    });

    if (editMangaSitesContainer.children.length === 0) {
      editMangaSitesContainer.appendChild(createSiteRow('', '', true, 'editMangaPrimary'));
    }

    openModal(editTitleModal);
  }

  async function saveTitle() {
    if (!editingMangaId) return;

    const newTitle = editTitleInput.value.trim();
    const newStatus = editStatusSelect.value;
    const newRating = editRatingSelect.value;

    if (!newTitle) {
      showNotification(t('notify_enter_title') || 'Digite um título válido!', true);
      return;
    }

    const siteRows = editMangaSitesContainer.querySelectorAll('.manga-site-row');
    const sites = [];
    siteRows.forEach(row => {
      const siteSelect = row.querySelector('.manga-site-select-row');
      const urlInput = row.querySelector('.manga-url-input-row');
      const radio = row.querySelector('.manga-primary-radio-row');
      const siteId = siteSelect.value;
      const url = urlInput.value.trim();
      const isPrimary = radio ? radio.checked : false;

      if (siteId && url) {
        sites.push({ siteId, url, isPrimary });
      }
    });

    if (sites.length === 0) {
      showNotification(t('notify_add_site_url') || 'Adicione pelo menos um canal de leitura com URL válida!', true);
      return;
    }

    // Garantir que pelo menos um esteja marcado como primário
    const hasPrimary = sites.some(s => s.isPrimary);
    if (!hasPrimary && sites.length > 0) {
      sites[0].isPrimary = true;
    }

    await StorageManager.updateManga(editingMangaId, {
      title: newTitle,
      status: newStatus,
      rating: newRating,
      obs: editObsInput.value.trim().substring(0, 50),
      sites: sites
    });
    closeModal(editTitleModal);
    await loadMangas();
    showNotification(t('manga_updated_success') || 'Mangá atualizado com sucesso!');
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
      showNotification(t('notify_invalid_last_chapter') || 'Último capítulo lido deve ser um número válido!', true);
      return;
    }

    if (latestChapter && isNaN(parseFloat(latestChapter))) {
      showNotification(t('notify_invalid_latest_chapter') || 'Capítulo mais recente deve ser um número válido!', true);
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
      showNotification(t('notify_fill_at_least_one') || 'Preencha pelo menos um campo!', true);
      return;
    }

    await StorageManager.updateManga(editingMangaId, updates);
    closeModal(editMangaModal);
    await loadMangas(searchMangaInput.value);
    showNotification(t('manga_updated_success') || 'Mangá atualizado com sucesso!');
    editingMangaId = null;
  }

  async function saveManga() {
    const title = mangaTitleInput.value.trim();
    const status = mangaStatusSelect.value;
    const rating = mangaRatingSelect.value;

    if (!title) {
      showNotification(t('notify_enter_title') || 'Preencha o título do mangá!', true);
      return;
    }

    const siteRows = addMangaSitesContainer.querySelectorAll('.manga-site-row');
    const sites = [];
    siteRows.forEach(row => {
      const siteSelect = row.querySelector('.manga-site-select-row');
      const urlInput = row.querySelector('.manga-url-input-row');
      const radio = row.querySelector('.manga-primary-radio-row');
      const siteId = siteSelect.value;
      const url = urlInput.value.trim();
      const isPrimary = radio ? radio.checked : false;

      if (siteId && url) {
        sites.push({ siteId, url, isPrimary });
      }
    });

    if (sites.length === 0) {
      showNotification(t('notify_add_site_url') || 'Adicione pelo menos um canal de leitura com URL válida!', true);
      return;
    }

    // Garantir que pelo menos um esteja marcado como primário
    const hasPrimary = sites.some(s => s.isPrimary);
    if (!hasPrimary && sites.length > 0) {
      sites[0].isPrimary = true;
    }

    await StorageManager.addManga({ title, sites, status, rating });
    closeModal(addMangaModal);
    await loadMangas();
    showNotification(t('manga_added_success') || 'Mangá adicionado com sucesso!');

    // Limpar form
    mangaTitleInput.value = '';
    addMangaSitesContainer.innerHTML = '';
    mangaStatusSelect.value = 'lendo';
    mangaRatingSelect.value = '';
  }

  // ===== SITES =====
  async function loadSites() {
    const data = StorageManager.getData();
    let sites = data.sites;

    // Resolver idioma dinamicamente para todos os sites na memória
    sites.forEach(s => {
      s.language = resolveSiteLanguage(s);
    });

    // Filtro por Idioma (Drop-down)
    const selectedLang = siteLanguageFilter ? siteLanguageFilter.value : 'all';
    if (selectedLang !== 'all') {
      sites = sites.filter(s =>
        s.language && s.language.toLowerCase().includes(selectedLang.toLowerCase())
      );
    }

    // Filtros
    if (window.currentSiteFilter === 'native') sites = sites.filter(s => s.isNative);
    if (window.currentSiteFilter === 'custom') sites = sites.filter(s => !s.isNative);
    if (window.currentSiteFilter === 'favorites') sites = sites.filter(s => s.isFavorite);

    // Ordenar (Favoritos primeiro, depois por nome)
    sites.sort((a, b) => (b.isFavorite ? 1 : 0) - (a.isFavorite ? 1 : 0) || a.name.localeCompare(b.name));

    // --- Atualizando contadores de Sites ---
    const sitesSummary = document.getElementById('sitesSummary');
    if (sitesSummary) {
      const sitesSummaryTotalLabel = t('sites_summary_total') || 'Total de Sites Listados';
      sitesSummary.innerHTML = `
        <span style="color: #667eea;">${sitesSummaryTotalLabel}: ${sites.length}</span>
      `;
    }

    const paginatedSites = getPaginatedSlice('sites', sites);

    if (paginatedSites.length === 0) {
      sitesList.textContent = '';
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = t('empty_sites_found') || 'Nenhum site encontrado para o filtro atual.';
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
      const officialLabel = isEn() ? ' (Official)' : ' (Oficial)';
      heading.textContent = site.name + (site.isNative ? officialLabel : '');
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

      if (site.language) {
        const langPara = document.createElement('p');
        langPara.style.margin = '6px 0 0 0';
        langPara.style.display = 'flex';
        langPara.style.alignItems = 'center';
        
        const badge = document.createElement('span');
        badge.textContent = site.language;
        
        // Cores premium personalizadas por idioma (Neon Glow style)
        let bg = 'rgba(167, 139, 250, 0.15)'; // Roxo padrão
        let border = 'rgba(167, 139, 250, 0.4)';
        let text = '#a78bfa';
        
        const langLower = site.language.toLowerCase();
        if (langLower.includes('português') || langLower.includes('portugues')) {
          bg = 'rgba(74, 222, 128, 0.15)'; // Verde
          border = 'rgba(74, 222, 128, 0.4)';
          text = '#4ade80';
        } else if (langLower.includes('inglês') || langLower.includes('ingles')) {
          bg = 'rgba(0, 210, 255, 0.15)'; // Ciano
          border = 'rgba(0, 210, 255, 0.4)';
          text = '#00d2ff';
        } else if (langLower.includes('espanhol')) {
          bg = 'rgba(251, 191, 36, 0.15)'; // Laranja / Amarelo
          border = 'rgba(251, 191, 36, 0.4)';
          text = '#fbbf24';
        } else if (langLower.includes('vários') || langLower.includes('varios') || langLower.includes('várias')) {
          bg = 'rgba(240, 98, 146, 0.15)'; // Rosa
          border = 'rgba(240, 98, 146, 0.4)';
          text = '#f06292';
        }
        
        badge.style.cssText = `
          display: inline-flex;
          align-items: center;
          padding: 3px 8px;
          background: ${bg};
          border: 1px solid ${border};
          border-radius: 4px;
          font-size: 11px;
          font-weight: bold;
          color: ${text};
          box-shadow: 0 0 6px ${bg};
        `;
        
        const labelSpan = document.createElement('span');
        labelSpan.style.cssText = 'font-size: 11px; color: rgba(255,255,255,0.4); margin-right: 6px; font-weight: bold;';
        labelSpan.textContent = (isEn() ? 'Language' : 'Idioma') + ':';
        
        langPara.append(labelSpan, badge);
        siteInfo.appendChild(langPara);
      }

      if (site.pattern) {
        const pattern = document.createElement('p');
        const small = document.createElement('small');
        const patternLabel = t('modal_site_pattern_label') || 'Padrão';
        small.textContent = `${patternLabel}: ${site.pattern}`;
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
        const trackingActiveLabel = isEn() ? 'Deactivate Tracking' : 'Desativar Rastreamento';
        const trackingInactiveLabel = isEn() ? 'Activate Tracking' : 'Ativar Rastreamento';
        toggleBtn.textContent = site.isActive ? trackingActiveLabel : trackingInactiveLabel;
        siteActions.appendChild(toggleBtn);
      } else {
        // Remove btn para sites fechados
        const removeBtn = document.createElement('button');
        removeBtn.className = 'btn btn-danger btn-remove-site';
        removeBtn.dataset.id = site.id;
        removeBtn.textContent = t('card_btn_remove') || 'Remover';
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
    const language = siteLanguageInput.value.trim();

    if (!name || !url) {
      showNotification(t('notify_select_site') || 'Preencha o nome e URL do site!', true);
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
        showNotification(t('notify_permission_denied') || 'Permissão negada! Não foi possível adicionar.', true);
        return;
      }

      const newSite = await StorageManager.addSite({ name, url, pattern, language });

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
      showNotification(t('notify_invalid_url_generic') || 'URL inválida!', true);
      return;
    }

    closeModal(addSiteModal);
    await loadSites();
    showNotification(t('site_added_success') || 'Site adicionado com permissões ativas!');

    // Limpar form
    siteNameInput.value = '';
    siteUrlInput.value = '';
    sitePatternInput.value = '';
    siteLanguageInput.value = '';
  }

  async function removeSite(siteId) {
    const confirmMsg = t('notify_confirm_remove_site') || 'Tem certeza que deseja remover este site?';
    if (!confirm(confirmMsg)) return;

    await StorageManager.removeSite(siteId);

    try {
      await chrome.scripting.unregisterContentScripts({ ids: [`site_${siteId}`] });
    } catch (e) {
      console.log('Erro ao desregistrar script:', e);
    }

    await loadSites();
    showNotification(t('site_removed_success') || 'Site removido!');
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
      empty.textContent = t('empty_history_found') || 'Nenhuma leitura registrada ainda.';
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
      const chapterLabel = isEn() ? 'Chapter' : 'Capítulo';
      chapter.textContent = `${chapterLabel}: ${item.chapter}`;
      historyInfo.appendChild(chapter);

      const linkP = document.createElement('p');
      if (isSafeUrl(item.url) && !item.url.includes('manual-reading.invalid')) {
        const link = document.createElement('a');
        link.href = item.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = isEn() ? 'Open chapter' : 'Abrir capítulo';
        linkP.appendChild(link);
      } else {
        const span = document.createElement('span');
        span.style.color = 'rgba(255, 255, 255, 0.35)';
        span.style.fontSize = '12px';
        span.textContent = isEn() ? 'Manual Reading (No link)' : 'Leitura Manual (Sem link)';
        linkP.appendChild(span);
      }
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

  function calculateReaderScore(history, mangas) {
    const now = new Date();

    // Segunda-feira da semana atual (Semana 0)
    const dayOfWeek = now.getDay();
    const diffToMonday = now.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1);
    const monday0 = new Date(now.getFullYear(), now.getMonth(), diffToMonday, 0, 0, 0, 0);

    // Segundas-feiras das semanas passadas
    const monday1 = new Date(monday0.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monday2 = new Date(monday0.getTime() - 14 * 24 * 60 * 60 * 1000);
    const monday3 = new Date(monday0.getTime() - 21 * 24 * 60 * 60 * 1000);
    const monday4 = new Date(monday0.getTime() - 28 * 24 * 60 * 60 * 1000);

    let c0 = 0, c1 = 0, c2 = 0, c3 = 0, c4 = 0, cOther = 0;

    (history || []).forEach(item => {
      if (!item.readAt) return;
      const readTime = new Date(item.readAt).getTime();
      if (isNaN(readTime)) return;

      if (readTime >= monday0.getTime()) {
        c0++;
      } else if (readTime >= monday1.getTime()) {
        c1++;
      } else if (readTime >= monday2.getTime()) {
        c2++;
      } else if (readTime >= monday3.getTime()) {
        c3++;
      } else if (readTime >= monday4.getTime()) {
        c4++;
      } else {
        cOther++;
      }
    });

    const readXP = (c0 * 8) + (c1 * 7) + (c2 * 6) + (c3 * 5) + (c4 * 4) + (cOther * 3);

    let lidoCount = 0;
    let vouLerCount = 0;
    (mangas || []).forEach(m => {
      if (m.status === 'lido') lidoCount++;
      if (m.status === 'vou ler') vouLerCount++;
    });
    const libraryXP = (lidoCount * 2) + (vouLerCount * 1);

    return {
      totalXP: readXP + libraryXP,
      weeklyXP: c0 * 8,
      c0, c1, c2, c3, c4, cOther,
      lidoCount,
      vouLerCount
    };
  }

  function calculateScoreForHistoricalWeek(weekStart, history, lidoCount, vouLerCount) {
    const wStart = new Date(weekStart);
    const w0 = wStart.getTime();
    const w1 = w0 - 7 * 24 * 60 * 60 * 1000;
    const w2 = w0 - 14 * 24 * 60 * 60 * 1000;
    const w3 = w0 - 21 * 24 * 60 * 60 * 1000;
    const w4 = w0 - 28 * 24 * 60 * 60 * 1000;
    const wEnd = w0 + 7 * 24 * 60 * 60 * 1000; // Final de Domingo da semana W

    let c0 = 0, c1 = 0, c2 = 0, c3 = 0, c4 = 0, cOther = 0;
    (history || []).forEach(item => {
      if (!item.readAt) return;
      const readTime = new Date(item.readAt).getTime();
      if (isNaN(readTime)) return;

      // Apenas leituras feitas até o final daquela semana histórica contam
      if (readTime < wEnd) {
        if (readTime >= w0) {
          c0++;
        } else if (readTime >= w1) {
          c1++;
        } else if (readTime >= w2) {
          c2++;
        } else if (readTime >= w3) {
          c3++;
        } else if (readTime >= w4) {
          c4++;
        } else {
          cOther++;
        }
      }
    });

    const readXP = (c0 * 8) + (c1 * 7) + (c2 * 6) + (c3 * 5) + (c4 * 4) + (cOther * 3);
    const libraryXP = (lidoCount * 2) + (vouLerCount * 1);
    return readXP + libraryXP;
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

    // --- Cálculo de Pontuação Híbrida ---
    const scoreObj = calculateReaderScore(history, mangas);
    const totalXP = scoreObj.totalXP;
    const weeklyXP = scoreObj.weeklyXP;

    // --- Cálculo de Histórico Semanal ---
    const weeklyHistoryList = document.getElementById('weeklyHistoryList');

    // Agrupar histórico por semanas (Segunda a Domingo) e contar leituras por dia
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
          count: 0,
          days: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 0: 0 } // 1=Seg, 2=Ter, ..., 0=Dom
        };
      }
      weeksData[weekKey].days[day]++;
      weeksData[weekKey].count++;
    });

    // Salvar cache para uso no hover do gráfico e multi-período
    currentWeeksData = weeksData;
    currentHistoryData = history;

    if (weeklyHistoryList) {
      weeklyHistoryList.innerHTML = '';

      // Ordenar semanas (mais recente primeiro)
      const sortedWeeks = Object.values(weeksData).sort((a, b) => b.start - a.start);

      // Atualizar o título do histórico semanal com o total de semanas
      const historyTitleEl = document.querySelector('.stats-box h3[data-i18n="stats_patentes_history"]');
      if (historyTitleEl) {
        historyTitleEl.textContent = isEn() 
          ? `Weekly XP History (Total: ${sortedWeeks.length} weeks)` 
          : `Histórico de XP Semanais (Total: ${sortedWeeks.length} semanas)`;
      }

      if (sortedWeeks.length === 0) {
        weeklyHistoryList.innerHTML = `<p class="empty-state">${isEn() ? 'No weekly reading history.' : 'Sem histórico de leitura semanal.'}</p>`;
      } else {
        const locale = getLocale();
        const chaptersLabel = isEn() ? 'chapters' : 'capítulos';
        const isEnLang = isEn();
        const totalWeeks = sortedWeeks.length;
        sortedWeeks.forEach((week, idx) => {
          const weekCard = document.createElement('div');
          weekCard.className = 'weekly-history-card';

          const startDate = week.start.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' });
          const endDate = week.end.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' });

          // XP obtida na semana (caps lidos na semana * 8)
          const xpEarned = week.count * 8;

          // Mapeamento dos dias da semana (Segunda a Domingo)
          const dayIndices = [1, 2, 3, 4, 5, 6, 0];
          const dayLabels = isEnLang
            ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
            : ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

          const daysHtml = dayIndices.map(i => {
            const count = week.days[i] || 0;
            const hasReadings = count > 0;
            const colorStyle = hasReadings
              ? 'color: var(--primary-teal); font-weight: 700;'
              : 'opacity: 0.45;';
            return `<span style="${colorStyle}">${dayLabels[i]}: <strong>${count}</strong></span>`;
          }).join('<span style="opacity: 0.25; margin: 0 4px;"> | </span>');

          const weekNumber = totalWeeks - idx;
          const weekNumLabel = isEnLang ? `Week ${weekNumber}` : `Semana ${weekNumber}`;

          weekCard.innerHTML = `
            <div class="weekly-history-item" style="cursor: pointer; user-select: none;">
              <div class="weekly-info" style="flex-direction: row; align-items: center; gap: 8px;">
                <span class="arrow-icon" style="display: inline-block; font-size: 9px; color: var(--primary-teal); transition: transform 0.25s ease;">▶</span>
                <span class="weekly-date-range"><strong>${weekNumLabel}:</strong> ${startDate} — ${endDate}</span>
              </div>
              <div class="rank-badge-small">
                <span class="rank-name-small">+${xpEarned} XP (${week.count} ${chaptersLabel})</span>
              </div>
            </div>
            <div class="weekly-days-details">
              ${daysHtml}
            </div>
          `;

          // Evento de clique para expandir/recolher
          weekCard.querySelector('.weekly-history-item').addEventListener('click', () => {
            const details = weekCard.querySelector('.weekly-days-details');
            const arrow = weekCard.querySelector('.arrow-icon');
            const isExpanded = weekCard.classList.contains('expanded');

            if (isExpanded) {
              details.style.display = 'none';
              arrow.style.transform = 'rotate(0deg)';
              weekCard.classList.remove('expanded');
            } else {
              details.style.display = 'flex';
              arrow.style.transform = 'rotate(90deg)';
              weekCard.classList.add('expanded');
            }
          });

          weeklyHistoryList.appendChild(weekCard);
        });
      }
    }

    // --- Atualizar Nick e Patente no Cabeçalho ---
    const nickname = (data.settings && data.settings.nickname) ? data.settings.nickname : (t('anonymous_reader') || 'Leitor Anônimo');
    const rank = RankManager.getRank(totalXP);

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
      if (headerRankWeekly) {
        const isEnLang = isEn();
        headerRankWeekly.textContent = isEnLang ?
          `${totalXP} XP ( +${weeklyXP} XP this week )` :
          `${totalXP} XP ( +${weeklyXP} XP esta semana )`;
      }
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
      rankingList.innerHTML = `<p class="empty-state">${isEn() ? 'No reading data.' : 'Sem dados de leitura.'}</p>`;
    } else {
      const isEnLang = isEn();
      const readingsLabel = isEnLang ? 'readings' : 'leituras';
      sorted.forEach(([title, count], index) => {
        const item = document.createElement('div');
        item.className = 'ranking-item';

        // Calcular porcentagem para a barra de progresso (baseado no #1)
        const maxCount = sorted[0][1];
        const percent = (count / maxCount) * 100;
        const posText = isEnLang ? `#${index + 1}` : `${index + 1}º`;

        item.innerHTML = `
          <div class="ranking-info">
            <span class="ranking-pos">${posText}</span>
            <span class="ranking-title">${title}</span>
            <span class="ranking-count">${count} <small>${readingsLabel}</small></span>
          </div>
          <div class="ranking-bar-container">
            <div class="ranking-bar" style="width: ${percent}%"></div>
          </div>
        `;
        rankingList.appendChild(item);
      });
    }

    // --- Renderizar Gráfico de Evolução de Leituras ---
    const chartCanvas = document.getElementById('weeklyReadsChart');
    if (chartCanvas) {
      delete chartCanvas.dataset.animPercent;
      renderWeeklyReadsChart(weeksData);
    }
  }

  // ===== RENDERIZAR GRÁFICO CUSTOMIZADO DE LEITURAS (HTML5 CANVAS RETINA READY) =====
  function renderWeeklyReadsChart(weeksData) {
    const canvas = document.getElementById('weeklyReadsChart');
    if (!canvas) return;

    const locale = getLocale();
    const isEnLang = isEn();

    // 1. Obter período selecionado
    const periodSelect = document.getElementById('chartPeriodSelect');
    const period = periodSelect ? periodSelect.value : '12weeks';

    // 2. Agrupar dados com base no período selecionado
    let chartPoints = [];
    const now = new Date();

    if (period === '7days') {
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const startOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
        const endOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
        
        let count = 0;
        currentHistoryData.forEach(item => {
          const t = new Date(item.readAt).getTime();
          if (t >= startOfDay.getTime() && t <= endOfDay.getTime()) {
            count++;
          }
        });
        
        const label = d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' });
        const tooltipTitle = d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
        const tooltipValue = isEnLang ? `${count} chapters read` : `${count} capítulos lidos`;
        
        chartPoints.push({
          start: startOfDay,
          end: endOfDay,
          count,
          label,
          tooltipTitle,
          tooltipValue
        });
      }
    } else if (period === '14days') {
      for (let i = 13; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const startOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
        const endOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
        
        let count = 0;
        currentHistoryData.forEach(item => {
          const t = new Date(item.readAt).getTime();
          if (t >= startOfDay.getTime() && t <= endOfDay.getTime()) {
            count++;
          }
        });
        
        const label = d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' });
        const tooltipTitle = d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
        const tooltipValue = isEnLang ? `${count} chapters read` : `${count} capítulos lidos`;
        
        chartPoints.push({
          start: startOfDay,
          end: endOfDay,
          count,
          label,
          tooltipTitle,
          tooltipValue
        });
      }
    } else if (period === '6months') {
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const startOfMonth = new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);
        const endOfMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
        
        let count = 0;
        currentHistoryData.forEach(item => {
          const t = new Date(item.readAt).getTime();
          if (t >= startOfMonth.getTime() && t <= endOfMonth.getTime()) {
            count++;
          }
        });
        
        const label = d.toLocaleDateString(locale, { month: 'short', year: '2-digit' }).replace('.', '');
        const tooltipTitle = d.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
        const tooltipValue = isEnLang ? `${count} chapters read` : `${count} capítulos lidos`;
        
        chartPoints.push({
          start: startOfMonth,
          end: endOfMonth,
          count,
          label,
          tooltipTitle,
          tooltipValue
        });
      }
    } else if (period === '12months') {
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const startOfMonth = new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);
        const endOfMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
        
        let count = 0;
        currentHistoryData.forEach(item => {
          const t = new Date(item.readAt).getTime();
          if (t >= startOfMonth.getTime() && t <= endOfMonth.getTime()) {
            count++;
          }
        });
        
        const label = d.toLocaleDateString(locale, { month: 'short', year: '2-digit' }).replace('.', '');
        const tooltipTitle = d.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
        const tooltipValue = isEnLang ? `${count} chapters read` : `${count} capítulos lidos`;
        
        chartPoints.push({
          start: startOfMonth,
          end: endOfMonth,
          count,
          label,
          tooltipTitle,
          tooltipValue
        });
      }
    } else {
      // Padrão: 12weeks (calendário de segunda a domingo)
      const sortedWeeks = Object.values(weeksData).sort((a, b) => a.start - b.start);
      const slicedWeeks = sortedWeeks.slice(-12);
      
      chartPoints = slicedWeeks.map(w => {
        const startDateStr = w.start.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' });
        const tooltipTitle = `${w.start.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' })} — ${w.end.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' })}`;
        const tooltipValue = isEnLang ? `${w.count} chapters read` : `${w.count} capítulos lidos`;
        
        return {
          start: w.start,
          end: w.end,
          count: w.count,
          label: startDateStr,
          tooltipTitle,
          tooltipValue
        };
      });
    }

    // 2.5 Filtragem dinâmica: ocultar intervalos vazios que fiquem estritamente anteriores à primeira leitura na história
    if (currentHistoryData.length > 0) {
      const validHistoryTimes = currentHistoryData
        .map(item => new Date(item.readAt).getTime())
        .filter(t => !isNaN(t));

      if (validHistoryTimes.length > 0) {
        const firstReadingTime = Math.min(...validHistoryTimes);
        const firstDate = new Date(firstReadingTime);
        const firstYear = firstDate.getFullYear();
        const firstMonth = firstDate.getMonth();

        // Determinar a segunda-feira da primeira leitura para o filtro semanal
        const firstDay = firstDate.getDay();
        const diff = firstDate.getDate() - (firstDay === 0 ? 6 : firstDay - 1);
        const firstMonday = new Date(firstDate.getFullYear(), firstDate.getMonth(), diff, 0, 0, 0, 0);

        chartPoints = chartPoints.filter(pt => {
          if (period === '12months' || period === '6months') {
            const ptYear = pt.start.getFullYear();
            const ptMonth = pt.start.getMonth();
            if (ptYear < firstYear) return false;
            if (ptYear === firstYear && ptMonth < firstMonth) return false;
            return true;
          }
          if (period === '12weeks') {
            return pt.start.getTime() >= firstMonday.getTime();
          }
          // Para visualizações diárias (7 dias, 14 dias), mantemos todos para mostrar a atividade recente completa
          return true;
        });
      }
    }

    const ctx = canvas.getContext('2d');

    // Configurar o tamanho correto para telas de alta densidade (DPI)
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = rect.height;

    // Configurações do layout do gráfico
    const padding = { top: 45, right: 30, bottom: 40, left: 45 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    // Desenhar estado vazio se houver menos de 2 pontos de dados
    if (chartPoints.length < 2) {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#9ca3af';
      ctx.font = '13px Outfit, Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const emptyMsg = t('stats_empty_graph') || 'Dados de leitura insuficientes para gerar o gráfico.';
      ctx.fillText(emptyMsg, width / 2, height / 2);
      return;
    }

    // Calcular valores Y máximos e degraus dinamicamente (10 em 10 por padrão)
    const maxVal = Math.max(...chartPoints.map(p => p.count));

    // Escolher o tamanho do degrau dinamicamente
    let stepSize = 10;
    if (maxVal > 60) stepSize = 20;
    if (maxVal > 150) stepSize = 50;

    const yMax = Math.max(stepSize, Math.ceil(maxVal / stepSize) * stepSize);
    const yTicks = yMax / stepSize;

    // Animação de entrada
    if (!canvas.dataset.animPercent) {
      canvas.dataset.animPercent = '0';
      animateChart(canvas, weeksData);
      return;
    }
    const animPercent = parseFloat(canvas.dataset.animPercent);

    // Limpar o canvas
    ctx.clearRect(0, 0, width, height);

    // Grade Y
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#9ca3af';
    ctx.font = '11px Outfit, Inter, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (let i = 0; i <= yTicks; i++) {
      const yVal = stepSize * i;
      const yPos = padding.top + chartHeight - (chartHeight * (yVal / yMax));

      ctx.beginPath();
      ctx.moveTo(padding.left, yPos);
      ctx.lineTo(padding.left + chartWidth, yPos);
      ctx.stroke();

      ctx.fillText(Math.round(yVal), padding.left - 12, yPos);
    }

    // Calcular pontos
    const points = [];
    const stepX = chartPoints.length > 1 ? chartWidth / (chartPoints.length - 1) : chartWidth;

    chartPoints.forEach((pt, idx) => {
      const x = padding.left + (chartPoints.length > 1 ? idx * stepX : chartWidth / 2);
      const bHeight = chartHeight * (pt.count / yMax) * animPercent;
      const y = padding.top + chartHeight - bHeight;
      points.push({ x, y, data: pt });
    });

    // Detectar ponto ativo
    const mouseX = parseFloat(canvas.dataset.mouseX || '-1');
    const mouseY = parseFloat(canvas.dataset.mouseY || '-1');
    let activeIndex = -1;

    // Acomodar alcance horizontal se tivermos muitos pontos (como 14 dias)
    const hoverReach = period === '14days' ? 20 : 40;

    if (mouseX >= padding.left - 10 && mouseX <= padding.left + chartWidth + 10 &&
      mouseY >= padding.top && mouseY <= padding.top + chartHeight) {
      let minDistance = hoverReach;
      points.forEach((pt, idx) => {
        const dist = Math.abs(mouseX - pt.x);
        if (dist < minDistance) {
          activeIndex = idx;
          minDistance = dist;
        }
      });
    }

    // 1. Área sombreada
    if (points.length > 0) {
      ctx.save();
      const fillGrad = ctx.createLinearGradient(0, padding.top, 0, padding.top + chartHeight);
      fillGrad.addColorStop(0, 'rgba(0, 210, 255, 0.25)');
      fillGrad.addColorStop(0.5, 'rgba(167, 139, 250, 0.12)');
      fillGrad.addColorStop(1, 'rgba(244, 114, 182, 0)');

      ctx.fillStyle = fillGrad;
      ctx.beginPath();
      ctx.moveTo(points[0].x, padding.top + chartHeight);
      points.forEach(pt => {
        ctx.lineTo(pt.x, pt.y);
      });
      ctx.lineTo(points[points.length - 1].x, padding.top + chartHeight);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 2. Linha
    if (points.length > 0) {
      ctx.save();
      const lineGrad = ctx.createLinearGradient(padding.left, 0, padding.left + chartWidth, 0);
      lineGrad.addColorStop(0, '#00d2ff');
      lineGrad.addColorStop(0.5, '#a78bfa');
      lineGrad.addColorStop(1, '#f472b6');

      ctx.strokeStyle = lineGrad;
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.shadowColor = 'rgba(167, 139, 250, 0.3)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 2;

      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i].x, points[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 3. Pontos e rótulos
    points.forEach((pt, idx) => {
      const isHovered = (activeIndex === idx);

      ctx.save();
      const ptGrad = ctx.createLinearGradient(pt.x, pt.y - 6, pt.x, pt.y + 6);
      ptGrad.addColorStop(0, '#00d2ff');
      ptGrad.addColorStop(1, '#f472b6');

      ctx.fillStyle = '#111827';
      ctx.strokeStyle = isHovered ? '#ffffff' : ptGrad;
      ctx.lineWidth = isHovered ? 3.5 : 2.5;

      if (isHovered) {
        ctx.shadowColor = 'rgba(0, 210, 255, 0.6)';
        ctx.shadowBlur = 10;
      }

      ctx.beginPath();
      ctx.arc(pt.x, pt.y, isHovered ? 7.5 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Rótulo X (se tivermos muitos pontos como 14 dias, mostrar de 2 em 2 para não encavalar, exceto se estiver em hover)
      const shouldShowLabel = period !== '14days' || idx % 2 === 0 || isHovered;
      if (shouldShowLabel) {
        ctx.fillStyle = isHovered ? '#00d2ff' : '#9ca3af';
        ctx.font = isHovered ? 'bold 11px Outfit, Inter, sans-serif' : '11px Outfit, Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(pt.data.label, pt.x, padding.top + chartHeight + 20);
      }
    });

    // Tooltip
    if (activeIndex !== -1) {
      const pt = points[activeIndex];
      const titleText = pt.data.tooltipTitle;
      const valueText = pt.data.tooltipValue;

      ctx.font = 'bold 12px Outfit, Inter, sans-serif';
      const textWidth = Math.max(ctx.measureText(titleText).width, ctx.measureText(valueText).width);

      const ttWidth = textWidth + 24;
      const ttHeight = 54;

      let ttX = pt.x - ttWidth / 2;
      let ttY = pt.y - ttHeight - 12;

      if (ttX < 10) ttX = 10;
      if (ttX + ttWidth > width - 10) ttX = width - ttWidth - 10;
      if (ttY < 10) ttY = pt.y + 15;

      ctx.save();
      ctx.fillStyle = 'rgba(23, 28, 41, 0.96)';
      ctx.strokeStyle = 'rgba(0, 210, 255, 0.4)';
      ctx.lineWidth = 1;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.roundRect(ttX, ttY, ttWidth, ttHeight, 8);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = 'normal 11px Outfit, Inter, sans-serif';
      ctx.fillText(titleText, ttX + 12, ttY + 10);

      ctx.fillStyle = '#00d2ff';
      ctx.font = 'bold 12px Outfit, Inter, sans-serif';
      ctx.fillText(valueText, ttX + 12, ttY + 28);
    }
  }

  // Controlar animação linear das barras
  function animateChart(canvas, weeksData) {
    let percent = 0;
    const duration = 350; // ms
    const start = performance.now();

    function step(timestamp) {
      const elapsed = timestamp - start;
      percent = Math.min(1, elapsed / duration);
      canvas.dataset.animPercent = percent.toString();

      renderWeeklyReadsChart(weeksData);

      if (percent < 1) {
        requestAnimationFrame(step);
      }
    }
    requestAnimationFrame(step);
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
    const mangas = data.mangas || [];

    // Calcular pontuação híbrida
    const scoreObj = calculateReaderScore(history, mangas);
    const totalXP = scoreObj.totalXP;

    const currentRank = RankManager.getRank(totalXP);

    patentesListContainer.innerHTML = '';

    const isEnLang = isEn();
    RankManager.getAllRanks().forEach(rank => {
      const isCurrent = rank.nivel === currentRank.nivel;
      const item = document.createElement('div');
      item.className = `patente-item ${isCurrent ? 'current-rank' : ''}`;

      const rangeText = rank.cap_semana === '0' ? '0 XP' :
        rank.cap_semana.includes('+') ? `${rank.cap_semana} XP` :
          `${rank.cap_semana.replace('-', ' — ')} XP`;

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
    const locale = getLocale();
    return date.toLocaleString(locale, {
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
    showNotification(t('notify_generating_card') || 'Gerando seu Manga Tracker Card...');

    const data = StorageManager.getData();
    const history = data.history || [];
    const now = new Date();

    // 1. Coleta de Dados
    const dayOfWeek = now.getDay();
    const diffToMonday = now.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1);
    const startOfThisWeek = new Date(now.getFullYear(), now.getMonth(), diffToMonday).getTime();
    const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).getTime();
    const startOfYear = new Date(now.getFullYear(), 0, 1).getTime();

    let weekCount = 0;
    let monthCount = 0;
    let yearCount = 0;

    const counts = {};
    history.forEach(item => {
      const readAt = new Date(item.readAt).getTime();
      if (readAt >= startOfThisWeek) weekCount++;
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

    // 1.2 Calcular Patente baseada em XP Híbrido
    const scoreObj = calculateReaderScore(history, data.mangas || []);
    const totalXP = scoreObj.totalXP;
    const rank = RankManager.getRank(totalXP);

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
    const badgeText = `${rank.patente} | ${totalXP} XP`;
    ctx.font = '700 16px Outfit, sans-serif';
    const badgeTextWidth = ctx.measureText(badgeText).width;
    const badgeIconSize = 18;
    const badgeGap = 8;
    const badgeInnerPaddingX = 12; // Mesma margem para esquerda e direita!

    // Largura total: [pad 12] + [icone 18] + [gap 8] + [texto] + [pad 12]
    const badgeWidth = badgeInnerPaddingX + badgeIconSize + badgeGap + badgeTextWidth + badgeInnerPaddingX;
    const badgeX = (500 - badgeWidth) / 2;
    const badgeY = identityBoxY + 38; // Ajustado para dar mais respiro vertical ao badge maior

    const badgeGrad = ctx.createLinearGradient(badgeX, 0, badgeX + badgeWidth, 0);
    badgeGrad.addColorStop(0, '#00d2ff');
    badgeGrad.addColorStop(1, '#9d50bb');
    ctx.fillStyle = badgeGrad;
    drawRoundedRect(ctx, badgeX, badgeY, badgeWidth, 34, 17); // Aumentado para altura 34 e raio 17 para fonte 16px
    ctx.fill();

    if (rankIconImg.complete && rankIconImg.naturalWidth > 0) {
      // Desenhar ícone em branco sólido usando composição offscreen canvas
      const offCanvas = document.createElement('canvas');
      offCanvas.width = badgeIconSize;
      offCanvas.height = badgeIconSize;
      const offCtx = offCanvas.getContext('2d');

      // Desenha o ícone original
      offCtx.drawImage(rankIconImg, 0, 0, badgeIconSize, badgeIconSize);

      // Preenche apenas a forma do ícone com a cor branca
      offCtx.globalCompositeOperation = 'source-in';
      offCtx.fillStyle = '#ffffff';
      offCtx.fillRect(0, 0, badgeIconSize, badgeIconSize);

      // Ícone perfeitamente centralizado verticalmente na barra de 34px
      ctx.drawImage(offCanvas, badgeX + badgeInnerPaddingX, badgeY + 8);
    }

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(badgeText, badgeX + badgeInnerPaddingX + badgeIconSize + badgeGap, badgeY + 23); // Alinhado ao centro vertical

    // Descrição da Patente (Y baseline)
    const descY = badgeY + 47; // Ajustado simetricamente para a nova altura do badge
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = 'italic 12px Outfit, sans-serif';
    ctx.fillText(rank.descricao, 250, descY);

    // 7. Estatísticas Principais (Precisão milimétrica)
    const isEnActive = isEn();
    const stats = [
      { label: isEnActive ? 'Monday to Sunday' : 'Segunda a Domingo', value: weekCount, color: '#00d2ff', title: isEnActive ? 'WEEKLY' : 'NA SEMANA' },
      { label: isEnActive ? 'Last 30 Days' : 'Últimos 30 Dias', value: monthCount, color: '#9d50bb', title: isEnActive ? 'MONTHLY' : 'NO MÊS' },
      { label: isEnActive ? 'Current Year' : 'Ano Atual', value: yearCount, color: '#f06292', title: isEnActive ? 'ANNUALLY' : 'NO ANO' }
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
      ctx.fillText(isEnActive ? 'chapters read' : 'capítulos lidos', 125, currentY + 31);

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
    ctx.fillText(isEnActive ? `AVERAGE OF ${avgPerDay} READ PER DAY` : `MÉDIA DE ${avgPerDay} LIDOS POR DIA`, 250, currentY + 26);

    // 8.5 Contagem de Status
    const statusY = 460;
    ctx.font = 'bold 14px Outfit, sans-serif';
    const sTexts = [
      { label: (t('filter_status_reading') || 'Lendo').toUpperCase(), count: statusCounts['lendo'] || 0, color: '#00d2ff' },
      { label: (t('filter_status_read') || 'Lido').toUpperCase(), count: statusCounts['lido'] || 0, color: '#4ade80' },
      { label: (t('filter_status_want_to_read') || 'Vou Ler').toUpperCase(), count: statusCounts['vou ler'] || 0, color: '#fbbf24' },
      { label: (t('filter_status_dropped') || 'Dropei').toUpperCase(), count: statusCounts['dropei'] || 0, color: '#f87171' }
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
    ctx.fillText(isEnActive ? 'TOP 5 MOST READ MANGA' : 'TOP 5 MANGÁS MAIS LIDOS', 55, 495);

    ctx.font = '13px Outfit, sans-serif';
    topMangas.forEach(([title, count], idx) => {
      const y = 525 + (idx * 22);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      const posText = isEnActive ? `${idx + 1}` : `${idx + 1}º`;
      ctx.fillText(`${posText} ${truncateString(title, 35)}`, 55, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${count} ${isEnActive ? 'read' : 'lidos'}`, 445, y);
      ctx.textAlign = 'left';
    });

    // 10. Links e Rodapé
    ctx.textAlign = 'center';
    const footerStartY = 645;

    ctx.fillStyle = '#00d2ff';
    ctx.font = 'bold 18px Outfit, sans-serif'; 
    ctx.fillText(isEnActive ? '🛍️ CHROME WEB STORE (OFFICIAL) FREE' : '🛍️ CHROME WEB STORE (OFICIAL) FREE', 250, footerStartY);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px Outfit, sans-serif';
    ctx.fillText('Search: Manga Tracker - Personal Library Journal', 250, footerStartY + 21);

    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = '12px Outfit, sans-serif';
    ctx.fillText('github.com/CriaTattoo/manga_tracker_extension', 250, footerStartY + 42);

    // Rodapé / Assinatura do app
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.font = '12px Outfit, sans-serif';
    ctx.fillText(`Manga Tracker v${APP_VERSION} • ${isEnActive ? 'Generated on' : 'Gerado em'} ${new Date().toLocaleDateString(isEnActive ? 'en-US' : 'pt-BR')}`, 250, 706);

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
      showNotification(t('notify_card_generated') || '🚀 Card gerado com sucesso!');
    } catch (err) {
      console.error('Erro ao gerar imagem:', err);
      showNotification(t('notify_card_error') || 'Erro ao gerar imagem. Verifique as permissões.', true);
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

  async function loadSitesReferences() {
    try {
      const url = chrome.runtime.getURL('siteReferences/importar_lista_sites.json');
      const resp = await fetch(url);
      importedSitesReferences = await resp.json();
      console.log('Manager: sites references loaded, count:', importedSitesReferences.length);
    } catch (e) {
      console.error('Error loading site references:', e);
    }
  }

  function resolveSiteLanguage(site) {
    // Tenta encontrar em importar_lista_sites.json por home ou URL com prioridade máxima
    if (importedSitesReferences && importedSitesReferences.length > 0 && site.url) {
      try {
        const siteHost = new URL(site.url).hostname.replace(/^www\./, '').toLowerCase();
        const match = importedSitesReferences.find(ref => {
          try {
            if (!ref.home) return false;
            const refHost = new URL(ref.home).hostname.replace(/^www\./, '').toLowerCase();
            return siteHost === refHost || siteHost.includes(refHost) || refHost.includes(siteHost);
          } catch(e) { return false; }
        });
        if (match) {
          // Cacheia o idioma no objeto em memória
          site.language = match.idioma;
          return match.idioma;
        }
      } catch(e) {}
    }
    return site.language || 'Português'; // fallback padrão
  }
});
