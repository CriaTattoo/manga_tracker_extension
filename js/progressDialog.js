const ProgressDialog = {
  refresh() {
    const issues = ProgressReview.scan(StorageManager.getData());
    const pending = issues.filter(i => !i.reviewed).length;
    const en = I18n.isEn();
    document.getElementById('reviewBanner').hidden = !pending;
    document.getElementById('reviewQuestion').textContent = en
      ? (pending === 1 ? '1 title needs review' : pending + ' titles need review')
      : (pending === 1 ? '1 obra com pendências' : pending + ' obras com pendências');
    document.getElementById('reviewOpen').textContent = en ? 'Review pending items' : 'Revisar pendências';
  },

  init(manager) {
    const el = id => document.getElementById(id);
    const dialog = el('progressDialog'), save = el('reviewSave'), cancel = el('reviewCancel');
    const text = (pt, en) => I18n.isEn() ? en : pt;
    let snapshot, busy = false;
    const decisions = new Map();
    const invalid = new Set();
    const add = (root, tag, value = '') => {
      const node = document.createElement(tag);
      node.textContent = value;
      root.append(node);
      return node;
    };
    function updateSave() {
      save.disabled = !decisions.size || busy || invalid.size > 0;
      save.textContent = decisions.size ? text('Salvar', 'Save') + ' (' + decisions.size + ')' : text('Salvar', 'Save');
      el('reviewError').textContent = invalid.size ? text('Corrija os campos destacados.', 'Check highlighted fields.')
        : decisions.size ? '' : text('Selecione um intervalo ou uma ação para salvar.', 'Choose a range or action to save.');
    }
    function renderIssue(card, issue) {
      const { manga, current } = issue;
      const selected = new Set();
      const root = add(card, 'section');
      function evidence() {
        root.replaceChildren();
        const { candidate, isolated, conflicts, gaps, outside, links } = issue;
        for (const gap of selected) if (!gaps.includes(gap)) selected.delete(gap);
        add(root, 'h3', manga.title + (issue.reviewed ? ' ✓' : ''));
        add(root, 'strong', text('Último lido', 'Last read') + ' · ' + (current || '—') +
          (candidate ? ' → ' + text('Sugestão', 'Suggestion') + ' · ' + candidate : ''));
        const link = links.get(candidate);
        if (link) {
          const a = add(root, 'a', text('Ver link do capítulo ', 'View chapter link ') + candidate);
          a.href = link.url;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          if (link.source && link.source !== manga.title)
            add(root, 'p', text('Link encontrado na sessão de ', 'Link found in a session for ') + link.source);
        } else if (candidate) {
          add(root, 'p', text('Capítulo encontrado em sequência no histórico.', 'Chapter found in a sequence in your history.'));
        }
        const list = (label, values) => {
          if (!values.length) return;
          const details = add(root, 'details');
          add(details, 'summary', label + ' · ' + values.slice(0, 6).join(', ') + (values.length > 6 ? ' …' : ''));
          add(details, 'p', values.join(', '));
        };
        if (gaps.length) {
          add(root, 'p', text('Já leu algum destes capítulos?', 'Have you read any of these chapters?'));
          const ranges = add(root, 'div');
          ranges.className = 'gap-actions';
          for (const gap of gaps) {
            const button = add(ranges, 'button', gap);
            button.type = 'button';
            const [a,b = a] = gap.split('–').map(Number);
            if (b > a) button.textContent += ' (' + (b - a + 1) + ' ' + text('cap.', 'ch.') + ')';
            const toggle = active => {
              if (active) selected.add(gap);
              else selected.delete(gap);
              button.setAttribute('aria-pressed', String(active));
            };
            toggle(selected.has(gap));
            button.onclick = () => { toggle(!selected.has(gap)); validate(); };
          }
        }
        list(text('Links de outras obras', 'Links to other titles'), conflicts);
        list(text('Possíveis capítulos em outras sessões', 'Possible chapters in other sessions'), [...issue.possible].sort((a,b) => a-b));
        list(text('Números isolados sem confirmação', 'Unconfirmed isolated numbers'), isolated);
        list(text('Acima do limite informado', 'Above your limit'), outside);
      }
      const controls = add(card, 'div');
      const limit = add(add(controls, 'label', text('Último publicado', 'Last published')), 'input');
      limit.placeholder = text('Opcional', 'Optional');
      limit.value = issue.limit || '';
      const choice = add(add(controls, 'label', text('Ação', 'Action')), 'select');
      for (const [value, title] of [
        ['', text('Decidir depois', 'Decide later')],
        ['keep', text('Manter atual', 'Keep current')],
        ['change', text('Ajustar progresso', 'Adjust progress')]
      ]) add(choice, 'option', title).value = value;
      const chapter = add(add(controls, 'label', text('Capítulo lido', 'Read chapter')), 'input');
      choice.value = '';
      chapter.value = issue.candidate || current || '';
      chapter.disabled = false;
      for (const input of [chapter, limit]) input.inputMode = 'decimal';
      const error = add(card, 'p');
      error.className = 'review-validation';
      const validate = () => {
        decisions.delete(manga.id);
        invalid.delete(manga.id);
        const value = choice.value === 'change' ? ProgressReview.chapter(chapter.value) : current;
        const max = ProgressReview.chapter(limit.value);
        error.textContent = '';
        if ((limit.value.trim() && !max) || (choice.value === 'change' && (!value || (max && value > max)))) {
          error.textContent = text('Confira o capítulo e o limite publicado.', 'Check chapter and published limit.');
          invalid.add(manga.id);
        } else if (choice.value || selected.size || max !== Number(manga.reviewLimit || 0)) {
          decisions.set(manga.id, { issue: { ...issue, limit: max }, value, action: choice.value, selected: [...selected] });
          error.textContent = [
            selected.size ? text('Marcar como lido', 'Mark as read') + ' · ' + [...selected].join(', ') : '',
            choice.value === 'change' ? text('Último lido', 'Last read') + ' → ' + value : '',
            choice.value === 'keep' ? text('Manter e encerrar esta revisão', 'Keep and dismiss this review') : ''
          ].filter(Boolean).join(' · ');
        }
        updateSave();
      };
      choice.onchange = validate;
      chapter.oninput = () => { choice.value = 'change'; validate(); };
      limit.oninput = () => {
        const max = ProgressReview.chapter(limit.value);
        if (limit.value.trim() && !max) { validate(); return; }
        const copy = structuredClone(snapshot);
        copy.mangas.find(m => m.id === manga.id).reviewLimit = max;
        const revised = ProgressReview.scan(copy).find(i => i.manga.id === manga.id);
        issue = revised || { ...issue, candidate: 0, gaps: [], outside: [], limit: max };
        if (choice.value !== 'change') chapter.value = issue.candidate || current || '';
        evidence();
        validate();
      };
      evidence();
      validate();
    }

    el('reviewOpen').onclick = async () => {
      snapshot = await BackupImport.snapshot();
      decisions.clear();
      invalid.clear();
      el('reviewHeading').textContent = text('Revisar pendências', 'Review pending items');
      el('reviewExplanation').textContent = text(
        'Selecione apenas os intervalos que já leu. Eles ficam confirmados sem alterar a posição, o histórico ou o XP. Para mudar o último lido, digite o capítulo. “Manter atual” encerra o aviso sem marcar leituras.',
        'Select only ranges you have read. Confirmation preserves progress, history and XP. Type a chapter to change your position. Keep current dismisses the alert without marking chapters.');
      el('reviewList').replaceChildren();
      el('reviewError').textContent = '';
      const issues = ProgressReview.scan(snapshot);
      const pending = issues.filter(issue => !issue.reviewed);
      if (!pending.length) {
        this.refresh();
        manager.showNotification(text('Nenhuma revisão pendente.', 'No pending reviews.'));
        return;
      }
      for (const issue of pending) renderIssue(add(el('reviewList'), 'article'), issue);
      cancel.textContent = text('Cancelar', 'Cancel');
      updateSave();
      dialog.showModal();
    };
    dialog.oncancel = e => { if (busy) e.preventDefault(); };
    cancel.onclick = () => dialog.close();
    save.onclick = async () => {
      if (!decisions.size || busy || invalid.size) return;
      busy = cancel.disabled = true;
      updateSave();
      try {
        let next = snapshot;
        for (const { issue, value, action, selected } of decisions.values()) {
          if (selected.length) next = ProgressReview.confirmGaps(next, issue, selected);
          if (action) next = ProgressReview.resolve(next, issue, value);
          else {
            const manga = next.mangas.find(m => m.id === issue.manga.id);
            if (issue.limit) manga.reviewLimit = issue.limit;
            else delete manga.reviewLimit;
          }
        }
        const backup = await BackupImport.saveVerified(snapshot, next, true);
        dialog.close();
        this.refresh();
        manager.showNotification(text('Progresso revisado. XP preservado.', 'Progress reviewed. XP preserved.'));
        manager.downloadFile(backup.file, 'MangaTrackerBKUP_' + manager.getExportTimestamp(true) + '_pre-review.json', 'application/json');
      } catch (err) {
        console.error(err);
        el('reviewError').textContent = err.message === 'stale'
          ? text('A biblioteca mudou. Feche e reabra a revisão.', 'Library changed. Close and reopen the review.')
          : text('Não foi possível salvar. Confira o armazenamento.', 'Could not save. Check storage.');
      } finally {
        busy = cancel.disabled = false;
        save.disabled = false;
      }
    };
  }
};
