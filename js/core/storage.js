/**
 * storage.js — Camada de Persistência, Migrações e Conversores (v6.0.0)
 */

const StorageManager = {
  backupSchemaVersion: 1,
  fileHandle: null,
  data: {
    sites: [],
    mangas: [],
    history: [],
    settings: {
      autoDetect: true,
      notifications: true,
      enableFloatingButton: true,
      floatingButtonOnlyRegistered: true,
      floatingButtonSize: 40,
      sessionInactivityMinutes: 30,
      historyLimit: '5000',
      defaultItemsPerPage: '24',
      mangaSortBy: 'readCount',
      mangaSortOrder: 'desc'
    }
  },

  /**
   * Inicializa o storage carregando dados e registrando sites nativos
   */
  async init() {
    try {
      await this.loadData();
      const result = await chrome.storage.local.get(['fileHandle', 'readerNickname']);
      if (result.readerNickname) this.data.settings.nickname = result.readerNickname;
      if (result.fileHandle) {
        this.fileHandle = result.fileHandle;
      }
      await this.loadNativeSites();
      this.initStorageListener();
      return true;
    } catch (error) {
      console.error('StorageManager.init: Erro ao inicializar:', error);
      return false;
    }
  },

  /**
   * Listener reativo em tempo real para sincronização entre Popup, Manager e Leitores
   */
  initStorageListener() {
    if (this._listenerInitialized) return;
    this._listenerInitialized = true;
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, areaName) => {
        if (areaName === 'local' && changes.mangaData) {
          const newData = changes.mangaData.newValue;
          if (newData) {
            this.data = newData;
            this.data.sites = Array.isArray(this.data.sites) ? this.data.sites : [];
            this.data.mangas = Array.isArray(this.data.mangas) ? this.data.mangas : [];
            this.data.history = Array.isArray(this.data.history) ? this.data.history : [];
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('mangaDataChanged', { detail: this.data }));
            }
          }
        }
      });
    }
  },

  /**
   * Configuração de arquivo de armazenamento local
   */
  async selectFile() {
    try {
      const result = await chrome.storage.local.get(['mangaData']);
      if (result.mangaData) {
        this.data = result.mangaData;
      }
      await chrome.storage.local.set({
        fileHandle: true,
        fileName: 'manga_tracker_data.json'
      });
      this.fileHandle = true;
      return true;
    } catch (error) {
      console.error('StorageManager.selectFile: Erro:', error);
      return false;
    }
  },

  /**
   * Carrega os dados com rotinas de migração e deduplicação
   */
  async loadData() {
    try {
      const result = await chrome.storage.local.get(['mangaData']);
      if (result.mangaData) {
        const mangaData = result.mangaData;

        mangaData.sites = Array.isArray(mangaData.sites) ? mangaData.sites : [];
        mangaData.mangas = Array.isArray(mangaData.mangas) ? mangaData.mangas : [];
        mangaData.history = Array.isArray(mangaData.history) ? mangaData.history : [];

        mangaData.history.forEach(item => XpCalculator.normalizeEntry(item));

        // Migração 1: Suporte a múltiplos canais de leitura por mangá
        mangaData.mangas.forEach(m => {
          if (!m.sites || !Array.isArray(m.sites)) {
            m.sites = [];
            if (m.siteId && m.url) {
              m.sites.push({ siteId: m.siteId, url: m.url, isPrimary: true });
            }
          } else {
            const hasPrimary = m.sites.some(s => s.isPrimary);
            if (!hasPrimary && m.sites.length > 0) {
              m.sites[0].isPrimary = true;
            }
          }
        });

        // Migração 2: Deduplicação e mesclagem de mangás por título limpo
        const mergedMangas = [];
        const mangaMap = Object.create(null);
        let wasMerged = false;

        mangaData.mangas.forEach(manga => {
          if (!manga.title) return;
          const cleanTitle = (typeof SiteAdapters !== 'undefined' && typeof SiteAdapters.cleanTitle === 'function')
            ? SiteAdapters.cleanTitle(manga.title)
            : manga.title.replace(/^(?:Ler|Read|Leer)\s+(?:Cap[ií]tulo|Chapter|Cap|Ch)\s*\d+.*?-\s*/i, '').trim();

          const titleKey = (cleanTitle || manga.title).toLowerCase().trim();
          if (!mangaMap[titleKey]) {
            manga.title = cleanTitle || manga.title;
            mangaMap[titleKey] = manga;
            mergedMangas.push(manga);
          } else {
            const primary = mangaMap[titleKey];
            wasMerged = true;

            // Mesclar sites
            if (!primary.sites) primary.sites = [{ siteId: primary.siteId, url: primary.url, isPrimary: true }];
            const secondarySites = manga.sites || [{ siteId: manga.siteId, url: manga.url }];
            secondarySites.forEach(s => {
              if (s.siteId && s.url) {
                const hasSite = primary.sites.some(ps => ps.siteId === s.siteId || ps.url === s.url);
                if (!hasSite) {
                  primary.sites.push({ siteId: s.siteId, url: s.url, isPrimary: false });
                }
              }
            });

            // Sincronizar site principal como raiz
            const primarySite = primary.sites.find(s => s.isPrimary) || primary.sites[0];
            if (primarySite) {
              primary.siteId = primarySite.siteId;
              primary.url = primarySite.url;
              primarySite.isPrimary = true;
            }

            // Atualizar referências no histórico
            mangaData.history.forEach(h => {
              if (h.mangaId === manga.id) {
                h.mangaId = primary.id;
                h.title = primary.title;
              }
            });

            // Mesclar progresso e datas
            const primaryCh = parseFloat(primary.lastChapterRead) || 0;
            const duplicateCh = parseFloat(manga.lastChapterRead) || 0;
            if (duplicateCh > primaryCh) {
              primary.lastChapterRead = manga.lastChapterRead;
              primary.lastChapterUrl = manga.lastChapterUrl || primary.lastChapterUrl;
            }

            const primaryLatest = parseFloat(primary.latestChapter) || 0;
            const duplicateLatest = parseFloat(manga.latestChapter) || 0;
            if (duplicateLatest > primaryLatest) {
              primary.latestChapter = manga.latestChapter;
            }

            const primaryReadAt = primary.lastReadAt ? new Date(primary.lastReadAt).getTime() : 0;
            const duplicateReadAt = manga.lastReadAt ? new Date(manga.lastReadAt).getTime() : 0;
            if (duplicateReadAt > primaryReadAt) {
              primary.lastReadAt = manga.lastReadAt;
            }

            const statusPriority = { 'lido': 4, 'lendo': 3, 'vou ler': 2, 'dropei': 1 };
            if ((statusPriority[manga.status] || 0) > (statusPriority[primary.status] || 0)) {
              primary.status = manga.status;
            }

            if (!primary.rating && manga.rating) {
              primary.rating = manga.rating;
            }
          }
        });

        mangaData.mangas = mergedMangas;

        if (wasMerged) {
          await chrome.storage.local.set({ mangaData });
        }

        const defaultSettings = {
          autoDetect: true,
          notifications: true,
          enableFloatingButton: true,
          floatingButtonOnlyRegistered: true,
          floatingButtonSize: 40,
          sessionInactivityMinutes: 30,
          historyLimit: '5000',
          defaultItemsPerPage: '24',
          mangaSortBy: 'readCount',
          mangaSortOrder: 'desc'
        };
        mangaData.settings = { ...defaultSettings, ...(mangaData.settings || {}) };

        this.data = mangaData;
        this.recalculateAllMangasState(true);

        if (wasMerged) {
          await this.saveData();
        }
      }
      return this.data;
    } catch (error) {
      console.error('StorageManager.loadData: Erro:', error);
      return this.data;
    }
  },

  /**
   * Registra sites oficiais nativos (MangaPlus, Viz e Manual Reading)
   */
  addNativeSites(data) {
    const officialSites = [
      {
        id: 'official_mangaplus',
        name: 'Manga Plus (Shueisha)',
        url: 'https://mangaplus.shueisha.co.jp',
        isNative: true,
        isActive: true,
        isFavorite: false,
        language: 'Inglês/Português'
      },
      {
        id: 'official_viz',
        name: 'Viz Media',
        url: 'https://www.viz.com',
        isNative: true,
        isActive: true,
        isFavorite: false,
        language: 'Inglês'
      },
      {
        id: 'official_manual',
        name: 'SEM SITE',
        url: 'https://manual-reading.invalid',
        isNative: true,
        isActive: true,
        isFavorite: false,
        language: 'N/A'
      }
    ];

    officialSites.forEach(official => {
      const existing = data.sites.find(s => s.id === official.id);
      if (!existing) {
        data.sites.push({
          ...official,
          pattern: '',
          addedAt: new Date().toISOString()
        });
      }
    });
  },

  async loadNativeSites() {
    try {
      this.addNativeSites(this.data);
      await this.saveData();
    } catch (e) {
      console.error('StorageManager.loadNativeSites: Erro:', e);
    }
  },

  /**
   * Persiste os dados em chrome.storage.local
   */
  async saveData() {
    try {
      await chrome.storage.local.set({ mangaData: this.data });
      return true;
    } catch (error) {
      console.error('StorageManager.saveData: Erro:', error);
      return false;
    }
  },

  async addSite(site) {
    const newSite = {
      id: Date.now().toString(),
      name: site.name,
      url: site.url,
      pattern: site.pattern || '',
      language: site.language || 'Português',
      addedAt: new Date().toISOString()
    };
    this.data.sites.push(newSite);
    await this.saveData();
    return newSite;
  },

  async removeSite(siteId) {
    this.data.sites = this.data.sites.filter(s => s.id !== siteId);
    await this.saveData();
  },

  async updateSite(siteId, updates) {
    const site = this.data.sites.find(s => s.id === siteId);
    if (site) {
      Object.assign(site, updates);
      await this.saveData();
      return site;
    }
    return null;
  },

  async addManga(manga, initial = null) {
    const existingManga = this.data.mangas.find(m =>
      m.title.toLowerCase().trim() === manga.title.toLowerCase().trim()
    );

    if (existingManga) {
      if (!existingManga.sites || !Array.isArray(existingManga.sites)) {
        existingManga.sites = [{ siteId: existingManga.siteId, url: existingManga.url, isPrimary: true }];
      }

      const incomingSites = manga.sites || [{ siteId: manga.siteId, url: manga.url, isPrimary: false }];
      let updated = false;

      incomingSites.forEach(inSite => {
        if (!inSite.siteId || !inSite.url) return;
        const hasSite = existingManga.sites.some(s => s.siteId === inSite.siteId || s.url === inSite.url);
        if (!hasSite) {
          existingManga.sites.push({ siteId: inSite.siteId, url: inSite.url, isPrimary: !!inSite.isPrimary });
          updated = true;
        }
      });

      if (updated) {
        const primarySite = existingManga.sites.find(s => s.isPrimary) || existingManga.sites[0];
        if (primarySite) {
          existingManga.siteId = primarySite.siteId;
          existingManga.url = primarySite.url;
        }
        await this.saveData();
      }
      return existingManga;
    }

    const initialSites = manga.sites || [{ siteId: manga.siteId, url: manga.url, isPrimary: true }];
    const primarySite = initialSites.find(s => s.isPrimary) || initialSites[0];

    const newManga = {
      id: Date.now().toString(),
      title: manga.title,
      url: primarySite ? primarySite.url : (manga.url || null),
      siteId: primarySite ? primarySite.siteId : (manga.siteId || null),
      sites: initialSites,
      lastChapterRead: manga.lastChapterRead || null,
      lastChapterUrl: manga.lastChapterUrl || null,
      latestChapter: manga.latestChapter || null,
      lastReadAt: manga.lastReadAt || null,
      status: manga.status || 'lendo',
      rating: manga.rating || '',
      obs: manga.obs || '',
      addedAt: new Date().toISOString()
    };

    if (initial && ReadingOrigin.tier(this.data, newManga, initial.chapter)) {
      ReadingOrigin.record(this.data, newManga, initial.chapter, manga.url, initial.origin);
    }
    this.data.mangas.push(newManga);
    await this.saveData();
    return newManga;
  },

  async updateManga(mangaId, updates) {
    const manga = this.data.mangas.find(m => m.id === mangaId);
    if (manga) {
      Object.assign(manga, updates);
      if (updates.sites && Array.isArray(updates.sites) && updates.sites.length > 0) {
        const primarySite = updates.sites.find(s => s.isPrimary) || updates.sites[0];
        manga.siteId = primarySite.siteId;
        manga.url = primarySite.url;
      }
      await this.saveData();
      return manga;
    }
    return null;
  },

  async removeManga(mangaId) {
    this.data.mangas = this.data.mangas.filter(m => m.id !== mangaId);
    await this.saveData();
  },

  /**
   * Sincroniza com 100% de precisão o último capítulo lido, a data e a URL de um mangá
   * com base no histórico real restante (considerando sessões e capítulos individuais).
   */
  syncMangaWithHistory(mangaId, preserveProgress = false) {
    if (!mangaId) return null;
    const manga = this.data.mangas.find(m => m.id === mangaId);
    if (!manga) return null;

    const mangaHistory = this.data.history.filter(h =>
      h.mangaId === mangaId ||
      (h.title && manga.title && h.title.trim().toLowerCase() === manga.title.trim().toLowerCase())
    );

    const review = manga.progressReview;
    if (review && String(manga.lastChapterRead ?? '') === String(review.chapter) &&
        !mangaHistory.some(row => XpCalculator.getReadTimestamp(row) > review.through)) return manga;
    if (review) delete manga.progressReview;
    if (mangaHistory.length > 0) {
      // Ordena por data decrescente (a leitura mais recente primeiro, avaliando endedAt ou readAt)
      mangaHistory.sort((a, b) => new Date(b.endedAt || b.readAt).getTime() - new Date(a.endedAt || a.readAt).getTime());
      const latest = mangaHistory[0];
      if (preserveProgress && Date.parse(manga.lastReadAt) > XpCalculator.getReadTimestamp(latest)) return manga;
      manga.lastChapterRead = latest.lastChapter || latest.chapter;
      manga.lastReadAt = latest.endedAt || latest.readAt;
      if (latest.url && !latest.url.includes('manual-reading.invalid') && latest.url.startsWith('http')) {
        manga.lastChapterUrl = latest.url;
      }
    } else if (!preserveProgress) {
      // Se não há histórico para este mangá, reverte o último lido
      manga.lastChapterRead = null;
      manga.lastReadAt = null;
      manga.lastChapterUrl = null;
    }
    return manga;
  },

  /**
   * Recalcula o estado de todos os mangás contra o histórico
   */
  recalculateAllMangasState(preserveProgress = false) {
    if (!Array.isArray(this.data.mangas) || !Array.isArray(this.data.history)) return;
    this.data.mangas.forEach(manga => {
      this.syncMangaWithHistory(manga.id, preserveProgress);
    });
  },

  /**
   * Adiciona entrada ao histórico com agrupamento inteligente de sessões e cálculo de duração
   */
  async addToHistory(entry) {
    const nowIso = entry.readAt || new Date().toISOString();
    const nowTime = new Date(nowIso).getTime();
    const chStr = String(entry.chapter);

    // 1. Verifica se a leitura mais recente no topo do histórico pertence à mesma obra
    const timeoutMin = parseInt(this.data.settings?.sessionInactivityMinutes, 10) || 30;
    const timeoutMs = timeoutMin * 60 * 1000;

    let targetSession = null;
    if (this.data.history.length > 0) {
      const topEntry = this.data.history[0];
      const isSameManga = SiteAdapters.isSameManga(entry, topEntry, SiteAdapters.seriesIndex(this.data.mangas));

      if (isSameManga && !topEntry.isBatch && !topEntry.origin && XpCalculator.sameReadingDay(topEntry, { readAt: nowIso })) {
        const topLastTime = new Date(topEntry.endedAt || topEntry.readAt).getTime();
        const timeDiff = Math.abs(nowTime - topLastTime);

        // Se a leitura foi feita dentro da janela de inatividade, agrupa na mesma sessão!
        if (timeDiff <= timeoutMs) {
          targetSession = topEntry;
        }
      }
    }

    if (targetSession) {
      // Agrupa na sessão existente
      const chaptersList = XpCalculator.chapterLabels(targetSession);
      if (!chaptersList.includes(chStr)) {
        const previousCount = XpCalculator.getChapterCount(targetSession);
        chaptersList.push(chStr);
        targetSession.chapters = chaptersList;
        targetSession.chaptersCount = previousCount + 1;
      }

      targetSession.lastChapter = chStr;
      targetSession.chapter = chStr;
      targetSession.url = entry.url || targetSession.url;
      targetSession.endedAt = nowIso;

      const startTime = new Date(targetSession.readAt).getTime();
      targetSession.durationMinutes = Math.max(1, Math.round((nowTime - startTime) / (1000 * 60)));

      if (entry.mangaId) {
        this.syncMangaWithHistory(entry.mangaId);
      } else if (entry.title) {
        const manga = this.data.mangas.find(m => m.title && m.title.trim().toLowerCase() === entry.title.trim().toLowerCase());
        if (manga) this.syncMangaWithHistory(manga.id);
      }

      await this.saveData();
      return targetSession;
    }

    // 2. Cria uma nova sessão independente
    const historyEntry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      mangaId: entry.mangaId,
      title: entry.title,
      firstChapter: chStr,
      lastChapter: chStr,
      chapter: chStr,
      chapters: [chStr],
      chaptersCount: 1,
      url: entry.url,
      readAt: nowIso,
      endedAt: nowIso,
      durationMinutes: 0,
      isBatch: false
    };

    this.data.history.unshift(historyEntry);

    // Limite de histórico configurável
    const limitSetting = this.data.settings?.historyLimit || '5000';
    if (limitSetting !== 'unlimited') {
      const maxEntries = parseInt(limitSetting, 10) || 5000;
      if (this.data.history.length > maxEntries) {
        XpCalculator.limitHistory(this.data, maxEntries);
      }
    }

    // Sincroniza o mangá com o novo histórico
    if (entry.mangaId) {
      this.syncMangaWithHistory(entry.mangaId);
    } else if (entry.title) {
      const manga = this.data.mangas.find(m => m.title && m.title.trim().toLowerCase() === entry.title.trim().toLowerCase());
      if (manga) this.syncMangaWithHistory(manga.id);
    }

    await this.saveData();
    return historyEntry;
  },

  /**
   * Adiciona um registro consolidado em lote para saltos de leitura / backfill (ex: Cap. 1 ao 200).
   * Cria exatamente 1 objeto de histórico no JSON, garantindo 0ms de espera e 99% de economia de espaço.
   */
  async addBatchHistory(batchData) {
    const nowIso = batchData.readAt || new Date().toISOString();
    const firstCh = String(batchData.firstChapter);
    const lastCh = String(batchData.lastChapter);
    const count = parseInt(batchData.chaptersCount, 10) || 1;

    const batchEntry = {
      id: `${Date.now()}_batch_${Math.random().toString(36).slice(2, 8)}`,
      mangaId: batchData.mangaId,
      title: batchData.title,
      firstChapter: firstCh,
      lastChapter: lastCh,
      chapter: lastCh,
      chaptersCount: count,
      url: batchData.url,
      readAt: nowIso,
      endedAt: nowIso,
      durationMinutes: 0,
      isBatch: true
    };

    this.data.history.unshift(batchEntry);

    // Limite de histórico configurável
    const limitSetting = this.data.settings?.historyLimit || '5000';
    if (limitSetting !== 'unlimited') {
      const maxEntries = parseInt(limitSetting, 10) || 5000;
      if (this.data.history.length > maxEntries) {
        XpCalculator.limitHistory(this.data, maxEntries);
      }
    }

    if (batchData.mangaId) {
      this.syncMangaWithHistory(batchData.mangaId);
    } else if (batchData.title) {
      const manga = this.data.mangas.find(m => m.title && m.title.trim().toLowerCase() === batchData.title.trim().toLowerCase());
      if (manga) this.syncMangaWithHistory(manga.id);
    }

    await this.saveData();
    return batchEntry;
  },

  async removeHistoryItem(historyId) {
    if (!historyId) return;
    const itemToDelete = this.data.history.find(h => h.id === historyId);
    const affectedMangaId = itemToDelete?.mangaId;
    const affectedTitle = itemToDelete?.title;

    this.data.history = this.data.history.filter(h => h.id !== historyId);

    if (affectedMangaId) {
      this.syncMangaWithHistory(affectedMangaId);
    } else if (affectedTitle) {
      const manga = this.data.mangas.find(m => m.title && m.title.trim().toLowerCase() === affectedTitle.trim().toLowerCase());
      if (manga) this.syncMangaWithHistory(manga.id);
    }

    await this.saveData();
  },

  /**
   * Compacta e otimiza o histórico antigo:
   * Agrupa leituras consecutivas da mesma obra ocorridas dentro da janela de inatividade (ou no mesmo minuto)
   * em sessões consolidadas com firstChapter, lastChapter, chaptersCount e durationMinutes.
   */
  async compactLegacyHistory() {
    if (!Array.isArray(this.data.history) || this.data.history.length === 0) {
      return { beforeCount: 0, afterCount: 0, savedCount: 0 };
    }

    const beforeCount = this.data.history.length;
    const timeoutMin = parseInt(this.data.settings?.sessionInactivityMinutes, 10) || 30;
    const timeoutMs = timeoutMin * 60 * 1000;

    // 1. Ordena do mais antigo para o mais recente para construir as sessões cronologicamente
    const sorted = this.data.history.map(item => XpCalculator.normalizeEntry({ ...item })).sort((a, b) => {
      const ta = new Date(a.readAt || 0).getTime();
      const tb = new Date(b.readAt || 0).getTime();
      return ta - tb;
    });

    const series = SiteAdapters.seriesIndex(this.data.mangas);
    const compacted = [];
    let currentSession = null;

    for (const item of sorted) {
      if (!item) continue;
      const canMerge = currentSession && !currentSession.origin && !item.origin && !currentSession.isBatch && !item.isBatch &&
        SiteAdapters.isSameManga(item, currentSession, series) &&
        XpCalculator.sameReadingDay(item, currentSession) &&
        Math.abs(new Date(item.readAt).getTime() - XpCalculator.getReadTimestamp(currentSession)) <= timeoutMs;
      if (!canMerge) {
        currentSession = item;
        compacted.push(item);
        continue;
      }
      // Separate sessions may include rereads. Only the label list is unique.
      currentSession.chapters = [...new Set([...currentSession.chapters, ...item.chapters])];
      currentSession.chaptersCount += item.chaptersCount;
      currentSession.firstChapter ??= currentSession.chapter ?? currentSession.chapters[0];
      if (XpCalculator.getReadTimestamp(item) >= XpCalculator.getReadTimestamp(currentSession)) {
        currentSession.endedAt = item.endedAt;
        currentSession.lastChapter = item.lastChapter ?? item.chapter ?? currentSession.lastChapter;
        currentSession.chapter = currentSession.lastChapter;
        currentSession.url = item.url || currentSession.url;
      }
      const elapsed = XpCalculator.getReadTimestamp(currentSession) - new Date(currentSession.readAt).getTime();
      currentSession.durationMinutes = Math.max(0, Math.round(elapsed / 60000));
    }

    // 2. Reordena decrescente (mais recente primeiro)
    compacted.sort((a, b) => new Date(b.endedAt || b.readAt).getTime() - new Date(a.endedAt || a.readAt).getTime());

    const before = XpCalculator.calculateReaderScore(this.data.history);
    const after = XpCalculator.calculateReaderScore(compacted);
    if (before.bands.some((band, i) => band.count !== after.bands[i].count))
      throw new Error('Compactação cancelada para preservar o XP.');
    const original = this.data.history;
    this.data.history = compacted;
    this.recalculateAllMangasState();
    if (!await this.saveData()) {
      this.data.history = original;
      this.recalculateAllMangasState();
      throw new Error('Não foi possível salvar a compactação.');
    }

    return {
      beforeCount,
      afterCount: compacted.length,
      savedCount: Math.max(0, beforeCount - compacted.length)
    };
  },

  async updateSettings(settings) {
    const previous = this.data.settings;
    const updated = { ...previous, ...settings };
    this.data.settings = updated;
    const saved = await this.saveData();
    if (!saved && this.data.settings === updated) this.data.settings = previous;
    return saved;
  },

  getData() {
    return this.data;
  },

  async setNickname(nickname) {
    const mangaData = { ...this.data, settings: { ...this.data.settings, nickname } };
    await chrome.storage.local.set({ readerNickname: nickname, mangaData });
    this.data = mangaData;
  },

  async clearAllData() {
    await chrome.storage.local.remove(['preImportBackup', 'pendingImportBackup', 'preReviewBackup', 'pendingReviewBackup']);
    this.data = {
      sites: [],
      mangas: [],
      history: [],
      settings: {
        autoDetect: true,
        notifications: true,
        historyLimit: '5000',
        defaultItemsPerPage: '24',
        mangaSortBy: 'readCount',
        mangaSortOrder: 'desc'
      }
    };
    await this.saveData();
  },

  // Extension releases, file layout and XP rules evolve independently.
  buildBackup(source = this.data) {
    const dataToExport = this.prepareImportedData(structuredClone(source));
    dataToExport._metadata = {
      ...dataToExport._metadata,
      app_name: "Manga Tracker - Personal Library Journal",
      version: APP_VERSION,
      official_chrome_web_store_link: "https://chromewebstore.google.com/detail/manga-tracker-personal-li/elbdegdejebkjhimmalbgghlalkledgj?authuser=2&hl=pt-BR",
      github_link: "https://github.com/CriaTattoo/manga_tracker_extension",
      google_sites_link: "https://sites.google.com/view/mangatrackerext",
      exported_at: new Date().toISOString()
    };

    return dataToExport;
  },

  exportData(source = this.data) {
    return JSON.stringify(this.buildBackup(source), null, 2);
  },

  /**
   * Exporta a biblioteca para o formato Markdown (.md) estruturado com YAML Frontmatter (Obsidian)
   */
  exportToMarkdown(data = this.data, includeBookmarks = false) {
    const mangas = data.mangas || [];
    const history = data.history || [];
    const locale = typeof window.I18n !== 'undefined' ? window.I18n.getLocale() : 'pt-BR';

    let md = `---
type: manga-library
total_mangas: ${mangas.length}
total_reads: ${XpCalculator.getReadingCounts(XpCalculator.scoringHistory(data)).totalCount + (includeBookmarks ? XpCalculator.checkpointCount(data) : 0)}
app: Manga Tracker - Personal Library Journal v${APP_VERSION}
exported_at: ${new Date().toISOString()}
---

# 📚 Manga Tracker — Diário & Biblioteca Pessoal

> Exportado em **${new Date().toLocaleString(locale)}** via Manga Tracker v${APP_VERSION}.

| Título | Status | Último Cap. Lido | Avaliação | Canais / Links | Última Leitura |
| :--- | :--- | :--- | :--- | :--- | :--- |
`;

    mangas.forEach(m => {
      const sitesStr = (m.sites || [])
        .filter(s => s.url && !s.url.includes('manual-reading.invalid'))
        .map(s => `[Link](${s.url})`)
        .join(' · ') || 'Leitura Manual';

      const lastReadFormatted = m.lastReadAt ? new Date(m.lastReadAt).toLocaleDateString(locale) : 'N/A';
      const ratingStr = m.rating || '—';
      const obsStr = m.obs ? ` *(Obs: ${m.obs})*` : '';

      md += `| **${m.title}**${obsStr} | \`${m.status || 'lendo'}\` | ${m.lastChapterRead || '—'} | ${ratingStr} | ${sitesStr} | ${lastReadFormatted} |\n`;
    });

    md += `\n\n## 📝 Notas Detalhadas por Obra\n\n`;

    mangas.forEach(m => {
      md += `### ${m.title}\n`;
      md += `\`\`\`yaml\n`;
      md += `id: "${m.id}"\n`;
      md += `status: "${m.status || 'lendo'}"\n`;
      md += `last_chapter_read: "${m.lastChapterRead || ''}"\n`;
      md += `rating: "${m.rating || ''}"\n`;
      if (m.obs) md += `observation: "${m.obs}"\n`;
      md += `added_at: "${m.addedAt || ''}"\n`;
      md += `last_read_at: "${m.lastReadAt || ''}"\n`;
      md += `\`\`\`\n\n`;

      if (m.sites && m.sites.length > 0) {
        md += `**Canais de Leitura:**\n`;
        m.sites.forEach(s => {
          if (s.url && !s.url.includes('manual-reading.invalid')) {
            md += `- [${s.isPrimary ? '★ ' : ''}${s.url}](${s.url})\n`;
          }
        });
        md += `\n`;
      }
      md += `---\n\n`;
    });

    return md;
  },

  prepareImportedData(imported) {
    if (!imported || typeof imported !== 'object' || Array.isArray(imported)) {
      throw new Error('O backup precisa conter um objeto Manga Tracker.');
    }

    const collections = ['sites', 'mangas', 'history'];
    if (!collections.some(key => Object.prototype.hasOwnProperty.call(imported, key))) {
      throw new Error('O backup não contém as listas de sites, mangás ou histórico.');
    }

    for (const key of [...collections, 'xpArchive']) {
      if (imported[key] !== undefined && !Array.isArray(imported[key])) {
        throw new Error(`A lista "${key}" do backup é inválida.`);
      }
      if ((imported[key] || []).some(item => !item || typeof item !== 'object' || Array.isArray(item))) {
        throw new Error(`Há um registro inválido na lista "${key}".`);
      }
    }

    if (imported.settings !== undefined && (!imported.settings || typeof imported.settings !== 'object' || Array.isArray(imported.settings))) {
      throw new Error('As configurações do backup são inválidas.');
    }

    const data = {
      ...imported,
      sites: imported.sites || [],
      mangas: imported.mangas || [],
      history: imported.history || [],
      settings: {
        autoDetect: true,
        notifications: true,
        enableFloatingButton: true,
        floatingButtonOnlyRegistered: true,
        floatingButtonSize: 40,
        sessionInactivityMinutes: 30,
        historyLimit: '5000',
        defaultItemsPerPage: '24',
        mangaSortBy: 'readCount',
        mangaSortOrder: 'desc',
        ...imported.settings
      }
    };

    if (data.sites.some(site => typeof site.name !== 'string' || typeof site.url !== 'string')) {
      throw new Error('Todo site do backup precisa ter nome e URL em texto.');
    }
    if (data.mangas.some(manga => typeof manga.title !== 'string')) {
      throw new Error('Todo mangá do backup precisa ter título em texto.');
    }
    if (data.mangas.some(manga => manga.sites !== undefined && !Array.isArray(manga.sites))) {
      throw new Error('Um mangá contém uma lista de canais inválida.');
    }
    if (data.mangas.some(m => !m.title.trim() || m.sites?.some(channel => !channel || typeof channel !== 'object')) ||
        data.history.some(row => !Number.isFinite(XpCalculator.getReadTimestamp(row)) ||
          (row.title != null && typeof row.title !== 'string') || (row.url != null && typeof row.url !== 'string')) ||
        (data.settings.nickname != null && typeof data.settings.nickname !== 'string'))
      throw new Error('Dados de leitura inválidos.');
    // Legacy backups sometimes stored the profile outside settings.
    const nickname = data.readerNickname || data.settings.nickname || '';
    if (typeof nickname !== 'string') throw new Error('Apelido inválido.');
    data.settings.nickname = nickname.trim();
    delete data.readerNickname;
    data.xpArchive ??= [];
    data.schemaVersion = this.backupSchemaVersion;
    data.xpFormulaVersion = XpCalculator.formulaVersion;
    const normalizeIds = row => {
      for (const key of ['id', 'siteId', 'mangaId']) {
        if (row[key] != null) row[key] = String(row[key]);
      }
    };
    data.sites.forEach(normalizeIds);
    for (const manga of data.mangas) {
      normalizeIds(manga);
      if (!manga.sites?.length) manga.sites = manga.siteId && manga.url
        ? [{ siteId: manga.siteId, url: manga.url, isPrimary: true }] : [];
      manga.sites.forEach(normalizeIds);
    }
    for (const item of data.history) {
      normalizeIds(item);
      XpCalculator.normalizeEntry(item);
      item.readAt = new Date(item.readAt).toISOString();
      item.endedAt = new Date(item.endedAt).toISOString();
      item.isBatch = Boolean(item.isBatch);
      for (const key of ['chapter', 'firstChapter', 'lastChapter']) {
        if (item[key] != null) item[key] = String(item[key]);
      }
    }
    for (const row of data.xpArchive || []) {
      if (!Number.isFinite(new Date(row.readAt).getTime()) || !Number.isSafeInteger(row.chaptersCount) || row.chaptersCount < 1)
        throw new Error('Resumo de XP inválido.');
    }
    return data;
  },

  parseBackup(content, xml = false) {
    const raw = xml ? this.parseXML(content) : JSON.parse(content.replace(/^\uFEFF/, ''));
    const sourceVersion = raw?.schemaVersion === undefined ? 0 : raw.schemaVersion;
    if (!Number.isSafeInteger(sourceVersion) || sourceVersion < 0)
      throw new Error('Versão de formato inválida.');
    if (sourceVersion > this.backupSchemaVersion || raw?.xpFormulaVersion > XpCalculator.formulaVersion)
      throw new Error('unsupported-version');
    if (sourceVersion === 1 && (!raw.settings || raw.xpFormulaVersion !== XpCalculator.formulaVersion ||
        !['sites', 'mangas', 'history', 'xpArchive'].every(key => Array.isArray(raw[key]))))
      throw new Error('Backup incompleto.');
    const full = ['sites', 'mangas', 'history'].every(key => Array.isArray(raw?.[key]));
    const data = this.prepareImportedData(raw);
    return { data, full, sourceVersion };
  },

  objToXml(obj, nodeName) {
    if (obj === null || typeof obj !== 'object') {
      const value = String(obj ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
      return '<' + nodeName + '>' + value + '</' + nodeName + '>';
    }
    let xml = '<' + nodeName + '>';
    for (let key in obj) {
      if (Array.isArray(obj[key])) {
        xml += `<${key}>`;
        for (let item of obj[key]) {
          let itemTag = key === 'mangas' ? 'Manga' : (key === 'sites' ? 'Site' : (key === 'history' ? 'Entry' : 'Item'));
          xml += this.objToXml(item, itemTag);
        }
        xml += `</${key}>`;
      } else if (typeof obj[key] === 'object' && obj[key] !== null) {
        xml += this.objToXml(obj[key], key);
      } else {
        const val = obj[key] !== null && obj[key] !== undefined ? String(obj[key]).replace(/[<>&'"]/g, c => {
          switch (c) {
            case '<': return '&lt;';
            case '>': return '&gt;';
            case '&': return '&amp;';
            case "'": return '&apos;';
            case '"': return '&quot;';
          }
        }) : '';
        xml += `<${key}>${val}</${key}>`;
      }
    }
    xml += `</${nodeName}>`;
    return xml;
  },

  xmlToObj(node) {
    if (node.nodeName === 'chapters' && (node.children.length || !node.textContent))
      return Array.from(node.children, child => child.textContent).filter(Boolean);
    if (node.children.length === 0) {
      if (['mangas', 'sites', 'history', 'xpArchive'].includes(node.nodeName)) return [];
      if (node.nodeName === 'settings') return {};
      return node.textContent;
    }

    let obj = {};
    for (let i = 0; i < node.children.length; i++) {
      let child = node.children[i];
      let nodeName = child.nodeName;
      if (['__proto__', 'constructor', 'prototype'].includes(nodeName)) throw new Error('XML inválido');

      if (['mangas', 'sites', 'history', 'xpArchive'].includes(nodeName)) {
        obj[nodeName] = [];
        for (let j = 0; j < child.children.length; j++) {
          obj[nodeName].push(this.xmlToObj(child.children[j]));
        }
      } else if (nodeName === 'settings') {
        obj[nodeName] = this.xmlToObj(child);
      } else {
        let val = this.xmlToObj(child);
        if (['title', 'name', 'url', 'id', 'mangaId', 'siteId', 'chapter', 'firstChapter', 'lastChapter', 'nickname', 'confirmedGaps', 'dismissedGaps'].includes(nodeName)) {
          obj[nodeName] = val;
          continue;
        }
        if (typeof val !== 'string') { obj[nodeName] = val; continue; }
        if (val === 'true') val = true;
        else if (val === 'false') val = false;
        else if (!isNaN(val) && val !== '') val = Number(val);
        obj[nodeName] = val;
      }
    }
    return obj;
  },

  exportToXML() {
    const dataToExport = this.buildBackup();

    const xmlComment = `<!--\n  Manga Tracker - Personal Library Journal v${APP_VERSION}\n  Chrome Web Store: https://chromewebstore.google.com/detail/manga-tracker-personal-li/elbdegdejebkjhimmalbgghlalkledgj?authuser=2&hl=pt-BR\n  GitHub: https://github.com/CriaTattoo/manga_tracker_extension\n  Exported on: ${new Date().toLocaleString()}\n-->\n`;

    return `<?xml version="1.0" encoding="UTF-8"?>\n` + xmlComment + this.objToXml(dataToExport, 'MangaTrackerData');
  },

  parseXML(xmlString) {
    const xml = new DOMParser().parseFromString(xmlString.replace(/<\?xml[^?]*\?>/, ''), 'text/xml');
    if (xml.getElementsByTagName('parsererror').length || xml.documentElement?.nodeName !== 'MangaTrackerData')
      throw new Error('XML inválido');
    return this.xmlToObj(xml.documentElement);
  },

  getData() {
    return this.data || { sites: [], mangas: [], history: [], settings: {} };
  },

  getMangas() {
    return this.data?.mangas || [];
  },

  getHistory() {
    return this.data?.history || [];
  },

  getSites() {
    return this.data?.sites || [];
  },

  getSettings() {
    return this.data?.settings || {};
  },

  hasFile() {
    return this.fileHandle !== null;
  },

  async getFileName() {
    const result = await chrome.storage.local.get(['fileName']);
    if (result.fileName) return result.fileName;
    return typeof window.t === 'function' ? window.t('popup_no_file_selected') : 'Nenhum arquivo selecionado';
  }
};

if (typeof window !== 'undefined') {
  window.StorageManager = StorageManager;
}
