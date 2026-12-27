# Changelog

Todas as mudanças notáveis neste projeto serão documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/),
e este projeto adere ao [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [6.0.6] - Em desenvolvimento

- O card da obra abre Estatísticas com filtro por mangá. A primeira marcação a partir do capítulo 15 permite registrar uma leitura ou guardar o ponto de parada.
- Em Estatísticas, dias com mais de 50 capítulos podem ser revisados por registro. Pontos de parada são opcionais nos totais e não geram XP de leitura.

- Alerta amarelo com contagem de obras pendentes. Intervalos confirmados e dispensados são salvos separadamente. A fila não reabre itens já revisados.

- Revisão opcional de progresso por obra, com lacunas, links de outras sessões e limite editável de capítulos publicados. Ajustes confirmados preservam histórico e XP.

- A prévia sinaliza sessões com links de outras obras. A identificação prioriza os endereços cadastrados e a compactação mantém sessões conflitantes separadas.

- Formato de backup versionado, conversão de arquivos antigos e proteção contra versões futuras incompatíveis.

- Prévia de JSON e XML com comparação de biblioteca, histórico, XP e apelido.
- Mesclagem por padrão e substituição confirmada para backups completos.
- Backup local verificado antes de gravar, recuperação nas configurações e cópia JSON para download.
- Identificadores antigos de obras são conciliados durante a mesclagem. O popup e o gerenciador priorizam o mesmo apelido.

## [6.0.5] - Enviada para análise na Chrome Web Store

### Adicionado
- Demonstrativo de XP nas estatísticas com subtotais por semana, bônus da biblioteca e indicação de leituras sem número individual.
- O limite automático do histórico mantém resumos diários de capítulos para preservar o XP.

### Compatibilidade
- A fórmula de XP por capítulo (versão 1) preserva contagens de sessões antigas, inclusive releituras sem número individual. A compactação respeita a data local e confere o XP antes de salvar.
- Backups JSON e XML registram a versão da fórmula. O XML preserva a lista de capítulos.

### Corrigido
- O botão vermelho mostra o último capítulo confirmado até o clique. O popup segue a mesma posição, inclusive em releituras. Sites importados recuperam o botão nas próximas páginas quando autorizados.
- Backups JSON e XML usam o padrão `MangaTrackerBKUP_ZiggPony_dia260726h2346`, omitindo o apelido quando não estiver definido.
- Ao abrir o popup em uma aba já aberta de um site cadastrado, a extensão carrega o detector de capítulos junto com o botão flutuante e atualiza o botão imediatamente.

## [6.0.4] - 2026-10-04

### Corrigido
- Removido o registro duplicado de scripts dos sites oficiais; o manifesto é a única fonte para esses sites.
- O popup e o gerenciador agora pedem permissão para a origem exata, registram o script imediatamente e restauram os registros usando a mesma origem.
- Removido o envio de eventos de detecção sem efeito ao background.
- Imports JSON/XML agora validam listas, registros e configurações antes de substituir os dados existentes.
- URLs importadas e valores do histórico são inseridos como texto e links HTTP/HTTPS validados.
- Novos envios ao ranking mantêm apenas métricas agregadas e limpam os campos detalhados da semana atual.

## [6.0.3] - 2026-09-07

### Segurança e Conformidade (Chrome Web Store Least Privilege)
- **Restrição de Host Permissions e Content Scripts Estáticos**:
  - `host_permissions` e `content_scripts` estáticos delimitados exclusivamente aos portais oficiais padronizados (`MangaPlus` e `Viz Media`).
  - Implementado `optional_host_permissions` (`https://*/*`, `http://*/*`) para suporte a opt-in dinâmico, permitindo que a extensão solicite acesso apenas aos domínios que o usuário cadastra explicitamente via `chrome.permissions.request`.
  - Injeção dinâmica no `background.js` aprimorada para incluir `'js/core/siteAdapters.js'` em conjunto com `'js/content.js'` em todos os registros em tempo de execução.
  - Alinhamento pleno entre a declaração de privacidade da Chrome Web Store e a arquitetura do manifesto.

## [6.0.2] - 2026-08-28

### Corrigido
- **Blindagem do Botão Flutuante (FAB) contra Falsos Positivos**:
  - **Exibição Estrita Apenas em Sites Cadastrados ou Obras da Biblioteca**: O FAB agora verifica se o domínio atual está na lista de sites ativos (`data.sites`) ou se pertence a um mangá já salvo na biblioteca (`data.mangas`), impedindo completamente que o botão apareça em páginas de jogos como Chess.com, vídeos do YouTube, redes sociais ou sites genéricos.
  - **Validação Rigorosa de Capítulos (`isValidChapter`)**: Implementada trava que rejeita números exorbitantes (IDs de partida, timestamps, SKUs de produtos, valores > 5000 ou mais de 5 dígitos inteiros).
  - **Blacklist de Rotas de Não-Mangá (`NON_MANGA_PATH_BLACKLIST`)**: Bloqueio ativo de extração em caminhos como `/game/`, `/games/`, `/video/`, `/watch/`, `/user/`, `/post/`, `/article/`, `/product/`, `/item/`, `/cart/`, etc.
  - **Remoção de Seletores Genéricos (`h1`/`h2`)**: Limpeza da rotina de detecção `isMangaPage()`, exigindo seletores específicos de mangá para evitar que páginas com simples tags de cabeçalho sejam marcadas como leitores.
- **Nova Opção de Controle nas Configurações**:
  - Adicionado toggle *"Apenas em Sites Cadastrados"* na aba **Configurações** do Gerenciador para controle total da injeção do botão flutuante.
- **Layout Responsivo dos 6 Cards de Estatísticas**:
  - Reestruturada a grid `.kpi-bento-grid` para distribuir harmonicamente os 6 cards de métricas em **3x2 no Desktop (2 linhas de 3)**, **2x2x2 em Tablets/Telas Médias (3 linhas de 2)** e **1 coluna no Mobile**, eliminando o card isolado (5x1).

## [6.0.1] - 2026-08-28

### Adicionado
- **Universal Manga Engine v3 (Suporte Expandido a 82+ Sites e Scanlations)**:
  - Novo motor universal de detecção e extração heurística com dicionário abrangente de mais de 80 scanlations e agregadores em **Português (PT-BR)**, **Espanhol (ES)** e **Inglês (EN)** (*Asura Scans, Flame Comics, Reaper Scans, TCB Scans, MangaDex, Bato.to, Comick, Webtoon, Sakura Mangás, ToonLivre, Yomu, Manga Plus, Viz Media, Neox, Saikai, Argos, Gekkou, Slime Read, Tsuki, etc.*).
  - **Extração Canônica por Slugs e Sub-rotas**: Filtra palavras-chave de rotas genéricas (`/obras/`, `/manga/`, `/series/`, `/comic/`, `/titles/`, `/read/`, `/ler/`, `/viewer/`, `/leitor/`, etc.) e isola o identificador real e imutável de qualquer obra.
  - **Mecanismo de Busca em 4 Camadas**: *1. URL Exata ➔ 2. Domínio + Slug Canônico ➔ 3. Título Normalizado e Substring ➔ 4. DOM / Breadcrumb Fallback*. Falsos positivos eliminados.
- **Botão Flutuante Interativo (FAB) Contextual e Inteligente**:
  - **Exibição Contextual Estrita**: O FAB fica **100% oculto** em páginas de perfil, sinopse ou listas de capítulos (`!info.chapter`), eliminando poluição visual.
  - **Ativação Exclusiva no Leitor**: Aparece dinamicamente na lateral quando um capítulo ativo é detectado, exibindo `CAP {número}` em **Verde Neon (Lido)** ou **Vermelho Neon (Não Lido)**.
  - **Marcação em Lote Integrada ao FAB**: Ao clicar no FAB com salto de capítulos (ex: último 94 ➔ lendo 96), o sistema detecta os capítulos pulados e oferece confirmação para registrar todo o intervalo em lote.
  - **Sincronização Bi-direcional em Tempo Real**: Atualização instantânea entre a bolinha na página e o Popup via *Runtime Messaging*.
  - **Clique Nativo sem Bloqueios**: Remoção de restrições de tempo de toque (`duration`), garantindo resposta tátil imediata em 1 clique em qualquer velocidade.
- **Sessões Inteligentes e Ordenação Numérica Natural no Histórico**:
  - Agrupamento de leituras consecutivas na mesma janela de inatividade em sessões consolidadas (`isBatch`, `firstChapter`, `lastChapter`, `chaptersCount`, `durationMinutes`).
  - **Ordenação Crescente Perfeita**: Badges de maratona exibem limites reais `min ~ max` (`Cap. 163 ~ 174 (12 caps)`) e a gaveta de detalhes lista os capítulos internos em ordem numérica crescente.
  - **⚡ Otimização & Compactação do Histórico**: Nova ferramenta na aba **Configurações** do Gerenciador para compactar o arquivo JSON antigo sem perda de dados ou XP.
- **Compatibilidade Nativa com Leitores SPA (React / Next.js / Vue)**:
  - **Re-anexação Contínua no DOM**: Mecanismo reativo que monitora o ciclo de vida de Single Page Applications (como **ToonLivre**, Slime Read, etc.) e re-anexa o contêiner do botão flutuante com prioridade absoluta (`z-index: 2147483647 !important`) mesmo após a hidratação do React.
  - **Filtro de Metatags Genéricas de SPA**: Ignora títulos genéricos do site e extrai a obra correta através de seletores internos do cabeçalho ou fallback inteligente por slug canônico (`/necromante-rei-dos-mortos/279` ➔ *Necromante: Rei dos Mortos*).
  - **Proteção de Limites de Tela (Clamping)**: Assegura que coordenadas salvas fiquem contidas na área visível da tela do usuário, prevenindo que o botão fique fora do campo de visão ou sob barras laterais.
- **Auto-Cura e Deduplicação Automática da Biblioteca**:
  - Rotina automática no `StorageManager` que identifica cards com títulos provisórios de leitores (ex: `Ler Capítulo 96...`), extrai o nome canônico e mescla todo o histórico e progresso na obra oficial correspondente.

## [6.0.0] - 2026-08-21

### Adicionado
- **Arquitetura 100% Modular**: Reestruturação completa do código monolítico em módulos assíncronos independentes e desacoplados (`js/core/`, `js/modules/`, `js/canvas/`), com injeção de dependências limpa e inicialização ultrarrápida.
- **Gráficos Temporais Vetoriais High-DPI**: Motor gráfico em HTML5 Canvas Retina Display com 4 granularidades temporais dinâmicas:
  - **Dia (0-31)**, **Semana (0-60)**, **Mês (0-36)** e **Ano (0-5)** via slider interativo e tooltips hover com glow neon.
- **Exportação Estruturada para Obsidian / Markdown (.md)**: Suporte nativo à exportação de notas Markdown estruturadas com Frontmatter YAML (metadados de leitura, status, avaliação, notas e histórico de capítulos) para sincronização direta em cofres do Obsidian.
- **Ranking Comunitário Semanal Seguro (Supabase)**:
  - Sincronização em 1 clique com pódio global em 4 categorias (`Mais Lidos na Semana`, `Mais XP na Semana`, `Mais XP Total` e `Mais Lidos Total`).
  - Identificação com `#TagID` secreta e IDs públicos anônimos para privacidade e segurança total.
  - Indicador HUD ao vivo no cabeçalho do Gerenciador com medalhas dinâmicas (🥇 TOP 1, 🥈 TOP 2, 🥉 TOP 3, 🎖️).
- **Novo Ecossistema Web Oficial (`criatattoo.com.br`)**:
  - Landing Page oficial moderna com tema cyberpunk glassmorphic: `https://criatattoo.com.br/manga_tracker/index.html`.
  - Leaderboard e perfis individuais de leitores: `https://criatattoo.com.br/manga_tracker/ranking.html`.
- **Hierarquia Completa de 19 Patentes RPG**: Da patente `00 - Sarapão` (0 XP) à mística `18 - Relíquia de Madureira` (13.000+ XP) com arte vetorial em SVG e animações dinâmicas de aura.
- **Suporte a Armazenamento Ilimitado (`unlimitedStorage`)**: Permissão no manifesto e mecanismo de chunking assíncrono para bibliotecas gigantescas com mais de 10.000 capítulos sem lentidão ou risco de estouro de cota.

### Modificado
- **Substituição de Links Legados**: Migração definitiva dos antigos links do Google Sites para o novo domínio oficial `https://criatattoo.com.br/manga_tracker/`.
- **Layout HUD Reposicionado**: O botão de sincronização do ranking foi integrado harmonicamente ao lado da patente e nickname do usuário no cabeçalho.
- **Internacionalização Completa**: Suporte estendido e 100% traduzido para Português (PT-BR) e Inglês (EN-US) em todas as telas, modais e gráficos.

## [5.0.2] - 2026-06-15

### Adicionado
- **Leitura Dinâmica (Backfill de Capítulos)**: Ao marcar um capítulo como lido no Popup, se houver um salto em relação ao último capítulo registrado, a extensão pergunta entre dois modos:
  - **Real**: registra apenas o capítulo marcado (comportamento clássico).
  - **Dinâmica**: entende que os capítulos anteriores também foram lidos e registra todo o intervalo (ex: 233, 234, 235) com a mesma data/hora, contando corretamente no XP e no Histórico.
  - Ideal para quando se recupera um backup antigo ou se adiciona um mangá já em andamento (ex: parou no cap 50 → marca os 50 de uma vez).
- **Referência de Capítulo Decimal**: No modo Dinâmica, capítulos decimais (ex: 235.5) são preservados como última referência de leitura, enquanto o intervalo é preenchido com inteiros.

### Modificado
- **Histórico com Datas Retroativas**: O módulo de histórico agora aceita data/hora customizada por registro e gera IDs únicos, permitindo o preenchimento em lote sem colisões.

## [5.0.0] - 2026-06-02

### Adicionado
- **Disponibilidade Oficial na Chrome Web Store**: A extensão agora está oficialmente disponível sob o nome **Manga Tracker - Personal Library Journal** na [Chrome Web Store](https://chromewebstore.google.com/detail/manga-tracker-personal-li/elbdegdejebkjhimmalbgghlalkledgj?authuser=2&hl=pt-BR).
- **Assinatura e Metadados de Exportação**: Inclusão de carimbos de auditoria, data/hora e links oficiais do ecossistema nos arquivos exportados (JSON, CSV e XML).
  - Links injetados como assinatura oficial: Chrome Web Store, [GitHub](https://github.com/CriaTattoo/manga_tracker_extension) e o [Google Site Oficial](https://sites.google.com/view/mangatrackerext).
- **Badge de Destaque no Card de Estatísticas**: Adicionado o selo premium `"Chrome Web Store (oficial) FREE"` diretamente nos Cards de Estatísticas gerados pelo Canvas (Super Trunfo).
- **Leitura Manual Dinâmica (Sem Link)**: Suporte inteligente para adicionar mangás lidos offline ou que não possuam site cadastrado. O sistema identifica e ignora a validação de link sem quebrar ou gerar loops.
- **Redesign Premium dos Filtros de Sites**: Nova barra de navegação responsiva e rica em estética glassmorphic com:
  - Filtro avançado por Idioma (Português 🇧🇷, Inglês 🇺🇸, Espanhol 🇪🇸, Vários 🌍, N/A).
  - Ícones SVG vetoriais, chevrons animados com rotação de 180° e divisores de gradiente.
  - Efeitos hover com glow ciano e foco dinâmico.

### Modificado
- **Cards de Mangá Ultra Compactos**: Otimização radical do layout vertical do card de mangá. A antiga seção de pills "LER EM:" foi substituída por uma linha de texto inline altamente elegante e otimizada (`Ler em: site1 · site2`) localizada diretamente abaixo da última data de leitura.
- **Sincronização de Inicialização**: Correção de bugs de escopo (Temporal Dead Zone - TDZ) no carregamento de referências de sites importados, garantindo que o seletor de idiomas do Gerenciador funcione perfeitamente desde o milissegundo zero.

## [4.4.0] - 2026-05-26

### Adicionado
- **Sistema Híbrido de XP e Progressão Permanente**: Substituição do antigo reset semanal brusco das patentes por uma pontuação acumulada híbrida de XP (Leitura Recente + Biblioteca + Leitura Histórica).
  - Janela de leitura recente decaindo suavemente semana a semana (`Semana 0` = +8 XP ➔ `Semana 1` = +7 XP ➔ `Semana 2` = +6 XP ➔ `Semana 3` = +5 XP ➔ `Semana 4` = +4 XP).
  - Leitura Histórica Permanente: Cada capítulo lido há 5 semanas ou mais garante **+3 XP vitalício** no perfil, assegurando que o progresso total nunca expire.
  - Pontuação de Biblioteca: **+2 XP** por obra finalizada (`Lido`) e **+1 XP** por obra em fila (`Vou Ler`).
- **Níveis e Limites Calibrados**: Hierarquia de 18 patentes reorganizada em limites absolutos de XP com números redondos e progressão justa (de Level 0: 0 XP a Level 18: 13.000+ XP).
- **Refinamento Estético no Histórico**: Unificação do progresso no Histórico Semanal de XP, exibindo a data à esquerda e um badge de XP + capítulos à direita em pílulas degradê premium, eliminando patentes redundantes.
- **Ajustes de Interface**: Reposicionamento inteligente da etiqueta absoluta `"VOCÊ"` para o canto inferior direito de cada card no modal de patentes, evitando sobreposição visual.
- **Sincronização Popup-Gerenciador**: Integração em tempo real das novas regras de XP e ranks nas duas visualizações principais da extensão.

## [4.3.0] - 2026-05-26

### Adicionado
- **Internacionalização Completa (i18n)**: Suporte nativo e dinâmico a Português do Brasil (PT-BR) e Inglês Americano (EN-US) baseado na localidade do navegador.
- **Hierarquia de Patentes Traduzida**: Mapeamento das 18 patentes cariocas/brasileiras de rua para equivalentes culturais de alta qualidade em inglês (ex: "Sarapão" -> "Absolute Slack", "Relíquia de Madureira" -> "Madureira Relic").
- **Super Trunfo Stats Card Multilíngue**: Renderização em HTML5 Canvas de métricas, datas, cabeçalhos e carimbos adaptados ao idioma do usuário.
- **Gráfico de Evolução de Leituras (Canvas XY)**: Novo gráfico responsivo de linha neon com gradiente ciano-violeta-pink, área sombreada translúcida, animações de entrada e tooltips hover glassmorphic, mostrando as últimas 12 semanas de leitura.
- **Múltiplos Sites de Leitura por Mangá**: Canal unificado que mescla duplicados automaticamente sem perda de dados.
- **Seleção de Leitor Principal**: Botões de rádio dedicados nos modais para alternar a fonte principal de leitura com destaque neon ativo nos cards e estrela (★).

## [4.1.0] - 2026-04-27

### Adicionado
- **Hierarquia de Patentes**: Novo modal interativo que exibe todos os ranks, requisitos de leitura e descrições.
- **Histórico Semanal Detalhado**: Nova aba de estatísticas que agrupa leituras por semana (Segunda a Domingo) e exibe a patente alcançada em cada período.
- **Interatividade no Cabeçalho**: O badge de patente no Gerenciador agora é clicável para acesso rápido à hierarquia.
- **Patente "Traficante de Mangás"**: Atualização e renomeação de patentes de alto nível para maior imersão.

### Modificado
- Melhorias visuais em modais com glassmorphism e animações suaves.
- Otimização do cálculo de semanas no sistema de estatísticas.
- Ajuste na rolagem automática para destacar a patente atual do usuário.

## [3.0.1] - 2026-04-13

### Adicionado
- **Manga Tracker CARD**: Nova funcionalidade premium para exportar estatísticas em formato de card colecionável (Super Trunfo).
- Geração de imagem PNG de alta resolução via Canvas API.
- Personalização de nome do leitor para o card.
- Logotipo oficial integrado no cabeçalho dos cards exportados.

### Modificado
- Atualização da identidade visual para a versão 3.0.1 "Aparência Premium".
- Melhoria no layout do Gerenciador com novos botões e gradientes.

## [1.0.0] - 2026-03-18

### Adicionado

#### Estrutura Core
- Manifest V3 configurado corretamente
- Sistema de armazenamento local usando Chrome Storage API
- Módulo `storage.js` para gerenciamento centralizado de dados

#### Interface do Usuário
- **Popup** (popup.html/css/js):
  - Ações rápidas e status do mangá atual
  - Botão para selecionar arquivo de dados
  - Estatísticas resumidas (total de mangás, sites, leituras)
  - Botão para marcar capítulo como lido
  - Botão para verificar atualizações
  - Acesso rápido ao gerenciador completo

- **Gerenciador** (manager.html/css/js):
  - Interface completa com 4 abas (Mangás, Sites, Histórico, Configurações)
  - Lista de mangás com busca/filtro
  - Gerenciamento de sites de leitura
  - Histórico de leitura com filtros por data
  - Configurações personalizadas
  - Modais para adicionar sites e mangás
  - Funções de exportar/importar dados

#### Funcionalidades Principais
- **Detecção Automática** (content.js):
  - Detecta automaticamente páginas de mangá ao navegar
  - Padrões de URL comuns (/manga/, /chapter/, etc.)
  - Detecção por palavras-chave
  - Extração automática de título e capítulo
  - Notificações in-page estilizadas
  - Suporte a SPAs (Single Page Applications)

- **Background Service Worker** (background.js):
  - Verificações periódicas com Chrome Alarms API
  - Sistema de notificações nativas do navegador
  - Processamento de mensagens entre componentes
  - Inicialização automática do storage
  - Gerenciamento de intervalo de verificação configurável

#### Gerenciamento de Dados
- Adicionar/remover sites de leitura
- Adicionar/remover mangás
- Marcar capítulos como lidos
- Histórico detalhado de leitura
- Exportar dados para JSON
- Importar dados de JSON
- Limpar todos os dados

#### Configurações
- Ativar/desativar detecção automática
- Ativar/desativar notificações
- Configurar intervalo de verificação (15-1440 minutos)

#### Design e UX
- Interface moderna com gradientes roxos
- Design responsivo e limpo
- Animações suaves (slide in/out)
- Ícones personalizados em 3 tamanhos (16x16, 48x48, 128x128)
- Feedback visual para todas as ações
- Modais elegantes para entrada de dados
- Estatísticas visuais

#### Segurança e Privacidade
- Armazenamento 100% local
- Sem comunicação com servidores externos
- Permissões mínimas necessárias
- Código aberto e auditável

#### Documentação
- README.md completo com instruções detalhadas
- INSTALL.md com guia rápido de instalação
- CHANGELOG.md para rastreamento de versões
- Comentários inline no código
- Estrutura de dados documentada

### Estrutura Técnica

#### Arquivos
- `manifest.json`: Configuração Manifest V3
- `popup.html/css/js`: Interface do popup
- `manager.html/css/js`: Interface do gerenciador
- `js/storage.js`: Módulo de armazenamento
- `js/content.js`: Script de conteúdo
- `js/background.js`: Service worker
- `icons/*`: Ícones da extensão
- `.gitignore`: Configuração do Git

#### Tecnologias
- JavaScript Vanilla (sem dependências)
- Chrome Extension APIs:
  - Storage API
  - Notifications API
  - Alarms API
  - Tabs API
  - Runtime API
- CSS3 com animações e gradientes
- HTML5 semântico

### Notas de Desenvolvimento

#### Limitações Conhecidas
- Verificação de novos capítulos requer implementação específica por site
- Detecção automática pode não funcionar em todos os sites
- File System Access API não funciona em service workers (usando Chrome Storage)

#### Próximas Versões Planejadas
- Implementar web scraping real para verificação de capítulos
- Adicionar sincronização com nuvem
- Sites pré-configurados populares
- Estatísticas avançadas
- Sistema de categorias e tags
- Modo escuro
- Suporte multilingual

---

**Legenda:**
- `Adicionado`: Novas funcionalidades
- `Modificado`: Alterações em funcionalidades existentes
- `Depreciado`: Funcionalidades que serão removidas
- `Removido`: Funcionalidades removidas
- `Corrigido`: Correções de bugs
- `Segurança`: Correções de vulnerabilidades
