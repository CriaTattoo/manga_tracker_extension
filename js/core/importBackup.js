// Import plans are detached from live storage until the reader confirms.
const BackupImport = {
  async snapshot() {
    const { mangaData, readerNickname } = await chrome.storage.local.get(['mangaData', 'readerNickname']);
    const data = structuredClone(mangaData || StorageManager.getData());
    data.settings = { ...data.settings, nickname: readerNickname || data.settings?.nickname || '' };
    return data;
  },

  async plan(parsed, recovery = false) {
    const current = await this.snapshot();
    const incoming = parsed.data;
    const hasReadings = incoming.history.length || incoming.xpArchive?.length;
    const canReplace = parsed.full && (recovery || Boolean(incoming.mangas.length || hasReadings));
    const replace = structuredClone(incoming);
    StorageManager.addNativeSites(replace);
    const merged = StorageManager.prepareImportedData(this.merge(current, incoming));
    const index = SiteAdapters.seriesIndex(merged.mangas);
    const conflicts = [];
    for (const row of incoming.history) {
      const owner = SiteAdapters.conflictingOwner(row, index);
      if (owner) conflicts.push({ title: row.title, linkedTitle: owner.title });
    }
    return { current, incoming, merged, replace, canReplace, recovery, conflicts };
  },

  // Recognize a compacted session only when its entire span, count and labels agree.
  coveredSessions(skipped, groups, details, covered) {
    const time = row => XpCalculator.getReadTimestamp(row);
    const start = row => Date.parse(row.readAt) || time(row);
    const key = row => String(row.mangaId || row.title || '');
    const indexed = new Map();
    for (const row of details) {
      if (!key(row) || row.isBatch) continue;
      if (!indexed.has(key(row))) indexed.set(key(row), []);
      indexed.get(key(row)).push(row);
    }
    const offsets = new Map();
    for (const rows of indexed.values()) {
      rows.sort((a, b) => start(a) - start(b));
      rows.forEach((row, i) => offsets.set(JSON.stringify([key(row), start(row)]), i));
    }
    for (const group of groups) {
      if (group.isBatch || time(group) <= start(group)) continue;
      const rows = indexed.get(key(group));
      const index = offsets.get(JSON.stringify([key(group), start(group)]));
      if (index === undefined || time(rows[index]) >= time(group)) continue;
      const parts = [];
      for (let i = index; i < rows.length && time(rows[i]) <= time(group); i++) {
        parts.push(rows[i]);
        if (time(rows[i]) === time(group)) break;
      }
      if (time(parts.at(-1)) !== time(group)) continue;
      const count = parts.reduce((n, row) => n + XpCalculator.getChapterCount(row), 0);
      if (count !== XpCalculator.getChapterCount(group)) continue;
      const labels = new Set(parts.flatMap(row => XpCalculator.chapterLabels(row)));
      const grouped = XpCalculator.chapterLabels(group);
      if (labels.size !== grouped.length || !grouped.every(ch => labels.has(ch))) continue;
      if (covered === 'details') parts.forEach(row => skipped.add(row));
      else skipped.add(group);
    }
  },

  merge(current, incoming) {
    const out = structuredClone(current);
    const source = structuredClone(incoming);
    const title = name => (SiteAdapters.cleanTitle(String(name)) || String(name)).trim().toLowerCase();
    const origin = url => {
      try { return new URL(url).origin; } catch { return String(url).trim().toLowerCase(); }
    };
    const reserveId = (row, used) => {
      if (!row.id || used.has(String(row.id))) row.id = crypto.randomUUID();
      used.add(String(row.id));
    };
    const byOrigin = new Map(out.sites.map(s => [origin(s.url), s]));
    const siteIds = new Set(out.sites.map(s => String(s.id)));
    const siteMap = new Map();
    for (const site of source.sites) {
      const key = origin(site.url);
      const oldId = site.id;
      if (!byOrigin.has(key)) {
        reserveId(site, siteIds);
        out.sites.push(site);
        byOrigin.set(key, site);
      }
      if (oldId != null) siteMap.set(String(oldId), byOrigin.get(key).id);
    }
    const remapSite = row => { row.siteId = siteMap.get(String(row.siteId)) ?? row.siteId; };
    const byTitle = new Map(out.mangas.map(m => [title(m.title), m]));
    const mangaIds = new Set(out.mangas.map(m => String(m.id)));
    const mangaMap = new Map();
    const channels = m => m.sites?.length ? m.sites : m.url ? [{ siteId: m.siteId, url: m.url, isPrimary: true }] : [];
    for (const manga of source.mangas) {
      const oldId = manga.id;
      manga.sites = channels(manga);
      remapSite(manga);
      manga.sites.forEach(remapSite);
      const key = title(manga.title);
      const local = byTitle.get(key);
      if (!local) {
        reserveId(manga, mangaIds);
        byTitle.set(key, manga);
        out.mangas.push(manga);
      } else {
        if (!local.reviewLimit && manga.reviewLimit) local.reviewLimit = manga.reviewLimit;
        local.sites = channels(local);
        for (const channel of manga.sites) {
          if (!local.sites.some(c => c.url === channel.url || (c.siteId && c.siteId === channel.siteId)))
            local.sites.push({ ...channel, isPrimary: !local.sites.length });
        }
        if (Date.parse(manga.lastReadAt) > (Date.parse(local.lastReadAt) || 0)) {
          for (const k of ['lastChapterRead', 'lastChapterUrl', 'lastReadAt'])
            if (manga[k] != null) local[k] = manga[k];
        }
      }
      if (oldId != null) mangaMap.set(String(oldId), byTitle.get(key));
    }

    const time = row => XpCalculator.getReadTimestamp(row);
    const identity = row => JSON.stringify([String(row.mangaId ?? ''), row.mangaId ? '' : row.title,
      new Date(row.readAt || time(row)).getTime(), String(row.firstChapter ?? row.chapter ?? '')]);
    for (const row of out.history) {
      if (!mangaIds.has(String(row.mangaId)) && row.title && byTitle.has(title(row.title)))
        row.mangaId = byTitle.get(title(row.title)).id;
    }
    for (const row of source.history) {
      const manga = mangaMap.get(String(row.mangaId)) || (row.title && byTitle.get(title(row.title)));
      if (manga) { row.mangaId = manga.id; row.title = manga.title; }
      remapSite(row);
    }
    const skipped = new Set();
    this.coveredSessions(skipped, out.history, source.history, 'details');
    this.coveredSessions(skipped, source.history, out.history, 'groups');
    const sessions = new Map(out.history.map((row, i) => [identity(row), i]));
    const used = new Set(out.history.map(row => String(row.id)));
    for (const row of source.history) {
      if (skipped.has(row)) continue;
      const key = identity(row);
      const index = sessions.get(key);
      if (index === undefined) {
        reserveId(row, used);
        sessions.set(key, out.history.length);
        out.history.push(row);
      } else {
        // Two snapshots of the same session are not two separate reads.
        const local = out.history[index];
        const newer = time(row) > time(local) ? row : local;
        const count = Math.max(XpCalculator.getChapterCount(local), XpCalculator.getChapterCount(row));
        const labels = [...new Set([...XpCalculator.chapterLabels(local), ...XpCalculator.chapterLabels(row)])];
        out.history[index] = { ...newer, id: local.id, chaptersCount: Math.max(count, labels.length) };
        const decision = Number(row.originAt || 0) > Number(local.originAt || 0) ? row : local;
        const origin = decision.origin || row.origin || local.origin;
        if (origin) Object.assign(out.history[index], { origin, originAt: decision.originAt || 0 });
        if (!newer.isBatch) out.history[index].chapters = labels;
      }
    }
    out.history.sort((a, b) => time(b) - time(a));
    const progress = new Map(out.mangas.map(m => [String(m.id), m]));
    for (const row of out.history) {
      const manga = progress.get(String(row.mangaId));
      if (!manga || time(row) <= (Date.parse(manga.lastReadAt) || 0)) continue;
      if (manga.progressReview && time(row) <= manga.progressReview.through) continue;
      manga.lastReadAt = row.endedAt || row.readAt;
      manga.lastChapterRead = row.lastChapter ?? row.chapter ?? manga.lastChapterRead;
      if (row.url && !row.url.includes('manual-reading.invalid')) manga.lastChapterUrl = row.url;
    }

    // Daily archives have no session IDs. Count only the balance not covered by details.
    const daily = rows => {
      const totals = new Map();
      for (const row of rows) {
        const day = XpCalculator.toLocalDateKey(new Date(time(row)));
        totals.set(day, (totals.get(day) || 0) + XpCalculator.getChapterCount(row));
      }
      return totals;
    };
    if (current.xpArchive?.length || incoming.xpArchive?.length) {
      const left = daily([...current.history, ...(current.xpArchive || [])]);
      const right = daily([...incoming.history, ...(incoming.xpArchive || [])]);
      const detailed = daily(out.history);
      const archived = new Map();
      for (const row of [...(current.xpArchive || []), ...(incoming.xpArchive || [])]) {
        const day = XpCalculator.toLocalDateKey(new Date(time(row)));
        const balance = Math.max(left.get(day) || 0, right.get(day) || 0) - (detailed.get(day) || 0);
        if (balance > 0) archived.set(day, { readAt: row.readAt, chaptersCount: balance });
      }
      out.xpArchive = [...archived.values()];
    }
    out.settings.nickname ||= source.settings.nickname || '';
    StorageManager.addNativeSites(out);
    return out;
  },

  async apply(plan, mode) {
    if (mode !== 'merge' && !(mode === 'replace' && plan.canReplace)) throw new Error('mode');
    const data = mode === 'merge' ? plan.merged : plan.replace;
    return this.saveVerified(plan.current, data);
  },

  async saveVerified(current, data, review = false) {
    // Chrome may return dictionary keys in a different order after a round trip.
    const fingerprint = value => JSON.stringify(value, (_, v) =>
      v && typeof v === 'object' && !Array.isArray(v)
        ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
    const ensureFresh = async () => {
      if (fingerprint(await this.snapshot()) !== fingerprint(current)) throw new Error('stale');
    };
    await ensureFresh();
    const file = StorageManager.exportData(current);
    const backup = { createdAt: new Date().toISOString(), data: current };
    // A failed restore must not overwrite the previous recovery point.
    const key = review ? 'pendingReviewBackup' : 'pendingImportBackup';
    await chrome.storage.local.set({ [key]: backup });
    try {
      const saved = (await chrome.storage.local.get(key))[key];
      if (fingerprint(saved) !== fingerprint(backup)) throw new Error('backup');
      await ensureFresh();
      await chrome.storage.local.set({
        ...(review ? { preReviewBackup: backup } : { preImportBackup: backup, fileHandle: true, readerNickname: data.settings.nickname || '' }),
        mangaData: data
      });
    } finally {
      await chrome.storage.local.remove(key).catch(console.warn);
    }
    StorageManager.data = data;
    if (!review) {
      StorageManager.fileHandle = true;
      chrome.runtime?.sendMessage({ action: 'restoreSites' }).catch(console.warn);
    }
    return { ...backup, file };
  }
};
