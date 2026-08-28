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

const XpCalculator = {
  /**
   * Obtém a segunda-feira correspondente à data informada (Início da semana)
   */
  getMondayOfWeek(date) {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - (day === 0 ? 6 : day - 1);
    return new Date(d.getFullYear(), d.getMonth(), diff, 0, 0, 0, 0);
  },

  /**
   * Calcula o XP total, XP semanal e detalhamento de faixas de capítulos
   */
  calculateReaderScore(history = [], mangas = []) {
    const now = new Date();
    const monday0 = this.getMondayOfWeek(now);
    const monday1 = new Date(monday0.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monday2 = new Date(monday0.getTime() - 14 * 24 * 60 * 60 * 1000);
    const monday3 = new Date(monday0.getTime() - 21 * 24 * 60 * 60 * 1000);
    const monday4 = new Date(monday0.getTime() - 28 * 24 * 60 * 60 * 1000);

    let c0 = 0, c1 = 0, c2 = 0, c3 = 0, c4 = 0, cOther = 0;

    (history || []).forEach(item => {
      if (!item || !item.readAt) return;
      const readTime = new Date(item.endedAt || item.readAt).getTime();
      if (isNaN(readTime)) return;
      const chCount = parseInt(item.chaptersCount, 10) || 1;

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

    const readXP = (c0 * 8) + (c1 * 7) + (c2 * 6) + (c3 * 5) + (c4 * 4) + (cOther * 3);

    let lidoCount = 0;
    let vouLerCount = 0;
    (mangas || []).forEach(m => {
      if (!m) return;
      if (m.status === 'lido') lidoCount++;
      if (m.status === 'vou ler') vouLerCount++;
    });

    const libraryXP = (lidoCount * 2) + (vouLerCount * 1);

    return {
      totalXP: readXP + libraryXP,
      weeklyXP: c0 * 8,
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

    (history || []).forEach(item => {
      if (!item || !item.readAt) return;
      const date = new Date(item.endedAt || item.readAt);
      if (isNaN(date.getTime())) return;
      const chCount = parseInt(item.chaptersCount, 10) || 1;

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
    const validHistoryTimes = history
      .map(item => item && (item.endedAt || item.readAt) ? new Date(item.endedAt || item.readAt).getTime() : NaN)
      .filter(t => !isNaN(t));

    if (validHistoryTimes.length === 0) return [];

    const earliestTime = Math.min(...validHistoryTimes);
    const now = new Date();
    const firstMonday = this.getMondayOfWeek(new Date(earliestTime));
    const currentMonday = this.getMondayOfWeek(now);

    const weeksDiff = Math.max(0, Math.round((currentMonday.getTime() - firstMonday.getTime()) / (7 * 24 * 60 * 60 * 1000)));
    const continuousWeeks = [];

    for (let i = 0; i <= weeksDiff; i++) {
      const monday = new Date(currentMonday.getTime() - (i * 7 * 24 * 60 * 60 * 1000));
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
    const startOfLastWeek = startOfThisWeek - (7 * 24 * 60 * 60 * 1000);
    const endOfLastWeek = startOfThisWeek - 1;

    let todayCount = 0;
    let weekCount = 0;
    let lastWeekCount = 0;
    let totalChaptersCount = 0;
    let totalReadingMinutes = 0;

    (history || []).forEach(item => {
      if (!item || !item.readAt) return;
      const readAt = new Date(item.endedAt || item.readAt).getTime();
      if (isNaN(readAt)) return;
      const chCount = parseInt(item.chaptersCount, 10) || 1;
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
      weeklyXP: score.weeklyXP,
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
