import { icon } from './icons.js';
import {
  state,
  setUiPref,
  getDerived,
  logWeightEntry,
  deleteWeightEntry,
  saveMeasurementEntry,
  deleteMeasurementEntry,
  uploadProgressPhoto,
  removeProgressPhoto
} from './state.js';
import { todayStr, addDays, formatDateBR, formatDateShort } from './engine.js';
import { svgWeightTrendChart, svgLineChart } from './charts.js';

const MEASURE_FIELDS = [
  { key: 'waist', label: 'Cintura', unit: 'cm' },
  { key: 'chest', label: 'Peito', unit: 'cm' },
  { key: 'arm', label: 'Braço', unit: 'cm' },
  { key: 'thigh', label: 'Coxa', unit: 'cm' },
  { key: 'hip', label: 'Quadril', unit: 'cm' },
  { key: 'bf', label: '% Gordura', unit: '%' }
];

const POSE_LABELS = {
  frente: 'Frente',
  lado: 'Lado',
  costas: 'Costas'
};

let selectedMeasureKey = 'waist';
let photoPoseFilter = 'todas';
let compareMode = false;
let compareBeforeId = '';
let compareAfterId = '';

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function filterSeriesByRange(series, range) {
  if (!series.length || range === 'ALL') return series;
  const daysMap = { '7D': 7, '1M': 30, '3M': 90, '6M': 180 };
  const days = daysMap[range] || 30;
  const cutoff = addDays(todayStr(), -days);
  const filtered = series.filter((p) => p.date >= cutoff);
  return filtered.length ? filtered : series.slice(-2);
}

function formatSigned(val, unit = '', dec = 1) {
  const n = Number(val) || 0;
  return `${n > 0 ? '+' : ''}${n.toFixed(dec)}${unit}`;
}

export function renderEvolution() {
  const sec = state.ui.evoSection || 'weight';
  const range = state.ui.chartRange || '1M';
  const { weightTrend, expenditure } = getDerived();

  const navHtml = `
    <div class="row-between" style="flex-wrap:wrap;gap:10px;">
      <div class="seg-control" role="tablist">
        <button class="seg-btn ${sec === 'weight' ? 'active' : ''}" data-evo-sec="weight" type="button">Peso & Gasto</button>
        <button class="seg-btn ${sec === 'measures' ? 'active' : ''}" data-evo-sec="measures" type="button">Medidas</button>
        <button class="seg-btn ${sec === 'photos' ? 'active' : ''}" data-evo-sec="photos" type="button">Fotos</button>
      </div>

      ${sec === 'weight' ? `
        <button class="btn primary mini" data-act="add-weight" type="button">${icon('plus', 14)} Registrar peso</button>
      ` : sec === 'measures' ? `
        <button class="btn primary mini" data-act="add-measure" type="button">${icon('plus', 14)} Nova medida</button>
      ` : `
        <div class="row-gap">
          ${state.photos.length >= 2 ? `
            <button class="btn mini ${compareMode ? 'done' : ''}" data-act="toggle-compare" type="button">
              ${icon('compare', 14)} ${compareMode ? 'Fechar comparador' : 'Comparar'}
            </button>
          ` : ''}
          <button class="btn primary mini" data-act="add-photo" type="button">${icon('camera', 14)} Nova foto</button>
        </div>
      `}
    </div>
  `;

  let contentHtml = '';

  if (sec === 'weight') {
    const wtFiltered = filterSeriesByRange(weightTrend.series, range);
    const tdeeFiltered = filterSeriesByRange(expenditure.series, range).map((p) => ({
      date: p.date,
      value: p.tdee
    }));

    const rangeBtns = ['7D', '1M', '3M', '6M', 'ALL']
      .map(
        (r) =>
          `<button class="chip ${range === r ? 'active' : ''}" data-chart-range="${r}" type="button">${r === 'ALL' ? 'Tudo' : r}</button>`
      )
      .join('');

    const recentWeights = [...state.weights].reverse().slice(0, 14);
    const confBadge =
      expenditure.confidence === 'alta'
        ? '<span class="badge done">Calibrado</span>'
        : expenditure.confidence === 'calibrando'
          ? '<span class="badge warn">Calibrando</span>'
          : '<span class="badge">Estimativa inicial</span>';

    contentHtml = `
      <div class="cols-3">
        <div class="stat-pill">
          <span>Balança</span>
          <b>${weightTrend.latestScale ? `${weightTrend.latestScale.toFixed(1)}` : '--'}</b>
          <small>último peso (kg)</small>
        </div>
        <div class="stat-pill">
          <span>Tendência</span>
          <b>${weightTrend.latestTrend ? `${weightTrend.latestTrend.toFixed(1)}` : '--'}</b>
          <small>${weightTrend.series.length > 1 ? `${formatSigned(weightTrend.delta14d, ' kg')} (14d)` : 'média móvel'}</small>
        </div>
        <div class="stat-pill">
          <span>Gasto real</span>
          <b>${expenditure.currentTDEE}</b>
          <small>kcal / dia</small>
        </div>
      </div>

      <div class="grid-2">
        <section class="card">
          <div class="card-head">
            <div>
              <div class="card-title">Peso x Tendência</div>
              <div class="muted" style="font-size:12px;">Curva suave filtra retenção diária</div>
            </div>
            <div class="chip-row">${rangeBtns}</div>
          </div>

          <div class="chart-box">
            ${svgWeightTrendChart(wtFiltered, Number(state.config.goal.targetWeight) || null)}
          </div>

          <div class="row-between muted" style="font-size:11px;margin-top:8px;font-weight:600;">
            <span>Linha clara: Peso Tendência</span>
            <span>Pontos: Balança</span>
          </div>
        </section>

        <section class="card">
          <div class="card-head">
            <div>
              <div class="card-title">Gasto Energético (TDEE)</div>
              <div class="muted" style="font-size:12px;">Atualiza com sua dieta e tendência de peso</div>
            </div>
            ${confBadge}
          </div>

          <div class="chart-box">
            ${svgLineChart(tdeeFiltered, {
              color: '#9c8674',
              decimals: 0,
              emptyText: 'Registre dieta e peso para calibrar o gasto'
            })}
          </div>
        </section>
      </div>

      <section class="card">
        <div class="card-head">
          <div class="card-title">Últimas pesagens</div>
          <span class="muted num" style="font-size:12px;font-weight:700;">${state.weights.length} registros</span>
        </div>
        ${!recentWeights.length ? `
          <div class="empty-state" style="padding:18px 8px;">
            <p>Nenhuma pesagem registrada ainda.</p>
            <button class="btn primary mini" data-act="add-weight" type="button">${icon('plus', 14)} Registrar primeiro peso</button>
          </div>
        ` : `
          <div class="meal-items">
            ${recentWeights
              .map(
                (w) => `
              <div class="meal-item" style="padding:10px 4px;">
                <div>
                  <div class="num" style="font-weight:800;font-size:15px;">${w.weight.toFixed(1)} kg</div>
                  <div class="muted" style="font-size:12px;">${formatDateBR(w.date)}${w.note ? ` · ${esc(w.note)}` : ''}</div>
                </div>
                <button class="icon-btn danger" data-del-weight="${esc(w.date)}" type="button" style="width:32px;height:32px;" title="Excluir pesagem">
                  ${icon('trash', 14)}
                </button>
              </div>
            `
              )
              .join('')}
          </div>
        `}
      </section>
    `;
  } else if (sec === 'measures') {
    const activeField = MEASURE_FIELDS.find((f) => f.key === selectedMeasureKey) || MEASURE_FIELDS[0];
    const pts = state.measurements
      .filter((m) => Number.isFinite(Number(m[activeField.key])) && Number(m[activeField.key]) > 0)
      .map((m) => ({ date: m.date, value: Number(m[activeField.key]) }));

    const latestVal = pts.length ? pts[pts.length - 1].value : null;
    const firstVal = pts.length > 1 ? pts[0].value : null;
    const totalDiff = latestVal !== null && firstVal !== null ? latestVal - firstVal : null;

    const fieldChips = MEASURE_FIELDS.map(
      (f) => `<button class="chip ${selectedMeasureKey === f.key ? 'active' : ''}" data-measure-key="${f.key}" type="button">${f.label}</button>`
    ).join('');

    const recentMeasures = [...state.measurements].reverse().slice(0, 12);

    contentHtml = `
      <div class="grid-2">
        <section class="card">
          <div class="card-head">
            <div>
              <div class="card-title">${activeField.label}</div>
              <div class="muted num" style="font-size:12px;font-weight:700;">
                ${latestVal !== null ? `Atual: ${latestVal.toFixed(1)} ${activeField.unit}` : 'Sem registros'}
                ${totalDiff !== null ? ` · Total: ${formatSigned(totalDiff, ` ${activeField.unit}`)}` : ''}
              </div>
            </div>
            <span class="muted">${icon('ruler', 16)}</span>
          </div>

          <div class="chip-row" style="margin-bottom:12px;">${fieldChips}</div>

          <div class="chart-box">
            ${svgLineChart(pts, {
              color: '#ede6d8',
              decimals: 1,
              emptyText: `Sem medidas de ${activeField.label.toLowerCase()} ainda`
            })}
          </div>
        </section>

        <section class="card">
          <div class="card-head">
            <div class="card-title">Histórico de medidas</div>
            <span class="muted num" style="font-size:12px;font-weight:700;">${state.measurements.length} registros</span>
          </div>

          ${!recentMeasures.length ? `
            <div class="empty-state" style="padding:20px 8px;">
              <p>Acompanhe cintura, peito, braço, coxa e % de gordura ao longo das semanas.</p>
              <button class="btn primary mini" data-act="add-measure" type="button">${icon('plus', 14)} Registrar medidas</button>
            </div>
          ` : `
            <div class="stack" style="gap:8px;">
              ${recentMeasures
                .map((m) => {
                  const summary = MEASURE_FIELDS.filter((f) => m[f.key] != null)
                    .map((f) => `${f.label}: ${m[f.key]}${f.unit}`)
                    .join(' · ');
                  return `
                    <div class="food-row">
                      <div class="food-row-info">
                        <div class="food-row-name num">${formatDateBR(m.date)}</div>
                        <div class="food-row-meta">${summary || 'Sem valores'}${m.note ? ` · ${esc(m.note)}` : ''}</div>
                      </div>
                      <button class="icon-btn danger" data-del-measure="${esc(m.id)}|${esc(m.date)}" type="button" style="width:32px;height:32px;">
                        ${icon('trash', 14)}
                      </button>
                    </div>
                  `;
                })
                .join('')}
            </div>
          `}
        </section>
      </div>
    `;
  } else {
    const filteredPhotos =
      photoPoseFilter === 'todas'
        ? state.photos
        : state.photos.filter((p) => (p.pose || 'frente') === photoPoseFilter);

    const poseChips = ['todas', 'frente', 'lado', 'costas']
      .map(
        (p) =>
          `<button class="chip ${photoPoseFilter === p ? 'active' : ''}" data-photo-pose="${p}" type="button">${p === 'todas' ? 'Todas' : POSE_LABELS[p]}</button>`
      )
      .join('');

    let compareHtml = '';
    if (compareMode && state.photos.length >= 2) {
      const oldest = state.photos[state.photos.length - 1];
      const newest = state.photos[0];
      if (!compareBeforeId || !state.photos.some((p) => p.id === compareBeforeId)) compareBeforeId = oldest.id;
      if (!compareAfterId || !state.photos.some((p) => p.id === compareAfterId)) compareAfterId = newest.id;

      const beforePh = state.photos.find((p) => p.id === compareBeforeId) || oldest;
      const afterPh = state.photos.find((p) => p.id === compareAfterId) || newest;

      const optsHtml = (selectedId) =>
        state.photos
          .map(
            (p) =>
              `<option value="${esc(p.id)}" ${p.id === selectedId ? 'selected' : ''}>${formatDateShort(p.date)} · ${POSE_LABELS[p.pose] || p.pose}${p.weight ? ` (${p.weight}kg)` : ''}</option>`
          )
          .join('');

      const wDelta =
        beforePh.weight && afterPh.weight
          ? formatSigned(afterPh.weight - beforePh.weight, ' kg', 1)
          : '';

      compareHtml = `
        <section class="card">
          <div class="card-head">
            <div class="card-title">Antes x Depois</div>
            ${wDelta ? `<span class="badge done num">${wDelta}</span>` : ''}
          </div>
          <div class="cols-2" style="margin-bottom:10px;">
            <select id="cmp-before" class="inp">${optsHtml(beforePh.id)}</select>
            <select id="cmp-after" class="inp">${optsHtml(afterPh.id)}</select>
          </div>
          <div class="compare-grid">
            <div class="compare-slot">
              <img src="${beforePh.dataUrl}" alt="Antes" />
              <div class="compare-slot-meta">
                <span>${formatDateShort(beforePh.date)}</span>
                <b>${beforePh.weight ? `${beforePh.weight} kg` : POSE_LABELS[beforePh.pose] || ''}</b>
              </div>
            </div>
            <div class="compare-slot">
              <img src="${afterPh.dataUrl}" alt="Depois" />
              <div class="compare-slot-meta">
                <span>${formatDateShort(afterPh.date)}</span>
                <b>${afterPh.weight ? `${afterPh.weight} kg` : POSE_LABELS[afterPh.pose] || ''}</b>
              </div>
            </div>
          </div>
        </section>
      `;
    }

    contentHtml = `
      ${compareHtml}
      <section class="card">
        <div class="card-head">
          <div class="chip-row">${poseChips}</div>
          <span class="muted num" style="font-size:12px;font-weight:700;">${filteredPhotos.length} fotos</span>
        </div>

        ${!filteredPhotos.length ? `
          <div class="empty-state">
            <div class="empty-state-icon">${icon('camera', 22)}</div>
            <h3>Galeria vazia</h3>
            <p>Suas fotos são comprimidas automaticamente (~800px) para economizar espaço no Firebase.</p>
            <button class="btn primary mini" data-act="add-photo" type="button">${icon('camera', 14)} Adicionar foto</button>
          </div>
        ` : `
          <div class="photo-grid">
            ${filteredPhotos
              .map(
                (p) => `
              <div class="photo-tile" data-view-photo="${esc(p.id)}">
                <img src="${p.dataUrl}" alt="Evolução ${formatDateShort(p.date)}" loading="lazy" />
                <div class="photo-tile-caption">
                  <span class="num">${formatDateShort(p.date)}</span>
                  <span class="num">${p.weight ? `${p.weight}kg` : POSE_LABELS[p.pose] || ''}</span>
                </div>
              </div>
            `
              )
              .join('')}
          </div>
        `}
      </section>
    `;
  }

  return `<div class="stack">${navHtml}${contentHtml}</div>`;
}

export function openWeightModal(ctx) {
  const today = todayStr();
  const existingToday = state.weights.find((w) => w.date === today);
  const lastWeight = existingToday
    ? existingToday.weight
    : state.weights.length
      ? state.weights[state.weights.length - 1].weight
      : state.config.profile.weight || 75;

  const html = `
    <div class="modal-card">
      <div class="modal-head">
        <h2>Registrar peso</h2>
        <button class="icon-btn" data-close-modal type="button">${icon('close', 16)}</button>
      </div>
      <form id="weight-form" class="stack" style="gap:10px;">
        <div class="cols-2">
          <label class="field">
            <span>Peso (kg)</span>
            <input id="wf-kg" class="inp num" type="number" step="0.1" min="25" max="280" value="${lastWeight}" required />
          </label>
          <label class="field">
            <span>Data</span>
            <input id="wf-date" class="inp num" type="date" value="${today}" required />
          </label>
        </div>
        <label class="field">
          <span>Observação (opcional)</span>
          <input id="wf-note" class="inp" type="text" value="${esc(existingToday?.note || '')}" placeholder="Ex: em jejum" />
        </label>
        <button class="btn primary full" type="submit">${icon('check', 15)} Salvar peso</button>
      </form>
    </div>
  `;

  ctx.openModal(html, (modalEl) => {
    const kgInp = modalEl.querySelector('#wf-kg');
    kgInp.focus();
    kgInp.select();

    modalEl.querySelector('#weight-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const val = Number(kgInp.value);
      const date = modalEl.querySelector('#wf-date').value || today;
      const note = modalEl.querySelector('#wf-note').value;
      if (!Number.isFinite(val) || val <= 20) return;
      await logWeightEntry(date, val, note);
      ctx.showToast(`Peso salvo: ${val.toFixed(1)} kg`);
      ctx.closeModal();
    });
  });
}

function openMeasureModal(ctx) {
  const today = todayStr();
  const latest = state.measurements[state.measurements.length - 1] || {};

  const html = `
    <div class="modal-card">
      <div class="modal-head">
        <h2>Registrar medidas</h2>
        <button class="icon-btn" data-close-modal type="button">${icon('close', 16)}</button>
      </div>
      <form id="measure-form" class="stack" style="gap:10px;">
        <label class="field">
          <span>Data</span>
          <input id="mf-date" class="inp num" type="date" value="${today}" required />
        </label>
        <div class="cols-2">
          <label class="field"><span>Cintura (cm)</span><input id="mf-waist" class="inp num" type="number" step="0.1" placeholder="${latest.waist ?? ''}" /></label>
          <label class="field"><span>Peito (cm)</span><input id="mf-chest" class="inp num" type="number" step="0.1" placeholder="${latest.chest ?? ''}" /></label>
          <label class="field"><span>Braço (cm)</span><input id="mf-arm" class="inp num" type="number" step="0.1" placeholder="${latest.arm ?? ''}" /></label>
          <label class="field"><span>Coxa (cm)</span><input id="mf-thigh" class="inp num" type="number" step="0.1" placeholder="${latest.thigh ?? ''}" /></label>
          <label class="field"><span>Quadril (cm)</span><input id="mf-hip" class="inp num" type="number" step="0.1" placeholder="${latest.hip ?? ''}" /></label>
          <label class="field"><span>% Gordura</span><input id="mf-bf" class="inp num" type="number" step="0.1" placeholder="${latest.bf ?? ''}" /></label>
        </div>
        <label class="field">
          <span>Nota (opcional)</span>
          <input id="mf-note" class="inp" type="text" placeholder="Ex: medição matinal" />
        </label>
        <button class="btn primary full" type="submit">${icon('check', 15)} Salvar medidas</button>
      </form>
    </div>
  `;

  ctx.openModal(html, (modalEl) => {
    modalEl.querySelector('#measure-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      await saveMeasurementEntry({
        date: modalEl.querySelector('#mf-date').value || today,
        waist: modalEl.querySelector('#mf-waist').value,
        chest: modalEl.querySelector('#mf-chest').value,
        arm: modalEl.querySelector('#mf-arm').value,
        thigh: modalEl.querySelector('#mf-thigh').value,
        hip: modalEl.querySelector('#mf-hip').value,
        bf: modalEl.querySelector('#mf-bf').value,
        note: modalEl.querySelector('#mf-note').value
      });
      ctx.showToast('Medidas salvas');
      ctx.closeModal();
    });
  });
}

function openPhotoUploadModal(ctx) {
  const today = todayStr();
  const latestWeight = state.weights.length ? state.weights[state.weights.length - 1].weight : '';

  const html = `
    <div class="modal-card">
      <div class="modal-head">
        <h2>Nova foto de evolução</h2>
        <button class="icon-btn" data-close-modal type="button">${icon('close', 16)}</button>
      </div>
      <form id="photo-form" class="stack" style="gap:10px;">
        <label class="field">
          <span>Selecionar imagem</span>
          <input id="pf-file" class="inp" type="file" accept="image/*" required />
        </label>
        <div class="cols-3">
          <label class="field">
            <span>Data</span>
            <input id="pf-date" class="inp num" type="date" value="${today}" required />
          </label>
          <label class="field">
            <span>Ângulo</span>
            <select id="pf-pose" class="inp">
              <option value="frente">Frente</option>
              <option value="lado">Lado</option>
              <option value="costas">Costas</option>
            </select>
          </label>
          <label class="field">
            <span>Peso (kg)</span>
            <input id="pf-weight" class="inp num" type="number" step="0.1" value="${latestWeight}" placeholder="Opcional" />
          </label>
        </div>
        <label class="field">
          <span>Nota (opcional)</span>
          <input id="pf-note" class="inp" type="text" placeholder="Ex: 4 semanas de cutting" />
        </label>
        <button id="pf-submit" class="btn primary full" type="submit">${icon('camera', 15)} Salvar foto</button>
      </form>
    </div>
  `;

  ctx.openModal(html, (modalEl) => {
    modalEl.querySelector('#photo-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const file = modalEl.querySelector('#pf-file').files?.[0];
      if (!file) return;
      const submitBtn = modalEl.querySelector('#pf-submit');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Comprimindo e salvando...';
      try {
        await uploadProgressPhoto(file, {
          date: modalEl.querySelector('#pf-date').value || today,
          pose: modalEl.querySelector('#pf-pose').value,
          weight: modalEl.querySelector('#pf-weight').value,
          note: modalEl.querySelector('#pf-note').value
        });
        ctx.showToast('Foto salva');
        ctx.closeModal();
      } catch {
        ctx.showToast('Erro ao processar foto');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Salvar foto';
      }
    });
  });
}

function openPhotoViewModal(ctx, photo) {
  const html = `
    <div class="modal-card">
      <div class="modal-head">
        <h2>${formatDateBR(photo.date)} · ${POSE_LABELS[photo.pose] || photo.pose}</h2>
        <button class="icon-btn" data-close-modal type="button">${icon('close', 16)}</button>
      </div>
      <img src="${photo.dataUrl}" alt="Foto de evolução" style="width:100%;border-radius:16px;max-height:58dvh;object-fit:contain;background:#09090a;" />
      <div class="row-between muted" style="font-size:13px;">
        <span class="num">${photo.weight ? `${photo.weight} kg` : 'Sem peso vinculado'}</span>
        <span>${esc(photo.note || '')}</span>
      </div>
      <button class="btn danger full" id="pv-delete" type="button">${icon('trash', 15)} Excluir foto</button>
    </div>
  `;

  ctx.openModal(html, (modalEl) => {
    modalEl.querySelector('#pv-delete').addEventListener('click', async () => {
      const ok = await ctx.confirmAction({
        title: 'Excluir foto',
        message: `Deseja realmente apagar a foto de ${formatDateBR(photo.date)}? Esta ação não pode ser desfeita.`
      });
      if (!ok) return;
      await removeProgressPhoto(photo.id);
      ctx.showToast('Foto excluída');
      ctx.closeModal();
    });
  });
}

export function bindEvolutionEvents(root, ctx) {
  root.querySelectorAll('[data-evo-sec]').forEach((btn) => {
    btn.addEventListener('click', () => setUiPref('evoSection', btn.dataset.evoSec));
  });

  root.querySelectorAll('[data-chart-range]').forEach((btn) => {
    btn.addEventListener('click', () => setUiPref('chartRange', btn.dataset.chartRange));
  });

  root.querySelectorAll('[data-act="add-weight"]').forEach((btn) => {
    btn.addEventListener('click', () => openWeightModal(ctx));
  });

  root.querySelectorAll('[data-del-weight]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const dateStr = btn.dataset.delWeight;
      const ok = await ctx.confirmAction({
        title: 'Excluir pesagem',
        message: `Deseja realmente apagar a pesagem de ${formatDateBR(dateStr)}?`
      });
      if (!ok) return;
      await deleteWeightEntry(dateStr);
      ctx.showToast('Pesagem removida');
    });
  });

  root.querySelectorAll('[data-measure-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedMeasureKey = btn.dataset.measureKey;
      ctx.rerender();
    });
  });

  root.querySelectorAll('[data-act="add-measure"]').forEach((btn) => {
    btn.addEventListener('click', () => openMeasureModal(ctx));
  });

  root.querySelectorAll('[data-del-measure]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const [id, dateStr] = btn.dataset.delMeasure.split('|');
      const ok = await ctx.confirmAction({
        title: 'Excluir medidas',
        message: `Deseja realmente apagar as medidas de ${formatDateBR(dateStr)}?`
      });
      if (!ok) return;
      await deleteMeasurementEntry(id);
      ctx.showToast('Medida removida');
    });
  });

  root.querySelectorAll('[data-act="add-photo"]').forEach((btn) => {
    btn.addEventListener('click', () => openPhotoUploadModal(ctx));
  });

  root.querySelector('[data-act="toggle-compare"]')?.addEventListener('click', () => {
    compareMode = !compareMode;
    ctx.rerender();
  });

  root.querySelectorAll('[data-photo-pose]').forEach((btn) => {
    btn.addEventListener('click', () => {
      photoPoseFilter = btn.dataset.photoPose;
      ctx.rerender();
    });
  });

  root.querySelector('#cmp-before')?.addEventListener('change', (e) => {
    compareBeforeId = e.target.value;
    ctx.rerender();
  });

  root.querySelector('#cmp-after')?.addEventListener('change', (e) => {
    compareAfterId = e.target.value;
    ctx.rerender();
  });

  root.querySelectorAll('[data-view-photo]').forEach((tile) => {
    tile.addEventListener('click', () => {
      const ph = state.photos.find((p) => p.id === tile.dataset.viewPhoto);
      if (ph) openPhotoViewModal(ctx, ph);
    });
  });
}
