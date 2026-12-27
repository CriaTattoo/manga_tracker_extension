/**
 * chartRenderer.js — Renderizador Vetorial High DPI em HTML5 Canvas para Gráficos de Leitura
 * Suporte a Múltiplas Granularidades (Dia, Semana, Mês, Ano) e Slider Dinâmico
 */

const ChartRenderer = {
  plots: new WeakMap(),

  pointAt(canvas, x, y) {
    const plot = this.plots.get(canvas);
    if (!plot || x < plot.left - 6 || x > plot.right + 6 || y < plot.top - 6 || y > plot.bottom + 6) return null;
    return plot.points.reduce((best, p) => Math.abs(p.x - x) < Math.abs(best.x - x) ? p : best);
  },

  historyBucketCache: new WeakMap(),

  getHistoryBucketCounts(history, granularity) {
    const source = Array.isArray(history) ? history : [];
    const now = new Date();
    const dateKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
    const cached = this.historyBucketCache.get(source);
    if (cached && cached.dateKey === dateKey && Date.now() - cached.cachedAt < 60_000 && cached.byGranularity.has(granularity)) {
      return cached.byGranularity.get(granularity);
    }

    const counts = new Map();
    source.forEach(item => {
      const timestamp = XpCalculator.getReadTimestamp(item);
      if (!Number.isFinite(timestamp) || timestamp > now.getTime()) return;
      const readDate = new Date(timestamp);

      let bucketStart;
      if (granularity === 'day') {
        bucketStart = new Date(readDate.getFullYear(), readDate.getMonth(), readDate.getDate());
      } else if (granularity === 'month') {
        bucketStart = new Date(readDate.getFullYear(), readDate.getMonth(), 1);
      } else if (granularity === 'year') {
        bucketStart = new Date(readDate.getFullYear(), 0, 1);
      } else {
        bucketStart = XpCalculator.getMondayOfWeek(readDate);
      }

      const key = bucketStart.getTime();
      counts.set(key, (counts.get(key) || 0) + XpCalculator.getChapterCount(item));
    });

    const entry = cached && cached.dateKey === dateKey
      ? cached
      : { dateKey, cachedAt: Date.now(), byGranularity: new Map() };
    entry.cachedAt = Date.now();
    entry.byGranularity.set(granularity, counts);
    this.historyBucketCache.set(source, entry);
    return counts;
  },

  invalidateHistoryCache(history) {
    if (Array.isArray(history)) this.historyBucketCache.delete(history);
  },

  /**
   * Helper para atualizar os limites e texto do slider dinâmico
   */
  updateSliderConfig(granularity = 'week') {
    const slider = document.getElementById('chartRangeSlider');
    const badge = document.getElementById('chartRangeBadge');
    if (!slider || !badge) return;

    const isEn = typeof window.I18n !== 'undefined' ? window.I18n.isEn() : false;

    if (granularity === 'day') {
      slider.min = '1';
      slider.max = '90';
      const value = parseInt(slider.value, 10);
      if (!Number.isFinite(value) || value > 90 || value < 1) slider.value = '30';
      badge.textContent = `${slider.value} ${isEn ? (slider.value === '1' ? 'day' : 'days') : (slider.value === '1' ? 'dia' : 'dias')}`;
    } else if (granularity === 'month') {
      slider.min = '1';
      slider.max = '36';
      const value = parseInt(slider.value, 10);
      if (!Number.isFinite(value) || value > 36 || value < 1) slider.value = '12';
      badge.textContent = `${slider.value} ${isEn ? (slider.value === '1' ? 'month' : 'months') : (slider.value === '1' ? 'mês' : 'meses')}`;
    } else if (granularity === 'year') {
      slider.min = '1';
      slider.max = '5';
      const value = parseInt(slider.value, 10);
      if (!Number.isFinite(value) || value > 5 || value < 1) slider.value = '3';
      badge.textContent = `${slider.value} ${isEn ? (slider.value === '1' ? 'year' : 'years') : (slider.value === '1' ? 'ano' : 'anos')}`;
    } else {
      // week
      slider.min = '1';
      slider.max = '60';
      const value = parseInt(slider.value, 10);
      if (!Number.isFinite(value) || value > 60 || value < 1) slider.value = '12';
      badge.textContent = `${slider.value} ${isEn ? (slider.value === '1' ? 'week' : 'weeks') : (slider.value === '1' ? 'semana' : 'semanas')}`;
    }
  },

  /**
   * Renderiza o gráfico vetorial no canvas com base na granularidade e alcance selecionados
   */
  renderWeeklyReadsChart(canvas, historyData) {
    if (!canvas) return;

    const locale = typeof window.I18n !== 'undefined' ? window.I18n.getLocale() : 'pt-BR';
    const isEnLang = typeof window.I18n !== 'undefined' ? window.I18n.isEn() : false;

    const granularitySelect = document.getElementById('chartGranularitySelect');
    const granularity = granularitySelect ? granularitySelect.value : 'week';

    const rangeSlider = document.getElementById('chartRangeSlider');
    this.updateSliderConfig(granularity);
    const configuredRange = rangeSlider ? parseInt(rangeSlider.value, 10) : 12;
    const rangeCount = Number.isFinite(configuredRange) && configuredRange > 0 ? configuredRange : 12;

    let chartPoints = [];
    const now = new Date();
    const history = Array.isArray(historyData) ? historyData : [];
    const countsByBucket = this.getHistoryBucketCounts(history, granularity);

    if (granularity === 'day') {
      for (let i = rangeCount - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const startOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
        const endOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

        const count = countsByBucket.get(startOfDay.getTime()) || 0;

        const label = d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' });
        const tooltipTitle = d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
        const tooltipValue = isEnLang ? `${count} chapters read` : `${count} capítulos lidos`;

        chartPoints.push({ start: startOfDay, end: endOfDay, count, label, tooltipTitle, tooltipValue });
      }
    } else if (granularity === 'month') {
      for (let i = rangeCount - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const startOfMonth = new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);
        const endOfMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);

        const count = countsByBucket.get(startOfMonth.getTime()) || 0;

        const label = d.toLocaleDateString(locale, { month: 'short', year: '2-digit' }).replace('.', '');
        const tooltipTitle = d.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
        const tooltipValue = isEnLang ? `${count} chapters read` : `${count} capítulos lidos`;

        chartPoints.push({ start: startOfMonth, end: endOfMonth, count, label, tooltipTitle, tooltipValue });
      }
    } else if (granularity === 'year') {
      for (let i = rangeCount - 1; i >= 0; i--) {
        const yearVal = now.getFullYear() - i;
        const startOfYear = new Date(yearVal, 0, 1, 0, 0, 0, 0);
        const endOfYear = new Date(yearVal, 11, 31, 23, 59, 59, 999);

        const count = countsByBucket.get(startOfYear.getTime()) || 0;

        const label = String(yearVal);
        const tooltipTitle = isEnLang ? `Year ${yearVal}` : `Ano ${yearVal}`;
        const tooltipValue = isEnLang ? `${count} chapters read` : `${count} capítulos lidos`;

        chartPoints.push({ start: startOfYear, end: endOfYear, count, label, tooltipTitle, tooltipValue });
      }
    } else {
      // granularity === 'week'
      const currentMonday = XpCalculator.getMondayOfWeek(now);

      for (let i = rangeCount - 1; i >= 0; i--) {
        const startOfWeek = new Date(currentMonday);
        startOfWeek.setDate(startOfWeek.getDate() - i * 7);
        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(endOfWeek.getDate() + 6);
        endOfWeek.setHours(23, 59, 59, 999);

        const count = countsByBucket.get(startOfWeek.getTime()) || 0;

        const label = startOfWeek.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' });
        const tooltipTitle = `${startOfWeek.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' })} — ${endOfWeek.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' })}`;
        const tooltipValue = isEnLang ? `${count} chapters read` : `${count} capítulos lidos`;

        chartPoints.push({ start: startOfWeek, end: endOfWeek, count, label, tooltipTitle, tooltipValue });
      }
    }

    // Se houver apenas 1 ponto histórico, duplicar para desenhar linha
    if (chartPoints.length === 1) {
      const single = chartPoints[0];
      chartPoints = [
        { ...single, count: single.count, label: single.label },
        { ...single, count: single.count, label: single.label }
      ];
    }

    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const parentRect = canvas.parentElement ? canvas.parentElement.getBoundingClientRect() : { width: 800, height: 320 };
    const rect = canvas.getBoundingClientRect();

    const width = Math.max(300, rect.width || parentRect.width || 800);
    const height = Math.max(200, rect.height || parentRect.height || 320);

    // Ajustar tamanho real de pixels para Retina High-DPI
    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.scale(dpr, dpr);

    const padding = { top: 30, right: 30, bottom: 42, left: 45 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    const maxCount = Math.max(5, ...chartPoints.map(p => p.count));
    const yMax = Math.ceil(maxCount * 1.15);

    // Grade Horizontal
    const yTicks = 4;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#64748b';
    ctx.font = '500 11px Outfit, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (let i = 0; i <= yTicks; i++) {
      const yVal = Math.round((yMax / yTicks) * i);
      const yPos = padding.top + chartHeight - (chartHeight / yTicks) * i;

      ctx.beginPath();
      ctx.moveTo(padding.left, yPos);
      ctx.lineTo(padding.left + chartWidth, yPos);
      ctx.stroke();

      ctx.fillText(yVal.toString(), padding.left - 10, yPos);
    }

    // Calcular Coordenadas X e Y
    const n = chartPoints.length;
    const stepX = chartWidth / (n - 1 || 1);

    const points = chartPoints.map((p, idx) => ({
      x: padding.left + idx * stepX,
      y: padding.top + chartHeight - (p.count / yMax) * chartHeight,
      data: p
    }));

    // Animação progressiva
    let animPercent = parseFloat(canvas.dataset.animPercent || '1');
    if (isNaN(animPercent) || animPercent < 0) animPercent = 1;

    const animatedPoints = points.map(p => ({
      x: p.x,
      y: padding.top + chartHeight - (p.data.count / yMax) * chartHeight * animPercent,
      data: p.data
    }));

    // Área sob a Curva (Degradê Glow)
    const gradient = ctx.createLinearGradient(0, padding.top, 0, padding.top + chartHeight);
    gradient.addColorStop(0, 'rgba(0, 210, 255, 0.28)');
    gradient.addColorStop(0.6, 'rgba(157, 80, 187, 0.12)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

    ctx.beginPath();
    ctx.moveTo(animatedPoints[0].x, padding.top + chartHeight);
    ctx.lineTo(animatedPoints[0].x, animatedPoints[0].y);

    for (let i = 0; i < animatedPoints.length - 1; i++) {
      const p0 = animatedPoints[i];
      const p1 = animatedPoints[i + 1];
      const cpX = (p0.x + p1.x) / 2;
      ctx.bezierCurveTo(cpX, p0.y, cpX, p1.y, p1.x, p1.y);
    }

    ctx.lineTo(animatedPoints[animatedPoints.length - 1].x, padding.top + chartHeight);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    // Linha Principal Neon
    ctx.beginPath();
    ctx.moveTo(animatedPoints[0].x, animatedPoints[0].y);

    for (let i = 0; i < animatedPoints.length - 1; i++) {
      const p0 = animatedPoints[i];
      const p1 = animatedPoints[i + 1];
      const cpX = (p0.x + p1.x) / 2;
      ctx.bezierCurveTo(cpX, p0.y, cpX, p1.y, p1.x, p1.y);
    }

    ctx.strokeStyle = '#00d2ff';
    ctx.lineWidth = 3;
    ctx.shadowColor = 'rgba(0, 210, 255, 0.6)';
    ctx.shadowBlur = 12;
    ctx.stroke();

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;

    // Rótulos no Eixo X (amostragem inteligente se houver muitos pontos)
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 11px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    const labelSkip = Math.ceil(n / 12);

    animatedPoints.forEach((p, idx) => {
      if (idx % labelSkip === 0 || idx === n - 1) {
        ctx.fillText(p.data.label, p.x, padding.top + chartHeight + 10);
      }
    });

    // Nós / Pontos do Gráfico
    const dotRadius = n > 45 ? 2.5 : 4.5;
    const dotStroke = n > 45 ? 1.5 : 2.5;
    animatedPoints.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, dotRadius, 0, Math.PI * 2);
      ctx.fillStyle = '#0b0e14';
      ctx.fill();
      ctx.strokeStyle = '#00d2ff';
      ctx.lineWidth = dotStroke;
      ctx.stroke();
    });

    // Interatividade: Tooltip no Hover
    const mouseX = parseFloat(canvas.dataset.mouseX || '-1');
    const mouseY = parseFloat(canvas.dataset.mouseY || '-1');

    this.plots.set(canvas, { points: animatedPoints, left: padding.left, right: padding.left + chartWidth,
      top: padding.top, bottom: padding.top + chartHeight });
    const closestPoint = this.pointAt(canvas, mouseX, mouseY);
    if (closestPoint) {
      // Linha Guia Vertical
      ctx.beginPath();
      ctx.setLineDash([4, 4]);
      ctx.moveTo(closestPoint.x, padding.top);
      ctx.lineTo(closestPoint.x, padding.top + chartHeight);
      ctx.strokeStyle = 'rgba(0, 210, 255, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);

      // Ponto Ativo Iluminado
      ctx.beginPath();
      ctx.arc(closestPoint.x, closestPoint.y, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#00d2ff';
      ctx.shadowBlur = 16;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;

      // Card do Tooltip
      const titleText = closestPoint.data.tooltipTitle;
      const valueText = closestPoint.data.tooltipValue;

      ctx.font = '500 11px Outfit, sans-serif';
      const titleW = ctx.measureText(titleText).width;
      ctx.font = 'bold 13px Outfit, sans-serif';
      const valW = ctx.measureText(valueText).width;

      const ttWidth = Math.max(titleW, valW) + 28;
      const ttHeight = 52;

      let ttX = closestPoint.x - ttWidth / 2;
      let ttY = closestPoint.y - ttHeight - 14;

      if (ttX < padding.left) ttX = padding.left;
      if (ttX + ttWidth > width - padding.right) ttX = width - padding.right - ttWidth;
      if (ttY < padding.top) ttY = closestPoint.y + 14;

      // Fundo do Tooltip
      ctx.fillStyle = 'rgba(10, 14, 26, 0.94)';
      ctx.strokeStyle = 'rgba(0, 210, 255, 0.45)';
      ctx.lineWidth = 1;

      ctx.beginPath();
      ctx.roundRect(ttX, ttY, ttWidth, ttHeight, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = '500 11px Outfit, sans-serif';
      ctx.fillText(titleText, ttX + 14, ttY + 10);

      ctx.fillStyle = '#00d2ff';
      ctx.font = 'bold 13px Outfit, sans-serif';
      ctx.fillText(valueText, ttX + 14, ttY + 28);
    }

    ctx.restore();
  },

  animateChart(canvas, historyData) {
    let percent = 0;
    const duration = 300;
    const start = performance.now();
    const self = this;

    function step(timestamp) {
      const elapsed = timestamp - start;
      percent = Math.min(1, elapsed / duration);
      canvas.dataset.animPercent = percent.toString();

      self.renderWeeklyReadsChart(canvas, historyData);

      if (percent < 1) {
        requestAnimationFrame(step);
      }
    }
    requestAnimationFrame(step);
  },

  setupListeners(canvas, getHistoryDataFn, onPeriod) {
    if (!canvas) return;

    canvas.addEventListener('click', e => {
      const rect = canvas.getBoundingClientRect();
      const point = this.pointAt(canvas, e.clientX - rect.left, e.clientY - rect.top);
      if (point && onPeriod) onPeriod(point.data, getHistoryDataFn());
    });

    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      canvas.dataset.mouseX = (e.clientX - rect.left).toString();
      canvas.dataset.mouseY = (e.clientY - rect.top).toString();
      this.renderWeeklyReadsChart(canvas, getHistoryDataFn());
    });

    canvas.addEventListener('mouseleave', () => {
      canvas.dataset.mouseX = '-1';
      canvas.dataset.mouseY = '-1';
      this.renderWeeklyReadsChart(canvas, getHistoryDataFn());
    });

    const chartGranularitySelect = document.getElementById('chartGranularitySelect');
    const chartRangeSlider = document.getElementById('chartRangeSlider');

    chartGranularitySelect?.addEventListener('change', () => {
      delete canvas.dataset.animPercent;
      this.updateSliderConfig(chartGranularitySelect.value);
      this.renderWeeklyReadsChart(canvas, getHistoryDataFn());
    });

    chartRangeSlider?.addEventListener('input', () => {
      delete canvas.dataset.animPercent;
      const granularity = chartGranularitySelect ? chartGranularitySelect.value : 'week';
      this.updateSliderConfig(granularity);
      this.renderWeeklyReadsChart(canvas, getHistoryDataFn());
    });

    window.addEventListener('resize', () => {
      const activeTab = document.querySelector('.nav-tab.active');
      if (activeTab && activeTab.dataset.tab === 'stats') {
        delete canvas.dataset.animPercent;
        this.renderWeeklyReadsChart(canvas, getHistoryDataFn());
      }
    });
  }
};

if (typeof window !== 'undefined') {
  window.ChartRenderer = ChartRenderer;
}
