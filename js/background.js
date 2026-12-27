// Manga Tracker - Personal Library Journal By: ZiggPony 2026
// Background Service Worker (v6.0.6 Modular Edition)

let storageInitialized = false;

chrome.runtime.onInstalled.addListener(async (details) => {
  console.log('Manga Tracker - Personal Library Journal v6.0.6 instalado!');

  await unregisterLegacyOfficialSites();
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

async function unregisterLegacyOfficialSites() {
  await chrome.scripting.unregisterContentScripts({
    ids: ['official_mangaplus', 'official_viz']
  }).catch(() => {});
}

chrome.runtime.onStartup.addListener(async () => {
  await reRegisterUserSites();
});

async function reRegisterUserSites() {
  try {
    const result = await chrome.storage.local.get(['mangaData']);
    if (!result.mangaData || !result.mangaData.sites) return;

    const sites = result.mangaData.sites.filter(s => !s.isNative && s.url);

    // Replacement may remove sites or reuse an ID for a different origin.
    const registered = await chrome.scripting.getRegisteredContentScripts();
    const expected = new Map(sites.map(site => ['site_' + site.id, site]));
    for (const script of registered.filter(entry => entry.id.startsWith('site_'))) {
      const site = expected.get(script.id);
      let origin;
      try {
        const url = new URL(site?.url);
        origin = url.protocol + '//' + url.hostname + '/*';
      } catch {}
      if (!origin || script.matches.join() !== origin)
        await chrome.scripting.unregisterContentScripts({ ids: [script.id] }).catch(console.warn);
    }

    for (const site of sites) {
      try {
        await registerDynamicSite({ siteId: site.id });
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
          enableFloatingButton: true,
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
    if (message.action === 'restoreSites') {
      await reRegisterUserSites();
      sendResponse({ success: true });
      return;
    }
    if (message.action !== 'enableSite') await initStorage();

    switch (message.action) {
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
  const result = await chrome.storage.local.get(['mangaData']);
  const site = result.mangaData?.sites?.find(item => item.id === data?.siteId && !item.isNative);
  if (!site?.url) throw new Error('Site cadastrado não encontrado.');

  const parsedUrl = new URL(site.url);
  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    throw new Error('O site precisa usar HTTP ou HTTPS.');
  }
  const origin = `${parsedUrl.protocol}//${parsedUrl.hostname}/*`;
  const hasPermission = await chrome.permissions.contains({ origins: [origin] });
  if (!hasPermission) throw new Error('A permissão para este site não está ativa.');

  const scriptId = `site_${site.id}`;
  const [existing] = await chrome.scripting.getRegisteredContentScripts({ ids: [scriptId] });
  const script = {
    id: scriptId,
    js: ['js/core/siteAdapters.js', 'js/core/xpCalculator.js', 'js/core/readingOrigin.js', 'js/content.js'],
    matches: [origin],
    persistAcrossSessions: true,
    runAt: 'document_idle'
  };
  if (!existing) await chrome.scripting.registerContentScripts([script]);
  else if (existing.matches.join() !== origin || existing.js.join() !== script.js.join() || !existing.persistAcrossSessions)
    await chrome.scripting.updateContentScripts([script]);
  console.log(`Script dinâmico registrado: ${scriptId} para ${origin}`);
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

chrome.notifications.onClicked.addListener(() => {
  chrome.tabs.create({ url: 'manager.html' });
});
