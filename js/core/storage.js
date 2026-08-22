/**
 * storage.js — Camada de Persistência, Migrações e Conversores (v6.0.0)
 */

const StorageManager = {
  fileHandle: null,
  data: {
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
  },

  /**
   * Inicializa o storage carregando dados e registrando sites nativos
   */
  async init() {
    try {
      await this.loadData();
      const result = await chrome.storage.local.get(['fileHandle']);
      if (result.fileHandle) {
        this.fileHandle = result.fileHandle;
      }
      await this.loadNativeSites();
      return true;
    } catch (error) {
      console.error('StorageManager.init: Erro ao inicializar:', error);
      return false;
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

        // Migração 2: Deduplicação e mesclagem de mangás por título
        const mergedMangas = [];
        const mangaMap = {};
        let wasMerged = false;

        mangaData.mangas.forEach(manga => {
          if (!manga.title) return;
          const titleKey = manga.title.toLowerCase().trim();
          if (!mangaMap[titleKey]) {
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

        const defaultSettings = {
          autoDetect: true,
          notifications: true,
          historyLimit: '5000',
          defaultItemsPerPage: '24',
          mangaSortBy: 'readCount',
          mangaSortOrder: 'desc'
        };
        mangaData.settings = { ...defaultSettings, ...(mangaData.settings || {}) };

        this.data = mangaData;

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

  async addManga(manga) {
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
   * Adiciona entrada ao histórico respeitando o limite configurável
   */
  async addToHistory(entry) {
    const existing = this.data.history.find(h =>
      h.mangaId === entry.mangaId &&
      h.url === entry.url &&
      h.chapter === entry.chapter
    );
    if (existing) return existing;

    const historyEntry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      mangaId: entry.mangaId,
      title: entry.title,
      chapter: entry.chapter,
      url: entry.url,
      readAt: entry.readAt || new Date().toISOString()
    };

    this.data.history.unshift(historyEntry);

    // Limite de histórico configurável
    const limitSetting = this.data.settings?.historyLimit || '5000';
    if (limitSetting !== 'unlimited') {
      const maxEntries = parseInt(limitSetting, 10) || 5000;
      if (this.data.history.length > maxEntries) {
        this.data.history = this.data.history.slice(0, maxEntries);
      }
    }

    await this.saveData();
    return historyEntry;
  },

  async updateSettings(settings) {
    this.data.settings = { ...this.data.settings, ...settings };
    await this.saveData();
  },

  getData() {
    return this.data;
  },

  async clearAllData() {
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

  /**
   * Exporta os dados em formato JSON assinado
   */
  exportData() {
    const dataToExport = { ...this.data };
    dataToExport.sites = dataToExport.sites.filter(site => !site.isNative || site.isActive);

    dataToExport._metadata = {
      app_name: "Manga Tracker - Personal Library Journal",
      version: APP_VERSION,
      official_chrome_web_store_link: "https://chromewebstore.google.com/detail/manga-tracker-personal-li/elbdegdejebkjhimmalbgghlalkledgj?authuser=2&hl=pt-BR",
      github_link: "https://github.com/CriaTattoo/manga_tracker_extension",
      google_sites_link: "https://sites.google.com/view/mangatrackerext",
      exported_at: new Date().toISOString()
    };

    return JSON.stringify(dataToExport, null, 2);
  },

  /**
   * Exporta a biblioteca para o formato Markdown (.md) estruturado com YAML Frontmatter (Obsidian)
   */
  exportToMarkdown() {
    const data = this.data;
    const mangas = data.mangas || [];
    const history = data.history || [];
    const locale = typeof window.I18n !== 'undefined' ? window.I18n.getLocale() : 'pt-BR';

    let md = `---
type: manga-library
total_mangas: ${mangas.length}
total_reads: ${history.length}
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

  async importData(jsonData) {
    try {
      const imported = JSON.parse(jsonData);
      this.data = imported;
      await chrome.storage.local.set({ fileHandle: true });
      this.fileHandle = true;
      await this.saveData();
      return true;
    } catch (error) {
      console.error('StorageManager.importData: Erro:', error);
      return false;
    }
  },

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
    dataToExport.sites = dataToExport.sites.filter(site => !site.isNative || site.isActive);

    const xmlComment = `<!--\n  Manga Tracker - Personal Library Journal v${APP_VERSION}\n  Chrome Web Store: https://chromewebstore.google.com/detail/manga-tracker-personal-li/elbdegdejebkjhimmalbgghlalkledgj?authuser=2&hl=pt-BR\n  GitHub: https://github.com/CriaTattoo/manga_tracker_extension\n  Exported on: ${new Date().toLocaleString()}\n-->\n`;

    return xmlComment + `<?xml version="1.0" encoding="UTF-8"?>\n` + this.objToXml(dataToExport, 'MangaTrackerData');
  },

  async importFromXML(xmlString) {
    try {
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(xmlString, "text/xml");
      if (xmlDoc.getElementsByTagName("parsererror").length > 0) {
        throw new Error("XML inválido");
      }
      const root = xmlDoc.getElementsByTagName('MangaTrackerData')[0];
      if (!root) throw new Error("Nó base MangaTrackerData não encontrado");

      this.data = this.xmlToObj(root);
      await chrome.storage.local.set({ fileHandle: true });
      this.fileHandle = true;
      await this.saveData();
      return true;
    } catch (error) {
      console.error('StorageManager.importFromXML: Erro:', error);
      return false;
    }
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
