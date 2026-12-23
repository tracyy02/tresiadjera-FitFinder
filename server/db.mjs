import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import {
  CATEGORIES,
  SIZE_CHARTS,
  SIZES,
  buildColorPaletteSeeds,
  buildKnowledgeBaseSeeds,
} from './seedData.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const defaultDbPath = IS_SERVERLESS ? path.join('/tmp', 'fitfinder.db') : path.join(DATA_DIR, 'fitfinder.db');

export const DB_PATH = process.env.FITFINDER_DB || defaultDbPath;
if (!fs.existsSync(path.dirname(DB_PATH))) {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
}
export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA foreign_keys = ON;');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id_user INTEGER PRIMARY KEY AUTOINCREMENT,
  nama TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  id_user INTEGER NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS body_profiles (
  id_profile INTEGER PRIMARY KEY AUTOINCREMENT,
  id_user INTEGER NOT NULL UNIQUE REFERENCES users(id_user) ON DELETE CASCADE,
  tinggi REAL, berat REAL, lingkar_dada REAL, lingkar_pinggang REAL, lingkar_pinggul REAL,
  metode_input TEXT DEFAULT 'manual',
  gender TEXT, bentuk_tubuh TEXT, fit_preference TEXT DEFAULT 'regular',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS clothing_categories (
  id_kategori INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  nama_kategori TEXT NOT NULL,
  deskripsi_id TEXT,
  deskripsi_en TEXT,
  aktif INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS size_charts (
  id_size INTEGER PRIMARY KEY AUTOINCREMENT,
  id_kategori INTEGER NOT NULL REFERENCES clothing_categories(id_kategori) ON DELETE CASCADE,
  ukuran TEXT NOT NULL,
  urutan INTEGER NOT NULL DEFAULT 0,
  detail_ukuran TEXT NOT NULL DEFAULT '{}',
  UNIQUE(id_kategori, ukuran)
);
CREATE TABLE IF NOT EXISTS color_profiles (
  id_color INTEGER PRIMARY KEY AUTOINCREMENT,
  id_user INTEGER NOT NULL UNIQUE REFERENCES users(id_user) ON DELETE CASCADE,
  warna_kulit TEXT, undertone TEXT, preferensi TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS color_palettes (
  id_palette INTEGER PRIMARY KEY AUTOINCREMENT,
  undertone TEXT NOT NULL,
  preferensi TEXT NOT NULL,
  nama_id TEXT NOT NULL,
  nama_en TEXT NOT NULL,
  hex TEXT NOT NULL,
  urutan INTEGER NOT NULL DEFAULT 0,
  catatan_id TEXT,
  catatan_en TEXT
);
CREATE TABLE IF NOT EXISTS recommendations (
  id_rekomendasi INTEGER PRIMARY KEY AUTOINCREMENT,
  id_user INTEGER NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
  id_kategori INTEGER NOT NULL REFERENCES clothing_categories(id_kategori),
  id_size INTEGER REFERENCES size_charts(id_size),
  ukuran TEXT,
  id_color INTEGER,
  confidence_score REAL,
  model_version TEXT,
  metode_input TEXT,
  fit_preference TEXT,
  alternatif TEXT DEFAULT '[]',
  distribusi TEXT DEFAULT '[]',
  input_snapshot TEXT DEFAULT '{}',
  warna_rekomendasi TEXT,
  tanggal TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS feedback (
  id_feedback INTEGER PRIMARY KEY AUTOINCREMENT,
  id_rekomendasi INTEGER NOT NULL REFERENCES recommendations(id_rekomendasi) ON DELETE CASCADE,
  penilaian INTEGER NOT NULL,
  komentar TEXT,
  tanggal TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS knowledge_base (
  id_kb INTEGER PRIMARY KEY AUTOINCREMENT,
  kategori TEXT NOT NULL DEFAULT 'umum',
  judul_id TEXT NOT NULL,
  judul_en TEXT NOT NULL,
  konten_id TEXT NOT NULL,
  konten_en TEXT NOT NULL,
  keywords TEXT DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS chatbot_logs (
  id_log INTEGER PRIMARY KEY AUTOINCREMENT,
  id_user INTEGER REFERENCES users(id_user) ON DELETE SET NULL,
  pertanyaan TEXT,
  jawaban TEXT,
  sumber TEXT,
  provider TEXT,
  tanggal TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value TEXT
);
CREATE TABLE IF NOT EXISTS audit_logs (
  id_audit INTEGER PRIMARY KEY AUTOINCREMENT,
  id_user INTEGER REFERENCES users(id_user) ON DELETE SET NULL,
  aksi TEXT NOT NULL,
  detail TEXT,
  tanggal TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

db.exec(SCHEMA);

export function audit(idUser, aksi, detail = '') {
  try {
    db.prepare('INSERT INTO audit_logs (id_user, aksi, detail) VALUES (?, ?, ?)').run(
      idUser ?? null,
      aksi,
      typeof detail === 'string' ? detail : JSON.stringify(detail)
    );
  } catch {
    // audit logging must never crash the request
  }
}

function chartKnowledgeEntry(category, chart) {
  const linesId = [];
  const linesEn = [];
  for (const size of SIZES) {
    const d = chart[size];
    if (!d) continue;
    const baseId = `berat ${d.berat_min}-${d.berat_max} kg, tinggi ${d.tinggi_min}-${d.tinggi_max} cm`;
    const baseEn = `weight ${d.berat_min}-${d.berat_max} kg, height ${d.tinggi_min}-${d.tinggi_max} cm`;
    if (d.dada_min !== undefined) {
      linesId.push(`${size}: ${baseId}, lingkar dada ${d.dada_min}-${d.dada_max} cm`);
      linesEn.push(`${size}: ${baseEn}, chest ${d.dada_min}-${d.dada_max} cm`);
    } else {
      linesId.push(`${size}: ${baseId}, lingkar pinggang ${d.pinggang_min}-${d.pinggang_max} cm, lingkar pinggul ${d.pinggul_min}-${d.pinggul_max} cm`);
      linesEn.push(`${size}: ${baseEn}, waist ${d.pinggang_min}-${d.pinggang_max} cm, hip ${d.pinggul_min}-${d.pinggul_max} cm`);
    }
  }
  const namaId = category.nama;
  const namaEn = { atasan: 'Tops', celana: 'Bottoms', sweater: 'Sweaters', jaket: 'Jackets' }[category.slug] || category.slug;
  return {
    kategori: 'tabel_ukuran',
    judul_id: `Tabel ukuran kategori ${namaId}`,
    judul_en: `${namaEn} size chart`,
    konten_id: `Tabel ukuran ${namaId} (berat dalam kg, ukuran tubuh dalam cm): ${linesId.join('; ')}. Ukuran dapat berbeda antarproduk; selalu periksa tabel ukuran produk yang akan dibeli.`,
    konten_en: `${namaEn} size chart (weight in kg, body measurements in cm): ${linesEn.join('; ')}. Sizes can differ between products; always check the size chart of the specific product you are buying.`,
    keywords: `tabel ukuran ${category.slug} size chart ${namaId} ${namaEn} ukuran ${category.slug} ${category.slug} size`,
  };
}

function refreshChartKnowledge() {
  db.prepare("DELETE FROM knowledge_base WHERE kategori = 'tabel_ukuran'").run();
  const insertKb = db.prepare(
    `INSERT INTO knowledge_base (kategori, judul_id, judul_en, konten_id, konten_en, keywords)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  for (const cat of CATEGORIES) {
    const entry = chartKnowledgeEntry(cat, SIZE_CHARTS[cat.slug]);
    insertKb.run(entry.kategori, entry.judul_id, entry.judul_en, entry.konten_id, entry.konten_en, entry.keywords);
  }
}

export function seedDatabase() {
  const catCount = db.prepare('SELECT COUNT(*) AS n FROM clothing_categories').get().n;
  if (catCount === 0) {
    const insertCat = db.prepare(
      'INSERT INTO clothing_categories (slug, nama_kategori, deskripsi_id, deskripsi_en) VALUES (?, ?, ?, ?)'
    );
    const insertChart = db.prepare(
      'INSERT INTO size_charts (id_kategori, ukuran, urutan, detail_ukuran) VALUES (?, ?, ?, ?)'
    );
    for (const cat of CATEGORIES) {
      const res = insertCat.run(cat.slug, cat.nama, cat.deskripsi_id, cat.deskripsi_en);
      const idKategori = Number(res.lastInsertRowid);
      const chart = SIZE_CHARTS[cat.slug];
      SIZES.forEach((size, idx) => {
        if (chart[size]) {
          insertChart.run(idKategori, size, idx + 1, JSON.stringify(chart[size]));
        }
      });
    }
  }

  const paletteCount = db.prepare('SELECT COUNT(*) AS n FROM color_palettes').get().n;
  if (paletteCount === 0) {
    const insertPalette = db.prepare(
      `INSERT INTO color_palettes (undertone, preferensi, nama_id, nama_en, hex, urutan, catatan_id, catatan_en)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const row of buildColorPaletteSeeds()) {
      insertPalette.run(
        row.undertone,
        row.preferensi,
        row.nama_id,
        row.nama_en,
        row.hex,
        row.urutan,
        row.catatan_id,
        row.catatan_en
      );
    }
  }

  const kbCount = db.prepare('SELECT COUNT(*) AS n FROM knowledge_base').get().n;
  if (kbCount === 0) {
    const insertKb = db.prepare(
      `INSERT INTO knowledge_base (kategori, judul_id, judul_en, konten_id, konten_en, keywords)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    for (const entry of buildKnowledgeBaseSeeds()) {
      insertKb.run(entry.kategori, entry.judul_id, entry.judul_en, entry.konten_id, entry.konten_en, entry.keywords || '');
    }
    for (const cat of CATEGORIES) {
      const chart = SIZE_CHARTS[cat.slug];
      const entry = chartKnowledgeEntry(cat, chart);
      insertKb.run(entry.kategori, entry.judul_id, entry.judul_en, entry.konten_id, entry.konten_en, entry.keywords);
    }
  }

  const userCount = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  if (userCount === 0) {
    const insertUser = db.prepare('INSERT INTO users (nama, email, password_hash, role) VALUES (?, ?, ?, ?)');
    const adminPassword = process.env.ADMIN_PASSWORD || 'Admin12345!';
    insertUser.run('Administrator FitFinder', 'admin@fitfinder.id', bcrypt.hashSync(adminPassword, 10), 'admin');
    const demoPassword = process.env.DEMO_PASSWORD || 'Demo12345!';
    insertUser.run('Demo Pelanggan', 'demo@fitfinder.id', bcrypt.hashSync(demoPassword, 10), 'customer');
  }

  const chartVersion = db.prepare("SELECT value FROM app_meta WHERE key = 'size_charts_version'").get()?.value;
  if (chartVersion !== '2') {
    const updateChart = db.prepare('UPDATE size_charts SET detail_ukuran = ? WHERE id_kategori = ? AND ukuran = ?');
    for (const cat of CATEGORIES) {
      const catRow = getCategoryBySlug(cat.slug);
      if (!catRow) continue;
      const chart = SIZE_CHARTS[cat.slug];
      for (const size of SIZES) {
        if (chart[size]) updateChart.run(JSON.stringify(chart[size]), catRow.id_kategori, size);
      }
    }
    refreshChartKnowledge();
    db.prepare(
      "INSERT INTO app_meta (key, value) VALUES ('size_charts_version', '2') ON CONFLICT(key) DO UPDATE SET value = '2'"
    ).run();
  }
}

export function getCategoryBySlug(slug) {
  return db.prepare('SELECT * FROM clothing_categories WHERE slug = ?').get(slug);
}

export function getCategoryById(id) {
  return db.prepare('SELECT * FROM clothing_categories WHERE id_kategori = ?').get(id);
}

export function getSizeRow(idKategori, ukuran) {
  return db.prepare('SELECT * FROM size_charts WHERE id_kategori = ? AND ukuran = ?').get(idKategori, ukuran);
}

export function listCategoriesWithCharts() {
  const cats = db.prepare('SELECT * FROM clothing_categories ORDER BY id_kategori').all();
  return cats.map((cat) => {
    const charts = db
      .prepare('SELECT * FROM size_charts WHERE id_kategori = ? ORDER BY urutan')
      .all(cat.id_kategori)
      .map((row) => ({ ...row, detail_ukuran: safeJson(row.detail_ukuran, {}) }));
    return { ...cat, size_charts: charts };
  });
}

export function safeJson(text, fallback) {
  try {
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

seedDatabase();
