/**
 * siteAdapters.js — Adaptadores de Extração Heurística e Específica por Site
 */

const SiteAdapters = {
  // Padrões de limpeza de ruído em títulos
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
    '| Comikey',
    '| Toonily'
  ],

  CHAPTER_TITLE_PATTERNS: [
    /\s*-\s*Capitulo\s*\d+.*/i,
    /\s*-\s*Chapter\s*\d+.*/i,
    /\s*-\s*Cap\s*\d+.*/i,
    /\s*-\s*Ch\s*\d+.*/i,
    /,\s*Chapter\s*\d+.*/i,
    /\s*\|\s*.*/
  ],

  /**
   * Limpa o título da página removendo ruídos de site, sufixos e números de capítulo
   */
  cleanTitle(rawTitle) {
    if (!rawTitle) return '';
    let clean = rawTitle;

    // Remove prefixo tipo [#001] (MangaPlus)
    clean = clean.replace(/\[#\d+\]\s*/i, '');

    // Remove sufixos de sites
    this.SITE_SUFFIXES.forEach(suffix => {
      if (clean.includes(suffix)) {
        clean = clean.replace(suffix, '');
      }
    });

    // Remove padrões de capítulo
    this.CHAPTER_TITLE_PATTERNS.forEach(pattern => {
      clean = clean.replace(pattern, '');
    });

    // Termos genéricos comuns
    clean = clean.replace(/Ler Online/gi, '')
                 .replace(/Read Online/gi, '')
                 .replace(/\bManga\b/gi, '');

    return clean.trim();
  },

  /**
   * Extrai o número do capítulo a partir da URL e/ou do Título da página
   */
  extractChapter(url, title = '') {
    if (!url) return null;
    let chapter = null;

    // 1. Tentar extrair do título [#001] (MangaPlus)
    if (title) {
      const titleMatch = title.match(/\[#(\d+(?:\.\d+)?)\]/);
      if (titleMatch) return titleMatch[1];
    }

    // 2. Extração por padrões de URL
    const patterns = [
      /(?:capitulo|chapter|cap|ch|ler|read|episode|ep|viewer|viewer\/)(?:[-_]?|.*?\/)(\d+(?:[.,]\d+)?)(?:\/|$|\?)/i,
      /\/(\d+(?:[.,]\d+)?)(?:\/|$|\?)/,
      /\?(?:cap|ch(?:apter)?|capitulo)=(\d+(?:[.,]\d+)?)/i,
      /(?:chapter|read|ler)\/([a-z0-9-]+)(?:\/|$|\?)/i
    ];

    for (const pattern of patterns) {
      const match = url.match(pattern);
      if (match) {
        // Ignora IDs longos no MangaPlus viewer se não for capítulo real
        if (url.includes('mangaplus') && url.includes('viewer') && match[1].length > 5) {
          continue;
        }
        chapter = match[1].replace(',', '.');
        break;
      }
    }

    return chapter;
  },

  /**
   * Normaliza URLs removendo hashes e query params redundantes
   */
  normalizeUrl(rawUrl, baseUrl = '') {
    if (!rawUrl) return '';
    try {
      const parsed = baseUrl ? new URL(rawUrl, baseUrl) : new URL(rawUrl);
      return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
    } catch (e) {
      return String(rawUrl).split('#')[0].split('?')[0].replace(/\/+$/, '');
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
