import { api, getMe } from './api.js';
import { t, getLang, setLang, applyI18n } from './i18n.js';

const ICONS = {
  hanger: '<path d="M12 6a2 2 0 1 1 2 2c-.8.3-1.4.9-1.4 1.8v.4"/><path d="M12 10.2 3 15.5a1 1 0 0 0 .5 1.9h17a1 1 0 0 0 .5-1.9L12 10.2Z"/>',
  ruler: '<path d="m3 15 6-6 6 6-6 6-6-6Z"/><path d="M14.5 10.5 21 17l-4 4-3.5-3.5"/><path d="m7 11 1.5 1.5"/><path d="m10 8 1.5 1.5"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18h1.5a2 2 0 0 0 0-4H13a2 2 0 0 1 0-4h3.5A4.5 4.5 0 0 0 21 8.5C21 5.5 16.9 3 12 3Z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7.5" r="1"/><circle cx="15" cy="7.5" r="1"/><circle cx="17.5" cy="11" r="1"/>',
  chat: '<path d="M21 12a8 8 0 0 1-8 8H4l2.2-2.9A8 8 0 1 1 21 12Z"/><path d="M8.5 11h.01"/><path d="M12 11h.01"/><path d="M15.5 11h.01"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3.5 2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  admin: '<path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
  close: '<path d="m6 6 12 12"/><path d="m18 6-12 12"/>',
  'arrow-right': '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  'arrow-left': '<path d="M19 12H5"/><path d="m11 18-6-6 6-6"/>',
  check: '<path d="m5 12 5 5L20 7"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v6"/><path d="M14 11v6"/>',
  plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
  star: '<path d="m12 3 2.7 5.6 6.3.9-4.6 4.4 1.1 6.1L12 17.1 6.5 20l1.1-6.1L3 9.5l6.3-.9L12 3Z"/>',
  send: '<path d="m22 2-7 20-4-9-9-4L22 2Z"/><path d="M22 2 11 13"/>',
  sparkles: '<path d="m12 3 1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z"/><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/>',
  shirt: '<path d="m8 3-5 3 2 5 3-1.5V21h8V9.5L19 11l2-5-5-3a4 4 0 0 1-8 0Z"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18Z"/>',
  home: '<path d="m3 11 9-8 9 8"/><path d="M5 9.5V21h14V9.5"/>',
  download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
};

export function icon(name, cls = 'icon') {
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

export function cap(s) {
  return String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
}

export function categoryLabel(slug) {
  return t(`recommend.cat${cap(slug)}`);
}

export function detailLabel(key) {
  const map = {
    berat_min: 'recommend.detailBeratMin',
    berat_max: 'recommend.detailBeratMax',
    tinggi_min: 'recommend.detailTinggiMin',
    tinggi_max: 'recommend.detailTinggiMax',
    dada_min: 'recommend.detailDadaMin',
    dada_max: 'recommend.detailDadaMax',
    panjang_badan: 'recommend.detailPanjang',
    lebar_bahu: 'recommend.detailBahu',
    pinggang_min: 'recommend.detailPinggangMin',
    pinggang_max: 'recommend.detailPinggangMax',
    pinggul_min: 'recommend.detailPinggulMin',
    pinggul_max: 'recommend.detailPinggulMax',
    inseam: 'recommend.detailInseam',
  };
  return map[key] ? t(map[key]) : key.replaceAll('_', ' ');
}

export function chartTableModal(cat, overlayId = 'chart-modal-overlay', closeId = 'chart-modal-close') {
  const charts = cat.size_charts || [];
  const keys = [];
  for (const row of charts) {
    for (const k of Object.keys(row.detail_ukuran || {})) {
      if (!keys.includes(k)) keys.push(k);
    }
  }
  return `
    <div class="modal-overlay" id="${overlayId}">
      <div class="modal" role="dialog" aria-modal="true" aria-label="${esc(categoryLabel(cat.slug))}">
        <div class="modal-head">
          <div>
            <h2>${esc(categoryLabel(cat.slug))}</h2>
            <p class="card-sub">${esc(t('landing.modalSub'))}</p>
          </div>
          <button class="icon-btn" type="button" id="${closeId}" aria-label="${esc(t('landing.modalClose'))}">${icon('close')}</button>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>${t('landing.tableSize')}</th>
                ${keys.map((k) => `<th>${esc(detailLabel(k))}</th>`).join('')}
              </tr>
            </thead>
            <tbody>
              ${charts
                .map(
                  (row) => `
                <tr>
                  <td><strong>${esc(row.ukuran)}</strong></td>
                  ${keys
                    .map((k) => {
                      const v = row.detail_ukuran?.[k];
                      return `<td>${v !== undefined && v !== null && v !== '' ? `${esc(v)} ${detailUnit(k)}` : ''}</td>`;
                    })
                    .join('')}
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>`;
}

export function detailUnit(key) {
  return String(key).startsWith('berat') ? 'kg' : 'cm';
}

export function formatDate(value) {
  if (!value) return '';
  let iso = String(value);
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(iso)) iso = iso.replace(' ', 'T') + 'Z';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(value);
  const lang = getLang() === 'en' ? 'en-GB' : 'id-ID';
  return new Intl.DateTimeFormat(lang, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function toast(message, type = 'info') {
  let wrap = document.querySelector('.toast-wrap');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.className = 'toast-wrap';
    wrap.setAttribute('role', 'status');
    wrap.setAttribute('aria-live', 'polite');
    document.body.appendChild(wrap);
  }
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 3600);
}

export function starsHtml(value, { small = false, interactive = false } = {}) {
  let html = `<span class="stars ${small ? 'stars-sm' : ''}" ${interactive ? 'data-interactive="true"' : ''}>`;
  for (let i = 1; i <= 5; i++) {
    const on = i <= (value || 0) ? 'on' : '';
    if (interactive) html += `<button type="button" class="${on}" data-star="${i}" aria-label="${i}">${icon('star')}</button>`;
    else html += `<span class="${on}" style="color:${on ? '#f5a623' : '#d4d4d4'};display:inline-flex">${icon('star', 'icon')}</span>`;
  }
  html += '</span>';
  return html;
}

export function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

let currentUser = null;

export function getUser() {
  return currentUser;
}

export async function refreshUser() {
  currentUser = await getMe();
  return currentUser;
}

export function renderHeader(active = '') {
  const host = document.getElementById('site-header');
  if (!host) return;
  const user = currentUser;
  const lang = getLang();
  const navItems = [['home', '/', 'nav.home']];
  if (user?.role === 'admin') {
    navItems.push(['chat', '/chat', 'nav.chat']);
    navItems.push(['admin', '/admin', 'nav.admin']);
  } else if (user) {
    navItems.push(['recommend', '/recommend', 'nav.recommend']);
    navItems.push(['history', '/history', 'nav.history']);
    navItems.push(['chat', '/chat', 'nav.chat']);
    navItems.push(['profile', '/profile', 'nav.profile']);
  } else {
    navItems.push(['recommend', '/recommend', 'nav.recommend']);
    navItems.push(['chat', '/chat', 'nav.chat']);
  }

  const navHtml = navItems
    .map(([key, href, label]) => `<a href="${href}" class="${active === key ? 'active' : ''}">${t(label)}</a>`)
    .join('');

  const initials = (user?.nama || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join('');

  const authHtml = user
    ? `<span class="user-chip"><span class="user-avatar" aria-hidden="true">${esc(initials || 'U')}</span>${esc(user.nama.split(' ')[0])}</span>
       <button class="btn btn-ghost btn-sm" id="btn-logout" type="button">${icon('logout')}<span>${t('nav.logout')}</span></button>`
    : `<a class="btn btn-ghost btn-sm btn-login" href="/login">${t('nav.login')}</a>
       <a class="btn btn-primary btn-sm btn-register" href="/register">${t('nav.register')}</a>`;

  const mobileNav = navItems
    .map(([key, href, label]) => `<a href="${href}" class="${active === key ? 'active' : ''}">${t(label)}</a>`)
    .join('');
  const mobileAuth = user
    ? `<a href="${user.role === 'admin' ? '/admin' : '/profile'}">${esc(user.nama)}</a><a href="#" id="btn-logout-mobile">${t('nav.logout')}</a>`
    : `<a href="/login">${t('nav.login')}</a><a href="/register">${t('nav.register')}</a>`;

  host.innerHTML = `
    <header class="site-header">
      <div class="container header-inner">
        <a class="brand" href="/" aria-label="FitFinder">
          <span class="brand-mark">F</span>
          <span class="brand-name">Fit<span>Finder</span></span>
        </a>
        <nav class="main-nav" aria-label="Main">${navHtml}</nav>
        <div class="header-actions">
          <div class="lang-toggle" role="group" aria-label="Language">
            <button type="button" data-lang="id" class="${lang === 'id' ? 'active' : ''}">ID</button>
            <button type="button" data-lang="en" class="${lang === 'en' ? 'active' : ''}">EN</button>
          </div>
          ${authHtml}
          <button class="menu-toggle" id="menu-toggle" type="button" aria-label="${t('nav.menu')}" aria-expanded="false">${icon('menu')}</button>
        </div>
      </div>
      <div class="mobile-nav" id="mobile-nav">
        ${mobileNav}
        <div class="lang-toggle" role="group" aria-label="Language" style="margin:12px 0">
          <button type="button" data-lang="id" class="${lang === 'id' ? 'active' : ''}">ID</button>
          <button type="button" data-lang="en" class="${lang === 'en' ? 'active' : ''}">EN</button>
        </div>
        ${mobileAuth}
      </div>
    </header>`;

  host.querySelectorAll('[data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => setLang(btn.getAttribute('data-lang')));
  });

  const menuBtn = host.querySelector('#menu-toggle');
  const mobileEl = host.querySelector('#mobile-nav');
  menuBtn?.addEventListener('click', () => {
    const open = mobileEl.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(open));
  });

  const logout = async (e) => {
    e.preventDefault();
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {
      /* ignore */
    }
    currentUser = null;
    toast(t('auth.logoutSuccess'), 'success');
    window.location.href = '/';
  };
  host.querySelector('#btn-logout')?.addEventListener('click', logout);
  host.querySelector('#btn-logout-mobile')?.addEventListener('click', logout);
}

export function renderFooter() {
  const host = document.getElementById('site-footer');
  if (!host) return;
  const isAdmin = currentUser?.role === 'admin';
  const linksHtml = isAdmin
    ? `
          <div class="footer-col">
            <h4>${t('nav.admin')}</h4>
            <a href="/">${t('nav.home')}</a>
            <a href="/chat">${t('footer.chatbot')}</a>
            <a href="/admin">${t('admin.title')}</a>
          </div>`
    : `
          <div class="footer-col">
            <h4>${t('footer.explore')}</h4>
            <a href="/recommend">${t('footer.sizeGuide')}</a>
            <a href="/chat">${t('footer.chatbot')}</a>
          </div>
          <div class="footer-col">
            <h4>${t('footer.account')}</h4>
            <a href="/history">${t('footer.history')}</a>
            <a href="/profile">${t('footer.profile')}</a>
          </div>`;
  host.innerHTML = `
    <footer class="site-footer">
      <div class="container">
        <div class="footer-grid">
          <div>
            <a class="brand" href="/"><span class="brand-mark">F</span><span class="brand-name">Fit<span>Finder</span></span></a>
            <p>${t('footer.aboutText')}</p>
          </div>
          ${linksHtml}
        </div>
        <div class="footer-bottom">
          <span>${t('footer.rights')}</span>
        </div>
      </div>
    </footer>`;
}

export function trapFocus(container) {
  if (!container) return () => {};
  const selector =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  const onKey = (e) => {
    if (e.key !== 'Tab') return;
    const items = [...container.querySelectorAll(selector)].filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };
  container.addEventListener('keydown', onKey);
  return () => container.removeEventListener('keydown', onKey);
}

export async function mountChrome(active = '') {
  const applyTitle = () => {
    const key = `pageTitle.${active || 'home'}`;
    document.title = t(key) === key ? `FitFinder` : t(key);
  };
  const main = document.querySelector('main');
  if (main && !main.id) main.id = 'main';
  if (!document.querySelector('.skip-link')) {
    const skip = document.createElement('a');
    skip.className = 'skip-link';
    skip.href = '#main';
    skip.setAttribute('data-i18n', 'common.skipToContent');
    skip.textContent = t('common.skipToContent');
    document.body.insertBefore(skip, document.body.firstChild);
  }
  await refreshUser();
  renderHeader(active);
  renderFooter();
  applyI18n();
  applyTitle();
  window.addEventListener('ff:langchange', () => {
    renderHeader(active);
    renderFooter();
    applyI18n();
    applyTitle();
  });
}

export function ensureToastStyles() {
  // styles live in css/styles.css; nothing to inject.
}
