# 📚 Manga Tracker - Extensão para Chrome (v6.0.6 em desenvolvimento)

Uma extensão completa, moderna e premium para gerenciamento de leitura de mangás, manhwas e webtoons no navegador Chrome (e outros navegadores baseados em Chromium).

---

## 🌐 Ecossistema Oficial
- 🛍️ **Chrome Web Store**: [Instalar Manga Tracker Gratuitamente](https://chromewebstore.google.com/detail/manga-tracker-personal-li/elbdegdejebkjhimmalbgghlalkledgj)
- 🏠 **Site Oficial & Landing Page**: [https://criatattoo.com.br/manga_tracker/](https://criatattoo.com.br/manga_tracker/)
- 🏆 **Ranking Comunitário Semanal**: [https://criatattoo.com.br/manga_tracker/ranking.html](https://criatattoo.com.br/manga_tracker/ranking.html)
- ☕ **Doação via PayPal**: [Apoiar o Projeto](https://www.paypal.com/donate/?business=cria.tattoo%40gmail.com&no_recurring=0&currency_code=BRL)

---

## ✨ Funcionalidades Principais

### Novidades da versão 6.0.6

Em **Mangás → Revisar pendências**, compare o último capítulo com sequências, lacunas e links de outras sessões. O campo **Último publicado** é um limite opcional por obra. Atualize-o quando saírem capítulos novos. Selecione os intervalos já lidos ou use **Manter atual** para dispensar o aviso sem marcar leituras. Ao salvar a última escolha, o alerta amarelo desaparece. Essa revisão não adiciona capítulos ao histórico nem concede XP.

Os backups usam três versões independentes. `schemaVersion` identifica a estrutura do arquivo, `_metadata.version` indica qual versão da extensão exportou a cópia e `xpFormulaVersion` indica a regra de pontuação. A primeira versão do formato usa as listas `sites`, `mangas`, `history` e `xpArchive`, além de `settings`. Datas de leitura são gravadas em ISO 8601 e identificadores em texto. Backups antigos sem versão de formato são convertidos em memória. O arquivo original permanece intacto.

Ao importar JSON ou XML, compare a biblioteca atual, o arquivo e o resultado previsto. **Mesclar** mantém as preferências locais. **Substituir** pede confirmação e remove dados ausentes no backup. Listas de sites só permitem mesclagem.

Antes da gravação, a extensão salva e verifica uma cópia local. Use **Configurações → Recuperar backup automático** para voltar ao estado anterior. Cada importação substitui a cópia local anterior e também solicita o download de um JSON. Guarde esses arquivos em local privado.

### Novidades da versão 6.0.5

- O botão flutuante mostra o último capítulo confirmado até você registrar o próximo.
- O demonstrativo de XP detalha os pontos por capítulo e os bônus da biblioteca.
- A compactação e os backups preservam a pontuação.

### Novidades da versão 6.0.4
- Corrigido o registro dos leitores nos sites oficiais e nos sites adicionados pelo usuário.
- Os novos envios ao ranking contêm métricas agregadas; títulos, capítulos recentes e sites de leitura não são publicados.
- Importações JSON/XML inválidas são rejeitadas antes de substituir a biblioteca.
- Valores importados são exibidos como texto seguro nas listas de sites e no histórico.

### 🆕 Novidades da Versão 6.0.3
- 🔒 **Conformidade Estrita com Políticas da Chrome Web Store (Principle of Least Privilege)**:
  - **Permissões Fixas Delimitadas**: `host_permissions` e `content_scripts` restritos estritamente aos portais oficiais MangaPlus e Viz Media.
  - **Arquitetura Opt-in 100% Nativa (`optional_host_permissions`)**: Suporte dinâmico a qualquer leitor/scanlation adicionado pelo usuário mediante permissão explícita em tempo de execução via `chrome.permissions.request`.
  - **Injeção Modular Robusta**: Garantia de carregamento acoplado do `siteAdapters.js` em todos os registros dinâmicos de content script.

### 🛡️ Destaques da Versão 6.0.2
- 🛡️ **Blindagem Rigorosa do FAB contra Falsos Positivos**:
  - **Exibição Estrita**: O botão só aparece em sites catalogados ou obras salvas na biblioteca, impedindo aparição em jogos como Chess.com, YouTube ou sites genéricos.
  - **Validação de Capítulos (`isValidChapter`)**: Rejeição de números exorbitantes (> 5000, SKUs, IDs de partida).
  - **Blacklist de Rotas de Não-Mangá**: Bloqueio ativo em caminhos como `/game/`, `/video/`, `/user/`, `/product/`, `/cart/`, etc.
  - **Toggle nas Configurações**: Nova opção *"Apenas em Sites Cadastrados"* para controle total.
- 📐 **Grid Responsivo dos 6 Cards de Estatísticas**: Distribuição harmônica em **3x2 no Desktop**, **2x2x2 em Tablets** e **1 coluna no Mobile**.

### 🚀 Destaques da Versão 6.0.1 (Universal Engine & FAB)
- 🌐 **Universal Manga Engine v3**: Motor avançado com suporte a mais de **82 sites e scanlations** (PT-BR, ES, EN) e arquitetura de busca em 4 camadas com extração por slug canônico.
- 🎯 **Botão Flutuante (FAB) Contextual**: Indicador `CAP {número}` em Verde (Lido) ou Vermelho (Não Lido) com marcação em 1 clique.
- ⚡ **Marcação em Lote pelo FAB**: Detecção de capítulos pulados com confirmação de backfill em lote.
- ⏱️ **Histórico em Maratonas & Sessões Inteligentes**: Agrupamento por janela de inatividade (`Cap. 163 ~ 174 (12 caps)`).
- 🧹 **Auto-Cura da Biblioteca**: Deduplicação e mesclagem automática de títulos.

### 🌟 Destaques da Versão 6.0.0 (Modular Edition)
- 🧩 **Arquitetura 100% Modular**: Código totalmente desacoplado em módulos assíncronos especializados (`js/core/`, `js/modules/`, `js/canvas/`), garantindo carregamento instantâneo, manutenibilidade e zero vazamento de memória.
- 📊 **Gráficos Temporais Vetoriais High-DPI**: Motor gráfico em HTML5 Canvas Retina Display com 4 modos de agregação e slider interativo com tooltips neon:
  - **Dia** (1 a 90 dias)
  - **Semana** (0 a 60 semanas)
  - **Mês** (0 a 36 meses)
  - **Ano** (0 a 5 anos)
- 📝 **Exportação para Obsidian / Markdown (.md)**: Exporte toda a sua biblioteca diretamente para arquivos `.md` com Frontmatter YAML estruturado, ideal para sincronizar com seu cofre do Obsidian.
- 🌐 **Ranking Comunitário Semanal (Supabase)**: Dispute o Pódio Global em 4 critérios (`Mais Lidos na Semana`, `Mais XP na Semana`, `Mais XP Total` e `Mais Lidos Total`) com `#TagID` privada e indicador HUD ao vivo com medalhas (🥇 TOP 1, 🥈 TOP 2, 🥉 TOP 3).
- 🎖️ **As 19 Patentes RPG**: Da patente `00 - Sarapão` (0 XP) até a mística `18 - Relíquia de Madureira` (13.000+ XP) com arte vetorial em SVG e animações de aura.
- 🛡️ **Armazenamento Ilimitado (`unlimitedStorage`)**: Projetado para suportar com tranquilidade acervos com mais de 10.000 capítulos através de particionamento dinâmico e salvamento em arquivo local.
- 🌍 **Internacionalização Fluida (PT-BR / EN-US)**: Tradução 100% dinâmica com alternância em 1 clique em todas as telas, modais e gráficos.

---

### 📚 Recursos da Plataforma
- 🔍 **Rastreamento Automático**: Reconhecimento inteligente de capítulos em dezenas de sites de leitura e agregadores.
- 📚 **Biblioteca Pessoal**: Organização por status (*Lendo, Lido, Vou Ler, Dropei*), notas rápidas e avaliações (*BRABÍSSIMO 🔥🔥🔥 a Fracassado ❄️❄️❄️*).
- 🌐 **Múltiplos Canais de Leitura por Mangá**: Cadastre mirrors alternativos para a mesma obra e alterne fontes em 1 clique.
- 📖 **Histórico Cronológico Detalhado**: Log com data, hora, capítulo e site com filtros por período.
- 🃏 **Card Colecionável (Super Trunfo)**: Gere cards em imagem PNG de alta resolução para compartilhar seu progresso no Discord ou redes sociais.
- 📁 **Montagem de Arquivo Local**: Persistência direta em disco rígido via *File System Access API* sem depender de cache volátil.
- 💾 **Multi-Backup Seguro**: Exporte e importe em JSON nativo, XML estruturado ou Markdown.

---

## 📦 Instalação

### Método 1: Instalação Oficial (Recomendado)
1. Acesse a página oficial na **[Chrome Web Store](https://chromewebstore.google.com/detail/manga-tracker-personal-li/elbdegdejebkjhimmalbgghlalkledgj)**.
2. Clique em **"Usar no Chrome"**.
3. Fixe o ícone do Manga Tracker na sua barra de extensões!

### Método 2: Instalação Manual (Desenvolvedor)
1. Clone ou baixe este repositório:
   ```bash
   git clone https://github.com/CriaTattoo/manga_tracker_extension.git
   ```
2. Abra o Chrome e acesse `chrome://extensions/`.
3. Ative o **"Modo de desenvolvedor"** no canto superior direito.
4. Clique em **"Carregar sem compactação"** e selecione a pasta do projeto.

---

## 🔒 Segurança e Privacidade

- ✅ **Armazenamento 100% Local**: Seus dados de leitura pertencem a você e ficam salvos no seu próprio navegador/disco.
- ✅ **Zero Telemetria Oculta**: Sem anúncios, sem rastreadores e sem coleta involuntária.
- ✅ **Compartilhamento opcional no ranking**: Novos envios publicam o apelido, uma Tag ID pseudônima e métricas agregadas. Títulos de mangás, capítulos recentes e sites de leitura não são incluídos. A Tag ID é um identificador público do ranking, não uma senha ou segredo.
- ℹ️ **Envios anteriores**: Dados detalhados publicados por versões anteriores podem continuar visíveis no ranking até serem removidos da base remota.

---

## 💰 Apoie o Desenvolvimento
Se o Manga Tracker é útil para suas leituras diárias, considere fazer uma contribuição voluntária **via PayPal**. Isso mantém a extensão 100% gratuita, ativa e sem anúncios!

**Desenvolvido com ❤️ por leitores de mangá.**
