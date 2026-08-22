/**
 * ranks.js — 19 Patentes e Ranks RPG do Manga Tracker v6.0.0
 */
const RANKS_DATA = [
  {
    nivel: "00",
    id: "00",
    patente: "Sarapão",
    cap_semana: "0",
    minXP: 0,
    maxXP: 0,
    descricao: "O vacilão que não lê manga!",
    funcao: "Sem atividade de leitura",
    icon: "trash-can-solid-full.svg"
  },
  {
    nivel: "01",
    id: "01",
    patente: "Olheiro de Quadrin",
    cap_semana: "1-249",
    minXP: 1,
    maxXP: 249,
    descricao: "Só de visão, monitorando a atividade de longe.",
    funcao: "Leitor Iniciante",
    icon: "eye-solid-full.svg"
  },
  {
    nivel: "02",
    id: "02",
    patente: "Nóia de Lançamentos",
    cap_semana: "250-499",
    minXP: 250,
    maxXP: 499,
    descricao: "Vive na fissura, implorando cap novo pros ADMs.",
    funcao: "Acompanhante de Lançamentos",
    icon: "face-dizzy-solid-full.svg"
  },
  {
    nivel: "03",
    id: "03",
    patente: "Fogueteiro de Scan",
    cap_semana: "500-799",
    minXP: 500,
    maxXP: 799,
    descricao: "O primeiro a avisar quando tem cap. novo!",
    funcao: "Notificador Oficial",
    icon: "bullhorn-solid-full.svg"
  },
  {
    nivel: "04",
    id: "04",
    patente: "Leitor de Radin",
    cap_semana: "800-1199",
    minXP: 800,
    maxXP: 1199,
    descricao: "Sintonizado na frequência, não perde um detalhe.",
    funcao: "Leitor Frequente",
    icon: "walkie-talkie-solid-full.svg"
  },
  {
    nivel: "05",
    id: "05",
    patente: "Vapor da Scan",
    cap_semana: "1200-1749",
    minXP: 1200,
    maxXP: 1749,
    descricao: "O que faz a mercadoria circular, distribuindo opinião pros amigos.",
    funcao: "Divulgador de Obras",
    icon: "wind-solid-full.svg"
  },
  {
    nivel: "06",
    id: "06",
    patente: "Soldado do Bookmark",
    cap_semana: "1750-2249",
    minXP: 1750,
    maxXP: 2249,
    descricao: "Doutrinado! Mantém a lista organizada e a salvo de quedas.",
    funcao: "Guardião da Biblioteca",
    icon: "shield-halved-solid-full.svg"
  },
  {
    nivel: "07",
    id: "07",
    patente: "Cheira Linhas",
    cap_semana: "2250-2799",
    minXP: 2250,
    maxXP: 2799,
    descricao: "O cara é um raio. Lê tão rápido que nem lembra do inicio da obra!",
    funcao: "Velocista de Capítulos",
    icon: "bolt-lightning-solid-full.svg"
  },
  {
    nivel: "08",
    id: "08",
    patente: "Sarna do PDF",
    cap_semana: "2800-3499",
    minXP: 2800,
    maxXP: 3499,
    descricao: "Viciado em download. O terror do 4G no busão.",
    funcao: "Devorador de Offline",
    icon: "file-arrow-down-solid-full.svg"
  },
  {
    nivel: "09",
    id: "09",
    patente: "Contenção de Spoiler",
    cap_semana: "3500-4249",
    minXP: 3500,
    maxXP: 4249,
    descricao: "Segurança do futuro. Não deixa vazar informação pro inocente!",
    funcao: "Protetor da Comunidade",
    icon: "user-lock-solid-full.svg"
  },
  {
    nivel: "10",
    id: "10",
    patente: "Atirador de Skip",
    cap_semana: "4250-4999",
    minXP: 4250,
    maxXP: 4999,
    descricao: "Precisão cirúrgica pra identificar e pular os fillers e flashbacks inúteis.",
    funcao: "Especialista em Ritmo",
    icon: "crosshairs-solid-full.svg"
  },
  {
    nivel: "11",
    id: "11",
    patente: "Fumador de Páginas",
    cap_semana: "5000-5799",
    minXP: 5000,
    maxXP: 5799,
    descricao: "Vai só de HOT. Só consome os lançamentos do momento.",
    funcao: "Hype Master",
    icon: "fire-solid-full.svg"
  },
  {
    nivel: "12",
    id: "12",
    patente: "Gerente das Obras",
    cap_semana: "5800-6749",
    minXP: 5800,
    maxXP: 6749,
    descricao: "Organiza a escala. Manda na própria estante. Gestão inteligente.",
    funcao: "Curador de Qualidade",
    icon: "briefcase-solid-full.svg"
  },
  {
    nivel: "13",
    id: "13",
    patente: "Frente da Scanlator",
    cap_semana: "6750-7749",
    minXP: 6750,
    maxXP: 7749,
    descricao: "Na linha de frente do corre das tradução, edição, revisão!",
    funcao: "Líder de Vanguarda",
    icon: "skull-solid-full.svg"
  },
  {
    nivel: "14",
    id: "14",
    patente: "Braço Direito do Mano",
    cap_semana: "7750-8749",
    minXP: 7750,
    maxXP: 8749,
    descricao: "Só nas obras raras e underground de confiança. Visão de águia!",
    funcao: "Estrategista Veterano",
    icon: "hand-fist-solid-full.svg"
  },
  {
    nivel: "15",
    id: "15",
    patente: "Brabão da Pirataria",
    cap_semana: "8750-9799",
    minXP: 8750,
    maxXP: 9799,
    descricao: "Mais velho do morrão. Sobreviveu à queda de todos os sites.",
    funcao: "Lorde dos Scans",
    icon: "coins-solid-full.svg"
  },
  {
    nivel: "16",
    id: "16",
    patente: "O Mano das Scans",
    cap_semana: "9800-10999",
    minXP: 9800,
    maxXP: 10999,
    descricao: "Dono da p**** toda. Já previu o final no cap 1.",
    funcao: "Oráculo Supremo",
    icon: "crown-solid-full.svg"
  },
  {
    nivel: "17",
    id: "17",
    patente: "Traficante de Mangás",
    cap_semana: "11000-12999",
    minXP: 11000,
    maxXP: 12999,
    descricao: "Da palavra final. Indica o mangá certo pro ganso curtir a onda.",
    funcao: "Mestre Supremo",
    icon: "brain-solid-full.svg"
  },
  {
    nivel: "18",
    id: "18",
    patente: "Relíquia de Madureira",
    cap_semana: "13000+",
    minXP: 13000,
    maxXP: Infinity,
    descricao: "Nível Deus. Lê na gringa e ainda traduz para os reles mortais.",
    funcao: "Divindade Imortal",
    icon: "gem-regular-full.svg"
  }
];

const RankManager = {
  PATENTES: RANKS_DATA,

  getRank(totalXP) {
    const xp = typeof totalXP === 'number' ? totalXP : parseInt(totalXP, 10) || 0;
    let matchedRank = RANKS_DATA[0];

    for (let i = RANKS_DATA.length - 1; i >= 0; i--) {
      const rank = RANKS_DATA[i];
      if (xp >= rank.minXP) {
        matchedRank = rank;
        break;
      }
    }

    const translatedName = typeof window.t === 'function' ? window.t(`rank_name_${matchedRank.nivel}`) : null;
    const translatedDesc = typeof window.t === 'function' ? window.t(`rank_desc_${matchedRank.nivel}`) : null;

    return {
      ...matchedRank,
      patente: translatedName || matchedRank.patente,
      descricao: translatedDesc || matchedRank.descricao
    };
  },

  getNextRank(totalXP) {
    const xp = typeof totalXP === 'number' ? totalXP : parseInt(totalXP, 10) || 0;
    const next = RANKS_DATA.find(p => p.minXP > xp);
    if (!next) return null;

    const translatedName = typeof window.t === 'function' ? window.t(`rank_name_${next.nivel}`) : null;
    const translatedDesc = typeof window.t === 'function' ? window.t(`rank_desc_${next.nivel}`) : null;

    return {
      ...next,
      patente: translatedName || next.patente,
      descricao: translatedDesc || next.descricao
    };
  },

  getAllRanks() {
    return RANKS_DATA.map(rank => {
      const translatedName = typeof window.t === 'function' ? window.t(`rank_name_${rank.nivel}`) : null;
      const translatedDesc = typeof window.t === 'function' ? window.t(`rank_desc_${rank.nivel}`) : null;
      return {
        ...rank,
        patente: translatedName || rank.patente,
        descricao: translatedDesc || rank.descricao
      };
    });
  }
};

if (typeof window !== 'undefined') {
  window.RankManager = RankManager;
  window.RANKS_DATA = RANKS_DATA;
}
