// Manga Tracker - Personal Library Journal By: ZiggPony 2026
// Content script injetado dinamicamente nos sites cadastrados

(function () {
  if (window.mangaTrackerInjected) return;
  window.mangaTrackerInjected = true;

  const MANGA_PATTERNS = [
    /\/manga\//i,
    /\/mangas\//i,
    /\/titulo\//i,
    /\/title\//i,
    /\/read\//i,
    /\/ler\//i,
    /\/capitulo\//i,
    /\/chapter\//i,
    /\/cap\//i,
    /\/ch\//i,
    /\/obra\//i,
    /\/obras\//i,
    /\/series\//i,
    /\/comics\//i
  ];

  const MANGA_KEYWORDS = [
    'manga',
    'manhua',
    'manhwa',
    'capítulo',
    'chapter',
    'ler online',
    'read online'
  ];

  function isMangaPage() {
    const url = window.location.href;
    const title = document.title.toLowerCase();
    const bodyText = document.body ? document.body.innerText.toLowerCase().substring(0, 500) : '';

    const hasPattern = MANGA_PATTERNS.some(pattern => pattern.test(url));
    const hasKeyword = MANGA_KEYWORDS.some(keyword =>
      title.includes(keyword) || bodyText.includes(keyword)
    );

    return hasPattern || hasKeyword;
  }

  function cleanTitle(title) {
    if (!title) return '';
    let clean = title;
    clean = clean.replace(/\[#\d+\]\s*/i, '');

    const siteSuffixes = [
      '| MANGA Plus by SHUEISHA',
      '| MANGA Plus',
      '| VIZ',
      '- Shonen Jump',
      '| MangaDex',
      '| Manga Host',
      '| Ler Mangás',
      '| Yomu',
      '| Sakura Mangás'
    ];

    siteSuffixes.forEach(suffix => {
      if (clean.includes(suffix)) clean = clean.replace(suffix, '');
    });

    const chapterPatterns = [
      /\s*-\s*Capitulo\s*\d+.*/i,
      /\s*-\s*Chapter\s*\d+.*/i,
      /\s*-\s*Cap\s*\d+.*/i,
      /\s*-\s*Ch\s*\d+.*/i,
      /,\s*Chapter\s*\d+.*/i,
      /\s*\|\s*.*/
    ];

    chapterPatterns.forEach(pattern => {
      clean = clean.replace(pattern, '');
    });

    clean = clean.replace(/Ler Online/gi, '')
                 .replace(/Read Online/gi, '')
                 .replace(/\bManga\b/gi, '');

    return clean.trim();
  }

  function normalizeMangaUrl(rawUrl) {
    if (!rawUrl) return '';
    try {
      const parsed = new URL(rawUrl, window.location.href);
      return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
    } catch (e) {
      return String(rawUrl).split('#')[0].split('?')[0].replace(/\/+$/, '');
    }
  }

  function normalizeMangaId(id) {
    return id === null || id === undefined ? '' : String(id);
  }

  function extractMangaInfo() {
    const url = window.location.href;
    const rawDocumentTitle = document.title;

    let mangaTitle = '';
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle && ogTitle.content) {
      mangaTitle = cleanTitle(ogTitle.content);
    }

    if (!mangaTitle || mangaTitle.length > 100) {
      const titleSelectors = [
        'h1.manga-title',
        'h1.title',
        '.manga-name',
        '.series-title',
        'h1',
        'h2'
      ];

      for (const selector of titleSelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent.trim()) {
          mangaTitle = cleanTitle(element.textContent.trim());
          break;
        }
      }
    }

    if (!mangaTitle) {
      mangaTitle = cleanTitle(rawDocumentTitle);
    }

    let chapter = null;
    const titleChapterMatch = rawDocumentTitle.match(/\[#(\d+(?:\.\d+)?)\]/);
    if (titleChapterMatch) {
      chapter = titleChapterMatch[1];
    }

    if (!chapter) {
      const numMatch = url.match(/(?:capitulo|chapter|cap|ch|ler|read|episode|ep|viewer|viewer\/)(?:[-_]?|.*?\/)(\d+(?:\.\d+)?)(?:\/|$|\?)/i);
      if (numMatch) {
        chapter = numMatch[1];
      } else {
        const hashMatch = url.match(/(?:chapter|read|ler)\/([a-z0-9-]+)(?:\/|$|\?)/i);
        if (hashMatch) {
          chapter = hashMatch[1];
        } else {
          const endNumMatch = url.match(/\/(\d+(?:\.\d+)?)(?:\/|$|\?)/);
          if (endNumMatch && endNumMatch[1].length < 6) {
            chapter = endNumMatch[1];
          }
        }
      }
    }

    return {
      title: mangaTitle,
      url: url,
      chapter: chapter,
      isMangaPage: isMangaPage()
    };
  }

  async function notifyDetection() {
    const info = extractMangaInfo();
    if (info.isMangaPage) {
      try {
        await chrome.runtime.sendMessage({
          action: 'mangaDetected',
          data: info
        });
      } catch (error) {
        // Ignora caso popup/background esteja fechando
      }
    }
  }

  function showPageNotification(message, type = 'info', manga = null, chapter = null, url = null) {
    let notification = document.getElementById('manga-tracker-notification');

    if (!notification) {
      notification = document.createElement('div');
      notification.id = 'manga-tracker-notification';
      notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #667eea;
        color: white;
        padding: 16px 24px;
        border-radius: 8px;
        font-family: system-ui, -apple-system, sans-serif;
        font-size: 14px;
        z-index: 999999;
        box-shadow: 0 4px 16px rgba(0,0,0,0.3);
        max-width: 300px;
        cursor: pointer;
        animation: mtSlideIn 0.3s ease;
      `;
      document.body.appendChild(notification);
    }

    const colors = {
      info: '#667eea',
      success: '#48bb78',
      warning: '#f6ad55',
      error: '#f56565'
    };

    notification.style.background = colors[type] || colors.info;
    notification.textContent = '';

    const wrapper = document.createElement('div');
    wrapper.style.display = 'flex';
    wrapper.style.alignItems = 'center';
    wrapper.style.gap = '12px';

    const icon = document.createElement('span');
    icon.style.fontSize = '20px';
    icon.textContent = '📚';

    const text = document.createElement('div');
    text.textContent = message;

    wrapper.appendChild(icon);
    wrapper.appendChild(text);
    notification.appendChild(wrapper);

    if (manga && chapter) {
      const hint = document.createElement('div');
      hint.style.fontSize = '12px';
      hint.style.marginTop = '8px';
      hint.style.opacity = '0.85';
      hint.textContent = chrome.i18n.getMessage("content_click_to_mark_read") || 'Clique para marcar como lido';
      notification.appendChild(hint);
    }

    notification.onclick = async () => {
      if (manga && chapter && url) {
        try {
          notification.style.pointerEvents = 'none';
          await markChapterAsRead(manga, chapter, url);
          notification.textContent = chrome.i18n.getMessage("content_chapter_marked_read") || 'Capítulo marcado como lido!';
          notification.style.background = colors.success;
          setTimeout(() => {
            if (notification && notification.parentNode) {
              notification.remove();
            }
          }, 1200);
        } catch (error) {
          notification.style.pointerEvents = 'auto';
          notification.textContent = chrome.i18n.getMessage("content_error_marking_chapter") || 'Erro ao marcar capítulo';
          notification.style.background = colors.error;
        }
      }
    };

    setTimeout(() => {
      if (notification && notification.parentNode) {
        notification.style.animation = 'mtSlideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
      }
    }, 5000);
  }

  const style = document.createElement('style');
  style.textContent = `
    @keyframes mtSlideIn {
      from { transform: translateX(400px); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }
    @keyframes mtSlideOut {
      from { transform: translateX(0); opacity: 1; }
      to { transform: translateX(400px); opacity: 0; }
    }
  `;
  document.head.appendChild(style);

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'showNotification') {
      showPageNotification(message.text, message.type, message.manga, message.chapter, message.url);
      sendResponse({ success: true });
    }
    return true;
  });

  async function markChapterAsRead(manga, chapter, pageUrl) {
    if (!manga || !chapter) return;

    const storage = await chrome.storage.local.get(['mangaData']);
    const mangaData = storage.mangaData || {
      sites: [], mangas: [], history: [], settings: { autoDetect: true, notifications: true }
    };

    const currentPageUrl = normalizeMangaUrl(pageUrl);
    const requestedMangaId = normalizeMangaId(manga.id);

    let existingManga = mangaData.mangas.find(m => {
      if (normalizeMangaId(m.id) === requestedMangaId) return true;
      return normalizeMangaUrl(m.url) === currentPageUrl;
    });

    if (!existingManga) {
      existingManga = {
        id: manga.id || Date.now().toString(),
        title: manga.title || document.title || (chrome.i18n.getMessage("unknown_manga") || 'Mangá desconhecido'),
        url: pageUrl,
        siteId: manga.siteId || null,
        sites: [
          { siteId: manga.siteId || null, url: pageUrl, isPrimary: true }
        ],
        lastChapterRead: chapter,
        lastChapterUrl: pageUrl,
        latestChapter: chapter,
        lastReadAt: new Date().toISOString(),
        addedAt: new Date().toISOString(),
        status: 'lendo',
        rating: ''
      };
      mangaData.mangas.push(existingManga);
    } else {
      if (!existingManga.sites || !Array.isArray(existingManga.sites)) {
        existingManga.sites = [{ siteId: existingManga.siteId || null, url: existingManga.url || pageUrl, isPrimary: true }];
      }
      existingManga.lastChapterRead = chapter;
      existingManga.lastChapterUrl = pageUrl;
      existingManga.lastReadAt = new Date().toISOString();
      if (!existingManga.latestChapter || parseFloat(chapter) > parseFloat(existingManga.latestChapter)) {
        existingManga.latestChapter = chapter;
      }
      if (!existingManga.status || existingManga.status === 'vou ler') {
        existingManga.status = 'lendo';
      }
    }

    const existingHistory = mangaData.history.find(h =>
      h.mangaId === existingManga.id &&
      h.url === pageUrl &&
      h.chapter === chapter
    );

    if (!existingHistory) {
      mangaData.history.unshift({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        mangaId: existingManga.id,
        title: existingManga.title,
        chapter: chapter,
        url: pageUrl,
        readAt: new Date().toISOString()
      });
    }

    await chrome.storage.local.set({ mangaData });

    try {
      await chrome.runtime.sendMessage({ action: 'mangaMarkedAsRead', data: { manga: existingManga, chapter, url: pageUrl } });
    } catch (error) {
      // Ignora erro
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      setTimeout(notifyDetection, 1000);
    });
  } else {
    setTimeout(notifyDetection, 1000);
  }

  let lastUrl = window.location.href;
  new MutationObserver(() => {
    const url = window.location.href;
    if (url !== lastUrl) {
      lastUrl = url;
      setTimeout(notifyDetection, 1000);
    }
  }).observe(document.body, { childList: true, subtree: true });

  console.log('Manga Tracker: Content script carregado com sucesso');
})();
