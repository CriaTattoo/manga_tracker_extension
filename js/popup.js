// Popup script - Manga Tracker Personal Library Journal
document.addEventListener('DOMContentLoaded', async () => {
  const t = window.t;
  // Elementos
  const selectFileBtn = document.getElementById('selectFileBtn');
  const fileName = document.getElementById('fileName');
  const openManagerBtn = document.getElementById('openManagerBtn');
  const helpBtn = document.getElementById('helpBtn');
  const helpModal = document.getElementById('helpModal');
  const closeHelpBtn = document.getElementById('closeHelpBtn');
  // Verificar se elementos existem
  if (!helpBtn || !helpModal || !closeHelpBtn) {
    console.error('Elementos do modal de ajuda não encontrados!');
    return;
  }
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

  // Inicializar
  await init();

  async function init() {
    await I18n.init();
    I18n.setupSwitcher();

    // Listen for language changes and refresh UI
    window.addEventListener('languageChanged', async () => {
      await updateUI();
      await checkCurrentPage();
    });

    await StorageManager.init();
    await updateUI();
    await checkCurrentPage();
  }

  function calculateReaderScore(history, mangas) {
    const now = new Date();
    
    // Segunda-feira da semana atual (Semana 0)
    const dayOfWeek = now.getDay();
    const diffToMonday = now.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1);
    const monday0 = new Date(now.getFullYear(), now.getMonth(), diffToMonday, 0, 0, 0, 0);
    
    // Segundas-feiras das semanas passadas
    const monday1 = new Date(monday0.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monday2 = new Date(monday0.getTime() - 14 * 24 * 60 * 60 * 1000);
    const monday3 = new Date(monday0.getTime() - 21 * 24 * 60 * 60 * 1000);
    const monday4 = new Date(monday0.getTime() - 28 * 24 * 60 * 60 * 1000);
    
    let c0 = 0, c1 = 0, c2 = 0, c3 = 0, c4 = 0, cOther = 0;
    
    (history || []).forEach(item => {
      if (!item.readAt) return;
      const readTime = new Date(item.readAt).getTime();
      if (isNaN(readTime)) return;
      
      if (readTime >= monday0.getTime()) {
        c0++;
      } else if (readTime >= monday1.getTime()) {
        c1++;
      } else if (readTime >= monday2.getTime()) {
        c2++;
      } else if (readTime >= monday3.getTime()) {
        c3++;
      } else if (readTime >= monday4.getTime()) {
        c4++;
      } else {
        cOther++;
      }
    });
    
    const readXP = (c0 * 8) + (c1 * 7) + (c2 * 6) + (c3 * 5) + (c4 * 4) + (cOther * 3);
    
    let lidoCount = 0;
    let vouLerCount = 0;
    (mangas || []).forEach(m => {
      if (m.status === 'lido') lidoCount++;
      if (m.status === 'vou ler') vouLerCount++;
    });
    const libraryXP = (lidoCount * 2) + (vouLerCount * 1);
    
    return {
      totalXP: readXP + libraryXP,
      weeklyXP: c0 * 8
    };
  }

  // Atualizar interface
  async function updateUI() {
    // Atualizar nome do arquivo
    const fileNameText = await StorageManager.getFileName();
    fileName.textContent = fileNameText;

    // Mostrar estatísticas e ocultar a seleção de arquivo se um arquivo estiver selecionado
    if (StorageManager.hasFile()) {
      document.querySelector('.status-section').style.display = 'none';

      const data = StorageManager.getData();
      statsSection.style.display = 'block';
      
      const totalMangasCount = (data.mangas && Array.isArray(data.mangas)) ? data.mangas.length : 0;
      const totalSitesCount = (data.sites && Array.isArray(data.sites)) ? data.sites.length : 0;
      const totalReadingsCount = (data.history && Array.isArray(data.history)) ? data.history.length : 0;

      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      
      // Início da semana calendário (Segunda-feira)
      const dayOfWeek = now.getDay();
      const diffToMonday = now.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1);
      const startOfWeek = new Date(now.getFullYear(), now.getMonth(), diffToMonday);

      let dailyCount = 0;
      let weeklyCount = 0;

      for (const entry of data.history) {
        if (!entry.readAt) continue;
        const readAtDate = new Date(entry.readAt);
        if (isNaN(readAtDate)) continue;

        if (readAtDate >= startOfToday) {
          dailyCount += 1;
        }
        if (readAtDate >= startOfWeek) {
          weeklyCount += 1;
        }
      }

      totalMangas.textContent = totalMangasCount;
      totalSites.textContent = totalSitesCount;
      totalReadings.textContent = totalReadingsCount;
      document.getElementById('dailyReadings').textContent = dailyCount;
      document.getElementById('weeklyReadings').textContent = weeklyCount;

      // Atualizar Nick e Patente
      const scoreObj = calculateReaderScore(data.history, data.mangas);
      const totalXP = scoreObj.totalXP;

      const totalXpEl = document.getElementById('totalXp');
      if (totalXpEl) {
        totalXpEl.textContent = totalXP;
      }
      
      const nickname = (data.settings && data.settings.nickname) ? data.settings.nickname : (t("anonymous_reader") || 'Leitor Anônimo');
      const rank = RankManager.getRank(totalXP);
      
      const userRankContainer = document.getElementById('userRankContainer');
      const userNickname = document.getElementById('userNickname');
      const rankIcon = document.getElementById('rankIcon');
      const rankName = document.getElementById('rankName');

      if (userRankContainer && userNickname && rankIcon && rankName) {
        userNickname.textContent = `${nickname} (${totalXP} XP)`;
        rankIcon.src = `icons/patentes_icons/${rank.icon}`;
        rankName.textContent = rank.patente;
        userRankContainer.style.display = 'flex';
      }
    }
  }

  // Limpar título para comparação (Mesma lógica do content script)
  function cleanTitle(title) {
    if (!title) return '';
    let clean = title;
    
    // Remover prefixos de capítulo tipo [#001]
    clean = clean.replace(/\[#\d+\]\s*/i, '');

    const siteSuffixes = ['| MANGA Plus by SHUEISHA', '| MANGA Plus', '| VIZ', '- Shonen Jump', '| MangaDex', '| Manga Host', '| Ler Mangás', '| Yomu', '| Sakura Mangás'];
    siteSuffixes.forEach(suffix => { if (clean.includes(suffix)) clean = clean.replace(suffix, ''); });
    const chapterPatterns = [/\s*-\s*Capitulo\s*\d+.*/i, /\s*-\s*Chapter\s*\d+.*/i, /\s*-\s*Cap\s*\d+.*/i, /\s*-\s*Ch\s*\d+.*/i, /,\s*Chapter\s*\d+.*/i, /\s*\|\s*.*/];
    chapterPatterns.forEach(pattern => { clean = clean.replace(pattern, ''); });
    clean = clean.replace(/Ler Online/gi, '').replace(/Read Online/gi, '').replace(/Manga/gi, '');
    return clean.trim();
  }

  function formatReadAt(readAt) {
    const notRegisteredTxt = t("not_registered") || "Não registrado";
    if (!readAt) return notRegisteredTxt;
    const parsedDate = new Date(readAt);
    if (isNaN(parsedDate)) return notRegisteredTxt;
    const locale = I18n.getLocale();
    return parsedDate.toLocaleString(locale);
  }

  function showMangaDetails(manga, data) {
    if (!manga) {
      mangaDetails.style.display = 'none';
      return;
    }

    const history = (data && Array.isArray(data.history)) ? data.history : [];
    const lastHistoryEntry = history.find(entry => entry.mangaId === manga.id) || null;
    const lastReadAt = manga.lastReadAt || (lastHistoryEntry ? lastHistoryEntry.readAt : null);
    const notRegisteredTxt = t("not_registered") || "Não registrado";

    if (mangaDetailTitle) {
      mangaDetailTitle.textContent = manga.title || notRegisteredTxt;
    }
    mangaDetailChapter.textContent = manga.lastChapterRead || (lastHistoryEntry ? lastHistoryEntry.chapter : notRegisteredTxt);
    mangaDetailReadAt.textContent = formatReadAt(lastReadAt);
    mangaDetails.style.display = 'block';
  }

  function hideMangaDetails() {
    mangaDetails.style.display = 'none';
  }

  // Verificar página atual
  async function checkCurrentPage() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      currentTab = tab;

      if (!tab || !tab.url) return;

      currentPageSection.style.display = 'block';
      currentUrl.textContent = tab.url;

      // Verificar se é uma página de mangá
      const data = StorageManager.getData() || {};
      const sites = Array.isArray(data.sites) ? data.sites : [];
      const site = sites.find(s => s && s.url && tab.url.includes(s.url));

      hideMangaDetails();
      addManuallyBtn.style.display = 'none';
      markAsReadBtn.style.display = 'none';
      enableSiteBtn.style.display = 'none';

      if (site) {
        // 1. Tentar por URL/Slug
        const mangas = Array.isArray(data.mangas) ? data.mangas : [];
        let manga = mangas.find(m => {
          if (m && m.url && (tab.url.includes(m.url) || m.lastChapterUrl === tab.url)) return true;
          if (m && m.sites && Array.isArray(m.sites)) {
            if (m.sites.some(s => s && s.url && tab.url.includes(s.url))) return true;
          }

          try {
            const urlsToCheck = [m.url];
            if (m.sites && Array.isArray(m.sites)) {
              m.sites.forEach(s => { if (s && s.url && !urlsToCheck.includes(s.url)) urlsToCheck.push(s.url); });
            }

            return urlsToCheck.some(u => {
              try {
                if (!u) return false;
                const mParts = new URL(u).pathname.split('/').filter(s => s.length > 3);
                return mParts.some(seg => {
                  if (seg.match(/^(?:mangas?|obras?|titles?|series|comics?|read|ler|chapters?|caps?|capitulos?|episode)$/i)) return false;
                  return tab.url.includes(seg);
                });
              } catch(e) { return false; }
            });
          } catch(e) { return false; }
        });

        // 2. Fallback por Título + Hostname
        if (!manga && tab.title) {
          const cleanTabTitle = cleanTitle(tab.title);
          const currentHost = new URL(tab.url).hostname;

          manga = mangas.find(m => {
            try {
              if (m && m.url) {
                const mHost = new URL(m.url).hostname;
                if (mHost === currentHost && m.title && m.title.toLowerCase().trim() === cleanTabTitle.toLowerCase().trim()) return true;
              }
              if (m && m.sites && Array.isArray(m.sites)) {
                return m.sites.some(s => {
                  if (!s || !s.url) return false;
                  const sHost = new URL(s.url).hostname;
                  return sHost === currentHost && m.title && m.title.toLowerCase().trim() === cleanTabTitle.toLowerCase().trim();
                });
              }
              return false;
            } catch(e) { return false; }
          });
        }

        if (manga) {
          const alreadyInLibTxt = t("popup_manga_in_library_short") || "Já está na biblioteca";
          detectionStatus.textContent = `✓ ${manga.title} - ${alreadyInLibTxt}`;
          detectionStatus.style.color = '#48bb78';
          showMangaDetails(manga, data);

          const chapterOnUrl = extractChapterFromUrl(tab.url, tab.title);
          if (chapterOnUrl) {
            markAsReadBtn.style.display = 'block';

            if (manga.lastChapterRead && (parseFloat(manga.lastChapterRead) >= parseFloat(chapterOnUrl) || manga.lastChapterRead === chapterOnUrl)) {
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
          }
        } else {
          detectionStatus.textContent = t("popup_site_enabled", [site.name]) || `⚠ Site habilitado: ${site.name}`;
          detectionStatus.style.color = '#f6ad55';
          addManuallyBtn.style.display = 'block';
        }
      } else {
        detectionStatus.textContent = t("popup_site_not_enabled") || '🔒 Site não habilitado';
        detectionStatus.style.color = '#cbd5e0';
        enableSiteBtn.style.display = 'block';
      }
    } catch (error) {
      console.error('Erro ao verificar página atual:', error);
    }
  }

  // Função auxiliar para tentar extrair capítulo de URL ou Título
  function extractChapterFromUrl(url, title = '') {
    let chapter = null;

    // 1. Tentar extrair do Título (ex: [#001] MangaPlus)
    if (title) {
      const titleMatch = title.match(/\[#(\d+(?:\.\d+)?)\]/);
      if (titleMatch) return titleMatch[1];
    }

    const patterns = [
      /(?:capitulo|chapter|cap|ch|ler|read|episode|ep|viewer|viewer\/)(?:[-_]?|.*?\/)(\d+(?:[.,]\d+)?)(?:\/|$|\?)/i,
      /\/(\d+(?:[.,]\d+)?)(?:\/|$|\?)/,  // Fallback para último número
      /\?(?:cap|ch(?:apter)?|capitulo)=(\d+(?:[.,]\d+)?)/i,  // Parâmetros de query
      /(?:chapter|read|ler)\/([a-z0-9-]+)(?:\/|$|\?)/i  // Fallback para UUIDs (ex. MangaDex)
    ];
    for (const pattern of patterns) {
      const match = url.match(pattern);
      if (match) {
        // Se for um link do mangaplus (viewer/12345), ignore se o ID for muito longo
        if (url.includes('mangaplus') && url.includes('viewer') && match[1].length > 5) continue;

        chapter = match[1].replace(',', '.');  // Normalizar separador decimal
        break;
      }
    }
    return chapter;
  }

  // Event Listeners
  selectFileBtn.addEventListener('click', async () => {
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

  openManagerBtn.addEventListener('click', () => {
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

  donatePixPopupBtn.addEventListener('mouseenter', () => {
    if (donationPopupHoverShown) return;
    donationPopupHoverShown = true;
    alert(t("notify_donation_alert") || 'Para proteger sua leitura de sites que caem e links que somem, eu trago ate você o MangaTracker. 📖\n\n' +
      'E para que o projeto continue existindo, ele precisa de energia — e essa energia vem de você! o que \n' +
      'É o que chamamos de troca equivalente! \n\n' +
      'Uma doação simbólica via PayPal é o sacrifício ideal para mantermos essa ferramenta viva e livre e sem anúncios para todos. ⚙️🔥\n\n' +
      'Vamos manter esse projeto de pé juntos? 🙏');
    openDonationFlow();
  });

  donatePixPopupBtn.addEventListener('click', () => {
    openDonationFlow();
  });


  // Event listener: Habilitar site
  enableSiteBtn.addEventListener('click', async () => {
    try {
      if (!currentTab || !currentTab.url) return;

      const parsedUrl = new URL(currentTab.url);
      const hostname = parsedUrl.hostname.replace(/^www\./, '');
      const origin = `https://*.${hostname}/*`;

      // Solicitar permissão ao usuário
      const granted = await chrome.permissions.request({ origins: [origin] });

      if (!granted) {
        showNotification(t("notify_permission_denied_user") || 'Permissão negada pelo usuário.', true);
        return;
      }

      // Pedir nome do site
      const siteName = prompt(t("prompt_site_name") || 'Nome do site:', hostname);
      if (!siteName) return;

      // Salvar no storage
      const newSite = await StorageManager.addSite({
        name: siteName,
        url: parsedUrl.origin,
        pattern: ''
      });

      // Registrar script dinâmico via background
      await chrome.runtime.sendMessage({
        action: 'enableSite',
        data: { siteId: newSite.id, origin: origin }
      });

      showNotification(t("notify_site_enabled_success", [siteName]) || `Site "${siteName}" habilitado com sucesso!`);
      enableSiteBtn.style.display = 'none';
      await updateUI();
      await checkCurrentPage();
    } catch (error) {
      console.error('Erro ao habilitar site:', error);
      showNotification(t("notify_site_enabled_error") || 'Erro ao habilitar site', true);
    }
  });

  addManuallyBtn.addEventListener('click', async () => {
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

      // Adicionar mangá
      await StorageManager.addManga({
        title: title,
        url: currentTab.url,
        siteId: site.id,
        status: 'vou ler'
      });

      showNotification(t("manga_added_success") || 'Mangá adicionado com sucesso!');
      await updateUI();
      await checkCurrentPage();
    } catch (error) {
      showNotification(t("notify_manga_added_error") || 'Erro ao adicionar mangá', true);
    }
  });

  markAsReadBtn.addEventListener('click', async () => {
    try {
      if (!currentTab) return;

      const data = StorageManager.getData();
      const manga = data.mangas.find(m => {
        if (currentTab.url.includes(m.url) || m.lastChapterUrl === currentTab.url) return true;
        if (m.sites && Array.isArray(m.sites)) {
          if (m.sites.some(s => s.url && currentTab.url.includes(s.url))) return true;
        }

        try {
          const urlsToCheck = [m.url];
          if (m.sites && Array.isArray(m.sites)) {
            m.sites.forEach(s => { if (s.url && !urlsToCheck.includes(s.url)) urlsToCheck.push(s.url); });
          }

          return urlsToCheck.some(u => {
            try {
              const mParts = new URL(u).pathname.split('/').filter(s => s.length > 3);
              return mParts.some(seg => {
                if (seg.match(/^(?:mangas?|obras?|titles?|series|comics?|read|ler|chapters?|caps?|capitulos?|episode)$/i)) return false;
                return currentTab.url.includes(seg);
              });
            } catch(e) { return false; }
          });
        } catch(e) { return false; }
      });

      if (!manga) return;

      // Tentar extrair número do capítulo da URL com a função que criamos
      let chapter = extractChapterFromUrl(currentTab.url);

      // Se não conseguiu extrair, pedir ao usuário
      if (!chapter) {
        chapter = prompt(t("prompt_chapter_number") || 'Coloque o número do capítulo que você leu (ex: 46 ou 46.5):');
        if (!chapter) {
          showNotification(t("notify_operation_cancelled") || 'Operação cancelada', true);
          return;
        }
        chapter = chapter.trim();
      }

      // Validar se é um número válido
      if (isNaN(parseFloat(chapter))) {
        showNotification(t("notify_invalid_chapter_number") || 'Número de capítulo inválido', true);
        return;
      }

      // Timestamp único compartilhado por toda esta marcação (inclusive backfill)
      const readAtTs = new Date().toISOString();

      // Capturar o último capítulo lido ANTES de atualizar o mangá (updateManga muta a referência)
      const prevLastCh = parseFloat(manga.lastChapterRead) || 0;

      // Atualizar mangá
      const updates = {
        lastChapterRead: chapter,
        lastChapterUrl: currentTab.url,
        lastReadAt: readAtTs
      };

      if (!manga.status || manga.status === 'vou ler') {
        updates.status = 'lendo';
      }

      await StorageManager.updateManga(manga.id, updates);

      // --- Detecção de salto: Leitura REAL vs DINÂMICA ---
      const newCh = parseFloat(chapter);
      const newFloor = Math.floor(newCh);
      const lastFloor = Math.floor(prevLastCh);
      const skipped = newFloor - lastFloor - 1; // capítulos inteiros pulados no intervalo

      let useDynamic = false;
      if (skipped >= 1) {
        const askMsg = t("confirm_dynamic_backfill", [String(skipped), String(lastFloor + 1), String(newFloor)]) ||
          `Você pulou ${skipped} capítulo(s) desde o último lido.\n\n` +
          `OK = Registrar TODOS os capítulos ${lastFloor + 1} a ${newFloor} como lidos (Dinâmica).\n` +
          `Cancelar = Registrar apenas o capítulo ${chapter} (Real).`;
        useDynamic = confirm(askMsg);
      }

      let registeredCount = 0;
      if (useDynamic) {
        // Backfill: registra cada capítulo inteiro do intervalo com a mesma data/hora
        for (let ch = lastFloor + 1; ch <= newFloor; ch++) {
          await StorageManager.addToHistory({
            mangaId: manga.id,
            title: manga.title,
            chapter: String(ch),
            url: currentTab.url,
            readAt: readAtTs
          });
          registeredCount++;
        }
        // Se o capítulo marcado for decimal (ex: 235.5), registra-o como referência final
        if (newCh !== newFloor) {
          await StorageManager.addToHistory({
            mangaId: manga.id,
            title: manga.title,
            chapter: chapter,
            url: currentTab.url,
            readAt: readAtTs
          });
          registeredCount++;
        }
        showNotification(t("notify_backfill_done", [String(registeredCount)]) ||
          `${registeredCount} capítulos registrados como lidos!`);
      } else {
        // Leitura REAL: registra apenas o capítulo marcado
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
    } catch (error) {
      showNotification(t("notify_mark_read_error") || 'Erro ao marcar como lido', true);
    }
  });

  // Função auxiliar para mostrar notificações
  function showNotification(message, isError = false) {
    const color = isError ? '#f56565' : '#48bb78';
    const notification = document.createElement('div');
    notification.textContent = message;
    notification.style.cssText = `
      position: fixed;
      top: 10px;
      left: 50%;
      transform: translateX(-50%);
      background: ${color};
      color: white;
      padding: 12px 20px;
      border-radius: 6px;
      font-size: 13px;
      z-index: 1000;
      box-shadow: 0 4px 12px rgba(0,0,0,0.2);
    `;
    document.body.appendChild(notification);
    
    setTimeout(() => {
      notification.remove();
    }, 3000);
  }

  // Event listeners para modal de ajuda
  helpBtn.addEventListener('click', () => {
    helpModal.style.display = 'flex';
  });

  closeHelpBtn.addEventListener('click', () => {
    helpModal.style.display = 'none';
  });

  helpModal.addEventListener('click', (e) => {
    if (e.target === helpModal) {
      helpModal.style.display = 'none';
    }
  });

  // Assinatura e versão dinâmicas
  const appSignatures = document.querySelectorAll('.app-signature');
  appSignatures.forEach(signature => {
    if (signature) {
      signature.innerHTML = `Manga Tracker - Personal Library Journal<br>By: ZiggPony 2026 - v${APP_VERSION}`;
      signature.style.textAlign = 'center';
      signature.style.lineHeight = '1.4';
    }
  });

  // applyTranslations was removed to let the global window.applyTranslations from i18n.js handle translations.
});
