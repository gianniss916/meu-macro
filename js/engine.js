export const MEAL_PERIODS = [
  { id: 'cafe', label: 'Café da manhã', startHour: 5, endHour: 10 },
  { id: 'almoco', label: 'Almoço', startHour: 11, endHour: 14 },
  { id: 'lanche', label: 'Lanche', startHour: 15, endHour: 17 },
  { id: 'jantar', label: 'Jantar', startHour: 18, endHour: 21 },
  { id: 'ceia', label: 'Ceia', startHour: 22, endHour: 4 }
];

export const WEEKDAYS_SHORT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

export const ACTIVITY_MULTIPLIERS = {
  sedentario: 1.25,
  leve: 1.4,
  moderado: 1.55,
  ativo: 1.72,
  muito_ativo: 1.88
};

// Datas locais (evita erro de fuso horario perto da meia-noite)
export function toDateStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayStr() {
  return toDateStr(new Date());
}

export function nowTimeStr() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function parseDateStr(str) {
  const [y, m, d] = (str || todayStr()).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(dateStr, delta) {
  const dt = parseDateStr(dateStr);
  dt.setDate(dt.getDate() + delta);
  return toDateStr(dt);
}

export function diffDays(startStr, endStr) {
  const a = parseDateStr(startStr);
  const b = parseDateStr(endStr);
  return Math.round((b - a) / 86400000);
}

export function monthKeyFromDate(dateStr) {
  return (dateStr || todayStr()).slice(0, 7);
}

// 0 = Segunda .. 6 = Domingo
export function weekdayIndex(dateStr) {
  const jsDay = parseDateStr(dateStr).getDay();
  return jsDay === 0 ? 6 : jsDay - 1;
}

export function getWeekDates(refDateStr = todayStr()) {
  const idx = weekdayIndex(refDateStr);
  const monday = addDays(refDateStr, -idx);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function formatDateShort(dateStr) {
  if (!dateStr) return '--/--';
  const [, m, d] = dateStr.split('-');
  return `${d}/${m}`;
}

export function formatDateBR(dateStr) {
  if (!dateStr) return '--/--/----';
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

export function formatMonthShort(dateStr) {
  const months = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const [, m, d] = (dateStr || todayStr()).split('-');
  return `${Number(d)} ${months[Number(m) - 1] || ''}`;
}

// Periodos e agrupamento compacto da linha do tempo
export function inferPeriodFromTime(timeStr = '12:00') {
  const hour = Number((timeStr || '12:00').split(':')[0]);
  if (hour >= 5 && hour <= 10) return 'cafe';
  if (hour >= 11 && hour <= 14) return 'almoco';
  if (hour >= 15 && hour <= 17) return 'lanche';
  if (hour >= 18 && hour <= 21) return 'jantar';
  return 'ceia';
}

export function getPeriodLabel(periodId) {
  const found = MEAL_PERIODS.find((p) => p.id === periodId);
  return found ? found.label : 'Refeição';
}

export function sumMacros(items = []) {
  let kcal = 0;
  let p = 0;
  let c = 0;
  let f = 0;
  for (const it of items) {
    kcal += Number(it.kcal) || 0;
    p += Number(it.p) || 0;
    c += Number(it.c) || 0;
    f += Number(it.f) || 0;
  }
  return {
    kcal: Math.round(kcal),
    p: Math.round(p * 10) / 10,
    c: Math.round(c * 10) / 10,
    f: Math.round(f * 10) / 10
  };
}

// Agrupa itens registrados por (horario + periodo) em ordem cronologica, sem horarios vazios
export function groupEntriesIntoBlocks(entries = []) {
  if (!entries.length) return [];

  const map = new Map();
  for (const item of entries) {
    const time = item.time || '12:00';
    const period = item.period || inferPeriodFromTime(time);
    const key = `${time}__${period}`;
    if (!map.has(key)) {
      map.set(key, {
        key,
        time,
        period,
        label: getPeriodLabel(period),
        items: []
      });
    }
    map.get(key).items.push(item);
  }

  return Array.from(map.values())
    .sort((a, b) => a.time.localeCompare(b.time))
    .map((block) => ({
      ...block,
      totals: sumMacros(block.items)
    }));
}

// Estimativa inicial de gasto energetico (Mifflin-St Jeor)
export function estimateInitialTDEE(profile = {}) {
  const weight = Number(profile.weight) || 75;
  const height = Number(profile.height) || 175;
  const age = Number(profile.age) || 28;
  const sex = profile.sex || 'M';
  const activity = profile.activity || 'moderado';

  const bmr =
    sex === 'F'
      ? 10 * weight + 6.25 * height - 5 * age - 161
      : 10 * weight + 6.25 * height - 5 * age + 5;

  const mult = ACTIVITY_MULTIPLIERS[activity] || 1.55;
  return Math.round(Math.max(1200, Math.min(4800, bmr * mult)));
}

// Peso Tendencia (Media Movel Exponencial estilo MacroFactor)
export function computeWeightTrend(weightEntries = []) {
  if (!weightEntries.length) {
    return {
      series: [],
      latestScale: null,
      latestTrend: null,
      delta7d: 0,
      delta14d: 0,
      delta30d: 0
    };
  }

  // Deduplica por data (mantem ultimo registro do dia) e ordena crescente
  const byDate = new Map();
  for (const w of weightEntries) {
    const val = Number(w.weight ?? w.peso);
    const date = w.date || w.data;
    if (!date || !Number.isFinite(val) || val <= 20 || val >= 300) continue;
    byDate.set(date, val);
  }

  const sorted = Array.from(byDate.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, scale]) => ({ date, scale }));

  if (!sorted.length) {
    return {
      series: [],
      latestScale: null,
      latestTrend: null,
      delta7d: 0,
      delta14d: 0,
      delta30d: 0
    };
  }

  const baseAlpha = 0.14;
  let trend = sorted[0].scale;
  const series = [];

  for (let i = 0; i < sorted.length; i++) {
    const cur = sorted[i];
    if (i > 0) {
      const gap = Math.max(1, Math.min(7, diffDays(sorted[i - 1].date, cur.date)));
      const alpha = 1 - Math.pow(1 - baseAlpha, gap);
      trend = trend + alpha * (cur.scale - trend);
    }
    series.push({
      date: cur.date,
      scale: Math.round(cur.scale * 100) / 100,
      trend: Math.round(trend * 100) / 100
    });
  }

  const latest = series[series.length - 1];
  const findNear = (daysBack) => {
    const target = addDays(latest.date, -daysBack);
    let candidate = series[0];
    for (const pt of series) {
      if (pt.date <= target) candidate = pt;
      else break;
    }
    return candidate;
  };

  const p7 = findNear(7);
  const p14 = findNear(14);
  const p30 = findNear(30);

  return {
    series,
    latestScale: latest.scale,
    latestTrend: latest.trend,
    delta7d: Math.round((latest.trend - p7.trend) * 100) / 100,
    delta14d: Math.round((latest.trend - p14.trend) * 100) / 100,
    delta30d: Math.round((latest.trend - p30.trend) * 100) / 100
  };
}

// Algoritmo adaptativo de Gasto Energetico Real (Expenditure / TDEE)
export function computeExpenditure(profile = {}, weightTrendData, dietDaysMap = {}) {
  const initialTDEE = Number(profile.initialTDEE) || estimateInitialTDEE(profile);
  const wSeries = weightTrendData?.series || [];

  const today = todayStr();
  const startDate = wSeries.length
    ? wSeries[0].date > addDays(today, -90)
      ? wSeries[0].date
      : addDays(today, -90)
    : addDays(today, -13);

  // Mapa rapido de tendencia interpolada por data
  const trendByDate = new Map();
  for (const pt of wSeries) trendByDate.set(pt.date, pt.trend);

  const getTrendAtOrBefore = (dateStr) => {
    let last = null;
    for (const pt of wSeries) {
      if (pt.date <= dateStr) last = pt.trend;
      else break;
    }
    return last;
  };

  let tdee = initialTDEE;
  const series = [];
  let validDaysTotal = 0;

  const totalSpan = Math.max(1, Math.min(95, diffDays(startDate, today) + 1));

  for (let i = 0; i < totalSpan; i++) {
    const curDate = addDays(startDate, i);
    const winStart = addDays(curDate, -13);

    // Coleta calorias validas na janela de 14 dias (>= 500 kcal evita logs parciais)
    let intakeSum = 0;
    let intakeDays = 0;
    for (let d = 0; d < 14; d++) {
      const ds = addDays(winStart, d);
      const dayEntries = dietDaysMap[ds] || [];
      if (dayEntries.length) {
        const dayKcal = sumMacros(dayEntries).kcal;
        if (dayKcal >= 500) {
          intakeSum += dayKcal;
          intakeDays++;
        }
      }
    }

    // Conta pesagens na janela
    let weighIns = 0;
    for (const pt of wSeries) {
      if (pt.date >= winStart && pt.date <= curDate) weighIns++;
    }

    const tStart = getTrendAtOrBefore(winStart);
    const tEnd = getTrendAtOrBefore(curDate);

    if (intakeDays >= 5 && weighIns >= 3 && tStart !== null && tEnd !== null) {
      validDaysTotal++;
      const avgIntake = intakeSum / intakeDays;
      const dailyWeightDelta = (tEnd - tStart) / 14;
      const dailyBalanceKcal = dailyWeightDelta * 7700;
      const observedTDEE = Math.max(1150, Math.min(4800, avgIntake - dailyBalanceKcal));

      // Suavizacao exponencial controlada (max drift diario suave)
      const blended = tdee + 0.14 * (observedTDEE - tdee);
      const maxStep = 28;
      const diff = Math.max(-maxStep, Math.min(maxStep, blended - tdee));
      tdee = tdee + diff;
    }

    series.push({
      date: curDate,
      tdee: Math.round(tdee)
    });
  }

  const currentTDEE = series.length ? series[series.length - 1].tdee : initialTDEE;
  const ref14 = series.length > 14 ? series[series.length - 15].tdee : initialTDEE;
  const confidence =
    validDaysTotal >= 14 ? 'alta' : validDaysTotal >= 4 ? 'calibrando' : 'inicial';

  return {
    currentTDEE,
    initialTDEE,
    delta14d: currentTDEE - ref14,
    confidence,
    series
  };
}

// Calculo de macros diarios a partir das calorias
export function calculateDailyMacros(kcal, weightKg = 75, dietStyle = 'equilibrada', proteinLevel = 'alta') {
  const safeKcal = Math.max(1200, Math.round(kcal));
  const weight = Math.max(40, Number(weightKg) || 75);

  const pMult = proteinLevel === 'moderada' ? 1.6 : proteinLevel === 'extra' ? 2.3 : 2.0;
  let p = Math.round(weight * pMult);
  // Garante que proteina nao ultrapasse 42% das calorias
  p = Math.min(p, Math.round((safeKcal * 0.42) / 4));

  const remainingAfterP = Math.max(200, safeKcal - p * 4);
  let f = 0;
  let c = 0;

  if (dietStyle === 'keto') {
    c = 35;
    f = Math.max(35, Math.round((remainingAfterP - c * 4) / 9));
  } else if (dietStyle === 'low_carb') {
    f = Math.max(Math.round(weight * 0.8), Math.round((safeKcal * 0.38) / 9));
    c = Math.max(40, Math.round((safeKcal - p * 4 - f * 9) / 4));
  } else if (dietStyle === 'low_fat') {
    f = Math.max(Math.round(weight * 0.55), Math.round((safeKcal * 0.2) / 9));
    c = Math.max(50, Math.round((safeKcal - p * 4 - f * 9) / 4));
  } else {
    // Equilibrada
    f = Math.max(Math.round(weight * 0.65), Math.round((safeKcal * 0.27) / 9));
    c = Math.max(50, Math.round((safeKcal - p * 4 - f * 9) / 4));
  }

  return {
    kcal: Math.round(p * 4 + c * 4 + f * 9),
    p,
    c,
    f
  };
}

// Programa semanal completo (Seg-Dom) com suporte a dias de calorias extras
export function buildWeeklyProgram(baseTDEE, goal = {}, profile = {}, latestTrendWeight = null) {
  const type = goal.type || 'maintain';
  const weightKg = latestTrendWeight || Number(profile.weight) || 75;
  const targetWeight = Number(goal.targetWeight) || weightKg;
  const rate =
    type === 'lose'
      ? -Math.abs(Number(goal.rateKgPerWeek) || 0.5)
      : type === 'gain'
        ? Math.abs(Number(goal.rateKgPerWeek) || 0.25)
        : 0;

  let dailyDelta = rate * 1100; // 7700 / 7

  // Manutencao dinamica: pequeno ajuste se tendencia sair da faixa +-0.6kg
  let dynamicNote = '';
  if (type === 'maintain' && latestTrendWeight && goal.targetWeight) {
    const drift = latestTrendWeight - targetWeight;
    if (drift > 0.6) {
      dailyDelta = -140;
      dynamicNote = 'Manutenção dinâmica: leve redução para voltar à faixa alvo.';
    } else if (drift < -0.6) {
      dailyDelta = 140;
      dynamicNote = 'Manutenção dinâmica: leve aumento para voltar à faixa alvo.';
    }
  }

  const floorKcal = profile.sex === 'F' ? 1200 : 1400;
  const avgKcal = Math.max(floorKcal, Math.round(baseTDEE + dailyDelta));
  const dietStyle = goal.dietStyle || 'equilibrada';
  const proteinLevel = goal.proteinLevel || 'alta';
  const highDays = Array.isArray(goal.highDays) ? goal.highDays : [];

  const days = [];
  const hasSplit = highDays.length > 0 && highDays.length < 7;
  const highKcal = hasSplit ? Math.round(avgKcal * 1.12) : avgKcal;
  const lowKcal = hasSplit
    ? Math.max(floorKcal, Math.round((avgKcal * 7 - highKcal * highDays.length) / (7 - highDays.length)))
    : avgKcal;

  for (let i = 0; i < 7; i++) {
    const dayKcal = highDays.includes(i) ? highKcal : lowKcal;
    const macros = calculateDailyMacros(dayKcal, weightKg, dietStyle, proteinLevel);
    days.push({
      dayIndex: i,
      label: WEEKDAYS_SHORT[i],
      isHigh: highDays.includes(i),
      ...macros
    });
  }

  // Data estimada de conclusao
  let estDate = null;
  let estWeeks = null;
  if (type !== 'maintain' && Math.abs(rate) > 0.01) {
    const weightDiff = targetWeight - weightKg;
    if ((type === 'lose' && weightDiff < -0.1) || (type === 'gain' && weightDiff > 0.1)) {
      estWeeks = Math.ceil(Math.abs(weightDiff / rate));
      estDate = addDays(todayStr(), estWeeks * 7);
    }
  }

  return {
    avgKcal,
    avgMacros: calculateDailyMacros(avgKcal, weightKg, dietStyle, proteinLevel),
    days,
    estWeeks,
    estDate,
    dynamicNote
  };
}

// Check-in semanal estilo MacroFactor
export function buildCheckInProposal(config, expenditure, weightTrend) {
  const goal = config.goal || {};
  const profile = config.profile || {};
  const lastCheckIn = config.lastCheckInDate || config.createdAtDate || todayStr();
  const daysSince = diffDays(lastCheckIn, todayStr());
  const daysUntil = Math.max(0, 7 - daysSince);
  const isDue = daysSince >= 7;

  const currentProgramKcal =
    Number(config.program?.avgKcal) ||
    buildWeeklyProgram(expenditure.initialTDEE, goal, profile, weightTrend.latestTrend).avgKcal;

  const idealProgram = buildWeeklyProgram(
    expenditure.currentTDEE,
    goal,
    profile,
    weightTrend.latestTrend
  );

  // Limita ajuste semanal a +-150 kcal por check-in para suavidade
  const rawDiff = idealProgram.avgKcal - currentProgramKcal;
  const clampedDiff = Math.max(-150, Math.min(150, Math.round(rawDiff / 5) * 5));
  const proposedAvgKcal = Math.max(
    profile.sex === 'F' ? 1200 : 1400,
    currentProgramKcal + clampedDiff
  );

  const proposedProgram = buildWeeklyProgram(
    proposedAvgKcal - (idealProgram.avgKcal - expenditure.currentTDEE),
    goal,
    profile,
    weightTrend.latestTrend
  );

  let reason = 'Seu gasto energético segue estável. Manter o plano atual é o melhor caminho.';
  if (expenditure.confidence === 'inicial') {
    reason =
      'Continue registrando dieta e peso por pelo menos 5 a 7 dias para o algoritmo calibrar seu gasto real.';
  } else if (clampedDiff > 15) {
    reason = `Seu gasto real subiu para ${expenditure.currentTDEE} kcal. Sugerimos aumentar +${clampedDiff} kcal/dia para manter o ritmo.`;
  } else if (clampedDiff < -15) {
    reason = `Seu gasto real ajustou para ${expenditure.currentTDEE} kcal. Sugerimos reduzir ${clampedDiff} kcal/dia para continuar evoluindo.`;
  }

  return {
    isDue,
    daysSince,
    daysUntil,
    currentAvgKcal: currentProgramKcal,
    proposedAvgKcal: proposedProgram.avgKcal,
    diffKcal: proposedProgram.avgKcal - currentProgramKcal,
    proposedProgram,
    reason
  };
}
