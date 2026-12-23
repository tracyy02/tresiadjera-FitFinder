import { api } from './api.js';
import { t, applyI18n, errMessage } from './i18n.js';
import { mountChrome, getUser, toast } from './ui.js';

function nextUrl() {
  const params = new URLSearchParams(window.location.search);
  const next = params.get('next');
  if (next && next.startsWith('/') && !next.startsWith('//')) return next;
  return '/recommend';
}

async function init() {
  await mountChrome(document.getElementById('login-form') ? 'login' : 'register');
  const user = getUser();
  if (user) {
    window.location.replace(user.role === 'admin' ? '/admin' : nextUrl());
    return;
  }
  applyI18n();

  const errorBox = document.getElementById('form-error');
  const submitBtn = document.getElementById('submit-btn');
  const showError = (msg) => {
    errorBox.textContent = msg;
    errorBox.classList.remove('hidden');
  };
  const hideError = () => errorBox.classList.add('hidden');

  const loginForm = document.getElementById('login-form');
  if (loginForm) {
    document.querySelectorAll('[data-fill-email]').forEach((btn) => {
      btn.addEventListener('click', () => {
        hideError();
        loginForm.email.value = btn.getAttribute('data-fill-email');
        loginForm.password.value = btn.getAttribute('data-fill-password');
        loginForm.password.focus();
      });
    });
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideError();
      const email = loginForm.email.value.trim();
      const password = loginForm.password.value;
      if (!email || !password) {
        showError(t('auth.errInvalidCredentials'));
        return;
      }
      submitBtn.disabled = true;
      submitBtn.textContent = t('common.loading');
      try {
        const data = await api('/auth/login', { method: 'POST', body: { email, password } });
        toast(t('auth.loginSuccess'), 'success');
        window.location.href = data.user?.role === 'admin' ? '/admin' : nextUrl();
      } catch (err) {
        if (err.network) showError(t('common.networkError'));
        else showError(errMessage(err.message, err.data || {}));
        submitBtn.disabled = false;
        submitBtn.textContent = t('auth.loginBtn');
      }
    });
  }

  const registerForm = document.getElementById('register-form');
  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideError();
      const nama = registerForm.nama.value.trim();
      const email = registerForm.email.value.trim();
      const password = registerForm.password.value;
      if (nama.length < 2) return showError(t('auth.errInvalidNama'));
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showError(t('auth.errInvalidEmail'));
      if (password.length < 8) return showError(t('auth.errInvalidPassword'));
      submitBtn.disabled = true;
      submitBtn.textContent = t('common.loading');
      try {
        await api('/auth/register', { method: 'POST', body: { nama, email, password } });
        toast(t('auth.registerSuccess'), 'success');
        window.location.href = nextUrl();
      } catch (err) {
        if (err.network) showError(t('common.networkError'));
        else showError(errMessage(err.message, err.data || {}));
        submitBtn.disabled = false;
        submitBtn.textContent = t('auth.registerBtn');
      }
    });
  }
}

init();
