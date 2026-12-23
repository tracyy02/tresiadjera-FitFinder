import { api } from './api.js';
import { t, applyI18n, errMessage, fieldLabel, getLang } from './i18n.js';
import { mountChrome, getUser, toast, icon, esc, categoryLabel, starsHtml, detailLabel, detailUnit, chartTableModal, trapFocus } from './ui.js';

const TOP = ['atasan', 'sweater', 'jaket'];

const state = {
  step: 1,
  method: 'manual',
  category: '',
  input: {
    tinggi: '',
    berat: '',
    lingkar_dada: '',
    lingkar_pinggang: '',
    lingkar_pinggul: '',
    gender: '',
    bentuk_tubuh: '',
    fit_preference: 'regular',
  },
  colorEnabled: true,
  color: { warna_kulit: '', undertone: '', preferensi: '' },
  result: null,
  feedback: { penilaian: 0, komentar: '', saved: false },
  error: '',
  fieldErrors: {},
  measureMode: {},
  loading: false,
  chartOpen: false,
  meta: null,
  savedProfile: { body: null, color: null },
};

const root = () => document.getElementById('wizard-root');

function optLabel(o) {
  return getLang() === 'en' ? o.label_en || o.label_id : o.label_id || o.label_en;
}

function selectOptions(options, value) {
  let html = `<option value="">${esc(t('recommend.selectPlaceholder'))}</option>`;
  for (const o of options || []) {
    html += `<option value="${esc(o.value)}" ${o.value === value ? 'selected' : ''}>${esc(optLabel(o))}</option>`;
  }
  return html;
}

function stepDefs() {
  return [
    [1, 'recommend.stepMethod'],
    [2, 'recommend.stepCategory'],
    [3, 'recommend.stepData'],
    [4, 'recommend.stepColor'],
    [5, 'recommend.stepResult'],
  ];
}

function renderSteps() {
  return `<div class="wizard-steps">${stepDefs()
    .map(([n, key]) => {
      const cls = state.step === n ? 'active' : state.step > n ? 'done' : '';
      return `<span class="wizard-step ${cls}"><span class="n">${state.step > n ? '✓' : n}</span>${t(key)}</span>`;
    })
    .join('')}</div>`;
}

function errorBox() {
  return state.error ? `<div class="alert alert-error" role="alert" style="margin-bottom:16px">${esc(state.error)}</div>` : '';
}

function renderMethod() {
  return `
    <div class="card wizard-panel">
      <h2 class="wizard-title">${t('recommend.methodTitle')}</h2>
      <p class="wizard-desc">${t('recommend.methodDesc')}</p>
      <div class="choice-grid">
        <button type="button" class="choice ${state.method === 'manual' ? 'selected' : ''}" data-method="manual">
          <span class="choice-check">${icon('check')}</span>
          <h3>${icon('ruler')}${t('recommend.methodManual')}</h3>
          <p>${t('recommend.methodManualDesc')}</p>
        </button>
        <button type="button" class="choice ${state.method === 'questionnaire' ? 'selected' : ''}" data-method="questionnaire">
          <span class="choice-check">${icon('check')}</span>
          <h3>${icon('sparkles')}${t('recommend.methodQuestionnaire')}</h3>
          <p>${t('recommend.methodQuestionnaireDesc')}</p>
        </button>
      </div>
      <div class="wizard-actions">
        <span></span>
        <button type="button" class="btn btn-primary" data-action="next">${t('common.next')} →</button>
      </div>
    </div>`;
}

function renderCategory() {
  const cats = (state.meta?.categories || []).filter((c) => c.aktif);
  return `
    <div class="card wizard-panel">
      <h2 class="wizard-title">${t('recommend.categoryTitle')}</h2>
      <p class="wizard-desc">${t('recommend.categoryDesc')}</p>
      <div class="choice-grid choice-grid-4">
        ${cats
          .map(
            (c) => `
          <button type="button" class="choice choice-category ${state.category === c.slug ? 'selected' : ''}" data-category="${esc(c.slug)}">
            <span class="choice-check">${icon('check')}</span>
            <span class="choice-media">
              <img src="/images/categories/${esc(c.slug)}.jpg" alt="${esc(categoryLabel(c.slug))}" loading="lazy" width="700" height="700">
            </span>
            <span class="choice-body">
              <h3>${esc(categoryLabel(c.slug))}</h3>
              <p>${esc(t(`recommend.cat${c.slug.charAt(0).toUpperCase() + c.slug.slice(1)}Desc`))}</p>
            </span>
          </button>`
          )
          .join('')}
      </div>
      <div class="wizard-actions">
        <button type="button" class="btn btn-ghost" data-action="back">← ${t('common.back')}</button>
        <button type="button" class="btn btn-primary" data-action="next" ${state.category ? '' : 'disabled'}>${t('common.next')} →</button>
      </div>
    </div>`;
}

function fieldErrorHtml(name) {
  const msg = state.fieldErrors[name];
  if (!msg) return '';
  return `<span class="field-error" data-error-for="${esc(name)}">${esc(msg)}</span>`;
}

function numField(name, labelKey, unit, value, min, max, { required = true, hint = '' } = {}) {
  const err = Boolean(state.fieldErrors[name]);
  return `
    <div class="field">
      <label class="label" for="f-${name}">${t(labelKey)} ${required ? '<span class="req">*</span>' : ''}</label>
      <div style="display:flex;align-items:center;gap:8px">
        <input class="input ${err ? 'input-error' : ''}" id="f-${name}" name="${name}" type="number" inputmode="decimal" step="0.1" min="${min}" max="${max}" value="${esc(value)}" data-input="${name}" ${err ? 'aria-invalid="true"' : ''}>
        <span class="hint" style="min-width:28px">${unit}</span>
      </div>
      ${hint ? `<span class="hint">${esc(hint)}</span>` : ''}
      ${fieldErrorHtml(name)}
    </div>`;
}

function shapeSvg(shape) {
  const torso =
    {
      ramping: 'M24 25 Q30 23 36 25 L34 56 L26 56 Z',
      sedang: 'M21 25 Q30 22 39 25 L37 58 L23 58 Z',
      berisi: 'M17 25 Q30 21 43 25 L41 60 L19 60 Z',
    }[shape] || '';
  return `<svg viewBox="0 0 60 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="30" cy="13" r="8" fill="currentColor"/>
    <path d="${torso}" fill="currentColor"/>
    <path d="M26 58 L25 76" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
    <path d="M34 58 L35 76" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
  </svg>`;
}

function renderShapeOptions(opts, value) {
  const shapes = opts.body_shapes || [];
  return `
    <div class="field" style="grid-column:1/-1">
      <label class="label">${t('recommend.fieldShape')} <span class="req">*</span></label>
      <div class="shape-options" role="group" aria-label="${esc(t('recommend.fieldShape'))}">
        ${shapes
          .map(
            (o) => `<button type="button" class="shape-option ${value === o.value ? 'selected' : ''}" data-shape="${esc(o.value)}" aria-pressed="${value === o.value}">
              ${shapeSvg(o.value)}
              <span>${esc(optLabel(o))}</span>
            </button>`
          )
          .join('')}
      </div>
      ${fieldErrorHtml('bentuk_tubuh')}
    </div>`;
}

function guideSvg() {
  return `
    <svg viewBox="0 0 240 280" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="120" cy="40" r="20" fill="#f5f5f5" stroke="#1a1a1a" stroke-width="2"/>
      <rect x="74" y="68" width="92" height="104" rx="16" fill="#f5f5f5" stroke="#1a1a1a" stroke-width="2"/>
      <path d="M74 84 Q52 104 50 156" stroke="#1a1a1a" stroke-width="2" stroke-linecap="round"/>
      <path d="M166 84 Q188 104 190 156" stroke="#1a1a1a" stroke-width="2" stroke-linecap="round"/>
      <path d="M102 172 L98 258" stroke="#1a1a1a" stroke-width="2" stroke-linecap="round"/>
      <path d="M138 172 L142 258" stroke="#1a1a1a" stroke-width="2" stroke-linecap="round"/>
      <path d="M72 104 H168" stroke="#e60012" stroke-width="2" stroke-dasharray="5 4"/>
      <path d="M70 132 H170" stroke="#e60012" stroke-width="2" stroke-dasharray="5 4"/>
      <path d="M72 160 H168" stroke="#e60012" stroke-width="2" stroke-dasharray="5 4"/>
      <circle cx="196" cy="104" r="10" fill="#1a1a1a"/>
      <text x="196" y="108" text-anchor="middle" font-size="11" font-family="Inter, Arial, sans-serif" font-weight="700" fill="#ffffff">1</text>
      <circle cx="198" cy="132" r="10" fill="#1a1a1a"/>
      <text x="198" y="136" text-anchor="middle" font-size="11" font-family="Inter, Arial, sans-serif" font-weight="700" fill="#ffffff">2</text>
      <circle cx="196" cy="160" r="10" fill="#1a1a1a"/>
      <text x="196" y="164" text-anchor="middle" font-size="11" font-family="Inter, Arial, sans-serif" font-weight="700" fill="#ffffff">3</text>
    </svg>`;
}

function renderMeasureGuide() {
  return `
    <details class="measure-guide">
      <summary>${icon('ruler')}<span>${t('recommend.guideTitle')}</span></summary>
      <div class="measure-guide-body">
        <div>${guideSvg()}</div>
        <div>
          <p class="card-sub" style="font-size:13.5px">${t('recommend.guideIntro')}</p>
          <ol>
            <li>${t('recommend.guide1')}</li>
            <li>${t('recommend.guide2')}</li>
            <li>${t('recommend.guide3')}</li>
            <li>${t('recommend.guide4')}</li>
          </ol>
          <span class="hint">${t('recommend.guideTip')}</span>
        </div>
      </div>
    </details>`;
}

const MEASURE_KEYS = { lingkar_dada: 'dada', lingkar_pinggang: 'pinggang', lingkar_pinggul: 'pinggul' };
const isBlank = (v) => v === '' || v === null || v === undefined;

function rangeDist(v, min, max) {
  if (v < min) return min - v;
  if (v > max) return v - max;
  return 0;
}

function estimateMeasurements(categorySlug, tinggiRaw, beratRaw) {
  const cat = state.meta?.categories?.find((c) => c.slug === categorySlug);
  const charts = cat?.size_charts || [];
  if (!charts.length || isBlank(tinggiRaw)) return null;
  const h = Number(tinggiRaw);
  if (!Number.isFinite(h) || h < 100 || h > 220) return null;
  let w = Number(beratRaw);
  if (isBlank(beratRaw) || !Number.isFinite(w) || w <= 0) {
    w = 22 * Math.pow(h / 100, 2);
  }
  let bestRow = null;
  let bestScore = Infinity;
  for (const row of charts) {
    const d = row.detail_ukuran || {};
    if (d.berat_min === undefined || d.tinggi_min === undefined) continue;
    const score =
      2.2 * rangeDist(w, d.berat_min, d.berat_max) + 1.4 * rangeDist(h, d.tinggi_min, d.tinggi_max);
    if (score < bestScore) {
      bestScore = score;
      bestRow = row;
    }
  }
  if (!bestRow) return null;
  const d = bestRow.detail_ukuran;
  const frac =
    d.berat_max > d.berat_min
      ? Math.min(1, Math.max(0, (w - d.berat_min) / (d.berat_max - d.berat_min)))
      : 0.5;
  const interp = (minKey, maxKey) => Math.round((d[minKey] + frac * (d[maxKey] - d[minKey])) * 10) / 10;
  const out = { size: bestRow.ukuran };
  if (d.dada_min !== undefined) out.dada = interp('dada_min', 'dada_max');
  if (d.pinggang_min !== undefined) out.pinggang = interp('pinggang_min', 'pinggang_max');
  if (d.pinggul_min !== undefined) out.pinggul = interp('pinggul_min', 'pinggul_max');
  return out;
}

function relevantMeasureFields() {
  if (state.method !== 'manual') return [];
  return TOP.includes(state.category) ? ['lingkar_dada'] : ['lingkar_pinggang', 'lingkar_pinggul'];
}

function ensureMeasureModes() {
  for (const f of relevantMeasureFields()) {
    if (!state.measureMode[f]) state.measureMode[f] = isBlank(state.input[f]) ? 'auto' : 'manual';
  }
}

function applyAutoEstimates() {
  if (state.method !== 'manual') return null;
  const est = estimateMeasurements(state.category, state.input.tinggi, state.input.berat);
  for (const f of relevantMeasureFields()) {
    if (state.measureMode[f] !== 'auto') continue;
    const val = est && est[MEASURE_KEYS[f]] !== undefined ? est[MEASURE_KEYS[f]] : '';
    state.input[f] = val;
  }
  return est;
}

function measureField(name, labelKey, unit, min, max) {
  const mode = state.measureMode[name] || 'auto';
  const err = Boolean(state.fieldErrors[name]);
  const i = state.input;
  const est = mode === 'auto' ? estimateMeasurements(state.category, i.tinggi, i.berat) : null;
  const estVal = est && est[MEASURE_KEYS[name]] !== undefined ? est[MEASURE_KEYS[name]] : null;
  const autoHint =
    mode === 'auto'
      ? estVal !== null
        ? t('recommend.autoEstimateHint', { value: estVal, size: est.size })
        : t('recommend.autoNeedHeight')
      : '';
  return `
    <div class="field">
      <label class="label" for="f-${name}">${t(labelKey)} ${mode === 'manual' ? '<span class="req">*</span>' : ''}</label>
      <div class="mode-toggle" role="group" aria-label="${esc(t('recommend.fillOwn'))} / ${esc(t('recommend.autoEstimate'))}">
        <button type="button" class="${mode === 'manual' ? 'active' : ''}" data-measure-mode="manual" data-measure-field="${name}" aria-pressed="${mode === 'manual'}">${t('recommend.fillOwn')}</button>
        <button type="button" class="${mode === 'auto' ? 'active' : ''}" data-measure-mode="auto" data-measure-field="${name}" aria-pressed="${mode === 'auto'}">${t('recommend.autoEstimate')}</button>
      </div>
      <div style="display:flex;align-items:center;gap:8px">
        <input class="input ${err ? 'input-error' : ''}" id="f-${name}" name="${name}" type="number" inputmode="decimal" step="0.1" min="${min}" max="${max}" value="${esc(isBlank(i[name]) ? '' : i[name])}" data-input="${name}" ${mode === 'auto' ? 'readonly' : ''} ${err ? 'aria-invalid="true"' : ''} placeholder="${mode === 'auto' ? (estVal === null ? esc(t('recommend.autoNeedHeight')) : '') : esc(t('recommend.fillOwnPlaceholder'))}">
        <span class="hint" style="min-width:28px">${unit}</span>
      </div>
      ${mode === 'auto' ? `<span class="hint" data-auto-hint="${name}">${esc(autoHint)}</span>` : ''}
      ${fieldErrorHtml(name)}
    </div>`;
}

function renderData() {
  const manual = state.method === 'manual';
  const top = TOP.includes(state.category);
  const opts = state.meta?.options || {};
  const i = state.input;
  if (manual) {
    ensureMeasureModes();
    applyAutoEstimates();
  }
  const genderField = `
    <div class="field">
      <label class="label" for="f-gender">${t('recommend.fieldGender')} <span class="req">*</span></label>
      <select class="select ${state.fieldErrors.gender ? 'input-error' : ''}" id="f-gender" data-input="gender">${selectOptions(opts.genders, i.gender)}</select>
      ${fieldErrorHtml('gender')}
    </div>`;
  let fields = '';
  let descTitle = '';
  let desc = '';
  if (manual) {
    if (top) {
      descTitle = 'recommend.dataTitleManualTop';
      desc = 'recommend.dataDescManualTop';
      fields += numField('tinggi', 'recommend.fieldTinggi', t('recommend.unitCm'), i.tinggi, 120, 220);
      fields += numField('berat', 'recommend.fieldBerat', t('recommend.unitKg'), i.berat, 25, 200);
      fields += genderField;
      fields += measureField('lingkar_dada', 'recommend.fieldDada', t('recommend.unitCm'), 55, 160);
    } else {
      descTitle = 'recommend.dataTitleManualBottom';
      desc = 'recommend.dataDescManualBottom';
      fields += numField('tinggi', 'recommend.fieldTinggi', t('recommend.unitCm'), i.tinggi, 120, 220);
      fields += numField('berat', 'recommend.fieldBerat', t('recommend.unitKg'), i.berat, 25, 200);
      fields += genderField;
      fields += measureField('lingkar_pinggang', 'recommend.fieldPinggang', t('recommend.unitCm'), 45, 160);
      fields += measureField('lingkar_pinggul', 'recommend.fieldPinggul', t('recommend.unitCm'), 60, 170);
    }
  } else {
    descTitle = 'recommend.dataTitleQuestionnaire';
    desc = 'recommend.dataDescQuestionnaire';
    fields += numField('tinggi', 'recommend.fieldTinggi', t('recommend.unitCm'), i.tinggi, 120, 220);
    fields += numField('berat', 'recommend.fieldBerat', t('recommend.unitKg'), i.berat, 25, 200);
    fields += genderField;
    fields += renderShapeOptions(opts, i.bentuk_tubuh);
  }
  fields += `
    <div class="field">
      <label class="label" for="f-fit">${t('recommend.fieldFit')} <span class="req">*</span></label>
      <select class="select ${state.fieldErrors.fit_preference ? 'input-error' : ''}" id="f-fit" data-input="fit_preference">${selectOptions(
        (opts.fit_preferences || []).map((o) => ({
          value: o.value,
          label_id: t(`fit.${o.value}`),
          label_en: t(`fit.${o.value}`),
        })),
        i.fit_preference
      )}</select>
      <span class="hint" id="fit-hint">${esc(t(`recommend.fit${(i.fit_preference || 'regular').charAt(0).toUpperCase() + (i.fit_preference || 'regular').slice(1)}Hint`))}</span>
      ${fieldErrorHtml('fit_preference')}
    </div>`;

  const hasProfile = Boolean(state.savedProfile.body);
  const profileNote = hasProfile
    ? `<div class="alert alert-info" style="margin-bottom:16px;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
        <span>${icon('user')} ${t('recommend.prefilled')}</span>
        <button type="button" class="btn btn-outline btn-sm" data-action="fill-profile">${t('recommend.useProfile')}</button>
      </div>`
    : '';

  return `
    <div class="card wizard-panel">
      <h2 class="wizard-title">${t(descTitle)}</h2>
      <p class="wizard-desc">${t(desc)}</p>
      <p class="privacy-line" style="margin:0 0 16px">${icon('lock')}<span>${t('privacy.sentence')}</span></p>
      ${profileNote}
      ${errorBox()}
      ${renderMeasureGuide()}
      <div class="alert alert-info" style="margin-bottom:18px">${icon('lock')}<span>${t('recommend.minDataNote')}</span></div>
      <div class="form-grid">${fields}</div>
      <div class="wizard-actions">
        <button type="button" class="btn btn-ghost" data-action="back">← ${t('common.back')}</button>
        <button type="button" class="btn btn-primary" data-action="next">${t('common.next')} →</button>
      </div>
    </div>`;
}

function renderColor() {
  const opts = state.meta?.options || {};
  const dis = state.colorEnabled ? '' : 'disabled';
  const c = state.color;
  const mapOpts = (list) => (list || []).map((o) => ({ value: o.value, label_id: optLabel(o), label_en: optLabel(o) }));
  return `
    <div class="card wizard-panel">
      <h2 class="wizard-title">${t('recommend.colorTitle')}</h2>
      <p class="wizard-desc">${t('recommend.colorDesc')}</p>
      ${errorBox()}
      <label style="display:flex;align-items:center;gap:10px;margin-bottom:18px;font-weight:600;cursor:pointer">
        <input type="checkbox" id="color-enabled" ${state.colorEnabled ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--red)">
        <span>${t('recommend.colorEnable')}</span>
      </label>
      <div class="form-grid-3 form-grid">
        <div class="field">
          <label class="label" for="f-skin">${t('recommend.fieldSkin')}</label>
          <select class="select" id="f-skin" data-color="warna_kulit" ${dis}>${selectOptions(mapOpts(opts.skin_tones), c.warna_kulit)}</select>
        </div>
        <div class="field">
          <label class="label" for="f-undertone">${t('recommend.fieldUndertone')}</label>
          <select class="select" id="f-undertone" data-color="undertone" ${dis}>${selectOptions(mapOpts(opts.undertones), c.undertone)}</select>
        </div>
        <div class="field">
          <label class="label" for="f-pref">${t('recommend.fieldPref')}</label>
          <select class="select" id="f-pref" data-color="preferensi" ${dis}>${selectOptions(mapOpts(opts.preferences), c.preferensi)}</select>
        </div>
      </div>
      <details class="measure-guide" style="margin-bottom:0">
        <summary>${icon('palette')}<span>${t('recommend.undertoneHelper')}</span></summary>
        <div style="padding:2px 16px 14px;font-size:13.5px;color:var(--ink-soft)">${t('recommend.undertoneHelperText')}</div>
      </details>
      <div class="wizard-actions">
        <button type="button" class="btn btn-ghost" data-action="back">← ${t('common.back')}</button>
        <button type="button" class="btn btn-primary" data-action="predict" ${state.loading ? 'disabled' : ''}>
          ${state.loading ? `${t('recommend.btnPredicting')}` : `${icon('sparkles')}${t('recommend.btnPredict')}`}
        </button>
      </div>
    </div>`;
}

function renderResult() {
  const r = state.result;
  if (!r) return '';
  const pct = Math.round((r.confidence || 0) * 100);
  const qual = r.confidence >= 0.7 ? t('recommend.probHigh') : r.confidence >= 0.45 ? t('recommend.probMedium') : t('recommend.probLow');
  const warnings = (r.warnings || [])
    .map((w) => {
      if (w === 'questionnaire_estimate') return `<div class="alert alert-warn">${icon('ruler')}<span>${t('recommend.warnQuestionnaire')}</span></div>`;
      if (w === 'low_confidence') return `<div class="alert alert-warn">${icon('sparkles')}<span>${t('recommend.warnLowConfidence')}</span></div>`;
      return '';
    })
    .join('');
  const alts = (r.alternatives || [])
    .map(
      (a) =>
        `<span class="alt-chip"><strong>${esc(a.size)}</strong><span>${Math.round(a.probability * 100)}%</span></span>`
    )
    .join('');
  const dist = (r.distribution || [])
    .map(
      (d) => `
      <div class="dist-row">
        <span class="s">${esc(d.size)}</span>
        <span class="bar gray"><i style="width:${Math.max(2, Math.round(d.probability * 100))}%"></i></span>
        <span class="p">${Math.round(d.probability * 100)}%</span>
      </div>`
    )
    .join('');
  const specs = r.size_detail
    ? Object.entries(r.size_detail)
        .map(([k, v]) => `<div><span>${esc(detailLabel(k))}</span><span>${esc(v)} ${detailUnit(k)}</span></div>`)
        .join('')
    : '';
  const color = r.color;
  const colorName = (c) => (getLang() === 'en' ? c.nama_en : c.nama_id);
  const colorList = color?.colors || [];
  const outfitPairs = colorList.length >= 4 ? [[0, 2], [1, 3], [0, Math.min(4, colorList.length - 1)]] : [];
  const outfitBlock =
    outfitPairs.length
      ? `<div style="margin-top:16px;border-top:1px solid var(--line);padding-top:14px">
          <span class="label">${t('recommend.outfitTitle')}</span>
          <p class="hint">${t('recommend.outfitDesc')}</p>
          <div class="outfit-list">
            ${outfitPairs
              .map(([a, b]) => {
                const ca = colorList[a];
                const cb = colorList[b];
                return `<div class="outfit-row">
                  <span class="dots"><i style="background:${esc(ca.hex)}"></i><i style="background:${esc(cb.hex)}"></i></span>
                  <span>${esc(t('recommend.outfitPair', { a: colorName(ca), b: colorName(cb) }))}</span>
                </div>`;
              })
              .join('')}
          </div>
        </div>`
      : '';
  const colorCard = color
    ? `
      <div class="card card-pad" style="margin-bottom:20px">
        <h2 class="card-title">${t('recommend.colorResultTitle')}</h2>
        <p class="card-sub">${t('recommend.colorResultSub')}</p>
        <div class="palette-grid">
          ${colorList
            .map(
              (c) => `
            <div class="swatch">
              <i style="background:${esc(c.hex)}"></i>
              <em>${esc(colorName(c))}</em>
              <code>${esc(c.hex)}</code>
            </div>`
            )
            .join('')}
        </div>
        <div class="alert alert-info" style="margin-top:8px">
          ${icon('palette')}
          <div><strong>${t('recommend.colorNoteLabel')}:</strong> ${esc(getLang() === 'en' ? color.catatan?.en : color.catatan?.id)}</div>
        </div>
        ${outfitBlock}
        ${
          color.avoid && color.avoid.length
            ? `<div style="margin-top:16px;border-top:1px solid var(--line);padding-top:14px">
                <span class="label">${t('recommend.avoidTitle')}</span>
                <div class="outfit-list" style="gap:6px;margin-top:8px">
                  ${color.avoid
                    .map(
                      (c) => `<div class="outfit-row" style="padding:7px 10px">
                        <span class="dots"><i style="background:${esc(c.hex)}"></i></span>
                        <span>${esc(colorName(c))} <span class="hint">${esc(c.hex)}</span></span>
                      </div>`
                    )
                    .join('')}
                </div>
                <p class="hint" style="margin-top:8px">${esc(getLang() === 'en' ? color.avoid_catatan?.en : color.avoid_catatan?.id)}</p>
              </div>`
            : ''
        }
        <p class="hint" style="margin-top:10px">${t('recommend.colorDisclaimer')}</p>
      </div>`
    : `
      <div class="card card-pad" style="margin-bottom:20px">
        <h2 class="card-title">${t('recommend.colorResultTitle')}</h2>
        <p class="card-sub">${t('recommend.colorDesc')}</p>
      </div>`;

  const isGuest = !getUser();
  const fb = state.feedback;
  const feedbackBlock = fb.saved
    ? `<div class="alert alert-success" style="margin-top:12px">${icon('check')}<span>${t('recommend.feedbackSaved')}</span></div>`
    : `
      <form class="feedback-form" id="feedback-form">
        <div class="feedback-form-row">
          <span class="label">${t('recommend.ratingLabel')}</span>
          <span id="rating-stars">${starsHtml(fb.penilaian, { interactive: true })}</span>
        </div>
        <div class="feedback-form-row">
          <input class="input" id="feedback-comment" maxlength="500" placeholder="${esc(t('recommend.commentPlaceholder'))}" value="${esc(fb.komentar)}">
          <button class="btn btn-dark" type="submit">${t('recommend.sendFeedback')}</button>
        </div>
      </form>`;
  const feedbackCard = isGuest
    ? `<div class="card card-pad" style="margin-bottom:20px">
        <h2 class="card-title">${t('recommend.guestSaveTitle')}</h2>
        <p class="card-sub" style="margin-bottom:14px">${t('recommend.guestSaveDesc')}</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <a class="btn btn-primary" href="/login?next=/recommend">${t('recommend.guestLogin')}</a>
          <a class="btn btn-outline" href="/register?next=/recommend">${t('recommend.guestRegister')}</a>
        </div>
      </div>`
    : `<div class="card card-pad" style="margin-bottom:20px">
        <h2 class="card-title">${t('recommend.feedbackTitle')}</h2>
        <p class="card-sub">${t('recommend.feedbackSub')}</p>
        ${feedbackBlock}
      </div>`;

  const radius = 42;
  const circ = 2 * Math.PI * radius;
  const dashOffset = circ * (1 - Math.max(0, Math.min(1, r.confidence || 0)));

  return `
    <div class="result-grid">
      <div>
        <div class="card card-pad" style="margin-bottom:20px">
          <div class="section-title-row" style="margin-bottom:14px">
            <h2 class="wizard-title" style="margin:0">${t('recommend.resultTitle')}</h2>
            ${
              isGuest
                ? `<span class="badge badge-amber">${t('recommend.guestModeNote')}</span>`
                : `<span class="badge badge-green">${icon('check')} ${t('recommend.savedNote')}</span>`
            }
          </div>
          ${warnings ? `<div class="stack" style="gap:10px;margin-bottom:18px">${warnings}</div>` : ''}
          <div class="size-hero">
            <div class="size-box">
              <span class="lbl">${t('recommend.recommendedSize')}</span>
              <span class="val">${esc(r.ukuran)}</span>
            </div>
            <div class="size-meta">
              <div class="badge badge-red">${esc(categoryLabel(r.category_slug))}</div>
              <div class="gauge-wrap" style="margin-top:12px">
                <div class="gauge" aria-hidden="true">
                  <svg viewBox="0 0 100 100">
                    <circle class="track" cx="50" cy="50" r="${radius}"/>
                    <circle class="value" cx="50" cy="50" r="${radius}" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${dashOffset.toFixed(1)}"/>
                  </svg>
                  <div class="gauge-label"><strong>${pct}%</strong><span>${t('recommend.gaugeLabel')}</span></div>
                </div>
                <div style="flex:1;min-width:150px">
                  <span class="badge ${pct >= 70 ? 'badge-green' : pct >= 45 ? 'badge-amber' : 'badge-red'}">${qual}</span>
                  <div style="margin-top:10px">
                    <span class="label">${t('recommend.alternatives')}</span>
                    <div class="alt-list">${alts || `<span class="hint">${t('recommend.noAlternatives')}</span>`}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div class="spec-list">
            <div><span>${t('recommend.methodLabel')}</span><span>${esc(t(`method.${r.method}`))}</span></div>
            ${r.gender ? `<div><span>${t('recommend.fieldGender')}</span><span>${esc(t(`gender.${r.gender}`))}</span></div>` : ''}
            ${r.bentuk_tubuh ? `<div><span>${t('recommend.fieldShape')}</span><span>${esc(t(`shape.${r.bentuk_tubuh}`))}</span></div>` : ''}
            <div><span>${t('recommend.fitLabel')}</span><span>${esc(t(`fit.${r.fit_preference}`))}</span></div>
            <div><span>${t('recommend.modelVersion')}</span><span>v${esc(r.model_version)}</span></div>
          </div>
          <div style="margin-top:18px">
            <span class="label">${t('recommend.distribution')}</span>
            <div style="margin-top:8px">${dist}</div>
          </div>
          <div class="alert alert-info" style="margin-top:16px">${icon('lock')}<span>${t('recommend.disclaimer')}</span></div>
        </div>

        ${feedbackCard}

        <div class="wizard-actions no-print" style="border-top:0;padding-top:0;margin-top:0;justify-content:flex-start">
          <button type="button" class="btn btn-primary" data-action="reset">${t('recommend.newSearch')}</button>
          <button type="button" class="btn btn-outline" data-action="edit-data">${t('recommend.editData')}</button>
          <button type="button" class="btn btn-outline" data-action="change-category">${t('recommend.changeCategory')}</button>
          <button type="button" class="btn btn-outline" id="copy-result">${icon('check')} ${t('recommend.copyResult')}</button>
          <button type="button" class="btn btn-outline" id="print-result">${t('recommend.printResult')}</button>
          ${isGuest ? '' : `<a class="btn btn-ghost" href="/history">${t('recommend.viewHistory')}</a>`}
        </div>
      </div>
      <div>
        ${colorCard}
        <div class="card card-pad">
          <h2 class="card-title">${t('recommend.sizeDetail')}: ${esc(r.ukuran)}</h2>
          <p class="card-sub">${esc(categoryLabel(r.category_slug))}</p>
          <div class="spec-list">${specs}</div>
          <button type="button" class="btn btn-outline btn-sm" id="open-full-chart" style="margin-top:14px">${t('landing.fullTable')}</button>
          <p class="hint" style="margin-top:12px">${t('recommend.disclaimer')}</p>
        </div>
      </div>
    </div>`;
}

function closeChartModal() {
  state.chartOpen = false;
  renderChartModal();
  document.getElementById('open-full-chart')?.focus();
}

function renderChartModal() {
  const host = document.getElementById('recommend-modal-root');
  if (!host) return;
  const cat = state.chartOpen && state.category ? (state.meta?.categories || []).find((c) => c.slug === state.category) : null;
  if (!cat) {
    host.innerHTML = '';
    document.body.style.overflow = '';
    return;
  }
  document.body.style.overflow = 'hidden';
  host.innerHTML = chartTableModal(cat, 'rec-modal-overlay', 'rec-modal-close');
  const overlay = host.querySelector('#rec-modal-overlay');
  overlay?.addEventListener('click', (e) => {
    if (e.target.id === 'rec-modal-overlay' || e.target.closest('#rec-modal-close')) closeChartModal();
  });
  trapFocus(host.querySelector('.modal'));
  host.querySelector('#rec-modal-close')?.focus();
}

function render() {
  const host = root();
  if (!host) return;
  if (!state.meta) {
    host.innerHTML = `<div class="loading-block"><span class="spinner"></span><br>${t('common.loading')}</div>`;
    return;
  }
  let panel = '';
  if (state.step === 1) panel = renderMethod();
  else if (state.step === 2) panel = renderCategory();
  else if (state.step === 3) panel = renderData();
  else if (state.step === 4) panel = renderColor();
  else panel = renderResult();
  host.innerHTML = renderSteps() + panel;
  bind();
  renderChartModal();
}

function validateData() {
  const missing = [];
  const ranges = [];
  const fieldErrors = {};
  const check = (field, min, max, required) => {
    const raw = state.input[field];
    if (raw === '' || raw === null || raw === undefined) {
      if (required) {
        missing.push(field);
        fieldErrors[field] = t('recommend.fieldRequired');
      }
      return;
    }
    const n = Number(raw);
    if (!Number.isFinite(n) || n < min || n > max) {
      ranges.push({ field, min, max });
      fieldErrors[field] = t('recommend.errRange', { field: fieldLabel(field), min, max });
    }
  };
  check('tinggi', 120, 220, true);
  check('berat', 25, 200, true);
  if (!state.input.gender) {
    missing.push('gender');
    fieldErrors.gender = t('recommend.fieldRequired');
  }
  let oneOfMissing = false;
  if (state.method === 'manual') {
    if (TOP.includes(state.category)) {
      const dadaMode = state.measureMode.lingkar_dada || 'auto';
      check('lingkar_dada', 55, 160, true);
      if (fieldErrors.lingkar_dada && dadaMode === 'auto') {
        fieldErrors.lingkar_dada = t('recommend.autoNeedHeight');
      }
    } else {
      const modeW = state.measureMode.lingkar_pinggang || 'auto';
      const modeH = state.measureMode.lingkar_pinggul || 'auto';
      check('lingkar_pinggang', 45, 160, modeW === 'manual');
      check('lingkar_pinggul', 60, 170, modeH === 'manual');
      const hasW = state.input.lingkar_pinggang !== '' && state.input.lingkar_pinggang !== null && state.input.lingkar_pinggang !== undefined;
      const hasH = state.input.lingkar_pinggul !== '' && state.input.lingkar_pinggul !== null && state.input.lingkar_pinggul !== undefined;
      if (!hasW && !hasH) {
        oneOfMissing = true;
        const msg = modeW === 'auto' || modeH === 'auto' ? t('recommend.autoNeedHeight') : t('recommend.oneOfRequired');
        fieldErrors.lingkar_pinggang = msg;
        fieldErrors.lingkar_pinggul = msg;
      }
    }
  } else if (!state.input.bentuk_tubuh) {
    missing.push('bentuk_tubuh');
    fieldErrors.bentuk_tubuh = t('recommend.fieldRequired');
  }
  if (!state.input.fit_preference) {
    missing.push('fit_preference');
    fieldErrors.fit_preference = t('recommend.fieldRequired');
  }
  if (missing.length) {
    return {
      ok: false,
      fieldErrors,
      message: t('recommend.errMissing', { fields: missing.map(fieldLabel).join(', ') }),
    };
  }
  if (ranges.length) {
    const r = ranges[0];
    return {
      ok: false,
      fieldErrors,
      message: t('recommend.errRange', { field: fieldLabel(r.field), min: r.min, max: r.max }),
    };
  }
  if (oneOfMissing) {
    return { ok: false, fieldErrors, message: t('recommend.oneOfRequired') };
  }
  return { ok: true, fieldErrors: {} };
}

function payloadInput() {
  const i = state.input;
  const out = { fit_preference: i.fit_preference };
  const put = (k) => {
    if (i[k] !== '' && i[k] !== null && i[k] !== undefined) out[k] = Number(i[k]);
  };
  put('tinggi');
  put('berat');
  if (state.method === 'manual') {
    out.gender = i.gender;
    if (TOP.includes(state.category)) put('lingkar_dada');
    else {
      put('lingkar_pinggang');
      put('lingkar_pinggul');
    }
  } else {
    out.gender = i.gender;
    out.bentuk_tubuh = i.bentuk_tubuh;
  }
  return out;
}

async function submitPrediction() {
  if (state.loading) return;
  state.error = '';
  state.loading = true;
  render();
  try {
    const body = {
      method: state.method,
      category: state.category,
      input: payloadInput(),
      color: state.colorEnabled
        ? {
            warna_kulit: state.color.warna_kulit || 'sedang',
            undertone: state.color.undertone || 'netral',
            preferensi: state.color.preferensi || 'netral',
          }
        : null,
    };
    const data = await api('/recommend', { method: 'POST', body });
    state.result = data.recommendation;
    state.feedback = { penilaian: 0, komentar: '', saved: false };
    state.step = 5;
    state.loading = false;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    state.loading = false;
    if (err.network) {
      state.error = t('common.networkError');
    } else if (err.message === 'missing_fields') {
      state.error = t('recommend.errMissing', {
        fields: (err.data?.missing || []).map(fieldLabel).join(', '),
      });
      state.fieldErrors = Object.fromEntries((err.data?.missing || []).map((f) => [f, t('recommend.fieldRequired')]));
      state.step = 3;
    } else if (err.message === 'invalid_range') {
      const f = err.data?.fields?.[0];
      state.error = f
        ? t('recommend.errRange', { field: fieldLabel(f.field), min: f.min, max: f.max })
        : errMessage('invalid_range', err.data || {});
      state.fieldErrors = Object.fromEntries(
        (err.data?.fields || []).map((x) => [x.field, t('recommend.errRange', { field: fieldLabel(x.field), min: x.min, max: x.max })])
      );
      state.step = 3;
    } else {
      state.error = errMessage(err.message, err.data || {});
    }
    render();
  }
}

async function submitFeedback(e) {
  e.preventDefault();
  if (!state.feedback.penilaian) {
    toast(t('recommend.ratingLabel') + ' *', 'error');
    return;
  }
  const comment = document.getElementById('feedback-comment')?.value || '';
  state.feedback.komentar = comment;
  try {
    await api('/feedback', {
      method: 'POST',
      body: {
        id_rekomendasi: state.result.id_rekomendasi,
        penilaian: state.feedback.penilaian,
        komentar: comment,
      },
    });
    state.feedback.saved = true;
    toast(t('recommend.feedbackSaved'), 'success');
    render();
  } catch (err) {
    toast(err.network ? t('common.networkError') : errMessage(err.message, err.data || {}), 'error');
  }
}

function refreshAutoEstimateDom() {
  if (state.method !== 'manual') return;
  const est = estimateMeasurements(state.category, state.input.tinggi, state.input.berat);
  for (const f of relevantMeasureFields()) {
    if (state.measureMode[f] !== 'auto') continue;
    const val = est && est[MEASURE_KEYS[f]] !== undefined ? est[MEASURE_KEYS[f]] : '';
    state.input[f] = val;
    const inputEl = document.getElementById(`f-${f}`);
    if (inputEl) {
      inputEl.value = val === '' ? '' : val;
      inputEl.placeholder = val === '' ? t('recommend.autoNeedHeight') : '';
    }
    const hintEl = document.querySelector(`[data-auto-hint="${f}"]`);
    if (hintEl) {
      hintEl.textContent =
        est && est[MEASURE_KEYS[f]] !== undefined
          ? t('recommend.autoEstimateHint', { value: est[MEASURE_KEYS[f]], size: est.size })
          : t('recommend.autoNeedHeight');
    }
    if (state.fieldErrors[f]) {
      delete state.fieldErrors[f];
      inputEl?.classList.remove('input-error');
      inputEl?.removeAttribute('aria-invalid');
      document.querySelector(`[data-error-for="${f}"]`)?.remove();
    }
  }
}

function bind() {
  const host = root();
  host.querySelectorAll('[data-method]').forEach((el) =>
    el.addEventListener('click', () => {
      state.method = el.getAttribute('data-method');
      state.error = '';
      state.fieldErrors = {};
      render();
    })
  );
  host.querySelectorAll('[data-category]').forEach((el) =>
    el.addEventListener('click', () => {
      state.category = el.getAttribute('data-category');
      state.error = '';
      state.fieldErrors = {};
      render();
    })
  );
  host.querySelectorAll('[data-input]').forEach((el) => {
    const evt = el.tagName === 'SELECT' ? 'change' : 'input';
    el.addEventListener(evt, () => {
      const name = el.getAttribute('data-input');
      state.input[name] = el.value;
      if (state.fieldErrors[name]) {
        delete state.fieldErrors[name];
        el.classList.remove('input-error');
        el.removeAttribute('aria-invalid');
        host.querySelector(`[data-error-for="${name}"]`)?.remove();
      }
      if (state.method === 'manual' && (name === 'tinggi' || name === 'berat')) {
        refreshAutoEstimateDom();
      }
      if (name === 'fit_preference') {
        const fitHintEl = document.getElementById('fit-hint');
        if (fitHintEl) {
          const fitKey = `recommend.fit${(el.value || 'regular').charAt(0).toUpperCase() + (el.value || 'regular').slice(1)}Hint`;
          fitHintEl.textContent = t(fitKey);
        }
      }
    });
  });
  host.querySelectorAll('[data-measure-mode]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const field = btn.getAttribute('data-measure-field');
      const mode = btn.getAttribute('data-measure-mode');
      state.measureMode[field] = mode;
      delete state.fieldErrors[field];
      state.error = '';
      if (mode === 'manual') {
        state.input[field] = '';
      } else if (mode === 'auto') {
        const est = estimateMeasurements(state.category, state.input.tinggi, state.input.berat);
        state.input[field] = est && est[MEASURE_KEYS[field]] !== undefined ? est[MEASURE_KEYS[field]] : '';
      }
      render();
      if (mode === 'manual') {
        const inputEl = document.getElementById(`f-${field}`);
        inputEl?.focus();
      }
    })
  );
  host.querySelectorAll('[data-shape]').forEach((el) =>
    el.addEventListener('click', () => {
      state.input.bentuk_tubuh = el.getAttribute('data-shape');
      delete state.fieldErrors.bentuk_tubuh;
      state.error = '';
      render();
    })
  );
  host.querySelectorAll('[data-color]').forEach((el) => {
    el.addEventListener('change', () => {
      state.color[el.getAttribute('data-color')] = el.value;
    });
  });
  const colorEnabled = host.querySelector('#color-enabled');
  colorEnabled?.addEventListener('change', () => {
    state.colorEnabled = colorEnabled.checked;
    render();
  });

  host.querySelectorAll('[data-action]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const action = btn.getAttribute('data-action');
      if (action === 'next') {
        state.error = '';
        if (state.step === 1) state.step = 2;
        else if (state.step === 2) {
          if (!state.category) return;
          state.step = 3;
        } else if (state.step === 3) {
          const v = validateData();
          if (!v.ok) {
            state.error = v.message;
            state.fieldErrors = v.fieldErrors || {};
            render();
            return;
          }
          state.fieldErrors = {};
          state.step = 4;
        }
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (action === 'back') {
        state.error = '';
        state.fieldErrors = {};
        state.step = Math.max(1, state.step - 1);
        render();
      } else if (action === 'fill-profile') {
        const body = state.savedProfile.body || {};
        for (const k of ['tinggi', 'berat', 'lingkar_dada', 'lingkar_pinggang', 'lingkar_pinggul']) {
          if (body[k] !== null && body[k] !== undefined) state.input[k] = body[k];
        }
        if (body.fit_preference) state.input.fit_preference = body.fit_preference;
        if (body.gender) state.input.gender = body.gender;
        if (body.bentuk_tubuh) state.input.bentuk_tubuh = body.bentuk_tubuh;
        state.fieldErrors = {};
        state.error = '';
        render();
      } else if (action === 'edit-data') {
        state.step = 3;
        state.chartOpen = false;
        state.error = '';
        state.fieldErrors = {};
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (action === 'change-category') {
        state.step = 2;
        state.result = null;
        state.chartOpen = false;
        state.error = '';
        state.fieldErrors = {};
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (action === 'predict') {
        const v = validateData();
        if (!v.ok) {
          state.error = v.message;
          state.fieldErrors = v.fieldErrors || {};
          state.step = 3;
          render();
          return;
        }
        state.fieldErrors = {};
        submitPrediction();
      } else if (action === 'reset') {
        state.step = 1;
        state.result = null;
        state.error = '';
        state.fieldErrors = {};
        for (const f of Object.keys(state.measureMode)) {
          if (state.measureMode[f] === 'auto') state.input[f] = '';
        }
        state.measureMode = {};
        state.chartOpen = false;
        state.feedback = { penilaian: 0, komentar: '', saved: false };
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    })
  );

  host.querySelector('#open-full-chart')?.addEventListener('click', () => {
    state.chartOpen = true;
    renderChartModal();
  });

  host.querySelector('#print-result')?.addEventListener('click', () => window.print());
  host.querySelector('#copy-result')?.addEventListener('click', async () => {
    const r = state.result;
    if (!r) return;
    const lines = [
      `FitFinder: ${t('recommend.resultTitle')}`,
      `${t('recommend.recommendedSize')}: ${r.ukuran} (${Math.round((r.confidence || 0) * 100)}%)`,
      `${t('recommend.alternatives')}: ${(r.alternatives || []).map((a) => `${a.size} ${Math.round(a.probability * 100)}%`).join(', ') || t('recommend.noAlternatives')}`,
      `${categoryLabel(r.category_slug)} | ${t(`method.${r.method}`)} | ${t(`fit.${r.fit_preference}`)}`,
    ];
    if (r.color?.colors?.length) {
      lines.push(
        `${t('recommend.colorResultTitle')}: ${r.color.colors
          .map((c) => (getLang() === 'en' ? c.nama_en : c.nama_id))
          .join(', ')}`
      );
    }
    lines.push(t('recommend.disclaimer'));
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      toast(t('recommend.copied'), 'success');
    } catch {
      toast(t('recommend.copyFailed'), 'error');
    }
  });

  const feedbackForm = host.querySelector('#feedback-form');
  feedbackForm?.addEventListener('submit', submitFeedback);
  const starWrap = host.querySelector('#rating-stars');
  starWrap?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-star]');
    if (!btn) return;
    state.feedback.penilaian = Number(btn.getAttribute('data-star'));
    starWrap.innerHTML = starsHtml(state.feedback.penilaian, { interactive: true });
  });
  const commentInput = host.querySelector('#feedback-comment');
  commentInput?.addEventListener('input', () => {
    state.feedback.komentar = commentInput.value;
  });
}

async function init() {
  await mountChrome('recommend');
  if (getUser()?.role === 'admin') {
    window.location.replace('/admin');
    return;
  }
  try {
    const metaPromise = api('/meta');
    const profilePromise = getUser() ? api('/profile') : Promise.resolve({ body_profile: null, color_profile: null });
    const [meta, profile] = await Promise.all([metaPromise, profilePromise]);
    state.meta = meta;
    const body = profile.body_profile;
    state.savedProfile.body = body || null;
    if (!getUser()) state.savedProfile.body = null;
    if (body) {
      for (const k of ['tinggi', 'berat', 'lingkar_dada', 'lingkar_pinggang', 'lingkar_pinggul']) {
        if (body[k] !== null && body[k] !== undefined) state.input[k] = body[k];
      }
      if (body.fit_preference) state.input.fit_preference = body.fit_preference;
      if (body.gender) state.input.gender = body.gender;
      if (body.bentuk_tubuh) state.input.bentuk_tubuh = body.bentuk_tubuh;
      if (body.metode_input === 'questionnaire' && state.input.gender && state.input.bentuk_tubuh) {
        // keep manual as default; user can choose either
      }
    }
    const cp = profile.color_profile;
    if (cp) {
      state.color = {
        warna_kulit: cp.warna_kulit || '',
        undertone: cp.undertone || '',
        preferensi: cp.preferensi || '',
      };
    }
    const params = new URLSearchParams(window.location.search);
    const cat = params.get('category');
    if (cat && meta.categories.some((c) => c.slug === cat && c.aktif)) {
      state.category = cat;
    }
  } catch (err) {
    state.error = err.network ? t('common.networkError') : t('common.error');
  }
  render();
  window.addEventListener('ff:langchange', render);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.chartOpen) closeChartModal();
  });
}

init();
