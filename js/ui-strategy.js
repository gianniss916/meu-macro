import { icon } from './icons.js';
import {
  state,
  getDerived,
  saveProfileAndGoal,
  acceptCheckIn
} from './state.js';
import {
  WEEKDAYS_SHORT,
  todayStr,
  weekdayIndex,
  formatDateBR,
  estimateInitialTDEE,
  buildWeeklyProgram
} from './engine.js';
import { svgProgressRing } from './charts.js';

const GOAL_LABELS = {
  lose: 'Perder peso',
  maintain: 'Manutenção dinâmica',
  gain: 'Ganhar massa'
};

const STYLE_LABELS = {
  equilibrada: 'Equilibrada',
  low_carb: 'Low Carb',
  low_fat: 'Low Fat',
  keto: 'Cetogênica'
};

const ACTIVITY_LABELS = {
  sedentario: 'Sedentário',
  leve: 'Leve (1–2x/sem)',
  moderado: 'Moderado (3–4x/sem)',
  ativo: 'Ativo (5–6x/sem)',
  muito_ativo: 'Muito ativo (diário)'
};

function formatSigned(n, unit = '') {
  const v = Number(n) || 0;
  return `${v > 0 ? '+' : ''}${v}${unit}`;
}

export function renderStrategy() {
  const { weightTrend, expenditure, program, checkIn } = getDerived();
  const { profile, goal, checkInHistory } = state.config;
  const todayIdx = weekdayIndex(todayStr());

  const ringPct = checkIn.isDue ? 100 : Math.min(100, Math.round((checkIn.daysSince / 7) * 100));

  const weekColsHtml = (program.days || [])
    .map(
      (d) => `
      <div class="week-col ${d.dayIndex === todayIdx ? 'today' : ''}">
        <small>${d.label}</small>
        <b>${d.kcal}</b>
        <span style="color:var(--p-color);">P ${d.p}</span>
        <span style="color:var(--c-color);">C ${d.c}</span>
        <span style="color:var(--f-color);">G ${d.f}</span>
      </div>
    `
    )
    .join('');

  const historyHtml = !(checkInHistory && checkInHistory.length)
    ? '<p class="muted" style="font-size:13px;">Nenhum check-in registrado ainda. Seu primeiro ajuste aparece após a primeira semana.</p>'
    : `
      <div class="stack" style="gap:8px;">
        ${checkInHistory
          .slice(0, 10)
          .map(
            (h) => `
          <div class="food-row">
            <div class="food-row-info">
              <div class="food-row-name num">${formatDateBR(h.date)} · Meta ${h.avgKcal} kcal</div>
              <div class="food-row-meta">Gasto: ${h.tdee} kcal · Tendência: ${Number(h.trendWeight || 0).toFixed(1)} kg</div>
            </div>
            <span class="badge ${h.diffKcal === 0 ? '' : h.diffKcal > 0 ? 'done' : 'warn'} num">
              ${h.diffKcal === 0 ? 'Mantido' : `${formatSigned(h.diffKcal, ' kcal')}`}
            </span>
          </div>
        `
          )
          .join('')}
      </div>
    `;

  return `
    <div class="grid-2">
      <div class="stack">
        <section class="hero-card">
          <div class="hero-row">
            <div class="hero-metrics">
              <div>
                <div class="card-kicker">Check-in Semanal</div>
                <h2 style="font-size:19px;font-weight:800;margin-top:3px;">
                  ${checkIn.isDue ? 'Pronto para atualizar' : `Próximo em ${checkIn.daysUntil} ${checkIn.daysUntil === 1 ? 'dia' : 'dias'}`}
                </h2>
                <p class="muted" style="font-size:13px;margin-top:6px;">
                  ${checkIn.reason}
                </p>
              </div>

              <div class="cols-2">
                <div class="stat-pill" style="padding:10px 12px;">
                  <span>Meta atual</span>
                  <b style="font-size:17px;">${checkIn.currentAvgKcal}</b>
                  <small>kcal / dia</small>
                </div>
                <div class="stat-pill" style="padding:10px 12px;">
                  <span>Sugerido</span>
                  <b style="font-size:17px;">${checkIn.proposedAvgKcal}</b>
                  <small>${checkIn.diffKcal === 0 ? 'sem alteração' : formatSigned(checkIn.diffKcal, ' kcal')}</small>
                </div>
              </div>

              <div class="btn-row">
                <button class="btn primary" data-act="run-checkin" type="button">
                  ${icon('refresh', 15)} ${checkIn.isDue ? 'Aceitar Check-in' : 'Recalcular agora'}
                </button>
                <button class="btn" data-act="edit-goal" type="button">
                  ${icon('sliders', 15)} Editar meta
                </button>
              </div>
            </div>

            <div class="ring-wrap">
              ${svgProgressRing(ringPct, 104, 9, checkIn.isDue ? 'var(--done)' : 'var(--sail)')}
              <div class="ring-center">
                <b>${checkIn.isDue ? 'HOJE' : `${checkIn.daysUntil}d`}</b>
                <span>check-in</span>
              </div>
            </div>
          </div>
        </section>

        <section class="card">
          <div class="card-head">
            <div>
              <div class="card-title">Meta Atual</div>
              <div class="muted" style="font-size:12px;">
                ${GOAL_LABELS[goal.type] || 'Manutenção'} · ${STYLE_LABELS[goal.dietStyle] || 'Equilibrada'}
              </div>
            </div>
            <button class="btn mini" data-act="edit-goal" type="button">${icon('edit', 13)} Alterar</button>
          </div>

          <div class="cols-3">
            <div class="stat-pill">
              <span>Alvo</span>
              <b>${Number(goal.targetWeight || profile.weight).toFixed(1)}</b>
              <small>kg objetivo</small>
            </div>
            <div class="stat-pill">
              <span>Ritmo</span>
              <b>${goal.type === 'maintain' ? '0.0' : `${goal.type === 'lose' ? '-' : '+'}${Number(goal.rateKgPerWeek || 0).toFixed(2)}`}</b>
              <small>kg / semana</small>
            </div>
            <div class="stat-pill">
              <span>Previsão</span>
              <b style="font-size:15px;">${program.estDate ? formatDateBR(program.estDate).slice(0, 5) : '--'}</b>
              <small>${program.estWeeks ? `${program.estWeeks} sem` : 'contínuo'}</small>
            </div>
          </div>

          ${program.dynamicNote ? `
            <div class="badge done" style="margin-top:12px;">${program.dynamicNote}</div>
          ` : ''}
        </section>
      </div>

      <div class="stack">
        <section class="card">
          <div class="card-head">
            <div>
              <div class="card-title">Programa Semanal</div>
              <div class="muted" style="font-size:12px;">
                Média de <span class="num" style="color:var(--ink);font-weight:700;">${program.avgKcal} kcal/dia</span>
                ${goal.highDays?.length ? ' · Distribuição variável ativa' : ' · Distribuição uniforme'}
              </div>
            </div>
            <span class="badge num">${expenditure.currentTDEE} TDEE</span>
          </div>

          <div class="week-grid">${weekColsHtml}</div>
        </section>

        <section class="card">
          <div class="card-head">
            <div>
              <div class="card-title">Seu Perfil Base</div>
              <div class="muted" style="font-size:12px;">Usado como ponto de partida antes da calibração real</div>
            </div>
            <span class="muted">${icon('strategy', 16)}</span>
          </div>

          <div class="cols-4">
            <div class="stat-pill" style="padding:10px;">
              <span>Altura</span>
              <b style="font-size:16px;">${profile.height}</b>
              <small>cm</small>
            </div>
            <div class="stat-pill" style="padding:10px;">
              <span>Idade</span>
              <b style="font-size:16px;">${profile.age}</b>
              <small>anos</small>
            </div>
            <div class="stat-pill" style="padding:10px;">
              <span>Peso</span>
              <b style="font-size:16px;">${Number(weightTrend.latestTrend || profile.weight).toFixed(1)}</b>
              <small>kg</small>
            </div>
            <div class="stat-pill" style="padding:10px;">
              <span>Atividade</span>
              <b style="font-size:13px;">${(ACTIVITY_LABELS[profile.activity] || 'Moderado').split(' ')[0]}</b>
              <small>nível</small>
            </div>
          </div>
        </section>

        <section class="card">
          <div class="card-head">
            <div class="card-title">Histórico de Check-ins</div>
            <span class="muted num" style="font-size:12px;font-weight:700;">${(checkInHistory || []).length}</span>
          </div>
          ${historyHtml}
        </section>
      </div>
    </div>
  `;
}

// Modal interativo de Meta + Perfil com slider ao vivo estilo MacroFactor
function openGoalConfigModal(ctx) {
  const { weightTrend, expenditure } = getDerived();
  const draftProfile = { ...state.config.profile };
  const draftGoal = {
    ...state.config.goal,
    highDays: [...(state.config.goal.highDays || [])]
  };

  if (weightTrend.latestScale) {
    draftProfile.weight = weightTrend.latestScale;
  }

  const renderModal = () => {
    const baseTDEE =
      expenditure.confidence === 'inicial'
        ? estimateInitialTDEE(draftProfile)
        : expenditure.currentTDEE;

    const preview = buildWeeklyProgram(
      baseTDEE,
      draftGoal,
      draftProfile,
      weightTrend.latestTrend || draftProfile.weight
    );

    const maxRate = draftGoal.type === 'gain' ? 0.5 : 1.0;
    const curRate = Math.min(maxRate, Math.max(0.1, Number(draftGoal.rateKgPerWeek) || 0.4));
    if (draftGoal.type !== 'maintain') draftGoal.rateKgPerWeek = curRate;

    const highDayChips = WEEKDAYS_SHORT.map(
      (lbl, idx) =>
        `<button class="chip ${draftGoal.highDays.includes(idx) ? 'active' : ''}" data-high-day="${idx}" type="button">${lbl}</button>`
    ).join('');

    const html = `
      <div class="modal-card">
        <div class="modal-head">
          <h2>Configurar Estratégia</h2>
          <button class="icon-btn" data-close-modal type="button">${icon('close', 16)}</button>
        </div>

        <div class="card" style="background:linear-gradient(145deg, rgba(156,134,116,0.16), rgba(12,11,10,0.8));padding:13px 15px;">
          <div class="row-between">
            <div>
              <div class="card-kicker">Orçamento diário previsto</div>
              <div class="num" style="font-size:24px;font-weight:800;color:var(--sail);">${preview.avgKcal} <span class="muted" style="font-size:12px;">kcal</span></div>
            </div>
            <div style="text-align:right;">
              <div class="card-kicker">Previsão</div>
              <div class="num" style="font-size:14px;font-weight:800;">${preview.estDate ? formatDateBR(preview.estDate) : 'Contínuo'}</div>
              <div class="muted num" style="font-size:11px;">${preview.estWeeks ? `${preview.estWeeks} semanas` : `TDEE ${baseTDEE} kcal`}</div>
            </div>
          </div>
          <div class="muted num" style="font-size:12px;font-weight:700;margin-top:8px;">
            P ${preview.avgMacros.p}g · C ${preview.avgMacros.c}g · G ${preview.avgMacros.f}g
          </div>
        </div>

        <div class="field">
          <span>Objetivo</span>
          <div class="seg-control" style="width:100%;justify-content:space-between;">
            <button class="seg-btn ${draftGoal.type === 'lose' ? 'active' : ''}" data-g-type="lose" type="button" style="flex:1;">Perder</button>
            <button class="seg-btn ${draftGoal.type === 'maintain' ? 'active' : ''}" data-g-type="maintain" type="button" style="flex:1;">Manter</button>
            <button class="seg-btn ${draftGoal.type === 'gain' ? 'active' : ''}" data-g-type="gain" type="button" style="flex:1;">Ganhar</button>
          </div>
        </div>

        <div class="cols-2">
          <label class="field">
            <span>Peso atual (kg)</span>
            <input id="sg-weight" class="inp num" type="number" step="0.1" min="30" max="250" value="${draftProfile.weight}" />
          </label>
          <label class="field">
            <span>Peso alvo (kg)</span>
            <input id="sg-target" class="inp num" type="number" step="0.1" min="30" max="250" value="${draftGoal.targetWeight}" />
          </label>
        </div>

        ${draftGoal.type !== 'maintain' ? `
          <label class="field">
            <div class="row-between">
              <span>Ritmo semanal</span>
              <b class="num" style="color:var(--sail);">${draftGoal.type === 'lose' ? '-' : '+'}${curRate.toFixed(2)} kg / semana</b>
            </div>
            <input id="sg-rate" class="range-inp" type="range" min="0.1" max="${maxRate}" step="0.05" value="${curRate}" />
          </label>
        ` : ''}

        <div class="cols-2">
          <label class="field">
            <span>Estilo da dieta</span>
            <select id="sg-style" class="inp">
              <option value="equilibrada" ${draftGoal.dietStyle === 'equilibrada' ? 'selected' : ''}>Equilibrada</option>
              <option value="low_carb" ${draftGoal.dietStyle === 'low_carb' ? 'selected' : ''}>Low Carb</option>
              <option value="low_fat" ${draftGoal.dietStyle === 'low_fat' ? 'selected' : ''}>Low Fat</option>
              <option value="keto" ${draftGoal.dietStyle === 'keto' ? 'selected' : ''}>Cetogênica</option>
            </select>
          </label>
          <label class="field">
            <span>Nível de proteína</span>
            <select id="sg-prot" class="inp">
              <option value="moderada" ${draftGoal.proteinLevel === 'moderada' ? 'selected' : ''}>Moderada (1.6 g/kg)</option>
              <option value="alta" ${draftGoal.proteinLevel === 'alta' ? 'selected' : ''}>Alta (2.0 g/kg)</option>
              <option value="extra" ${draftGoal.proteinLevel === 'extra' ? 'selected' : ''}>Extra (2.3 g/kg)</option>
            </select>
          </label>
        </div>

        <div class="field">
          <span>Dias com calorias extras (+12% opcional — ex: treino ou fim de semana)</span>
          <div class="chip-row">${highDayChips}</div>
        </div>

        <div class="divider"></div>

        <div class="cols-3">
          <label class="field">
            <span>Sexo</span>
            <select id="sg-sex" class="inp">
              <option value="M" ${draftProfile.sex === 'M' ? 'selected' : ''}>Masculino</option>
              <option value="F" ${draftProfile.sex === 'F' ? 'selected' : ''}>Feminino</option>
            </select>
          </label>
          <label class="field">
            <span>Idade</span>
            <input id="sg-age" class="inp num" type="number" min="14" max="95" value="${draftProfile.age}" />
          </label>
          <label class="field">
            <span>Altura (cm)</span>
            <input id="sg-height" class="inp num" type="number" min="120" max="230" value="${draftProfile.height}" />
          </label>
        </div>

        <label class="field">
          <span>Nível de atividade</span>
          <select id="sg-activity" class="inp">
            ${Object.entries(ACTIVITY_LABELS)
              .map(
                ([k, lbl]) =>
                  `<option value="${k}" ${draftProfile.activity === k ? 'selected' : ''}>${lbl}</option>`
              )
              .join('')}
          </select>
        </label>

        <button class="btn primary full" id="sg-save" type="button">
          ${icon('check', 15)} Salvar estratégia e atualizar plano
        </button>
      </div>
    `;

    ctx.openModal(html, (modalEl) => {
      modalEl.querySelectorAll('[data-g-type]').forEach((btn) => {
        btn.addEventListener('click', () => {
          draftGoal.type = btn.dataset.gType;
          if (draftGoal.type === 'maintain') draftGoal.rateKgPerWeek = 0;
          else if (!draftGoal.rateKgPerWeek) draftGoal.rateKgPerWeek = draftGoal.type === 'gain' ? 0.25 : 0.5;
          renderModal();
        });
      });

      modalEl.querySelector('#sg-rate')?.addEventListener('input', (e) => {
        draftGoal.rateKgPerWeek = Number(e.target.value);
        renderModal();
      });

      const bindChange = (sel, setter) => {
        modalEl.querySelector(sel)?.addEventListener('change', (e) => {
          setter(e.target.value);
          renderModal();
        });
      };

      bindChange('#sg-weight', (v) => { draftProfile.weight = Number(v) || draftProfile.weight; });
      bindChange('#sg-target', (v) => { draftGoal.targetWeight = Number(v) || draftGoal.targetWeight; });
      bindChange('#sg-style', (v) => { draftGoal.dietStyle = v; });
      bindChange('#sg-prot', (v) => { draftGoal.proteinLevel = v; });
      bindChange('#sg-sex', (v) => { draftProfile.sex = v; });
      bindChange('#sg-age', (v) => { draftProfile.age = Number(v) || draftProfile.age; });
      bindChange('#sg-height', (v) => { draftProfile.height = Number(v) || draftProfile.height; });
      bindChange('#sg-activity', (v) => { draftProfile.activity = v; });

      modalEl.querySelectorAll('[data-high-day]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.highDay);
          if (draftGoal.highDays.includes(idx)) {
            draftGoal.highDays = draftGoal.highDays.filter((d) => d !== idx);
          } else if (draftGoal.highDays.length < 6) {
            draftGoal.highDays.push(idx);
          }
          renderModal();
        });
      });

      modalEl.querySelector('#sg-save').addEventListener('click', async () => {
        draftProfile.initialTDEE = estimateInitialTDEE(draftProfile);
        await saveProfileAndGoal(draftProfile, draftGoal);
        ctx.showToast('Estratégia atualizada');
        ctx.closeModal();
      });
    });
  };

  renderModal();
}

export function bindStrategyEvents(root, ctx) {
  root.querySelectorAll('[data-act="edit-goal"]').forEach((btn) => {
    btn.addEventListener('click', () => openGoalConfigModal(ctx));
  });

  root.querySelector('[data-act="run-checkin"]')?.addEventListener('click', async () => {
    await acceptCheckIn();
    ctx.showToast('Check-in aplicado ao seu plano');
  });
}
