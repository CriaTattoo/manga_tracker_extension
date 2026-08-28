// Manga Tracker - Personal Library Journal By: ZiggPony 2026
// Content script injetado dinamicamente nos sites cadastrados (v6.0.2 - Universal Manga Engine v3)

(function () {
  if (window.mangaTrackerInjected) return;
  window.mangaTrackerInjected = true;

  let pollInterval = null;
  let domObserver = null;

  function isExtensionValid() {
    try {
      return typeof chrome !== 'undefined' && Boolean(chrome.runtime && chrome.runtime.id);
    } catch (e) {
      return false;
    }
  }

  function cleanupOrphanedScript() {
    if (pollInterval) {
      clearInterval(pollInterval);
      pollInterval = null;
    }
    if (domObserver) {
      try { domObserver.disconnect(); } catch (e) {}
      domObserver = null;
    }
    if (fabContainer && fabContainer.parentNode) {
      fabContainer.remove();
    }
  }

  async function safeStorageGet(keys) {
    if (!isExtensionValid()) {
      cleanupOrphanedScript();
      return {};
    }
    try {
      return await chrome.storage.local.get(keys);
    } catch (e) {
      cleanupOrphanedScript();
      return {};
    }
  }

  async function safeStorageSet(data) {
    if (!isExtensionValid()) {
      cleanupOrphanedScript();
      return false;
    }
    try {
      await chrome.storage.local.set(data);
      return true;
    } catch (e) {
      cleanupOrphanedScript();
      return false;
    }
  }

  async function safeSendMessage(msg) {
    if (!isExtensionValid()) {
      cleanupOrphanedScript();
      return;
    }
    try {
      await chrome.runtime.sendMessage(msg);
    } catch (e) {}
  }

  const MANGA_PATTERNS = [
    /\/manga\//i,
    /\/mangas\//i,
    /\/titulo\//i,
    /\/title\//i,
    /\/titles\//i,
    /\/read\//i,
    /\/ler\//i,
    /\/capitulo\//i,
    /\/chapter\//i,
    /\/cap\//i,
    /\/ch\//i,
    /\/obra\//i,
    /\/obras\//i,
    /\/series\//i,
    /\/comics\//i,
    /\/comic\//i,
    /\/webtoon\//i,
    /\/viewer\//i,
    /\/leitor\//i,
    /\/reader\//i
  ];

  const MANGA_KEYWORDS = [
    'manga',
    'manhua',
    'manhwa',
    'webtoon',
    'capítulo',
    'chapter',
    'cap.',
    'ch.',
    'ler online',
    'read online',
    'ler primeiro',
    'sinopse',
    'scan'
  ];

  function isMangaPage() {
    const url = window.location.href;
    const title = document.title.toLowerCase();
    const bodyText = document.body ? document.body.innerText.toLowerCase().substring(0, 2000) : '';

    // Se estiver em rota excluída de não-mangá (ex: chess.com/game/123), aborta imediatamente
    if (typeof SiteAdapters !== 'undefined' && SiteAdapters.NON_MANGA_PATH_BLACKLIST && SiteAdapters.NON_MANGA_PATH_BLACKLIST.test(url)) {
      return false;
    }

    const hasPattern = MANGA_PATTERNS.some(pattern => pattern.test(url));
    const hasKeyword = MANGA_KEYWORDS.some(keyword =>
      title.includes(keyword) || bodyText.includes(keyword)
    );

    // Seletor específico de leitor/título de mangás (SEM seletores genéricos como h1 ou h2)
    const hasMangaElements = !!document.querySelector('.manga-title, .series-title, .capitulos, [class*="chapter-"], [class*="capitulo-"], [class*="reader-"], #reader, .reader-area, .comic-view, .read-container, #chapter-heading, .viewer-cnt');

    return hasPattern || (hasKeyword && hasMangaElements);
  }

  function cleanTitle(title) {
    if (typeof SiteAdapters !== 'undefined' && typeof SiteAdapters.cleanTitle === 'function') {
      return SiteAdapters.cleanTitle(title);
    }
    if (!title) return '';
    let clean = title.replace(/\[#\d+\]\s*/i, '').replace(/^\[[^\]]+\]\s*/, '');
    clean = clean.replace(/^(?:Ler|Read|Leer)\s+(?:Cap[ií]tulo|Chapter|Cap|Ch|Epis[oó]dio|Ep)\s*\d+(?:[.,]\d+)?\s*(?:-|–|—|de|do|da|:)?\s*/i, '');
    clean = clean.replace(/^(?:Cap[ií]tulo|Chapter|Cap|Ch|Epis[oó]dio|Ep)\s*\d+(?:[.,]\d+)?\s*(?:-|–|—|de|do|da|:)?\s*/i, '');
    clean = clean.replace(/^(?:Ler|Read|Leer)\s+(?:Online\s+)?(?:-|–|—|de|do|da|:)?\s*/i, '');
    clean = clean.replace(/\s*-\s*Cap[ií]tulo\s*\d+.*/i, '')
                 .replace(/\s*-\s*Chapter\s*\d+.*/i, '')
                 .replace(/\s*\|\s*.*/, '')
                 .replace(/\s*-\s*Sakura Mang[aá]s.*/i, '');
    clean = clean.replace(/Ler Online/gi, '')
                 .replace(/Read Online/gi, '')
                 .replace(/\bManga\b/gi, '');
    return clean.trim();
  }

  function extractMangaInfo() {
    const url = window.location.href;
    const rawDocumentTitle = document.title;

    let mangaTitle = '';
    const ogTitle = document.querySelector('meta[property="og:title"], meta[name="twitter:title"]');
    if (ogTitle && ogTitle.content) {
      const candidate = cleanTitle(ogTitle.content);
      if (candidate && !/^(?:toonlivre|manhwas?\s+e\s+webtoons?|ler\s+mang[aá]s?|manga\s+tracker)/i.test(candidate)) {
        mangaTitle = candidate;
      }
    }

    if (!mangaTitle || mangaTitle.length > 100) {
      const titleSelectors = [
        'header a[href*="/"]',
        '.reader-header span',
        'h1.manga-title',
        'h1.title',
        'h1.entry-title',
        '.manga-name',
        '.series-title',
        '.chapter-title',
        '#chapter-heading'
      ];

      for (const selector of titleSelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent.trim()) {
          const candidate = cleanTitle(element.textContent.trim());
          if (candidate && candidate.length > 2 && !/^(?:cap[ií]tulo|chapter|vol|volume)\s*\d+/i.test(candidate)) {
            mangaTitle = candidate;
            break;
          }
        }
      }
    }

    // Se ainda não achou o título, tenta o link pai do leitor (breadcrumb)
    if (!mangaTitle) {
      const breadcrumbMangaLink = document.querySelector('.breadcrumb a:not(:first-child), .breadcrumbs a:not(:first-child), a[href*="/obras/"], a[href*="/manga/"], a[href*="/series/"]');
      if (breadcrumbMangaLink && breadcrumbMangaLink.textContent.trim()) {
        mangaTitle = cleanTitle(breadcrumbMangaLink.textContent.trim());
      }
    }

    if (!mangaTitle) {
      mangaTitle = cleanTitle(rawDocumentTitle);
    }

    // Fallback de título pelo slug canônico da URL (ex: /necromante-rei-dos-mortos/279 -> "Necromante Rei Dos Mortos")
    if (!mangaTitle || mangaTitle.length === 0 || /^(?:toonlivre|manhwas|ler)/i.test(mangaTitle)) {
      const slug = (typeof SiteAdapters !== 'undefined' && typeof SiteAdapters.extractCanonicalSlug === 'function')
        ? SiteAdapters.extractCanonicalSlug(url)
        : '';
      if (slug) {
        mangaTitle = slug.replace(/[-_]+/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
      }
    }

    let chapter = null;
    if (typeof SiteAdapters !== 'undefined' && typeof SiteAdapters.extractChapter === 'function') {
      chapter = SiteAdapters.extractChapter(url, rawDocumentTitle);
    } else {
      const titleChapterMatch = rawDocumentTitle.match(/\[#(\d+(?:\.\d+)?)\]/);
      if (titleChapterMatch) {
        chapter = titleChapterMatch[1];
      }

      if (!chapter) {
        const numMatch = url.match(/(?:capitulo|chapter|cap|ch|episodio|episode|ep|ler|read|viewer|leitor|reader)(?:[-_]?|.*?\/)(\d+(?:[.,]\d+)?)(?:\/|$|\?)/i);
        if (numMatch) {
          const candidate = numMatch[1].replace(',', '.');
          if (parseFloat(candidate) > 0 && parseFloat(candidate) <= 5000 && candidate.length <= 6) {
            chapter = candidate;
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

  function findManga(mangas, rawUrl, rawTitle) {
    if (typeof SiteAdapters !== 'undefined' && typeof SiteAdapters.findMangaMatch === 'function') {
      return SiteAdapters.findMangaMatch(mangas, rawUrl, rawTitle);
    }

    if (!Array.isArray(mangas) || mangas.length === 0) return null;
    const cleanTargetTitle = cleanTitle(rawTitle).toLowerCase().trim();
    if (!cleanTargetTitle) return null;
    return mangas.find(m => m.title && cleanTitle(m.title).toLowerCase().trim() === cleanTargetTitle);
  }

  function normalizeMangaId(id) {
    return id === null || id === undefined ? '' : String(id);
  }

  async function notifyDetection() {
    if (!isExtensionValid()) {
      cleanupOrphanedScript();
      return;
    }
    const storage = await safeStorageGet(['mangaData']);
    const mangaData = storage.mangaData || { sites: [], mangas: [] };
    const sites = Array.isArray(mangaData.sites) ? mangaData.sites : [];
    const isRegistered = (typeof SiteAdapters !== 'undefined' && typeof SiteAdapters.isSiteRegistered === 'function')
      ? SiteAdapters.isSiteRegistered(window.location.href, sites)
      : false;

    const info = extractMangaInfo();
    if (info.isMangaPage && (isRegistered || findManga(mangaData.mangas || [], info.url, info.title))) {
      await safeSendMessage({
        action: 'mangaDetected',
        data: info
      });
    }
    updateFloatingButton();
  }

  // Elementos do Botão Flutuante (FAB)
  let fabContainer = null;
  let fabButton = null;
  let fabTooltip = null;
  let currentDetectedData = null;

  // Variáveis para controle de arraste
  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let fabStartLeft = 0;
  let fabStartTop = 0;
  let scrollTimeout = null;

  function createFloatingButton() {
    if (fabContainer) {
      if (document.body && !document.getElementById('mtFabContainer')) {
        document.body.appendChild(fabContainer);
      }
      return;
    }

    // Injeta estilos CSS específicos do FAB
    const styleEl = document.createElement('style');
    styleEl.id = 'mt-fab-styles';
    styleEl.textContent = `
      #mtFabContainer {
        position: fixed !important;
        bottom: 30px;
        right: 30px;
        z-index: 2147483647 !important;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
        user-select: none;
        touch-action: none;
        transition: opacity 0.25s ease;
      }
      #mtFabButton {
        width: 40px;
        height: 40px;
        border-radius: 50%;
        border: 2px solid #ffffff;
        cursor: grab;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 16px rgba(0,0,0,0.5), inset 0 1px 2px rgba(255,255,255,0.4);
        transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.2s ease, background 0.3s ease;
        outline: none;
        padding: 0;
      }
      #mtFabButton:active {
        cursor: grabbing;
        transform: scale(0.92);
      }
      #mtFabButton.fab-read {
        background: linear-gradient(135deg, #10b981 0%, #059669 100%);
        box-shadow: 0 0 14px rgba(16, 185, 129, 0.6), 0 4px 12px rgba(0,0,0,0.4);
      }
      #mtFabButton.fab-unread {
        background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
        box-shadow: 0 0 14px rgba(239, 68, 68, 0.6), 0 4px 12px rgba(0,0,0,0.4);
      }
      #mtFabButton .mt-fab-label {
        font-size: 8px;
        font-weight: 800;
        color: rgba(255,255,255,0.85);
        letter-spacing: 0.5px;
        line-height: 1;
        text-transform: uppercase;
      }
      #mtFabButton .mt-fab-chapter {
        font-size: 11px;
        font-weight: 900;
        color: #ffffff;
        line-height: 1.1;
        max-width: 34px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      #mtFabTooltip {
        position: absolute;
        bottom: 100%;
        right: 0;
        margin-bottom: 8px;
        background: rgba(15, 23, 42, 0.95);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        border: 1px solid rgba(255, 255, 255, 0.15);
        border-radius: 10px;
        padding: 10px 14px;
        color: #f8fafc;
        width: 210px;
        box-shadow: 0 8px 24px rgba(0,0,0,0.6);
        pointer-events: none;
        opacity: 0;
        visibility: hidden;
        transform: translateY(6px);
        transition: opacity 0.2s ease, transform 0.2s ease, visibility 0.2s;
        z-index: 2147483647 !important;
      }
      #mtFabContainer:hover #mtFabTooltip {
        opacity: 1;
        visibility: visible;
        transform: translateY(0);
      }
      .mt-tooltip-title {
        font-size: 12px;
        font-weight: 700;
        color: #38bdf8;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        margin-bottom: 4px;
      }
      .mt-tooltip-row {
        display: flex;
        justify-content: space-between;
        font-size: 11px;
        margin-bottom: 3px;
        color: #94a3b8;
      }
      .mt-tooltip-row strong {
        color: #f1f5f9;
      }
      .mt-tooltip-status-badge {
        display: inline-block;
        font-size: 9.5px;
        font-weight: 700;
        padding: 2px 6px;
        border-radius: 4px;
        margin-top: 4px;
        text-transform: uppercase;
      }
      .mt-tooltip-status-badge.read {
        background: rgba(16, 185, 129, 0.2);
        color: #34d399;
        border: 1px solid rgba(16, 185, 129, 0.4);
      }
      .mt-tooltip-status-badge.unread {
        background: rgba(239, 68, 68, 0.2);
        color: #f87171;
        border: 1px solid rgba(239, 68, 68, 0.4);
      }
      .mt-tooltip-hint {
        font-size: 9px;
        color: #64748b;
        margin-top: 6px;
        border-top: 1px solid rgba(255,255,255,0.08);
        padding-top: 4px;
        text-align: center;
      }
      @keyframes mtFabPulse {
        0% { transform: scale(1); }
        50% { transform: scale(1.18); }
        100% { transform: scale(1); }
      }
    `;
    document.head.appendChild(styleEl);

    // Contêiner principal do botão
    fabContainer = document.createElement('div');
    fabContainer.id = 'mtFabContainer';

    // Tooltip informativo
    fabTooltip = document.createElement('div');
    fabTooltip.id = 'mtFabTooltip';
    fabTooltip.innerHTML = `
      <div class="mt-tooltip-title" id="mtTooltipTitle">Manga Tracker</div>
      <div class="mt-tooltip-row">
        <span>Capítulo:</span>
        <strong id="mtTooltipCurrentCap">--</strong>
      </div>
      <div class="mt-tooltip-row">
        <span>Último Lido:</span>
        <strong id="mtTooltipLastRead">--</strong>
      </div>
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <span class="mt-tooltip-status-badge unread" id="mtTooltipStatusBadge">NÃO LIDO</span>
      </div>
      <div class="mt-tooltip-hint" id="mtTooltipHint">Clique no botão para marcar como Lido</div>
    `;

    // Botão Circular
    fabButton = document.createElement('button');
    fabButton.id = 'mtFabButton';
    fabButton.className = 'fab-unread';
    fabButton.innerHTML = `
      <span class="mt-fab-label">CAP</span>
      <span class="mt-fab-chapter" id="mtFabChapterText">--</span>
    `;

    fabContainer.appendChild(fabTooltip);
    fabContainer.appendChild(fabButton);

    const attachContainer = () => {
      if (document.body && !document.getElementById('mtFabContainer')) {
        document.body.appendChild(fabContainer);
        // Carrega posição customizada salva se existir com clamping de segurança
        safeStorageGet(['fabPosition']).then((res) => {
          if (res && res.fabPosition && res.fabPosition.left !== undefined && res.fabPosition.top !== undefined) {
            const maxL = window.innerWidth - 60;
            const maxT = window.innerHeight - 60;
            const validLeft = Math.max(10, Math.min(maxL > 0 ? maxL : 500, res.fabPosition.left));
            const validTop = Math.max(10, Math.min(maxT > 0 ? maxT : 500, res.fabPosition.top));
            fabContainer.style.bottom = 'auto';
            fabContainer.style.right = 'auto';
            fabContainer.style.left = `${validLeft}px`;
            fabContainer.style.top = `${validTop}px`;
            adjustTooltipPosition(validLeft, validTop);
          }
        });
      }
    };

    if (document.body) {
      attachContainer();
    } else {
      document.addEventListener('DOMContentLoaded', attachContainer);
    }

    // Eventos de Arraste (Pointer Events)
    fabButton.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    fabButton.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (hasMoved) return;
      handleFabClick();
    });

    // Opacidade dinâmica na rolagem
    window.addEventListener('scroll', onPageScroll, { passive: true });
    fabContainer.addEventListener('pointerenter', () => {
      fabContainer.style.opacity = '1';
    });
  }

  function adjustTooltipPosition(left, top) {
    if (!fabTooltip) return;
    if (top < 120) {
      fabTooltip.style.bottom = 'auto';
      fabTooltip.style.top = '100%';
      fabTooltip.style.marginTop = '8px';
    } else {
      fabTooltip.style.top = 'auto';
      fabTooltip.style.bottom = '100%';
      fabTooltip.style.marginBottom = '8px';
    }

    if (left < 180) {
      fabTooltip.style.right = 'auto';
      fabTooltip.style.left = '0';
    } else {
      fabTooltip.style.left = 'auto';
      fabTooltip.style.right = '0';
    }
  }

  let hasMoved = false;

  function onPointerDown(e) {
    if (e.button !== 0) return;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    hasMoved = false;

    const rect = fabContainer.getBoundingClientRect();
    fabStartLeft = rect.left;
    fabStartTop = rect.top;

    try {
      fabButton.setPointerCapture(e.pointerId);
    } catch (err) {}
  }

  function onPointerMove(e) {
    if (dragStartX === 0 && dragStartY === 0) return;

    const deltaX = e.clientX - dragStartX;
    const deltaY = e.clientY - dragStartY;
    const dist = Math.hypot(deltaX, deltaY);

    if (dist > 6) {
      hasMoved = true;
    }

    if (hasMoved) {
      let newLeft = fabStartLeft + deltaX;
      let newTop = fabStartTop + deltaY;

      const currentWidth = fabButton ? fabButton.offsetWidth : 40;
      const currentHeight = fabButton ? fabButton.offsetHeight : 40;

      newLeft = Math.max(10, Math.min(window.innerWidth - currentWidth - 10, newLeft));
      newTop = Math.max(10, Math.min(window.innerHeight - currentHeight - 10, newTop));

      fabContainer.style.bottom = 'auto';
      fabContainer.style.right = 'auto';
      fabContainer.style.left = `${newLeft}px`;
      fabContainer.style.top = `${newTop}px`;
      adjustTooltipPosition(newLeft, newTop);
    }
  }

  function onPointerUp(e) {
    if (dragStartX === 0 && dragStartY === 0) return;

    try {
      fabButton.releasePointerCapture(e.pointerId);
    } catch (err) {}

    const moveDistance = Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY);

    if (hasMoved || moveDistance > 6) {
      const rect = fabContainer.getBoundingClientRect();
      safeStorageSet({
        fabPosition: { left: rect.left, top: rect.top }
      });
      setTimeout(() => { hasMoved = false; }, 100);
    } else {
      hasMoved = false;
    }

    dragStartX = 0;
    dragStartY = 0;
  }

  function onPageScroll() {
    if (!fabContainer) return;
    fabContainer.style.opacity = '0.35';

    if (scrollTimeout) clearTimeout(scrollTimeout);
    scrollTimeout = setTimeout(() => {
      if (fabContainer) fabContainer.style.opacity = '1';
    }, 350);
  }

  async function handleFabClick() {
    if (!isExtensionValid()) {
      cleanupOrphanedScript();
      return;
    }

    const info = extractMangaInfo();
    const currentChapter = info.chapter;
    const pageUrl = info.url;

    if (!currentChapter) {
      return;
    }

    if (fabButton) {
      fabButton.style.animation = 'mtFabPulse 0.35s ease';
      setTimeout(() => {
        if (fabButton) fabButton.style.animation = '';
      }, 400);
    }

    try {
      const storage = await safeStorageGet(['mangaData']);
      const mangaData = storage.mangaData || { mangas: [] };
      const mangas = mangaData.mangas || [];

      // Busca atualizada e precisa da obra no banco
      const existingManga = findManga(mangas, pageUrl, info.title);

      const mangaToMark = existingManga || {
        id: Date.now().toString(),
        title: info.title || document.title || 'Mangá',
        url: pageUrl
      };

      await markChapterAsRead(mangaToMark, currentChapter, pageUrl);
      await updateFloatingButton();
    } catch (error) {
      if (error && error.message && (error.message.includes('Extension context invalidated') || error.message.includes('context invalidated'))) {
        cleanupOrphanedScript();
        return;
      }
      console.error('Erro ao marcar pelo FAB:', error);
    }
  }

  async function updateFloatingButton() {
    if (!isExtensionValid()) {
      cleanupOrphanedScript();
      return;
    }

    const storage = await safeStorageGet(['mangaData']);
    const mangaData = storage.mangaData || { settings: { enableFloatingButton: true, floatingButtonOnlyRegistered: true } };

    if (mangaData.settings && mangaData.settings.enableFloatingButton === false) {
      if (fabContainer) fabContainer.style.display = 'none';
      return;
    }

    const currentUrl = window.location.href;
    const sites = Array.isArray(mangaData.sites) ? mangaData.sites : [];
    const mangas = mangaData.mangas || [];

    // Checagem de site cadastrado ou pertencente à biblioteca
    const onlyRegistered = mangaData.settings ? (mangaData.settings.floatingButtonOnlyRegistered !== false) : true;
    const isRegistered = (typeof SiteAdapters !== 'undefined' && typeof SiteAdapters.isSiteRegistered === 'function')
      ? SiteAdapters.isSiteRegistered(currentUrl, sites)
      : sites.some(s => s && s.isActive !== false && s.url && currentUrl.includes(s.url));

    const existingManga = findManga(mangas, currentUrl, document.title);

    if (onlyRegistered && !isRegistered && !existingManga) {
      if (fabContainer) fabContainer.style.display = 'none';
      return;
    }

    const info = extractMangaInfo();

    // REGRA DE OURO: O FAB é exclusivo para LEITURA DE CAPÍTULOS VÁLIDOS!
    // Se não houver capítulo identificado na página ou for um número inválido, o FAB fica 100% oculto!
    const isValid = (typeof SiteAdapters !== 'undefined' && typeof SiteAdapters.isValidChapter === 'function')
      ? SiteAdapters.isValidChapter(info.chapter)
      : (info.chapter && parseFloat(info.chapter) > 0 && parseFloat(info.chapter) <= 5000 && String(info.chapter).length <= 6);

    if (!info.chapter || !isValid) {
      if (fabContainer) fabContainer.style.display = 'none';
      return;
    }

    createFloatingButton();
    if (fabContainer) fabContainer.style.display = 'block';

    const history = mangaData.history || [];

    // Localizar mangá no storage usando o motor de 4 camadas (já obtido)
    currentDetectedData = {
      info: info,
      existingManga: existingManga
    };

    const chapterTextEl = document.getElementById('mtFabChapterText');
    const tooltipTitle = document.getElementById('mtTooltipTitle');
    const tooltipCurrentCap = document.getElementById('mtTooltipCurrentCap');
    const tooltipStatusBadge = document.getElementById('mtTooltipStatusBadge');
    const tooltipLastRead = document.getElementById('mtTooltipLastRead');
    const tooltipHint = document.getElementById('mtTooltipHint');

    const currentCap = info.chapter || '--';
    const lastCapRead = existingManga && existingManga.lastChapterRead ? existingManga.lastChapterRead : '--';

    // Verificar se o capítulo atual já foi lido
    let isRead = false;
    if (info.chapter && existingManga) {
      const curNum = parseFloat(info.chapter);
      const lastReadNum = parseFloat(existingManga.lastChapterRead);

      if (!isNaN(curNum) && !isNaN(lastReadNum) && lastReadNum >= curNum) {
        isRead = true;
      } else if (String(existingManga.lastChapterRead) === String(info.chapter)) {
        isRead = true;
      } else if (history.some(h => {
        const isMatch = normalizeMangaId(h.mangaId) === normalizeMangaId(existingManga.id) ||
                        (h.title && existingManga.title && h.title.trim().toLowerCase() === existingManga.title.trim().toLowerCase());
        if (!isMatch) return false;
        if (h.firstChapter && h.lastChapter) {
          const f = parseFloat(h.firstChapter);
          const l = parseFloat(h.lastChapter);
          if (!isNaN(f) && !isNaN(l) && !isNaN(curNum) && curNum >= f && curNum <= l) return true;
        }
        if (String(h.chapter) === String(info.chapter)) return true;
        if (Array.isArray(h.chapters) && h.chapters.includes(String(info.chapter))) return true;
        return false;
      })) {
        isRead = true;
      }
    }

    // Aplicar tamanho configurado (40px a 120px)
    const btnSize = Math.max(40, Math.min(120, parseInt(mangaData.settings?.floatingButtonSize) || 40));
    const scale = btnSize / 40;

    if (fabButton) {
      fabButton.style.width = `${btnSize}px`;
      fabButton.style.height = `${btnSize}px`;

      const labelEl = fabButton.querySelector('.mt-fab-label');
      if (labelEl) {
        labelEl.style.fontSize = `${Math.max(8, Math.round(8 * scale))}px`;
      }

      if (chapterTextEl) {
        chapterTextEl.style.fontSize = `${Math.max(11, Math.round(11 * scale))}px`;
        chapterTextEl.style.maxWidth = `${Math.max(34, Math.round(34 * scale))}px`;
      }

      if (isRead) {
        fabButton.className = 'fab-read';
      } else {
        fabButton.className = 'fab-unread';
      }
    }

    if (chapterTextEl) {
      chapterTextEl.textContent = info.chapter || (lastCapRead !== '--' ? lastCapRead : '--');
    }

    if (tooltipTitle) tooltipTitle.textContent = info.title || (existingManga ? existingManga.title : 'Manga Tracker');
    if (tooltipCurrentCap) tooltipCurrentCap.textContent = `Cap. ${info.chapter}`;
    if (tooltipLastRead) tooltipLastRead.textContent = lastCapRead !== '--' ? `Cap. ${lastCapRead}` : '--';

    if (tooltipStatusBadge) {
      if (isRead) {
        tooltipStatusBadge.className = 'mt-tooltip-status-badge read';
        tooltipStatusBadge.textContent = 'LIDO ✓';
      } else {
        tooltipStatusBadge.className = 'mt-tooltip-status-badge unread';
        tooltipStatusBadge.textContent = 'NÃO LIDO';
      }
    }

    if (tooltipHint) {
      if (isRead) {
        tooltipHint.textContent = '✨ Capítulo já registrado como lido!';
      } else {
        tooltipHint.textContent = '⚡ Clique no botão para marcar como Lido';
      }
    }
  }

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!isExtensionValid()) {
      cleanupOrphanedScript();
      return;
    }
    if (message.action === 'refreshFabState') {
      updateFloatingButton().then(() => sendResponse({ success: true }));
      return true;
    }
  });

  async function markChapterAsRead(manga, chapter, pageUrl) {
    if (!isExtensionValid() || !manga || !chapter) return;

    const storage = await safeStorageGet(['mangaData']);
    const mangaData = storage.mangaData || {
      sites: [], mangas: [], history: [], settings: { autoDetect: true, notifications: true, enableFloatingButton: true }
    };

    const requestedMangaId = normalizeMangaId(manga.id);

    let existingManga = mangaData.mangas.find(m => normalizeMangaId(m.id) === requestedMangaId);
    if (!existingManga) {
      existingManga = findManga(mangaData.mangas, pageUrl, manga.title);
    }

    const prevLastCh = existingManga ? parseFloat(existingManga.lastChapterRead) || 0 : 0;
    const newCh = parseFloat(chapter);
    const newFloor = Math.floor(newCh);
    const lastFloor = Math.floor(prevLastCh);
    const skipped = newFloor - lastFloor - 1;

    let useDynamic = false;
    if (existingManga && prevLastCh > 0 && skipped >= 1 && newCh > prevLastCh) {
      let askMsg = '';
      try {
        if (typeof chrome !== 'undefined' && chrome.i18n && typeof chrome.i18n.getMessage === 'function') {
          askMsg = chrome.i18n.getMessage("confirm_dynamic_backfill", [String(skipped), String(lastFloor + 1), String(newFloor)]);
        }
      } catch (e) {}
      if (!askMsg) {
        askMsg = `Você pulou ${skipped} capítulo(s) desde o último lido.\n\n` +
          `OK = Registrar TODOS os capítulos ${lastFloor + 1} a ${newFloor} como lidos (Dinâmica).\n` +
          `Cancelar = Registrar apenas o capítulo marcado (Real).`;
      }
      useDynamic = confirm(askMsg);
    }

    const nowIso = new Date().toISOString();
    const nowTime = new Date(nowIso).getTime();
    const chStr = String(chapter);

    if (!existingManga) {
      existingManga = {
        id: manga.id || Date.now().toString(),
        title: manga.title || document.title || 'Mangá',
        url: pageUrl,
        siteId: manga.siteId || null,
        sites: [
          { siteId: manga.siteId || null, url: pageUrl, isPrimary: true }
        ],
        lastChapterRead: chapter,
        lastChapterUrl: pageUrl,
        latestChapter: chapter,
        lastReadAt: nowIso,
        addedAt: nowIso,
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
      existingManga.lastReadAt = nowIso;
      if (!existingManga.latestChapter || parseFloat(chapter) > parseFloat(existingManga.latestChapter)) {
        existingManga.latestChapter = chapter;
      }
      if (!existingManga.status || existingManga.status === 'vou ler') {
        existingManga.status = 'lendo';
      }
    }

    if (useDynamic) {
      const firstCh = String(lastFloor + 1);
      const lastCh = String(chapter);
      const totalCount = (newFloor - lastFloor) + (newCh !== newFloor ? 1 : 0);

      const batchEntry = {
        id: `${Date.now()}_batch_${Math.random().toString(36).slice(2, 8)}`,
        mangaId: existingManga.id,
        title: existingManga.title,
        firstChapter: firstCh,
        lastChapter: lastCh,
        chapter: lastCh,
        chaptersCount: totalCount,
        url: pageUrl,
        readAt: nowIso,
        endedAt: nowIso,
        durationMinutes: 0,
        isBatch: true
      };

      if (!Array.isArray(mangaData.history)) mangaData.history = [];
      mangaData.history.unshift(batchEntry);
    } else {
      // Agrupamento inteligente de sessão regular
      const timeoutMin = parseInt(mangaData.settings?.sessionInactivityMinutes, 10) || 30;
      const timeoutMs = timeoutMin * 60 * 1000;

      let targetSession = null;
      if (mangaData.history && mangaData.history.length > 0) {
        const topEntry = mangaData.history[0];
        const isSameManga = (existingManga.id && topEntry.mangaId === existingManga.id) ||
                            (existingManga.title && topEntry.title && existingManga.title.trim().toLowerCase() === topEntry.title.trim().toLowerCase());

        if (isSameManga && !topEntry.isBatch) {
          const topLastTime = new Date(topEntry.endedAt || topEntry.readAt).getTime();
          if (Math.abs(nowTime - topLastTime) <= timeoutMs) {
            targetSession = topEntry;
          }
        }
      }

      if (targetSession) {
        const chaptersList = Array.isArray(targetSession.chapters) ? targetSession.chapters : [targetSession.firstChapter || targetSession.chapter];
        if (!chaptersList.includes(chStr)) {
          chaptersList.push(chStr);
          chaptersList.sort((a, b) => {
            const numA = parseFloat(a);
            const numB = parseFloat(b);
            if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
            return String(a).localeCompare(String(b), undefined, { numeric: true });
          });
          targetSession.chapters = chaptersList;
          targetSession.chaptersCount = chaptersList.length;
          targetSession.firstChapter = chaptersList[0];
          targetSession.lastChapter = chaptersList[chaptersList.length - 1];
        }
        targetSession.chapter = chStr;
        targetSession.url = pageUrl;
        targetSession.endedAt = nowIso;
        const startTime = new Date(targetSession.readAt).getTime();
        targetSession.durationMinutes = Math.max(1, Math.round((nowTime - startTime) / (1000 * 60)));
      } else {
        if (!Array.isArray(mangaData.history)) mangaData.history = [];
        mangaData.history.unshift({
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          mangaId: existingManga.id,
          title: existingManga.title,
          firstChapter: chStr,
          lastChapter: chStr,
          chapter: chStr,
          chapters: [chStr],
          chaptersCount: 1,
          url: pageUrl,
          readAt: nowIso,
          endedAt: nowIso,
          durationMinutes: 0,
          isBatch: false
        });
      }
    }

    await safeStorageSet({ mangaData });
    await safeSendMessage({ action: 'mangaMarkedAsRead', data: { manga: existingManga, chapter, url: pageUrl } });
  }

  // Monitorar alterações de storage para atualizar o FAB dinamicamente
  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (!isExtensionValid()) {
          cleanupOrphanedScript();
          return;
        }
        if (area === 'local' && changes.mangaData) {
          updateFloatingButton();
        }
      });
    }
  } catch (e) {}

  function triggerDetection() {
    if (!isExtensionValid()) {
      cleanupOrphanedScript();
      return;
    }
    notifyDetection();
    updateFloatingButton();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      setTimeout(triggerDetection, 400);
      setTimeout(triggerDetection, 1200);
    });
  } else {
    setTimeout(triggerDetection, 400);
    setTimeout(triggerDetection, 1200);
  }

  let lastUrl = window.location.href;
  const urlCheck = () => {
    if (!isExtensionValid()) {
      cleanupOrphanedScript();
      return;
    }
    const currentUrl = window.location.href;
    if (currentUrl !== lastUrl) {
      lastUrl = currentUrl;
      setTimeout(triggerDetection, 300);
      setTimeout(triggerDetection, 800);
    }
  };

  const targetNode = document.body || document.documentElement;
  if (targetNode) {
    try {
      domObserver = new MutationObserver(urlCheck);
      domObserver.observe(targetNode, { childList: true, subtree: true });
    } catch (e) {}
  }

  window.addEventListener('popstate', urlCheck);
  window.addEventListener('hashchange', urlCheck);
  pollInterval = setInterval(urlCheck, 1000);

  console.log('Manga Tracker: Universal Manga Engine v3 content script carregado.');
})();
