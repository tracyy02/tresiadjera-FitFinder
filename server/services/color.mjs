import { db, safeJson } from '../db.mjs';
import { UNDERTONES, PREFERENCES, SKIN_TONES, SKIN_TONE_NOTES } from '../seedData.mjs';

export function isValidUndertone(v) {
  return v === 'auto' || UNDERTONES.some((u) => u.value === v);
}
export function isValidPreference(v) {
  return PREFERENCES.some((p) => p.value === v);
}
export function isValidSkinTone(v) {
  return SKIN_TONES.some((s) => s.value === v);
}

const AUTO_UNDERTONE_BY_SKIN = { terang: 'dingin', sedang: 'netral', gelap: 'hangat' };

const AVOID_COLORS = {
  hangat: [
    { nama_id: 'Biru Es', nama_en: 'Icy Blue', hex: '#BFE9F5' },
    { nama_id: 'Fuchsia Neon', nama_en: 'Neon Fuchsia', hex: '#FF2D95' },
    { nama_id: 'Mint Dingin', nama_en: 'Cool Mint', hex: '#9FE8D8' },
  ],
  dingin: [
    { nama_id: 'Oranye Neon', nama_en: 'Neon Orange', hex: '#FF7A00' },
    { nama_id: 'Mustard Pekat', nama_en: 'Heavy Mustard', hex: '#D9A400' },
    { nama_id: 'Cokelat Oranye', nama_en: 'Orange Brown', hex: '#B5651D' },
  ],
  netral: [
    { nama_id: 'Hijau Neon', nama_en: 'Neon Green', hex: '#39FF14' },
    { nama_id: 'Merah Muda Panas', nama_en: 'Hot Pink', hex: '#FF1F8F' },
    { nama_id: 'Kuning Menyala', nama_en: 'Electric Yellow', hex: '#FFE600' },
  ],
  zaitun: [
    { nama_id: 'Lavender Dingin', nama_en: 'Cool Lavender', hex: '#C9B8E8' },
    { nama_id: 'Biru Bayi', nama_en: 'Baby Blue', hex: '#BFE0F5' },
    { nama_id: 'Pink Pastel Dingin', nama_en: 'Cool Pastel Pink', hex: '#F3C6D8' },
  ],
};

/**
 * Rule-based color recommendation (PRD FR-06 / section 6.4).
 * Palettes are maintained by admins in the color_palettes table.
 */
export function recommendColors({ warna_kulit, undertone, preferensi }) {
  const pref = isValidPreference(preferensi) ? preferensi : 'netral';
  const skin = isValidSkinTone(warna_kulit) ? warna_kulit : 'sedang';
  const auto = undertone === 'auto';
  let tone;
  if (auto) tone = AUTO_UNDERTONE_BY_SKIN[skin] || 'netral';
  else tone = UNDERTONES.some((u) => u.value === undertone) ? undertone : 'netral';

  const rows = db
    .prepare(
      'SELECT id_palette, nama_id, nama_en, hex, urutan FROM color_palettes WHERE undertone = ? AND preferensi = ? ORDER BY urutan, id_palette'
    )
    .all(tone, pref);

  let colors = rows.map((r) => ({ nama_id: r.nama_id, nama_en: r.nama_en, hex: r.hex }));

  if (skin === 'gelap' && colors.length > 1) {
    colors = [...colors].reverse();
  }

  const noteRow = rows.length
    ? db.prepare('SELECT catatan_id, catatan_en FROM color_palettes WHERE undertone = ? AND preferensi = ? LIMIT 1').get(tone, pref)
    : null;

  const autoNotes = {
    id: 'Karena undertone belum dipilih, sistem memperkirakannya otomatis dari warna kulit. Kamu bisa memilih undertone secara manual untuk saran yang lebih akurat.',
    en: 'Because no undertone was selected, the system estimated it automatically from your skin tone. You can pick an undertone manually for more accurate suggestions.',
  };

  return {
    rule_based: true,
    undertone: tone,
    undertone_auto: auto,
    preferensi: pref,
    warna_kulit: skin,
    colors,
    avoid: AVOID_COLORS[tone] || [],
    avoid_catatan: {
      id: 'Warna di bawah cenderung kurang menonjolkan warna kulit kamu. Ini saran opsional, bukan larangan.',
      en: 'The colors below tend to flatter your skin tone less. This is an optional suggestion, not a ban.',
    },
    catatan: {
      id: [noteRow?.catatan_id || '', SKIN_TONE_NOTES[skin].id, auto ? autoNotes.id : ''].filter(Boolean).join(' '),
      en: [noteRow?.catatan_en || '', SKIN_TONE_NOTES[skin].en, auto ? autoNotes.en : ''].filter(Boolean).join(' '),
    },
    disclaimer: {
      id: 'Palet ini adalah saran berbasis aturan, bukan ketentuan mutlak. Kamu tetap bebas memilih warna lain.',
      en: 'This palette is a rule-based suggestion, not an absolute rule. You are free to choose other colors.',
    },
  };
}

export function listPalettes() {
  const rows = db.prepare('SELECT * FROM color_palettes ORDER BY undertone, preferensi, urutan, id_palette').all();
  return rows.map((r) => ({ ...r }));
}

export function parsePaletteJson(text) {
  return safeJson(text, null);
}
