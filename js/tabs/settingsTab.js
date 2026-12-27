/**
 * settingsTab.js — Controlador da Aba de Configurações & Backups (v6.0.0)
 */

const SettingsTab = {
  init(manager) {
    this.manager = manager;
    this.bindEvents();
  },

  bindEvents() {
    const autoDetectToggle = document.getElementById('autoDetectToggle');
    const enableFloatingButtonToggle = document.getElementById('enableFloatingButtonToggle');
    const floatingButtonOnlyRegisteredToggle = document.getElementById('floatingButtonOnlyRegisteredToggle');
    const fabSizeSlider = document.getElementById('fabSizeSlider');
    const fabSizeDisplay = document.getElementById('fabSizeDisplay');
    const resetFabPositionBtn = document.getElementById('resetFabPositionBtn');
    const defaultPaginationSelect = document.getElementById('defaultPaginationSelect');
    const historyLimitSelect = document.getElementById('historyLimitSelect');
    const sessionInactivitySelect = document.getElementById('sessionInactivitySelect');
    const profileNicknameInput = document.getElementById('profileNicknameInput');
    const saveProfileBtn = document.getElementById('saveProfileBtn');

    const selectFileBtn = document.getElementById('selectFileBtn');
    const exportJsonBtn = document.getElementById('exportJsonBtn');
    const exportXmlBtn = document.getElementById('exportXmlBtn');
    const exportMdBtn = document.getElementById('exportMdBtn');
    const restoreBackupBtn = document.getElementById('restoreBackupBtn');
    const backupFileInput = document.getElementById('backupFileInput');
    const clearDataBtn = document.getElementById('clearDataBtn');

    autoDetectToggle?.addEventListener('change', async () => {
      await StorageManager.updateSettings({ autoDetect: autoDetectToggle.checked });
      this.manager.showNotification('Configurações salvas!');
    });

    enableFloatingButtonToggle?.addEventListener('change', async () => {
      await StorageManager.updateSettings({ enableFloatingButton: enableFloatingButtonToggle.checked });
      this.manager.showNotification('Configuração do botão flutuante salva!');
    });

    floatingButtonOnlyRegisteredToggle?.addEventListener('change', async () => {
      await StorageManager.updateSettings({ floatingButtonOnlyRegistered: floatingButtonOnlyRegisteredToggle.checked });
      this.manager.showNotification('Configuração de sites do botão flutuante salva!');
    });

    fabSizeSlider?.addEventListener('input', () => {
      if (fabSizeDisplay) fabSizeDisplay.textContent = `${fabSizeSlider.value}px`;
    });

    fabSizeSlider?.addEventListener('change', async () => {
      const val = parseInt(fabSizeSlider.value) || 40;
      await StorageManager.updateSettings({ floatingButtonSize: val });
      this.manager.showNotification(`Tamanho do botão salvo: ${val}px`);
    });

    resetFabPositionBtn?.addEventListener('click', async () => {
      await chrome.storage.local.remove(['fabPosition']);
      this.manager.showNotification('Posição do botão flutuante redefinida para o padrão!');
    });

    defaultPaginationSelect?.addEventListener('change', async () => {
      const val = defaultPaginationSelect.value;
      await StorageManager.updateSettings({ defaultItemsPerPage: val });
      this.manager.paginationLimit = val;
      const paginationSelect = document.getElementById('paginationSelect');
      if (paginationSelect) paginationSelect.value = val;
      this.manager.showNotification('Paginação padrão atualizada!');
    });

    historyLimitSelect?.addEventListener('change', async () => {
      const val = historyLimitSelect.value;
      await StorageManager.updateSettings({ historyLimit: val });
      this.manager.showNotification('Limite do histórico atualizado!');
    });

    sessionInactivitySelect?.addEventListener('change', async () => {
      const val = parseInt(sessionInactivitySelect.value, 10) || 30;
      await StorageManager.updateSettings({ sessionInactivityMinutes: val });
      this.manager.showNotification(`Janela de inatividade das sessões atualizada para ${val} minutos!`);
    });

    const compactHistoryBtn = document.getElementById('compactHistoryBtn');
    compactHistoryBtn?.addEventListener('click', async () => {
      const data = StorageManager.getData();
      const count = (data.history || []).length;
      const t = typeof window.t === 'function' ? window.t : (k => k);

      const confirmMsg = t('confirm_compact_history') || `Deseja compactar o histórico agora? Isso agrupará ${count} registros em sessões otimizadas sem perder nenhum capítulo ou XP.`;
      if (!confirm(confirmMsg)) return;

      this.manager.showNotification('Compactando histórico...');
      let res;
      try {
        res = await StorageManager.compactLegacyHistory();
      } catch (error) {
        console.error(error);
        this.manager.showNotification(window.I18n.isEn()
          ? 'Compaction cancelled. Your history was preserved.'
          : 'Compactação cancelada. Seu histórico foi preservado.', true);
        return;
      }

      const doneMsg = t('notify_compact_history_done', [String(res.beforeCount), String(res.afterCount), String(res.savedCount)]) || 
        `Histórico compactado com sucesso! Reduzido de ${res.beforeCount} para ${res.afterCount} registros (${res.savedCount} linhas economizadas).`;

      this.manager.showNotification(doneMsg);
      await this.loadSettings();
      await this.manager.updateHeroHUD();
    });

    saveProfileBtn?.addEventListener('click', async () => {
      const nick = profileNicknameInput?.value.trim();
      const t = typeof window.t === 'function' ? window.t : (k => k);
      if (!nick) {
        this.manager.showNotification(t('notify_enter_profile_name') || 'Por favor, digite seu nome de leitor!', true);
        return;
      }
      await chrome.storage.local.set({ readerNickname: nick });
      this.manager.showNotification(t('notify_save_profile_success') || 'Perfil de leitor atualizado!');
    });

    selectFileBtn?.addEventListener('click', async () => {
      const success = await StorageManager.selectFile();
      const t = typeof window.t === 'function' ? window.t : (k => k);
      if (success) {
        this.manager.showNotification(t('notify_file_mounted_success') || 'Arquivo montado com sucesso!');
        await this.loadSettings();
      } else {
        this.manager.showNotification(t('notify_file_mounted_error') || 'Erro ao configurar arquivo.', true);
      }
    });

    exportJsonBtn?.addEventListener('click', async () => {
      const jsonContent = StorageManager.exportData();
      const fileName = await this.manager.getExportFileName('MangaTracker', 'json');
      this.manager.downloadFile(jsonContent, fileName, 'application/json');
      this.manager.showNotification('Backup JSON exportado com sucesso!');
    });

    exportXmlBtn?.addEventListener('click', async () => {
      const xmlContent = StorageManager.exportToXML();
      const fileName = await this.manager.getExportFileName('MangaTracker', 'xml');
      this.manager.downloadFile(xmlContent, fileName, 'application/xml');
      this.manager.showNotification('Backup XML exportado com sucesso!');
    });

    exportMdBtn?.addEventListener('click', async () => {
      const mdContent = StorageManager.exportToMarkdown();
      const fileName = await this.manager.getExportFileName('MangaTracker', 'md');
      this.manager.downloadFile(mdContent, fileName, 'text/markdown');
      const t = typeof window.t === 'function' ? window.t : (k => k);
      this.manager.showNotification(t('notify_export_md_success') || 'Exportação para Markdown (.md) concluída com sucesso!');
    });

    restoreBackupBtn?.addEventListener('click', () => {
      backupFileInput?.click();
    });

    backupFileInput?.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      const t = typeof window.t === 'function' ? window.t : (k => k);

      reader.onload = async (event) => {
        try {
          const content = event.target.result;
          let success = false;

          if (file.name.endsWith('.xml')) {
            success = await StorageManager.importFromXML(content);
          } else {
            success = await StorageManager.importData(content);
          }

          if (success) {
            this.manager.showNotification(t('notify_import_success') || 'Dados importados com sucesso!');
            await this.manager.loadAllData();
          } else {
            this.manager.showNotification(t('notify_import_error') || 'Erro ao importar dados.', true);
          }
        } catch (err) {
          console.error('SettingsTab: Erro ao importar:', err);
          this.manager.showNotification(t('notify_import_error') || 'Erro ao importar dados.', true);
        }
      };

      reader.readAsText(file);
      backupFileInput.value = '';
    });

    // Ranking Comunitário
    const copyTagIdBtn = document.getElementById('copyTagIdBtn');
    const settingsShareRankingBtn = document.getElementById('settingsShareRankingBtn');
    const importTagIdBtn = document.getElementById('importTagIdBtn');
    const generateNewTagIdBtn = document.getElementById('generateNewTagIdBtn');

    copyTagIdBtn?.addEventListener('click', async () => {
      const tag = await RankingSync.getTagId();
      await navigator.clipboard.writeText(tag);
      this.manager.showNotification(`Tag ID ${tag} copiada para a área de transferência!`);
    });

    settingsShareRankingBtn?.addEventListener('click', async () => {
      await this.manager.handleShareRanking();
    });

    importTagIdBtn?.addEventListener('click', async () => {
      const current = await RankingSync.getTagId();
      const input = prompt('Digite sua Tag ID existente (ex: #SeuNick-MT823U):', current);
      if (!input || !input.trim()) return;

      try {
        const saved = await RankingSync.setTagId(input.trim());
        this.manager.showNotification(`Tag ID atualizada para: ${saved}`);
        await this.loadSettings();
      } catch (err) {
        this.manager.showNotification(err.message, true);
      }
    });

    generateNewTagIdBtn?.addEventListener('click', async () => {
      const confirmGen = confirm('Deseja realmente gerar um novo ID? Isso criará uma nova identidade no ranking.');
      if (!confirmGen) return;

      const profileNicknameInput = document.getElementById('profileNicknameInput');
      const nick = profileNicknameInput?.value.trim() || 'Reader';
      const newId = await RankingSync.generateNewTagId(nick);
      this.manager.showNotification(`Novo Tag ID gerado: ${newId}`);
      await this.loadSettings();
    });

    clearDataBtn?.addEventListener('click', async () => {
      const t = typeof window.t === 'function' ? window.t : (k => k);
      const firstConfirm = confirm(t('notify_confirm_clear_all') || '⚠️ TEM CERTEZA? Isso apagará todos os seus mangás, sites customizados e histórico permanentemente!');
      if (!firstConfirm) return;

      const promptMsg = t('notify_confirm_clear_all_absolute') || 'Tem certeza absoluta? Digite SIM para confirmar:';
      const secondConfirm = prompt(promptMsg);
      if (secondConfirm !== 'SIM' && secondConfirm !== 'YES') return;

      await StorageManager.clearAllData();
      await this.manager.loadAllData();
      this.manager.showNotification(t('notify_clear_data_success') || 'Todos os dados locais foram apagados!');
    });
  },

  async loadSettings() {
    const data = StorageManager.getData();
    const settings = data.settings || {};

    const autoDetectToggle = document.getElementById('autoDetectToggle');
    const enableFloatingButtonToggle = document.getElementById('enableFloatingButtonToggle');
    const defaultPaginationSelect = document.getElementById('defaultPaginationSelect');
    const historyLimitSelect = document.getElementById('historyLimitSelect');
    const profileNicknameInput = document.getElementById('profileNicknameInput');
    const mountedFileName = document.getElementById('mountedFileName');
    const settingsTagIdDisplay = document.getElementById('settingsTagIdDisplay');

    if (autoDetectToggle) {
      autoDetectToggle.checked = settings.autoDetect !== false;
    }

    if (enableFloatingButtonToggle) {
      enableFloatingButtonToggle.checked = settings.enableFloatingButton !== false;
    }

    const floatingButtonOnlyRegisteredToggle = document.getElementById('floatingButtonOnlyRegisteredToggle');
    if (floatingButtonOnlyRegisteredToggle) {
      floatingButtonOnlyRegisteredToggle.checked = settings.floatingButtonOnlyRegistered !== false;
    }

    const fabSizeSlider = document.getElementById('fabSizeSlider');
    const fabSizeDisplay = document.getElementById('fabSizeDisplay');
    const currentFabSize = settings.floatingButtonSize || 40;
    if (fabSizeSlider) fabSizeSlider.value = currentFabSize;
    if (fabSizeDisplay) fabSizeDisplay.textContent = `${currentFabSize}px`;

    if (defaultPaginationSelect) {
      defaultPaginationSelect.value = settings.defaultItemsPerPage || '24';
    }

    if (historyLimitSelect) {
      historyLimitSelect.value = settings.historyLimit || '5000';
    }

    const sessionInactivitySelect = document.getElementById('sessionInactivitySelect');
    if (sessionInactivitySelect) {
      sessionInactivitySelect.value = String(settings.sessionInactivityMinutes || 30);
    }

    const historyCompactionInfo = document.getElementById('historyCompactionInfo');
    if (historyCompactionInfo) {
      const hist = data.history || [];
      const totalCaps = XpCalculator.getReadingCounts(XpCalculator.scoringHistory(data)).totalCount;
      historyCompactionInfo.textContent = `${hist.length} registros no histórico (${totalCaps} capítulos contabilizados no total)`;
    }

    let currentNick = 'Reader';
    if (profileNicknameInput) {
      const result = await chrome.storage.local.get(['readerNickname']);
      currentNick = result.readerNickname || '';
      profileNicknameInput.value = currentNick;
    }

    if (settingsTagIdDisplay && typeof RankingSync !== 'undefined') {
      const tag = await RankingSync.getTagId(currentNick || 'Reader');
      settingsTagIdDisplay.textContent = tag;
    }

    if (mountedFileName) {
      const fileName = await StorageManager.getFileName();
      mountedFileName.textContent = fileName;
    }
  }
};

if (typeof window !== 'undefined') {
  window.SettingsTab = SettingsTab;
}
