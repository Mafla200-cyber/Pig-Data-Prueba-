if (window.self !== window.top) {
  document.body.classList.add('in-mobile-frame');
}

const loginForm = document.getElementById('loginForm');
const inputUsuario = document.getElementById('usuario');
const inputPassword = document.getElementById('password');
const alerta = document.getElementById('mensajeAlerta');
const btnInstalarPwaLogin = document.getElementById('btnInstalarPwaLogin');
const installGuideLogin = document.getElementById('installGuideLogin');
const quickButtons = document.querySelectorAll('[data-quick-user]');
const INSTALL_HIDDEN_KEY = 'pigdata_install_dismissed';

// Registrar Service Worker para PWA y uso sin conexión
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

function isStandaloneMode() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function syncLoginInstallButton() {
  if (!btnInstalarPwaLogin) return;
  let dismissed = false;
  try {
    dismissed = localStorage.getItem(INSTALL_HIDDEN_KEY) === '1';
  } catch (_e) {}

  btnInstalarPwaLogin.style.display = !isStandaloneMode() && !dismissed ? 'block' : 'none';
}

// Capturar evento de instalación PWA
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  try {
    localStorage.removeItem(INSTALL_HIDDEN_KEY);
  } catch (_e) {}
  syncLoginInstallButton();
});

if (btnInstalarPwaLogin) {
  btnInstalarPwaLogin.addEventListener('click', async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      deferredPrompt = null;
      if (choice && choice.outcome === 'accepted') {
        try {
          localStorage.setItem(INSTALL_HIDDEN_KEY, '1');
        } catch (_e) {}
        syncLoginInstallButton();
      }
      return;
    }

    if (installGuideLogin) {
      installGuideLogin.classList.toggle('hidden');
    }
  });
}

syncLoginInstallButton();

function showLoginError(msg) {
  alerta.className = 'alert-box error';
  alerta.textContent = msg;
}

loginForm.addEventListener('submit', (e) => {
  e.preventDefault();
  alerta.className = 'alert-box';
  alerta.textContent = '';

  const user = window.PIGDATA_STORE.authenticate(inputUsuario.value, inputPassword.value);
  if (!user) {
    showLoginError('Usuario o contraseña incorrectos. Prueba v.restrepo / goloso2026.');
    return;
  }

  window.location.href = '/dashboard.html';
});

quickButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const username = btn.getAttribute('data-quick-user');
    const db = window.PIGDATA_STORE.loadDB();
    const target = db.usuarios.find((u) => u.usuario === username);
    if (!target) return;

    inputUsuario.value = target.usuario;
    inputPassword.value = target.pass;
    window.PIGDATA_STORE.setSession(target);
    window.location.href = '/dashboard.html';
  });
});
