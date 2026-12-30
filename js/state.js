import {
  subscribeModuleDoc,
  saveModuleDoc,
  subscribeDietMonth,
  saveDietMonth,
  subscribePhotos,
  savePhotoDoc,
  deletePhotoDoc,
  compressPhotoToDataUrl
} from './firebase.js';
import {
  DEFAULT_PERIOD_SCHEDULE,
  todayStr,
  addDays,
  monthKeyFromDate,
  weekdayIndex,
  estimateInitialTDEE,
  computeWeightTrend,
  computeExpenditure,
  buildWeeklyProgram,
  buildCheckInProposal,
  inferPeriodFromTime
} from './engine.js';

function genId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function defaultConfig() {
  const profile = {
    sex: 'M',
    age: 28,
    height: 175,
    weight: 78,
    activity: 'moderado',
    initialTDEE: 2450
  };
  const goal = {
    type: 'lose',
    targetWeight: 72,
    rateKgPerWeek: 0.5,
    dietStyle: 'equilibrada',
    proteinLevel: 'alta',
    highDays: []
  };
  return {
    onboardingDone: false,
    profile,
    goal,
    periodSchedule: { ...DEFAULT_PERIOD_SCHEDULE },
    program: buildWeeklyProgram(profile.initialTDEE, goal, profile, profile.weight),
    createdAtDate: todayStr(),
    lastCheckInDate: todayStr(),
    checkInHistory: [],
    customFoods: [],
    recipes: [],
    favorites: [],
    recentFoodIds: []
  };
}

const listeners = new Set();
const unsubs = [];
const monthUnsubs = new Map();

export const state = {
  user: null,
  syncStatus: 'synced',
  activeTab: 'dashboard',
  selectedDate: todayStr(),
  config: defaultConfig(),
  weights: [],
  measurements: [],
  photos: [],
  dietMonths: {},
  ui: {
    macroViewMode: 'consumed',
    dashCardView: 'daily',
    chartRange: '1M',
    evoSection: 'weight'
  }
};

export function subscribeState(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notify() {
  for (const fn of listeners) {
    try {
      fn(state);
    } catch (err) {
      console.error('Erro ao atualizar interface:', err);
    }
  }
}

export function setSyncStatus(status) {
  state.syncStatus = status;
  notify();
}

export function setTab(tab) {
  state.activeTab = tab;
  notify();
}

export function setSelectedDate(dateStr) {
  state.selectedDate = dateStr;
  if (state.user) {
    ensureDietMonthSubscribed(monthKeyFromDate(dateStr));
  }
  notify();
}

export function setUiPref(key, value) {
  state.ui[key] = value;
  notify();
}

function parseEvolucaoDoc(data) {
  if (!data || typeof data !== 'object') {
    return { weights: [], measurements: [] };
  }

  const rawWeights = Array.isArray(data.weights)
    ? data.weights
    : Array.isArray(data.pesos)
      ? data.pesos
      : [];

  const weights = rawWeights
    .map((w) => ({
      id: w.id || genId('w'),
      date: w.date || w.data || '',
      weight: Number(w.weight ?? w.peso),
      note: w.note || w.obs || ''
    }))
    .filter((w) => w.date && Number.isFinite(w.weight))
    .sort((a, b) => a.date.localeCompare(b.date));

  const rawMeasures = Array.isArray(data.measurements)
    ? data.measurements
    : Array.isArray(data.medidas)
      ? data.medidas
      : [];

  const measurements = rawMeasures
    .map((m) => ({
      id: m.id || genId('m'),
      date: m.date || m.data || '',
      waist: m.waist ?? m.cintura ?? null,
      chest: m.chest ?? m.peito ?? null,
      arm: m.arm ?? m.braco ?? null,
      thigh: m.thigh ?? m.coxa ?? null,
      hip: m.hip ?? m.quadril ?? null,
      bf: m.bf ?? m.gordura ?? null,
      note: m.note || m.obs || ''
    }))
    .filter((m) => m.date)
    .sort((a, b) => a.date.localeCompare(b.date));

  return { weights, measurements };
}

function ensureDietMonthSubscribed(monthKey) {
  if (!state.user || monthUnsubs.has(monthKey)) return;

  const unsub = subscribeDietMonth(
    state.user.uid,
    monthKey,
    (data) => {
      state.dietMonths[monthKey] = data?.days || {};
      notify();
    },
    (err) => {
      console.error('Erro ao sincronizar dieta:', err);
      setSyncStatus('error');
    }
  );
  monthUnsubs.set(monthKey, unsub);
}

export function startUserSync(user) {
  stopUserSync();
  state.user = user;
  setSyncStatus('syncing');

  unsubs.push(
    subscribeModuleDoc(
      user.uid,
      'meumacro',
      (data) => {
        if (data) {
          const base = defaultConfig();
          state.config = {
            ...base,
            ...data,
            profile: { ...base.profile, ...(data.profile || {}) },
            goal: { ...base.goal, ...(data.goal || {}) },
            periodSchedule: { ...DEFAULT_PERIOD_SCHEDULE, ...(data.periodSchedule || {}) },
            customFoods: Array.isArray(data.customFoods) ? data.customFoods : [],
            recipes: Array.isArray(data.recipes) ? data.recipes : [],
            favorites: Array.isArray(data.favorites) ? data.favorites : [],
            recentFoodIds: Array.isArray(data.recentFoodIds) ? data.recentFoodIds : [],
            checkInHistory: Array.isArray(data.checkInHistory) ? data.checkInHistory : []
          };
        } else {
          state.config = defaultConfig();
        }
        state.syncStatus = 'synced';
        notify();
      },
      (err) => {
        console.error('Erro meumacro:', err);
        setSyncStatus('error');
      }
    )
  );

  unsubs.push(
    subscribeModuleDoc(
      user.uid,
      'evolucao',
      (data) => {
        const parsed = parseEvolucaoDoc(data);
        state.weights = parsed.weights;
        state.measurements = parsed.measurements;
        state.syncStatus = 'synced';
        notify();
      },
      (err) => {
        console.error('Erro evolucao:', err);
        setSyncStatus('error');
      }
    )
  );

  unsubs.push(
    subscribePhotos(
      user.uid,
      (list) => {
        state.photos = list;
        notify();
      },
      (err) => {
        console.error('Erro fotos:', err);
      }
    )
  );

  const today = todayStr();
  const monthsToLoad = new Set([
    monthKeyFromDate(today),
    monthKeyFromDate(addDays(today, -31)),
    monthKeyFromDate(addDays(today, -62))
  ]);
  for (const mk of monthsToLoad) {
    ensureDietMonthSubscribed(mk);
  }
}

export function stopUserSync() {
  while (unsubs.length) {
    const fn = unsubs.pop();
    try { fn(); } catch {}
  }
  for (const fn of monthUnsubs.values()) {
    try { fn(); } catch {}
  }
  monthUnsubs.clear();
  state.user = null;
  state.config = defaultConfig();
  state.weights = [];
  state.measurements = [];
  state.photos = [];
  state.dietMonths = {};
}

export function getAllDietDaysMap() {
  const map = {};
  for (const daysObj of Object.values(state.dietMonths)) {
    if (!daysObj || typeof daysObj !== 'object') continue;
    for (const [dateStr, entries] of Object.entries(daysObj)) {
      if (Array.isArray(entries)) map[dateStr] = entries;
    }
  }
  return map;
}

export function getDietEntriesForDate(dateStr) {
  const mk = monthKeyFromDate(dateStr);
  const days = state.dietMonths[mk];
  return days && Array.isArray(days[dateStr]) ? days[dateStr] : [];
}

export function getDerived() {
  const dietDaysMap = getAllDietDaysMap();
  const weightTrend = computeWeightTrend(state.weights);
  const expenditure = computeExpenditure(state.config.profile, weightTrend, dietDaysMap);

  const program =
    state.config.program && Array.isArray(state.config.program.days) && state.config.program.days.length === 7
      ? state.config.program
      : buildWeeklyProgram(
          expenditure.currentTDEE,
          state.config.goal,
          state.config.profile,
          weightTrend.latestTrend
        );

  const checkIn = buildCheckInProposal(state.config, expenditure, weightTrend);

  return {
    dietDaysMap,
    weightTrend,
    expenditure,
    program,
    checkIn
  };
}

export function getTargetForDate(dateStr) {
  const { program } = getDerived();
  const idx = weekdayIndex(dateStr);
  return program.days[idx] || program.avgMacros;
}

async function persistConfig() {
  if (!state.user) return;
  setSyncStatus('syncing');
  try {
    await saveModuleDoc(state.user.uid, 'meumacro', state.config, true);
    setSyncStatus('synced');
  } catch (err) {
    console.error('Erro ao salvar configuracao:', err);
    setSyncStatus('error');
    throw err;
  }
}

async function persistEvolucao() {
  if (!state.user) return;
  setSyncStatus('syncing');
  try {
    await saveModuleDoc(
      state.user.uid,
      'evolucao',
      {
        weights: state.weights,
        measurements: state.measurements,
        updatedAt: Date.now()
      },
      true
    );
    setSyncStatus('synced');
  } catch (err) {
    console.error('Erro ao salvar evolucao:', err);
    setSyncStatus('error');
    throw err;
  }
}

async function persistDietDay(dateStr, entries) {
  if (!state.user) return;
  const mk = monthKeyFromDate(dateStr);
  if (!state.dietMonths[mk]) state.dietMonths[mk] = {};
  state.dietMonths[mk][dateStr] = entries;
  ensureDietMonthSubscribed(mk);
  notify();

  setSyncStatus('syncing');
  try {
    await saveDietMonth(state.user.uid, mk, {
      days: {
        [dateStr]: entries
      },
      updatedAt: Date.now()
    });
    setSyncStatus('synced');
  } catch (err) {
    console.error('Erro ao salvar dieta:', err);
    setSyncStatus('error');
    throw err;
  }
}

// Acoes de Dieta
export async function addDietEntry(dateStr, rawEntry) {
  const current = [...getDietEntriesForDate(dateStr)];
  const time = rawEntry.time || '12:00';
  const entry = {
    id: genId('f'),
    foodId: rawEntry.foodId || null,
    name: String(rawEntry.name || 'Alimento').trim(),
    qty: Number(rawEntry.qty) || 1,
    unit: rawEntry.unit || 'g',
    kcal: Math.round(Number(rawEntry.kcal) || 0),
    p: Math.round((Number(rawEntry.p) || 0) * 10) / 10,
    c: Math.round((Number(rawEntry.c) || 0) * 10) / 10,
    f: Math.round((Number(rawEntry.f) || 0) * 10) / 10,
    time,
    period: rawEntry.period || inferPeriodFromTime(time, state.config.periodSchedule)
  };
  current.push(entry);

  if (entry.foodId) {
    const rec = [entry.foodId, ...state.config.recentFoodIds.filter((id) => id !== entry.foodId)].slice(0, 18);
    state.config.recentFoodIds = rec;
    persistConfig().catch(() => {});
  }

  await persistDietDay(dateStr, current);
  return entry;
}

export async function updateDietEntry(dateStr, entryId, patch) {
  const current = getDietEntriesForDate(dateStr).map((item) => {
    if (item.id !== entryId) return item;
    const nextTime = patch.time ?? item.time;
    return {
      ...item,
      ...patch,
      time: nextTime,
      period: patch.period ?? item.period ?? inferPeriodFromTime(nextTime, state.config.periodSchedule)
    };
  });
  await persistDietDay(dateStr, current);
}

export async function deleteDietEntry(dateStr, entryId) {
  const current = getDietEntriesForDate(dateStr).filter((item) => item.id !== entryId);
  await persistDietDay(dateStr, current);
}

export async function copyBlockToDate(fromDateStr, blockTime, blockPeriod, toDateStr, targetTime, targetPeriod) {
  const sourceItems = getDietEntriesForDate(fromDateStr).filter(
    (it) => it.time === blockTime && it.period === blockPeriod
  );
  if (!sourceItems.length) return 0;

  const dest = [...getDietEntriesForDate(toDateStr)];
  for (const it of sourceItems) {
    dest.push({
      ...it,
      id: genId('f'),
      time: targetTime || it.time,
      period: targetPeriod || it.period
    });
  }
  await persistDietDay(toDateStr, dest);
  return sourceItems.length;
}

export async function copyDayToDate(fromDateStr, toDateStr) {
  const sourceItems = getDietEntriesForDate(fromDateStr);
  if (!sourceItems.length) return 0;

  const dest = [...getDietEntriesForDate(toDateStr)];
  for (const it of sourceItems) {
    dest.push({ ...it, id: genId('f') });
  }
  await persistDietDay(toDateStr, dest);
  return sourceItems.length;
}

export async function clearDietDay(dateStr) {
  await persistDietDay(dateStr, []);
}

// Horarios personalizados dos periodos (Cafe, Almoco, Lanche, Jantar, Ceia)
export async function savePeriodSchedule(schedulePatch) {
  state.config.periodSchedule = {
    ...DEFAULT_PERIOD_SCHEDULE,
    ...(state.config.periodSchedule || {}),
    ...(schedulePatch || {})
  };
  notify();
  await persistConfig();
}

// Biblioteca pessoal
export async function toggleFavoriteFood(foodId) {
  const exists = state.config.favorites.includes(foodId);
  state.config.favorites = exists
    ? state.config.favorites.filter((id) => id !== foodId)
    : [foodId, ...state.config.favorites];
  notify();
  await persistConfig();
}

export async function saveCustomFood(food) {
  const item = {
    id: food.id || genId('cf'),
    name: String(food.name || '').trim(),
    unit: food.unit || 'g',
    baseQty: Number(food.baseQty) || 100,
    defaultQty: Number(food.defaultQty) || Number(food.baseQty) || 100,
    kcal: Math.round(Number(food.kcal) || 0),
    p: Math.round((Number(food.p) || 0) * 10) / 10,
    c: Math.round((Number(food.c) || 0) * 10) / 10,
    f: Math.round((Number(food.f) || 0) * 10) / 10,
    cat: food.cat || 'Meu alimento'
  };
  const idx = state.config.customFoods.findIndex((f) => f.id === item.id);
  if (idx >= 0) state.config.customFoods[idx] = item;
  else state.config.customFoods.unshift(item);
  notify();
  await persistConfig();
  return item;
}

export async function deleteCustomFood(foodId) {
  state.config.customFoods = state.config.customFoods.filter((f) => f.id !== foodId);
  state.config.favorites = state.config.favorites.filter((id) => id !== foodId);
  notify();
  await persistConfig();
}

export async function saveRecipe(recipe) {
  const servings = Math.max(1, Number(recipe.servings) || 1);
  const ingredients = Array.isArray(recipe.ingredients) ? recipe.ingredients : [];
  let kcal = 0;
  let p = 0;
  let c = 0;
  let f = 0;
  for (const ing of ingredients) {
    kcal += Number(ing.kcal) || 0;
    p += Number(ing.p) || 0;
    c += Number(ing.c) || 0;
    f += Number(ing.f) || 0;
  }

  const item = {
    id: recipe.id || genId('rcp'),
    name: String(recipe.name || '').trim(),
    unit: 'porção',
    baseQty: 1,
    defaultQty: 1,
    servings,
    kcal: Math.round(kcal / servings),
    p: Math.round((p / servings) * 10) / 10,
    c: Math.round((c / servings) * 10) / 10,
    f: Math.round((f / servings) * 10) / 10,
    ingredients,
    cat: 'Receita'
  };

  const idx = state.config.recipes.findIndex((r) => r.id === item.id);
  if (idx >= 0) state.config.recipes[idx] = item;
  else state.config.recipes.unshift(item);
  notify();
  await persistConfig();
  return item;
}

export async function deleteRecipe(recipeId) {
  state.config.recipes = state.config.recipes.filter((r) => r.id !== recipeId);
  state.config.favorites = state.config.favorites.filter((id) => id !== recipeId);
  notify();
  await persistConfig();
}

// Evolucao (Peso, Medidas, Fotos)
export async function logWeightEntry(dateStr, weightVal, note = '') {
  const weight = Math.round(Number(weightVal) * 100) / 100;
  if (!Number.isFinite(weight) || weight <= 20 || weight >= 300) return;

  const existingIdx = state.weights.findIndex((w) => w.date === dateStr);
  const entry = {
    id: existingIdx >= 0 ? state.weights[existingIdx].id : genId('w'),
    date: dateStr,
    weight,
    note: String(note || '').trim()
  };

  if (existingIdx >= 0) state.weights[existingIdx] = entry;
  else state.weights.push(entry);

  state.weights.sort((a, b) => a.date.localeCompare(b.date));

  const latest = state.weights[state.weights.length - 1];
  if (latest && latest.date === dateStr) {
    state.config.profile.weight = weight;
    persistConfig().catch(() => {});
  }

  notify();
  await persistEvolucao();
}

export async function deleteWeightEntry(dateStr) {
  state.weights = state.weights.filter((w) => w.date !== dateStr);
  notify();
  await persistEvolucao();
}

export async function saveMeasurementEntry(entry) {
  const cleanNum = (v) => {
    if (v === '' || v === null || v === undefined) return null;
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? Math.round(n * 10) / 10 : null;
  };

  const item = {
    id: entry.id || genId('m'),
    date: entry.date || todayStr(),
    waist: cleanNum(entry.waist),
    chest: cleanNum(entry.chest),
    arm: cleanNum(entry.arm),
    thigh: cleanNum(entry.thigh),
    hip: cleanNum(entry.hip),
    bf: cleanNum(entry.bf),
    note: String(entry.note || '').trim()
  };

  const idx = state.measurements.findIndex((m) => m.id === item.id || m.date === item.date);
  if (idx >= 0) state.measurements[idx] = item;
  else state.measurements.push(item);

  state.measurements.sort((a, b) => a.date.localeCompare(b.date));
  notify();
  await persistEvolucao();
}

export async function deleteMeasurementEntry(id) {
  state.measurements = state.measurements.filter((m) => m.id !== id);
  notify();
  await persistEvolucao();
}

export async function uploadProgressPhoto(file, meta = {}) {
  if (!state.user) return;
  setSyncStatus('syncing');
  try {
    const dataUrl = await compressPhotoToDataUrl(file, 800, 0.78);
    const photoId = genId('ph');
    const payload = {
      date: meta.date || todayStr(),
      pose: meta.pose || 'frente',
      weight: meta.weight ? Number(meta.weight) : null,
      note: String(meta.note || '').trim(),
      dataUrl,
      createdAt: Date.now()
    };
    await savePhotoDoc(state.user.uid, photoId, payload);
    setSyncStatus('synced');
  } catch (err) {
    console.error('Erro ao salvar foto:', err);
    setSyncStatus('error');
    throw err;
  }
}

export async function removeProgressPhoto(photoId) {
  if (!state.user) return;
  setSyncStatus('syncing');
  try {
    await deletePhotoDoc(state.user.uid, photoId);
    setSyncStatus('synced');
  } catch (err) {
    console.error('Erro ao excluir foto:', err);
    setSyncStatus('error');
    throw err;
  }
}

// Estrategia, Perfil e Check-in Semanal
export async function saveProfileAndGoal(profilePatch = {}, goalPatch = {}) {
  const nextProfile = { ...state.config.profile, ...profilePatch };
  nextProfile.initialTDEE =
    Number(profilePatch.initialTDEE) || estimateInitialTDEE(nextProfile);

  const nextGoal = { ...state.config.goal, ...goalPatch };
  state.config.profile = nextProfile;
  state.config.goal = nextGoal;
  state.config.onboardingDone = true;

  const derived = getDerived();
  const baseTDEE =
    derived.expenditure.confidence === 'inicial'
      ? nextProfile.initialTDEE
      : derived.expenditure.currentTDEE;

  state.config.program = buildWeeklyProgram(
    baseTDEE,
    nextGoal,
    nextProfile,
    derived.weightTrend.latestTrend || nextProfile.weight
  );

  if (!state.weights.length && Number(nextProfile.weight) > 20) {
    await logWeightEntry(todayStr(), nextProfile.weight, 'Peso inicial');
  }

  notify();
  await persistConfig();
}

export async function acceptCheckIn() {
  const { expenditure, weightTrend, checkIn } = getDerived();
  state.config.program = checkIn.proposedProgram;
  state.config.lastCheckInDate = todayStr();
  state.config.checkInHistory = [
    {
      date: todayStr(),
      tdee: expenditure.currentTDEE,
      avgKcal: checkIn.proposedAvgKcal,
      diffKcal: checkIn.diffKcal,
      trendWeight: weightTrend.latestTrend || state.config.profile.weight
    },
    ...(state.config.checkInHistory || [])
  ].slice(0, 30);

  notify();
  await persistConfig();
}

export async function deleteCheckInHistoryItem(index) {
  const list = [...(state.config.checkInHistory || [])];
  if (index < 0 || index >= list.length) return;
  list.splice(index, 1);
  state.config.checkInHistory = list;
  state.config.lastCheckInDate = list[0]?.date || state.config.createdAtDate || todayStr();
  notify();
  await persistConfig();
}
