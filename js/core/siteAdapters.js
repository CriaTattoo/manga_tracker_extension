/**
 * siteAdapters.js — Universal Manga Engine v3
 * Adaptadores de Extração Heurística e Específica por Site (PT-BR, ES, EN)
 */

var SiteAdapters = {
  // Padrões de limpeza de sufixos de sites e scanlations
  SITE_SUFFIXES: [
    '| MANGA Plus by SHUEISHA',
    '| MANGA Plus',
    '| VIZ',
    '- Shonen Jump',
    '| MangaDex',
    '| Manga Host',
    '| Ler Mangás',
    '| Yomu',
    '| Sakura Mangás',
    '- Sakura Mangás',
    '| Comikey',
    '| Toonily',
    '- ToonLivre',
    '| ToonLivre',
    '- Comic Space',
    '| Comic Space',
    '| Asura Scans',
    '- Asura Scans',
    '| Flame Comics',
    '- Flame Comics',
    '| Reaper Scans',
    '- Reaper Scans',
    '| TCB Scans',
    '- TCB Scans',
    '| Neox Scanlator',
    '- Neox Scanlator',
    '| Saikai Scans',
    '- Saikai Scans',
    '| Gekkou Scans',
    '| Argos Scan',
    '| Bandeira Scan',
    '| Flower Mangas',
    '| Tsundoku',
    '| Valkyrie Scan',
    '| Inari Scans',
    '| MH Scans',
    '| Olympus Scans',
    '| Plot Twist No Fansub',
    '| TuMangaOnline',
    '| Lectormanga',
    '| MangaFire',
    '| MangaFreak',
    '| MangaHub',
    '| MangaKatana',
    '| MangaSee',
    '| MangaPark',
    '| MangaKakalot',
    '| MangaBat',
    '| Bato.to',
    '| Batoto',
    '| Comick',
    '| Webtoon',
    '| WEBTOON',
    '| Zero Scans',
    '| Hive Scans',
    '| Void Scans',
    '| Slime Read',
    '| Tsuki Mangás',
    '| Remangas',
    '| Lee Miau',
    '| Tatakae Scan',
    '| Utoon'
  ],

  CHAPTER_TITLE_PATTERNS: [
    /\s*-\s*Cap[ií]tulo\s*\d+(?:[.,]\d+)?\s*.*/i,
    /\s*-\s*Chapter\s*\d+(?:[.,]\d+)?\s*.*/i,
    /\s*-\s*Cap\s*\d+(?:[.,]\d+)?\s*.*/i,
    /\s*-\s*Ch\s*\d+(?:[.,]\d+)?\s*.*/i,
    /\s*-\s*Epis[oó]dio\s*\d+(?:[.,]\d+)?\s*.*/i,
    /\s*-\s*Episode\s*\d+(?:[.,]\d+)?\s*.*/i,
    /,\s*Chapter\s*\d+(?:[.,]\d+)?\s*.*/i,
    /,\s*Cap[ií]tulo\s*\d+(?:[.,]\d+)?\s*.*/i,
    /\s*\|\s*.*/
  ],

  GENERIC_FOLDERS: /^(?:mangas?|obras?|series?|comics?|webtoons?|titles?|read|ler|leitor|reader|viewer|chapters?|capitulos?|caps?|episodes?|eps?|library|comic|pt-br|pt|en|es|raw)$/i,

  /**
   * Limpa o título da página removendo ruídos de site, sufixos e números de capítulo
   */
  cleanTitle(rawTitle) {
    if (!rawTitle) return '';
    let clean = rawTitle;

    // Remove prefixo tipo [#001] (MangaPlus) ou tags de scan [ScanName]
    clean = clean.replace(/\[#\d+\]\s*/i, '');
    clean = clean.replace(/^\[[^\]]+\]\s*/, '');

    // Remove sufixos de sites conhecidos
    this.SITE_SUFFIXES.forEach(suffix => {
      if (clean.includes(suffix)) {
        clean = clean.replace(suffix, '');
      }
    });

    // Remove prefixos comuns no início do título como "Ler Capítulo 98 Mushoku Tensei", "ToonLivre | ...", etc.
    clean = clean.replace(/^(?:ToonLivre|Sakura\s+Mang[aá]s?|Manga\s+Plus)\s*[-|–—:]\s*/i, '');
    clean = clean.replace(/^(?:Ler|Read|Leer)\s+(?:Cap[ií]tulo|Chapter|Cap|Ch|Epis[oó]dio|Ep)\s*\d+(?:[.,]\d+)?\s*(?:-|–|—|de|do|da|:)?\s*/i, '');
    clean = clean.replace(/^(?:Cap[ií]tulo|Chapter|Cap|Ch|Epis[oó]dio|Ep)\s*\d+(?:[.,]\d+)?\s*(?:-|–|—|de|do|da|:)?\s*/i, '');
    clean = clean.replace(/^(?:Ler|Read|Leer)\s+(?:Online\s+)?(?:-|–|—|de|do|da|:)?\s*/i, '');

    // Remove padrões de capítulo no meio ou final do título
    this.CHAPTER_TITLE_PATTERNS.forEach(pattern => {
      clean = clean.replace(pattern, '');
    });

    // Termos genéricos comuns
    clean = clean.replace(/Ler Online/gi, '')
                 .replace(/Read Online/gi, '')
                 .replace(/Leer Online/gi, '')
                 .replace(/\bManga\b/gi, '')
                 .replace(/\bManhwa\b/gi, '')
                 .replace(/\bManhua\b/gi, '')
                 .replace(/\bWebtoon\b/gi, '');

    return clean.trim();
  },

  /**
   * Extrai o slug canônico (identificador único da obra) a partir de uma URL.
   * Filtra rotas genéricas como /obras/, /manga/, /series/, /read/, etc.
   */
  extractCanonicalSlug(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return '';
    try {
      const parsed = new URL(rawUrl);
      const segments = parsed.pathname.split('/').filter(Boolean);
      
      const cleanSegments = segments.filter(seg => {
        if (this.GENERIC_FOLDERS.test(seg)) return false;
        // Ignora segmentos puramente numéricos que são capítulos (ex: /95/ ou /181.5/)
        if (/^\d+(?:\.\d+)?$/.test(seg)) return false;
        return true;
      });

      if (cleanSegments.length === 0) return '';

      // O primeiro segmento limpo representa o slug da obra
      let slug = cleanSegments[0].toLowerCase();

      // Remove sufixos de ID acoplados (ex: "manga-name.12345" -> "manga-name")
      slug = slug.replace(/\.[a-z0-9]{4,}$/i, '');
      // Remove prefixos como "comic-" (ex: Olympus "comic-manga-slug" -> "manga-slug")
      slug = slug.replace(/^comic-/i, '');

      return slug;
    } catch (e) {
      return '';
    }
  },

  NON_MANGA_PATH_BLACKLIST: /\/(?:game|games|match|play|video|videos|watch|user|users|profile|post|posts|article|articles|product|products|item|items|cart|order|orders|news|photo|photos|forum|thread|search|category|tag|help|about|contact|auth|login|signup)(?:\/|$|\?)/i,

  /**
   * Valida se um valor de capítulo é plausível e seguro
   */
  isValidChapter(ch) {
    if (ch === null || ch === undefined) return false;
    const str = String(ch).trim();
    if (!str || str === '--') return false;
    const num = parseFloat(str);
    if (isNaN(num)) return false;
    // Capítulos de mangás/manhwas são números positivos razoáveis (<= 5000)
    if (num <= 0 || num > 5000) return false;
    // Rejeita strings com mais de 5 dígitos na parte inteira (ex: IDs de 10+ dígitos)
    const baseDigits = str.split(/[.,]/)[0].replace(/\D/g, '');
    if (baseDigits.length > 5) return false;
    return true;
  },

  // Use registered series links only. A saved chapter link can itself be corrupt.
  seriesKey(url) {
    const slug = this.extractCanonicalSlug(url);
    return slug ? new URL(url).origin + '/' + slug : '';
  },

  seriesIndex(mangas) {
    const owners = new Map();
    const ids = new Map();
    for (const manga of mangas) {
      if (manga.id != null) ids.set(String(manga.id), manga);
      for (const link of [manga.url, ...(manga.sites || []).map(site => site?.url)]) {
        const key = this.seriesKey(link);
        if (key) owners.set(key, owners.has(key) && owners.get(key) !== manga ? null : manga);
      }
    }
    return { owners, ids };
  },

  conflictingOwner(row, index) {
    if (!row?.url || !index) return null;
    const owner = index.owners.get(this.seriesKey(row.url));
    if (!owner) return null;
    const claimed = index.ids.get(String(row.mangaId ?? row.id));
    if (claimed) return claimed === owner ? null : owner;
    return row.title && this.cleanTitle(row.title).toLowerCase() !== this.cleanTitle(owner.title).toLowerCase()
      ? owner : null;
  },

  isSameManga(manga, entry, index) {
    if (!manga || !entry) return false;
    if (this.conflictingOwner(manga, index) || this.conflictingOwner(entry, index)) return false;
    const getId = record => {
      const value = record.mangaId !== null && record.mangaId !== undefined ? record.mangaId : record.id;
      return value === null || value === undefined ? '' : String(value).trim();
    };
    const mangaId = getId(manga);
    const entryId = getId(entry);
    if (mangaId && entryId) return mangaId === entryId;

    const mangaTitle = String(manga.title || '').trim().toLowerCase();
    const entryTitle = String(entry.title || '').trim().toLowerCase();
    return Boolean(mangaTitle && entryTitle && mangaTitle === entryTitle);
  },

  // The reader follows the last confirmed position, including during a reread.
  isCurrentChapterConfirmed(manga, chapter) {
    if (!manga || !this.isValidChapter(chapter) || !this.isValidChapter(manga.lastChapterRead)) return false;
    const number = value => Number(String(value).trim().replace(',', '.'));
    return number(manga.lastChapterRead) === number(chapter);
  },

  /**
   * Verifica se a URL pertence a um site registrado/habilitado no sistema
   */
  isSiteRegistered(url, sites = []) {
    if (!url || !Array.isArray(sites) || sites.length === 0) return false;
    try {
      const urlObj = new URL(url);
      const currentHost = urlObj.hostname.replace(/^www\./, '').toLowerCase();
      return sites.some(s => {
        if (!s || s.isActive === false || !s.url) return false;
        try {
          const siteHost = new URL(s.url).hostname.replace(/^www\./, '').toLowerCase();
          return currentHost === siteHost || currentHost.endsWith('.' + siteHost) || siteHost.endsWith('.' + currentHost);
        } catch (e) {
          return url.includes(s.url);
        }
      });
    } catch (e) {
      return false;
    }
  },

  /**
   * Extrai o número do capítulo a partir da URL e/ou do Título da página
   */
  extractChapter(url, title = '') {
    if (!url) return null;

    // Se estiver em rota explicitamente não-mangá (ex: chess.com/game/123), bloqueia
    const isBlacklistedRoute = this.NON_MANGA_PATH_BLACKLIST.test(url);
    let chapter = null;

    // Sakura can change the URL before updating the previous chapter title.
    const readerPath = url.match(/^https?:\/\/[^/]+\/obras\/[^/?#]+\/(\d+(?:[.,]\d+)?)\/?(?:[?#]|$)/i);
    if (readerPath && this.isValidChapter(readerPath[1])) return readerPath[1].replace(',', '.');

    // 1. Tentar extrair do título [#001] (MangaPlus) ou Cap. 95
    if (title) {
      const titleMatch = title.match(/\[#(\d+(?:\.\d+)?)\]/);
      if (titleMatch && this.isValidChapter(titleMatch[1])) {
        return titleMatch[1];
      }

      const titleCapMatch = title.match(/(?:cap[ií]tulo|chapter|cap|ch|epis[oó]dio|ep)\.?\s*(\d+(?:[.,]\d+)?)/i);
      if (titleCapMatch) {
        const candidate = titleCapMatch[1].replace(',', '.');
        if (this.isValidChapter(candidate)) {
          chapter = candidate;
        }
      }
    }

    // Se estiver em rota bloqueada e o título não confirmou explicitamente que é capítulo, aborta
    if (isBlacklistedRoute && !chapter) {
      return null;
    }

    // 2. Extração por padrões de URL
    if (!chapter) {
      // Padrões com palavras-chave explícitas de capítulo
      const explicitPatterns = [
        /(?:capitulo|chapter|cap|ch|episodio|episode|ep|viewer|leitor|reader)(?:[-_]?|.*?\/)(\d+(?:[.,]\d+)?)(?:\/|$|\?)/i,
        /\?(?:cap|ch(?:apter)?|capitulo|episode|ep)=(\d+(?:[.,]\d+)?)/i,
        /(?:chapter|read|ler|leitor)\/([a-z0-9-]+)(?:\/|$|\?)/i
      ];

      for (const pattern of explicitPatterns) {
        const match = url.match(pattern);
        if (match) {
          // Ignora IDs longos no MangaPlus viewer se não for capítulo real
          if (url.includes('mangaplus') && url.includes('viewer') && match[1].length > 5) {
            continue;
          }
          const candidate = match[1].replace(',', '.');
          if (this.isValidChapter(candidate)) {
            chapter = candidate;
            break;
          }
        }
      }

      // Se ainda não achou, tenta padrão contextual de mangá (ex: /manga/slug/12 ou /obra/slug/12)
      if (!chapter) {
        const mangaContextPattern = /(?:\/manga\/|\/mangas\/|\/manhwa\/|\/manhua\/|\/webtoon\/|\/comic\/|\/comics\/|\/obra\/|\/obras\/|\/series\/|\/titles?\/|\/read\/|\/ler\/)[^/]+\/(\d+(?:[.,]\d+)?)(?:\/|$|\?)/i;
        const contextMatch = url.match(mangaContextPattern);
        if (contextMatch) {
          const candidate = contextMatch[1].replace(',', '.');
          if (this.isValidChapter(candidate)) {
            chapter = candidate;
          }
        }
      }
    }

    return (chapter && this.isValidChapter(chapter)) ? chapter : null;
  },

  /**
   * Identifica se a página atual é um Leitor de Capítulos ativo ou apenas Perfil/Sinopse da Obra
   */
  isReaderPage(url, title = '') {
    const ch = this.extractChapter(url, title);
    if (!ch || !this.isValidChapter(ch)) return false;

    // Se possui palavras de capítulo ou viewer na URL ou título
    const readerUrlKeywords = /(?:capitulo|chapter|cap|ch|ler|read|viewer|leitor|reader|episodio|episode|ep|\/\d+(?:\/|$|\?))/i;
    return readerUrlKeywords.test(url);
  },

  /**
   * Busca e correspondência em 4 camadas hierárquicas
   */
  findMangaMatch(mangas, rawUrl, rawTitle) {
    if (!Array.isArray(mangas) || mangas.length === 0) return null;

    const normPageUrl = this.normalizeUrl(rawUrl).toLowerCase();
    const pageSlug = this.extractCanonicalSlug(rawUrl);
    let pageHostname = '';
    try { pageHostname = new URL(rawUrl).hostname.replace(/^www\./, ''); } catch (e) {}

    // Camada 1: Correspondência Exata de URL
    if (normPageUrl) {
      let match = mangas.find(m => {
        const mUrl = this.normalizeUrl(m.url).toLowerCase();
        if (mUrl && (mUrl === normPageUrl || normPageUrl.startsWith(mUrl + '/'))) return true;

        if (m.sites && Array.isArray(m.sites)) {
          return m.sites.some(s => {
            const sUrl = this.normalizeUrl(s.url).toLowerCase();
            return sUrl && (sUrl === normPageUrl || normPageUrl.startsWith(sUrl + '/'));
          });
        }
        return false;
      });
      if (match) return match;
    }

    // Camada 2: Correspondência por Domínio + Slug Canônico
    if (pageSlug && pageHostname) {
      let match = mangas.find(m => {
        const urlsToCheck = [m.url];
        if (m.sites && Array.isArray(m.sites)) {
          m.sites.forEach(s => { if (s && s.url && !urlsToCheck.includes(s.url)) urlsToCheck.push(s.url); });
        }

        return urlsToCheck.some(u => {
          if (!u) return false;
          try {
            const uHost = new URL(u).hostname.replace(/^www\./, '');
            if (uHost !== pageHostname && !pageHostname.includes(uHost) && !uHost.includes(pageHostname)) return false;
            const mSlug = this.extractCanonicalSlug(u);
            return mSlug && mSlug === pageSlug;
          } catch (e) {
            return false;
          }
        });
      });
      if (match) return match;
    }

    // Consult the last chapter only after every registered series has been checked.
    if (normPageUrl) {
      const previous = mangas.find(m => this.normalizeUrl(m.lastChapterUrl).toLowerCase() === normPageUrl);
      if (previous) return previous;
    }

    // Camada 3: Correspondência por Título Limpo
    if (rawTitle) {
      const cleanTargetTitle = this.cleanTitle(rawTitle).toLowerCase().trim();
      if (cleanTargetTitle.length > 0) {
        // 3.1 Correspondência exata
        let match = mangas.find(m => {
          if (!m.title) return false;
          const cleanMTitle = this.cleanTitle(m.title).toLowerCase().trim();
          return cleanMTitle === cleanTargetTitle;
        });
        if (match) return match;

        // 3.2 Correspondência por Inclusão/Substring inteligente
        match = mangas.find(m => {
          if (!m.title) return false;
          const cleanMTitle = this.cleanTitle(m.title).toLowerCase().trim();
          if (cleanMTitle.length >= 4 && cleanTargetTitle.length >= 4) {
            return cleanTargetTitle.includes(cleanMTitle) || cleanMTitle.includes(cleanTargetTitle);
          }
          return false;
        });
        if (match) return match;
      }
    }

    return null;
  },

  /**
   * Normaliza URLs removendo hashes e query params redundantes
   */
  normalizeUrl(rawUrl, baseUrl = '') {
    if (!rawUrl || typeof rawUrl !== 'string') return '';
    const trimmed = rawUrl.trim();
    if (trimmed === '###' || trimmed.startsWith('#') || trimmed.includes('manual-reading.invalid') || !trimmed.startsWith('http')) {
      return '';
    }
    try {
      const parsed = baseUrl ? new URL(trimmed, baseUrl) : new URL(trimmed);
      return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
    } catch (e) {
      return trimmed.split('#')[0].split('?')[0].replace(/\/+$/, '');
    }
  },

  /**
   * Valida se uma URL é HTTP/HTTPS segura
   */
  isSafeUrl(url) {
    try {
      const parsed = new URL(url);
      return ['http:', 'https:'].includes(parsed.protocol);
    } catch (e) {
      return false;
    }
  }
};

if (typeof window !== 'undefined') {
  window.SiteAdapters = SiteAdapters;
}
