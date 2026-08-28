# 📚 Manga Tracker - Extensão para Chrome (v6.0.1 Modular Edition)

Uma extensão completa, moderna e premium para gerenciamento de leitura de mangás, manhwas e webtoons no navegador Chrome (e outros navegadores baseados em Chromium).

---

## 🌐 Ecossistema Oficial
- 🛍️ **Chrome Web Store**: [Instalar Manga Tracker Gratuitamente](https://chromewebstore.google.com/detail/manga-tracker-personal-li/elbdegdejebkjhimmalbgghlalkledgj)
- 🏠 **Site Oficial & Landing Page**: [https://criatattoo.com.br/manga_tracker/index.html](https://criatattoo.com.br/manga_tracker/index.html)
- 🏆 **Ranking Comunitário Semanal**: [https://criatattoo.com.br/manga_tracker/ranking.html](https://criatattoo.com.br/manga_tracker/ranking.html)
- ☕ **Doação via PayPal**: [Apoiar o Projeto](https://www.paypal.com/donate/?business=cria.tattoo%40gmail.com&no_recurring=0&currency_code=BRL)

---

## ✨ Funcionalidades Principais

### 🆕 Novidades da Versão 6.0.1
- 🌐 **Universal Manga Engine v3**: Motor avançado com suporte a mais de **82 sites e scanlations** (PT-BR, ES, EN) e arquitetura de busca em 4 camadas com extração por slug canônico.
- 🎯 **Botão Flutuante (FAB) Contextual**: Botão inteligente que permanece 100% oculto em páginas de perfil/sinopse e aparece somente em leitores ativos com indicador `CAP {número}` em Verde (Lido) ou Vermelho (Não Lido).
- ⚡ **Marcação em Lote pelo FAB**: Detecção automática de capítulos pulados com prompt de confirmação de lote em 1 clique.
- ⏱️ **Histórico em Maratonas & Ordenação Natural**: Agrupamento por janela de inatividade e ordenação numérica crescente precisa (`Cap. 163 ~ 174 (12 caps)`).
- ⚡ **Ferramenta de Compactação do Histórico**: Otimização do `.json` antigo disponível em *Configurações* para reduzir o tamanho do arquivo em até 80%.
- ⚡ **Compatibilidade com SPAs (React / Next.js)**: Suporte dinâmico a leitores modernos como **ToonLivre** com re-anexação contínua de DOM e clamping de tela.
- 🧹 **Auto-Cura da Biblioteca**: Deduplicação e mesclagem automática de títulos para manter o acervo limpo e organizado.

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
- ✅ **Sincronização Segura**: O compartilhamento no ranking comunitário envia apenas totais agregados e XP, mantendo sua Tag ID em sigilo absoluto.

---

## 💰 Apoie o Desenvolvimento
Se o Manga Tracker é útil para suas leituras diárias, considere fazer uma contribuição voluntária **via PayPal**. Isso mantém a extensão 100% gratuita, ativa e sem anúncios!

**Desenvolvido com ❤️ por leitores de mangá.**
