/**
 * rankingSync.js — Módulo de Sincronização do Manga Tracker com o Ranking Comunitário Supabase
 * Versão: 6.0.0
 */

const RankingSync = {
  SUPABASE_URL: 'https://ffqmuppshxxgngrtkfdj.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmcW11cHBzaHh4Z25ncnRrZmRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAzMjA0OTIsImV4cCI6MjA5NTg5NjQ5Mn0.EphDFbsodpy8juLxOoFF6NBcTT8LdcLpbGdWx3Jgjhk',
  RANKING_SITE_URL: 'https://criatattoo.com.br/manga_tracker', // URL oficial do site de ranking

  /**
   * Sanitiza o nickname para uso seguro na Tag ID
   */
  sanitizeNick(nick) {
    if (!nick) return 'Reader';
    return nick.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 16) || 'Reader';
  },

  /**
   * Gera um código hexadecimal aleatório de 4 caracteres
   */
  generateRandomHex(length = 4) {
    const chars = '0123456789ABCDEF';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  },

  /**
   * Obtém a Tag ID do usuário salva ou gera uma nova se ainda não existir
   */
  async getTagId(currentNick = 'Reader') {
    return new Promise((resolve) => {
      chrome.storage.local.get(['readerTagId'], (res) => {
        if (res.readerTagId && typeof res.readerTagId === 'string' && res.readerTagId.startsWith('#')) {
          resolve(res.readerTagId);
        } else {
          const cleanNick = this.sanitizeNick(currentNick);
          const newId = `#${cleanNick}-MT${this.generateRandomHex(4)}`;
          chrome.storage.local.set({ readerTagId: newId }, () => {
            resolve(newId);
          });
        }
      });
    });
  },

  /**
   * Define uma Tag ID personalizada (ex: após formatar o PC ou restaurar ID prévio)
   */
  async setTagId(customId) {
    return new Promise((resolve, reject) => {
      if (!customId || typeof customId !== 'string') {
        return reject(new Error('ID inválido.'));
      }
      let cleaned = customId.trim();
      if (!cleaned.startsWith('#')) {
        cleaned = '#' + cleaned;
      }
      if (cleaned.length < 5) {
        return reject(new Error('O ID precisa ter pelo menos 5 caracteres.'));
      }

      chrome.storage.local.set({ readerTagId: cleaned }, () => {
        resolve(cleaned);
      });
    });
  },

  /**
   * Força a geração de um novo ID aleatório
   */
  async generateNewTagId(currentNick = 'Reader') {
    const cleanNick = this.sanitizeNick(currentNick);
    const newId = `#${cleanNick}-MT${this.generateRandomHex(4)}`;
    return new Promise((resolve) => {
      chrome.storage.local.set({ readerTagId: newId }, () => {
        resolve(newId);
      });
    });
  },

  /**
   * Obtém as datas de início (segunda) e fim (domingo) da semana corrente
   */
  getCurrentWeekRange(refDate = new Date()) {
    const d = new Date(refDate);
    const day = d.getDay();
    const diffToMonday = d.getDate() - (day === 0 ? 6 : day - 1);
    const monday = new Date(d.getFullYear(), d.getMonth(), diffToMonday);
    monday.setHours(0, 0, 0, 0);

    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);

    return {
      semanaChave: monday.toISOString().slice(0, 10), // ex: '2026-08-17'
      semanaInicio: monday.toISOString().slice(0, 10),
      semanaFim: sunday.toISOString().slice(0, 10),
      mondayMs: monday.getTime(),
      sundayMs: sunday.getTime()
    };
  },

  /**
   * Extrai o snapshot de leituras da semana vigente a partir do histórico
   */
  extractWeeklySnapshot(history = [], mangas = []) {
    const week = this.getCurrentWeekRange();
    const daysCount = { seg: 0, ter: 0, qua: 0, qui: 0, sex: 0, sab: 0, dom: 0 };
    const mangaMap = new Map();
    let totalWeeklyCaps = 0;

    const dayKeys = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];

    (history || []).forEach(item => {
      if (!item) return;
      const readDate = new Date(item.endedAt || item.readAt || item.date || item.data || item.timestamp);
      const time = readDate.getTime();

      if (!isNaN(time) && time >= week.mondayMs && time <= week.sundayMs) {
        const caps = parseInt(item.chaptersCount || (Array.isArray(item.chapters) ? item.chapters.length : null) || item.chapters || item.capitulos || 1, 10) || 1;
        totalWeeklyCaps += caps;

        const dayIdx = readDate.getDay();
        const dayKey = dayKeys[dayIdx];
        if (daysCount[dayKey] !== undefined) {
          daysCount[dayKey] += caps;
        }

        const title = item.title || item.mangaTitle || item.mangaName || item.titulo || item.manga || 'Mangá';
        mangaMap.set(title, (mangaMap.get(title) || 0) + caps);
      }
    });

    const topMangas = Array.from(mangaMap.entries())
      .map(([title, chapters]) => ({ title, chapters }))
      .sort((a, b) => b.chapters - a.chapters)
      .slice(0, 5);

    return {
      week,
      totalWeeklyCaps,
      daysCount,
      topMangas
    };
  },

  /**
   * Envia/Sincroniza os dados da semana corrente no Supabase (UPSERT)
   */
  async uploadCurrentWeek(mangas = [], history = [], nickname = 'Reader') {
    const tagId = await this.getTagId(nickname);
    
    let totalXP = 0;
    let rankObj = { nivel: '01', patente: 'Iniciante', icon: 'trash-can-solid-full.svg' };

    if (typeof XpCalculator !== 'undefined' && typeof XpCalculator.calculateReaderScore === 'function') {
      const score = XpCalculator.calculateReaderScore(history, mangas);
      totalXP = score.totalXP || 0;
      if (typeof RankManager !== 'undefined' && typeof RankManager.getRank === 'function') {
        rankObj = RankManager.getRank(totalXP);
      }
    }

    const snapshot = this.extractWeeklySnapshot(history, mangas);
    
    let totalHistoryCaps = 0;
    const allTimeMangaMap = new Map();

    (history || []).forEach(item => {
      const caps = parseInt(item.chaptersCount || (Array.isArray(item.chapters) ? item.chapters.length : null) || item.chapters || item.capitulos || 1, 10) || 1;
      totalHistoryCaps += caps;
      const title = item.title || item.mangaTitle || item.mangaName || item.titulo || item.manga || 'Mangá';
      allTimeMangaMap.set(title, (allTimeMangaMap.get(title) || 0) + caps);
    });

    const topMangasTotal = Array.from(allTimeMangaMap.entries())
      .map(([title, chapters]) => ({ title, chapters }))
      .sort((a, b) => b.chapters - a.chapters)
      .slice(0, 5);

    const ultimasLeituras = [...(history || [])]
      .filter(item => item && (item.readAt || item.date || item.data))
      .sort((a, b) => new Date(b.readAt || b.date || b.data).getTime() - new Date(a.readAt || a.date || a.data).getTime())
      .slice(0, 10)
      .map(item => ({
        title: item.title || item.mangaTitle || item.mangaName || item.titulo || item.manga || 'Mangá',
        chapter: item.chapter || item.capitulo || '1',
        readAt: item.readAt || item.date || item.data,
        siteName: item.siteName || item.site || ''
      }));

    const payload = {
      tag_id: tagId,
      nickname: nickname || 'Reader',
      semana_chave: snapshot.week.semanaChave,
      semana_inicio: snapshot.week.semanaInicio,
      semana_fim: snapshot.week.semanaFim,
      patente_nivel: String(rankObj.nivel || '01'),
      patente_nome: rankObj.patente || 'Iniciante',
      patente_icon: rankObj.icon || 'trash-can-solid-full.svg',
      total_xp: totalXP,
      xp_semana: snapshot.totalWeeklyCaps * 8,
      capitulos_semana: snapshot.totalWeeklyCaps,
      total_capitulos: totalHistoryCaps,
      detalhamento_dias: snapshot.daysCount,
      top_mangas: snapshot.topMangas,
      top_mangas_total: topMangasTotal,
      ultimas_leituras: ultimasLeituras
    };

    // 1. Garantir mt_leitores
    await fetch(`${this.SUPABASE_URL}/rest/v1/mt_leitores`, {
      method: 'POST',
      headers: {
        'apikey': this.SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${this.SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates'
      },
      body: JSON.stringify({
        tag_id: payload.tag_id,
        nickname: payload.nickname,
        last_upload_at: new Date().toISOString()
      })
    });

    // 2. Upsert mt_ranking_semanal
    const rankingResponse = await fetch(`${this.SUPABASE_URL}/rest/v1/mt_ranking_semanal?on_conflict=tag_id,semana_chave`, {
      method: 'POST',
      headers: {
        'apikey': this.SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${this.SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates,return=representation'
      },
      body: JSON.stringify(payload)
    });

    if (!rankingResponse.ok) {
      const errText = await rankingResponse.text();
      throw new Error(`Erro Supabase (${rankingResponse.status}): ${errText}`);
    }

    const insertedRows = await rankingResponse.json();
    const publicId = (Array.isArray(insertedRows) && insertedRows[0]?.id) ? insertedRows[0].id : '';

    return {
      success: true,
      tagId: payload.tag_id,
      weekKey: payload.semana_chave,
      profileUrl: publicId 
        ? `${this.RANKING_SITE_URL}/profile.html?id=${encodeURIComponent(publicId)}` 
        : `${this.RANKING_SITE_URL}/ranking.html`,
      rankingUrl: `${this.RANKING_SITE_URL}/ranking.html`
    };
  },

  /**
   * Consulta a posição atual do usuário no ranking da semana corrente
   */
  async getMyCurrentRank(tagId = null) {
    try {
      const currentTag = tagId || (await this.getTagId());
      if (!currentTag) return null;

      const week = this.getCurrentWeekRange();
      const currentWeekKey = week.semanaChave;

      const response = await fetch(`${this.SUPABASE_URL}/rest/v1/mt_ranking_semanal?semana_chave=eq.${currentWeekKey}&select=id,tag_id,nickname,capitulos_semana,total_xp&order=capitulos_semana.desc,total_xp.desc`, {
        headers: {
          'apikey': this.SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${this.SUPABASE_ANON_KEY}`
        }
      });

      if (!response.ok) return null;
      const rows = await response.json();
      if (!Array.isArray(rows)) return null;

      const index = rows.findIndex(r => r.tag_id === currentTag);
      if (index !== -1) {
        return {
          position: index + 1,
          totalParticipants: rows.length,
          publicId: rows[index].id,
          weeklyChapters: rows[index].capitulos_semana,
          totalXp: rows[index].total_xp
        };
      }
      return null;
    } catch (err) {
      console.warn('Não foi possível verificar a posição no ranking:', err);
      return null;
    }
  }
};

if (typeof window !== 'undefined') {
  window.RankingSync = RankingSync;
}
