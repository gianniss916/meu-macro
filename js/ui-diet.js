import { icon } from './icons.js';
import {
  state,
  setSelectedDate,
  setUiPref,
  getDerived,
  getDietEntriesForDate,
  getTargetForDate,
  addDietEntry,
  updateDietEntry,
  deleteDietEntry,
  copyBlockToDate,
  copyDayToDate,
  clearDietDay,
  savePeriodSchedule,
  toggleFavoriteFood,
  saveCustomFood,
  deleteCustomFood,
  saveRecipe,
  deleteRecipe
} from './state.js';
import {
  MEAL_PERIODS,
  DEFAULT_PERIOD_SCHEDULE,
  WEEKDAYS_SHORT,
  todayStr,
  nowTimeStr,
  addDays,
  getWeekDates,
  formatDateShort,
  inferPeriodFromTime,
  getPeriodLabel,
  sumMacros,
  groupEntriesIntoBlocks
} from './engine.js';
import { COMMON_FOODS, scaleFoodMacros, searchAllFoods } from './foods-db.js';

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getAllFoodCatalog() {
  return [
    ...state.config.customFoods.map((f) => ({ ...f, source: 'custom' })),
    ...state.config.recipes.map((r) => ({ ...r, source: 'recipe' })),
    ...COMMON_FOODS.map((f) => ({ ...f, source: 'common' }))
  ];
}

function getDateHeading(dateStr) {
  const today = todayStr();
  if (dateStr === today) return 'Hoje';
  if (dateStr === addDays(today, -1)) return 'Ontem';
  if (dateStr === addDays(today, 1)) return 'Amanhã';
  return formatDateShort(dateStr);
}

export function renderDiet() {
  const dateStr = state.selectedDate || todayStr();
  const today = todayStr();
  const { dietDaysMap } = getDerived();
  const entries = getDietEntriesForDate(dateStr);
  const blocks = groupEntriesIntoBlocks(entries, state.config.periodSchedule);
  const totals = sumMacros(entries);
  const target = getTargetForDate(dateStr);

  const isRem = state.ui.macroViewMode === 'remaining';
  const weekDates = getWeekDates(dateStr);

  const dayStripHtml = weekDates
    .map((ds, i) => {
      const hasLog = (dietDaysMap[ds] || []).length > 0;
      const active = ds === dateStr;
      const dayNum = ds.split('-')[2];
      return `
        <button class="day-pill ${active ? 'active' : ''} ${hasLog ? 'has-log' : ''}" data-pick-date="${ds}" type="button">
          <small>${WEEKDAYS_SHORT[i]}</small>
          <b>${dayNum}</b>
          <span class="day-dot"></span>
        </button>
      `;
    })
    .join('');

  const kcalPct = target.kcal > 0 ? Math.min(100, Math.round((totals.kcal / target.kcal) * 100)) : 0;
  const kcalVal = isRem ? target.kcal - totals.kcal : totals.kcal;

  const macroCell = (label, consumed, goalVal, cls) => {
    const pct = goalVal > 0 ? Math.min(100, Math.round((consumed / goalVal) * 100)) : 0;
    const val = isRem ? Math.round(goalVal - consumed) : Math.round(consumed);
    const over = isRem && val < 0;
    return `
      <div class="macro-mini">
        <div class="macro-mini-top">
          <span>${label}</span>
          <b>${over ? `+${Math.abs(val)}` : Math.max(0, val)} <span class="muted">/ ${Math.round(goalVal)}g</span></b>
        </div>
        <div class="prog-track">
          <div class="prog-fill ${consumed > goalVal * 1.1 ? 'over' : cls}" style="width:${pct}%"></div>
        </div>
      </div>
    `;
  };

  const yesterdayStr = addDays(dateStr, -1);
  const yesterdayHas = (dietDaysMap[yesterdayStr] || []).length > 0;

  let timelineHtml = '';
  if (!blocks.length) {
    timelineHtml = `
      <section class="card empty-state">
        <div class="empty-state-icon">${icon('diet', 22)}</div>
        <h3>Nenhum alimento registrado</h3>
        <p>Quando você registrar um alimento, o bloco aparece aqui com o período e o horário exato.</p>
        <div class="btn-row" style="margin-top:6px;justify-content:center;">
          <button class="btn primary" data-act="open-add-food" type="button">
            ${icon('plus', 15)} Registrar alimento
          </button>
          ${yesterdayHas ? `
            <button class="btn" data-act="copy-from-yesterday" type="button">
              ${icon('copy', 15)} Copiar dia anterior
            </button>
          ` : ''}
        </div>
      </section>
    `;
  } else {
    timelineHtml = `
      <div class="timeline-list">
        ${blocks
          .map(
            (block) => `
          <article class="meal-block">
            <header class="meal-block-head">
              <div>
                <div class="meal-block-meta">
                  <span class="meal-period-name">${esc(block.label)}</span>
                  <span class="meal-time-pill">${icon('clock', 12)} ${esc(block.time)}</span>
                </div>
                <div class="meal-block-macros">
                  <b>${block.totals.kcal} kcal</b> · P ${block.totals.p}g · C ${block.totals.c}g · G ${block.totals.f}g
                </div>
              </div>
              <div class="row-gap">
                <button
                  class="icon-btn"
                  data-copy-block="${esc(block.time)}|${esc(block.period)}"
                  type="button"
                  title="Copiar refeição"
                  aria-label="Copiar refeição"
                >${icon('copy', 15)}</button>
                <button
                  class="icon-btn sail"
                  data-add-to-block="${esc(block.time)}|${esc(block.period)}"
                  type="button"
                  title="Adicionar neste horário"
                  aria-label="Adicionar neste horário"
                >${icon('plus', 15)}</button>
              </div>
            </header>

            <div class="meal-items">
              ${block.items
                .map(
                  (it) => `
                <div class="meal-item">
                  <div class="meal-item-main" data-edit-entry="${esc(it.id)}">
                    <div class="meal-item-name">${esc(it.name)}</div>
                    <div class="meal-item-sub">
                      ${it.qty} ${esc(it.unit)} · P ${it.p}g · C ${it.c}g · G ${it.f}g
                    </div>
                  </div>
                  <div class="meal-item-kcal">
                    <b>${it.kcal}</b>
                    <span>kcal</span>
                  </div>
                  <button
                    class="icon-btn danger"
                    data-del-entry="${esc(it.id)}"
                    type="button"
                    title="Remover item"
                    aria-label="Remover item"
                    style="width:32px;height:32px;"
                  >${icon('trash', 14)}</button>
                </div>
              `
                )
                .join('')}
            </div>
          </article>
        `
          )
          .join('')}
      </div>
    `;
  }

  return `
    <div class="stack">
      <section class="card">
        <div class="day-nav">
          <div class="row-gap">
            <button class="icon-btn" data-shift-day="-1" type="button" aria-label="Dia anterior">${icon('chevronLeft', 16)}</button>
            <div>
              <div class="card-title">${getDateHeading(dateStr)}</div>
              <div class="muted num" style="font-size:11px;font-weight:700;">${formatDateShort(dateStr)}${target.isHigh ? ' · Dia alto' : ''}</div>
            </div>
            <button class="icon-btn" data-shift-day="1" type="button" aria-label="Próximo dia">${icon('chevronRight', 16)}</button>
          </div>

          <div class="row-gap">
            ${dateStr !== today ? `<button class="btn mini" data-pick-date="${today}" type="button">Hoje</button>` : ''}
            <button class="icon-btn" data-act="open-periods" type="button" title="Configurar horários dos períodos" aria-label="Configurar horários dos períodos">
              ${icon('clock', 15)}
            </button>
            <button class="icon-btn" data-act="day-menu" type="button" title="Opções do dia" aria-label="Opções do dia">
              ${icon('copy', 15)}
            </button>
          </div>
        </div>

        <div class="day-strip">${dayStripHtml}</div>

        <div class="divider" style="margin:14px 0 12px;"></div>

        <div class="row-between" style="margin-bottom:8px;">
          <div>
            <span class="card-kicker">${isRem ? 'Restante' : 'Consumido'}</span>
            <div class="num" style="font-size:21px;font-weight:800;color:var(--sail);">
              ${isRem && kcalVal < 0 ? `+${Math.abs(kcalVal)}` : Math.max(0, kcalVal)}
              <span class="muted" style="font-size:13px;font-weight:700;">/ ${target.kcal} kcal</span>
            </div>
          </div>
          <button class="btn mini" data-act="toggle-macro-mode" type="button">
            ${isRem ? 'Ver consumido' : 'Ver restante'}
          </button>
        </div>

        <div class="prog-track" style="margin-bottom:12px;">
          <div class="prog-fill ${totals.kcal > target.kcal * 1.1 ? 'over' : ''}" style="width:${kcalPct}%"></div>
        </div>

        <div class="macro-grid" style="margin-top:0;">
          ${macroCell('Proteína', totals.p, target.p, 'p')}
          ${macroCell('Carbo', totals.c, target.c, 'c')}
          ${macroCell('Gordura', totals.f, target.f, 'f')}
        </div>
      </section>

      <div class="diet-actions">
        <button class="btn primary full" data-act="open-add-food" type="button" style="padding:11px 14px;">
          ${icon('plus', 16)} Adicionar alimento
        </button>
        <div class="cols-2">
          <button class="btn full" data-act="open-quick-add" type="button">
            ${icon('zap', 15)} Quick Add
          </button>
          <button class="btn full" data-act="open-library" type="button">
            ${icon('book', 15)} Biblioteca
          </button>
        </div>
      </div>

      ${timelineHtml}
    </div>
  `;
}

// Configurador dos horarios dos periodos (Cafe, Almoco, Lanche, Jantar, Ceia)
export function openPeriodScheduleModal(ctx) {
  const sched = { ...DEFAULT_PERIOD_SCHEDULE, ...(state.config.periodSchedule || {}) };

  const rowsHtml = MEAL_PERIODS.map((p) => {
    const cur = sched[p.id] || DEFAULT_PERIOD_SCHEDULE[p.id];
    return `
      <div class="food-row" style="display:grid;gap:8px;padding:12px;">
        <div class="card-title" style="font-size:13px;">${p.label}</div>
        <div class="cols-2">
          <label class="field">
            <span>Início</span>
            <input class="inp num" type="time" data-ps-start="${p.id}" value="${esc(cur.start)}" required />
          </label>
          <label class="field">
            <span>Fim</span>
            <input class="inp num" type="time" data-ps-end="${p.id}" value="${esc(cur.end)}" required />
          </label>
        </div>
      </div>
    `;
  }).join('');

  const html = `
    <div class="modal-card">
      <div class="modal-head">
        <h2>Horários dos períodos</h2>
        <button class="icon-btn" data-close-modal type="button">${icon('close', 16)}</button>
      </div>
      <p class="muted" style="font-size:12px;">
        Defina de qual horário até qual horário cada refeição é sugerida automaticamente ao registrar um alimento.
      </p>
      <form id="period-schedule-form" class="stack" style="gap:10px;">
        ${rowsHtml}
        <div class="btn-row" style="margin-top:4px;">
          <button class="btn" id="ps-reset" type="button">Padrão</button>
          <button class="btn primary" type="submit" style="flex:1;">${icon('check', 15)} Salvar horários</button>
        </div>
      </form>
    </div>
  `;

  ctx.openModal(html, (modalEl) => {
    modalEl.querySelector('#ps-reset').addEventListener('click', async () => {
      await savePeriodSchedule({ ...DEFAULT_PERIOD_SCHEDULE });
      ctx.showToast('Horários restaurados para o padrão');
      openPeriodScheduleModal(ctx);
    });

    modalEl.querySelector('#period-schedule-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const next = {};
      for (const p of MEAL_PERIODS) {
        const start = modalEl.querySelector(`[data-ps-start="${p.id}"]`).value || DEFAULT_PERIOD_SCHEDULE[p.id].start;
        const end = modalEl.querySelector(`[data-ps-end="${p.id}"]`).value || DEFAULT_PERIOD_SCHEDULE[p.id].end;
        next[p.id] = { start, end };
      }
      await savePeriodSchedule(next);
      ctx.showToast('Horários dos períodos salvos');
      ctx.closeModal();
    });
  });
}

// Modal unificado de registro de alimento (1 toque + busca + Quick Add + Biblioteca)
export function openAddFoodModal(ctx, opts = {}) {
  const dateStr = opts.dateStr || state.selectedDate || todayStr();
  let curTime = opts.time || nowTimeStr();
  let curPeriod = opts.period || inferPeriodFromTime(curTime, state.config.periodSchedule);
  let activeMode = opts.mode || 'search';
  let searchQuery = '';
  let selectedFoodForQty = null;

  const renderModalContent = () => {
    const periodChips = MEAL_PERIODS.map(
      (p) =>
        `<button class="chip ${curPeriod === p.id ? 'active' : ''}" data-m-period="${p.id}" type="button">${p.label}</button>`
    ).join('');

    let bodyHtml = '';

    if (selectedFoodForQty) {
      const f = selectedFoodForQty;
      const qtyVal = f.defaultQty || f.baseQty || 100;
      const scaled = scaleFoodMacros(f, qtyVal);
      const isRecipe = f.source === 'recipe' && Array.isArray(f.ingredients) && f.ingredients.length > 0;

      bodyHtml = `
        <div class="card" style="background:rgba(12,11,10,0.65);display:grid;gap:12px;">
          <div class="row-between">
            <div>
              <div class="card-title">${esc(f.name)}</div>
              <div class="muted" style="font-size:12px;">Base: ${f.baseQty} ${esc(f.unit)} = ${f.kcal} kcal</div>
            </div>
            <button class="btn mini" id="qty-back" type="button">Voltar</button>
          </div>

          <label class="field">
            <span>Quantidade (${esc(f.unit)})</span>
            <input id="qty-input" class="inp num" type="number" step="any" min="0.1" value="${qtyVal}" />
          </label>

          <div class="cols-4" id="qty-preview">
            <div class="stat-pill" style="padding:10px;"><span>Kcal</span><b style="font-size:16px;">${scaled.kcal}</b></div>
            <div class="stat-pill" style="padding:10px;"><span>Prot</span><b style="font-size:16px;">${scaled.p}g</b></div>
            <div class="stat-pill" style="padding:10px;"><span>Carbo</span><b style="font-size:16px;">${scaled.c}g</b></div>
            <div class="stat-pill" style="padding:10px;"><span>Gord</span><b style="font-size:16px;">${scaled.f}g</b></div>
          </div>

          <div class="btn-row">
            <button class="btn primary" id="qty-confirm" type="button" style="flex:1;">
              ${icon('check', 15)} Registrar
            </button>
            ${isRecipe ? `
              <button class="btn" id="qty-explode" type="button" title="Lança cada ingrediente separado">
                Explodir receita
              </button>
            ` : ''}
          </div>
        </div>
      `;
    } else if (activeMode === 'quick') {
      bodyHtml = `
        <form id="quick-add-form" class="stack" style="gap:10px;">
          <label class="field">
            <span>Nome (opcional)</span>
            <input id="qa-name" class="inp" type="text" placeholder="Ex: Marmita, lanche fora..." />
          </label>
          <div class="cols-2">
            <label class="field">
              <span>Calorias (kcal)</span>
              <input id="qa-kcal" class="inp num" type="number" min="0" step="1" placeholder="Auto pelos macros" />
            </label>
            <label class="field">
              <span>Proteína (g)</span>
              <input id="qa-p" class="inp num" type="number" min="0" step="0.5" placeholder="0" />
            </label>
          </div>
          <div class="cols-2">
            <label class="field">
              <span>Carboidrato (g)</span>
              <input id="qa-c" class="inp num" type="number" min="0" step="0.5" placeholder="0" />
            </label>
            <label class="field">
              <span>Gordura (g)</span>
              <input id="qa-f" class="inp num" type="number" min="0" step="0.5" placeholder="0" />
            </label>
          </div>
          <button class="btn primary full" type="submit" style="margin-top:4px;">
            ${icon('zap', 15)} Salvar Quick Add
          </button>
        </form>
      `;
    } else if (activeMode === 'library') {
      const customList = state.config.customFoods;
      const recipeList = state.config.recipes;

      const renderLibRow = (item, isRecipe) => `
        <div class="food-row">
          <div class="food-row-info" data-pick-food="${esc(item.id)}">
            <div class="food-row-name">${esc(item.name)}</div>
            <div class="food-row-meta">${item.defaultQty} ${esc(item.unit)} · ${item.kcal} kcal · P ${item.p} · C ${item.c} · G ${item.f}</div>
          </div>
          <div class="row-gap">
            <button class="icon-btn danger" data-del-lib="${isRecipe ? 'recipe' : 'custom'}|${esc(item.id)}|${esc(item.name)}" type="button" style="width:32px;height:32px;">
              ${icon('trash', 13)}
            </button>
            <button class="icon-btn sail" data-onetap-food="${esc(item.id)}" type="button" style="width:34px;height:34px;" title="Adicionar em 1 toque">
              ${icon('plus', 15)}
            </button>
          </div>
        </div>
      `;

      bodyHtml = `
        <div class="cols-2">
          <button class="btn primary full" id="btn-new-custom-food" type="button">${icon('plus', 14)} Novo alimento</button>
          <button class="btn full" id="btn-new-recipe" type="button">${icon('plus', 14)} Nova receita</button>
        </div>

        <div class="food-list">
          ${recipeList.length ? `<div class="section-label">Receitas (${recipeList.length})</div>` : ''}
          ${recipeList.map((r) => renderLibRow(r, true)).join('')}

          ${customList.length ? `<div class="section-label">Meus alimentos (${customList.length})</div>` : ''}
          ${customList.map((f) => renderLibRow(f, false)).join('')}

          ${!recipeList.length && !customList.length ? `
            <div class="empty-state" style="padding:18px 8px;">
              <p>Crie seus alimentos favoritos ou receitas recorrentes para registrar em 1 toque.</p>
            </div>
          ` : ''}
        </div>
      `;
    } else {
      const catalog = getAllFoodCatalog();
      const byId = new Map(catalog.map((f) => [f.id, f]));
      let items = [];
      let listTitle = '';

      if (searchQuery.trim()) {
        items = searchAllFoods(searchQuery, state.config.customFoods, state.config.recipes).slice(0, 35);
        listTitle = `Resultados (${items.length})`;
      } else {
        const favs = state.config.favorites.map((id) => byId.get(id)).filter(Boolean);
        const recents = state.config.recentFoodIds
          .filter((id) => !state.config.favorites.includes(id))
          .map((id) => byId.get(id))
          .filter(Boolean);
        const defaults = catalog.filter(
          (f) => !state.config.favorites.includes(f.id) && !state.config.recentFoodIds.includes(f.id)
        );
        items = [...favs, ...recents, ...defaults].slice(0, 25);
        listTitle = favs.length || recents.length ? 'Favoritos, recentes e comuns' : 'Alimentos comuns';
      }

      const rowsHtml = items
        .map((f) => {
          const defQty = f.defaultQty || f.baseQty || 100;
          const m = scaleFoodMacros(f, defQty);
          const isFav = state.config.favorites.includes(f.id);
          return `
            <div class="food-row">
              <div class="food-row-info" data-pick-food="${esc(f.id)}">
                <div class="food-row-name">${esc(f.name)}</div>
                <div class="food-row-meta">${defQty} ${esc(f.unit)} · ${m.kcal} kcal · P ${m.p} · C ${m.c} · G ${m.f}</div>
              </div>
              <div class="row-gap">
                <button
                  class="icon-btn"
                  data-fav-food="${esc(f.id)}"
                  type="button"
                  style="width:32px;height:32px;color:${isFav ? 'var(--sail)' : 'var(--muted)'};"
                  title="Favoritar"
                >${icon('star', 14)}</button>
                <button
                  class="icon-btn sail"
                  data-onetap-food="${esc(f.id)}"
                  type="button"
                  style="width:34px;height:34px;"
                  title="Adicionar ${defQty} ${esc(f.unit)} em 1 toque"
                >${icon('plus', 15)}</button>
              </div>
            </div>
          `;
        })
        .join('');

      bodyHtml = `
        <div>
          <input
            id="food-search-inp"
            class="inp"
            type="search"
            placeholder="Buscar arroz, frango, ovo, whey..."
            value="${esc(searchQuery)}"
            autocomplete="off"
          />
        </div>
        <div class="section-label">${listTitle} · toque no + para lançar em 1 toque</div>
        <div class="food-list">${rowsHtml || '<p class="muted" style="padding:12px;">Nenhum alimento encontrado.</p>'}</div>
      `;
    }

    const html = `
      <div class="modal-card">
        <div class="modal-head">
          <h2>Registrar na dieta</h2>
          <button class="icon-btn" data-close-modal type="button" aria-label="Fechar">${icon('close', 16)}</button>
        </div>

        <div class="stack" style="gap:10px;">
          <label class="field" style="max-width:150px;">
            <span>Horário</span>
            <input id="meal-time-inp" class="inp num" type="time" value="${esc(curTime)}" />
          </label>
          <div class="field">
            <span>Período</span>
            <div class="chip-row">${periodChips}</div>
          </div>
        </div>

        ${!selectedFoodForQty ? `
          <div class="seg-control" style="width:100%;justify-content:space-between;">
            <button class="seg-btn ${activeMode === 'search' ? 'active' : ''}" data-m-mode="search" type="button" style="flex:1;">Buscar</button>
            <button class="seg-btn ${activeMode === 'quick' ? 'active' : ''}" data-m-mode="quick" type="button" style="flex:1;">Quick Add</button>
            <button class="seg-btn ${activeMode === 'library' ? 'active' : ''}" data-m-mode="library" type="button" style="flex:1;">Biblioteca</button>
          </div>
        ` : ''}

        ${bodyHtml}
      </div>
    `;

    ctx.openModal(html, (modalEl) => {
      modalEl.querySelector('#meal-time-inp')?.addEventListener('change', (e) => {
        curTime = e.target.value || nowTimeStr();
        curPeriod = inferPeriodFromTime(curTime, state.config.periodSchedule);
        renderModalContent();
      });

      modalEl.querySelectorAll('[data-m-period]').forEach((btn) => {
        btn.addEventListener('click', () => {
          curPeriod = btn.dataset.mPeriod;
          renderModalContent();
        });
      });

      modalEl.querySelectorAll('[data-m-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeMode = btn.dataset.mMode;
          selectedFoodForQty = null;
          renderModalContent();
        });
      });

      const searchEl = modalEl.querySelector('#food-search-inp');
      if (searchEl) {
        if (searchQuery) {
          searchEl.focus();
          searchEl.setSelectionRange(searchEl.value.length, searchEl.value.length);
        }
        searchEl.addEventListener('input', (e) => {
          searchQuery = e.target.value;
          renderModalContent();
        });
      }

      const catalogById = new Map(getAllFoodCatalog().map((f) => [f.id, f]));

      modalEl.querySelectorAll('[data-onetap-food]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const food = catalogById.get(btn.dataset.onetapFood);
          if (!food) return;
          const qty = food.defaultQty || food.baseQty || 100;
          const m = scaleFoodMacros(food, qty);
          await addDietEntry(dateStr, {
            foodId: food.id,
            name: food.name,
            qty,
            unit: food.unit,
            ...m,
            time: curTime,
            period: curPeriod
          });
          ctx.showToast(`+ ${food.name} (${qty}${food.unit})`);
        });
      });

      modalEl.querySelectorAll('[data-pick-food]').forEach((el) => {
        el.addEventListener('click', () => {
          const food = catalogById.get(el.dataset.pickFood);
          if (!food) return;
          selectedFoodForQty = food;
          renderModalContent();
        });
      });

      modalEl.querySelectorAll('[data-fav-food]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await toggleFavoriteFood(btn.dataset.favFood);
          renderModalContent();
        });
      });

      if (selectedFoodForQty) {
        const qtyInp = modalEl.querySelector('#qty-input');
        const previewEl = modalEl.querySelector('#qty-preview');
        qtyInp?.focus();
        qtyInp?.select();

        qtyInp?.addEventListener('input', () => {
          const m = scaleFoodMacros(selectedFoodForQty, Number(qtyInp.value) || 0);
          previewEl.innerHTML = `
            <div class="stat-pill" style="padding:10px;"><span>Kcal</span><b style="font-size:16px;">${m.kcal}</b></div>
            <div class="stat-pill" style="padding:10px;"><span>Prot</span><b style="font-size:16px;">${m.p}g</b></div>
            <div class="stat-pill" style="padding:10px;"><span>Carbo</span><b style="font-size:16px;">${m.c}g</b></div>
            <div class="stat-pill" style="padding:10px;"><span>Gord</span><b style="font-size:16px;">${m.f}g</b></div>
          `;
        });

        modalEl.querySelector('#qty-back')?.addEventListener('click', () => {
          selectedFoodForQty = null;
          renderModalContent();
        });

        modalEl.querySelector('#qty-confirm')?.addEventListener('click', async () => {
          const qty = Math.max(0.1, Number(qtyInp.value) || 0);
          const m = scaleFoodMacros(selectedFoodForQty, qty);
          await addDietEntry(dateStr, {
            foodId: selectedFoodForQty.id,
            name: selectedFoodForQty.name,
            qty,
            unit: selectedFoodForQty.unit,
            ...m,
            time: curTime,
            period: curPeriod
          });
          ctx.showToast(`Registrado: ${selectedFoodForQty.name}`);
          selectedFoodForQty = null;
          renderModalContent();
        });

        modalEl.querySelector('#qty-explode')?.addEventListener('click', async () => {
          const factor = (Number(qtyInp.value) || 1) / (selectedFoodForQty.servings || 1);
          for (const ing of selectedFoodForQty.ingredients || []) {
            await addDietEntry(dateStr, {
              foodId: ing.foodId || null,
              name: ing.name,
              qty: Math.round((Number(ing.qty) || 1) * factor * 10) / 10,
              unit: ing.unit || 'g',
              kcal: Math.round((Number(ing.kcal) || 0) * factor),
              p: Math.round((Number(ing.p) || 0) * factor * 10) / 10,
              c: Math.round((Number(ing.c) || 0) * factor * 10) / 10,
              f: Math.round((Number(ing.f) || 0) * factor * 10) / 10,
              time: curTime,
              period: curPeriod
            });
          }
          ctx.showToast('Ingredientes da receita lançados');
          ctx.closeModal();
        });
      }

      modalEl.querySelector('#quick-add-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = modalEl.querySelector('#qa-name').value.trim() || 'Lançamento rápido';
        const p = Number(modalEl.querySelector('#qa-p').value) || 0;
        const c = Number(modalEl.querySelector('#qa-c').value) || 0;
        const f = Number(modalEl.querySelector('#qa-f').value) || 0;
        const rawKcal = modalEl.querySelector('#qa-kcal').value;
        const kcal = rawKcal !== '' ? Number(rawKcal) : Math.round(p * 4 + c * 4 + f * 9);

        if (kcal <= 0 && p <= 0 && c <= 0 && f <= 0) {
          ctx.showToast('Informe calorias ou macros');
          return;
        }

        await addDietEntry(dateStr, {
          name,
          qty: 1,
          unit: 'porção',
          kcal,
          p,
          c,
          f,
          time: curTime,
          period: curPeriod
        });
        ctx.showToast(`Quick Add salvo (${kcal} kcal)`);
        ctx.closeModal();
      });

      modalEl.querySelector('#btn-new-custom-food')?.addEventListener('click', () => {
        openCustomFoodModal(ctx, () =>
          openAddFoodModal(ctx, { dateStr, time: curTime, period: curPeriod, mode: 'library' })
        );
      });

      modalEl.querySelector('#btn-new-recipe')?.addEventListener('click', () => {
        openRecipeModal(ctx, () =>
          openAddFoodModal(ctx, { dateStr, time: curTime, period: curPeriod, mode: 'library' })
        );
      });

      modalEl.querySelectorAll('[data-del-lib]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const [kind, id, name] = btn.dataset.delLib.split('|');
          const ok = await ctx.confirmAction({
            title: kind === 'recipe' ? 'Excluir receita' : 'Excluir alimento',
            message: `Deseja realmente remover "${esc(name)}" da sua biblioteca?`
          });
          if (!ok) return;
          if (kind === 'recipe') await deleteRecipe(id);
          else await deleteCustomFood(id);
          ctx.showToast('Removido da biblioteca');
          renderModalContent();
        });
      });
    });
  };

  renderModalContent();
}

function openCustomFoodModal(ctx, onDone) {
  const html = `
    <div class="modal-card">
      <div class="modal-head">
        <h2>Novo alimento pessoal</h2>
        <button class="icon-btn" data-close-modal type="button">${icon('close', 16)}</button>
      </div>
      <form id="cf-form" class="stack" style="gap:10px;">
        <label class="field">
          <span>Nome do alimento</span>
          <input id="cf-name" class="inp" type="text" placeholder="Ex: Whey Growth Chocolate" required />
        </label>
        <div class="cols-3">
          <label class="field">
            <span>Porção base</span>
            <input id="cf-base" class="inp num" type="number" step="any" value="100" required />
          </label>
          <label class="field">
            <span>Unidade</span>
            <select id="cf-unit" class="inp">
              <option value="g">g</option>
              <option value="ml">ml</option>
              <option value="un">un</option>
              <option value="porção">porção</option>
            </select>
          </label>
          <label class="field">
            <span>Padrão 1-toque</span>
            <input id="cf-def" class="inp num" type="number" step="any" value="100" required />
          </label>
        </div>
        <div class="cols-2">
          <label class="field">
            <span>Calorias (na porção base)</span>
            <input id="cf-kcal" class="inp num" type="number" min="0" required />
          </label>
          <label class="field">
            <span>Proteína (g)</span>
            <input id="cf-p" class="inp num" type="number" step="0.1" min="0" value="0" />
          </label>
        </div>
        <div class="cols-2">
          <label class="field">
            <span>Carboidrato (g)</span>
            <input id="cf-c" class="inp num" type="number" step="0.1" min="0" value="0" />
          </label>
          <label class="field">
            <span>Gordura (g)</span>
            <input id="cf-f" class="inp num" type="number" step="0.1" min="0" value="0" />
          </label>
        </div>
        <button class="btn primary full" type="submit">Salvar alimento</button>
      </form>
    </div>
  `;

  ctx.openModal(html, (modalEl) => {
    modalEl.querySelector('#cf-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      await saveCustomFood({
        name: modalEl.querySelector('#cf-name').value,
        baseQty: Number(modalEl.querySelector('#cf-base').value),
        unit: modalEl.querySelector('#cf-unit').value,
        defaultQty: Number(modalEl.querySelector('#cf-def').value),
        kcal: Number(modalEl.querySelector('#cf-kcal').value),
        p: Number(modalEl.querySelector('#cf-p').value),
        c: Number(modalEl.querySelector('#cf-c').value),
        f: Number(modalEl.querySelector('#cf-f').value)
      });
      ctx.showToast('Alimento salvo na biblioteca');
      if (onDone) onDone();
      else ctx.closeModal();
    });
  });
}

function openRecipeModal(ctx, onDone) {
  let recipeName = '';
  let servings = 1;
  let ingredients = [];
  let q = '';

  const renderRcp = () => {
    const tot = sumMacros(ingredients);
    const perKcal = Math.round(tot.kcal / Math.max(1, servings));
    const matches = q.trim()
      ? searchAllFoods(q, state.config.customFoods, []).slice(0, 8)
      : COMMON_FOODS.slice(0, 6);

    const html = `
      <div class="modal-card">
        <div class="modal-head">
          <h2>Nova receita</h2>
          <button class="icon-btn" data-close-modal type="button">${icon('close', 16)}</button>
        </div>

        <div class="cols-2">
          <label class="field">
            <span>Nome da receita</span>
            <input id="rcp-name" class="inp" type="text" value="${esc(recipeName)}" placeholder="Ex: Vitamina de Whey" />
          </label>
          <label class="field">
            <span>Rende quantas porções?</span>
            <input id="rcp-servings" class="inp num" type="number" min="1" value="${servings}" />
          </label>
        </div>

        <div class="stat-pill" style="padding:10px 14px;">
          <span>Por porção (${ingredients.length} ingredientes)</span>
          <b style="font-size:15px;">${perKcal} kcal · P ${(tot.p / servings).toFixed(1)}g · C ${(tot.c / servings).toFixed(1)}g · G ${(tot.f / servings).toFixed(1)}g</b>
        </div>

        ${ingredients.length ? `
          <div class="food-list" style="max-height:130px;">
            ${ingredients
              .map(
                (ing, idx) => `
              <div class="food-row">
                <div class="food-row-info">
                  <div class="food-row-name">${esc(ing.name)} (${ing.qty}${esc(ing.unit)})</div>
                  <div class="food-row-meta">${ing.kcal} kcal · P ${ing.p} · C ${ing.c} · G ${ing.f}</div>
                </div>
                <button class="icon-btn danger" data-rm-ing="${idx}" type="button" style="width:30px;height:30px;">${icon('close', 13)}</button>
              </div>
            `
              )
              .join('')}
          </div>
        ` : ''}

        <input id="rcp-search" class="inp" type="search" value="${esc(q)}" placeholder="Buscar ingrediente para adicionar..." />
        <div class="food-list" style="max-height:160px;">
          ${matches
            .map((f) => {
              const def = f.defaultQty || f.baseQty;
              const m = scaleFoodMacros(f, def);
              return `
                <div class="food-row">
                  <div class="food-row-info">
                    <div class="food-row-name">${esc(f.name)}</div>
                    <div class="food-row-meta">${def} ${esc(f.unit)} · ${m.kcal} kcal</div>
                  </div>
                  <button class="icon-btn sail" data-add-ing="${esc(f.id)}" type="button" style="width:32px;height:32px;">${icon('plus', 14)}</button>
                </div>
              `;
            })
            .join('')}
        </div>

        <button class="btn primary full" id="rcp-save" type="button">Salvar receita</button>
      </div>
    `;

    ctx.openModal(html, (modalEl) => {
      modalEl.querySelector('#rcp-name').addEventListener('input', (e) => { recipeName = e.target.value; });
      modalEl.querySelector('#rcp-servings').addEventListener('input', (e) => {
        servings = Math.max(1, Number(e.target.value) || 1);
        renderRcp();
      });

      const sInp = modalEl.querySelector('#rcp-search');
      if (q) {
        sInp.focus();
        sInp.setSelectionRange(sInp.value.length, sInp.value.length);
      }
      sInp.addEventListener('input', (e) => {
        q = e.target.value;
        renderRcp();
      });

      const allMap = new Map([...state.config.customFoods, ...COMMON_FOODS].map((f) => [f.id, f]));
      modalEl.querySelectorAll('[data-add-ing]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const food = allMap.get(btn.dataset.addIng);
          if (!food) return;
          const qty = food.defaultQty || food.baseQty || 100;
          const m = scaleFoodMacros(food, qty);
          ingredients.push({ foodId: food.id, name: food.name, qty, unit: food.unit, ...m });
          renderRcp();
        });
      });

      modalEl.querySelectorAll('[data-rm-ing]').forEach((btn) => {
        btn.addEventListener('click', () => {
          ingredients.splice(Number(btn.dataset.rmIng), 1);
          renderRcp();
        });
      });

      modalEl.querySelector('#rcp-save').addEventListener('click', async () => {
        if (!recipeName.trim() || !ingredients.length) {
          ctx.showToast('Informe o nome e ao menos 1 ingrediente');
          return;
        }
        await saveRecipe({ name: recipeName, servings, ingredients });
        ctx.showToast('Receita salva na biblioteca');
        if (onDone) onDone();
        else ctx.closeModal();
      });
    });
  };

  renderRcp();
}

function openEditEntryModal(ctx, dateStr, entry) {
  const unitRatio = entry.qty > 0 ? 1 / entry.qty : 1;
  const baseKcal = entry.kcal * unitRatio;
  const baseP = entry.p * unitRatio;
  const baseC = entry.c * unitRatio;
  const baseF = entry.f * unitRatio;

  const periodOptions = MEAL_PERIODS.map(
    (p) => `<option value="${p.id}" ${entry.period === p.id ? 'selected' : ''}>${p.label}</option>`
  ).join('');

  const html = `
    <div class="modal-card">
      <div class="modal-head">
        <h2>Editar item</h2>
        <button class="icon-btn" data-close-modal type="button">${icon('close', 16)}</button>
      </div>
      <form id="edit-entry-form" class="stack" style="gap:10px;">
        <div class="card-title">${esc(entry.name)}</div>
        <div class="cols-3">
          <label class="field">
            <span>Qtd (${esc(entry.unit)})</span>
            <input id="ee-qty" class="inp num" type="number" step="any" min="0.1" value="${entry.qty}" required />
          </label>
          <label class="field">
            <span>Horário</span>
            <input id="ee-time" class="inp num" type="time" value="${esc(entry.time)}" required />
          </label>
          <label class="field">
            <span>Período</span>
            <select id="ee-period" class="inp">${periodOptions}</select>
          </label>
        </div>

        <div class="cols-4" id="ee-preview">
          <div class="stat-pill" style="padding:9px;"><span>Kcal</span><b style="font-size:15px;">${entry.kcal}</b></div>
          <div class="stat-pill" style="padding:9px;"><span>Prot</span><b style="font-size:15px;">${entry.p}g</b></div>
          <div class="stat-pill" style="padding:9px;"><span>Carbo</span><b style="font-size:15px;">${entry.c}g</b></div>
          <div class="stat-pill" style="padding:9px;"><span>Gord</span><b style="font-size:15px;">${entry.f}g</b></div>
        </div>

        <div class="btn-row">
          <button class="btn danger" id="ee-del" type="button">${icon('trash', 14)} Excluir</button>
          <button class="btn primary" type="submit" style="flex:1;">Salvar alterações</button>
        </div>
      </form>
    </div>
  `;

  ctx.openModal(html, (modalEl) => {
    const qtyInp = modalEl.querySelector('#ee-qty');
    const prevEl = modalEl.querySelector('#ee-preview');

    qtyInp.addEventListener('input', () => {
      const q = Math.max(0, Number(qtyInp.value) || 0);
      prevEl.innerHTML = `
        <div class="stat-pill" style="padding:9px;"><span>Kcal</span><b style="font-size:15px;">${Math.round(baseKcal * q)}</b></div>
        <div class="stat-pill" style="padding:9px;"><span>Prot</span><b style="font-size:15px;">${(baseP * q).toFixed(1)}g</b></div>
        <div class="stat-pill" style="padding:9px;"><span>Carbo</span><b style="font-size:15px;">${(baseC * q).toFixed(1)}g</b></div>
        <div class="stat-pill" style="padding:9px;"><span>Gord</span><b style="font-size:15px;">${(baseF * q).toFixed(1)}g</b></div>
      `;
    });

    modalEl.querySelector('#ee-del').addEventListener('click', async () => {
      const ok = await ctx.confirmAction({
        title: 'Excluir alimento',
        message: `Deseja realmente remover "${esc(entry.name)}" deste dia?`
      });
      if (!ok) return;
      await deleteDietEntry(dateStr, entry.id);
      ctx.showToast('Item removido');
      ctx.closeModal();
    });

    modalEl.querySelector('#edit-entry-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const q = Math.max(0.1, Number(qtyInp.value) || entry.qty);
      await updateDietEntry(dateStr, entry.id, {
        qty: q,
        kcal: Math.round(baseKcal * q),
        p: Math.round(baseP * q * 10) / 10,
        c: Math.round(baseC * q * 10) / 10,
        f: Math.round(baseF * q * 10) / 10,
        time: modalEl.querySelector('#ee-time').value || entry.time,
        period: modalEl.querySelector('#ee-period').value
      });
      ctx.showToast('Item atualizado');
      ctx.closeModal();
    });
  });
}

function openCopyBlockModal(ctx, fromDateStr, blockTime, blockPeriod) {
  const today = todayStr();
  const html = `
    <div class="modal-card">
      <div class="modal-head">
        <h2>Copiar ${esc(getPeriodLabel(blockPeriod))} (${esc(blockTime)})</h2>
        <button class="icon-btn" data-close-modal type="button">${icon('close', 16)}</button>
      </div>
      <form id="copy-block-form" class="stack" style="gap:10px;">
        <div class="cols-2">
          <label class="field">
            <span>Para a data</span>
            <input id="cb-date" class="inp num" type="date" value="${today}" required />
          </label>
          <label class="field">
            <span>Horário</span>
            <input id="cb-time" class="inp num" type="time" value="${esc(blockTime)}" required />
          </label>
        </div>
        <button class="btn primary full" type="submit">${icon('copy', 15)} Copiar refeição</button>
      </form>
    </div>
  `;

  ctx.openModal(html, (modalEl) => {
    modalEl.querySelector('#copy-block-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const toDate = modalEl.querySelector('#cb-date').value || today;
      const toTime = modalEl.querySelector('#cb-time').value || blockTime;
      const count = await copyBlockToDate(
        fromDateStr,
        blockTime,
        blockPeriod,
        toDate,
        toTime,
        inferPeriodFromTime(toTime, state.config.periodSchedule)
      );
      setSelectedDate(toDate);
      ctx.showToast(`${count} itens copiados`);
      ctx.closeModal();
    });
  });
}

function openDayActionsModal(ctx, dateStr) {
  const today = todayStr();
  const entries = getDietEntriesForDate(dateStr);

  const html = `
    <div class="modal-card">
      <div class="modal-head">
        <h2>Opções do dia (${formatDateShort(dateStr)})</h2>
        <button class="icon-btn" data-close-modal type="button">${icon('close', 16)}</button>
      </div>

      <div class="stack" style="gap:10px;">
        <label class="field">
          <span>Copiar este dia para outra data</span>
          <div class="row-gap">
            <input id="copy-day-target" class="inp num" type="date" value="${dateStr === today ? addDays(today, 1) : today}" />
            <button class="btn primary" id="btn-copy-day-go" type="button" ${!entries.length ? 'disabled' : ''}>Copiar</button>
          </div>
        </label>

        <div class="divider"></div>

        <button class="btn danger full" id="btn-clear-day" type="button" ${!entries.length ? 'disabled' : ''}>
          ${icon('trash', 15)} Limpar todos os alimentos deste dia
        </button>
      </div>
    </div>
  `;

  ctx.openModal(html, (modalEl) => {
    modalEl.querySelector('#btn-copy-day-go')?.addEventListener('click', async () => {
      const targetDate = modalEl.querySelector('#copy-day-target').value;
      if (!targetDate) return;
      const n = await copyDayToDate(dateStr, targetDate);
      setSelectedDate(targetDate);
      ctx.showToast(`Dia copiado (${n} itens)`);
      ctx.closeModal();
    });

    modalEl.querySelector('#btn-clear-day')?.addEventListener('click', async () => {
      const ok = await ctx.confirmAction({
        title: 'Limpar dia inteiro',
        message: `Todos os ${entries.length} alimentos de ${formatDateShort(dateStr)} serão apagados.`,
        confirmText: 'Limpar dia'
      });
      if (!ok) return;
      await clearDietDay(dateStr);
      ctx.showToast('Dia limpo');
      ctx.closeModal();
    });
  });
}

export function bindDietEvents(root, ctx) {
  const dateStr = state.selectedDate || todayStr();

  root.querySelectorAll('[data-pick-date]').forEach((btn) => {
    btn.addEventListener('click', () => setSelectedDate(btn.dataset.pickDate));
  });

  root.querySelectorAll('[data-shift-day]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setSelectedDate(addDays(dateStr, Number(btn.dataset.shiftDay)));
    });
  });

  root.querySelector('[data-act="toggle-macro-mode"]')?.addEventListener('click', () => {
    setUiPref('macroViewMode', state.ui.macroViewMode === 'remaining' ? 'consumed' : 'remaining');
  });

  root.querySelectorAll('[data-act="open-add-food"]').forEach((btn) => {
    btn.addEventListener('click', () => openAddFoodModal(ctx, { dateStr, mode: 'search' }));
  });

  root.querySelector('[data-act="open-quick-add"]')?.addEventListener('click', () => {
    openAddFoodModal(ctx, { dateStr, mode: 'quick' });
  });

  root.querySelector('[data-act="open-library"]')?.addEventListener('click', () => {
    openAddFoodModal(ctx, { dateStr, mode: 'library' });
  });

  root.querySelector('[data-act="open-periods"]')?.addEventListener('click', () => {
    openPeriodScheduleModal(ctx);
  });

  root.querySelector('[data-act="day-menu"]')?.addEventListener('click', () => {
    openDayActionsModal(ctx, dateStr);
  });

  root.querySelector('[data-act="copy-from-yesterday"]')?.addEventListener('click', async () => {
    const n = await copyDayToDate(addDays(dateStr, -1), dateStr);
    ctx.showToast(`${n} itens copiados do dia anterior`);
  });

  root.querySelectorAll('[data-add-to-block]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [time, period] = btn.dataset.addToBlock.split('|');
      openAddFoodModal(ctx, { dateStr, time, period, mode: 'search' });
    });
  });

  root.querySelectorAll('[data-copy-block]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [time, period] = btn.dataset.copyBlock.split('|');
      openCopyBlockModal(ctx, dateStr, time, period);
    });
  });

  root.querySelectorAll('[data-edit-entry]').forEach((el) => {
    el.addEventListener('click', () => {
      const entry = getDietEntriesForDate(dateStr).find((i) => i.id === el.dataset.editEntry);
      if (entry) openEditEntryModal(ctx, dateStr, entry);
    });
  });

  root.querySelectorAll('[data-del-entry]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const entry = getDietEntriesForDate(dateStr).find((i) => i.id === btn.dataset.delEntry);
      const ok = await ctx.confirmAction({
        title: 'Excluir alimento',
        message: `Deseja remover "${esc(entry?.name || 'este item')}" da dieta?`
      });
      if (!ok) return;
      await deleteDietEntry(dateStr, btn.dataset.delEntry);
      ctx.showToast('Item removido');
    });
  });
}
