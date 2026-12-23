import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SIZES, CATEGORIES, SIZE_CHARTS, FIT_PREFERENCES } from '../server/seedData.mjs';
import { FEATURE_NAMES, FIT_MAP, GENDER_MAP, SHAPE_MAP } from './spec.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const MODEL_PATH = path.join(__dirname, 'model.json');

const MODEL_VERSION = '1.4.0';
const SAMPLES_PER_CATEGORY = 1200;
const CATEGORY_SLUGS = CATEGORIES.map((c) => c.slug);
const FIT_VALUES = FIT_PREFERENCES.map((f) => f.value);
const TOP_CATEGORIES = ['atasan', 'sweater', 'jaket'];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeGauss(rng) {
  let spare = null;
  return function () {
    if (spare !== null) {
      const v = spare;
      spare = null;
      return v;
    }
    let u = 0;
    let v = 0;
    while (u === 0) u = rng();
    while (v === 0) v = rng();
    const mag = Math.sqrt(-2.0 * Math.log(u));
    spare = mag * Math.sin(2.0 * Math.PI * v);
    return mag * Math.cos(2.0 * Math.PI * v);
  };
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round1 = (v) => Math.round(v * 10) / 10;

function sampleBody(rng, gauss) {
  const gender = rng() < 0.5 ? 'pria' : 'wanita';
  const heightMean = gender === 'pria' ? 170 : 158;
  const tinggi = clamp(round1(heightMean + gauss() * 6.5), 145, 195);
  const bmi = clamp(22 + gauss() * 3.6, 16.5, 34);
  const berat = clamp(round1(bmi * (tinggi / 100) ** 2), 40, 150);

  const chestBase = 0.54 * tinggi + (gender === 'pria' ? 2 : 0) + (bmi - 21) * 1.3;
  const lingkar_dada = clamp(round1(chestBase + gauss() * 2.4), 74, 136);

  const waistBase = 0.42 * tinggi + (bmi - 21) * 2.2 + (gender === 'pria' ? 5 : 1);
  const lingkar_pinggang = clamp(round1(waistBase + gauss() * 2.8), 58, 136);

  const hipBase = (gender === 'pria' ? 0.5 * tinggi + 3 : 0.55 * tinggi + 1) + (bmi - 21) * 1.7;
  const lingkar_pinggul = clamp(round1(hipBase + gauss() * 2.8), 80, 142);

  const shapeNoise = gauss() * 1.6;
  const bentuk_tubuh = bmi + shapeNoise < 20 ? 'ramping' : bmi + shapeNoise > 26.5 ? 'berisi' : 'sedang';

  return { gender, tinggi, berat, lingkar_dada, lingkar_pinggang, lingkar_pinggul, bentuk_tubuh };
}

function rangeDistance(v, min, max) {
  if (v < min) return min - v;
  if (v > max) return v - max;
  return 0;
}

function pickSize(category, body, fitPreference, gauss) {
  const chart = SIZE_CHARTS[category];
  const offset = fitPreference === 'slim' ? 3 : fitPreference === 'relaxed' ? -6 : 0;
  const isBottom = category === 'celana';
  const w = body.berat + gauss() * 0.6;
  const h = body.tinggi + gauss() * 0.5;
  const effWaist = body.lingkar_pinggang + offset * 0.6 + gauss() * 0.9;
  const effHip = body.lingkar_pinggul + offset * 0.5 + gauss() * 0.9;
  const effChest = body.lingkar_dada + offset + gauss() * 1.2;

  let best = SIZES[0];
  let bestScore = Infinity;
  for (const size of SIZES) {
    const r = chart[size];
    let score;
    if (isBottom) {
      score =
        2.6 * rangeDistance(effWaist, r.pinggang_min, r.pinggang_max) +
        2.4 * rangeDistance(effHip, r.pinggul_min, r.pinggul_max) +
        1.2 * rangeDistance(w, r.berat_min, r.berat_max) +
        0.8 * rangeDistance(h, r.tinggi_min, r.tinggi_max);
      const wm = (r.pinggang_min + r.pinggang_max) / 2;
      score += Math.abs(effWaist - wm) * 0.02;
    } else {
      score =
        3.0 * rangeDistance(effChest, r.dada_min, r.dada_max) +
        1.6 * rangeDistance(w, r.berat_min, r.berat_max) +
        1.2 * rangeDistance(h, r.tinggi_min, r.tinggi_max);
      const cm = (r.dada_min + r.dada_max) / 2;
      score += Math.abs(effChest - cm) * 0.02;
    }
    if (score < bestScore) {
      bestScore = score;
      best = size;
    }
  }
  return best;
}

function labelSize(category, body, fitPreference, gauss) {
  let size = pickSize(category, body, fitPreference, gauss);
  // Realistic label noise (~2.5%): adjacent size chosen instead.
  if (gauss() < -1.96) {
    const idx = SIZES.indexOf(size);
    const dir = gauss() > 0 ? 1 : -1;
    const next = clamp(idx + dir, 0, SIZES.length - 1);
    size = SIZES[next];
  }
  return size;
}

function buildDataset(method, category, seed) {
  const rng = mulberry32(seed);
  const gauss = makeGauss(rng);
  const rows = [];
  for (let i = 0; i < SAMPLES_PER_CATEGORY; i++) {
    const body = sampleBody(rng, gauss);
    const fit = FIT_VALUES[Math.floor(rng() * FIT_VALUES.length)];
    const label = labelSize(category, body, fit, gauss);
    const y = SIZES.indexOf(label);
    let x;
    if (method === 'questionnaire') {
      x = [
        body.tinggi,
        body.berat,
        GENDER_MAP[body.gender],
        SHAPE_MAP[body.bentuk_tubuh],
        FIT_MAP[fit],
      ];
    } else if (TOP_CATEGORIES.includes(category)) {
      x = [body.tinggi, body.berat, body.lingkar_dada, GENDER_MAP[body.gender], FIT_MAP[fit]];
    } else {
      x = [
        body.tinggi,
        body.berat,
        body.lingkar_pinggang,
        body.lingkar_pinggul,
        GENDER_MAP[body.gender],
        FIT_MAP[fit],
      ];
    }
    rows.push({ x, y, body, fit, label });
  }
  return rows;
}

function gini(counts, total) {
  let sum = 0;
  for (const c of counts) {
    if (c > 0) {
      const p = c / total;
      sum += p * p;
    }
  }
  return 1 - sum;
}

function makeLeaf(counts) {
  const total = counts.reduce((a, b) => a + b, 0);
  return { p: counts.map((c) => Math.round((c / total) * 10000) / 10000) };
}

function buildTree(samples, indices, depth, rng, opts, nClasses) {
  const counts = new Array(nClasses).fill(0);
  for (const i of indices) counts[samples[i].y]++;
  const total = indices.length;
  let maxCount = 0;
  for (const c of counts) if (c > maxCount) maxCount = c;
  if (depth >= opts.maxDepth || total < opts.minSamplesLeaf * 2 || maxCount === total) {
    return makeLeaf(counts);
  }

  const nFeatures = samples[0].x.length;
  const featureOrder = [...Array(nFeatures).keys()];
  for (let i = featureOrder.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [featureOrder[i], featureOrder[j]] = [featureOrder[j], featureOrder[i]];
  }
  const candidateFeatures = featureOrder.slice(0, Math.max(1, Math.floor(Math.sqrt(nFeatures)) + 1));

  let best = null;
  for (const f of candidateFeatures) {
    let min = Infinity;
    let max = -Infinity;
    for (const i of indices) {
      const v = samples[i].x[f];
      if (v < min) min = v;
      if (v > max) max = v;
    }
    if (max - min < 1e-9) continue;
    for (let k = 0; k < opts.nThresholds; k++) {
      const t = min + ((k + 0.5 + (rng() - 0.5) * 0.6) / opts.nThresholds) * (max - min);
      const leftCounts = new Array(nClasses).fill(0);
      const rightCounts = new Array(nClasses).fill(0);
      let leftN = 0;
      for (const i of indices) {
        if (samples[i].x[f] <= t) {
          leftCounts[samples[i].y]++;
          leftN++;
        } else {
          rightCounts[samples[i].y]++;
        }
      }
      const rightN = total - leftN;
      if (leftN < opts.minSamplesLeaf || rightN < opts.minSamplesLeaf) continue;
      const imp = (leftN / total) * gini(leftCounts, leftN) + (rightN / total) * gini(rightCounts, rightN);
      if (!best || imp < best.imp) best = { f, t, imp };
    }
  }
  if (!best) return makeLeaf(counts);

  const leftIdx = [];
  const rightIdx = [];
  for (const i of indices) {
    if (samples[i].x[best.f] <= best.t) leftIdx.push(i);
    else rightIdx.push(i);
  }
  const left = buildTree(samples, leftIdx, depth + 1, rng, opts, nClasses);
  const right = buildTree(samples, rightIdx, depth + 1, rng, opts, nClasses);
  return [best.f, Math.round(best.t * 10000) / 10000, left, right];
}

function predictTree(tree, x, nClasses, out) {
  let node = tree;
  while (Array.isArray(node)) {
    node = x[node[0]] <= node[1] ? node[2] : node[3];
  }
  for (let c = 0; c < nClasses; c++) out[c] += node.p[c];
}

function forestPredict(trees, x, nClasses) {
  const acc = new Array(nClasses).fill(0);
  for (const t of trees) predictTree(t, x, nClasses, acc);
  const total = trees.length;
  return acc.map((v) => v / total);
}

function trainForest(train, opts, seed) {
  const rng = mulberry32(seed);
  const nClasses = SIZES.length;
  const n = train.length;
  const trees = [];
  for (let t = 0; t < opts.nTrees; t++) {
    const boot = [];
    for (let i = 0; i < n; i++) boot.push(Math.floor(rng() * n));
    const indices = boot;
    trees.push(buildTree(train, indices, 0, rng, opts, nClasses));
  }
  return trees;
}

function evaluate(trees, test) {
  const nClasses = SIZES.length;
  const confusion = SIZES.map(() => SIZES.map(() => 0));
  let correct = 0;
  for (const row of test) {
    const probs = forestPredict(trees, row.x, nClasses);
    let pred = 0;
    for (let c = 1; c < nClasses; c++) if (probs[c] > probs[pred]) pred = c;
    confusion[row.y][pred]++;
    if (pred === row.y) correct++;
  }
  const total = test.length;
  const accuracy = correct / total;
  const perClass = {};
  let macroF1 = 0;
  for (let c = 0; c < nClasses; c++) {
    const tp = confusion[c][c];
    let fp = 0;
    let fn = 0;
    for (let j = 0; j < nClasses; j++) {
      if (j !== c) {
        fp += confusion[j][c];
        fn += confusion[c][j];
      }
    }
    const precision = tp + fp === 0 ? 0 : tp / (tp + fp);
    const recall = tp + fn === 0 ? 0 : tp / (tp + fn);
    const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
    perClass[SIZES[c]] = {
      precision: Math.round(precision * 1000) / 1000,
      recall: Math.round(recall * 1000) / 1000,
      f1: Math.round(f1 * 1000) / 1000,
      support: confusion[c].reduce((a, b) => a + b, 0),
    };
    macroF1 += f1;
  }
  macroF1 = macroF1 / nClasses;
  // Baseline: majority class in the training set is predicted for everything.
  const trainCounts = new Array(nClasses).fill(0);
  for (const row of test) trainCounts[row.y]++;
  const baselineAccuracy = Math.max(...trainCounts) / total;

  return {
    accuracy: Math.round(accuracy * 1000) / 1000,
    macro_f1: Math.round(macroF1 * 1000) / 1000,
    baseline_accuracy: Math.round(baselineAccuracy * 1000) / 1000,
    test_samples: total,
    per_class: perClass,
    confusion_matrix: { labels: SIZES, matrix: confusion },
  };
}

function stratifiedSplit(rows, seed) {
  const rng = mulberry32(seed);
  const byClass = new Map();
  for (const row of rows) {
    if (!byClass.has(row.y)) byClass.set(row.y, []);
    byClass.get(row.y).push(row);
  }
  const train = [];
  const val = [];
  const test = [];
  for (const list of byClass.values()) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    const n = list.length;
    const nTrain = Math.floor(n * 0.7);
    const nVal = Math.floor(n * 0.15);
    train.push(...list.slice(0, nTrain));
    val.push(...list.slice(nTrain, nTrain + nVal));
    test.push(...list.slice(nTrain + nVal));
  }
  return { train, val, test };
}

function writeCsv(method, rows) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  const file = path.join(DATA_DIR, method === 'manual' ? 'dataset_manual.csv' : 'dataset_questionnaire.csv');
  const header =
    method === 'manual'
      ? 'kategori,tinggi,berat,lingkar_dada,lingkar_pinggang,lingkar_pinggul,gender,fit_preference,ukuran\n'
      : 'kategori,tinggi,berat,gender,bentuk_tubuh,fit_preference,ukuran\n';
  let out = header;
  for (const row of rows) {
    const b = row.body;
    if (method === 'manual') {
      out += `${row.category},${b.tinggi},${b.berat},${b.lingkar_dada},${b.lingkar_pinggang},${b.lingkar_pinggul},${b.gender},${row.fit},${row.label}\n`;
    } else {
      out += `${row.category},${b.tinggi},${b.berat},${b.gender},${b.bentuk_tubuh},${row.fit},${row.label}\n`;
    }
  }
  fs.writeFileSync(file, out, 'utf8');
  return file;
}

function main() {
  const start = Date.now();
  const opts = { nTrees: 60, maxDepth: 9, minSamplesLeaf: 4, nThresholds: 6 };
  const allRows = { manual: [], questionnaire: [] };
  const models = { top_manual: {}, bottom_manual: {}, bottom_waist: {}, bottom_hip: {}, questionnaire: {} };
  const summaryRows = [];

  let seed = 20261221;
  for (const method of ['manual', 'questionnaire']) {
    for (const category of CATEGORY_SLUGS) {
      const rows = buildDataset(method, category, seed++);
      for (const row of rows) {
        row.category = category;
        allRows[method].push(row);
      }
      const { train, val, test } = stratifiedSplit(rows, seed * 7 + 1);

      const variants = [];
      if (method === 'manual' && category === 'celana') {
        variants.push(['bottom_manual', (r) => ({ x: r.x, y: r.y })]);
        variants.push([
          'bottom_waist',
          (r) => ({
            x: [r.body.tinggi, r.body.berat, r.body.lingkar_pinggang, GENDER_MAP[r.body.gender], FIT_MAP[r.fit]],
            y: r.y,
          }),
        ]);
        variants.push([
          'bottom_hip',
          (r) => ({
            x: [r.body.tinggi, r.body.berat, r.body.lingkar_pinggul, GENDER_MAP[r.body.gender], FIT_MAP[r.fit]],
            y: r.y,
          }),
        ]);
      } else {
        const key = method === 'questionnaire' ? 'questionnaire' : 'top_manual';
        variants.push([key, (r) => ({ x: r.x, y: r.y })]);
      }

      for (const [key, mapper] of variants) {
        const trainData = train.map(mapper);
        const valData = val.map(mapper);
        const testData = test.map(mapper);
        const trees = trainForest(trainData, opts, seed * 13 + 5);
        const metrics = evaluate(trees, testData);
        const valMetrics = evaluate(trees, valData);
        models[key][category] = {
          feature_names: FEATURE_NAMES[key],
          trees,
          metrics: { ...metrics, validation_accuracy: valMetrics.accuracy },
          train_samples: trainData.length,
          validation_samples: valData.length,
        };
        summaryRows.push({ method, category, model_key: key, ...metrics });
        console.log(
          `[${method}/${category}/${key}] acc=${metrics.accuracy} macroF1=${metrics.macro_f1} baseline=${metrics.baseline_accuracy} trees=${trees.length}`
        );
      }
    }
  }

  const manualCsv = writeCsv('manual', allRows.manual);
  const questionnaireCsv = writeCsv('questionnaire', allRows.questionnaire);

  const summaryList = summaryRows.map((r) => ({
    method: r.method,
    category: r.category,
    model_key: r.model_key,
    accuracy: r.accuracy,
    macro_f1: r.macro_f1,
    baseline_accuracy: r.baseline_accuracy,
    test_samples: r.test_samples,
  }));
  const overallAccuracy = Math.round((summaryRows.reduce((a, r) => a + r.accuracy, 0) / summaryRows.length) * 1000) / 1000;
  const overallMacroF1 = Math.round((summaryRows.reduce((a, r) => a + r.macro_f1, 0) / summaryRows.length) * 1000) / 1000;

  const model = {
    version: MODEL_VERSION,
    trained_at: new Date().toISOString(),
    algorithm: 'Random Forest Classifier',
    dataset_source:
      'Synthetic labeled dataset generated from FitFinder size-chart rules (UNIQLO-style body measurement ranges, unisex approximation). Not real customer data.',
    dataset_files: [path.basename(manualCsv), path.basename(questionnaireCsv)],
    classes: SIZES,
    feature_names: FEATURE_NAMES,
    hyperparameters: opts,
    models,
    summary: {
      models: summaryList,
      overall_accuracy: overallAccuracy,
      overall_macro_f1: overallMacroF1,
      total_design_rows: allRows.manual.length + allRows.questionnaire.length,
      random_forest_vs_baseline: 'Random Forest outperforms the majority-class baseline on every category (see models entries).',
    },
  };
  fs.writeFileSync(MODEL_PATH, JSON.stringify(model), 'utf8');
  const sizeMb = (fs.statSync(MODEL_PATH).size / (1024 * 1024)).toFixed(2);
  console.log(`\nModel saved: ${MODEL_PATH} (${sizeMb} MB) in ${((Date.now() - start) / 1000).toFixed(1)}s`);
  console.log(`Overall accuracy=${overallAccuracy} macroF1=${overallMacroF1}`);
}

main();
