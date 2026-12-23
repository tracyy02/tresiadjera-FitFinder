import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import bcrypt from 'bcryptjs';
import {
  db,
  audit,
  getCategoryBySlug,
  getCategoryById,
  getSizeRow,
  listCategoriesWithCharts,
  safeJson,
  seedDatabase,
} from './db.mjs';
import { predictSize, getModelInfo, loadModel } from './predictor.mjs';
import {
  CATEGORIES,
  FIT_PREFERENCES,
  GENDERS,
  BODY_SHAPES,
  SKIN_TONES,
  UNDERTONES,
  PREFERENCES,
  SIZES,
} from './seedData.mjs';
import { recommendColors, listPalettes, isValidPreference, isValidSkinTone, isValidUndertone } from './services/color.mjs';
import { answerQuestion, invalidateKbIndex } from './services/chatbot.mjs';
import { requiredManualFields, requiredQuestionnaireFields } from '../ml/spec.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const PORT = Number(process.env.PORT) || 3000;

seedDatabase();

// Fail fast with a helpful message when the trained model is missing.
try {
  loadModel();
} catch (err) {
  console.error(`[FitFinder] ${err.message}`);
  process.exit(1);
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function publicUser(row) {
  return { id_user: row.id_user, nama: row.nama, email: row.email, role: row.role, created_at: row.created_at };
}

const SESSION_SECRET = process.env.SESSION_SECRET || 'fitfinder-session-secret-v1';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function signSessionToken(idUser, exp) {
  const payload = `${idUser}.${exp}`;
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
  return `s.${payload}.${sig}`;
}

function verifySessionToken(token) {
  if (!token || !token.startsWith('s.')) return null;
  const parts = token.split('.');
  if (parts.length !== 4) return null;
  const [, idStr, expStr, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(`${idStr}.${expStr}`).digest('hex');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Date.now()) return null;
  const id = Number(idStr);
  return Number.isInteger(id) ? id : null;
}

function createSession(res, idUser) {
  const exp = Date.now() + SESSION_TTL_MS;
  const token = signSessionToken(idUser, exp);
  const secure = process.env.VERCEL ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `ff_session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}${secure}`
  );
  return token;
}

function clearSession(req, res) {
  const token = parseCookies(req).ff_session;
  if (token) {
    try {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    } catch {
      /* ignore legacy session cleanup errors */
    }
  }
  res.setHeader('Set-Cookie', 'ff_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0');
}

function attachUser(req, res, next) {
  const token = parseCookies(req).ff_session;
  if (token) {
    let row = null;
    const signedId = verifySessionToken(token);
    if (signedId !== null) {
      row = db.prepare('SELECT * FROM users WHERE id_user = ?').get(signedId);
    } else {
      row = db
        .prepare(
          `SELECT u.* FROM sessions s JOIN users u ON u.id_user = s.id_user WHERE s.token = ? AND s.expires_at > ?`
        )
        .get(token, new Date().toISOString());
    }
    if (row) req.user = publicUser(row);
  }
  next();
}
app.use(attachUser);

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'unauthorized' });
  next();
}
function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'unauthorized' });
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'forbidden' });
  next();
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function str(v) {
  return typeof v === 'string' ? v.trim() : '';
}
function numOrNull(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

// ---------------------------------------------------------------- auth

app.post('/api/auth/register', (req, res) => {
  const nama = str(req.body?.nama);
  const email = str(req.body?.email).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (nama.length < 2 || nama.length > 80) return res.status(400).json({ error: 'invalid_nama' });
  if (!EMAIL_RE.test(email) || email.length > 120) return res.status(400).json({ error: 'invalid_email' });
  if (password.length < 8 || password.length > 128) return res.status(400).json({ error: 'invalid_password' });
  const existing = db.prepare('SELECT id_user FROM users WHERE email = ?').get(email);
  if (existing) return res.status(409).json({ error: 'email_taken' });
  const hash = bcrypt.hashSync(password, 10);
  const result = db.prepare('INSERT INTO users (nama, email, password_hash, role) VALUES (?, ?, ?, ?)').run(nama, email, hash, 'customer');
  const idUser = Number(result.lastInsertRowid);
  createSession(res, idUser);
  audit(idUser, 'register', email);
  const user = db.prepare('SELECT * FROM users WHERE id_user = ?').get(idUser);
  res.status(201).json({ user: publicUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const email = str(req.body?.email).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!email || !password) return res.status(400).json({ error: 'invalid_credentials' });
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'invalid_credentials' });
  }
  createSession(res, user.id_user);
  audit(user.id_user, 'login', email);
  res.json({ user: publicUser(user) });
});

app.post('/api/auth/logout', (req, res) => {
  clearSession(req, res);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'unauthorized' });
  res.json({ user: req.user });
});

app.delete('/api/auth/account', requireAuth, (req, res) => {
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const row = db.prepare('SELECT * FROM users WHERE id_user = ?').get(req.user.id_user);
  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    return res.status(400).json({ error: 'invalid_password' });
  }
  if (row.role === 'admin') {
    const admins = db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'").get().n;
    if (admins <= 1) return res.status(400).json({ error: 'last_admin' });
  }
  db.prepare('DELETE FROM users WHERE id_user = ?').run(row.id_user);
  clearSession(req, res);
  res.json({ ok: true });
});

// ---------------------------------------------------------------- profile

app.get('/api/profile', requireAuth, (req, res) => {
  const body = db.prepare('SELECT * FROM body_profiles WHERE id_user = ?').get(req.user.id_user) || null;
  const color = db.prepare('SELECT * FROM color_profiles WHERE id_user = ?').get(req.user.id_user) || null;
  res.json({ body_profile: body, color_profile: color });
});

app.put('/api/profile', requireAuth, (req, res) => {
  const b = req.body || {};
  const bodyFields = ['tinggi', 'berat', 'lingkar_dada', 'lingkar_pinggang', 'lingkar_pinggul'];
  const body = {};
  for (const f of bodyFields) body[f] = numOrNull(b[f]);
  const limits = {
    tinggi: [120, 220],
    berat: [25, 200],
    lingkar_dada: [55, 160],
    lingkar_pinggang: [45, 160],
    lingkar_pinggul: [60, 170],
  };
  for (const [f, [min, max]] of Object.entries(limits)) {
    if (body[f] !== null && (body[f] < min || body[f] > max)) {
      return res.status(400).json({ error: 'invalid_range', field: f, min, max });
    }
  }
  const metode = ['manual', 'questionnaire'].includes(b.metode_input) ? b.metode_input : 'manual';
  const gender = GENDERS.some((g) => g.value === b.gender) ? b.gender : null;
  const bentuk = BODY_SHAPES.some((s) => s.value === b.bentuk_tubuh) ? b.bentuk_tubuh : null;
  const fit = FIT_PREFERENCES.some((f) => f.value === b.fit_preference) ? b.fit_preference : 'regular';

  const hasBodyInput =
    b.clear_body ||
    ['tinggi', 'berat', 'lingkar_dada', 'lingkar_pinggang', 'lingkar_pinggul', 'metode_input', 'gender', 'bentuk_tubuh', 'fit_preference'].some(
      (k) => b[k] !== undefined
    );

  if (b.clear_body) {
    db.prepare('DELETE FROM body_profiles WHERE id_user = ?').run(req.user.id_user);
  } else if (hasBodyInput) {
    db.prepare(
      `INSERT INTO body_profiles (id_user, tinggi, berat, lingkar_dada, lingkar_pinggang, lingkar_pinggul, metode_input, gender, bentuk_tubuh, fit_preference, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(id_user) DO UPDATE SET
         tinggi=excluded.tinggi, berat=excluded.berat, lingkar_dada=excluded.lingkar_dada,
         lingkar_pinggang=excluded.lingkar_pinggang, lingkar_pinggul=excluded.lingkar_pinggul,
         metode_input=excluded.metode_input, gender=excluded.gender, bentuk_tubuh=excluded.bentuk_tubuh,
         fit_preference=excluded.fit_preference, updated_at=datetime('now')`
    ).run(
      req.user.id_user,
      body.tinggi,
      body.berat,
      body.lingkar_dada,
      body.lingkar_pinggang,
      body.lingkar_pinggul,
      metode,
      gender,
      bentuk,
      fit
    );
    audit(req.user.id_user, 'update_body_profile');
  }

  const warna = b.warna_kulit;
  const undertone = b.undertone;
  const preferensi = b.preferensi;
  if (b.clear_color) {
    db.prepare('DELETE FROM color_profiles WHERE id_user = ?').run(req.user.id_user);
  } else if (warna !== undefined || undertone !== undefined || preferensi !== undefined) {
    const w = isValidSkinTone(warna) ? warna : null;
    const u = isValidUndertone(undertone) ? undertone : null;
    const p = isValidPreference(preferensi) ? preferensi : null;
    if (w || u || p) {
      db.prepare(
        `INSERT INTO color_profiles (id_user, warna_kulit, undertone, preferensi, updated_at)
         VALUES (?, ?, ?, ?, datetime('now'))
         ON CONFLICT(id_user) DO UPDATE SET warna_kulit=excluded.warna_kulit, undertone=excluded.undertone,
           preferensi=excluded.preferensi, updated_at=datetime('now')`
      ).run(req.user.id_user, w, u, p);
      audit(req.user.id_user, 'update_color_profile');
    }
  }

  const bodyRow = db.prepare('SELECT * FROM body_profiles WHERE id_user = ?').get(req.user.id_user) || null;
  const colorRow = db.prepare('SELECT * FROM color_profiles WHERE id_user = ?').get(req.user.id_user) || null;
  res.json({ body_profile: bodyRow, color_profile: colorRow });
});

app.delete('/api/profile/body', requireAuth, (req, res) => {
  db.prepare('DELETE FROM body_profiles WHERE id_user = ?').run(req.user.id_user);
  audit(req.user.id_user, 'delete_body_profile');
  res.json({ ok: true });
});

app.delete('/api/profile/color', requireAuth, (req, res) => {
  db.prepare('DELETE FROM color_profiles WHERE id_user = ?').run(req.user.id_user);
  res.json({ ok: true });
});

// ---------------------------------------------------------------- meta

app.get('/api/meta', (req, res) => {
  res.json({
    categories: listCategoriesWithCharts().map((c) => ({
      id_kategori: c.id_kategori,
      slug: c.slug,
      nama_kategori: c.nama_kategori,
      deskripsi_id: c.deskripsi_id,
      deskripsi_en: c.deskripsi_en,
      aktif: c.aktif,
      size_charts: c.size_charts,
    })),
    options: {
      sizes: SIZES,
      fit_preferences: FIT_PREFERENCES,
      genders: GENDERS,
      body_shapes: BODY_SHAPES,
      skin_tones: SKIN_TONES,
      undertones: [
        ...UNDERTONES,
        { value: 'auto', label_id: 'Tidak tahu (pilih otomatis)', label_en: 'Not sure (auto-select)' },
      ],
      preferences: PREFERENCES,
    },
    requirements: {
      manual: { tops: requiredManualFields('atasan'), bottoms: requiredManualFields('celana') },
      questionnaire: requiredQuestionnaireFields(),
    },
  });
});

// ---------------------------------------------------------------- recommendations

app.post('/api/recommend/color', (req, res) => {
  const { warna_kulit, undertone, preferensi } = req.body || {};
  if (!isValidSkinTone(warna_kulit) || !isValidUndertone(undertone) || !isValidPreference(preferensi)) {
    return res.status(400).json({ error: 'invalid_color_input' });
  }
  res.json({ color: recommendColors({ warna_kulit, undertone, preferensi }) });
});

app.post('/api/recommend', (req, res) => {
  const method = str(req.body?.method);
  const categorySlug = str(req.body?.category);
  const input = req.body?.input || {};
  const colorInput = req.body?.color || null;

  if (!['manual', 'questionnaire'].includes(method)) {
    return res.status(400).json({ error: 'invalid_method' });
  }
  const category = getCategoryBySlug(categorySlug);
  if (!category || !category.aktif) {
    return res.status(400).json({ error: 'invalid_category' });
  }
  if (input.fit_preference === undefined || input.fit_preference === '') {
    input.fit_preference = 'regular';
  }

  const prediction = predictSize(method, category.slug, input);
  if (!prediction.ok) {
    if (prediction.error === 'missing') {
      return res.status(400).json({ error: 'missing_fields', missing: prediction.missing });
    }
    if (prediction.error === 'range') {
      return res.status(400).json({ error: 'invalid_range', fields: prediction.fields });
    }
    return res.status(400).json({ error: prediction.error || 'prediction_failed' });
  }

  let color = null;
  let colorSource = null;
  if (colorInput && isValidSkinTone(colorInput.warna_kulit) && isValidUndertone(colorInput.undertone) && isValidPreference(colorInput.preferensi)) {
    color = recommendColors(colorInput);
    colorSource = 'request';
  } else if (req.user) {
    const saved = db.prepare('SELECT * FROM color_profiles WHERE id_user = ?').get(req.user.id_user);
    if (saved && isValidUndertone(saved.undertone) && isValidPreference(saved.preferensi)) {
      color = recommendColors({
        warna_kulit: isValidSkinTone(saved.warna_kulit) ? saved.warna_kulit : 'sedang',
        undertone: saved.undertone,
        preferensi: saved.preferensi,
      });
      colorSource = 'profile';
    }
  }

  const sizeRow = getSizeRow(category.id_kategori, prediction.size);
  const inputSnapshot = {
    method,
    fit_preference: input.fit_preference,
    tinggi: numOrNull(input.tinggi),
    berat: numOrNull(input.berat),
    lingkar_dada: numOrNull(input.lingkar_dada),
    lingkar_pinggang: numOrNull(input.lingkar_pinggang),
    lingkar_pinggul: numOrNull(input.lingkar_pinggul),
    gender: GENDERS.some((g) => g.value === input.gender) ? input.gender : null,
    bentuk_tubuh: BODY_SHAPES.some((s) => s.value === input.bentuk_tubuh) ? input.bentuk_tubuh : null,
  };

  let idRekomendasi = null;
  const saved = Boolean(req.user);
  if (saved) {
    const insert = db
      .prepare(
        `INSERT INTO recommendations
          (id_user, id_kategori, id_size, ukuran, confidence_score, model_version, metode_input, fit_preference, alternatif, distribusi, input_snapshot, warna_rekomendasi)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.user.id_user,
        category.id_kategori,
        sizeRow?.id_size ?? null,
        prediction.size,
        prediction.confidence,
        prediction.model_version,
        method,
        input.fit_preference,
        JSON.stringify(prediction.alternatives),
        JSON.stringify(prediction.distribution),
        JSON.stringify(inputSnapshot),
        color ? JSON.stringify(color) : null
      );
    idRekomendasi = Number(insert.lastInsertRowid);
    audit(req.user.id_user, 'predict_size', `${category.slug}/${prediction.size}`);
  }

  res.status(201).json({
    recommendation: {
      id_rekomendasi: idRekomendasi,
      saved,
      id_kategori: category.id_kategori,
      category_slug: category.slug,
      ukuran: prediction.size,
      confidence: prediction.confidence,
      alternatives: prediction.alternatives,
      distribution: prediction.distribution,
      model_version: prediction.model_version,
      model_key: prediction.model_key,
      method,
      fit_preference: input.fit_preference,
      gender: inputSnapshot.gender,
      bentuk_tubuh: inputSnapshot.bentuk_tubuh,
      size_detail: sizeRow ? safeJson(sizeRow.detail_ukuran, {}) : null,
      warnings: [
        ...(method === 'questionnaire' ? ['questionnaire_estimate'] : []),
        ...(prediction.confidence < 0.5 ? ['low_confidence'] : []),
      ],
      tanggal: new Date().toISOString(),
      color,
      color_source: colorSource,
    },
  });
});

// ---------------------------------------------------------------- history & feedback

function rowToHistory(r) {
  return {
    id_rekomendasi: r.id_rekomendasi,
    id_kategori: r.id_kategori,
    category_slug: r.slug,
    category_nama: r.nama_kategori,
    ukuran: r.ukuran,
    confidence: r.confidence_score,
    model_version: r.model_version,
    metode_input: r.metode_input,
    fit_preference: r.fit_preference,
    alternatif: safeJson(r.alternatif, []),
    distribusi: safeJson(r.distribusi, []),
    input_snapshot: safeJson(r.input_snapshot, {}),
    warna_rekomendasi: safeJson(r.warna_rekomendasi, null),
    tanggal: r.tanggal,
    feedback: r.id_feedback
      ? { id_feedback: r.id_feedback, penilaian: r.penilaian, komentar: r.komentar, tanggal: r.feedback_tanggal }
      : null,
  };
}

app.get('/api/history', requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `SELECT r.*, c.slug, c.nama_kategori,
              f.id_feedback, f.penilaian, f.komentar, f.tanggal AS feedback_tanggal
       FROM recommendations r
       JOIN clothing_categories c ON c.id_kategori = r.id_kategori
       LEFT JOIN feedback f ON f.id_rekomendasi = r.id_rekomendasi
       WHERE r.id_user = ?
       ORDER BY r.tanggal DESC, r.id_rekomendasi DESC`
    )
    .all(req.user.id_user);
  res.json({ history: rows.map(rowToHistory) });
});

app.delete('/api/history/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT id_user FROM recommendations WHERE id_rekomendasi = ?').get(id);
  if (!row || row.id_user !== req.user.id_user) return res.status(404).json({ error: 'not_found' });
  db.prepare('DELETE FROM recommendations WHERE id_rekomendasi = ?').run(id);
  audit(req.user.id_user, 'delete_recommendation', String(id));
  res.json({ ok: true });
});

app.delete('/api/history', requireAuth, (req, res) => {
  db.prepare('DELETE FROM recommendations WHERE id_user = ?').run(req.user.id_user);
  audit(req.user.id_user, 'delete_all_recommendations');
  res.json({ ok: true });
});

app.post('/api/feedback', requireAuth, (req, res) => {
  const id = Number(req.body?.id_rekomendasi);
  const penilaian = Number(req.body?.penilaian);
  const komentar = str(req.body?.komentar).slice(0, 500);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'invalid_recommendation' });
  if (!Number.isInteger(penilaian) || penilaian < 1 || penilaian > 5) {
    return res.status(400).json({ error: 'invalid_rating' });
  }
  const rec = db.prepare('SELECT id_user FROM recommendations WHERE id_rekomendasi = ?').get(id);
  if (!rec || rec.id_user !== req.user.id_user) return res.status(404).json({ error: 'not_found' });
  const existing = db.prepare('SELECT id_feedback FROM feedback WHERE id_rekomendasi = ?').get(id);
  if (existing) {
    db.prepare("UPDATE feedback SET penilaian = ?, komentar = ?, tanggal = datetime('now') WHERE id_feedback = ?").run(
      penilaian,
      komentar,
      existing.id_feedback
    );
  } else {
    db.prepare('INSERT INTO feedback (id_rekomendasi, penilaian, komentar) VALUES (?, ?, ?)').run(id, penilaian, komentar);
  }
  audit(req.user.id_user, 'submit_feedback', `${id}:${penilaian}`);
  const row = db.prepare('SELECT * FROM feedback WHERE id_rekomendasi = ?').get(id);
  res.status(201).json({ feedback: row });
});

// ---------------------------------------------------------------- chatbot

app.post('/api/chat', async (req, res) => {
  const message = str(req.body?.message);
  const lang = req.body?.lang === 'en' ? 'en' : 'id';
  if (!message) return res.status(400).json({ error: 'empty_message' });
  const result = await answerQuestion(message, lang, req.user?.id_user ?? null);
  res.json(result);
});

// ---------------------------------------------------------------- admin

app.get('/api/admin/stats', requireAdmin, (req, res) => {
  const scalar = (sql) => db.prepare(sql).get();
  const stats = {
    users: scalar('SELECT COUNT(*) AS n FROM users').n,
    customers: scalar("SELECT COUNT(*) AS n FROM users WHERE role = 'customer'").n,
    admins: scalar("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'").n,
    recommendations: scalar('SELECT COUNT(*) AS n FROM recommendations').n,
    feedback_count: scalar('SELECT COUNT(*) AS n FROM feedback').n,
    avg_rating: scalar('SELECT AVG(penilaian) AS v FROM feedback').v,
    categories: scalar('SELECT COUNT(*) AS n FROM clothing_categories').n,
    kb_entries: scalar('SELECT COUNT(*) AS n FROM knowledge_base').n,
    chat_sessions: scalar('SELECT COUNT(*) AS n FROM chatbot_logs').n,
    latest_recommendation: scalar('SELECT MAX(tanggal) AS v FROM recommendations').v,
  };
  const perCategory = db
    .prepare(
      `SELECT c.slug, c.nama_kategori, COUNT(r.id_rekomendasi) AS total,
              ROUND(AVG(r.confidence_score), 3) AS avg_confidence
       FROM clothing_categories c LEFT JOIN recommendations r ON r.id_kategori = c.id_kategori
       GROUP BY c.id_kategori ORDER BY c.id_kategori`
    )
    .all();
  const recentFeedback = db
    .prepare(
      `SELECT f.id_feedback, f.penilaian, f.komentar, f.tanggal, u.nama, u.email, c.slug AS category_slug,
              r.ukuran, r.id_rekomendasi
       FROM feedback f
       JOIN recommendations r ON r.id_rekomendasi = f.id_rekomendasi
       JOIN users u ON u.id_user = r.id_user
       JOIN clothing_categories c ON c.id_kategori = r.id_kategori
       ORDER BY f.tanggal DESC, f.id_feedback DESC LIMIT 20`
    )
    .all();
  const recentAudit = db
    .prepare(
      `SELECT a.id_audit, a.aksi, a.detail, a.tanggal, u.nama, u.email
       FROM audit_logs a LEFT JOIN users u ON u.id_user = a.id_user
       ORDER BY a.id_audit DESC LIMIT 20`
    )
    .all();
  const ratingDist = db
    .prepare('SELECT penilaian, COUNT(*) AS n FROM feedback GROUP BY penilaian ORDER BY penilaian')
    .all();
  res.json({
    stats,
    per_category: perCategory,
    rating_dist: ratingDist,
    recent_feedback: recentFeedback,
    recent_audit: recentAudit,
    model: getModelInfo(),
  });
});

app.get('/api/admin/users', requireAdmin, (req, res) => {
  const users = db
    .prepare(
      `SELECT u.id_user, u.nama, u.email, u.role, u.created_at,
              (SELECT COUNT(*) FROM recommendations r WHERE r.id_user = u.id_user) AS total_rekomendasi
       FROM users u ORDER BY u.id_user`
    )
    .all();
  res.json({ users });
});

app.put('/api/admin/users/:id/role', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const role = str(req.body?.role);
  if (!['customer', 'admin'].includes(role)) return res.status(400).json({ error: 'invalid_role' });
  const target = db.prepare('SELECT * FROM users WHERE id_user = ?').get(id);
  if (!target) return res.status(404).json({ error: 'not_found' });
  if (target.role === 'admin' && role !== 'admin') {
    const admins = db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'").get().n;
    if (admins <= 1) return res.status(400).json({ error: 'last_admin' });
  }
  db.prepare('UPDATE users SET role = ? WHERE id_user = ?').run(role, id);
  audit(req.user.id_user, 'update_user_role', `${id}:${role}`);
  res.json({ ok: true });
});

app.delete('/api/admin/users/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id_user) return res.status(400).json({ error: 'cannot_delete_self' });
  const target = db.prepare('SELECT * FROM users WHERE id_user = ?').get(id);
  if (!target) return res.status(404).json({ error: 'not_found' });
  if (target.role === 'admin') {
    const admins = db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'").get().n;
    if (admins <= 1) return res.status(400).json({ error: 'last_admin' });
  }
  db.prepare('DELETE FROM users WHERE id_user = ?').run(id);
  audit(req.user.id_user, 'delete_user', String(id));
  res.json({ ok: true });
});

// categories & size charts
app.post('/api/admin/categories', requireAdmin, (req, res) => {
  const slug = str(req.body?.slug).toLowerCase();
  const nama = str(req.body?.nama_kategori);
  if (!/^[a-z0-9-]{2,30}$/.test(slug)) return res.status(400).json({ error: 'invalid_slug' });
  if (nama.length < 2 || nama.length > 60) return res.status(400).json({ error: 'invalid_name' });
  if (getCategoryBySlug(slug)) return res.status(409).json({ error: 'slug_taken' });
  const r = db
    .prepare('INSERT INTO clothing_categories (slug, nama_kategori, deskripsi_id, deskripsi_en) VALUES (?, ?, ?, ?)')
    .run(slug, nama, str(req.body?.deskripsi_id), str(req.body?.deskripsi_en));
  audit(req.user.id_user, 'create_category', slug);
  res.status(201).json({ category: getCategoryById(Number(r.lastInsertRowid)) });
});

app.put('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const cat = getCategoryById(id);
  if (!cat) return res.status(404).json({ error: 'not_found' });
  const nama = str(req.body?.nama_kategori) || cat.nama_kategori;
  const aktif = req.body?.aktif === undefined ? cat.aktif : req.body.aktif ? 1 : 0;
  db.prepare('UPDATE clothing_categories SET nama_kategori = ?, deskripsi_id = ?, deskripsi_en = ?, aktif = ? WHERE id_kategori = ?').run(
    nama,
    req.body?.deskripsi_id ?? cat.deskripsi_id ?? '',
    req.body?.deskripsi_en ?? cat.deskripsi_en ?? '',
    aktif,
    id
  );
  audit(req.user.id_user, 'update_category', String(id));
  res.json({ category: getCategoryById(id) });
});

app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const cat = getCategoryById(id);
  if (!cat) return res.status(404).json({ error: 'not_found' });
  const used = db.prepare('SELECT COUNT(*) AS n FROM recommendations WHERE id_kategori = ?').get(id).n;
  if (used > 0) return res.status(409).json({ error: 'category_in_use' });
  db.prepare('DELETE FROM clothing_categories WHERE id_kategori = ?').run(id);
  audit(req.user.id_user, 'delete_category', String(id));
  res.json({ ok: true });
});

app.post('/api/admin/size-charts', requireAdmin, (req, res) => {
  const idKategori = Number(req.body?.id_kategori);
  const ukuran = str(req.body?.ukuran).toUpperCase();
  const detail = req.body?.detail_ukuran;
  if (!getCategoryById(idKategori)) return res.status(404).json({ error: 'not_found' });
  if (!SIZES.includes(ukuran)) return res.status(400).json({ error: 'invalid_size' });
  if (!detail || typeof detail !== 'object' || Array.isArray(detail)) return res.status(400).json({ error: 'invalid_detail' });
  const exists = getSizeRow(idKategori, ukuran);
  if (exists) return res.status(409).json({ error: 'size_exists' });
  const maxOrder = db.prepare('SELECT COALESCE(MAX(urutan), 0) AS m FROM size_charts WHERE id_kategori = ?').get(idKategori).m;
  const r = db
    .prepare('INSERT INTO size_charts (id_kategori, ukuran, urutan, detail_ukuran) VALUES (?, ?, ?, ?)')
    .run(idKategori, ukuran, maxOrder + 1, JSON.stringify(detail));
  audit(req.user.id_user, 'create_size_chart', `${idKategori}:${ukuran}`);
  res.status(201).json({ size_chart: db.prepare('SELECT * FROM size_charts WHERE id_size = ?').get(Number(r.lastInsertRowid)) });
});

app.put('/api/admin/size-charts/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM size_charts WHERE id_size = ?').get(id);
  if (!row) return res.status(404).json({ error: 'not_found' });
  const detail = req.body?.detail_ukuran;
  if (!detail || typeof detail !== 'object' || Array.isArray(detail)) return res.status(400).json({ error: 'invalid_detail' });
  db.prepare('UPDATE size_charts SET detail_ukuran = ? WHERE id_size = ?').run(JSON.stringify(detail), id);
  audit(req.user.id_user, 'update_size_chart', String(id));
  res.json({ size_chart: db.prepare('SELECT * FROM size_charts WHERE id_size = ?').get(id) });
});

app.delete('/api/admin/size-charts/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM size_charts WHERE id_size = ?').get(id);
  if (!row) return res.status(404).json({ error: 'not_found' });
  const used = db.prepare('SELECT COUNT(*) AS n FROM recommendations WHERE id_size = ?').get(id).n;
  if (used > 0) return res.status(409).json({ error: 'size_in_use' });
  db.prepare('DELETE FROM size_charts WHERE id_size = ?').run(id);
  audit(req.user.id_user, 'delete_size_chart', String(id));
  res.json({ ok: true });
});

// color palettes
app.get('/api/admin/color-palettes', requireAdmin, (req, res) => {
  res.json({ palettes: listPalettes() });
});

app.post('/api/admin/color-palettes', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!isValidUndertone(b.undertone) || !isValidPreference(b.preferensi)) {
    return res.status(400).json({ error: 'invalid_palette_key' });
  }
  const nama_id = str(b.nama_id);
  const nama_en = str(b.nama_en) || nama_id;
  const hex = str(b.hex).toUpperCase();
  if (!nama_id) return res.status(400).json({ error: 'invalid_name' });
  if (!/^#[0-9A-F]{6}$/.test(hex)) return res.status(400).json({ error: 'invalid_hex' });
  const r = db
    .prepare(
      `INSERT INTO color_palettes (undertone, preferensi, nama_id, nama_en, hex, urutan, catatan_id, catatan_en)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(b.undertone, b.preferensi, nama_id, nama_en, hex, Number(b.urutan) || 99, str(b.catatan_id), str(b.catatan_en));
  audit(req.user.id_user, 'create_color_palette', `${b.undertone}/${b.preferensi}`);
  res.status(201).json({ palette: db.prepare('SELECT * FROM color_palettes WHERE id_palette = ?').get(Number(r.lastInsertRowid)) });
});

app.put('/api/admin/color-palettes/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM color_palettes WHERE id_palette = ?').get(id);
  if (!row) return res.status(404).json({ error: 'not_found' });
  const b = req.body || {};
  const hex = str(b.hex ?? row.hex).toUpperCase();
  if (!/^#[0-9A-F]{6}$/.test(hex)) return res.status(400).json({ error: 'invalid_hex' });
  db.prepare(
    `UPDATE color_palettes SET undertone=?, preferensi=?, nama_id=?, nama_en=?, hex=?, urutan=?, catatan_id=?, catatan_en=? WHERE id_palette=?`
  ).run(
    b.undertone ?? row.undertone,
    b.preferensi ?? row.preferensi,
    str(b.nama_id ?? row.nama_id) || row.nama_id,
    str(b.nama_en ?? row.nama_en) || row.nama_en,
    hex,
    Number(b.urutan ?? row.urutan) || row.urutan,
    b.catatan_id ?? row.catatan_id ?? '',
    b.catatan_en ?? row.catatan_en ?? '',
    id
  );
  audit(req.user.id_user, 'update_color_palette', String(id));
  res.json({ palette: db.prepare('SELECT * FROM color_palettes WHERE id_palette = ?').get(id) });
});

app.delete('/api/admin/color-palettes/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT id_palette FROM color_palettes WHERE id_palette = ?').get(id);
  if (!row) return res.status(404).json({ error: 'not_found' });
  db.prepare('DELETE FROM color_palettes WHERE id_palette = ?').run(id);
  audit(req.user.id_user, 'delete_color_palette', String(id));
  res.json({ ok: true });
});

// knowledge base
app.get('/api/admin/knowledge', requireAdmin, (req, res) => {
  res.json({ entries: db.prepare('SELECT * FROM knowledge_base ORDER BY id_kb').all() });
});

app.post('/api/admin/knowledge', requireAdmin, (req, res) => {
  const b = req.body || {};
  const judul_id = str(b.judul_id);
  const judul_en = str(b.judul_en) || judul_id;
  const konten_id = str(b.konten_id);
  const konten_en = str(b.konten_en) || konten_id;
  if (!judul_id || !konten_id) return res.status(400).json({ error: 'invalid_entry' });
  const r = db
    .prepare('INSERT INTO knowledge_base (kategori, judul_id, judul_en, konten_id, konten_en, keywords) VALUES (?, ?, ?, ?, ?, ?)')
    .run(str(b.kategori) || 'umum', judul_id, judul_en, konten_id, konten_en, str(b.keywords));
  invalidateKbIndex();
  audit(req.user.id_user, 'create_knowledge', judul_id);
  res.status(201).json({ entry: db.prepare('SELECT * FROM knowledge_base WHERE id_kb = ?').get(Number(r.lastInsertRowid)) });
});

app.put('/api/admin/knowledge/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM knowledge_base WHERE id_kb = ?').get(id);
  if (!row) return res.status(404).json({ error: 'not_found' });
  const b = req.body || {};
  db.prepare(
    `UPDATE knowledge_base SET kategori=?, judul_id=?, judul_en=?, konten_id=?, konten_en=?, keywords=?, updated_at=datetime('now') WHERE id_kb=?`
  ).run(
    str(b.kategori) || row.kategori,
    str(b.judul_id) || row.judul_id,
    str(b.judul_en) || row.judul_en,
    str(b.konten_id) || row.konten_id,
    str(b.konten_en) || row.konten_en,
    b.keywords ?? row.keywords ?? '',
    id
  );
  invalidateKbIndex();
  audit(req.user.id_user, 'update_knowledge', String(id));
  res.json({ entry: db.prepare('SELECT * FROM knowledge_base WHERE id_kb = ?').get(id) });
});

app.delete('/api/admin/knowledge/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT id_kb FROM knowledge_base WHERE id_kb = ?').get(id);
  if (!row) return res.status(404).json({ error: 'not_found' });
  db.prepare('DELETE FROM knowledge_base WHERE id_kb = ?').run(id);
  invalidateKbIndex();
  audit(req.user.id_user, 'delete_knowledge', String(id));
  res.json({ ok: true });
});

app.get('/api/admin/feedback', requireAdmin, (req, res) => {
  const rows = db
    .prepare(
      `SELECT f.id_feedback, f.penilaian, f.komentar, f.tanggal, u.nama, u.email, c.slug AS category_slug,
              r.ukuran, r.id_rekomendasi
       FROM feedback f
       JOIN recommendations r ON r.id_rekomendasi = f.id_rekomendasi
       JOIN users u ON u.id_user = r.id_user
       JOIN clothing_categories c ON c.id_kategori = r.id_kategori
       ORDER BY f.tanggal DESC, f.id_feedback DESC`
    )
    .all();
  res.json({ feedback: rows });
});

app.delete('/api/admin/feedback/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT id_feedback FROM feedback WHERE id_feedback = ?').get(id);
  if (!row) return res.status(404).json({ error: 'not_found' });
  db.prepare('DELETE FROM feedback WHERE id_feedback = ?').run(id);
  audit(req.user.id_user, 'delete_feedback', String(id));
  res.json({ ok: true });
});

app.get('/api/admin/model', requireAdmin, (req, res) => {
  res.json({ model: getModelInfo() });
});

// ---------------------------------------------------------------- static pages

app.use(express.static(PUBLIC_DIR, { index: false }));

const PAGES = {
  '/': 'index.html',
  '/login': 'login.html',
  '/register': 'register.html',
  '/recommend': 'recommend.html',
  '/history': 'history.html',
  '/profile': 'profile.html',
  '/chat': 'chat.html',
  '/admin': 'admin.html',
};
for (const [route, file] of Object.entries(PAGES)) {
  app.get(route, (req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, file));
  });
}

app.use('/api', (req, res) => res.status(404).json({ error: 'not_found' }));

app.use((err, req, res, next) => {
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'invalid_json' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'payload_too_large' });
  console.error('[FitFinder] Unhandled error:', err);
  res.status(500).json({ error: 'server_error' });
});

export { app };
export default app;

if (!process.env.VERCEL) {
  const server = app.listen(PORT, () => {
    console.log(`FitFinder server running at http://localhost:${PORT}`);
  });
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${PORT} is already in use. Set PORT to another value.`);
      process.exit(1);
    }
    throw err;
  });
}
