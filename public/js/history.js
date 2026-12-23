import { api } from './api.js';
import { t, errMessage, getLang } from './i18n.js';
import { mountChrome, getUser, toast, icon, esc, categoryLabel, formatDate, starsHtml } from './ui.js';

const state = {
  loaded: false,
  history: [],
  openFeedbackId: null,
  draft: { penilaian: 0, komentar: '' },
  submitting: false,
  filterCategory: '',
  filterQuery: '',
};

const root = () => document.getElementById('history-root');

function renderFeedbackSection(item) {
  const fb = item.feedback;
  const open = state.openFeedbackId === item.id_rekomendasi;
  if (open) {
    return `
      <div class="feedback-box">
        <form class="feedback-form" data-feedback-form="${item.id_rekomendasi}">
          <div class="feedback-form-row">
            <span class="label">${t('recommend.ratingLabel')}</span>
            <span data-rating-stars="${item.id_rekomendasi}">${starsHtml(state.draft.penilaian, { interactive: true })}</span>
          </div>
          <div class="feedback-form-row">
            <input class="input" data-feedback-comment maxlength="500" placeholder="${esc(t('recommend.commentPlaceholder'))}" value="${esc(state.draft.komentar)}">
            <button class="btn btn-dark btn-sm" type="submit" ${state.submitting ? 'disabled' : ''}>${t('recommend.sendFeedback')}</button>
            <button class="btn btn-ghost btn-sm" type="button" data-cancel-feedback>${t('common.cancel')}</button>
          </div>
        </form>
      </div>`;
  }
  if (fb) {
    return `
      <div class="feedback-box">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <span class="label">${t('history.yourFeedback')}</span>
          ${starsHtml(fb.penilaian, { small: true })}
          <span class="hint">${esc(formatDate(fb.tanggal))}</span>
          <button class="btn btn-ghost btn-sm" type="button" data-open-feedback="${item.id_rekomendasi}" data-rating="${fb.penilaian}" data-comment="${esc(fb.komentar || '')}">${t('history.editFeedback')}</button>
        </div>
        ${fb.komentar ? `<p style="margin-top:8px;font-size:14px;color:var(--ink-soft)">“${esc(fb.komentar)}”</p>` : ''}
      </div>`;
  }
  return `
    <div class="feedback-box">
      <button class="btn btn-outline btn-sm" type="button" data-open-feedback="${item.id_rekomendasi}" data-rating="0" data-comment="">
        ${icon('star')} ${t('history.giveFeedback')}
      </button>
    </div>`;
}

function renderCard(item) {
  const alts = (item.alternatif || []).map((a) => `<span class="alt-chip"><strong>${esc(a.size)}</strong><span>${Math.round(a.probability * 100)}%</span></span>`).join('');
  const colors = item.warna_rekomendasi?.colors || [];
  const swatches = colors.length
    ? `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
         <span class="label">${t('history.colors')}</span>
         ${colors
           .map(
             (c) =>
               `<span class="swatch-dot" title="${esc(getLang() === 'en' ? c.nama_en : c.nama_id)} (${esc(c.hex)})" style="background:${esc(c.hex)}"></span>`
           )
           .join('')}
       </div>`
    : '';
  const pct = Math.round((item.confidence || 0) * 100);
  return `
    <article class="card history-card">
      <div class="history-top">
        <div>
          <h3>
            <span class="badge badge-red">${esc(categoryLabel(item.category_slug))}</span>
            <span>${t('recommend.recommendedSize')}: ${esc(item.ukuran)}</span>
            <span class="badge">${esc(t(`method.${item.metode_input}`))}</span>
          </h3>
          <div class="history-meta">${esc(formatDate(item.tanggal))} · ${t('history.confidence')} ${pct}% · ${t('recommend.fitLabel')}: ${esc(t(`fit.${item.fit_preference}`))} · v${esc(item.model_version)}</div>
        </div>
        <button class="icon-btn" type="button" data-delete="${item.id_rekomendasi}" title="${t('common.delete')}">${icon('trash')}</button>
      </div>
      <div class="history-body">
        <div class="history-size">
          <b>${esc(item.ukuran)}</b>
          <span>${t('recommend.recommendedSize')}</span>
        </div>
        <div style="flex:1;min-width:200px">
          <span class="label">${t('history.alternatives')}</span>
          <div class="alt-list">${alts || `<span class="hint">${t('recommend.noAlternatives')}</span>`}</div>
        </div>
        ${swatches}
      </div>
      ${renderFeedbackSection(item)}
    </article>`;
}

function render() {
  const host = root();
  if (!host) return;
  if (!state.loaded) {
    host.innerHTML = `<div class="loading-block"><span class="spinner"></span><br>${t('common.loading')}</div>`;
    return;
  }
  if (!state.history.length) {
    host.innerHTML = `
      <div class="empty-state">
        <h3>${t('history.empty')}</h3>
        <p>${t('history.emptyDesc')}</p>
        <a class="btn btn-primary" href="/recommend">${t('history.startBtn')}</a>
      </div>`;
    return;
  }
  const categories = [...new Set(state.history.map((h) => h.category_slug))];
  const q = state.filterQuery.trim().toLowerCase();
  const filtered = state.history.filter((h) => {
    if (state.filterCategory && h.category_slug !== state.filterCategory) return false;
    if (!q) return true;
    const hay = [categoryLabel(h.category_slug), h.ukuran, h.metode_input, formatDate(h.tanggal)]
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });
  host.innerHTML = `
    <div class="section-title-row">
      <span class="card-sub">${filtered.length} / ${state.history.length} ${t('nav.history').toLowerCase()}</span>
      <button class="btn btn-danger btn-sm" type="button" id="delete-all">${icon('trash')} ${t('history.deleteAll')}</button>
    </div>
    <div class="filter-bar no-print">
      <select class="select" id="history-category" aria-label="${esc(t('history.filterCategory'))}">
        <option value="">${t('history.filterCategory')}</option>
        ${categories
          .map(
            (slug) =>
              `<option value="${esc(slug)}" ${state.filterCategory === slug ? 'selected' : ''}>${esc(categoryLabel(slug))}</option>`
          )
          .join('')}
      </select>
      <input class="input" id="history-search" type="search" value="${esc(state.filterQuery)}" placeholder="${esc(t('history.searchPlaceholder'))}" aria-label="${esc(t('history.searchPlaceholder'))}">
    </div>
    ${
      filtered.length
        ? `<div class="stack">${filtered.map(renderCard).join('')}</div>`
        : `<div class="empty-state"><h3>${t('history.noMatch')}</h3></div>`
    }`;
  bind();
}

function bind() {
  const host = root();
  host.querySelector('#history-category')?.addEventListener('change', (e) => {
    state.filterCategory = e.target.value;
    render();
  });
  host.querySelector('#history-search')?.addEventListener('input', (e) => {
    state.filterQuery = e.target.value;
    const pos = e.target.selectionStart;
    render();
    const input = document.getElementById('history-search');
    if (input) {
      input.focus();
      try {
        input.setSelectionRange(pos, pos);
      } catch {
        /* ignore */
      }
    }
  });
  host.querySelectorAll('[data-delete]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      if (!window.confirm(t('history.deleteOneConfirm'))) return;
      try {
        await api(`/history/${btn.getAttribute('data-delete')}`, { method: 'DELETE' });
        state.history = state.history.filter((h) => h.id_rekomendasi !== Number(btn.getAttribute('data-delete')));
        toast(t('history.deleted'), 'success');
        render();
      } catch {
        toast(t('common.error'), 'error');
      }
    })
  );
  host.querySelector('#delete-all')?.addEventListener('click', async () => {
    if (!window.confirm(t('history.deleteAllConfirm'))) return;
    try {
      await api('/history', { method: 'DELETE' });
      state.history = [];
      toast(t('history.deleted'), 'success');
      render();
    } catch {
      toast(t('common.error'), 'error');
    }
  });
  host.querySelectorAll('[data-open-feedback]').forEach((btn) =>
    btn.addEventListener('click', () => {
      state.openFeedbackId = Number(btn.getAttribute('data-open-feedback'));
      state.draft = {
        penilaian: Number(btn.getAttribute('data-rating')) || 0,
        komentar: btn.getAttribute('data-comment') || '',
      };
      render();
    })
  );
  host.querySelectorAll('[data-cancel-feedback]').forEach((btn) =>
    btn.addEventListener('click', () => {
      state.openFeedbackId = null;
      render();
    })
  );
  host.querySelectorAll('[data-rating-stars]').forEach((wrap) =>
    wrap.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-star]');
      if (!btn) return;
      state.draft.penilaian = Number(btn.getAttribute('data-star'));
      wrap.innerHTML = starsHtml(state.draft.penilaian, { interactive: true });
    })
  );
  host.querySelectorAll('[data-feedback-comment]').forEach((input) =>
    input.addEventListener('input', () => {
      state.draft.komentar = input.value;
    })
  );
  host.querySelectorAll('[data-feedback-form]').forEach((form) =>
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (state.submitting) return;
      if (!state.draft.penilaian) {
        toast(t('recommend.ratingLabel') + ' *', 'error');
        return;
      }
      const id = Number(form.getAttribute('data-feedback-form'));
      state.submitting = true;
      try {
        const data = await api('/feedback', {
          method: 'POST',
          body: { id_rekomendasi: id, penilaian: state.draft.penilaian, komentar: state.draft.komentar },
        });
        const item = state.history.find((h) => h.id_rekomendasi === id);
        if (item) item.feedback = data.feedback;
        state.openFeedbackId = null;
        state.submitting = false;
        toast(t('recommend.feedbackSaved'), 'success');
        render();
      } catch (err) {
        state.submitting = false;
        toast(err.network ? t('common.networkError') : errMessage(err.message, err.data || {}), 'error');
      }
    })
  );
}

async function init() {
  await mountChrome('history');
  if (getUser()?.role === 'admin') {
    window.location.replace('/admin');
    return;
  }
  if (!getUser()) {
    window.location.replace('/login?next=/history');
    return;
  }
  try {
    const data = await api('/history');
    state.history = data.history || [];
  } catch (err) {
    toast(err.network ? t('common.networkError') : t('common.error'), 'error');
  }
  state.loaded = true;
  render();
  window.addEventListener('ff:langchange', render);
}

init();
