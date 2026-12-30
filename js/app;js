import { icon } from './icons.js';
import {
  isFirebaseConfigured,
  watchAuth,
  loginEmail,
  registerEmail,
  logoutUser
} from './firebase.js';
import {
  state,
  subscribeState,
  startUserSync,
  stopUserSync,
  setTab
} from './state.js';
import { todayStr, formatDateBR } from './engine.js';
import { renderDashboard, bindDashboardEvents } from './ui-dashboard.js';
import { renderDiet, bindDietEvents, openAddFoodModal } from './ui-diet.js';
import { renderEvolution, bindEvolutionEvents, openWeightModal } from './ui-evolution.js';
import { renderStrategy, bindStrategyEvents } from './ui-strategy.js';

const TAB_META = {
  dashboard: { title: 'Painel', sub: () => `Hoje · ${formatDateBR(todayStr())}` },
  diet: { title: 'Dieta', sub: () => 'Linha do tempo e macros' },
  evolution: { title: 'Evolução', sub: () => 'Peso tendência, medidas e fotos' },
  strategy: { title: 'Estratégia', sub: () => 'Meta adaptativa e check-in' }
};

const bootScreen = document.getElementById('boot-screen');
const authScreen = document.getElementById('auth-screen');
const appShell = document.getElementById('app-shell');
const topbar = document.getElementById('topbar');
const topbarTitle = document.getElementById('topbar-title');
const topbarSub = document.getElementById('topbar-sub');
const syncDot = document.getElementById('sync-dot');
const syncLabel = document.getElementById('sync-label');
const btnLogout = document.getElementById('btn-logout');
const navTabs = document.getElementById('nav-tabs');
const viewRoot = document.getElementById('view-root');
const modalRoot = document.getElementById('modal-root');
const toastRoot = document.getElementById('toast-root');

const authForm = document.getElementById('auth-form');
const authEmail = document.getElementById('auth-email');
const authPassword = document.getElementById('auth-password');
const authError = document.getElementById('auth-error');
const authSubmit = document.getElementById('auth-submit');
const authToggleMode = document.getElementById('auth-toggle-mode');

let isRegisterMode = false;

// Registro do Service Worker PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// Hidrata icones SVG fixos na casca do app
function hydrateShellIcons() {
  btnLogout.innerHTML = icon('logout', 17);
  navTabs.querySelectorAll('.tab-icon[data-icon]').forEach((el) => {
    el.innerHTML = icon(el.dataset.icon, 19);
  });
}

// Notificacoes toast
function showToast(message) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  toastRoot.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 2400);
}

// Modais centralizados
function closeModal() {
  modalRoot.classList.add('hidden');
  modalRoot.innerHTML = '';
  document.body.style.overflow = '';
}

function openModal(html, onBind) {
  modalRoot.innerHTML = html;
  modalRoot.classList.remove('hidden');
  document.body.style.overflow = 'hidden';

  modalRoot.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', closeModal);
  });

  if (typeof onBind === 'function') {
    onBind(modalRoot);
  }
}

modalRoot.addEventListener('click', (e) => {
  if (e.target === modalRoot) closeModal();
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !modalRoot.classList.contains('hidden')) {
    closeModal();
  }
});

const ctx = {
  openModal,
  closeModal,
  showToast,
  rerender: () => renderActiveView(),
  openWeightModal: () => openWeightModal(ctx),
  openAddFoodModal: (opts) => openAddFoodModal(ctx, opts)
};

// Renderizacao principal
function updateSyncIndicator() {
  syncDot.className = 'sync-dot';
  if (state.syncStatus === 'syncing') {
    syncDot.classList.add('syncing');
    syncLabel.textContent = 'Salvando';
  } else if (state.syncStatus === 'error') {
    syncDot.classList.add('error');
    syncLabel.textContent = 'Erro sync';
  } else {
    syncLabel.textContent = 'Sincronizado';
  }
}

function renderActiveView() {
  if (!state.user) return;

  const tab = state.activeTab || 'dashboard';
  const meta = TAB_META[tab] || TAB_META.dashboard;
  topbarTitle.textContent = meta.title;
  topbarSub.textContent = meta.sub();

  navTabs.querySelectorAll('.bottom-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });

  updateSyncIndicator();

  if (tab === 'dashboard') {
    viewRoot.innerHTML = renderDashboard();
    bindDashboardEvents(viewRoot, ctx);
  } else if (tab === 'diet') {
    viewRoot.innerHTML = renderDiet();
    bindDietEvents(viewRoot, ctx);
  } else if (tab === 'evolution') {
    viewRoot.innerHTML = renderEvolution();
    bindEvolutionEvents(viewRoot, ctx);
  } else if (tab === 'strategy') {
    viewRoot.innerHTML = renderStrategy();
    bindStrategyEvents(viewRoot, ctx);
  }
}

// Navegacao entre abas
navTabs.querySelectorAll('.bottom-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    const targetTab = btn.dataset.tab;
    if (!targetTab) return;
    setTab(targetTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
});

// Topbar esconde ao rolar para baixo e reaparece ao subir
let lastScrollY = window.scrollY;
window.addEventListener(
  'scroll',
  () => {
    const curY = window.scrollY;
    if (curY < 40) {
      topbar.classList.remove('is-hidden');
    } else if (curY > lastScrollY + 10 && curY > 72) {
      topbar.classList.add('is-hidden');
    } else if (curY < lastScrollY - 10) {
      topbar.classList.remove('is-hidden');
    }
    lastScrollY = curY;
  },
  { passive: true }
);

// Autenticacao
function formatAuthError(code = '') {
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) {
    return 'E-mail ou senha incorretos.';
  }
  if (code.includes('email-already-in-use')) {
    return 'Este e-mail já está cadastrado.';
  }
  if (code.includes('weak-password')) {
    return 'A senha precisa ter pelo menos 6 caracteres.';
  }
  if (code.includes('network-request-failed')) {
    return 'Sem conexão com a internet.';
  }
  return 'Não foi possível entrar. Verifique seus dados.';
}

authToggleMode.addEventListener('click', () => {
  isRegisterMode = !isRegisterMode;
  authSubmit.textContent = isRegisterMode ? 'Criar conta' : 'Entrar';
  authToggleMode.textContent = isRegisterMode ? 'Já tenho conta? Entrar' : 'Primeiro acesso? Criar conta';
  authError.classList.add('hidden');
});

authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  authError.classList.add('hidden');

  if (!isFirebaseConfigured()) {
    authError.textContent = 'Cole o firebaseConfig em js/firebase.js antes de fazer login.';
    authError.classList.remove('hidden');
    return;
  }

  authSubmit.disabled = true;
  authSubmit.textContent = isRegisterMode ? 'Criando...' : 'Entrando...';

  try {
    if (isRegisterMode) {
      await registerEmail(authEmail.value, authPassword.value);
    } else {
      await loginEmail(authEmail.value, authPassword.value);
    }
  } catch (err) {
    authError.textContent = formatAuthError(err?.code);
    authError.classList.remove('hidden');
  } finally {
    authSubmit.disabled = false;
    authSubmit.textContent = isRegisterMode ? 'Criar conta' : 'Entrar';
  }
});

btnLogout.addEventListener('click', async () => {
  await logoutUser();
  showToast('Sessão encerrada');
});

// Boot
hydrateShellIcons();
subscribeState(renderActiveView);

if (!isFirebaseConfigured()) {
  bootScreen.classList.add('hidden');
  authScreen.classList.remove('hidden');
  authError.textContent = 'Configure seu firebaseConfig em js/firebase.js para sincronizar.';
  authError.classList.remove('hidden');
} else {
  watchAuth((user) => {
    bootScreen.classList.add('hidden');
    if (user) {
      authScreen.classList.add('hidden');
      appShell.classList.remove('hidden');
      startUserSync(user);
    } else {
      stopUserSync();
      closeModal();
      appShell.classList.add('hidden');
      authScreen.classList.remove('hidden');
    }
  });
}
