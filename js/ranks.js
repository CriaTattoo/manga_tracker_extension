const RANKS_DATA = [
    {
        "nivel": "00",
        "patente": "Sarapão",
        "cap_semana": "0",
        "descricao": "O vacilão que não lê manga!",
        "icon": "trash-can-solid-full.svg"
    },
    {
        "nivel": "01",
        "patente": "Olheiro de Quadrin",
        "cap_semana": "1-249",
        "descricao": "Só de visão, monitorando a atividade de longe.",
        "icon": "eye-solid-full.svg"
    },
    {
        "nivel": "02",
        "patente": "Nóia de Lançamentos",
        "cap_semana": "250-499",
        "descricao": "Vive na fissura, implorando cap novo pros ADMs.",
        "icon": "face-dizzy-solid-full.svg"
    },
    {
        "nivel": "03",
        "patente": "Fogueteiro de Scan",
        "cap_semana": "500-799",
        "descricao": "O primeiro a avisar quando tem cap. novo!",
        "icon": "bullhorn-solid-full.svg"
    },
    {
        "nivel": "04",
        "patente": "Leitor de Radin",
        "cap_semana": "800-1199",
        "descricao": "Sintonizado na frequência, não perde um detalhe.",
        "icon": "walkie-talkie-solid-full.svg"
    },
    {
        "nivel": "05",
        "patente": "Vapor da Scan",
        "cap_semana": "1200-1749",
        "descricao": "O que faz a mercadoria circular, distribuindo opinião pros amigos.",
        "icon": "wind-solid-full.svg"
    },
    {
        "nivel": "06",
        "patente": "Soldado do Bookmark",
        "cap_semana": "1750-2249",
        "descricao": "Doutrinado! Mantém a lista organizada e a salvo de quedas.",
        "icon": "shield-halved-solid-full.svg"
    },
    {
        "nivel": "07",
        "patente": "Cheira Linhas",
        "cap_semana": "2250-2799",
        "descricao": "O cara é um raio. Lê tão rápido que nem lembra do inicio da obra!",
        "icon": "bolt-lightning-solid-full.svg"
    },
    {
        "nivel": "08",
        "patente": "Sarna do PDF",
        "cap_semana": "2800-3499",
        "descricao": "Viciado em download. O terror do 4G no busão.",
        "icon": "file-arrow-down-solid-full.svg"
    },
    {
        "nivel": "09",
        "patente": "Contenção de Spoiler",
        "cap_semana": "3500-4249",
        "descricao": "Segurança do futuro. Não deixa vazar informação pro inocente!",
        "icon": "user-lock-solid-full.svg"
    },
    {
        "nivel": "10",
        "patente": "Atirador de Skip",
        "cap_semana": "4250-4999",
        "descricao": "Precisão cirúrgica pra identificar e pular os fillers e flashbacks inúteis.",
        "icon": "crosshairs-solid-full.svg"
    },
    {
        "nivel": "11",
        "patente": "Fumador de Páginas",
        "cap_semana": "5000-5799",
        "descricao": "Vai só de HOT. Só consome os lançamentos do momento.",
        "icon": "fire-solid-full.svg"
    },
    {
        "nivel": "12",
        "patente": "Gerente das Obras",
        "cap_semana": "5800-6749",
        "descricao": "Organiza a escala. Manda na própria estante. Gestão inteligente.",
        "icon": "briefcase-solid-full.svg"
    },
    {
        "nivel": "13",
        "patente": "Frente da Scanlator",
        "cap_semana": "6750-7749",
        "descricao": "Na linha de frente do corre das tradução, edição, revisão!",
        "icon": "skull-solid-full.svg"
    },
    {
        "nivel": "14",
        "patente": "Braço Direito do Mano",
        "cap_semana": "7750-8749",
        "descricao": "Só nas obras raras e underground de confiança. Visão de águia!",
        "icon": "hand-fist-solid-full.svg"
    },
    {
        "nivel": "15",
        "patente": "Brabão da Pirataria",
        "cap_semana": "8750-9799",
        "descricao": "Mais velho do morrão. Sobreviveu à queda de todos os sites.",
        "icon": "coins-solid-full.svg"
    },
    {
        "nivel": "16",
        "patente": "O Mano das Scans",
        "cap_semana": "9800-10999",
        "descricao": "Dono da p**** toda. Já previu o final no cap 1.",
        "icon": "crown-solid-full.svg"
    },
    {
        "nivel": "17",
        "patente": "Traficante de Mangás",
        "cap_semana": "11000-12999",
        "descricao": "Da palavra final. Indica o mangá certo pro ganso curtir a onda.",
        "icon": "brain-solid-full.svg"
    },
    {
        "nivel": "18",
        "patente": "Relíquia de Madureira",
        "cap_semana": "13000+",
        "descricao": "Nível Deus. Lê na gringa e ainda traduz para os reles mortais.",
        "icon": "gem-regular-full.svg"
    }
];

const RankManager = {
    getRank(weeklyReads) {
        let matchedRank = RANKS_DATA[0];
        for (let i = RANKS_DATA.length - 1; i >= 0; i--) {
            const rank = RANKS_DATA[i];
            const range = rank.cap_semana;
            
            if (range.endsWith('+')) {
                const min = parseInt(range.replace('+', ''));
                if (weeklyReads >= min) {
                    matchedRank = rank;
                    break;
                }
            } else if (range.includes('-')) {
                const [min, max] = range.split('-').map(n => parseInt(n.trim()));
                if (weeklyReads >= min && weeklyReads <= max) {
                    matchedRank = rank;
                    break;
                }
            } else if (range.includes('—')) {
                const [min, max] = range.split('—').map(n => parseInt(n.trim()));
                if (weeklyReads >= min && weeklyReads <= max) {
                    matchedRank = rank;
                    break;
                }
            } else {
                const val = parseInt(range);
                if (weeklyReads === val) {
                    matchedRank = rank;
                    break;
                }
            }
        }
        
        // Tradução dinâmica
        const translatedName = t(`rank_name_${matchedRank.nivel}`);
        const translatedDesc = t(`rank_desc_${matchedRank.nivel}`);
        return {
            ...matchedRank,
            patente: translatedName || matchedRank.patente,
            descricao: translatedDesc || matchedRank.descricao
        };
    },

    getAllRanks() {
        return RANKS_DATA.map(rank => {
            const translatedName = t(`rank_name_${rank.nivel}`);
            const translatedDesc = t(`rank_desc_${rank.nivel}`);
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
