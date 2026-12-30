import { formatDateShort } from './engine.js';

export function svgProgressRing(percent, size = 108, stroke = 9, color = 'var(--sail)') {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - clamped / 100);

  return `
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
      <circle
        cx="${cx}" cy="${cy}" r="${r}"
        fill="none"
        stroke="rgba(237, 230, 216, 0.10)"
        stroke-width="${stroke}"
      />
      <circle
        cx="${cx}" cy="${cy}" r="${r}"
        fill="none"
        stroke="${color}"
        stroke-width="${stroke}"
        stroke-linecap="round"
        stroke-dasharray="${circ.toFixed(2)}"
        stroke-dashoffset="${offset.toFixed(2)}"
        transform="rotate(-90 ${cx} ${cy})"
      />
    </svg>
  `;
}

export function svgSparkline(values = [], color = '#ede6d8', height = 44) {
  const w = 160;
  const h = height;
  const nums = values.filter((v) => Number.isFinite(v));

  if (nums.length < 2) {
    return `
      <svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
        <line x1="6" y1="${h / 2}" x2="${w - 6}" y2="${h / 2}" stroke="rgba(237,230,216,0.16)" stroke-width="2" stroke-dasharray="4 4"/>
      </svg>
    `;
  }

  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const span = max - min || 1;
  const padX = 6;
  const padY = 6;

  const coords = nums.map((v, i) => {
    const x = padX + (i / (nums.length - 1)) * (w - padX * 2);
    const y = h - padY - ((v - min) / span) * (h - padY * 2);
    return [x, y];
  });

  const line = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `${line} L${coords[coords.length - 1][0].toFixed(1)},${h} L${coords[0][0].toFixed(1)},${h} Z`;
  const last = coords[coords.length - 1];
  const gradId = `sg_${Math.random().toString(36).slice(2, 7)}`;

  return `
    <svg viewBox="0 0 ${w} ${h}" aria-hidden="true">
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${color}" stop-opacity="0.22"/>
          <stop offset="100%" stop-color="${color}" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <path d="${area}" fill="url(#${gradId})"/>
      <path d="${line}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="3.4" fill="${color}"/>
    </svg>
  `;
}

// Grafico de barras semanal (Seg-Dom) estilo MacroFactor
export function svgWeeklyBars(weekItems = []) {
  const w = 340;
  const h = 136;
  const padTop = 14;
  const padBottom = 24;
  const chartH = h - padTop - padBottom;

  const maxVal = Math.max(
    1000,
    ...weekItems.map((d) => Math.max(d.kcal || 0, d.target || 0))
  ) * 1.1;

  const colW = w / Math.max(1, weekItems.length);
  const barW = 20;

  const avgTarget = weekItems.length
    ? weekItems.reduce((acc, d) => acc + (d.target || 0), 0) / weekItems.length
    : 0;
  const targetY = padTop + chartH - (avgTarget / maxVal) * chartH;

  const bars = weekItems
    .map((d, i) => {
      const cx = i * colW + colW / 2;
      const val = Math.max(0, d.kcal || 0);
      const barH = Math.max(val > 0 ? 5 : 0, (val / maxVal) * chartH);
      const y = padTop + chartH - barH;
      const over = d.target > 0 && val > d.target * 1.08;
      const fill = d.isToday
        ? '#ede6d8'
        : over
          ? '#c94a4a'
          : val > 0
            ? '#9c8674'
            : 'rgba(237,230,216,0.08)';

      return `
        <rect x="${(cx - barW / 2).toFixed(1)}" y="${padTop}" width="${barW}" height="${chartH}" rx="7" fill="rgba(237,230,216,0.05)"/>
        ${barH > 0 ? `<rect x="${(cx - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW}" height="${barH.toFixed(1)}" rx="7" fill="${fill}"/>` : ''}
        <text x="${cx.toFixed(1)}" y="${h - 6}" text-anchor="middle" fill="${d.isToday ? '#ede6d8' : '#988d81'}" font-size="10.5" font-weight="${d.isToday ? '800' : '600'}">${d.label}</text>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Calorias na semana">
      <line x1="6" y1="${targetY.toFixed(1)}" x2="${w - 6}" y2="${targetY.toFixed(1)}" stroke="rgba(237,230,216,0.28)" stroke-width="1.2" stroke-dasharray="4 4"/>
      ${bars}
    </svg>
  `;
}

// Balanco Energetico (ultimos 14 dias: consumido vs gasto ou meta)
export function svgEnergyBalance(days = [], refKcal = 2200) {
  const w = 340;
  const h = 136;
  const padTop = 14;
  const padBottom = 22;
  const chartH = h - padTop - padBottom;

  const maxVal = Math.max(
    1200,
    refKcal * 1.15,
    ...days.map((d) => d.kcal || 0)
  ) * 1.08;

  const refY = padTop + chartH - (refKcal / maxVal) * chartH;
  const colW = w / Math.max(1, days.length);
  const barW = Math.min(14, Math.max(7, colW * 0.55));

  const bars = days
    .map((d, i) => {
      const cx = i * colW + colW / 2;
      const val = d.kcal || 0;
      const bh = val > 0 ? Math.max(4, (val / maxVal) * chartH) : 0;
      const y = padTop + chartH - bh;
      const fill = val === 0 ? 'rgba(237,230,216,0.06)' : val <= refKcal ? '#ede6d8' : '#9c8674';
      const showLabel = i === 0 || i === Math.floor(days.length / 2) || i === days.length - 1;

      return `
        <rect x="${(cx - barW / 2).toFixed(1)}" y="${padTop}" width="${barW.toFixed(1)}" height="${chartH}" rx="4" fill="rgba(237,230,216,0.04)"/>
        ${bh > 0 ? `<rect x="${(cx - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="4" fill="${fill}"/>` : ''}
        ${showLabel ? `<text x="${cx.toFixed(1)}" y="${h - 5}" text-anchor="middle" fill="#988d81" font-size="9.5" font-weight="600">${formatDateShort(d.date)}</text>` : ''}
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Balanço energético">
      <line x1="4" y1="${refY.toFixed(1)}" x2="${w - 4}" y2="${refY.toFixed(1)}" stroke="#6f9e75" stroke-opacity="0.7" stroke-width="1.4" stroke-dasharray="4 4"/>
      ${bars}
    </svg>
  `;
}

// Grafico duplo Peso da Balanca vs Peso Tendencia
export function svgWeightTrendChart(series = [], targetWeight = null) {
  const w = 360;
  const h = 190;
  const padL = 38;
  const padR = 12;
  const padT = 14;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  if (!series.length) {
    return `
      <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Gráfico de peso">
        <text x="${w / 2}" y="${h / 2}" text-anchor="middle" fill="#988d81" font-size="12" font-weight="600">Registre seu peso para ver a tendência</text>
      </svg>
    `;
  }

  const allVals = series.flatMap((p) => [p.scale, p.trend]);
  if (Number.isFinite(targetWeight) && targetWeight > 20) {
    const cur = series[series.length - 1].trend;
    // Mostra linha da meta se estiver proxima (ate 8kg) para nao achatar a curva
    if (Math.abs(targetWeight - cur) <= 8) allVals.push(targetWeight);
  }

  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const margin = Math.max(0.4, (rawMax - rawMin) * 0.18);
  const min = rawMin - margin;
  const max = rawMax + margin;
  const span = max - min || 1;

  const xAt = (i) =>
    series.length === 1 ? padL + plotW / 2 : padL + (i / (series.length - 1)) * plotW;
  const yAt = (v) => padT + plotH - ((v - min) / span) * plotH;

  // Linhas de grade horizontais (3 niveis)
  const ticks = [max, (max + min) / 2, min];
  const grid = ticks
    .map((val) => {
      const y = yAt(val);
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="rgba(237,230,216,0.07)" stroke-width="1"/>
        <text x="${padL - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" fill="#988d81" font-size="10" font-weight="600">${val.toFixed(1)}</text>
      `;
    })
    .join('');

  // Linha da meta (se visivel no range)
  let targetLine = '';
  if (Number.isFinite(targetWeight) && targetWeight >= min && targetWeight <= max) {
    const ty = yAt(targetWeight);
    targetLine = `
      <line x1="${padL}" y1="${ty.toFixed(1)}" x2="${w - padR}" y2="${ty.toFixed(1)}" stroke="#6f9e75" stroke-opacity="0.6" stroke-width="1.3" stroke-dasharray="4 4"/>
      <text x="${w - padR}" y="${(ty - 4).toFixed(1)}" text-anchor="end" fill="#6f9e75" font-size="9.5" font-weight="700">Meta ${targetWeight.toFixed(1)} kg</text>
    `;
  }

  // Traco fino do peso da balanca + pontos
  const scalePath = series
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(1)},${yAt(p.scale).toFixed(1)}`)
    .join(' ');
  const scaleDots = series
    .map(
      (p, i) =>
        `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(p.scale).toFixed(1)}" r="${series.length > 35 ? 2 : 2.8}" fill="#9c8674" fill-opacity="0.72"/>`
    )
    .join('');

  // Curva principal do Peso Tendencia
  const trendPath = series
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(1)},${yAt(p.trend).toFixed(1)}`)
    .join(' ');
  const trendArea = `${trendPath} L${xAt(series.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)} L${xAt(0).toFixed(1)},${(padT + plotH).toFixed(1)} Z`;

  const lastIdx = series.length - 1;
  const xLabels = [0, Math.floor(lastIdx / 2), lastIdx]
    .filter((v, idx, arr) => arr.indexOf(v) === idx)
    .map(
      (idx) =>
        `<text x="${xAt(idx).toFixed(1)}" y="${h - 6}" text-anchor="${idx === 0 ? 'start' : idx === lastIdx ? 'end' : 'middle'}" fill="#988d81" font-size="10" font-weight="600">${formatDateShort(series[idx].date)}</text>`
    )
    .join('');

  const gradId = `wt_${Math.random().toString(36).slice(2, 7)}`;

  return `
    <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Peso da balança e peso tendência">
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ede6d8" stop-opacity="0.18"/>
          <stop offset="100%" stop-color="#ede6d8" stop-opacity="0"/>
        </linearGradient>
      </defs>
      ${grid}
      ${targetLine}
      ${series.length > 1 ? `<path d="${scalePath}" fill="none" stroke="rgba(156,134,116,0.35)" stroke-width="1.2"/>` : ''}
      ${scaleDots}
      ${series.length > 1 ? `<path d="${trendArea}" fill="url(#${gradId})"/>` : ''}
      ${series.length > 1 ? `<path d="${trendPath}" fill="none" stroke="#ede6d8" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
      <circle cx="${xAt(lastIdx).toFixed(1)}" cy="${yAt(series[lastIdx].trend).toFixed(1)}" r="4" fill="#ede6d8"/>
      ${xLabels}
    </svg>
  `;
}

// Grafico de linha generico (TDEE e Medidas Corporais)
export function svgLineChart(points = [], options = {}) {
  const {
    color = '#ede6d8',
    decimals = 0,
    emptyText = 'Sem dados suficientes'
  } = options;

  const w = 360;
  const h = 164;
  const padL = 42;
  const padR = 12;
  const padT = 14;
  const padB = 24;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  if (!points.length) {
    return `
      <svg viewBox="0 0 ${w} ${h}" role="img">
        <text x="${w / 2}" y="${h / 2}" text-anchor="middle" fill="#988d81" font-size="12" font-weight="600">${emptyText}</text>
      </svg>
    `;
  }

  const vals = points.map((p) => p.value);
  const rawMin = Math.min(...vals);
  const rawMax = Math.max(...vals);
  const margin = Math.max(decimals === 0 ? 40 : 0.5, (rawMax - rawMin) * 0.2);
  const min = rawMin - margin;
  const max = rawMax + margin;
  const span = max - min || 1;

  const xAt = (i) =>
    points.length === 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;
  const yAt = (v) => padT + plotH - ((v - min) / span) * plotH;

  const ticks = [max, (max + min) / 2, min];
  const grid = ticks
    .map((val) => {
      const y = yAt(val);
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="rgba(237,230,216,0.07)" stroke-width="1"/>
        <text x="${padL - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" fill="#988d81" font-size="10" font-weight="600">${val.toFixed(decimals)}</text>
      `;
    })
    .join('');

  const path = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(1)},${yAt(p.value).toFixed(1)}`)
    .join(' ');
  const area = `${path} L${xAt(points.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)} L${xAt(0).toFixed(1)},${(padT + plotH).toFixed(1)} Z`;

  const lastIdx = points.length - 1;
  const xLabels = [0, lastIdx]
    .filter((v, idx, arr) => arr.indexOf(v) === idx)
    .map(
      (idx) =>
        `<text x="${xAt(idx).toFixed(1)}" y="${h - 6}" text-anchor="${idx === 0 ? 'start' : 'end'}" fill="#988d81" font-size="10" font-weight="600">${formatDateShort(points[idx].date)}</text>`
    )
    .join('');

  const gradId = `lc_${Math.random().toString(36).slice(2, 7)}`;

  return `
    <svg viewBox="0 0 ${w} ${h}" role="img">
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${color}" stop-opacity="0.20"/>
          <stop offset="100%" stop-color="${color}" stop-opacity="0"/>
        </linearGradient>
      </defs>
      ${grid}
      ${points.length > 1 ? `<path d="${area}" fill="url(#${gradId})"/>` : ''}
      ${points.length > 1 ? `<path d="${path}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
      <circle cx="${xAt(lastIdx).toFixed(1)}" cy="${yAt(points[lastIdx].value).toFixed(1)}" r="3.8" fill="${color}"/>
      ${xLabels}
    </svg>
  `;
}
