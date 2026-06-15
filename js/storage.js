// Módulo para gerenciamento de arquivo JSON usando File System Access API

const StorageManager = {
  fileHandle: null,
  data: {
    sites: [],
    mangas: [],
    history: [],
    settings: {
      autoDetect: true,
      notifications: true
    }
  },

  // Inicializar storage
  async init() {
    try {
      // Sempre carregar os dados existentes, se houver, independente de arquivo externo montado
      await this.loadData();

      // Recuperar status do file handle do chrome.storage.local (se houver)
      const result = await chrome.storage.local.get(['fileHandle']);
      if (result.fileHandle) {
        this.fileHandle = result.fileHandle;
      }

      await this.loadNativeSites();

      return true;
    } catch (error) {
      console.error('Erro ao inicializar storage:', error);
      return false;
    }
  },

  // Solicitar ao usuário para selecionar arquivo
  async selectFile() {
    try {
      // Nota: File System Access API não funciona em service workers
      // Vamos usar chrome.storage.local como fallback
      const result = await chrome.storage.local.get(['mangaData']);
      if (result.mangaData) {
        this.data = result.mangaData;
      }

      // Marcar que arquivo foi "selecionado"
      await chrome.storage.local.set({
        fileHandle: true,
        fileName: 'manga_tracker_data.json'
      });

      this.fileHandle = true;
      return true;
    } catch (error) {
      console.error('Erro ao selecionar arquivo:', error);
      return false;
    }
  },

  // Carregar dados do arquivo
  async loadData() {
    try {
      const result = await chrome.storage.local.get(['mangaData']);
      if (result.mangaData) {
        // Garantir integridade da estrutura
        const mangaData = result.mangaData;

        mangaData.sites = Array.isArray(mangaData.sites) ? mangaData.sites : [];
        mangaData.mangas = Array.isArray(mangaData.mangas) ? mangaData.mangas : [];
        mangaData.history = Array.isArray(mangaData.history) ? mangaData.history : [];

        // Migração 1: Suporte a múltiplos sites (sites array)
        mangaData.mangas.forEach(m => {
          if (!m.sites || !Array.isArray(m.sites)) {
            m.sites = [];
            if (m.siteId && m.url) {
              m.sites.push({ siteId: m.siteId, url: m.url, isPrimary: true });
            }
          } else {
            // Se já tem sites mas nenhum está marcado como isPrimary, marcar o primeiro
            const hasPrimary = m.sites.some(s => s.isPrimary);
            if (!hasPrimary && m.sites.length > 0) {
              m.sites[0].isPrimary = true;
            }
          }
        });

        // Migração 2: Mesclar mangás duplicados por título
        const mergedMangas = [];
        const mangaMap = {}; // title -> primaryManga
        let wasMerged = false;

        mangaData.mangas.forEach(manga => {
          if (!manga.title) return;
          const titleKey = manga.title.toLowerCase().trim();
          if (!mangaMap[titleKey]) {
            mangaMap[titleKey] = manga;
            mergedMangas.push(manga);
          } else {
            const primary = mangaMap[titleKey];
            console.log(`Deduplicando e mesclando mangá: ${manga.title}`);
            wasMerged = true;

            // A. Mesclar sites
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

            // Sincronizar site principal como root para compatibilidade
            const primarySite = primary.sites.find(s => s.isPrimary) || primary.sites[0];
            if (primarySite) {
              primary.siteId = primarySite.siteId;
              primary.url = primarySite.url;
              primarySite.isPrimary = true;
            }

            // B. Mesclar histórico de leitura (atualizar IDs dos registros no histórico)
            mangaData.history.forEach(h => {
              if (h.mangaId === manga.id) {
                h.mangaId = primary.id;
              }
            });

            // C. Mesclar progresso (manter o maior capítulo lido)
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

            // D. Mesclar datas de leitura
            const primaryReadAt = primary.lastReadAt ? new Date(primary.lastReadAt).getTime() : 0;
            const duplicateReadAt = manga.lastReadAt ? new Date(manga.lastReadAt).getTime() : 0;
            if (duplicateReadAt > primaryReadAt) {
              primary.lastReadAt = manga.lastReadAt;
            }

            // E. Mesclar status e avaliações (priorizar o mais completo)
            const statusPriority = { 'lido': 4, 'lendo': 3, 'vou ler': 2, 'dropei': 1 };
            const primaryP = statusPriority[primary.status] || 0;
            const duplicateP = statusPriority[manga.status] || 0;
            if (duplicateP > primaryP) {
              primary.status = manga.status;
            }

            if (!primary.rating && manga.rating) {
              primary.rating = manga.rating;
            }
          }
        });

        mangaData.mangas = mergedMangas;

        const defaultSettings = { autoDetect: true, notifications: true };
        mangaData.settings = { ...defaultSettings, ...(mangaData.settings || {}) };

        this.data = mangaData;

        // Se houve fusões/mesclas, salvar os dados limpos permanentemente
        if (wasMerged) {
          await this.saveData();
        }
      }
      return this.data;
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
      return this.data;
    }
  },

  // Carregar sites oficiais (apenas MangaPlus e Viz)
  async loadNativeSites() {
    try {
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
        const existing = this.data.sites.find(s => s.id === official.id);
        if (!existing) {
          this.data.sites.push({
            ...official,
            pattern: '',
            addedAt: new Date().toISOString()
          });
        }
      });

      await this.saveData();
    } catch (e) {
      console.error('Erro ao carregar sites oficiais:', e);
    }
  },

  // Salvar dados no arquivo
  async saveData() {
    try {
      await chrome.storage.local.set({ mangaData: this.data });
      return true;
    } catch (error) {
      console.error('Erro ao salvar dados:', error);
      return false;
    }
  },

  // Adicionar site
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

  // Remover site
  async removeSite(siteId) {
    this.data.sites = this.data.sites.filter(s => s.id !== siteId);
    await this.saveData();
  },

  // Atualizar site
  async updateSite(siteId, updates) {
    const site = this.data.sites.find(s => s.id === siteId);
    if (site) {
      Object.assign(site, updates);
      await this.saveData();
      return site;
    }
    return null;
  },

  // Adicionar mangá
  async addManga(manga) {
    // Buscar mangá existente pelo título (case-insensitive)
    const existingManga = this.data.mangas.find(m =>
      m.title.toLowerCase().trim() === manga.title.toLowerCase().trim()
    );

    // Se o mangá já existir, vamos garantir que o novo site/URL seja adicionado se não existir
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
        // Atualizar root siteId e url para compatibilidade retroativa baseado no principal
        const primarySite = existingManga.sites.find(s => s.isPrimary) || existingManga.sites[0];
        if (primarySite) {
          existingManga.siteId = primarySite.siteId;
          existingManga.url = primarySite.url;
        }
        await this.saveData();
      }
      return existingManga;
    }

    // Criando um novo mangá
    const initialSites = manga.sites || [{ siteId: manga.siteId, url: manga.url, isPrimary: true }];
    const primarySite = initialSites.find(s => s.isPrimary) || initialSites[0];
    const rootSiteId = primarySite ? primarySite.siteId : (manga.siteId || null);
    const rootUrl = primarySite ? primarySite.url : (manga.url || null);

    const newManga = {
      id: Date.now().toString(),
      title: manga.title,
      url: rootUrl,
      siteId: rootSiteId,
      sites: initialSites,
      lastChapterRead: manga.lastChapterRead || null,
      lastChapterUrl: manga.lastChapterUrl || null,
      latestChapter: manga.latestChapter || null,
      lastReadAt: manga.lastReadAt || null,
      status: manga.status || 'lendo',
      rating: manga.rating || '',
      addedAt: new Date().toISOString()
    };

    this.data.mangas.push(newManga);
    await this.saveData();
    return newManga;
  },

  // Atualizar mangá
  async updateManga(mangaId, updates) {
    const manga = this.data.mangas.find(m => m.id === mangaId);
    if (manga) {
      Object.assign(manga, updates);
      // Garantir integridade de root url e siteId se sites foi atualizado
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

  // Remover mangá
  async removeManga(mangaId) {
    this.data.mangas = this.data.mangas.filter(m => m.id !== mangaId);
    await this.saveData();
  },

  // Adicionar ao histórico
  async addToHistory(entry) {
    // Evita duplicatas exatas de leitura (mesmo mangá+capítulo+URL)
    const existing = this.data.history.find(h =>
      h.mangaId === entry.mangaId &&
      h.url === entry.url &&
      h.chapter === entry.chapter
    );
    if (existing) {
      return existing;
    }

    const historyEntry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      mangaId: entry.mangaId,
      title: entry.title,
      chapter: entry.chapter,
      url: entry.url,
      // Permite registrar leituras retroativas (backfill) com data/hora customizada
      readAt: entry.readAt || new Date().toISOString()
    };

    this.data.history.unshift(historyEntry);

    // Manter apenas últimos 1000 registros
    if (this.data.history.length > 1000) {
      this.data.history = this.data.history.slice(0, 1000);
    }

    await this.saveData();
    return historyEntry;
  },

  // Atualizar configurações
  async updateSettings(settings) {
    this.data.settings = { ...this.data.settings, ...settings };
    await this.saveData();
  },

  // Obter todos os dados
  getData() {
    return this.data;
  },

  // Limpar todos os dados
  async clearAllData() {
    this.data = {
      sites: [],
      mangas: [],
      history: [],
      settings: {
        autoDetect: true,
        notifications: true
      }
    };
    await this.saveData();
  },

  // Exportar dados (JSON)
  exportData() {
    const dataToExport = { ...this.data };
    // Ocultar do import sites inativos (segundo solicitação do usuário, não vamos importar os nativos inativos
    // Para simplificar, vou exportar apenas os itens de data.sites que são Meus Sites ou sites Nativos ATIVOS)
    dataToExport.sites = dataToExport.sites.filter(site => {
      // Retorna Meus Sites ou Sites Nativos que estão ativos
      return !site.isNative || site.isActive;
    });

    // Assinatura e links oficiais para ficar de padrão nas exportações/importações
    dataToExport._metadata = {
      app_name: "Manga Tracker - Personal Library Journal",
      official_chrome_web_store_link: "https://chromewebstore.google.com/detail/manga-tracker-personal-li/elbdegdejebkjhimmalbgghlalkledgj?authuser=2&hl=pt-BR",
      github_link: "https://github.com/CriaTattoo/manga_tracker_extension",
      google_sites_link: "https://sites.google.com/view/mangatrackerext",
      exported_at: new Date().toISOString()
    };

    return JSON.stringify(dataToExport, null, 2);
  },

  // Importar dados (JSON)
  async importData(jsonData) {
    try {
      const imported = JSON.parse(jsonData);
      this.data = imported;

      // Marcar como tendo dados ativos para garantir persistência no init após refresh
      await chrome.storage.local.set({ fileHandle: true });
      this.fileHandle = true;

      await this.saveData();
      return true;
    } catch (error) {
      console.error('Erro ao importar dados JSON:', error);
      return false;
    }
  },

  // Conversores Auxiliares para XML
  objToXml(obj, nodeName) {
    let xml = `<${nodeName}>`;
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
    if (node.children.length === 0) {
      return node.textContent;
    }

    let obj = {};
    for (let i = 0; i < node.children.length; i++) {
      let child = node.children[i];
      let nodeName = child.nodeName;

      if (['mangas', 'sites', 'history'].includes(nodeName)) {
        obj[nodeName] = [];
        for (let j = 0; j < child.children.length; j++) {
          obj[nodeName].push(this.xmlToObj(child.children[j]));
        }
      } else if (nodeName === 'settings') {
        obj[nodeName] = this.xmlToObj(child);
      } else {
        let val = this.xmlToObj(child);
        if (val === 'true') val = true;
        else if (val === 'false') val = false;
        else if (!isNaN(val) && val !== '') val = Number(val);

        obj[nodeName] = val;
      }
    }
    return obj;
  },

  exportToXML() {
    const dataToExport = { ...this.data };
    dataToExport.sites = dataToExport.sites.filter(site => {
      return !site.isNative || site.isActive;
    });

    const xmlComment = `<!--\n  Manga Tracker - Personal Library Journal\n  Officially available on the Chrome Web Store: https://chromewebstore.google.com/detail/manga-tracker-personal-li/elbdegdejebkjhimmalbgghlalkledgj?authuser=2&hl=pt-BR\n  GitHub: https://github.com/CriaTattoo/manga_tracker_extension\n  Google Sites: https://sites.google.com/view/mangatrackerext\n  Exported on: ${new Date().toLocaleString()}\n-->\n`;

    return xmlComment + `<?xml version="1.0" encoding="UTF-8"?>\n` + this.objToXml(dataToExport, 'MangaTrackerData');
  },

  async importFromXML(xmlString) {
    try {
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(xmlString, "text/xml");

      if (xmlDoc.getElementsByTagName("parsererror").length > 0) {
        throw new Error("Formatação XML inválida");
      }

      const root = xmlDoc.getElementsByTagName('MangaTrackerData')[0];
      if (!root) throw new Error("Nó base MangaTrackerData não encontrado");

      const imported = this.xmlToObj(root);

      this.data = imported;
      
      // Marcar como tendo dados ativos para garantir persistência no init após refresh
      await chrome.storage.local.set({ fileHandle: true });
      this.fileHandle = true;

      await this.saveData();
      return true;
    } catch (error) {
      console.error('Erro ao importar XML:', error);
      return false;
    }
  },

  // Verificar se arquivo foi selecionado
  hasFile() {
    return this.fileHandle !== null;
  },

  // Obter nome do arquivo
  async getFileName() {
    const result = await chrome.storage.local.get(['fileName']);
    if (result.fileName) return result.fileName;
    return t('popup_no_file_selected') || 'Nenhum arquivo selecionado';
  }
};

// Tornar disponível globalmente
if (typeof window !== 'undefined') {
  window.StorageManager = StorageManager;
}
