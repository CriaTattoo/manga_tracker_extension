# 🧭 CEO Document — Manga Tracker (v6.0.0 Architecture & Strategy)

---

## 🎯 1. Visão Geral do Produto (Product Vision)
O **Manga Tracker** é uma solução completa, modular e privada para acompanhamento e catalogação de mangás, manhwas, manhuas e webtoons no ecossistema Chromium. Projetado para leitores diários e ávidos, o software combina detecção não intrusiva em segundo plano, gamificação no estilo RPG, exportação flexível para Obsidian (Markdown) e sincronização segura com um Ranking Comunitário global.

---

## 🏗️ 2. Arquitetura Modular v6.0.0

A arquitetura do projeto foi 100% migrada de scripts monolíticos legados para módulos assíncronos independentes e desacoplados:

```
manga_tracker_extension/
├── _locales/                   # Internacionalização (pt_BR e en)
├── css/
│   ├── base.css                # Variáveis de design, reset e tipografia
│   ├── components.css          # Botões, modais, dropdowns e formulários
│   ├── glassmorphism.css       # Efeitos de vidro, glow e temas neon
│   ├── manager.css             # Estilos do dashboard completo
│   ├── popup.css               # Estilos da janela compacta de ação
│   └── toast.css               # Sistema de notificações rápidas
├── js/
│   ├── background.js           # Service Worker Manifest V3
│   ├── content.js              # Detector passivo de capítulos na DOM
│   ├── manager.js              # Orquestrador da interface do Gerenciador
│   ├── popup.js                # Controlador da interface rápida
│   ├── core/
│   │   ├── appState.js         # Estado central reativo da aplicação
│   │   ├── events.js           # Barramento de eventos (Pub/Sub)
│   │   ├── fileSystem.js       # File System Access API (Montagem local)
│   │   ├── i18n.js             # Módulo de internacionalização
│   │   ├── rankingSync.js      # Integração com API REST do Supabase
│   │   ├── storage.js          # chrome.storage com unlimitedStorage
│   │   └── toast.js            # Toast notifications unificadas
│   ├── modules/
│   │   ├── config.js           # Gerenciamento de preferências
│   │   ├── history.js          # Histórico cronológico e filtros
│   │   ├── mangas.js           # CRUD de mangás, status e canais
│   │   ├── sites.js            # Regras e patterns de sites habilitados
│   │   └── stats.js            # Cálculo de XP, KPIs e 19 Patentes
│   └── canvas/
│       ├── chartRenderer.js    # Canvas High-DPI (Dia/Semana/Mês/Ano)
│       └── cardGenerator.js    # Gerador de Cards Super Trunfo (PNG)
├── icons/                      # Ícones oficiais e SVGs das 19 Patentes
├── siteReferences/             # Base de conhecimento de scans parceiras
├── manifest.json               # Configuração Manifest V3
├── manager.html                # Dashboard completo
├── popup.html                  # Popup de ação rápida
├── CHANGELOG.md                # Histórico de versões
├── README.md                   # Documentação pública
├── INSTALL.md                  # Manual de instalação
└── CEO.md                      # Diretriz de engenharia e visão estratégica
```

---

## 🎮 3. Sistema de Gamificação & Patentes (19 Ranks)

- **Fórmula de XP Híbrido:**
  - **+10 XP** por capítulo lido registrado na janela de 5 semanas.
  - **+5 XP** por mangá permanente cadastrado na biblioteca.
- **Hierarquia:**
  - `00` Sarapão (0 XP)
  - `01` Olheiro de Quadrin (1 - 249 XP)
  - `02` Nóia de Lançamentos (250 - 499 XP)
  - `03` Fogueteiro de Scan (500 - 799 XP)
  - `04` Leitor de Radin (800 - 1.199 XP)
  - `05` Vapor da Scan (1.200 - 1.749 XP)
  - `06` Soldado do Bookmark (1.750 - 2.249 XP)
  - `07` Cheira Linhas (2.250 - 2.799 XP)
  - `08` Sarna do PDF (2.800 - 3.499 XP)
  - `09` Contenção de Spoiler (3.500 - 4.249 XP)
  - `10` Atirador de Skip (4.250 - 4.999 XP)
  - `11` Fumador de Páginas (5.000 - 5.799 XP)
  - `12` Gerente das Obras (5.800 - 6.749 XP)
  - `13` Frente da Scanlator (6.750 - 7.749 XP)
  - `14` Braço Direito do Mano (7.750 - 8.749 XP)
  - `15` Brabão da Pirataria (8.750 - 9.799 XP)
  - `16` O Mano das Scans (9.800 - 10.999 XP)
  - `17` Traficante de Mangás (11.000 - 12.999 XP)
  - `18` Relíquia de Madureira (13.000+ XP)

---

## 🌐 4. Ecossistema Web & Supabase

- **Landing Page Oficial:** `https://criatattoo.com.br/manga_tracker/index.html`
- **Leaderboard Comunitário:** `https://criatattoo.com.br/manga_tracker/ranking.html`
- **Perfil Individual de Leitor:** `https://criatattoo.com.br/manga_tracker/profile.html?id=UUID`
- **Banco de Dados (Supabase):**
  - Tabela `mt_ranking_semanal` (com `tag_id` privada)
  - View `view_mt_ranking_vigente` (dados sanitizados para consumo público)
