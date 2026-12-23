import { api } from './api.js';
import { t, errMessage, getLang } from './i18n.js';
import { mountChrome, getUser, toast, icon, esc, categoryLabel, formatDate, starsHtml } from './ui.js';

const TABS = [
  ['overview', 'admin.tabOverview'],
  ['categories', 'admin.tabCategories'],
  ['palettes', 'admin.tabPalettes'],
  ['knowledge', 'admin.tabKnowledge'],
  ['users', 'admin.tabUsers'],
  ['feedback', 'admin.tabFeedback'],
];

const state = {
  ready: false,
  denied: false,
  tab: 'overview',
  data: {
    overview: null,
    categories: null,
    palettes: null,
    knowledge: null,
    users: null,
    feedback: null,
  },
  editing: { palette: null, knowledge: null },
  filters: { paletteUndertone: '', palettePref: '' },
  matrixModel: '',
  busy: false,
};

const root = () => document.getElementById('admin-root');

function optLabel(o) {
  return getLang() === 'en' ? o.label_en || o.label_id : o.label_id || o.label_en;
}

function optionsHtml(list, value, placeholder) {
  let html = placeholder !== undefined ? `<option value="">${esc(placeholder)}</option>` : '';
  for (const o of list || []) {
    html += `<option value="${esc(o.value)}" ${o.value === value ? 'selected' : ''}>${esc(optLabel(o))}</option>`;
  }
  return html;
}

function adminErr(err) {
  if (err?.network) return t('common.networkError');
  if (err?.message === 'last_admin') return t('admin.errLastAdmin');
  if (err?.message === 'cannot_delete_self') return t('admin.errSelfDelete');
  if (err?.message === 'category_in_use') return t('admin.catInUse');
  if (err?.message === 'size_in_use') return t('admin.sizeInUse');
  return errMessage(err?.message || '', err?.data || {});
}

async function loadTab(tab) {
  try {
    if (tab === 'overview') state.data.overview = await api('/admin/stats');
    else if (tab === 'categories') state.data.categories = await api('/meta');
    else if (tab === 'palettes') state.data.palettes = await api('/admin/color-palettes');
    else if (tab === 'knowledge') state.data.knowledge = await api('/admin/knowledge');
    else if (tab === 'users') state.data.users = await api('/admin/users');
    else if (tab === 'feedback') state.data.feedback = await api('/admin/feedback');
  } catch (err) {
    toast(adminErr(err), 'error');
  }
}

function renderTabs() {
  return `<div class="tabs" role="tablist">${TABS.map(
    ([key, label]) => `<button type="button" class="tab-btn ${state.tab === key ? 'active' : ''}" data-tab="${key}">${t(label)}</button>`
  ).join('')}</div>`;
}

// ------------------------------------------------------------ overview

function renderOverview() {
  const d = state.data.overview;
  if (!d) return `<div class="loading-block"><span class="spinner"></span></div>`;
  const s = d.stats;
  const cards = [
    ['admin.statUsers', s.users],
    ['admin.statCustomers', s.customers],
    ['admin.statAdmins', s.admins],
    ['admin.statRecs', s.recommendations],
    ['admin.statFeedback', s.feedback_count],
    ['admin.statAvgRating', s.avg_rating ? Number(s.avg_rating).toFixed(2) : '0'],
    ['admin.statCategories', s.categories],
    ['admin.statKb', s.kb_entries],
    ['admin.statChats', s.chat_sessions],
  ];
  const model = d.model;
  const keyFor = (method, category) =>
    method === 'questionnaire' ? 'questionnaire' : ['atasan', 'sweater', 'jaket'].includes(category) ? 'top_manual' : 'bottom_manual';
  const variantSuffix = (mk) => {
    if (mk === 'bottom_waist') return ` (${t('admin.modelWaistOnly')})`;
    if (mk === 'bottom_hip') return ` (${t('admin.modelHipOnly')})`;
    return '';
  };
  const modelMethodLabel = (m) => `${t(`method.${m.method}`)}${variantSuffix(m.model_key)}`;
  const metricRows = (model.summary?.models || [])
    .map((m) => {
      const mk = m.model_key || keyFor(m.method, m.category);
      const valAcc = model.models?.[mk]?.[m.category]?.metrics?.validation_accuracy;
      return `<tr>
        <td>${esc(modelMethodLabel(m))}</td>
        <td>${esc(categoryLabel(m.category))}</td>
        <td>${m.accuracy}</td>
        <td>${m.macro_f1}</td>
        <td>${m.baseline_accuracy}</td>
        <td>${valAcc !== undefined ? valAcc : ''}</td>
      </tr>`;
    })
    .join('');
  return `
    <div class="stat-grid">
      ${cards
        .map(
          ([k, v]) => `<div class="stat-card"><div class="k">${t(k)}</div><div class="v">${esc(String(v ?? '0'))}</div></div>`
        )
        .join('')}
    </div>

    <div class="card card-pad admin-block">
      <div class="section-title-row"><h2>${t('admin.perCategory')}</h2></div>
      ${(() => {
        const rows = d.per_category || [];
        const max = Math.max(1, ...rows.map((r) => r.total));
        if (!rows.some((r) => r.total > 0)) return `<p class="hint">${t('admin.noChartData')}</p>`;
        return `<div class="bar-list">
          ${rows
            .map(
              (c) => `<div class="bar-item">
                <span>${esc(categoryLabel(c.slug))}</span>
                <span class="track"><i style="width:${Math.max(3, Math.round((c.total / max) * 100))}%"></i></span>
                <span class="val">${c.total}</span>
              </div>`
            )
            .join('')}
        </div>
        <p class="hint" style="margin-top:10px">${rows
          .map((c) => `${categoryLabel(c.slug)}: ${t('recommend.confidence')} ${c.avg_confidence ?? '0'}`)
          .join(' · ')}</p>`;
      })()}
    </div>

    <div class="card card-pad admin-block">
      <div class="section-title-row"><h2>${t('admin.modelTitle')}</h2><span class="badge badge-dark">v${esc(model.version)}</span></div>
      <div class="spec-list" style="border-top:0;margin-top:0">
        <div><span>${t('admin.modelAlgorithm')}</span><span>${esc(model.algorithm)}</span></div>
        <div><span>${t('admin.modelTrainedAt')}</span><span>${esc(formatDate(model.trained_at))}</span></div>
        <div><span>${t('admin.modelOverallAcc')}</span><span>${model.summary?.overall_accuracy}</span></div>
        <div><span>${t('admin.modelOverallF1')}</span><span>${model.summary?.overall_macro_f1}</span></div>
        <div><span>${t('admin.modelHyper')}</span><span>${esc(JSON.stringify(model.hyperparameters))}</span></div>
        <div><span>${t('admin.modelDataset')}</span><span style="max-width:420px;text-align:right">${esc(model.dataset_source)}</span></div>
      </div>
      <h3 style="font-size:15px;margin:18px 0 10px">${t('admin.modelMetrics')}</h3>
      <div class="table-wrap">
        <table class="table">
          <thead><tr>
            <th>${t('admin.colMethod')}</th><th>${t('admin.colCategory')}</th><th>${t('admin.colAcc')}</th>
            <th>${t('admin.colMacroF1')}</th><th>${t('admin.colBaseline')}</th><th>${t('admin.colValAcc')}</th>
          </tr></thead>
          <tbody>${metricRows}</tbody>
        </table>
      </div>
      <p class="hint" style="margin-top:10px">${esc(model.summary?.random_forest_vs_baseline || '')}</p>
      ${(() => {
        const list = model.summary?.models || [];
        if (!list.length) return '';
        const firstKey = list[0].model_key || keyFor(list[0].method, list[0].category);
        const selected = state.matrixModel || `${firstKey}|${list[0].category}`;
        const [mk, sc] = selected.split('|');
        const cm = model.models?.[mk]?.[sc]?.metrics?.confusion_matrix;
        const body = cm
          ? `<div class="table-wrap" style="margin-top:10px">
              <table class="table matrix-table">
                <thead><tr><th>${t('admin.colCategory')} \\ ${t('recommend.recommendedSize')}</th>${cm.labels.map((l) => `<th>${esc(l)}</th>`).join('')}</tr></thead>
                <tbody>
                  ${cm.matrix
                    .map(
                      (row, i) =>
                        `<tr><td><strong>${esc(cm.labels[i])}</strong></td>${row
                          .map((v, j) => `<td class="${i === j ? 'diag' : ''}">${v}</td>`)
                          .join('')}</tr>`
                    )
                    .join('')}
                </tbody>
              </table>
            </div>`
          : '';
        return `
          <div style="margin-top:22px;border-top:1px solid var(--line);padding-top:16px">
            <div class="section-title-row" style="margin-bottom:8px">
              <h3 style="font-size:15px;margin:0">${t('admin.confusionTitle')}</h3>
              <select class="select" id="matrix-model" style="max-width:260px" aria-label="${esc(t('admin.confusionSelect'))}">
                ${list
                  .map((m) => {
                    const val = `${m.model_key || keyFor(m.method, m.category)}|${m.category}`;
                    return `<option value="${val}" ${val === selected ? 'selected' : ''}>${esc(modelMethodLabel(m))} · ${esc(categoryLabel(m.category))}</option>`;
                  })
                  .join('')}
              </select>
            </div>
            ${body}
          </div>`;
      })()}
    </div>

    <div class="card card-pad admin-block">
      <h2 class="card-title" style="margin-bottom:12px">${t('admin.ratingDist')}</h2>
      ${(() => {
        const dist = d.rating_dist || [];
        if (!dist.length) return `<p class="hint">${t('admin.noChartData')}</p>`;
        const map = new Map(dist.map((x) => [x.penilaian, x.n]));
        const max = Math.max(1, ...dist.map((x) => x.n));
        return `<div class="bar-list">
          ${[5, 4, 3, 2, 1]
            .map((star) => {
              const n = map.get(star) || 0;
              return `<div class="bar-item">
                <span>${star} ★</span>
                <span class="track"><i style="width:${Math.max(n ? 3 : 0, Math.round((n / max) * 100))}%"></i></span>
                <span class="val">${n}</span>
              </div>`;
            })
            .join('')}
        </div>`;
      })()}
    </div>

    <div class="two-col">
      <div class="card card-pad">
        <h2 class="card-title" style="margin-bottom:12px">${t('admin.recentFeedback')}</h2>
        ${
          (d.recent_feedback || []).length
            ? `<div class="stack" style="gap:10px">${d.recent_feedback
                .map(
                  (f) => `<div style="border-bottom:1px solid var(--line);padding-bottom:10px">
                    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                      ${starsHtml(f.penilaian, { small: true })}
                      <strong style="font-size:13.5px">${esc(f.nama)}</strong>
                      <span class="badge">${esc(categoryLabel(f.category_slug))} ${esc(f.ukuran || '')}</span>
                      <span class="hint">${esc(formatDate(f.tanggal))}</span>
                    </div>
                    ${f.komentar ? `<p style="font-size:13.5px;margin-top:6px;color:var(--ink-soft)">“${esc(f.komentar)}”</p>` : ''}
                  </div>`
                )
                .join('')}</div>`
            : `<p class="hint">${t('admin.noData')}</p>`
        }
      </div>
      <div class="card card-pad">
        <h2 class="card-title" style="margin-bottom:12px">${t('admin.recentAudit')}</h2>
        ${
          (d.recent_audit || []).length
            ? `<div class="stack" style="gap:8px">${d.recent_audit
                .map(
                  (a) => `<div style="display:flex;justify-content:space-between;gap:10px;font-size:13px;border-bottom:1px solid var(--line);padding-bottom:8px">
                    <span><strong>${esc(a.aksi)}</strong>${a.detail ? ` · ${esc(a.detail)}` : ''}<br><span class="hint">${esc(a.nama || a.email || 'system')}</span></span>
                    <span class="hint" style="white-space:nowrap">${esc(formatDate(a.tanggal))}</span>
                  </div>`
                )
                .join('')}</div>`
            : `<p class="hint">${t('admin.noData')}</p>`
        }
      </div>
    </div>`;
}

// ------------------------------------------------------------ categories

function renderCategories() {
  const cats = state.data.categories?.categories || [];
  const sizes = state.data.categories?.options?.sizes || [];
  return `
    <div class="alert alert-info admin-block">${icon('sparkles')}<span>${t('admin.catNote')}</span></div>
    <div class="card card-pad admin-block">
      <h2 class="card-title" style="margin-bottom:12px">${t('admin.addCategory')}</h2>
      <form id="add-category-form">
        <div class="form-grid form-grid-3">
          <div class="field"><label class="label">${t('admin.catSlug')}</label><input class="input" name="slug" required placeholder="outerwear"></div>
          <div class="field"><label class="label">${t('admin.catName')}</label><input class="input" name="nama_kategori" required></div>
          <div class="field"><label class="label">${t('admin.catActive')}</label><span class="badge badge-green" style="align-self:flex-start">${t('admin.catActive')}</span></div>
          <div class="field"><label class="label">${t('admin.catDescId')}</label><input class="input" name="deskripsi_id"></div>
          <div class="field"><label class="label">${t('admin.catDescEn')}</label><input class="input" name="deskripsi_en"></div>
        </div>
        <button class="btn btn-primary btn-sm" type="submit">${icon('plus')} ${t('admin.addCategory')}</button>
      </form>
    </div>
    ${cats
      .map((cat) => {
        const charts = cat.size_charts || [];
        const keys = [];
        for (const row of charts) for (const k of Object.keys(row.detail_ukuran || {})) if (!keys.includes(k)) keys.push(k);
        const remaining = sizes.filter((s) => !charts.some((c) => c.ukuran === s));
        return `
        <div class="card card-pad admin-block">
          <div class="section-title-row">
            <h2>${esc(categoryLabel(cat.slug))} <span class="badge">${esc(cat.slug)}</span> <span class="badge ${cat.aktif ? 'badge-green' : ''}">${cat.aktif ? t('admin.catActive') : t('admin.catInactive')}</span></h2>
          </div>
          <form data-category-form="${cat.id_kategori}" class="form-grid form-grid-3" style="align-items:end">
            <div class="field"><label class="label">${t('admin.catName')}</label><input class="input" name="nama_kategori" value="${esc(cat.nama_kategori)}"></div>
            <div class="field"><label class="label">${t('admin.catDescId')}</label><input class="input" name="deskripsi_id" value="${esc(cat.deskripsi_id || '')}"></div>
            <div class="field"><label class="label">${t('admin.catDescEn')}</label><input class="input" name="deskripsi_en" value="${esc(cat.deskripsi_en || '')}"></div>
            <div class="field" style="flex-direction:row;align-items:center;gap:8px">
              <input type="checkbox" name="aktif" ${cat.aktif ? 'checked' : ''} style="width:17px;height:17px;accent-color:var(--red)">
              <span class="label">${t('admin.catActive')}</span>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn btn-dark btn-sm" type="submit">${t('common.save')}</button>
              <button class="btn btn-danger btn-sm" type="button" data-delete-category="${cat.id_kategori}">${t('admin.catDelete')}</button>
            </div>
          </form>
          <h3 style="font-size:15px;margin:20px 0 10px">${t('admin.sizeChartTitle')}</h3>
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Size</th>${keys.map((k) => `<th>${esc(k)}</th>`).join('')}<th>${t('common.actions')}</th></tr></thead>
              <tbody>
                ${charts
                  .map(
                    (row) => `
                  <tr data-chart-row="${row.id_size}">
                    <td><strong>${esc(row.ukuran)}</strong></td>
                    ${keys
                      .map(
                        (k) => `<td><input class="input" type="number" step="0.1" style="width:90px" data-chart-key="${esc(k)}" value="${esc(row.detail_ukuran?.[k] ?? '')}"></td>`
                      )
                      .join('')}
                    <td style="white-space:nowrap">
                      <button class="btn btn-outline btn-sm" type="button" data-save-chart="${row.id_size}">${t('admin.saveChart')}</button>
                      <button class="icon-btn" type="button" data-delete-chart="${row.id_size}" title="${t('common.delete')}">${icon('trash')}</button>
                    </td>
                  </tr>`
                  )
                  .join('') || `<tr><td colspan="${keys.length + 2}" class="hint">${t('admin.noData')}</td></tr>`}
              </tbody>
            </table>
          </div>
          <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;align-items:center" data-add-size-wrap="${cat.id_kategori}">
            <select class="select" style="max-width:140px" data-add-size-select>
              ${remaining.map((s) => `<option value="${s}">${s}</option>`).join('') || `<option value="">${esc(t('recommend.selectPlaceholder'))}</option>`}
            </select>
            <button class="btn btn-outline btn-sm" type="button" data-add-size="${cat.id_kategori}" ${remaining.length ? '' : 'disabled'}>${icon('plus')} ${t('common.add')} size</button>
          </div>
        </div>`;
      })
      .join('')}`;
}

// ------------------------------------------------------------ palettes

function renderPalettes() {
  const all = state.data.palettes?.palettes || [];
  const opts = state.data.categories?.options || {};
  const undertones = opts.undertones || [
    { value: 'hangat', label_id: 'Hangat', label_en: 'Warm' },
    { value: 'dingin', label_id: 'Dingin', label_en: 'Cool' },
    { value: 'netral', label_id: 'Netral', label_en: 'Neutral' },
    { value: 'zaitun', label_id: 'Zaitun', label_en: 'Olive' },
  ];
  const prefs = opts.preferences || [
    { value: 'netral' }, { value: 'berani' }, { value: 'lembut' }, { value: 'monokrom' }, { value: 'bumi' },
  ];
  const filtered = all.filter(
    (p) =>
      (!state.filters.paletteUndertone || p.undertone === state.filters.paletteUndertone) &&
      (!state.filters.palettePref || p.preferensi === state.filters.palettePref)
  );
  const ed = state.editing.palette;
  const edRow = ed ? all.find((p) => p.id_palette === ed) : null;
  return `
    <div class="card card-pad admin-block">
      <div class="section-title-row">
        <div>
          <h2 class="card-title">${edRow ? t('admin.paletteSaveEdit') : t('admin.paletteAdd')}</h2>
          <p class="card-sub">${t('admin.paletteDesc')}</p>
        </div>
        ${edRow ? `<button class="btn btn-ghost btn-sm" type="button" id="cancel-palette-edit">${t('common.cancel')}</button>` : ''}
      </div>
      <form id="palette-form">
        <div class="form-grid form-grid-3">
          <div class="field"><label class="label">${t('recommend.fieldUndertone')}</label>
            <select class="select" id="pal-undertone" name="undertone">${optionsHtml(undertones, edRow?.undertone || 'hangat')}</select></div>
          <div class="field"><label class="label">${t('recommend.fieldPref')}</label>
            <select class="select" id="pal-preferensi" name="preferensi">${(prefs || []).map((p) => `<option value="${p.value}" ${(edRow?.preferensi || 'netral') === p.value ? 'selected' : ''}>${esc(t(`pref.${p.value}`))}</option>`).join('')}</select></div>
          <div class="field"><label class="label">${t('admin.paletteOrder')}</label><input class="input" type="number" id="pal-urutan" name="urutan" value="${edRow?.urutan ?? 1}" min="1"></div>
          <div class="field"><label class="label">${t('admin.paletteName')}</label><input class="input" id="pal-nama-id" name="nama_id" value="${esc(edRow?.nama_id || '')}" required></div>
          <div class="field"><label class="label">${t('admin.paletteNameEn')}</label><input class="input" id="pal-nama-en" name="nama_en" value="${esc(edRow?.nama_en || '')}"></div>
          <div class="field"><label class="label">${t('admin.paletteHex')}</label>
            <div style="display:flex;gap:8px">
              <input class="input" id="pal-hex" name="hex" value="${esc(edRow?.hex || '#E60012')}" placeholder="#RRGGBB">
              <input type="color" id="pal-hex-color" value="${esc(edRow?.hex || '#E60012')}" style="width:44px;height:42px;border:1px solid var(--line-strong);border-radius:4px;background:#fff;padding:2px;cursor:pointer">
            </div>
          </div>
          <div class="field"><label class="label">${t('recommend.colorNoteLabel')} (ID)</label><input class="input" id="pal-catatan-id" value="${esc(edRow?.catatan_id || '')}"></div>
          <div class="field"><label class="label">${t('recommend.colorNoteLabel')} (EN)</label><input class="input" id="pal-catatan-en" value="${esc(edRow?.catatan_en || '')}"></div>
        </div>
        <button class="btn btn-primary btn-sm" type="submit">${edRow ? t('admin.paletteSaveEdit') : t('admin.paletteAdd')}</button>
      </form>
    </div>
    <div class="section-title-row">
      <h2>${t('admin.tabPalettes')}</h2>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <select class="select" style="max-width:170px" id="filter-undertone">
          <option value="">${t('recommend.fieldUndertone')}: all</option>
          ${optionsHtml(undertones, state.filters.paletteUndertone)}
        </select>
        <select class="select" style="max-width:170px" id="filter-pref">
          <option value="">${t('recommend.fieldPref')}: all</option>
          ${(prefs || []).map((p) => `<option value="${p.value}" ${state.filters.palettePref === p.value ? 'selected' : ''}>${esc(t(`pref.${p.value}`))}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="table-wrap">
      <table class="table">
        <thead><tr><th>${t('admin.paletteHex')}</th><th>${t('recommend.fieldUndertone')}</th><th>${t('recommend.fieldPref')}</th><th>${t('admin.paletteName')}</th><th>${t('admin.paletteOrder')}</th><th>${t('common.actions')}</th></tr></thead>
        <tbody>
          ${filtered
            .map(
              (p) => `<tr>
                <td><span class="swatch-dot" style="background:${esc(p.hex)}"></span> <code>${esc(p.hex)}</code></td>
                <td>${esc(p.undertone)}</td>
                <td>${esc(p.preferensi)}</td>
                <td>${esc(p.nama_id)} / ${esc(p.nama_en)}</td>
                <td>${p.urutan}</td>
                <td style="white-space:nowrap">
                  <button class="btn btn-outline btn-sm" type="button" data-edit-palette="${p.id_palette}">${t('common.edit')}</button>
                  <button class="icon-btn" type="button" data-delete-palette="${p.id_palette}" title="${t('common.delete')}">${icon('trash')}</button>
                </td>
              </tr>`
            )
            .join('') || `<tr><td colspan="6" class="hint">${t('admin.noData')}</td></tr>`}
        </tbody>
      </table>
    </div>`;
}

// ------------------------------------------------------------ knowledge

function renderKnowledge() {
  const entries = state.data.knowledge?.entries || [];
  const edId = state.editing.knowledge;
  const ed = edId ? entries.find((e) => e.id_kb === edId) : null;
  return `
    <div class="card card-pad admin-block">
      <div class="section-title-row">
        <div>
          <h2 class="card-title">${ed ? t('admin.kbSave') : t('admin.kbAdd')}</h2>
          <p class="card-sub">${t('admin.kbDesc')}</p>
        </div>
        ${ed ? `<button class="btn btn-ghost btn-sm" type="button" id="cancel-kb-edit">${t('common.cancel')}</button>` : ''}
      </div>
      <form id="kb-form">
        <div class="form-grid form-grid-3">
          <div class="field"><label class="label">${t('admin.kbCat')}</label>
            <select class="select" id="kb-kategori">${['umum', 'cara_ukur', 'fit', 'warna', 'metode', 'privasi', 'akun', 'produk', 'tabel_ukuran'].map((k) => `<option value="${k}" ${(ed?.kategori || 'umum') === k ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
          <div class="field"><label class="label">${t('admin.kbKeywords')}</label><input class="input" id="kb-keywords" value="${esc(ed?.keywords || '')}"></div>
          <div class="field"><label class="label">${t('admin.kbJudulId')}</label><input class="input" id="kb-judul-id" value="${esc(ed?.judul_id || '')}" required></div>
          <div class="field"><label class="label">${t('admin.kbJudulEn')}</label><input class="input" id="kb-judul-en" value="${esc(ed?.judul_en || '')}"></div>
        </div>
        <div class="form-grid">
          <div class="field"><label class="label">${t('admin.kbKontenId')}</label><textarea class="textarea" id="kb-konten-id" required>${esc(ed?.konten_id || '')}</textarea></div>
          <div class="field"><label class="label">${t('admin.kbKontenEn')}</label><textarea class="textarea" id="kb-konten-en">${esc(ed?.konten_en || '')}</textarea></div>
        </div>
        <button class="btn btn-primary btn-sm" type="submit">${ed ? t('admin.kbSave') : t('admin.kbAdd')}</button>
      </form>
    </div>
    <div class="table-wrap">
      <table class="table">
        <thead><tr><th>ID</th><th>${t('admin.kbCat')}</th><th>${t('admin.kbJudulId')}</th><th>${t('admin.kbKeywords')}</th><th>${t('common.actions')}</th></tr></thead>
        <tbody>
          ${entries
            .map(
              (e) => `<tr>
                <td>${e.id_kb}</td>
                <td><span class="badge">${esc(e.kategori)}</span></td>
                <td><strong>${esc(e.judul_id)}</strong><br><span class="hint">${esc(e.judul_en)}</span></td>
                <td><span class="hint">${esc(e.keywords || '')}</span></td>
                <td style="white-space:nowrap">
                  <button class="btn btn-outline btn-sm" type="button" data-edit-kb="${e.id_kb}">${t('common.edit')}</button>
                  <button class="icon-btn" type="button" data-delete-kb="${e.id_kb}" title="${t('common.delete')}">${icon('trash')}</button>
                </td>
              </tr>`
            )
            .join('') || `<tr><td colspan="5" class="hint">${t('admin.noData')}</td></tr>`}
        </tbody>
      </table>
    </div>`;
}

// ------------------------------------------------------------ users

function renderUsers() {
  const users = state.data.users?.users || [];
  return `
    <div class="table-wrap">
      <table class="table">
        <thead><tr>
          <th>${t('admin.usersName')}</th><th>${t('admin.usersEmail')}</th><th>${t('admin.usersRole')}</th>
          <th>${t('admin.usersJoined')}</th><th>${t('admin.usersRecs')}</th><th>${t('common.actions')}</th>
        </tr></thead>
        <tbody>
          ${users
            .map(
              (u) => `<tr>
                <td><strong>${esc(u.nama)}</strong></td>
                <td>${esc(u.email)}</td>
                <td>
                  <select class="select" data-user-role="${u.id_user}" style="max-width:130px">
                    <option value="customer" ${u.role === 'customer' ? 'selected' : ''}>${t('admin.roleCustomer')}</option>
                    <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>${t('admin.roleAdmin')}</option>
                  </select>
                </td>
                <td>${esc(formatDate(u.created_at))}</td>
                <td>${u.total_rekomendasi}</td>
                <td><button class="icon-btn" type="button" data-delete-user="${u.id_user}" title="${t('common.delete')}">${icon('trash')}</button></td>
              </tr>`
            )
            .join('') || `<tr><td colspan="6" class="hint">${t('admin.noData')}</td></tr>`}
        </tbody>
      </table>
    </div>`;
}

// ------------------------------------------------------------ feedback

function renderFeedback() {
  const rows = state.data.feedback?.feedback || [];
  return `
    <div class="section-title-row">
      <h2>${t('admin.feedbackTitle')}</h2>
      <button class="btn btn-outline btn-sm" type="button" id="export-feedback-csv" ${rows.length ? '' : 'disabled'}>${icon('download')} ${t('admin.exportCsv')}</button>
    </div>
    <div class="table-wrap">
      <table class="table">
        <thead><tr>
          <th>${t('admin.fbUser')}</th><th>${t('admin.fbCategory')}</th><th>${t('admin.fbSize')}</th>
          <th>${t('admin.fbRating')}</th><th>${t('admin.fbComment')}</th><th>${t('admin.fbDate')}</th><th>${t('common.actions')}</th>
        </tr></thead>
        <tbody>
          ${rows
            .map(
              (f) => `<tr>
                <td><strong>${esc(f.nama)}</strong><br><span class="hint">${esc(f.email)}</span></td>
                <td>${esc(categoryLabel(f.category_slug))}</td>
                <td>${esc(f.ukuran || '')}</td>
                <td>${starsHtml(f.penilaian, { small: true })}</td>
                <td style="max-width:260px">${esc(f.komentar || '')}</td>
                <td>${esc(formatDate(f.tanggal))}</td>
                <td><button class="icon-btn" type="button" data-delete-feedback="${f.id_feedback}" title="${t('common.delete')}">${icon('trash')}</button></td>
              </tr>`
            )
            .join('') || `<tr><td colspan="7" class="hint">${t('admin.noData')}</td></tr>`}
        </tbody>
      </table>
    </div>`;
}

function renderTabContent() {
  if (state.tab === 'overview') return renderOverview();
  if (state.tab === 'categories') return renderCategories();
  if (state.tab === 'palettes') return renderPalettes();
  if (state.tab === 'knowledge') return renderKnowledge();
  if (state.tab === 'users') return renderUsers();
  if (state.tab === 'feedback') return renderFeedback();
  return '';
}

function render() {
  const host = root();
  if (!host) return;
  if (state.denied) {
    host.innerHTML = `
      <div class="empty-state" style="max-width:520px;margin:0 auto">
        <h3>${t('admin.deniedTitle')}</h3>
        <p>${t('admin.deniedDesc')}</p>
        <a class="btn btn-primary" href="/">${t('nav.home')}</a>
      </div>`;
    return;
  }
  if (!state.ready) {
    host.innerHTML = `<div class="loading-block"><span class="spinner"></span><br>${t('common.loading')}</div>`;
    return;
  }
  host.innerHTML = renderTabs() + renderTabContent();
}

// ------------------------------------------------------------ events

async function refresh(tab = state.tab) {
  await loadTab(tab);
  render();
}

async function onRootClick(e) {
  const tabBtn = e.target.closest('[data-tab]');
  if (tabBtn) {
    state.tab = tabBtn.getAttribute('data-tab');
    state.editing = { palette: null, knowledge: null };
    render();
    if (!state.data[state.tab]) await loadTab(state.tab);
    render();
    return;
  }
  if (e.target.closest('#cancel-palette-edit')) {
    state.editing.palette = null;
    render();
    return;
  }
  if (e.target.closest('#cancel-kb-edit')) {
    state.editing.knowledge = null;
    render();
    return;
  }
  const delCat = e.target.closest('[data-delete-category]');
  if (delCat) {
    if (!window.confirm(t('admin.catDeleteConfirm'))) return;
    try {
      await api(`/admin/categories/${delCat.getAttribute('data-delete-category')}`, { method: 'DELETE' });
      toast(t('admin.deleted'), 'success');
      await refresh('categories');
    } catch (err) {
      toast(adminErr(err), 'error');
    }
    return;
  }
  const saveChart = e.target.closest('[data-save-chart]');
  if (saveChart) {
    const row = saveChart.closest('[data-chart-row]');
    const detail = {};
    row.querySelectorAll('[data-chart-key]').forEach((inp) => {
      const v = inp.value.trim();
      if (v !== '') detail[inp.getAttribute('data-chart-key')] = Number(v);
    });
    try {
      await api(`/admin/size-charts/${saveChart.getAttribute('data-save-chart')}`, { method: 'PUT', body: { detail_ukuran: detail } });
      toast(t('admin.saved'), 'success');
    } catch (err) {
      toast(adminErr(err), 'error');
    }
    return;
  }
  const delChart = e.target.closest('[data-delete-chart]');
  if (delChart) {
    if (!window.confirm(t('common.confirmDelete'))) return;
    try {
      await api(`/admin/size-charts/${delChart.getAttribute('data-delete-chart')}`, { method: 'DELETE' });
      toast(t('admin.deleted'), 'success');
      await refresh('categories');
    } catch (err) {
      toast(adminErr(err), 'error');
    }
    return;
  }
  const addSize = e.target.closest('[data-add-size]');
  if (addSize) {
    const wrap = addSize.closest('[data-add-size-wrap]');
    const ukuran = wrap.querySelector('[data-add-size-select]').value;
    if (!ukuran) return;
    try {
      await api('/admin/size-charts', {
        method: 'POST',
        body: { id_kategori: Number(addSize.getAttribute('data-add-size')), ukuran, detail_ukuran: {} },
      });
      toast(t('admin.saved'), 'success');
      await refresh('categories');
    } catch (err) {
      toast(adminErr(err), 'error');
    }
    return;
  }
  const editPal = e.target.closest('[data-edit-palette]');
  if (editPal) {
    state.editing.palette = Number(editPal.getAttribute('data-edit-palette'));
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  const delPal = e.target.closest('[data-delete-palette]');
  if (delPal) {
    if (!window.confirm(t('admin.paletteDeleteConfirm'))) return;
    try {
      await api(`/admin/color-palettes/${delPal.getAttribute('data-delete-palette')}`, { method: 'DELETE' });
      toast(t('admin.deleted'), 'success');
      await refresh('palettes');
    } catch (err) {
      toast(adminErr(err), 'error');
    }
    return;
  }
  const editKb = e.target.closest('[data-edit-kb]');
  if (editKb) {
    state.editing.knowledge = Number(editKb.getAttribute('data-edit-kb'));
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  const delKb = e.target.closest('[data-delete-kb]');
  if (delKb) {
    if (!window.confirm(t('admin.kbDeleteConfirm'))) return;
    try {
      await api(`/admin/knowledge/${delKb.getAttribute('data-delete-kb')}`, { method: 'DELETE' });
      toast(t('admin.deleted'), 'success');
      await refresh('knowledge');
    } catch (err) {
      toast(adminErr(err), 'error');
    }
    return;
  }
  const delUser = e.target.closest('[data-delete-user]');
  if (delUser) {
    if (!window.confirm(t('admin.usersDeleteConfirm'))) return;
    try {
      await api(`/admin/users/${delUser.getAttribute('data-delete-user')}`, { method: 'DELETE' });
      toast(t('admin.deleted'), 'success');
      await refresh('users');
    } catch (err) {
      toast(adminErr(err), 'error');
    }
    return;
  }
  const delFb = e.target.closest('[data-delete-feedback]');
  if (delFb) {
    if (!window.confirm(t('admin.fbDeleteConfirm'))) return;
    try {
      await api(`/admin/feedback/${delFb.getAttribute('data-delete-feedback')}`, { method: 'DELETE' });
      toast(t('admin.deleted'), 'success');
      await refresh('feedback');
    } catch (err) {
      toast(adminErr(err), 'error');
    }
    return;
  }
  if (e.target.closest('#export-feedback-csv')) {
    const rows = state.data.feedback?.feedback || [];
    if (!rows.length) {
      toast(t('admin.feedbackCsvEmpty'), 'info');
      return;
    }
    const csvCell = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
    const header = ['id_feedback', 'tanggal', 'nama', 'email', 'kategori', 'ukuran', 'penilaian', 'komentar'];
    const lines = [header.join(',')];
    for (const f of rows) {
      lines.push(
        [f.id_feedback, f.tanggal, f.nama, f.email, f.category_slug, f.ukuran, f.penilaian, f.komentar || '']
          .map(csvCell)
          .join(',')
      );
    }
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fitfinder-feedback.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
}

async function onRootSubmit(e) {
  const form = e.target;
  if (!(form instanceof HTMLFormElement)) return;
  e.preventDefault();

  if (form.id === 'add-category-form') {
    const data = Object.fromEntries(new FormData(form));
    try {
      await api('/admin/categories', { method: 'POST', body: data });
      toast(t('admin.saved'), 'success');
      await refresh('categories');
    } catch (err) {
      toast(adminErr(err), 'error');
    }
    return;
  }

  if (form.hasAttribute('data-category-form')) {
    const id = form.getAttribute('data-category-form');
    const fd = new FormData(form);
    try {
      await api(`/admin/categories/${id}`, {
        method: 'PUT',
        body: {
          nama_kategori: fd.get('nama_kategori'),
          deskripsi_id: fd.get('deskripsi_id'),
          deskripsi_en: fd.get('deskripsi_en'),
          aktif: fd.get('aktif') ? 1 : 0,
        },
      });
      toast(t('admin.saved'), 'success');
      await refresh('categories');
    } catch (err) {
      toast(adminErr(err), 'error');
    }
    return;
  }

  if (form.id === 'palette-form') {
    const payload = {
      undertone: document.getElementById('pal-undertone').value,
      preferensi: document.getElementById('pal-preferensi').value,
      nama_id: document.getElementById('pal-nama-id').value.trim(),
      nama_en: document.getElementById('pal-nama-en').value.trim(),
      hex: document.getElementById('pal-hex').value.trim(),
      urutan: Number(document.getElementById('pal-urutan').value) || 1,
      catatan_id: document.getElementById('pal-catatan-id').value.trim(),
      catatan_en: document.getElementById('pal-catatan-en').value.trim(),
    };
    try {
      if (state.editing.palette) {
        await api(`/admin/color-palettes/${state.editing.palette}`, { method: 'PUT', body: payload });
        state.editing.palette = null;
      } else {
        await api('/admin/color-palettes', { method: 'POST', body: payload });
      }
      toast(t('admin.saved'), 'success');
      await refresh('palettes');
    } catch (err) {
      toast(adminErr(err), 'error');
    }
    return;
  }

  if (form.id === 'kb-form') {
    const payload = {
      kategori: document.getElementById('kb-kategori').value,
      judul_id: document.getElementById('kb-judul-id').value.trim(),
      judul_en: document.getElementById('kb-judul-en').value.trim(),
      konten_id: document.getElementById('kb-konten-id').value.trim(),
      konten_en: document.getElementById('kb-konten-en').value.trim(),
      keywords: document.getElementById('kb-keywords').value.trim(),
    };
    try {
      if (state.editing.knowledge) {
        await api(`/admin/knowledge/${state.editing.knowledge}`, { method: 'PUT', body: payload });
        state.editing.knowledge = null;
      } else {
        await api('/admin/knowledge', { method: 'POST', body: payload });
      }
      toast(t('admin.saved'), 'success');
      await refresh('knowledge');
    } catch (err) {
      toast(adminErr(err), 'error');
    }
  }
}

async function onRootChange(e) {
  const roleSel = e.target.closest('[data-user-role]');
  if (roleSel) {
    try {
      await api(`/admin/users/${roleSel.getAttribute('data-user-role')}/role`, { method: 'PUT', body: { role: roleSel.value } });
      toast(t('admin.saved'), 'success');
      await refresh('users');
    } catch (err) {
      toast(adminErr(err), 'error');
      await refresh('users');
    }
    return;
  }
  if (e.target.id === 'filter-undertone') {
    state.filters.paletteUndertone = e.target.value;
    render();
    return;
  }
  if (e.target.id === 'filter-pref') {
    state.filters.palettePref = e.target.value;
    render();
    return;
  }
  if (e.target.id === 'matrix-model') {
    state.matrixModel = e.target.value;
    render();
  }
}

function onRootInput(e) {
  if (e.target.id === 'pal-hex-color') {
    const hex = document.getElementById('pal-hex');
    if (hex) hex.value = e.target.value.toUpperCase();
  } else if (e.target.id === 'pal-hex') {
    const picker = document.getElementById('pal-hex-color');
    if (picker && /^#[0-9A-Fa-f]{6}$/.test(e.target.value.trim())) picker.value = e.target.value.trim();
  }
}

async function init() {
  await mountChrome('admin');
  const user = getUser();
  if (!user || user.role !== 'admin') {
    state.denied = true;
    state.ready = true;
    render();
    window.addEventListener('ff:langchange', render);
    return;
  }
  root().addEventListener('click', onRootClick);
  root().addEventListener('submit', onRootSubmit);
  root().addEventListener('change', onRootChange);
  root().addEventListener('input', onRootInput);

  try {
    await Promise.all([loadTab('overview'), loadTab('categories')]);
  } catch {
    /* handled in loadTab */
  }
  state.ready = true;
  render();
  window.addEventListener('ff:langchange', render);
}

init();
