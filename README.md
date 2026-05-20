# 📚 Manga Tracker - Extensão para Chrome (v4.2.0)

Uma extensão completa e premium para gerenciamento de leitura de mangás no navegador Chrome (e outros navegadores baseados em Chromium).

## ✨ Funcionalidades

### 🆕 Novidades da v4.2.0
- 📦 **Tamanho de Backup em Tempo Real**: Na aba Configurações, veja o tamanho estimado dos arquivos de exportação JSON e XML antes de baixar.
- ↕️ **Ordenação na Aba Mangás**: Organize a lista em ordem crescente/decrescente por quantidade de leituras, data, status ou avaliação.
- 🎯 **Popup Mais Inteligente**: Quando o mangá já está na biblioteca, o quadro da Página Atual exibe título, último capítulo lido e data/hora da última leitura.
- 🎨 **Melhorias Visuais no Tema Escuro**: Ajustes de contraste em dropdowns e botões para melhor legibilidade.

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

### Método 1: Instalação Manual (Desenvolvimento)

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
