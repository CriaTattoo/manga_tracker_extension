/**
 * cardGenerator.js — Gerador do Manga Tracker Card Colecionável (Super Trunfo PNG)
 */

const CardGenerator = {
  drawRoundedRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  },

  truncateString(str, num) {
    if (!str) return '';
    if (str.length <= num) return str;
    return str.slice(0, num) + '...';
  },

  async generateCard(readerName, showNotificationFn, data = StorageManager.getData(), includeBookmarks = false) {
    const notify = showNotificationFn || (() => {});
    const t = typeof window.t === 'function' ? window.t : (k => k);
    const isEnActive = typeof window.I18n !== 'undefined' ? window.I18n.isEn() : false;

    notify(t('notify_generating_card') || 'Gerando seu Manga Tracker Card...');

    const history = XpCalculator.scoringHistory(data);
    const mangas = data.mangas || [];
    const now = new Date();

    // 1. Coleta e processamento de dados
    const startOfThisWeek = XpCalculator.getMondayOfWeek(now).getTime();
    const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).getTime();
    const startOfYear = new Date(now.getFullYear(), 0, 1).getTime();

    let weekCount = 0;
    let monthCount = 0;
    let yearCount = 0;

    const counts = {};
    history.forEach(item => {
      const readAt = XpCalculator.getReadTimestamp(item);
      if (!Number.isFinite(readAt) || readAt > now.getTime()) return;

      const chCount = XpCalculator.getChapterCount(item);

      if (readAt >= startOfThisWeek) weekCount += chCount;
      if (readAt >= oneMonthAgo) monthCount += chCount;
      if (readAt >= startOfYear) yearCount += chCount;

      if (item.title) {
        counts[item.title] = (counts[item.title] || 0) + chCount;
      }
    });

    if (includeBookmarks) {
      for (const row of data.history || []) {
        if (row.origin === 'checkpoint' && row.title)
          counts[row.title] = (counts[row.title] || 0) + XpCalculator.getChapterCount(row);
      }
    }
    const avgPerDay = (monthCount / 30).toFixed(1);
    const topMangas = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    const statusCounts = { 'lendo': 0, 'lido': 0, 'vou ler': 0, 'dropei': 0 };
    mangas.forEach(m => {
      const s = m.status || 'lendo';
      if (statusCounts.hasOwnProperty(s)) statusCounts[s]++;
    });

    const globalStats = XpCalculator.getGlobalStats(history, mangas, data.sites || []);
    const totalXP = globalStats.totalXP;
    const rank = globalStats.rank;

    // 2. Configuração do Canvas (500 x 750)
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 500;
    canvas.height = 750;
    ctx.imageSmoothingEnabled = true;

    // 3. Fundo Gradiente Neon
    const bgGradient = ctx.createLinearGradient(0, 0, 500, 750);
    bgGradient.addColorStop(0, '#00d2ff');
    bgGradient.addColorStop(0.5, '#9d50bb');
    bgGradient.addColorStop(1, '#f06292');
    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, 500, 750);

    // Textura sutil
    ctx.globalAlpha = 0.05;
    for (let i = 0; i < 1000; i++) {
      const x = Math.random() * 500;
      const y = Math.random() * 750;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, 1, 1);
    }
    ctx.globalAlpha = 1.0;

    // 4. Borda do Card
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 15;
    this.drawRoundedRect(ctx, 20, 20, 460, 710, 30);
    ctx.stroke();

    // 5. Corpo Glassmorphism
    ctx.fillStyle = 'rgba(15, 17, 26, 0.88)';
    this.drawRoundedRect(ctx, 35, 35, 430, 680, 20);
    ctx.fill();

    // 6. Imagens de Cabeçalho e Ícone de Patente
    const logoImg = new Image();
    logoImg.src = 'icons/logo_horizontal.png';

    const rankIconImg = new Image();
    rankIconImg.src = `icons/patentes_icons/${rank.icon}`;

    await Promise.all([
      new Promise(resolve => { logoImg.onload = resolve; logoImg.onerror = resolve; }),
      new Promise(resolve => { rankIconImg.onload = resolve; rankIconImg.onerror = resolve; })
    ]);

    const headerY = 38;
    if (logoImg.complete && logoImg.naturalWidth > 0) {
      const maxLogoWidth = 280;
      const logoScale = Math.min(maxLogoWidth / logoImg.naturalWidth, 58 / logoImg.naturalHeight);
      const logoWidth = logoImg.naturalWidth * logoScale;
      const logoHeight = logoImg.naturalHeight * logoScale;

      const cardText = 'CARD';
      ctx.font = 'bold 30px Outfit, sans-serif';
      const textWidth = ctx.measureText(cardText).width;
      const spacing = 18;
      const totalHeaderWidth = logoWidth + spacing + textWidth;
      const startX = (500 - totalHeaderWidth) / 2;
      const centerY = headerY + (logoHeight / 2);

      ctx.drawImage(logoImg, startX, headerY, logoWidth, logoHeight);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.fillText(cardText, startX + logoWidth + spacing, centerY + 8);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MANGA TRACKER CARD', 250, headerY + 20);
    }

    // 6.5 Identidade do Leitor (Nick + Patente)
    const identityBoxY = 104;
    const identityBoxHeight = 96;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    this.drawRoundedRect(ctx, 50, identityBoxY, 400, identityBoxHeight, 15);
    ctx.fill();

    // Nickname
    const identityY = identityBoxY + 31;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px Outfit, sans-serif';
    ctx.fillText(readerName.toUpperCase(), 250, identityY);

    // Badge de Patente
    const badgeText = `${rank.patente} | ${totalXP} XP`;
    ctx.font = '700 16px Outfit, sans-serif';
    const badgeTextWidth = ctx.measureText(badgeText).width;
    const badgeIconSize = 18;
    const badgeGap = 8;
    const badgeInnerPaddingX = 12;

    const badgeWidth = badgeInnerPaddingX + badgeIconSize + badgeGap + badgeTextWidth + badgeInnerPaddingX;
    const badgeX = (500 - badgeWidth) / 2;
    const badgeY = identityBoxY + 38;

    const badgeGrad = ctx.createLinearGradient(badgeX, 0, badgeX + badgeWidth, 0);
    badgeGrad.addColorStop(0, '#00d2ff');
    badgeGrad.addColorStop(1, '#9d50bb');
    ctx.fillStyle = badgeGrad;
    this.drawRoundedRect(ctx, badgeX, badgeY, badgeWidth, 34, 17);
    ctx.fill();

    if (rankIconImg.complete && rankIconImg.naturalWidth > 0) {
      const offCanvas = document.createElement('canvas');
      offCanvas.width = badgeIconSize;
      offCanvas.height = badgeIconSize;
      const offCtx = offCanvas.getContext('2d');

      offCtx.drawImage(rankIconImg, 0, 0, badgeIconSize, badgeIconSize);
      offCtx.globalCompositeOperation = 'source-in';
      offCtx.fillStyle = '#ffffff';
      offCtx.fillRect(0, 0, badgeIconSize, badgeIconSize);

      ctx.drawImage(offCanvas, badgeX + badgeInnerPaddingX, badgeY + 8);
    }

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(badgeText, badgeX + badgeInnerPaddingX + badgeIconSize + badgeGap, badgeY + 23);

    // Descrição da Patente
    const descY = badgeY + 47;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = 'italic 12px Outfit, sans-serif';
    ctx.fillText(rank.descricao, 250, descY);

    // 7. Estatísticas Principais
    const mainStats = [
      { label: isEnActive ? 'Monday to Sunday' : 'Segunda a Domingo', value: weekCount, color: '#00d2ff', title: isEnActive ? 'WEEKLY' : 'NA SEMANA' },
      { label: isEnActive ? 'Last 30 Days' : 'Últimos 30 Dias', value: monthCount, color: '#9d50bb', title: isEnActive ? 'MONTHLY' : 'NO MÊS' },
      { label: isEnActive ? 'Current Year' : 'Ano Atual', value: yearCount, color: '#f06292', title: isEnActive ? 'ANNUALLY' : 'NO ANO' }
    ];

    let currentY = 210;
    mainStats.forEach(stat => {
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = '10px Outfit, sans-serif';
      ctx.fillText(stat.title, 55, currentY);

      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      this.drawRoundedRect(ctx, 50, currentY + 6, 400, 36, 8);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px Outfit, sans-serif';
      ctx.fillText(stat.value, 65, currentY + 31);
      ctx.font = '12px Outfit, sans-serif';
      ctx.fillText(isEnActive ? 'chapters read' : 'capítulos lidos', 125, currentY + 31);

      currentY += 58;
    });

    // 8. Média Diária
    currentY = 390;
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    this.drawRoundedRect(ctx, 50, currentY, 400, 40, 10);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#00d2ff';
    ctx.font = 'bold 15px Outfit, sans-serif';
    ctx.fillText(isEnActive ? `AVERAGE OF ${avgPerDay} READ PER DAY` : `MÉDIA DE ${avgPerDay} LIDOS POR DIA`, 250, currentY + 26);

    // 8.5 Contagem de Status
    const statusY = 460;
    ctx.font = 'bold 14px Outfit, sans-serif';
    const sTexts = [
      { label: (t('filter_status_reading') || 'Lendo').toUpperCase(), count: statusCounts['lendo'] || 0, color: '#00d2ff' },
      { label: (t('filter_status_read') || 'Lido').toUpperCase(), count: statusCounts['lido'] || 0, color: '#4ade80' },
      { label: (t('filter_status_want_to_read') || 'Vou Ler').toUpperCase(), count: statusCounts['vou ler'] || 0, color: '#fbbf24' },
      { label: (t('filter_status_dropped') || 'Dropei').toUpperCase(), count: statusCounts['dropei'] || 0, color: '#f87171' }
    ];

    let totalTextWidth = 0;
    const sSizes = sTexts.map(s => {
      const wLabel = ctx.measureText(s.label).width;
      const wCount = ctx.measureText(s.count.toString()).width;
      const wTotal = wLabel + 4 + wCount;
      totalTextWidth += wTotal;
      return { label: s.label, count: s.count, color: s.color, wLabel, wTotal };
    });

    const targetRowWidth = 390;
    const gapBetweenItems = (targetRowWidth - totalTextWidth) / 3;

    let currentStatusX = 55;
    sSizes.forEach(s => {
      ctx.textAlign = 'left';
      ctx.fillStyle = s.color;
      ctx.fillText(s.label, currentStatusX, statusY);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(s.count, currentStatusX + s.wLabel + 4, statusY);
      currentStatusX += s.wTotal + gapBetweenItems;
    });

    // 9. Top 5 Mangás
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f06292';
    ctx.font = 'bold 15px Outfit, sans-serif';
    ctx.fillText(isEnActive ? 'TOP 5 MOST READ MANGA' : 'TOP 5 MANGÁS MAIS LIDOS', 55, 495);

    ctx.font = '13px Outfit, sans-serif';
    topMangas.forEach(([title, count], idx) => {
      const y = 525 + (idx * 22);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      const posText = isEnActive ? `${idx + 1}` : `${idx + 1}º`;
      ctx.fillText(`${posText} ${this.truncateString(title, 35)}`, 55, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${count} ${isEnActive ? 'read' : 'lidos'}`, 445, y);
      ctx.textAlign = 'left';
    });

    // 10. Links e Rodapé Oficial
    ctx.textAlign = 'center';
    const footerStartY = 645;

    ctx.fillStyle = '#00d2ff';
    ctx.font = 'bold 18px Outfit, sans-serif';
    ctx.fillText(isEnActive ? '🛍️ CHROME WEB STORE (OFFICIAL) FREE' : '🛍️ CHROME WEB STORE (OFICIAL) FREE', 250, footerStartY);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px Outfit, sans-serif';
    ctx.fillText('Search: Manga Tracker - Personal Library Journal', 250, footerStartY + 21);

    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = '12px Outfit, sans-serif';
    ctx.fillText('github.com/CriaTattoo/manga_tracker_extension', 250, footerStartY + 42);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.font = '12px Outfit, sans-serif';
    ctx.fillText(`Manga Tracker v${APP_VERSION} • ${isEnActive ? 'Generated on' : 'Gerado em'} ${new Date().toLocaleDateString(isEnActive ? 'en-US' : 'pt-BR')}`, 250, 706);

    // 11. Disparo de Download
    try {
      const link = document.createElement('a');
      const pad = (n) => String(n).padStart(2, '0');
      const y = now.getFullYear();
      const m = pad(now.getMonth() + 1);
      const d = pad(now.getDate());
      const hh = pad(now.getHours());
      const mm = pad(now.getMinutes());
      const ts = `${y}.${m}.${d}_${hh}-${mm}`;
      const safeNick = (readerName && readerName.trim() && readerName.trim() !== 'Leitor')
        ? readerName.trim().replace(/[\\/:*?"<>|\s]+/g, '_')
        : 'Backup';
      link.download = `MTCARD_${safeNick}_${ts}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      notify(t('notify_card_generated') || '🚀 Card gerado com sucesso!');
    } catch (err) {
      console.error('CardGenerator: Erro ao gerar imagem:', err);
      notify(t('notify_card_error') || 'Erro ao gerar imagem. Verifique as permissões.', true);
    }
  }
};

if (typeof window !== 'undefined') {
  window.CardGenerator = CardGenerator;
}
