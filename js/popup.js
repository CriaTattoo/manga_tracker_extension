// Manga Tracker - Personal Library Journal By: ZiggPony 2026
// Popup Controller (v6.0.0 Modular Edition)

document.addEventListener('DOMContentLoaded', async () => {
  const t = window.t;
  const selectFileBtn = document.getElementById('selectFileBtn');
  const fileName = document.getElementById('fileName');
  const openManagerBtn = document.getElementById('openManagerBtn');
  const helpBtn = document.getElementById('helpBtn');
  const helpModal = document.getElementById('helpModal');
  const closeHelpBtn = document.getElementById('closeHelpBtn');
  const currentPageSection = document.getElementById('currentPageSection');
  const currentUrl = document.getElementById('currentUrl');
  const detectionStatus = document.getElementById('detectionStatus');
  const addManuallyBtn = document.getElementById('addManuallyBtn');
  const markAsReadBtn = document.getElementById('markAsReadBtn');
  const enableSiteBtn = document.getElementById('enableSiteBtn');
  const mangaDetails = document.getElementById('mangaDetails');
  const mangaDetailTitle = document.getElementById('mangaDetailTitle');
  const mangaDetailChapter = document.getElementById('mangaDetailChapter');
  const mangaDetailReadAt = document.getElementById('mangaDetailReadAt');
  const statsSection = document.getElementById('statsSection');
  const totalMangas = document.getElementById('totalMangas');
  const totalSites = document.getElementById('totalSites');
  const totalReadings = document.getElementById('totalReadings');

  let currentTab = null;

  await init();

  async function init() {
    await I18n.init();
    I18n.setupSwitcher();

    window.addEventListener('languageChanged', async () => {
      await updateUI();
      await checkCurrentPage();
    });

    window.addEventListener('mangaDataChanged', async () => {
      await updateUI();
      await checkCurrentPage();
    });

    await StorageManager.init();
    await updateUI();
    await checkCurrentPage();
  }

  async function updateUI() {
    const fileNameText = await StorageManager.getFileName();
    if (fileName) fileName.textContent = fileNameText;

    if (StorageManager.hasFile()) {
      const statusSec = document.querySelector('.status-section');
      if (statusSec) statusSec.style.display = 'none';

      const data = StorageManager.getData();
      if (statsSection) statsSection.style.display = 'block';
      
      const stats = XpCalculator.getGlobalStats(XpCalculator.scoringHistory(data), data.mangas, data.sites);

      if (totalMangas) totalMangas.textContent = stats.totalMangas;
      if (totalSites) totalSites.textContent = stats.totalSites;
      if (totalReadings) totalReadings.textContent = stats.totalReadings;

      const dailyEl = document.getElementById('dailyReadings');
      const weeklyEl = document.getElementById('weeklyReadings');
      if (dailyEl) dailyEl.textContent = stats.readsToday;
      if (weeklyEl) weeklyEl.textContent = stats.readsThisWeek;

      const totalXpEl = document.getElementById('totalXp');
      if (totalXpEl) totalXpEl.textContent = stats.totalXP;
      
      const nickSetting = (data.settings && data.settings.nickname) ? data.settings.nickname : '';
      const localResult = await chrome.storage.local.get(['readerNickname']);
      const nickname = localResult.readerNickname || nickSetting || (t("anonymous_reader") || 'Leitor Anônimo');
      const rank = stats.rank;
      
      const userRankContainer = document.getElementById('userRankContainer');
      const userNickname = document.getElementById('userNickname');
      const rankIcon = document.getElementById('rankIcon');
      const rankName = document.getElementById('rankName');

      if (userRankContainer && userNickname && rankIcon && rankName) {
        userNickname.textContent = `${nickname} (${stats.totalXP} XP)`;
        rankIcon.src = `icons/patentes_icons/${rank.icon}`;
        rankName.textContent = rank.patente;
        userRankContainer.style.display = 'flex';
      }
    }
  }

  function formatReadAt(readAt) {
    const notRegisteredTxt = t("not_informed") || "Não informado";
    if (!readAt) return notRegisteredTxt;
    const parsedDate = new Date(readAt);
    if (isNaN(parsedDate)) return notRegisteredTxt;
    const locale = I18n.getLocale();
    return parsedDate.toLocaleString(locale);
  }

  function showMangaDetails(manga, data) {
    if (!manga) {
      if (mangaDetails) mangaDetails.style.display = 'none';
      return;
    }

    const history = (data && Array.isArray(data.history)) ? data.history : [];
    const lastHistoryEntry = history.find(entry => entry.mangaId === manga.id) || null;
    const lastReadAt = manga.lastReadAt || (lastHistoryEntry ? lastHistoryEntry.readAt : null);
    const notRegisteredTxt = t("not_informed") || "Não informado";

    if (mangaDetailTitle) mangaDetailTitle.textContent = manga.title || notRegisteredTxt;
    if (mangaDetailChapter) mangaDetailChapter.textContent = manga.lastChapterRead || (lastHistoryEntry ? lastHistoryEntry.chapter : notRegisteredTxt);
    if (mangaDetailReadAt) mangaDetailReadAt.textContent = formatReadAt(lastReadAt);
    if (mangaDetails) mangaDetails.style.display = 'block';
  }

  function hideMangaDetails() {
    if (mangaDetails) mangaDetails.style.display = 'none';
  }

  async function checkCurrentPage() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      currentTab = tab;

      if (!tab || !tab.url) return;

      if (currentPageSection) currentPageSection.style.display = 'block';
      if (currentUrl) currentUrl.textContent = tab.url;

      const data = StorageManager.getData() || {};
      const sites = Array.isArray(data.sites) ? data.sites : [];
      const site = sites.find(s => {
        try { return s?.url && new URL(s.url).origin === new URL(tab.url).origin; }
        catch { return false; }
      });

      hideMangaDetails();
      if (addManuallyBtn) addManuallyBtn.style.display = 'none';
      if (markAsReadBtn) markAsReadBtn.style.display = 'none';
      if (enableSiteBtn) enableSiteBtn.style.display = 'none';

      if (site) {
        if (tab && tab.id) {
          try {
            await chrome.tabs.sendMessage(tab.id, { action: 'refreshFabState' });
          } catch (e) {
            try {
              await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                files: ['js/core/siteAdapters.js', 'js/core/xpCalculator.js', 'js/core/readingOrigin.js', 'js/content.js']
              });
              await chrome.tabs.sendMessage(tab.id, { action: 'refreshFabState' });
            } catch (err) {
              console.warn('Não foi possível ativar o botão flutuante nesta aba.', err);
            }
          }
        }

        // Imported sites may have only temporary access to the active tab.
        if (!site.isNative && enableSiteBtn) {
          const url = new URL(tab.url);
          const origin = url.protocol + '//' + url.hostname + '/*';
          const granted = await chrome.permissions.contains({ origins: [origin] });
          const result = granted && await chrome.runtime.sendMessage({
            action: 'enableSite', data: { siteId: site.id }
          }).catch(() => null);
          if (!result?.success) {
            enableSiteBtn.textContent = I18n.isEn() ? 'Keep button on next chapters' : 'Manter botão nos próximos capítulos';
            enableSiteBtn.style.display = 'block';
          }
        }

        const mangas = Array.isArray(data.mangas) ? data.mangas : [];
        let manga = SiteAdapters.findMangaMatch(mangas, tab.url, tab.title);

        if (manga) {
          const alreadyInLibTxt = t("popup_manga_in_library_short") || "Já está na biblioteca";
          if (detectionStatus) {
            detectionStatus.textContent = `✓ ${manga.title} - ${alreadyInLibTxt}`;
            detectionStatus.style.color = '#4ade80';
          }
          showMangaDetails(manga, data);

          const chapterOnUrl = SiteAdapters.extractChapter(tab.url, tab.title);
          if (chapterOnUrl && markAsReadBtn) {
            markAsReadBtn.style.display = 'block';

            markAsReadBtn.disabled = SiteAdapters.isCurrentChapterConfirmed(manga, chapterOnUrl);
            if (markAsReadBtn.disabled) {
              markAsReadBtn.className = 'btn btn-success';
              const chAlreadyReadTxt = t("popup_chapter_already_read") || "Capítulo Já Lido";
              markAsReadBtn.innerHTML = `✓ ${chAlreadyReadTxt}`;
              markAsReadBtn.style.opacity = '0.7';
            } else {
              markAsReadBtn.className = 'btn btn-info';
              const markAsReadTxt = t("popup_btn_mark_as_read") || "✔️ Marcar como Lido";
              markAsReadBtn.innerHTML = markAsReadTxt;
              markAsReadBtn.style.opacity = '1';
            }
          } else if (markAsReadBtn) {
            markAsReadBtn.style.display = 'none';
          }
        } else {
          if (detectionStatus) {
            detectionStatus.textContent = t("popup_site_enabled", [site.name]) || `⚠ Site habilitado: ${site.name}`;
            detectionStatus.style.color = '#fbbf24';
          }
          if (addManuallyBtn) addManuallyBtn.style.display = 'block';
          if (markAsReadBtn) markAsReadBtn.style.display = 'none';
        }
      } else {
        if (detectionStatus) {
          detectionStatus.textContent = t("popup_site_not_enabled") || '🔒 Site não habilitado';
          detectionStatus.style.color = '#94a3b8';
        }
        if (enableSiteBtn) enableSiteBtn.style.display = 'block';
      }
    } catch (error) {
      console.error('Erro ao verificar página atual:', error);
    }
  }

  selectFileBtn?.addEventListener('click', async () => {
    try {
      const success = await StorageManager.selectFile();
      if (success) {
        await updateUI();
        showNotification(t("notify_file_mounted_success") || 'Arquivo configurado com sucesso!');
      }
    } catch (error) {
      showNotification(t("notify_file_mounted_error") || 'Erro ao configurar arquivo', true);
    }
  });

  openManagerBtn?.addEventListener('click', () => {
    chrome.tabs.create({ url: 'manager.html' });
  });

  const donatePixPopupBtn = document.getElementById('donatePixPopupBtn');
  let donationPopupHoverShown = false;

  function openDonationFlow() {
    const confirmMsg = t("notify_donation_confirm") || 'Você será redirecionado para doar via PayPal ao projeto MangaTracker. Deseja continuar?';
    if (confirm(confirmMsg)) {
      window.open('https://www.paypal.com/donate/?hosted_button_id=3VK8AGZ59P6WG', '_blank');
    }
  }

  donatePixPopupBtn?.addEventListener('mouseenter', () => {
    if (donationPopupHoverShown) return;
    donationPopupHoverShown = true;
    alert(t("notify_donation_alert") || 'Para proteger sua leitura de sites que caem e links que somem, eu trago ate você o MangaTracker. 📖\n\n' +
      'E para que o projeto continue existindo, ele precisa de energia — e essa energia vem de você!\n' +
      'É o que chamamos de troca equivalente! \n\n' +
      'Uma doação simbólica via PayPal é o sacrifício ideal para mantermos essa ferramenta viva e livre e sem anúncios para todos. ⚙️🔥\n\n' +
      'Vamos manter esse projeto de pé juntos? 🙏');
    openDonationFlow();
  });

  donatePixPopupBtn?.addEventListener('click', () => {
    openDonationFlow();
  });

  enableSiteBtn?.addEventListener('click', async () => {
    try {
      if (!currentTab || !currentTab.url) return;

      const parsedUrl = new URL(currentTab.url);
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        throw new Error('A página precisa usar HTTP ou HTTPS.');
      }
      const hostname = parsedUrl.hostname.replace(/^www\./, '');
      const origin = `${parsedUrl.protocol}//${parsedUrl.hostname}/*`;

      const granted = await chrome.permissions.request({ origins: [origin] });
      if (!granted) {
        showNotification(t("notify_permission_denied_user") || 'Permissão negada pelo usuário.', true);
        return;
      }

      const existing = StorageManager.getData().sites.find(site => {
        try { return !site.isNative && new URL(site.url).origin === parsedUrl.origin; }
        catch { return false; }
      });
      if (existing) {
        const result = await chrome.runtime.sendMessage({ action: 'enableSite', data: { siteId: existing.id } });
        if (!result?.success) throw new Error(result?.error);
        await checkCurrentPage();
        return;
      }

      const siteName = prompt(t("prompt_site_name") || 'Nome do site:', hostname);
      if (!siteName) return;

      const newSite = await StorageManager.addSite({
        name: siteName,
        url: parsedUrl.origin,
        pattern: ''
      });

      const response = await chrome.runtime.sendMessage({
        action: 'enableSite',
        data: { siteId: newSite.id }
      });
      if (!response?.success) {
        await StorageManager.removeSite(newSite.id);
        throw new Error(response?.error || 'Não foi possível ativar o rastreamento neste site.');
      }

      showNotification(t("notify_site_enabled_success", [siteName]) || `Site "${siteName}" habilitado com sucesso!`);
      enableSiteBtn.style.display = 'none';
      await updateUI();
      await checkCurrentPage();
    } catch (error) {
      console.error('Erro ao habilitar site:', error);
      showNotification(t("notify_site_enabled_error") || 'Erro ao habilitar site', true);
    }
  });

  addManuallyBtn?.addEventListener('click', async () => {
    try {
      if (!currentTab) return;

      const title = prompt(t("prompt_manga_title") || 'Digite o título do mangá:');
      if (!title) return;

      const data = StorageManager.getData();
      const site = data.sites.find(s => currentTab.url.includes(s.url));

      if (!site) {
        showNotification(t("notify_site_not_registered") || 'Site não cadastrado. Adicione o site primeiro.', true);
        return;
      }

      const chapter = SiteAdapters.extractChapter(currentTab.url, currentTab.title);
      const existing = data.mangas.find(m => m.title.trim().toLowerCase() === title.trim().toLowerCase());
      const tier = !existing && ReadingOrigin.tier(data, { title }, chapter);
      let initial = null;
      if (tier) {
        const origin = await ReadingOrigin.ask({ title }, chapter, tier, I18n.isEn());
        if (!origin) return;
        await StorageManager.init();
        initial = { chapter, origin };
      }
      await StorageManager.addManga({
        title: title,
        url: currentTab.url,
        siteId: site.id,
        status: 'vou ler'
      }, initial);

      showNotification(t("manga_added_success") || 'Mangá adicionado com sucesso!');
      await updateUI();
      await checkCurrentPage();
    } catch (error) {
      showNotification(t("notify_manga_added_error") || 'Erro ao adicionar mangá', true);
    }
  });

  markAsReadBtn?.addEventListener('click', async () => {
    try {
      if (!currentTab) return;

      await StorageManager.init();
      const data = StorageManager.getData();
      const mangas = Array.isArray(data.mangas) ? data.mangas : [];
      const manga = SiteAdapters.findMangaMatch(mangas, currentTab.url, currentTab.title);

      if (!manga) return;

      let chapter = SiteAdapters.extractChapter(currentTab.url, currentTab.title);

      if (!chapter) {
        chapter = prompt(t("prompt_chapter_number") || 'Coloque o número do capítulo que você leu (ex: 46 ou 46.5):');
        if (!chapter) {
          showNotification(t("notify_operation_cancelled") || 'Operação cancelada', true);
          return;
        }
        chapter = chapter.trim();
      }

      if (isNaN(parseFloat(chapter))) {
        showNotification(t("notify_invalid_chapter_number") || 'Número de capítulo inválido', true);
        return;
      }

      if (SiteAdapters.isCurrentChapterConfirmed(manga, chapter)) return;
      const tier = ReadingOrigin.tier(data, manga, chapter);
      if (tier) {
        const origin = await ReadingOrigin.ask(manga, chapter, tier, I18n.isEn());
        if (!origin) return;
        await StorageManager.init();
        const fresh = StorageManager.getData();
        const target = fresh.mangas.find(m => m.id === manga.id);
        if (!target || !ReadingOrigin.tier(fresh, target, chapter)) return;
        ReadingOrigin.record(fresh, target, chapter, currentTab.url, origin);
        if (!await StorageManager.saveData()) throw Error('save');
        await updateUI();
        await checkCurrentPage();
        await chrome.tabs.sendMessage(currentTab.id, { action: 'refreshFabState' }).catch(() => {});
        return;
      }
      const readAtTs = new Date().toISOString();
      const prevLastCh = parseFloat(manga.lastChapterRead) || 0;

      const updates = {
        lastChapterRead: chapter,
        lastChapterUrl: currentTab.url,
        lastReadAt: readAtTs
      };

      if (!manga.status || manga.status === 'vou ler') {
        updates.status = 'lendo';
      }

      await StorageManager.updateManga(manga.id, updates);

      const newCh = parseFloat(chapter);
      const newFloor = Math.floor(newCh);
      const lastFloor = Math.floor(prevLastCh);
      const skipped = newFloor - lastFloor - 1;

      let useDynamic = false;
      if (prevLastCh > 0 && skipped >= 1 && newCh > prevLastCh) {
        const askMsg = t("confirm_dynamic_backfill", [String(skipped), String(lastFloor + 1), String(newFloor)]) ||
          `Você pulou ${skipped} capítulo(s) desde o último lido.\n\n` +
          `OK = Registrar TODOS os capítulos ${lastFloor + 1} a ${newFloor} como lidos (Dinâmica).\n` +
          `Cancelar = Registrar apenas o capítulo ${chapter} (Real).`;
        useDynamic = confirm(askMsg);
      }

      if (useDynamic) {
        const firstCh = String(lastFloor + 1);
        const lastCh = String(chapter);
        const totalCount = (newFloor - lastFloor) + (newCh !== newFloor ? 1 : 0);

        await StorageManager.addBatchHistory({
          mangaId: manga.id,
          title: manga.title,
          firstChapter: firstCh,
          lastChapter: lastCh,
          chaptersCount: totalCount,
          url: currentTab.url,
          readAt: readAtTs
        });

        showNotification(t("notify_backfill_done", [String(totalCount)]) ||
          `${totalCount} capítulos registrados como lidos em lote!`);
      } else {
        await StorageManager.addToHistory({
          mangaId: manga.id,
          title: manga.title,
          chapter: chapter,
          url: currentTab.url,
          readAt: readAtTs
        });
        showNotification(t("notify_chapter_marked_read", [chapter]) || `Capítulo ${chapter} marcado como lido!`);
      }
      await updateUI();
      await checkCurrentPage();
      try {
        await chrome.tabs.sendMessage(currentTab.id, { action: 'refreshFabState' });
      } catch (e) {}
    } catch (error) {
      showNotification(t("notify_mark_read_error") || 'Erro ao marcar como lido', true);
    }
  });

  chrome.runtime.onMessage.addListener(async (message) => {
    if (message.action === 'mangaMarkedAsRead' || message.action === 'refreshPopup' || message.action === 'storageUpdated') {
      await StorageManager.init();
      await updateUI();
      await checkCurrentPage();
    }
  });

  function showNotification(message, isError = false) {
    const color = isError ? '#f87171' : '#4ade80';
    const notification = document.createElement('div');
    notification.textContent = message;
    notification.style.cssText = `
      position: fixed;
      top: 10px;
      left: 50%;
      transform: translateX(-50%);
      background: ${color};
      color: #0f172a;
      font-weight: 600;
      padding: 10px 18px;
      border-radius: 8px;
      font-size: 13px;
      z-index: 1000;
      box-shadow: 0 4px 16px rgba(0,0,0,0.35);
    `;
    document.body.appendChild(notification);
    
    setTimeout(() => {
      notification.remove();
    }, 3000);
  }

  helpBtn?.addEventListener('click', () => {
    if (helpModal) helpModal.style.display = 'flex';
  });

  closeHelpBtn?.addEventListener('click', () => {
    if (helpModal) helpModal.style.display = 'none';
  });

  helpModal?.addEventListener('click', (e) => {
    if (e.target === helpModal) {
      helpModal.style.display = 'none';
    }
  });

  const appSignatures = document.querySelectorAll('.app-signature');
  appSignatures.forEach(signature => {
    if (signature) {
      signature.innerHTML = `Manga Tracker - Personal Library Journal<br>By: ZiggPony 2026 - v${APP_VERSION}`;
      signature.style.textAlign = 'center';
      signature.style.lineHeight = '1.4';
    }
  });
});
