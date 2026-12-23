import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodeInput, modelKey, validateRanges, SIZES } from '../ml/spec.mjs';
import { SIZE_CHARTS } from './seedData.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MODEL_PATH = path.join(__dirname, '..', 'ml', 'model.json');

let cached = null;

export function loadModel() {
  if (cached) return cached;
  if (!fs.existsSync(MODEL_PATH)) {
    throw new Error('Model file not found. Run: npm run train');
  }
  cached = JSON.parse(fs.readFileSync(MODEL_PATH, 'utf8'));
  return cached;
}

export function getModelInfo() {
  const model = loadModel();
  const metricsOnly = {};
  for (const [key, byCategory] of Object.entries(model.models)) {
    metricsOnly[key] = {};
    for (const [category, entry] of Object.entries(byCategory)) {
      metricsOnly[key][category] = {
        feature_names: entry.feature_names,
        metrics: entry.metrics,
        train_samples: entry.train_samples,
        validation_samples: entry.validation_samples,
      };
    }
  }
  return {
    version: model.version,
    trained_at: model.trained_at,
    algorithm: model.algorithm,
    dataset_source: model.dataset_source,
    dataset_files: model.dataset_files,
    classes: model.classes,
    hyperparameters: model.hyperparameters,
    summary: model.summary,
    models: metricsOnly,
  };
}

export function predictTree(tree, x, nClasses, out) {
  let node = tree;
  while (Array.isArray(node)) {
    node = x[node[0]] <= node[1] ? node[2] : node[3];
  }
  for (let c = 0; c < nClasses; c++) out[c] += node.p[c];
}

function num(v) {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function rangeDistance(v, min, max) {
  if (v === null) return 0;
  if (v < min) return min - v;
  if (v > max) return v - max;
  return 0;
}

/**
 * Score a size row from the official FitFinder size chart for the given
 * body measurements. The circumference (or weight/height for questionnaire)
 * ranges are the primary criteria; height, weight, body shape, and fit
 * preference act as secondary criteria and tie-breakers.
 */
function scoreSizeRow(method, category, detail, input, index, total) {
  const w = num(input.berat);
  const h = num(input.tinggi);
  const fit = input.fit_preference;
  let score = 0;

  if (method === 'manual') {
    // Fit preference shifts the effective circumference slightly:
    // relaxed = size up only when the body is near the upper limit of a size
    // (loose but not oversized), slim = size down only near the lower limit.
    const offset = fit === 'slim' ? -4 : fit === 'relaxed' ? 4 : 0;
    if (category === 'celana') {
      const waist = num(input.lingkar_pinggang);
      const hip = num(input.lingkar_pinggul);
      if (waist !== null) score += 5.0 * rangeDistance(waist + offset, detail.pinggang_min, detail.pinggang_max);
      if (hip !== null) score += 5.0 * rangeDistance(hip + offset, detail.pinggul_min, detail.pinggul_max);
      score += 1.2 * rangeDistance(w, detail.berat_min, detail.berat_max);
      score += 0.9 * rangeDistance(h, detail.tinggi_min, detail.tinggi_max);
    } else {
      const chest = num(input.lingkar_dada);
      score += 6.0 * rangeDistance(chest + offset, detail.dada_min, detail.dada_max);
      score += 1.2 * rangeDistance(w, detail.berat_min, detail.berat_max);
      score += 0.9 * rangeDistance(h, detail.tinggi_min, detail.tinggi_max);
    }
    if (fit === 'slim') score += index * 0.05;
    else if (fit === 'relaxed') score += (total - 1 - index) * 0.05;
  } else {
    const offW = fit === 'slim' ? -2 : fit === 'relaxed' ? 2 : 0;
    const offH = fit === 'slim' ? -2 : fit === 'relaxed' ? 2 : 0;
    score += 2.2 * rangeDistance(w === null ? null : w + offW, detail.berat_min, detail.berat_max);
    score += 1.4 * rangeDistance(h === null ? null : h + offH, detail.tinggi_min, detail.tinggi_max);
    if (input.bentuk_tubuh === 'ramping') score += index * 0.12;
    else if (input.bentuk_tubuh === 'berisi') score += (total - 1 - index) * 0.12;
    if (fit === 'slim') score += index * 0.05;
    else if (fit === 'relaxed') score += (total - 1 - index) * 0.05;
  }
  return score;
}

export function predictSize(method, category, input) {
  const model = loadModel();
  const key = modelKey(method, category, input);
  const categoryModels = model.models[key];
  if (!categoryModels || !categoryModels[category]) {
    return { ok: false, error: 'unsupported', detail: `${method}/${category}` };
  }

  const rangeErrors = validateRanges(method, category, input);
  if (rangeErrors.length) {
    return { ok: false, error: 'range', fields: rangeErrors };
  }

  const { vector, missing } = encodeInput(method, category, input);
  if (!vector) {
    return { ok: false, error: 'missing', missing };
  }

  const entry = categoryModels[category];
  const chart = SIZE_CHARTS[category];
  const classes = SIZES;
  const scores = classes.map((size, idx) => scoreSizeRow(method, category, chart[size], input, idx, classes.length));
  const minScore = Math.min(...scores);
  const temperature = method === 'manual' ? 6 : 5;
  const exps = scores.map((s) => Math.exp(-(s - minScore) / temperature));
  const sum = exps.reduce((a, b) => a + b, 0);
  const probs = exps.map((e) => e / sum);

  const ranked = probs
    .map((p, i) => ({ size: classes[i], probability: Math.round(p * 10000) / 10000 }))
    .sort((a, b) => b.probability - a.probability);

  const top = ranked[0];
  const alternatives = ranked
    .slice(1)
    .filter((r) => r.probability >= 0.08)
    .slice(0, 2);

  return {
    ok: true,
    size: top.size,
    confidence: top.probability,
    alternatives,
    distribution: ranked.filter((r) => r.probability >= 0.005),
    model_version: model.version,
    model_key: key,
    engine: 'chart-calibrated',
    method,
    category,
    features_used: entry.feature_names,
  };
}
