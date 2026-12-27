// Review evidence without creating readings, reassigning sessions or changing XP.
const ProgressReview = {
  chapter(value) {
    const raw = String(value ?? '').trim().replace(',', '.');
    return /^\d+(?:\.\d+)?$/.test(raw) && SiteAdapters.isValidChapter(raw) ? Number(raw) : 0;
  },

  scan(data) {
    const index = SiteAdapters.seriesIndex(data.mangas);
    const byTitle = new Map(data.mangas.map(m => [m.title.trim().toLowerCase(), m]));
    const states = new Map(data.mangas.map(m => [m, {
      manga: m, current: this.chapter(m.lastChapterRead), labels: new Map(), links: new Map(),
      conflicts: new Set(), possible: new Set(), through: 0
    }]));
    const remember = (map, chapter, evidence) => {
      if (chapter && (!map.has(chapter) || map.get(chapter).time < evidence.time)) map.set(chapter, evidence);
    };
    for (const row of data.history) {
      if (row.origin === 'checkpoint') continue;
      const time = XpCalculator.getReadTimestamp(row);
      if (!Number.isFinite(time) || time > Date.now()) continue;
      const claimed = index.ids.get(String(row.mangaId)) || byTitle.get(String(row.title).trim().toLowerCase());
      const state = states.get(claimed);
      const owner = index.owners.get(SiteAdapters.seriesKey(row.url));
      const tail = owner && new URL(row.url).pathname.match(/\/(\d+(?:[.,]\d+)?)\/?$/);
      const linked = owner && SiteAdapters.isSafeUrl(row.url) && this.chapter(SiteAdapters.extractChapter(row.url) || tail?.[1]);
      if (linked) remember(states.get(owner).links, linked, { time, url: row.url, source: row.title });
      if (!state) continue;
      const mixed = owner && owner !== claimed;
      if (!mixed && !this.chapter(state.manga.lastChapterRead) && time > (state.fallbackTime || 0)) {
        const last = this.chapter(row.lastChapter ?? row.chapter);
        if (last) {
          state.current = last;
          state.fallbackTime = time;
        }
      }
      state.through = Math.max(state.through, time);
      if (mixed) state.conflicts.add(owner.title);
      const evidence = { time, mixed: Boolean(mixed) };
      const numbers = new Set(XpCalculator.chapterLabels(row).map(label => this.chapter(label)));
      // In mixed sessions, flag the contiguous run around the foreign link separately.
      const foreign = new Set();
      if (mixed && linked && numbers.has(linked)) {
        foreign.add(linked);
        for (const step of [-1, 1]) {
          for (let c = linked + step; numbers.has(c); c += step) foreign.add(c);
        }
        for (const c of foreign) states.get(owner).possible.add(c);
      }
      for (const c of numbers) if (!foreign.has(c)) remember(state.labels, c, evidence);
      const first = this.chapter(row.firstChapter), last = this.chapter(row.lastChapter);
      if (!mixed && row.isBatch && Number.isInteger(first) && first && Number.isInteger(last) &&
          last >= first && XpCalculator.getChapterCount(row) === last - first + 1) {
        for (let c = first; c <= last; c++) remember(state.labels, c, evidence);
      }
    }
    const issues = [];
    for (const state of states.values()) {
      const { current, manga, labels, links, conflicts } = state;
      const sorted = [...labels.keys()].sort((a, b) => a - b);
      const limit = this.chapter(manga.reviewLimit);
      const within = c => !limit || c <= limit;
      const outside = [...new Set([...sorted, ...links.keys(), current])].filter(c => !within(c)).sort((a,b) => a-b);
      const higher = sorted.filter(c => c > current && within(c));
      const linked = [...links.keys()].filter(c => c > current && within(c)).sort((a, b) => b - a);
      const supported = higher.filter(c => labels.has(c - 1) || (within(c + 1) && labels.has(c + 1)) || links.has(c));
      const isolated = higher.filter(c => !labels.has(c - 1) && (!within(c + 1) || !labels.has(c + 1)) && !links.has(c));
      const candidate = Math.max(supported.at(-1) || 0, linked[0] || 0);
      const points = [...new Set([...sorted.filter(c => c <= Math.max(candidate, current)), ...links.keys(), ...state.possible, current])].filter(c => c > 0 && within(c) && Number.isInteger(c)).sort((a,b) => a-b);
      // Retrospective confirmations are undated. They must never generate XP for today.
      const confirmed = this.rangeChapters(manga.confirmedGaps);
      const dismissed = this.rangeChapters(manga.dismissedGaps);
      const gaps = [];
      for (let i = 1; i < points.length; i++) {
        const from = points[i - 1] + 1, to = points[i] - 1;
        let start = from;
        for (let c = from; c <= to + 1; c++) {
          if (c <= to && !confirmed.has(c) && !dismissed.has(c)) continue;
          if (start < c) gaps.push(start === c - 1 ? String(start) : start + '–' + (c - 1));
          start = c + 1;
        }
      }
      if (!outside.length && !candidate && !isolated.length && !gaps.length && !conflicts.size) continue;
      const issue = { ...state, limit, outside, gaps, candidate, isolated, conflicts: [...conflicts], linked };
      issue.signature = this.signature(issue, current);
      issue.reviewed = manga.progressReview?.signature === issue.signature;
      issues.push(issue);
    }
    return issues.sort((a,b) => Number(a.reviewed) - Number(b.reviewed) ||
      Number(!a.candidate) - Number(!b.candidate) || (b.candidate - b.current) - (a.candidate - a.current));
  },

  rangeChapters(ranges) {
    const confirmed = new Set();
    for (const range of String(ranges || '').split(',')) {
      const [first, last = first] = range.split('–').map(Number);
      if (!Number.isInteger(first) || !Number.isInteger(last) || first < 1 || last > 5000) continue;
      for (let n = first; n <= last; n++) confirmed.add(n);
    }
    return confirmed;
  },

  confirmGaps(data, issue, selected) {
    if (selected.some(gap => !issue.gaps.includes(gap))) throw new Error('gap');
    const next = structuredClone(data);
    const manga = next.mangas.find(m => m.id === issue.manga.id);
    if (!manga || !manga.id) throw new Error('chapter');
    if (!manga.lastChapterRead && issue.fallbackTime) manga.lastChapterRead = String(issue.current);
    manga.confirmedGaps = [manga.confirmedGaps, ...selected].filter(Boolean).join(',');
    return next;
  },

  signature(issue, chapter) {
    return JSON.stringify([chapter, issue.limit, issue.through, [...issue.labels.keys()].sort((a,b) => a-b),
      [...issue.links.keys()].sort((a,b) => a-b), issue.conflicts.slice().sort(), [...issue.possible].sort()]);
  },

  resolve(data, issue, value) {
    const next = structuredClone(data);
    const manga = next.mangas.find(m => m.id === issue.manga.id);
    const chapter = this.chapter(value);
    if (!manga || (!chapter && (issue.current || value !== 0)) || !manga.id) throw new Error('chapter');
    if (issue.limit && chapter > issue.limit && chapter !== issue.current) throw new Error('limit');
    if (issue.limit) manga.reviewLimit = issue.limit;
    else delete manga.reviewLimit;
    if (chapter !== issue.current || (!manga.lastChapterRead && issue.fallbackTime)) {
      const link = issue.links.get(chapter);
      const evidence = link || issue.labels.get(chapter);
      manga.lastChapterRead = String(chapter);
      manga.lastChapterUrl = link?.url || null;
      if (evidence) manga.lastReadAt = new Date(evidence.time).toISOString();
    }
    // Dismissing an alert is not evidence of reading. Remember it separately
    // so adding a new chapter does not reopen previously reviewed gaps.
    if (issue.gaps.length) {
      const confirmed = new Set(String(manga.confirmedGaps || '').split(','));
      const ignored = issue.gaps.filter(gap => !confirmed.has(gap));
      if (ignored.length) manga.dismissedGaps = [manga.dismissedGaps, ...ignored].filter(Boolean).join(',');
    }
    manga.progressReview = {
      chapter: String(manga.lastChapterRead ?? ''), through: issue.through, signature: this.signature(issue, chapter)
    };
    return next;
  }
};
