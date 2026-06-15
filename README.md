# 📚 Manga Tracker - Extensão para Chrome (v5.0.2)

Uma extensão completa e premium para gerenciamento de leitura de mangás no navegador Chrome (e outros navegadores baseados em Chromium).

## ✨ Funcionalidades

### 🆕 Novidades da v5.0.2
- 🔁 **Leitura Dinâmica (Backfill)**: Ao marcar um capítulo com salto em relação ao último lido, a extensão pergunta se você quer registrar **apenas aquele capítulo (Real)** ou **todo o intervalo (Dinâmica)**. No modo Dinâmica, os capítulos intermediários entram com a mesma data/hora e contam no XP e no Histórico.
- 🩹 **Recuperação de Backup Sem Dor**: Perdeu o histórico recente? Marque só o último capítulo e deixe a Leitura Dinâmica preencher tudo até ele de uma vez.
- 📥 **Adição de Mangás em Andamento**: Adicionou um mangá que você já lia até o cap 50? A Dinâmica registra os 50 capítulos de uma vez.
- 🔢 **Referência Decimal Preservada**: Capítulos `.5` (ex: 235.5) são mantidos como última referência, enquanto o intervalo é preenchido com inteiros.

### 🆕 Novidades da v5.0.0
- 🛒 **Disponibilidade Oficial na Chrome Web Store**: A extensão está oficialmente publicada! Encontre-a pesquisando por **Manga Tracker - Personal Library Journal** ou acesse o link direto [Chrome Web Store](https://chromewebstore.google.com/detail/manga-tracker-personal-li/elbdegdejebkjhimmalbgghlalkledgj?authuser=2&hl=pt-BR).
- 🏷️ **Assinatura e Segurança nas Exportações**: Todos os arquivos exportados (JSON, CSV e XML) agora recebem uma marca d'água profissional com data, hora de exportação e links oficiais da extensão (GitHub, Google Site e Chrome Web Store) garantindo integridade e portabilidade.
- 🎖️ **Badge Oficial no Card (Super Trunfo)**: O card de estatísticas exportado em Canvas recebeu o selo `"Chrome Web Store (oficial) FREE"` para destacar a confiabilidade do app.
- 🎌 **Adicionar Leitura Manual (Sem URL)**: Nova opção inteligente de leitura manual offline. O parser agora detecta e ignora adequadamente os placeholders offline sem quebrar o monitoramento ou entrar em loops.
- 🎨 **Redesign Premium de Filtros de Sites**: Painel de navegação de sites totalmente remodelado com visual glassmorphic, divisor gradiente de alta fidelidade e filtro de sites por idioma (Português 🇧🇷, Inglês 🇺🇸, Espanhol 🇪🇸, Vários 🌍, N/A).
- 📱 **Cards de Mangá Ultra Compactos**: A antiga seção de Pills "LER EM" foi incorporada de forma minimalista como uma linha de texto inline logo abaixo da última leitura, reduzindo em 30% a altura vertical de cada card e permitindo ver muito mais obras na tela!

### 🆕 Novidades da v4.4.0
- 🎮 **Sistema Híbrido de XP**: Nova mecânica permanente estilo RPG. Seu XP nunca zera! Capítulos recentes decaem suavemente e capítulos antigos dão +3 XP permanentes.
- 🎖️ **Calibração de Patentes**: Níveis e limites calibrados em números redondos e justos (do Level 0 a Level 18 com 13.000+ XP).
- 📊 **Histórico Semanal de XP**: Visualização simplificada e premium com a data à esquerda e um badge de XP + capítulos à direita.
- 🎨 **Ajustes Visuais Premium**: Reposicionamento da etiqueta 'VOCÊ' para o canto inferior direito e espaçamento de cards por Gestalt.
- 📅 **Novos Multiplicadores de Nível**: Ganhe +8 XP no capítulo lido na semana atual, decaindo 1 ponto por semana até o piso estável.
- 📈 **Sincronização Total**: Pontuação de XP e patentes atualizadas em perfeita sintonia no Gerenciador e no Popup da extensão.

### 🆕 Novidades da v4.3.0
- 🔗 **Múltiplos Sites por Mangá**: Agora você pode cadastrar e associar diversos sites e links diferentes a um único mangá.
- 🔘 **Seleção de Leitor Principal**: Escolha qual site é o leitor padrão utilizando botões de rádio dedicados e sincronizados nos modais de adicionar e editar.
- ★ **Destaque Neon nos Cards**: O leitor principal ganha realce nos cards com fundo ciano, borda neon ativa e ícone de estrela. O botão "Abrir" redireciona automaticamente para ele.
- 📈 **Gráfico de Evolução de Leituras (Canvas XY)**: Novo gráfico de linha e área sombreada translúcida em Canvas responsivo (High DPI) que exibe as últimas 12 semanas de leituras com gradientes ciano-pink e tooltips interativos no hover do mouse.
- 📅 **Calendário de Patentes (Segunda a Domingo)**: Cálculo semanal de patentes e conquistas no cabeçalho e popups 100% sincronizados com a semana calendário.
- 📊 **Resumo de Biblioteca e Contadores**: Exibição do número `Total: X` no cabeçalho de mangás e alinhamento side-by-side de dropdowns de paginação.
- 🇧🇷/🇺🇸 **Seletor de Idioma Manual em Tempo Real**: Altere dinamicamente o idioma da extensão inteira (Popup, Gerenciador, patentes, gráficos e cards de estatísticas) a qualquer momento através de botões pílula premium no cabeçalho, com suporte a bandeiras vetorizadas SVG em alta fidelidade.
- 🔥/❄️ **Escala Temática de Avaliações**: Novo sistema visual de notas representadas por chamas (`🔥`) para os ranks brabos e flocos de neve (`❄️`) para notas baixas (de *BRABÍSSIMO 🔥🔥🔥* até *Fracassado ❄️❄️❄️*), com ordenação e classificação lógica totalmente ajustada.
- 📝 **Observações Curtas nos Cards**: Adicione anotações rápidas e observações personalizadas de até 50 caracteres (como "Favorito", "Em hiato", etc.) no modal de edição de mangás, exibidas de forma sutil e com excelente hierarquia de texto logo abaixo do título no card.

- 🔍 **Detecção Automática**: Detecta automaticamente quando você visita páginas de mangás.
- 🎖️ **Hierarquia de Patentes**: Descubra todos os títulos e requisitos clicando na sua patente no Gerenciador!
- 📊 **Histórico Semanal Detalhado**: Visualize suas patentes alcançadas em cada semana no seu histórico de estatísticas.
- 🃏 **Manga Tracker Cards**: Gere cards colecionáveis (Super Trunfo) com suas estatísticas e compartilhe seu progresso!
- 🗂️ **Paginação Universal**: Navegue facilmente por listas gigantes configurando a quantidade de itens [12, 24, 60, 100, Todos]!
- 📈 **Resumos Dinâmicos**: Acompanhe o total de Lidos, Lendo, Dropados em tempo real direto na interface!
- ⏱️ **Histórico de Leitura**: Mantenha registro de todos os capítulos que você leu.
- 📊 **Estatísticas Avançadas**: Visualize seu volume de leitura semanal, mensal e anual.
- 🔔 **Notificações**: Receba alertas sobre novos capítulos disponíveis.
- 💾 **Armazenamento Local**: Todos os dados são salvos localmente no seu navegador.
- 📤 **Exportar/Importar**: Faça backup dos seus dados em formato JSON.
- 🎯 **Marcar como Lido**: Marque capítulos como lidos automaticamente.
- 🔄 **Verificação de Atualizações**: Verifique novos capítulos com um clique.

## 📦 Instalação

### Método 1: Instalação Oficial (Recomendado)

1. Acesse a página oficial na **[Chrome Web Store](https://chromewebstore.google.com/detail/manga-tracker-personal-li/elbdegdejebkjhimmalbgghlalkledgj?authuser=2&hl=pt-BR)**.
2. Clique em **"Usar no Chrome"** (ou "Add to Chrome").
3. Confirme a instalação na janela suspensa.
4. O ícone da extensão aparecerá na sua barra de extensões!

### Método 2: Instalação Manual (Desenvolvimento)

1. **Clone ou baixe este repositório**
   ```bash
   git clone <url-do-repositorio>
   cd manga_tracker_extension
   ```

2. **Abra o Chrome e acesse as extensões**
   - Digite `chrome://extensions/` na barra de endereços.
   - Ou vá em Menu → Mais ferramentas → Extensões.

3. **Ative o Modo de Desenvolvedor**
   - No canto superior direito, ative a chave "Modo de desenvolvedor".

4. **Carregue a extensão**
   - Clique em "Carregar sem compactação".
   - Selecione a pasta `manga_tracker_extension`.

5. **Pronto!**
   - O ícone da extensão aparecerá na barra de ferramentas.

## 🚀 Como Usar

### Primeira Configuração

1. **Clique no ícone da extensão** na barra de ferramentas.
2. **Clique em "📁 Montar Arquivo"** para configurar o armazenamento local.
3. **Clique em "⚙️ Abrir Gerenciador"** para acessar o dashboard completo.

### 🃏 Gerando seu Manga Tracker Card

1. No Gerenciador, vá até a aba **"Estatísticas"**.
2. Clique no botão **"✨ Exportar Manga Tracker Card"**.
3. Insira seu nome de leitor e clique em **"Gerar Card"**.
4. Um arquivo PNG de alta resolução será baixado automaticamente!

### 🗂️ Navegação e Paginação (Novidade)

Para gerenciar grandes bibliotecas sem perder performance, as abas de Mangás, Sites e Histórico agora possuem paginação.
1. Vá até a aba **"Configurações"**.
2. Defina o tamanho da **"Paginação Padrão"** (ex: 12, 24, 60, ou 100 itens).
3. Todas as abas passarão a usar essa visualização otimizada imediatamente, contando ainda com a nova barra de progresso / summary no cabeçalho das listas!

### Adicionando Sites e Mangás

- **Automático**: Navegue por sites de mangá; a extensão detectará o título e capítulo, permitindo adicionar com um clique.
- **Manual**: No Gerenciador, use as abas "Mangás" ou "Sites" para inclusão manual.

## 🔒 Segurança e Privacidade

- ✅ **Armazenamento 100% Local**: Seus dados nunca saem do seu computador.
- ✅ **Zero Coleta**: Não rastreamos seu comportamento ou dados pessoais.
- ✅ **Transparência**: Código aberto e auditável.

## 🛠️ Tecnologias

- **Manifest V3**: Padrão moderno de extensões Chrome.
- **Canvas API**: Renderização de cards em alta fidelidade.
- **Vanilla JS & CSS3**: Performance máxima sem bibliotecas pesadas.

---

## 💰 Apoie o Desenvolvimento
Se você gosta do Manga Tracker e os Cards estão sendo úteis, considere uma doação simbólica **via PayPal**. Isso ajuda a manter o projeto vivo e sem anúncios!

**Desenvolvido com ❤️ para leitores de mangá.**
