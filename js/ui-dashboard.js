import { icon } from './icons.js';
import {
  state,
  setTab,
  setSelectedDate,
  setUiPref,
  getDerived,
  getDietEntriesForDate,
  getTargetForDate
} from './state.js';
import {
  todayStr,
  addDays,
  getWeekDates,
  WEEKDAYS_SHORT,
  sumMacros,
  formatMonthShort
} from './engine.js';
import {
  svgProgressRing,
  svgSparkline,
  svgWeeklyBars,
  svgEnergyBalance
} from './charts.js';

function formatSigned(num, unit = '', decimals = 0) {
  const n = Number(num) || 0;
  const sign = n > 0 ? '+' : '';
  return `${sign}${n.toFixed(decimals)}${unit}`;
}

export function renderDashboard() {
  const today = todayStr();
  const { dietDaysMap, weightTrend, expenditure, program, checkIn } = getDerived();
  const todayEntries = getDietEntriesForDate(today);
  const todayTotals = sumMacros(todayEntries);
  const todayTarget = getTargetForDate(today);

  const isRem = state.ui.macroViewMode === 'remaining';
  const viewMode = state.ui.dashCardView || 'daily';

  const kcalPct = todayTarget.kcal > 0 ? Math.round((todayTotals.kcal / todayTarget.kcal) * 100) : 0;
  const kcalDisplay = isRem ? Math.max(0, todayTarget.kcal - todayTotals.kcal) : todayTotals.kcal;
  const kcalOver = isRem && todayTotals.kcal > todayTarget.kcal;

  const macroRow = (label, consumed, target, fillClass) => {
    const pct = target > 0 ? Math.min(100, Math.round((consumed / target) * 100)) : 0;
    const val = isRem ? Math.round(target - consumed) : Math.round(consumed);
    const over = isRem && val < 0;
    return `
      <div class="macro-mini">
        <div class="macro-mini-top">
          <span>${label}</span>
          <b class="${over ? 'muted' : ''}">${over ? `+${Math.abs(val)}g` : `${Math.max(0, val)}g`} <span class="muted">/ ${Math.round(target)}</span></b>
        </div>
        <div class="prog-track">
          <div class="prog-fill ${consumed > target * 1.1 ? 'over' : fillClass}" style="width:${pct}%"></div>
        </div>
      </div>
    `;
  };

  // Dados da semana atual (Seg-Dom)
  const weekDates = getWeekDates(today);
  const weekItems = weekDates.map((ds, i) => {
    const m = sumMacros(dietDaysMap[ds] || []);
    const t = program.days[i] || program.avgMacros;
    return {
      date: ds,
      label: WEEKDAYS_SHORT[i],
      kcal: m.kcal,
      p: m.p,
      c: m.c,
      f: m.f,
      target: t.kcal,
      targetP: t.p,
      targetC: t.c,
      targetF: t.f,
      isToday: ds === today
    };
  });

  const weekConsumedKcal = weekItems.reduce((a, b) => a + b.kcal, 0);
  const weekTargetKcal = weekItems.reduce((a, b) => a + b.target, 0);
  const weekLoggedDays = weekItems.filter((d) => d.kcal > 0).length;

  // Balanco energetico (ultimos 14 dias)
  const last14 = Array.from({ length: 14 }, (_, idx) => {
    const ds = addDays(today, idx - 13);
    return { date: ds, kcal: sumMacros(dietDaysMap[ds] || []).kcal };
  });
  const valid14 = last14.filter((d) => d.kcal >= 400);
  const avgIntake14 = valid14.length
    ? Math.round(valid14.reduce((a, b) => a + b.kcal, 0) / valid14.length)
    : 0;
  const avgBalance14 = valid14.length ? avgIntake14 - expenditure.currentTDEE : 0;

  // Conteudo dinamico do Hero Card
  let heroBody = '';
  if (viewMode === 'weekly') {
    const wDisplay = isRem ? Math.max(0, weekTargetKcal - weekConsumedKcal) : weekConsumedKcal;
    heroBody = `
      <div class="row-between" style="margin-bottom:8px;">
        <div>
          <div class="card-kicker">${isRem ? 'Restante na semana' : 'Consumido na semana'}</div>
          <div class="hero-big">${wDisplay.toLocaleString('pt-BR')}<small>kcal</small></div>
        </div>
        <div style="text-align:right;">
          <div class="muted" style="font-size:12px;font-weight:700;">Meta semanal</div>
          <div class="num" style="font-size:15px;font-weight:800;">${weekTargetKcal.toLocaleString('pt-BR')} kcal</div>
          <div class="muted" style="font-size:11px;">${weekLoggedDays}/7 dias registrados</div>
        </div>
      </div>
      <div class="chart-box">${svgWeeklyBars(weekItems)}</div>
    `;
  } else if (viewMode === 'balance') {
    heroBody = `
      <div class="cols-3" style="margin-bottom:10px;">
        <div>
          <div class="card-kicker">Média 14d</div>
          <div class="num" style="font-size:18px;font-weight:800;">${avgIntake14 || '--'}</div>
        </div>
        <div>
          <div class="card-kicker">Gasto real</div>
          <div class="num" style="font-size:18px;font-weight:800;">${expenditure.currentTDEE}</div>
        </div>
        <div>
          <div class="card-kicker">Saldo/dia</div>
          <div class="num" style="font-size:18px;font-weight:800;color:${avgBalance14 <= 0 ? 'var(--done)' : 'var(--accent)'};">${valid14.length ? formatSigned(avgBalance14) : '--'}</div>
        </div>
      </div>
      <div class="chart-box">${svgEnergyBalance(last14, expenditure.currentTDEE)}</div>
    `;
  } else {
    heroBody = `
      <div class="hero-row">
        <div class="hero-metrics">
          <div>
            <div class="card-kicker">${isRem ? 'Calorias restantes hoje' : 'Calorias consumidas hoje'}</div>
            <div class="hero-big">
              ${kcalOver ? `+${(todayTotals.kcal - todayTarget.kcal).toLocaleString('pt-BR')}` : kcalDisplay.toLocaleString('pt-BR')}
              <small>kcal</small>
            </div>
            <div class="muted" style="font-size:12px;margin-top:3px;font-weight:600;">
              Meta do dia: <span class="num" style="color:var(--ink);">${todayTarget.kcal.toLocaleString('pt-BR')} kcal</span>${todayTarget.isHigh ? ' · Dia alto' : ''}
            </div>
          </div>

          <div class="btn-row">
            <button class="btn primary mini" data-act="quick-add-food" type="button">
              ${icon('plus', 14)} Alimento
            </button>
            <button class="btn mini" data-act="quick-add-weight" type="button">
              ${icon('scale', 14)} Peso hoje
            </button>
          </div>
        </div>

        <div class="ring-wrap">
          ${svgProgressRing(kcalPct, 108, 9, kcalPct > 110 ? 'var(--danger)' : 'var(--sail)')}
          <div class="ring-center">
            <b>${kcalPct}%</b>
            <span>meta</span>
          </div>
        </div>
      </div>

      <div class="macro-grid">
        ${macroRow('Proteína', todayTotals.p, todayTarget.p, 'p')}
        ${macroRow('Carbo', todayTotals.c, todayTarget.c, 'c')}
        ${macroRow('Gordura', todayTotals.f, todayTarget.f, 'f')}
      </div>
    `;
  }

  // Consistencia (14 dias em 2 linhas de 7)
  const weightDateSet = new Set(state.weights.map((w) => w.date));
  const last14Dates = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const weekWeighCount = weekDates.filter((d) => weightDateSet.has(d)).length;
  const weekDietCount = weekDates.filter((d) => (dietDaysMap[d] || []).length > 0).length;

  const weightDotsHtml = last14Dates
    .map((d) => `<span class="habit-dot ${weightDateSet.has(d) ? 'done' : ''}" title="${formatMonthShort(d)}"></span>`)
    .join('');

  const dietDotsHtml = last14Dates
    .map((d) => `<span class="habit-dot ${(dietDaysMap[d] || []).length > 0 ? 'accent' : ''}" title="${formatMonthShort(d)}"></span>`)
    .join('');

  // Sparklines (ultimos 14 pontos)
  const tdeeVals = expenditure.series.slice(-14).map((p) => p.tdee);
  const trendVals = weightTrend.series.slice(-14).map((p) => p.trend);

  // Banner contextual (Onboarding ou Check-in disponivel)
  let topBanner = '';
  if (!state.config.onboardingDone) {
    topBanner = `
      <div class="card row-between" style="border-color:rgba(237,230,216,0.18);">
        <div>
          <div class="card-title">Configure seu plano inicial</div>
          <p class="muted" style="font-size:12px;margin-top:2px;">Defina seu peso, objetivo e ritmo para calcular suas metas.</p>
        </div>
        <button class="btn primary mini" data-act="go-strategy" type="button">Configurar</button>
      </div>
    `;
  } else if (checkIn.isDue) {
    topBanner = `
      <div class="card row-between" style="border-color:rgba(111,158,117,0.38);background:rgba(111,158,117,0.09);">
        <div>
          <div class="card-title">Check-in semanal pronto</div>
          <p class="muted" style="font-size:12px;margin-top:2px;">Revise seu gasto real e atualize suas metas em 1 toque.</p>
        </div>
        <button class="btn primary mini" data-act="go-strategy" type="button">Fazer check-in</button>
      </div>
    `;
  }

  const confLabel =
    expenditure.confidence === 'alta'
      ? 'Calibrado'
      : expenditure.confidence === 'calibrando'
        ? 'Calibrando'
        : 'Estimativa inicial';

  return `
    ${topBanner}
    <div class="grid-2">
      <div class="stack">
        <section class="hero-card">
          <div class="row-between" style="margin-bottom:14px;flex-wrap:wrap;gap:8px;">
            <div class="seg-control" role="tablist">
              <button class="seg-btn ${viewMode === 'daily' ? 'active' : ''}" data-dash-view="daily" type="button">Hoje</button>
              <button class="seg-btn ${viewMode === 'weekly' ? 'active' : ''}" data-dash-view="weekly" type="button">Semana</button>
              <button class="seg-btn ${viewMode === 'balance' ? 'active' : ''}" data-dash-view="balance" type="button">Balanço</button>
            </div>

            ${viewMode !== 'balance' ? `
              <button class="btn mini" data-act="toggle-macro-mode" type="button">
                ${isRem ? 'Restante' : 'Consumido'}
              </button>
            ` : ''}
          </div>

          ${heroBody}
        </section>

        <section class="card">
          <div class="card-head">
            <div>
              <div class="card-title">Resumo da Meta</div>
              <div class="muted" style="font-size:12px;">
                ${state.config.goal.type === 'lose' ? 'Perder peso' : state.config.goal.type === 'gain' ? 'Ganhar massa' : 'Manutenção dinâmica'}
                ${state.config.goal.targetWeight ? ` · Alvo ${Number(state.config.goal.targetWeight).toFixed(1)} kg` : ''}
              </div>
            </div>
            <button class="btn mini" data-act="go-strategy" type="button">
              ${icon('sliders', 13)} Estratégia
            </button>
          </div>
          <div class="cols-3">
            <div class="stat-pill">
              <span>Peso atual</span>
              <b>${weightTrend.latestScale ? `${weightTrend.latestScale.toFixed(1)}` : '--'}</b>
              <small>kg balança</small>
            </div>
            <div class="stat-pill">
              <span>Tendência</span>
              <b>${weightTrend.latestTrend ? `${weightTrend.latestTrend.toFixed(1)}` : '--'}</b>
              <small>${weightTrend.series.length > 1 ? `${formatSigned(weightTrend.delta7d, ' kg', 1)} (7d)` : 'kg média'}</small>
            </div>
            <div class="stat-pill">
              <span>Check-in</span>
              <b>${checkIn.isDue ? 'Hoje' : `${checkIn.daysUntil}d`}</b>
              <small>${checkIn.isDue ? 'disponível' : 'próximo ajuste'}</small>
            </div>
          </div>
        </section>
      </div>

      <div class="stack">
        <div class="section-label">Inteligência & Tendências</div>
        <div class="cols-2">
          <article class="card spark-card" data-act="go-evolution-weight">
            <div class="row-between">
              <span class="card-kicker">Gasto Diário</span>
              <span class="muted">${icon('flame', 15)}</span>
            </div>
            <div class="spark-val">${expenditure.currentTDEE} <span class="muted" style="font-size:12px;font-weight:700;">kcal</span></div>
            <div class="spark-delta">${expenditure.delta14d !== 0 ? `${formatSigned(expenditure.delta14d, ' kcal')} (14d)` : confLabel}</div>
            <div class="chart-box" style="margin-top:8px;">
              ${svgSparkline(tdeeVals, '#9c8674', 42)}
            </div>
          </article>

          <article class="card spark-card" data-act="go-evolution-weight">
            <div class="row-between">
              <span class="card-kicker">Peso Tendência</span>
              <span class="muted">${icon('evolution', 15)}</span>
            </div>
            <div class="spark-val">${weightTrend.latestTrend ? weightTrend.latestTrend.toFixed(1) : '--'} <span class="muted" style="font-size:12px;font-weight:700;">kg</span></div>
            <div class="spark-delta">${weightTrend.series.length > 1 ? `${formatSigned(weightTrend.delta14d, ' kg', 1)} (14d)` : 'Sem histórico'}</div>
            <div class="chart-box" style="margin-top:8px;">
              ${svgSparkline(trendVals, '#ede6d8', 42)}
            </div>
          </article>
        </div>

        <div class="section-label">Consistência (14 dias)</div>
        <div class="cols-2">
          <article class="card">
            <div class="row-between">
              <div>
                <div class="card-title" style="font-size:14px;">Pesagens</div>
                <div class="muted num" style="font-size:12px;font-weight:700;">${weekWeighCount}/7 esta semana</div>
              </div>
              <button class="icon-btn" data-act="quick-add-weight" type="button" title="Registrar peso" aria-label="Registrar peso">
                ${icon('plus', 15)}
              </button>
            </div>
            <div class="habit-dots">${weightDotsHtml}</div>
          </article>

          <article class="card">
            <div class="row-between">
              <div>
                <div class="card-title" style="font-size:14px;">Dieta</div>
                <div class="muted num" style="font-size:12px;font-weight:700;">${weekDietCount}/7 esta semana</div>
              </div>
              <button class="icon-btn" data-act="go-diet" type="button" title="Abrir dieta" aria-label="Abrir dieta">
                ${icon('plus', 15)}
              </button>
            </div>
            <div class="habit-dots">${dietDotsHtml}</div>
          </article>
        </div>
      </div>
    </div>
  `;
}

export function bindDashboardEvents(root, ctx) {
  root.querySelectorAll('[data-dash-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setUiPref('dashCardView', btn.dataset.dashView);
    });
  });

  root.querySelector('[data-act="toggle-macro-mode"]')?.addEventListener('click', () => {
    setUiPref('macroViewMode', state.ui.macroViewMode === 'remaining' ? 'consumed' : 'remaining');
  });

  root.querySelector('[data-act="quick-add-food"]')?.addEventListener('click', () => {
    setSelectedDate(todayStr());
    setTab('diet');
    ctx.openAddFoodModal({ dateStr: todayStr() });
  });

  root.querySelectorAll('[data-act="quick-add-weight"]').forEach((btn) => {
    btn.addEventListener('click', () => ctx.openWeightModal());
  });

  root.querySelector('[data-act="go-diet"]')?.addEventListener('click', () => {
    setSelectedDate(todayStr());
    setTab('diet');
  });

  root.querySelectorAll('[data-act="go-strategy"]').forEach((btn) => {
    btn.addEventListener('click', () => setTab('strategy'));
  });

  root.querySelectorAll('[data-act="go-evolution-weight"]').forEach((el) => {
    el.addEventListener('click', () => {
      setUiPref('evoSection', 'weight');
      setTab('evolution');
    });
  });
}
