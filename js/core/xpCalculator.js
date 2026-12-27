/**
 * xpCalculator.js — Motor Unificado de Cálculo de XP e Estatísticas Temporais
 * 
 * Regra de XP Híbrido:
 * - Leitura na semana corrente (Segunda a Domingo): +8 XP por capítulo
 * - Leituras de semanas anteriores decaem suavemente:
 *     - Semana passada (W-1): +7 XP
 *     - 2 semanas atrás (W-2): +6 XP
 *     - 3 semanas atrás (W-3): +5 XP
 *     - 4 semanas atrás (W-4): +4 XP
 *     - Antigas (> 4 semanas): +3 XP permanentes (piso estável)
 * - Bônus permanente de biblioteca:
 *     - Cada mangá com status "lido": +2 XP
 *     - Cada mangá com status "vou ler": +1 XP
 */

var XpCalculator = {
  formulaVersion: 1,
  rates: [8, 7, 6, 5, 4, 3],
  libraryRates: [2, 1],
  /**
   * Obtém a segunda-feira correspondente à data informada (Início da semana)
   */
  getMondayOfWeek(date) {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - (day === 0 ? 6 : day - 1);
    return new Date(d.getFullYear(), d.getMonth(), diff, 0, 0, 0, 0);
  },

  toLocalDateKey(date) {
    const pad = value => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  },

  // Keep recorded reads even when older compaction stored only unique labels.
  chapterLabels(item) {
    const labels = Array.isArray(item.chapters) && item.chapters.length
      ? item.chapters : [item.firstChapter, item.lastChapter ?? item.chapter];
    return [...new Set(labels.filter(c => typeof c === 'number' || typeof c === 'string')
      .map(c => String(c).trim()).filter(Boolean))];
  },

  getChapterCount(item) {
    if (!item) return 0;
    const labels = this.chapterLabels(item);
    for (const raw of [item.chaptersCount, item.chapters, item.capitulos]) {
      if (typeof raw !== 'string' && typeof raw !== 'number') continue;
      const n = Number(raw);
      if (Number.isSafeInteger(n) && n > 0) return Math.max(n, labels.length);
    }
    if (item.isBatch === true && String(item.firstChapter ?? '').trim() && String(item.lastChapter ?? '').trim()) {
      const first = Number(item.firstChapter), last = Number(item.lastChapter);
      if (Number.isSafeInteger(first) && first >= 0 && Number.isSafeInteger(last) && last >= first)
        return Math.max(labels.length, last - first + 1);
    }
    return Math.max(1, labels.length, Array.isArray(item.chapters) ? item.chapters.length : 0);
  },

  normalizeEntry(item) {
    if (typeof item.isBatch === 'string') item.isBatch = item.isBatch === 'true';
    const chaptersCount = this.getChapterCount(item);
    const timestamp = this.getReadTimestamp(item);
    if (Number.isFinite(timestamp)) {
      if (!Number.isFinite(new Date(item.readAt || NaN).getTime())) item.readAt = new Date(timestamp).toISOString();
      if (!Number.isFinite(new Date(item.endedAt || NaN).getTime())) item.endedAt = new Date(timestamp).toISOString();
    }
    if (!item.isBatch) item.chapters = this.chapterLabels(item);
    item.chaptersCount = chaptersCount;
    return item;
  },

  sameReadingDay(a, b) {
    const left = this.getReadTimestamp(a), right = this.getReadTimestamp(b);
    return Number.isFinite(left) && Number.isFinite(right) && left <= Date.now() && right <= Date.now()
      && this.toLocalDateKey(new Date(left)) === this.toLocalDateKey(new Date(right));
  },

  // Retain daily counts only when automatic pruning removes detailed sessions.
  limitHistory(data, limit) {
    if (!Number.isSafeInteger(limit) || limit < 1 || data.history.length <= limit) return;
    const days = new Map();
    // Preserve explicitly classified bookmarks with their manga, outside the session quota.
    let sessions = 0;
    const removed = [];
    data.history = data.history.filter(row => {
      if (row.origin === 'checkpoint' || ++sessions <= limit) return true;
      removed.push(row);
      return false;
    });
    if (!removed.length) return;
    for (const item of [...(data.xpArchive || []), ...removed]) {
      const time = this.getReadTimestamp(item);
      if (!Number.isFinite(time) || time > Date.now()) continue;
      const day = this.toLocalDateKey(new Date(time));
      const count = days.get(day)?.chaptersCount || 0;
      days.set(day, { readAt: new Date(time).toISOString(), chaptersCount: count + this.getChapterCount(item) });
    }
    data.xpArchive = [...days.values()];
  },

  scoringHistory(data) {
    const readings = (data.history || []).filter(row => row.origin !== 'checkpoint');
    return data.xpArchive?.length ? [...readings, ...data.xpArchive] : readings;
  },

  checkpointCount(data) {
    return (data.history || []).reduce((sum, row) => row.origin === 'checkpoint'
      ? sum + this.getChapterCount(row) : sum, 0);
  },

  getReadTimestamp(item) {
    if (!item) return NaN;
    const candidates = [item.endedAt, item.readAt, item.date, item.data, item.timestamp];
    for (const value of candidates) {
      if (!value) continue;
      const timestamp = new Date(value).getTime();
      if (Number.isFinite(timestamp)) return timestamp;
    }
    return NaN;
  },

  /**
   * Calcula o XP total, XP semanal e detalhamento de faixas de capítulos
   */
  calculateReaderScore(history = [], mangas = []) {
    const now = new Date();
    const monday0 = this.getMondayOfWeek(now);
    const getMondayOffset = weeks => {
      const monday = new Date(monday0);
      monday.setDate(monday.getDate() - weeks * 7);
      return monday;
    };
    const monday1 = getMondayOffset(1);
    const monday2 = getMondayOffset(2);
    const monday3 = getMondayOffset(3);
    const monday4 = getMondayOffset(4);

    let c0 = 0, c1 = 0, c2 = 0, c3 = 0, c4 = 0, cOther = 0;

    (history || []).forEach(item => {
      if (item.origin === 'checkpoint') return;
      const readTime = this.getReadTimestamp(item);
      if (!Number.isFinite(readTime) || readTime > now.getTime()) return;
      const chCount = this.getChapterCount(item);

      if (readTime >= monday0.getTime()) {
        c0 += chCount;
      } else if (readTime >= monday1.getTime()) {
        c1 += chCount;
      } else if (readTime >= monday2.getTime()) {
        c2 += chCount;
      } else if (readTime >= monday3.getTime()) {
        c3 += chCount;
      } else if (readTime >= monday4.getTime()) {
        c4 += chCount;
      } else {
        cOther += chCount;
      }
    });

    const bands = [c0, c1, c2, c3, c4, cOther].map((count, i) =>
      ({ count, rate: this.rates[i], xp: count * this.rates[i] }));
    const readXP = bands.reduce((sum, band) => sum + band.xp, 0);

    let lidoCount = 0;
    let vouLerCount = 0;
    (mangas || []).forEach(m => {
      if (!m) return;
      if (m.status === 'lido') lidoCount++;
      if (m.status === 'vou ler') vouLerCount++;
    });

    const bonuses = [lidoCount, vouLerCount].map((count, i) =>
      ({ count, rate: this.libraryRates[i], xp: count * this.libraryRates[i] }));
    const libraryXP = bonuses.reduce((sum, bonus) => sum + bonus.xp, 0);

    return {
      totalXP: readXP + libraryXP,
      weeklyXP: bands[0].xp, bands, bonuses,
      readXP,
      libraryXP,
      c0, c1, c2, c3, c4, cOther,
      lidoCount,
      vouLerCount
    };
  },

  /**
   * Alias de compatibilidade
   */
  calculateTotalXP(mangas = [], history = []) {
    return this.calculateReaderScore(history, mangas);
  },

  /**
   * Agrupa leituras por semana calendário (Segunda a Domingo) com contagens diárias
   */
  getWeeksData(history = []) {
    const weeksData = {};

    const nowTime = Date.now();
    (history || []).forEach(item => {
      if (item.origin === 'checkpoint') return;
      const timestamp = this.getReadTimestamp(item);
      if (!Number.isFinite(timestamp) || timestamp > nowTime) return;
      const date = new Date(timestamp);
      const chCount = this.getChapterCount(item);

      const day = date.getDay();
      const monday = this.getMondayOfWeek(date);
      const weekKey = monday.getTime();

      if (!weeksData[weekKey]) {
        const sunday = new Date(monday);
        sunday.setDate(monday.getDate() + 6);
        sunday.setHours(23, 59, 59, 999);

        weeksData[weekKey] = {
          start: monday,
          end: sunday,
          count: 0,
          days: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 0: 0 } // 1=Seg, ..., 0=Dom
        };
      }
      weeksData[weekKey].days[day] += chCount;
      weeksData[weekKey].count += chCount;
    });

    return weeksData;
  },

  /**
   * Retorna todas as semanas contínuas (Segunda a Domingo) da primeira leitura até a data atual,
   * incluindo semanas sem leituras (count: 0) em ordem decrescente (da mais recente para a mais antiga).
   */
  getContinuousWeeks(history = []) {
    if (!history || history.length === 0) return [];

    const existingWeeks = this.getWeeksData(history);
    let earliestTime = Infinity;
    const nowTime = Date.now();
    history.forEach(item => {
      if (item.origin === 'checkpoint') return;
      const time = this.getReadTimestamp(item);
      if (Number.isFinite(time) && time <= nowTime && time < earliestTime) earliestTime = time;
    });
    if (!Number.isFinite(earliestTime)) return [];
    const now = new Date();
    const firstMonday = this.getMondayOfWeek(new Date(earliestTime));
    const currentMonday = this.getMondayOfWeek(now);

    const firstCalendarDay = Date.UTC(firstMonday.getFullYear(), firstMonday.getMonth(), firstMonday.getDate());
    const currentCalendarDay = Date.UTC(currentMonday.getFullYear(), currentMonday.getMonth(), currentMonday.getDate());
    const weeksDiff = Math.max(0, Math.round((currentCalendarDay - firstCalendarDay) / (7 * 24 * 60 * 60 * 1000)));
    const continuousWeeks = [];

    for (let i = 0; i <= weeksDiff; i++) {
      const monday = new Date(currentMonday);
      monday.setDate(monday.getDate() - i * 7);
      const weekKey = monday.getTime();

      if (existingWeeks[weekKey]) {
        continuousWeeks.push(existingWeeks[weekKey]);
      } else {
        const sunday = new Date(monday);
        sunday.setDate(monday.getDate() + 6);
        sunday.setHours(23, 59, 59, 999);

        continuousWeeks.push({
          start: monday,
          end: sunday,
          count: 0,
          days: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 0: 0 }
        });
      }
    }

    return continuousWeeks;
  },

  /**
   * Extrai contagens de leitura rápidas (Hoje, Esta semana, Semana passada, Total) e tempo total lendo
   */
  getReadingCounts(history = []) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfThisWeek = this.getMondayOfWeek(now).getTime();
    const lastWeekDate = new Date(startOfThisWeek);
    lastWeekDate.setDate(lastWeekDate.getDate() - 7);
    const startOfLastWeek = lastWeekDate.getTime();
    const endOfLastWeek = startOfThisWeek - 1;

    let todayCount = 0;
    let weekCount = 0;
    let lastWeekCount = 0;
    let totalChaptersCount = 0;
    let totalReadingMinutes = 0;

    (history || []).forEach(item => {
      if (item.origin === 'checkpoint') return;
      const readAt = this.getReadTimestamp(item);
      if (!Number.isFinite(readAt) || readAt > now.getTime()) return;
      const chCount = this.getChapterCount(item);
      const dur = parseInt(item.durationMinutes, 10) || 0;

      totalChaptersCount += chCount;
      totalReadingMinutes += dur;

      if (readAt >= today) todayCount += chCount;
      if (readAt >= startOfThisWeek) weekCount += chCount;
      if (readAt >= startOfLastWeek && readAt <= endOfLastWeek) lastWeekCount += chCount;
    });

    return {
      todayCount,
      weekCount,
      lastWeekCount,
      totalCount: totalChaptersCount,
      totalReadingMinutes
    };
  },

  /**
   * Ponto único e consolidado para TODAS as estatísticas e métricas globais da extensão.
   * Usado por: Popup, Header Hero HUD, Aba de Estatísticas, Gerador de Cards e Ranking.
   */
  getGlobalStats(history = [], mangas = [], sites = []) {
    const validHistory = Array.isArray(history) ? history : [];
    const validMangas = Array.isArray(mangas) ? mangas : [];
    const validSites = Array.isArray(sites) ? sites : [];

    const counts = this.getReadingCounts(validHistory);
    const score = this.calculateReaderScore(validHistory, validMangas);
    const rank = typeof RankManager !== 'undefined' ? RankManager.getRank(score.totalXP) : { patente: 'Novato', icon: '01_novato.png', nextRank: null, progress: 0 };

    return {
      totalMangas: validMangas.length,
      totalSites: validSites.length,
      totalReadings: counts.totalCount,
      totalSessions: validHistory.length,
      readsToday: counts.todayCount,
      readsThisWeek: counts.weekCount,
      readsLastWeek: counts.lastWeekCount,
      totalReadingMinutes: counts.totalReadingMinutes,
      totalXP: score.totalXP,
      weeklyXP: score.weeklyXP, bands: score.bands, bonuses: score.bonuses,
      readXP: score.readXP,
      libraryXP: score.libraryXP,
      c0: score.c0,
      c1: score.c1,
      c2: score.c2,
      c3: score.c3,
      c4: score.c4,
      cOther: score.cOther,
      lidoCount: score.lidoCount,
      vouLerCount: score.vouLerCount,
      rank: rank
    };
  }
};

if (typeof window !== 'undefined') {
  window.XpCalculator = XpCalculator;
}
