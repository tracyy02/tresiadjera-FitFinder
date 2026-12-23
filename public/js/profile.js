import { api } from './api.js';
import { t, errMessage, getLang } from './i18n.js';
import { mountChrome, getUser, toast, icon, esc, formatDate } from './ui.js';

const NUM_LIMITS = {
  tinggi: [120, 220],
  berat: [25, 200],
  lingkar_dada: [55, 160],
  lingkar_pinggang: [45, 160],
  lingkar_pinggul: [60, 170],
};

const state = {
  meta: null,
  profile: { body_profile: null, color_profile: null },
  palettePreview: null,
  loading: true,
  busy: false,
};

const root = () => document.getElementById('profile-root');

function optLabel(o) {
  return getLang() === 'en' ? o.label_en || o.label_id : o.label_id || o.label_en;
}

function selectOptions(options, value, placeholder = true) {
  let html = placeholder ? `<option value="">${esc(t('recommend.selectPlaceholder'))}</option>` : '';
  for (const o of options || []) {
    html += `<option value="${esc(o.value)}" ${o.value === value ? 'selected' : ''}>${esc(optLabel(o))}</option>`;
  }
  return html;
}

function numField(name, labelKey, unit, value, min, max) {
  return `
    <div class="field">
      <label class="label" for="p-${name}">${t(labelKey)}</label>
      <div style="display:flex;align-items:center;gap:8px">
        <input class="input" id="p-${name}" name="${name}" type="number" step="0.1" min="${min}" max="${max}" value="${value ?? ''}" data-body="${name}">
        <span class="hint" style="min-width:28px">${unit}</span>
      </div>
    </div>`;
}

function renderBodyForm() {
  const b = state.profile.body_profile || {};
  const opts = state.meta?.options || {};
  return `
    <form class="card card-pad" id="body-form">
      <h2 class="card-title">${t('profile.bodyTitle')}</h2>
      <p class="card-sub" style="margin-bottom:12px">${t('profile.bodyDesc')}</p>
      <p class="privacy-line" style="margin:0 0 18px">${icon('lock')}<span>${t('privacy.sentence')}</span></p>
      <div class="form-grid">
        ${numField('tinggi', 'recommend.fieldTinggi', t('recommend.unitCm'), b.tinggi, 120, 220)}
        ${numField('berat', 'recommend.fieldBerat', t('recommend.unitKg'), b.berat, 25, 200)}
        ${numField('lingkar_dada', 'recommend.fieldDada', t('recommend.unitCm'), b.lingkar_dada, 55, 160)}
        ${numField('lingkar_pinggang', 'recommend.fieldPinggang', t('recommend.unitCm'), b.lingkar_pinggang, 45, 160)}
        ${numField('lingkar_pinggul', 'recommend.fieldPinggul', t('recommend.unitCm'), b.lingkar_pinggul, 60, 170)}
        <div class="field">
          <label class="label" for="p-metode_input">${t('recommend.stepMethod')}</label>
          <select class="select" id="p-metode_input" data-body="metode_input">
            <option value="manual" ${b.metode_input !== 'questionnaire' ? 'selected' : ''}>${t('recommend.methodManual')}</option>
            <option value="questionnaire" ${b.metode_input === 'questionnaire' ? 'selected' : ''}>${t('recommend.methodQuestionnaire')}</option>
          </select>
        </div>
        <div class="field">
          <label class="label" for="p-gender">${t('recommend.fieldGender')}</label>
          <select class="select" id="p-gender" data-body="gender">${selectOptions(opts.genders, b.gender)}</select>
        </div>
        <div class="field">
          <label class="label" for="p-bentuk_tubuh">${t('recommend.fieldShape')}</label>
          <select class="select" id="p-bentuk_tubuh" data-body="bentuk_tubuh">${selectOptions(opts.body_shapes, b.bentuk_tubuh)}</select>
        </div>
        <div class="field">
          <label class="label" for="p-fit">${t('recommend.fieldFit')}</label>
          <select class="select" id="p-fit" data-body="fit_preference">
            ${(opts.fit_preferences || [])
              .map(
                (o) =>
                  `<option value="${esc(o.value)}" ${(b.fit_preference || 'regular') === o.value ? 'selected' : ''}>${esc(t(`fit.${o.value}`))}</option>`
              )
              .join('')}
          </select>
        </div>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px">
        <button class="btn btn-primary" type="submit" ${state.busy ? 'disabled' : ''}>${t('profile.saveBody')}</button>
        ${state.profile.body_profile ? `<button class="btn btn-danger" type="button" id="delete-body">${t('profile.deleteBody')}</button>` : ''}
      </div>
    </form>`;
}

function renderPalettePreview() {
  const p = state.palettePreview;
  if (!p) return '';
  return `
    <div class="alert alert-info" style="margin-top:14px;display:block">
      <div class="palette-grid" style="margin:6px 0 10px">
        ${(p.colors || [])
          .map(
            (c) => `
          <div class="swatch">
            <i style="background:${esc(c.hex)}"></i>
            <em>${esc(getLang() === 'en' ? c.nama_en : c.nama_id)}</em>
          </div>`
          )
          .join('')}
      </div>
      <p class="hint">${esc(getLang() === 'en' ? p.catatan?.en : p.catatan?.id)}</p>
      ${
        p.avoid && p.avoid.length
          ? `<div style="margin-top:10px"><span class="label">${t('recommend.avoidTitle')}</span>
              <div class="palette-grid" style="margin:8px 0 4px">
                ${p.avoid
                  .map(
                    (c) => `<div class="swatch"><i style="background:${esc(c.hex)}"></i><em>${esc(getLang() === 'en' ? c.nama_en : c.nama_id)}</em></div>`
                  )
                  .join('')}
              </div>
              <span class="hint">${esc(getLang() === 'en' ? p.avoid_catatan?.en : p.avoid_catatan?.id)}</span></div>`
          : ''
      }
    </div>`;
}

function renderColorForm() {
  const c = state.profile.color_profile || {};
  const opts = state.meta?.options || {};
  const mapOpts = (list) => (list || []).map((o) => ({ value: o.value, label_id: optLabel(o), label_en: optLabel(o) }));
  return `
    <form class="card card-pad" id="color-form">
      <h2 class="card-title">${t('profile.colorTitle')}</h2>
      <p class="card-sub" style="margin-bottom:18px">${t('profile.colorDesc')}</p>
      <div class="field">
        <label class="label" for="c-skin">${t('recommend.fieldSkin')}</label>
        <select class="select" id="c-skin" data-color="warna_kulit">${selectOptions(mapOpts(opts.skin_tones), c.warna_kulit)}</select>
      </div>
      <div class="field">
        <label class="label" for="c-undertone">${t('recommend.fieldUndertone')}</label>
        <select class="select" id="c-undertone" data-color="undertone">${selectOptions(mapOpts(opts.undertones), c.undertone)}</select>
      </div>
      <div class="field">
        <label class="label" for="c-pref">${t('recommend.fieldPref')}</label>
        <select class="select" id="c-pref" data-color="preferensi">${selectOptions(mapOpts(opts.preferences), c.preferensi)}</select>
      </div>
      <details class="measure-guide" style="margin-bottom:16px">
        <summary>${icon('palette')}<span>${t('recommend.undertoneHelper')}</span></summary>
        <div style="padding:2px 16px 14px;font-size:13.5px;color:var(--ink-soft)">${t('recommend.undertoneHelperText')}</div>
      </details>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px">
        <button class="btn btn-primary" type="submit" ${state.busy ? 'disabled' : ''}>${t('profile.saveColor')}</button>
        <button class="btn btn-outline" type="button" id="preview-btn">${t('profile.previewBtn')}</button>
        ${state.profile.color_profile ? `<button class="btn btn-danger" type="button" id="delete-color">${t('profile.deleteColor')}</button>` : ''}
      </div>
      ${renderPalettePreview()}
    </form>`;
}

function renderAccount() {
  const user = getUser();
  if (!user) return '';
  return `
    <div class="card card-pad">
      <h2 class="card-title">${t('profile.accountTitle')}</h2>
      <p class="card-sub" style="margin-bottom:14px">${t('profile.accountDesc')}</p>
      <div class="spec-list">
        <div><span>${t('auth.name')}</span><span>${esc(user.nama)}</span></div>
        <div><span>${t('auth.email')}</span><span>${esc(user.email)}</span></div>
        <div><span>${t('profile.role')}</span><span class="badge ${user.role === 'admin' ? 'badge-dark' : ''}">${esc(t(user.role === 'admin' ? 'profile.roleAdmin' : 'profile.roleCustomer'))}</span></div>
        <div><span>${t('profile.joined')}</span><span>${esc(formatDate(user.created_at))}</span></div>
      </div>
      <hr style="border:0;border-top:1px solid var(--line);margin:20px 0">
      <h3 style="font-size:15px;margin-bottom:6px">${t('profile.deleteAccountTitle')}</h3>
      <p class="hint" style="margin-bottom:12px">${t('profile.deleteAccountDesc')}</p>
      <form id="delete-account-form" class="feedback-form-row">
        <input class="input" type="password" id="delete-password" autocomplete="current-password" placeholder="${esc(t('profile.deleteAccountConfirm'))}" aria-label="${esc(t('auth.password'))}">
        <button class="btn btn-danger btn-sm" type="submit">${t('profile.deleteAccountBtn')}</button>
      </form>
    </div>`;
}

function render() {
  const host = root();
  if (!host) return;
  if (state.loading) {
    host.innerHTML = `<div class="loading-block"><span class="spinner"></span><br>${t('common.loading')}</div>`;
    return;
  }
  host.innerHTML = `
    <div class="stack" style="gap:20px">
      ${renderBodyForm()}
      ${renderColorForm()}
    </div>
    <div>${renderAccount()}</div>`;
  bind();
}

function readBodyForm() {
  const form = document.getElementById('body-form');
  const data = {};
  form.querySelectorAll('[data-body]').forEach((el) => {
    const key = el.getAttribute('data-body');
    if (NUM_LIMITS[key]) {
      data[key] = el.value === '' ? null : Number(el.value);
    } else {
      data[key] = el.value || null;
    }
  });
  return data;
}

function bind() {
  const bodyForm = document.getElementById('body-form');
  bodyForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busy) return;
    const data = readBodyForm();
    for (const [field, [min, max]] of Object.entries(NUM_LIMITS)) {
      if (data[field] !== null && (data[field] < min || data[field] > max)) {
        toast(t('recommend.errRange', { field: t(`recommend.field${field === 'tinggi' ? 'Tinggi' : field === 'berat' ? 'Berat' : field === 'lingkar_dada' ? 'Dada' : field === 'lingkar_pinggang' ? 'Pinggang' : 'Pinggul'}`), min, max }), 'error');
        return;
      }
    }
    state.busy = true;
    try {
      const res = await api('/profile', { method: 'PUT', body: data });
      state.profile.body_profile = res.body_profile;
      toast(t('profile.saveSuccess'), 'success');
      render();
    } catch (err) {
      toast(err.network ? t('common.networkError') : errMessage(err.message, err.data || {}), 'error');
    }
    state.busy = false;
  });

  document.getElementById('delete-body')?.addEventListener('click', async () => {
    if (!window.confirm(t('profile.deleteBodyConfirm'))) return;
    try {
      await api('/profile/body', { method: 'DELETE' });
      state.profile.body_profile = null;
      toast(t('profile.bodyDeleted'), 'success');
      render();
    } catch {
      toast(t('common.error'), 'error');
    }
  });

  const colorForm = document.getElementById('color-form');
  colorForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.busy) return;
    const data = {};
    colorForm.querySelectorAll('[data-color]').forEach((el) => {
      data[el.getAttribute('data-color')] = el.value || null;
    });
    state.busy = true;
    try {
      const res = await api('/profile', { method: 'PUT', body: data });
      state.profile.color_profile = res.color_profile;
      state.palettePreview = null;
      toast(t('profile.saveSuccess'), 'success');
      render();
    } catch (err) {
      toast(err.network ? t('common.networkError') : errMessage(err.message, err.data || {}), 'error');
    }
    state.busy = false;
  });

  document.getElementById('preview-btn')?.addEventListener('click', async () => {
    const colorFormEl = document.getElementById('color-form');
    const payload = {
      warna_kulit: colorFormEl.querySelector('#c-skin').value || 'sedang',
      undertone: colorFormEl.querySelector('#c-undertone').value || 'netral',
      preferensi: colorFormEl.querySelector('#c-pref').value || 'netral',
    };
    try {
      const res = await api('/recommend/color', { method: 'POST', body: payload });
      state.palettePreview = res.color;
      render();
    } catch {
      toast(t('common.error'), 'error');
    }
  });

  document.getElementById('delete-color')?.addEventListener('click', async () => {
    if (!window.confirm(t('profile.deleteColorConfirm'))) return;
    try {
      await api('/profile/color', { method: 'DELETE' });
      state.profile.color_profile = null;
      state.palettePreview = null;
      toast(t('profile.colorDeleted'), 'success');
      render();
    } catch {
      toast(t('common.error'), 'error');
    }
  });

  document.getElementById('delete-account-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const password = document.getElementById('delete-password').value;
    if (!password) return;
    if (!window.confirm(t('profile.deleteAccountDesc'))) return;
    try {
      await api('/auth/account', { method: 'DELETE', body: { password } });
      toast(t('profile.accountDeleted'), 'success');
      window.location.href = '/';
    } catch (err) {
      if (err.message === 'invalid_password') toast(t('profile.errWrongPassword'), 'error');
      else if (err.message === 'last_admin') toast(t('profile.errLastAdmin'), 'error');
      else toast(err.network ? t('common.networkError') : t('common.error'), 'error');
    }
  });
}

async function init() {
  await mountChrome('profile');
  const privacy = document.getElementById('privacy-note');
  const renderPrivacy = () => {
    if (privacy) privacy.innerHTML = `${icon('lock')}<span>${t('profile.privacyNote')}</span>`;
  };
  if (getUser()?.role === 'admin') {
    window.location.replace('/admin');
    return;
  }
  if (!getUser()) {
    window.location.replace('/login?next=/profile');
    return;
  }
  renderPrivacy();
  try {
    const [meta, profile] = await Promise.all([api('/meta'), api('/profile')]);
    state.meta = meta;
    state.profile = profile;
  } catch (err) {
    toast(err.network ? t('common.networkError') : t('common.error'), 'error');
  }
  state.loading = false;
  render();
  window.addEventListener('ff:langchange', () => {
    renderPrivacy();
    render();
  });
}

init();
