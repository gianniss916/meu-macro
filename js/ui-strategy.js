import { icon } from './icons.js';
import {
  state,
  getDerived,
  saveProfileAndGoal,
  acceptCheckIn,
  deleteCheckInHistoryItem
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
import { openPeriodScheduleModal } from './ui-diet.js';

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
            (h, idx) => `
          <div class="food-row">
            <div class="food-row-info">
              <div class="food-row-name num">${formatDateBR(h.date)} · Meta ${h.avgKcal} kcal</div>
              <div class="food-row-meta">Gasto: ${h.tdee} kcal · Tendência: ${Number(h.trendWeight || 0).toFixed(1)} kg</div>
            </div>
            <div class="row-gap">
              <span class="badge ${h.diffKcal === 0 ? '' : h.diffKcal > 0 ? 'done' : 'warn'} num">
                ${h.diffKcal === 0 ? 'Mantido' : `${formatSigned(h.diffKcal, ' kcal')}`}
              </span>
              <button
                class="icon-btn danger"
                data-del-checkin="${idx}"
                type="button"
                style="width:32px;height:32px;"
                title="Excluir check-in"
                aria-label="Excluir check-in"
              >${icon('trash', 13)}</button>
            </div>
          </div>
        `
          )
          .join('')}
      </div>
    `;

  const activityShort = (ACTIVITY_LABELS[profile.activity] || 'Moderado').split(' ')[0];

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
                ${goal.highDays?.length ? ' · Variável' : ' · Uniforme'}
              </div>
            </div>
            <span class="badge num">${expenditure.currentTDEE} TDEE</span>
          </div>

          <div class="week-grid">${weekColsHtml}</div>
        </section>

        <section class="card">
          <div class="card-head">
            <div>
              <div class="card-title">Meu Perfil Base</div>
              <div class="muted" style="font-size:12px;">Dados fixos e horários da dieta</div>
            </div>
            <div class="row-gap">
              <button class="btn mini" data-act="edit-periods" type="button">${icon('clock', 13)} Horários</button>
              <button class="btn mini" data-act="edit-profile" type="button">${icon('edit', 13)} Perfil</button>
            </div>
          </div>

          <div class="cols-2-4">
            <div class="stat-pill" style="padding:11px 12px;">
              <span>Altura</span>
              <b style="font-size:17px;">${profile.height}</b>
              <small>cm</small>
            </div>
            <div class="stat-pill" style="padding:11px 12px;">
              <span>Idade</span>
              <b style="font-size:17px;">${profile.age}</b>
              <small>anos</small>
            </div>
            <div class="stat-pill" style="padding:11px 12px;">
              <span>Peso</span>
              <b style="font-size:17px;">${Number(weightTrend.latestTrend || profile.weight).toFixed(1)}</b>
              <small>kg tendência</small>
            </div>
            <div class="stat-pill" style="padding:11px 12px;">
              <span>Atividade</span>
              <b style="font-size:16px;">${activityShort}</b>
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

// Modal separado e limpo: Editar Meta (slider desliza liso sem recriar o modal!)
function openGoalConfigModal(ctx) {
  const { weightTrend, expenditure } = getDerived();
  const currentWeight = weightTrend.latestScale || state.config.profile.weight || 75;
  const baseTDEE =
    expenditure.confidence === 'inicial'
      ? estimateInitialTDEE({ ...state.config.profile, weight: currentWeight })
      : expenditure.currentTDEE;

  const draftGoal = {
    ...state.config.goal,
    highDays: [...(state.config.goal.highDays || [])]
  };

  const maxRateFor = (type) => (type === 'gain' ? 0.5 : 1.0);
  const clampRate = (val, type) => {
    const max = maxRateFor(type);
    return Math.round(Math.min(max, Math.max(0.1, Number(val) || 0.4)) * 20) / 20;
  };

  const highDayChips = WEEKDAYS_SHORT.map(
    (lbl, idx) =>
      `<button class="chip ${draftGoal.highDays.includes(idx) ? 'active' : ''}" data-high-day="${idx}" type="button">${lbl}</button>`
  ).join('');

  const html = `
    <div class="modal-card">
      <div class="modal-head">
        <h2>Editar Meta</h2>
        <button class="icon-btn" data-close-modal type="button">${icon('close', 16)}</button>
      </div>

      <div class="card" style="background:linear-gradient(145deg, rgba(156,134,116,0.16), rgba(12,11,10,0.8));padding:13px 15px;">
        <div class="row-between">
          <div>
            <div class="card-kicker">Orçamento diário</div>
            <div class="num" style="font-size:24px;font-weight:800;color:var(--sail);">
              <span id="sg-prev-kcal">--</span> <span class="muted" style="font-size:12px;">kcal</span>
            </div>
          </div>
          <div style="text-align:right;">
            <div class="card-kicker">Previsão</div>
            <div id="sg-prev-date" class="num" style="font-size:14px;font-weight:800;">--</div>
            <div id="sg-prev-sub" class="muted num" style="font-size:11px;">--</div>
          </div>
        </div>
        <div id="sg-prev-macros" class="muted num" style="font-size:12px;font-weight:700;margin-top:8px;">--</div>
      </div>

      <div class="field">
        <div class="row-between">
          <span>Objetivo</span>
          <span class="badge num">Peso atual: ${Number(currentWeight).toFixed(1)} kg</span>
        </div>
        <div class="seg-control" style="width:100%;justify-content:space-between;">
          <button class="seg-btn ${draftGoal.type === 'lose' ? 'active' : ''}" data-g-type="lose" type="button" style="flex:1;">Perder</button>
          <button class="seg-btn ${draftGoal.type === 'maintain' ? 'active' : ''}" data-g-type="maintain" type="button" style="flex:1;">Manter</button>
          <button class="seg-btn ${draftGoal.type === 'gain' ? 'active' : ''}" data-g-type="gain" type="button" style="flex:1;">Ganhar</button>
        </div>
      </div>

      <label class="field">
        <span>Peso alvo (kg)</span>
        <input id="sg-target" class="inp num" type="number" step="0.1" min="30" max="250" value="${draftGoal.targetWeight}" />
      </label>

      <div id="sg-rate-wrap" class="field ${draftGoal.type === 'maintain' ? 'hidden' : ''}">
        <div class="row-between">
          <span>Ritmo semanal</span>
          <b id="sg-rate-label" class="num" style="color:var(--sail);">--</b>
        </div>
        <div class="row-gap">
          <button class="icon-btn" id="sg-rate-minus" type="button" style="width:34px;height:34px;" aria-label="Diminuir ritmo">${icon('minus', 14)}</button>
          <input
            id="sg-rate"
            class="range-inp"
            type="range"
            min="0.1"
            max="${maxRateFor(draftGoal.type)}"
            step="0.05"
            value="${clampRate(draftGoal.rateKgPerWeek, draftGoal.type)}"
            style="flex:1;"
          />
          <button class="icon-btn" id="sg-rate-plus" type="button" style="width:34px;height:34px;" aria-label="Aumentar ritmo">${icon('plus', 14)}</button>
        </div>
      </div>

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
          <span>Proteína</span>
          <select id="sg-prot" class="inp">
            <option value="moderada" ${draftGoal.proteinLevel === 'moderada' ? 'selected' : ''}>Moderada (1.6 g/kg)</option>
            <option value="alta" ${draftGoal.proteinLevel === 'alta' ? 'selected' : ''}>Alta (2.0 g/kg)</option>
            <option value="extra" ${draftGoal.proteinLevel === 'extra' ? 'selected' : ''}>Extra (2.3 g/kg)</option>
          </select>
        </label>
      </div>

      <div class="field">
        <span>Dias com calorias extras (+12% opcional)</span>
        <div class="chip-row">${highDayChips}</div>
      </div>

      <button class="btn primary full" id="sg-save" type="button">
        ${icon('check', 15)} Salvar meta e atualizar plano
      </button>
    </div>
  `;

  ctx.openModal(html, (modalEl) => {
    const prevKcal = modalEl.querySelector('#sg-prev-kcal');
    const prevDate = modalEl.querySelector('#sg-prev-date');
    const prevSub = modalEl.querySelector('#sg-prev-sub');
    const prevMacros = modalEl.querySelector('#sg-prev-macros');
    const rateWrap = modalEl.querySelector('#sg-rate-wrap');
    const rateSlider = modalEl.querySelector('#sg-rate');
    const rateLabel = modalEl.querySelector('#sg-rate-label');

    const updatePreview = () => {
      const preview = buildWeeklyProgram(
        baseTDEE,
        draftGoal,
        { ...state.config.profile, weight: currentWeight },
        weightTrend.latestTrend || currentWeight
      );
      prevKcal.textContent = preview.avgKcal;
      prevDate.textContent = preview.estDate ? formatDateBR(preview.estDate) : 'Contínuo';
      prevSub.textContent = preview.estWeeks ? `${preview.estWeeks} semanas` : `TDEE ${baseTDEE} kcal`;
      prevMacros.textContent = `P ${preview.avgMacros.p}g · C ${preview.avgMacros.c}g · G ${preview.avgMacros.f}g`;

      if (draftGoal.type === 'maintain') {
        rateWrap.classList.add('hidden');
      } else {
        rateWrap.classList.remove('hidden');
        const sign = draftGoal.type === 'lose' ? '-' : '+';
        rateLabel.textContent = `${sign}${Number(draftGoal.rateKgPerWeek).toFixed(2)} kg / semana`;
      }
    };

    modalEl.querySelectorAll('[data-g-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draftGoal.type = btn.dataset.gType;
        modalEl.querySelectorAll('[data-g-type]').forEach((b) =>
          b.classList.toggle('active', b.dataset.gType === draftGoal.type)
        );
        if (draftGoal.type === 'maintain') {
          draftGoal.rateKgPerWeek = 0;
        } else {
          const max = maxRateFor(draftGoal.type);
          rateSlider.max = String(max);
          draftGoal.rateKgPerWeek = clampRate(
            draftGoal.rateKgPerWeek || (draftGoal.type === 'gain' ? 0.25 : 0.5),
            draftGoal.type
          );
          rateSlider.value = String(draftGoal.rateKgPerWeek);
        }
        updatePreview();
      });
    });

    // Arraste liso do slider sem reconstruir DOM!
    rateSlider.addEventListener('input', () => {
      draftGoal.rateKgPerWeek = clampRate(rateSlider.value, draftGoal.type);
      updatePreview();
    });

    modalEl.querySelector('#sg-rate-minus').addEventListener('click', () => {
      draftGoal.rateKgPerWeek = clampRate((Number(draftGoal.rateKgPerWeek) || 0.4) - 0.05, draftGoal.type);
      rateSlider.value = String(draftGoal.rateKgPerWeek);
      updatePreview();
    });

    modalEl.querySelector('#sg-rate-plus').addEventListener('click', () => {
      draftGoal.rateKgPerWeek = clampRate((Number(draftGoal.rateKgPerWeek) || 0.4) + 0.05, draftGoal.type);
      rateSlider.value = String(draftGoal.rateKgPerWeek);
      updatePreview();
    });

    modalEl.querySelector('#sg-target').addEventListener('input', (e) => {
      const val = Number(e.target.value);
      if (val > 20) draftGoal.targetWeight = val;
      updatePreview();
    });

    modalEl.querySelector('#sg-style').addEventListener('change', (e) => {
      draftGoal.dietStyle = e.target.value;
      updatePreview();
    });

    modalEl.querySelector('#sg-prot').addEventListener('change', (e) => {
      draftGoal.proteinLevel = e.target.value;
      updatePreview();
    });

    modalEl.querySelectorAll('[data-high-day]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.highDay);
        if (draftGoal.highDays.includes(idx)) {
          draftGoal.highDays = draftGoal.highDays.filter((d) => d !== idx);
        } else if (draftGoal.highDays.length < 6) {
          draftGoal.highDays.push(idx);
        }
        btn.classList.toggle('active', draftGoal.highDays.includes(idx));
        updatePreview();
      });
    });

    modalEl.querySelector('#sg-save').addEventListener('click', async () => {
      await saveProfileAndGoal({ weight: currentWeight }, draftGoal);
      ctx.showToast('Meta atualizada');
      ctx.closeModal();
    });

    updatePreview();
  });
}

// Modal dedicado so para o Perfil Base (Sexo, Idade, Altura, Atividade)
function openProfileModal(ctx) {
  const p = { ...state.config.profile };
  const html = `
    <div class="modal-card">
      <div class="modal-head">
        <h2>Meu Perfil Base</h2>
        <button class="icon-btn" data-close-modal type="button">${icon('close', 16)}</button>
      </div>
      <p class="muted" style="font-size:12px;">
        Estes dados fixos servem como base para estimar seu gasto inicial.
      </p>
      <form id="profile-base-form" class="stack" style="gap:10px;">
        <div class="cols-2">
          <label class="field">
            <span>Sexo</span>
            <select id="pb-sex" class="inp">
              <option value="M" ${p.sex === 'M' ? 'selected' : ''}>Masculino</option>
              <option value="F" ${p.sex === 'F' ? 'selected' : ''}>Feminino</option>
            </select>
          </label>
          <label class="field">
            <span>Idade</span>
            <input id="pb-age" class="inp num" type="number" min="14" max="95" value="${p.age}" required />
          </label>
        </div>

        <div class="cols-2">
          <label class="field">
            <span>Altura (cm)</span>
            <input id="pb-height" class="inp num" type="number" min="120" max="230" value="${p.height}" required />
          </label>
          <label class="field">
            <span>Peso base (kg)</span>
            <input id="pb-weight" class="inp num" type="number" step="0.1" min="30" max="250" value="${p.weight}" required />
          </label>
        </div>

        <label class="field">
          <span>Nível de atividade</span>
          <select id="pb-activity" class="inp">
            ${Object.entries(ACTIVITY_LABELS)
              .map(([k, lbl]) => `<option value="${k}" ${p.activity === k ? 'selected' : ''}>${lbl}</option>`)
              .join('')}
          </select>
        </label>

        <button class="btn primary full" type="submit" style="margin-top:4px;">
          ${icon('check', 15)} Salvar perfil
        </button>
      </form>
    </div>
  `;

  ctx.openModal(html, (modalEl) => {
    modalEl.querySelector('#profile-base-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const next = {
        sex: modalEl.querySelector('#pb-sex').value,
        age: Number(modalEl.querySelector('#pb-age').value) || p.age,
        height: Number(modalEl.querySelector('#pb-height').value) || p.height,
        weight: Number(modalEl.querySelector('#pb-weight').value) || p.weight,
        activity: modalEl.querySelector('#pb-activity').value
      };
      next.initialTDEE = estimateInitialTDEE(next);
      await saveProfileAndGoal(next, {});
      ctx.showToast('Perfil atualizado');
      ctx.closeModal();
    });
  });
}

export function bindStrategyEvents(root, ctx) {
  root.querySelectorAll('[data-act="edit-goal"]').forEach((btn) => {
    btn.addEventListener('click', () => openGoalConfigModal(ctx));
  });

  root.querySelector('[data-act="edit-profile"]')?.addEventListener('click', () => {
    openProfileModal(ctx);
  });

  root.querySelector('[data-act="edit-periods"]')?.addEventListener('click', () => {
    openPeriodScheduleModal(ctx);
  });

  root.querySelector('[data-act="run-checkin"]')?.addEventListener('click', async () => {
    await acceptCheckIn();
    ctx.showToast('Check-in aplicado ao seu plano');
  });

  root.querySelectorAll('[data-del-checkin]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const idx = Number(btn.dataset.delCheckin);
      const ok = await ctx.confirmAction({
        title: 'Excluir check-in',
        message: 'Deseja realmente apagar este registro do histórico de check-ins?'
      });
      if (!ok) return;
      await deleteCheckInHistoryItem(idx);
      ctx.showToast('Check-in removido do histórico');
    });
  });
}
