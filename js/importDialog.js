const ImportDialog = {
  init(manager, globalInput) {
    const el = id => document.getElementById(id);
    const text = (pt, en) => I18n.isEn() ? en : pt;
    const dialog = el('importPreview');
    const merge = dialog.querySelector('[value="merge"]');
    const replace = dialog.querySelector('[value="replace"]');
    const confirm = el('replaceConfirmed');
    const apply = el('applyImport');
    const recovery = el('recoverImport');
    let plan;
    let busy = false;

    const refreshRecovery = async () => {
      const { preImportBackup } = await chrome.storage.local.get('preImportBackup');
      recovery.hidden = !preImportBackup;
      if (preImportBackup) recovery.textContent = text('Recuperar backup automático', 'Recover automatic backup')
        + ' · ' + new Date(preImportBackup.createdAt).toLocaleString(I18n.getLocale());
    };
    refreshRecovery();
    window.addEventListener('languageChanged', refreshRecovery);
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes.preImportBackup) refreshRecovery();
    });

    function values(data) {
      const history = XpCalculator.scoringHistory(data);
      return [data.sites.length, data.mangas.length, data.history.length,
        XpCalculator.getReadingCounts(history).totalCount,
        XpCalculator.calculateReaderScore(history, data.mangas).totalXP, data.settings.nickname || '—'];
    }

    function row(container, cells, header = false) {
      const tr = document.createElement('tr');
      cells.forEach((value, i) => {
        const cell = document.createElement(header || i === 0 ? 'th' : 'td');
        cell.textContent = typeof value === 'number' ? value.toLocaleString(I18n.getLocale()) : value;
        tr.append(cell);
      });
      container.append(tr);
    }

    function render() {
      const replacing = replace.checked;
      const target = replacing ? plan.replace : plan.merged;
      el('replaceWarning').hidden = !replacing;
      el('importPolicy').textContent = replacing
        ? text('Os dados e as preferências atuais serão substituídos pelos do arquivo. Os sites nativos permanecem disponíveis.',
          'The file replaces your data and preferences. Built-in sites remain available.')
        : text('Adiciona obras e sites, reúne leituras e mantém suas preferências. Em caso de conflito, mantém o status e o apelido locais.',
          'Adds titles and sites, combines readings and keeps your preferences. Local status and nickname take priority.')
          + (plan.canReplace ? '' : text(' Para proteger a biblioteca, este arquivo permite apenas mesclar.', ' To protect your library, this file can only be merged.'));
      const labels = I18n.isEn() ? ['Sites', 'Titles', 'Sessions', 'Chapters', 'XP', 'Nickname']
        : ['Sites', 'Mangás', 'Sessões', 'Capítulos', 'XP', 'Apelido'];
      const columns = [plan.current, plan.incoming, target].map(values);
      el('importRows').replaceChildren();
      labels.forEach((label, i) => row(el('importRows'), [label, ...columns.map(c => c[i])]));
      apply.textContent = replacing ? text('Substituir dados', 'Replace data') : text('Mesclar dados', 'Merge data');
      apply.disabled = replacing && !confirm.checked;
    }

    async function open(parsed, name, restore = false) {
      plan = await BackupImport.plan(parsed, restore);
      el('importTitle').textContent = text('Prévia da importação', 'Import preview');
      const version = StorageManager.backupSchemaVersion;
      const format = parsed.sourceVersion === 0
        ? text('Formato antigo → formato ', 'Legacy format → format ') + version
        : text('Formato ', 'Format ') + version;
      el('importSource').textContent = name + ' · ' + format;
      const warning = el('importConflicts');
      warning.hidden = !plan.conflicts.length;
      warning.textContent = '';
      if (plan.conflicts.length) {
        const examples = plan.conflicts.slice(0, 3).map(c => [c.title, c.linkedTitle].join(' → '));
        warning.textContent = text('Sessões com link de outra obra', 'Sessions linking to a different title') +
          ' (' + plan.conflicts.length + '). ' + examples.join(' · ') +
          text('. Confira o histórico. Nenhum capítulo será transferido automaticamente.',
            '. Check your history. Chapters will not be reassigned automatically.');
      }
      el('mergeLabel').textContent = text('Mesclar', 'Merge');
      el('replaceLabel').textContent = text('Substituir', 'Replace');
      el('cancelImport').textContent = text('Cancelar', 'Cancel');
      el('importProtection').textContent = text(
        'Antes de importar, uma cópia será salva em Configurações → Armazenamento e backups. Só a última cópia fica na extensão. Um arquivo JSON também será baixado.',
        'A copy will be saved under Settings → Storage and backups before import. Only the latest copy is kept in the extension. A JSON file will also be downloaded.');
      el('replaceText').textContent = text('Entendo que os dados ausentes no arquivo serão removidos.', 'I understand that data missing from the file will be removed.');
      el('importColumns').replaceChildren();
      row(el('importColumns'), I18n.isEn() ? ['Item', 'Current', 'File', 'Result'] : ['Item', 'Atual', 'Arquivo', 'Resultado'], true);
      el('importError').textContent = '';
      replace.disabled = !plan.canReplace;
      merge.checked = !restore;
      replace.checked = restore;
      confirm.checked = false;
      render();
      dialog.showModal();
    }

    for (const input of [globalInput, el('backupFileInput')]) {
      input.addEventListener('change', async () => {
        const file = input.files[0];
        input.value = '';
        if (!file || busy || dialog.open) return;
        try {
          const content = await file.text();
          await open(StorageManager.parseBackup(content, /\.xml$/i.test(file.name)), file.name);
        } catch (error) {
          console.error(error);
          if (error.message === 'unsupported-version') {
            manager.showNotification(text('Este backup usa uma versão mais recente. Atualize a extensão antes de importar.',
              'This backup requires a newer version. Update the extension before importing.'), true);
            return;
          }
          manager.showNotification(text('Não foi possível abrir o backup. Confira o JSON ou XML. Seus dados foram mantidos.',
            'Could not open this backup. Check the JSON or XML. Your data was kept.'), true);
        }
      });
    }
    recovery.onclick = async () => {
      try {
        const { preImportBackup } = await chrome.storage.local.get('preImportBackup');
        await open(StorageManager.parseBackup(JSON.stringify(preImportBackup.data)), recovery.textContent, true);
      } catch (error) {
        manager.showNotification(text('Backup local indisponível.', 'Local backup unavailable.'), true);
      }
    };
    merge.onchange = replace.onchange = () => { confirm.checked = false; render(); };
    confirm.onchange = render;
    dialog.oncancel = event => { if (busy) event.preventDefault(); };
    el('cancelImport').onclick = () => dialog.close();
    dialog.onclose = () => { plan = null; };
    apply.onclick = async () => {
      if (busy || !plan || (replace.checked && !confirm.checked)) return;
      busy = true;
      const mode = replace.checked ? 'replace' : 'merge';
      const controls = [apply, merge, replace, confirm, el('cancelImport')];
      controls.forEach(c => c.disabled = true);
      let backup;
      try {
        backup = await BackupImport.apply(plan, mode);
      } catch (error) {
        console.error(error);
        el('importError').textContent = error.message === 'stale'
          ? text('A biblioteca mudou. Cancele e abra o arquivo novamente.', 'Your library changed. Cancel and reopen the file.')
          : text('Não foi possível verificar o backup ou salvar a importação. Confira o armazenamento.', 'Could not verify the backup or save the import. Check storage.');
        return;
      } finally {
        controls.forEach(c => c.disabled = false);
        replace.disabled = !plan.canReplace;
        busy = false;
      }
      dialog.close();
      try {
        const nick = (backup.data.settings.nickname || '').replace(/[^\p{L}\p{N}_-]+/gu, '_');
        const name = ['MangaTrackerBKUP', nick, manager.getExportTimestamp(true), 'pre-import'].filter(Boolean).join('_');
        manager.downloadFile(backup.file, name + '.json', 'application/json');
      } catch (error) { console.warn(error); }
      manager.paginationLimit = StorageManager.getData().settings.defaultItemsPerPage || '24';
      el('paginationSelect').value = manager.paginationLimit;
      await manager.loadAllData();
      await manager.updateHeroHUD();
      manager.showNotification(text('Importação concluída. Backup anterior salvo em Configurações.', 'Import complete. Previous backup saved in Settings.'));
    };
  }
};
