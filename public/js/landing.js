import { api } from './api.js';
import { t, applyI18n } from './i18n.js';
import { mountChrome, categoryLabel, esc, icon, chartTableModal, getUser, trapFocus } from './ui.js';

let categories = [];
let modalSlug = null;
let modalTrigger = null;

function renderCategories() {
  const host = document.getElementById('landing-categories');
  if (!host) return;
  const active = categories.filter((c) => c.aktif);
  host.innerHTML = active
    .map((cat) => {
      const descKey = `recommend.cat${cat.slug.charAt(0).toUpperCase() + cat.slug.slice(1)}Desc`;
      return `
        <article class="cat-card">
          <div class="cat-media">
            <img src="/images/categories/${esc(cat.slug)}.jpg" alt="${esc(categoryLabel(cat.slug))}" loading="lazy" width="700" height="700">
          </div>
          <div class="cat-body">
            <div class="cat-head">
              <h3>${esc(categoryLabel(cat.slug))}</h3>
              ${icon('hanger')}
            </div>
            <p class="card-sub">${esc(t(descKey))}</p>
            <div class="cat-actions">
              <button type="button" class="btn btn-outline btn-sm" data-full-table="${esc(cat.slug)}">${t('landing.fullTable')}</button>
              ${
                getUser()?.role === 'admin'
                  ? ''
                  : `<a class="btn btn-primary btn-sm" href="/recommend?category=${encodeURIComponent(cat.slug)}">
                ${t('landing.catLearnMore')} →
              </a>`
              }
            </div>
          </div>
        </article>`;
    })
    .join('');
}

function renderModal() {
  const host = document.getElementById('table-modal-root');
  if (!host) return;
  const cat = modalSlug ? categories.find((c) => c.slug === modalSlug) : null;
  if (!cat) {
    host.innerHTML = '';
    document.body.style.overflow = '';
    return;
  }
  document.body.style.overflow = 'hidden';
  host.innerHTML = chartTableModal(cat, 'table-modal-overlay', 'modal-close-btn');
  const modal = host.querySelector('.modal');
  trapFocus(modal);
  host.querySelector('#modal-close-btn')?.focus();
}

let revealObserver = null;

function setupReveal() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  if (!revealObserver) {
    revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            revealObserver.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
    );
  }
  const targets = document.querySelectorAll('.section-head, .feature-card, .step-item, .cat-card, .cta-band');
  targets.forEach((el, i) => {
    if (el.dataset.revealReady) return;
    el.dataset.revealReady = '1';
    el.classList.add('reveal');
    el.style.transitionDelay = `${Math.min(i % 4, 3) * 60}ms`;
    revealObserver.observe(el);
  });
}

function bindModal() {
  const root = document.getElementById('table-modal-root');
  const closeModal = () => {
    modalSlug = null;
    renderModal();
    if (modalTrigger && document.contains(modalTrigger)) modalTrigger.focus();
    modalTrigger = null;
  };
  root.addEventListener('click', (e) => {
    if (e.target.id === 'table-modal-overlay' || e.target.closest('#modal-close-btn')) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalSlug) closeModal();
  });
}

function applyRoleUI() {
  if (getUser()?.role !== 'admin') return;
  for (const id of ['hero-cta-primary', 'landing-cta-bottom']) {
    const el = document.getElementById(id);
    if (!el) continue;
    el.setAttribute('href', '/admin');
    const span = el.querySelector('span[data-i18n]');
    if (span) {
      span.removeAttribute('data-i18n');
      span.textContent = t('landing.ctaAdmin');
    }
  }
}

async function init() {
  await mountChrome('home');
  applyI18n();
  try {
    const data = await api('/meta');
    categories = data.categories || [];
  } catch {
    categories = [];
  }
  applyRoleUI();
  renderCategories();
  setupReveal();
  bindModal();
  document.getElementById('landing-categories')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-full-table]');
    if (!btn) return;
    modalTrigger = btn;
    modalSlug = btn.getAttribute('data-full-table');
    renderModal();
  });
  window.addEventListener('ff:langchange', () => {
    applyI18n();
    applyRoleUI();
    renderCategories();
    setupReveal();
    if (modalSlug) renderModal();
  });
}

init();
