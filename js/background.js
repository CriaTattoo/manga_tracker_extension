// Manga Tracker - Personal Library Journal By: ZiggPony 2026
// Background Service Worker (v6.0.0 Modular Edition)

let storageInitialized = false;

chrome.runtime.onInstalled.addListener(async (details) => {
  console.log('Manga Tracker - Personal Library Journal v6.0.0 instalado!');

  await registerOfficialSites();
  await reRegisterUserSites();

  if (details.reason === 'install') {
    showNotification(
      chrome.i18n.getMessage("bg_install_title") || 'Manga Tracker instalado!',
      chrome.i18n.getMessage("bg_install_desc") || 'Clique no ícone da extensão para começar a organizar sua biblioteca.'
    );
  } else if (details.reason === 'update') {
    const currentVersion = chrome.runtime.getManifest().version;
    const previousVersion = details.previousVersion || 'versão anterior';
    showNotification(
      chrome.i18n.getMessage("bg_update_title") || 'Manga Tracker atualizado!',
      chrome.i18n.getMessage("bg_update_desc", [previousVersion, currentVersion]) || `Atualizado da v${previousVersion} para v${currentVersion}. Abra o Gerenciador para conferir as novidades.`
    );
  }
});

chrome.runtime.onStartup.addListener(async () => {
  await reRegisterUserSites();
});

async function registerOfficialSites() {
  const officialPatterns = [
    { id: 'official_mangaplus', matches: ['https://*.mangaplus.shueisha.co.jp/*'] },
    { id: 'official_viz', matches: ['https://*.viz.com/*'] }
  ];

  for (const pattern of officialPatterns) {
    try {
      await chrome.scripting.unregisterContentScripts({ ids: [pattern.id] }).catch(() => {});
      await chrome.scripting.registerContentScripts([{
        id: pattern.id,
        js: ['js/content.js'],
        matches: pattern.matches,
        runAt: 'document_idle'
      }]);
      console.log(`Script registrado para: ${pattern.id}`);
    } catch (e) {
      console.log(`Erro ao registrar script oficial ${pattern.id}:`, e);
    }
  }
}

async function reRegisterUserSites() {
  try {
    const result = await chrome.storage.local.get(['mangaData']);
    if (!result.mangaData || !result.mangaData.sites) return;

    const sites = result.mangaData.sites.filter(s => !s.isNative && s.url);

    for (const site of sites) {
      try {
        const parsedUrl = new URL(site.url);
        const origin = `https://*.${parsedUrl.hostname.replace(/^www\./, '')}/*`;
        const scriptId = `site_${site.id}`;

        const hasPermission = await chrome.permissions.contains({ origins: [origin] });
        if (!hasPermission) continue;

        await chrome.scripting.unregisterContentScripts({ ids: [scriptId] }).catch(() => {});
        await chrome.scripting.registerContentScripts([{
          id: scriptId,
          js: ['js/content.js'],
          matches: [origin],
          runAt: 'document_idle'
        }]);
        console.log(`Script re-registrado para site do usuário: ${site.name}`);
      } catch (e) {
        console.log(`Erro ao re-registrar site ${site.name}:`, e);
      }
    }
  } catch (error) {
    console.error('Erro ao re-registrar sites do usuário:', error);
  }
}

async function initStorage() {
  if (!storageInitialized) {
    try {
      const result = await chrome.storage.local.get(['mangaData']);
      let mangaData = result.mangaData;
      
      const defaults = {
        sites: [],
        mangas: [],
        history: [],
        settings: {
          autoDetect: true,
          notifications: true,
          historyLimit: '5000',
          defaultItemsPerPage: '24'
        }
      };

      if (!mangaData) {
        mangaData = defaults;
      } else {
        mangaData.sites = mangaData.sites || [];
        mangaData.mangas = mangaData.mangas || [];
        mangaData.history = mangaData.history || [];
        mangaData.settings = { ...defaults.settings, ...mangaData.settings };
      }

      await chrome.storage.local.set({ mangaData });
      storageInitialized = true;
    } catch (error) {
      console.error('Erro ao inicializar storage:', error);
    }
  }
}

function showNotification(title, message) {
  try {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon128.png'),
      title: title,
      message: message,
      priority: 2
    }).catch(error => {
      chrome.notifications.create({
        type: 'basic',
        title: title,
        message: message,
        priority: 2
      }).catch(e => console.error(e));
    });
  } catch (error) {
    console.error('Erro ao criar notificação:', error);
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender, sendResponse);
  return true;
});

async function handleMessage(message, sender, sendResponse) {
  try {
    await initStorage();

    switch (message.action) {
      case 'mangaDetected':
        await handleMangaDetection(message.data, sender);
        sendResponse({ success: true });
        break;

      case 'enableSite':
        await registerDynamicSite(message.data);
        sendResponse({ success: true });
        break;

      case 'disableSite':
        await unregisterDynamicSite(message.data.siteId);
        sendResponse({ success: true });
        break;

      case 'mangaMarkedAsRead':
        sendResponse({ success: true });
        break;

      default:
        sendResponse({ success: false, error: 'Ação desconhecida' });
    }
  } catch (error) {
    console.error('Erro ao processar mensagem:', error);
    sendResponse({ success: false, error: error.message });
  }
}

async function registerDynamicSite(data) {
  try {
    const scriptId = `site_${data.siteId}`;
    const origin = data.origin;

    await chrome.scripting.unregisterContentScripts({ ids: [scriptId] }).catch(() => {});
    await chrome.scripting.registerContentScripts([{
      id: scriptId,
      js: ['js/content.js'],
      matches: [origin],
      runAt: 'document_idle'
    }]);

    console.log(`Script dinâmico registrado: ${scriptId} para ${origin}`);
  } catch (error) {
    console.error('Erro ao registrar script dinâmico:', error);
  }
}

async function unregisterDynamicSite(siteId) {
  try {
    const scriptId = `site_${siteId}`;
    await chrome.scripting.unregisterContentScripts({ ids: [scriptId] });
    console.log(`Script dinâmico desregistrado: ${scriptId}`);
  } catch (error) {
    console.log('Erro ao desregistrar script dinâmico:', error);
  }
}

async function handleMangaDetection(data, sender) {
  try {
    const result = await chrome.storage.local.get(['mangaData']);
    const mangaData = result.mangaData;

    if (!mangaData || !mangaData.settings?.autoDetect) return;
    if (!data.url || !mangaData.sites || !Array.isArray(mangaData.sites)) return;

    const site = mangaData.sites.find(s => s.url && data.url.includes(s.url));
    if (!site) return;

    if (!mangaData.mangas || !Array.isArray(mangaData.mangas)) {
      mangaData.mangas = [];
    }

    let existingManga = mangaData.mangas.find(m => {
      if ((m.url && data.url.includes(m.url)) || m.lastChapterUrl === data.url) return true;
      if (m.sites && Array.isArray(m.sites)) {
        return m.sites.some(s => s.url && data.url.includes(s.url));
      }
      return false;
    });

    if (!existingManga && data.title) {
      try {
        const urlObj = new URL(data.url);
        const currentHost = urlObj.hostname;
        
        existingManga = mangaData.mangas.find(m => {
          try {
            if (m.url) {
              const mHost = new URL(m.url).hostname;
              if (mHost === currentHost && m.title.toLowerCase().trim() === data.title.toLowerCase().trim()) return true;
            }
            if (m.sites && Array.isArray(m.sites)) {
              return m.sites.some(s => {
                if (!s.url) return false;
                const sHost = new URL(s.url).hostname;
                return sHost === currentHost && m.title.toLowerCase().trim() === data.title.toLowerCase().trim();
              });
            }
            return false;
          } catch (e) { return false; }
        });
      } catch (e) {
        console.error('Erro ao comparar por hostname:', e);
      }
    }

    if (existingManga) {
      if (data.chapter && sender.tab && sender.tab.id) {
        await chrome.tabs.sendMessage(sender.tab.id, {
          action: 'showNotification',
          text: chrome.i18n.getMessage("bg_ask_mark_read", [existingManga.title, data.chapter]) || `${existingManga.title} - Deseja marcar o capítulo ${data.chapter} como lido?`,
          type: 'info',
          manga: {
            id: existingManga.id,
            title: existingManga.title,
            url: existingManga.url,
            siteId: existingManga.siteId
          },
          chapter: data.chapter,
          url: data.url
        });
      }
    } else {
      if (sender.tab && sender.tab.id) {
        await chrome.tabs.sendMessage(sender.tab.id, {
          action: 'showNotification',
          text: chrome.i18n.getMessage("bg_new_manga_detected", [data.title]) || `Novo mangá detectado: ${data.title}. Abra a extensão para adicionar.`,
          type: 'success'
        });
      }
    }
  } catch (error) {
    console.error('Erro ao processar detecção de mangá:', error);
  }
}

chrome.notifications.onClicked.addListener(() => {
  chrome.tabs.create({ url: 'manager.html' });
});
