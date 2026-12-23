export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

export const CATEGORIES = [
  { slug: 'atasan', nama: 'Atasan', deskripsi_id: 'Kaos, kemeja, dan blus.', deskripsi_en: 'T-shirts, shirts, and blouses.' },
  { slug: 'celana', nama: 'Celana', deskripsi_id: 'Celana panjang, chino, dan jogger.', deskripsi_en: 'Trousers, chinos, and joggers.' },
  { slug: 'sweater', nama: 'Sweater', deskripsi_id: 'Sweater rajut dan knitwear.', deskripsi_en: 'Knit sweaters and knitwear.' },
  { slug: 'jaket', nama: 'Jaket', deskripsi_id: 'Jaket, outer, dan parka.', deskripsi_en: 'Jackets, outerwear, and parkas.' },
];

export const FIT_PREFERENCES = [
  { value: 'slim', label_id: 'Ramping (Slim)', label_en: 'Slim' },
  { value: 'regular', label_id: 'Reguler', label_en: 'Regular' },
  { value: 'relaxed', label_id: 'Longgar (Relaxed)', label_en: 'Relaxed' },
];

export const GENDERS = [
  { value: 'pria', label_id: 'Pria', label_en: 'Men' },
  { value: 'wanita', label_id: 'Wanita', label_en: 'Women' },
];

export const BODY_SHAPES = [
  { value: 'ramping', label_id: 'Ramping', label_en: 'Slim' },
  { value: 'sedang', label_id: 'Sedang', label_en: 'Average' },
  { value: 'berisi', label_id: 'Berisi', label_en: 'Fuller' },
];

export const SKIN_TONES = [
  { value: 'terang', label_id: 'Terang', label_en: 'Fair' },
  { value: 'sedang', label_id: 'Sedang', label_en: 'Medium' },
  { value: 'gelap', label_id: 'Gelap', label_en: 'Deep' },
];

export const UNDERTONES = [
  { value: 'hangat', label_id: 'Hangat (Warm)', label_en: 'Warm' },
  { value: 'dingin', label_id: 'Dingin (Cool)', label_en: 'Cool' },
  { value: 'netral', label_id: 'Netral', label_en: 'Neutral' },
  { value: 'zaitun', label_id: 'Zaitun (Olive)', label_en: 'Olive' },
];

export const PREFERENCES = [
  { value: 'netral', label_id: 'Netral & mudah dipadukan', label_en: 'Neutral & easy to match' },
  { value: 'berani', label_id: 'Berani & mencolok', label_en: 'Bold & statement' },
  { value: 'lembut', label_id: 'Lembut & pastel', label_en: 'Soft & pastel' },
  { value: 'monokrom', label_id: 'Monokrom', label_en: 'Monochrome' },
  { value: 'bumi', label_id: 'Warna bumi', label_en: 'Earth tones' },
];

export const SIZE_CHARTS = {
  atasan: {
    XS: { berat_min: 40, berat_max: 48, tinggi_min: 145, tinggi_max: 158, dada_min: 80, dada_max: 86 },
    S: { berat_min: 48, berat_max: 56, tinggi_min: 155, tinggi_max: 165, dada_min: 86, dada_max: 92 },
    M: { berat_min: 56, berat_max: 66, tinggi_min: 162, tinggi_max: 172, dada_min: 92, dada_max: 98 },
    L: { berat_min: 66, berat_max: 77, tinggi_min: 168, tinggi_max: 178, dada_min: 98, dada_max: 104 },
    XL: { berat_min: 77, berat_max: 89, tinggi_min: 173, tinggi_max: 183, dada_min: 104, dada_max: 110 },
    XXL: { berat_min: 89, berat_max: 110, tinggi_min: 178, tinggi_max: 200, dada_min: 110, dada_max: 116 },
  },
  celana: {
    XS: { berat_min: 40, berat_max: 48, tinggi_min: 145, tinggi_max: 158, pinggang_min: 68, pinggang_max: 74, pinggul_min: 88, pinggul_max: 93 },
    S: { berat_min: 48, berat_max: 56, tinggi_min: 155, tinggi_max: 165, pinggang_min: 74, pinggang_max: 80, pinggul_min: 93, pinggul_max: 99 },
    M: { berat_min: 56, berat_max: 66, tinggi_min: 162, tinggi_max: 172, pinggang_min: 80, pinggang_max: 87, pinggul_min: 99, pinggul_max: 104 },
    L: { berat_min: 66, berat_max: 77, tinggi_min: 168, tinggi_max: 178, pinggang_min: 87, pinggang_max: 93, pinggul_min: 104, pinggul_max: 110 },
    XL: { berat_min: 77, berat_max: 89, tinggi_min: 173, tinggi_max: 183, pinggang_min: 93, pinggang_max: 100, pinggul_min: 110, pinggul_max: 115 },
    XXL: { berat_min: 89, berat_max: 110, tinggi_min: 178, tinggi_max: 200, pinggang_min: 100, pinggang_max: 107, pinggul_min: 115, pinggul_max: 121 },
  },
  sweater: {
    XS: { berat_min: 37, berat_max: 45, tinggi_min: 145, tinggi_max: 158, dada_min: 84, dada_max: 90 },
    S: { berat_min: 45, berat_max: 53, tinggi_min: 155, tinggi_max: 165, dada_min: 90, dada_max: 96 },
    M: { berat_min: 53, berat_max: 63, tinggi_min: 162, tinggi_max: 172, dada_min: 96, dada_max: 103 },
    L: { berat_min: 63, berat_max: 74, tinggi_min: 168, tinggi_max: 178, dada_min: 103, dada_max: 109 },
    XL: { berat_min: 74, berat_max: 86, tinggi_min: 173, tinggi_max: 183, dada_min: 109, dada_max: 116 },
    XXL: { berat_min: 86, berat_max: 107, tinggi_min: 178, tinggi_max: 200, dada_min: 116, dada_max: 122 },
  },
  jaket: {
    XS: { berat_min: 35, berat_max: 43, tinggi_min: 145, tinggi_max: 158, dada_min: 88, dada_max: 95 },
    S: { berat_min: 43, berat_max: 51, tinggi_min: 155, tinggi_max: 165, dada_min: 95, dada_max: 102 },
    M: { berat_min: 51, berat_max: 61, tinggi_min: 162, tinggi_max: 172, dada_min: 102, dada_max: 109 },
    L: { berat_min: 61, berat_max: 72, tinggi_min: 168, tinggi_max: 178, dada_min: 109, dada_max: 116 },
    XL: { berat_min: 72, berat_max: 84, tinggi_min: 173, tinggi_max: 183, dada_min: 116, dada_max: 122 },
    XXL: { berat_min: 84, berat_max: 105, tinggi_min: 178, tinggi_max: 200, dada_min: 122, dada_max: 129 },
  },
};

const UNTERTONE_NOTES = {
  hangat: { id: 'Undertone hangat cocok dengan warna bernuansa krem, karamel, zaitun, dan terakota.', en: 'Warm undertones pair well with cream, caramel, olive, and terracotta.' },
  dingin: { id: 'Undertone dingin cocok dengan warna biru, navy, abu-abu, dan merah kebiruan.', en: 'Cool undertones pair well with blue, navy, gray, and blue-based reds.' },
  netral: { id: 'Undertone netral fleksibel dan dapat memakai hampir semua palet warna.', en: 'Neutral undertones are flexible and can wear almost any color palette.' },
  zaitun: { id: 'Undertone zaitun cocok dengan warna earthy, emerald, mustard, dan teal.', en: 'Olive undertones pair well with earthy tones, emerald, mustard, and teal.' },
};

const PALETTE_DEFS = {
  hangat: {
    netral: [['Cream', 'Cream', '#F5EBDD'], ['Warm Taupe', 'Warm Taupe', '#B8A18B'], ['Camel', 'Camel', '#C19A6B'], ['Charcoal', 'Charcoal', '#3B3B3B'], ['Off White', 'Off White', '#FAF6EE']],
    berani: [['Terracotta', 'Terracotta', '#C65D3B'], ['Mustard', 'Mustard', '#D4A017'], ['Coral', 'Coral', '#FF6F61'], ['Olive', 'Olive', '#6B7B3A'], ['Rust', 'Rust', '#9C4A2F']],
    lembut: [['Peach', 'Peach', '#F7C6B0'], ['Soft Butter', 'Soft Butter', '#F3E2A9'], ['Sage', 'Sage', '#B7C4A8'], ['Dusty Rose', 'Dusty Rose', '#E3B7B0'], ['Sand', 'Sand', '#E7D8C3']],
    monokrom: [['Ivory', 'Ivory', '#FAF3E3'], ['Caramel', 'Caramel', '#C58B4E'], ['Espresso', 'Espresso', '#4B3425'], ['Warm Brown', 'Warm Brown', '#7B5136'], ['Black Brown', 'Black Brown', '#2B1F19']],
    bumi: [['Olive', 'Olive', '#6B7B3A'], ['Terracotta', 'Terracotta', '#C65D3B'], ['Ochre', 'Ochre', '#C98A2E'], ['Forest', 'Forest', '#3F5B3A'], ['Clay', 'Clay', '#A8674E']],
  },
  dingin: {
    netral: [['Pure White', 'Pure White', '#FFFFFF'], ['Cool Gray', 'Cool Gray', '#9AA0A6'], ['Navy', 'Navy', '#1F2A44'], ['Slate', 'Slate', '#5B6770'], ['Black', 'Black', '#111111']],
    berani: [['Royal Blue', 'Royal Blue', '#1E4FD8'], ['Fuchsia', 'Fuchsia', '#C2185B'], ['Emerald', 'Emerald', '#0F8A5F'], ['Cobalt', 'Cobalt', '#0B4FD1'], ['Crimson', 'Crimson', '#D7263D']],
    lembut: [['Powder Blue', 'Powder Blue', '#BFD7EA'], ['Lavender', 'Lavender', '#D6C6E8'], ['Icy Pink', 'Icy Pink', '#F3D7E3'], ['Mint', 'Mint', '#C8E6D5'], ['Pearl', 'Pearl', '#F2F2F4']],
    monokrom: [['White', 'White', '#FFFFFF'], ['Silver', 'Silver', '#C9CDD2'], ['Slate Gray', 'Slate Gray', '#5B6770'], ['Charcoal', 'Charcoal', '#33373D'], ['Black', 'Black', '#0F1115']],
    bumi: [['Cool Olive', 'Cool Olive', '#7C8B6B'], ['Teal', 'Teal', '#2F6F73'], ['Blue Gray', 'Blue Gray', '#5F7A8A'], ['Deep Pine', 'Deep Pine', '#2E4F45'], ['Stone', 'Stone', '#8D8B86']],
  },
  netral: {
    netral: [['Off White', 'Off White', '#FAFAF8'], ['Light Gray', 'Light Gray', '#D9D9D9'], ['Navy', 'Navy', '#20293A'], ['Khaki', 'Khaki', '#B5A48B'], ['Black', 'Black', '#141414']],
    berani: [['True Red', 'True Red', '#E60012'], ['Royal Blue', 'Royal Blue', '#1E4FD8'], ['Emerald', 'Emerald', '#12805C'], ['Magenta', 'Magenta', '#C2185B'], ['Orange', 'Orange', '#F26B21']],
    lembut: [['Soft Beige', 'Soft Beige', '#EFE5D8'], ['Pastel Blue', 'Pastel Blue', '#C9DDF0'], ['Blush', 'Blush', '#F5D3D3'], ['Sage', 'Sage', '#C3D1B9'], ['Light Gray', 'Light Gray', '#E6E6E6']],
    monokrom: [['White', 'White', '#FFFFFF'], ['Gray', 'Gray', '#C4C4C4'], ['Charcoal', 'Charcoal', '#3A3A3A'], ['Black', 'Black', '#111111'], ['Taupe', 'Taupe', '#9B8B7A']],
    bumi: [['Olive', 'Olive', '#6E7F4E'], ['Khaki', 'Khaki', '#B5A48B'], ['Terracotta', 'Terracotta', '#C1664A'], ['Brown', 'Brown', '#6B4A34'], ['Sand', 'Sand', '#DCC9A8']],
  },
  zaitun: {
    netral: [['Ecru', 'Ecru', '#F2EAD8'], ['Olive Gray', 'Olive Gray', '#8A8C6A'], ['Navy', 'Navy', '#1F2A44'], ['Charcoal', 'Charcoal', '#383A36'], ['Cream', 'Cream', '#FBF4E6']],
    berani: [['Emerald', 'Emerald', '#0E7C5A'], ['Gold', 'Gold', '#C9A227'], ['Burnt Orange', 'Burnt Orange', '#D9622B'], ['Plum', 'Plum', '#7A2E4E'], ['Teal', 'Teal', '#0F6B73']],
    lembut: [['Pistachio', 'Pistachio', '#D6E0B8'], ['Warm Beige', 'Warm Beige', '#EADCC4'], ['Dusty Teal', 'Dusty Teal', '#A7C4C0'], ['Soft Coral', 'Soft Coral', '#F0B8A8'], ['Khaki', 'Khaki', '#D9CDB0']],
    monokrom: [['Ivory', 'Ivory', '#F7F1E3'], ['Taupe', 'Taupe', '#A99A85'], ['Olive', 'Olive', '#6E7355'], ['Espresso', 'Espresso', '#3E3229'], ['Black', 'Black', '#141414']],
    bumi: [['Olive', 'Olive', '#6E7F4E'], ['Moss', 'Moss', '#5B6B3A'], ['Terracotta', 'Terracotta', '#B85C3E'], ['Mustard', 'Mustard', '#C99A2E'], ['Brown', 'Brown', '#5C4030']],
  },
};

export function buildColorPaletteSeeds() {
  const rows = [];
  for (const [undertone, prefs] of Object.entries(PALETTE_DEFS)) {
    for (const [preferensi, colors] of Object.entries(prefs)) {
      colors.forEach(([nama_id, nama_en, hex], idx) => {
        rows.push({
          undertone,
          preferensi,
          nama_id,
          nama_en,
          hex,
          urutan: idx + 1,
          catatan_id: UNTERTONE_NOTES[undertone].id,
          catatan_en: UNTERTONE_NOTES[undertone].en,
        });
      });
    }
  }
  return rows;
}

export const SKIN_TONE_NOTES = {
  terang: { id: 'Kulit terang: warna dengan kontras sedang hingga kuat membantu wajah tetap tampak segar.', en: 'Fair skin: medium-to-high contrast colors help keep the complexion looking fresh.' },
  sedang: { id: 'Kulit sedang: warna hangat dan warna earthy umumnya memberi keseimbangan alami.', en: 'Medium skin: warm and earthy tones usually give a natural balance.' },
  gelap: { id: 'Kulit gelap: warna cerah, jenuh, dan terang menonjolkan kulit dengan indah.', en: 'Deep skin: bright, saturated, and light colors beautifully highlight the complexion.' },
};

export function buildKnowledgeBaseSeeds() {
  const entries = [
    {
      kategori: 'umum',
      judul_id: 'Apa itu FitFinder?',
      judul_en: 'What is FitFinder?',
      konten_id: 'FitFinder adalah sistem informasi yang membantu pelanggan memperkirakan ukuran pakaian dan menemukan rekomendasi warna berdasarkan data tubuh serta preferensi. FitFinder adalah konsep independen dan bukan produk resmi UNIQLO.',
      konten_en: 'FitFinder is an information system that helps shoppers estimate clothing sizes and find color recommendations based on body data and preferences. FitFinder is an independent concept and not an official UNIQLO product.',
      keywords: 'fitfinder, tentang, about, aplikasi, aplikasi apa, konsep, uniqlo',
    },
    {
      kategori: 'umum',
      judul_id: 'Apakah rekomendasi ukuran dijamin pas?',
      judul_en: 'Are the size recommendations guaranteed to fit?',
      konten_id: 'Tidak. Rekomendasi FitFinder adalah bantuan keputusan berdasarkan model dan data yang tersedia, bukan jaminan ukuran pasti pas. Ukuran antarproduk dapat berbeda sehingga selalu periksa tabel ukuran produk spesifik sebelum membeli.',
      konten_en: 'No. FitFinder recommendations are decision support based on the model and available data, not a guarantee of a perfect fit. Sizes can differ between products, so always check the specific product size chart before buying.',
      keywords: 'jaminan, guarantee, pasti pas, akurat, accuracy, yakin, percaya, salah ukuran, retur',
    },
    {
      kategori: 'umum',
      judul_id: 'Bagaimana cara kerja prediksi ukuran?',
      judul_en: 'How does the size prediction work?',
      konten_id: 'Sistem mengirim data tubuh yang valid ke model klasifikasi Random Forest yang sudah dilatih dengan dataset berlabel. Model mengeluarkan ukuran utama beserta skor probabilitas dan ukuran alternatif. Data yang kosong tidak akan diganti dengan angka sembarang; setiap kategori pakaian memakai model dan tabel ukuran sendiri.',
      konten_en: 'The system sends valid body data to a Random Forest classification model trained on a labeled dataset. The model outputs the main size with probability scores and alternative sizes. Missing data is never filled with arbitrary numbers; each clothing category uses its own model and size chart.',
      keywords: 'cara kerja, how, ai, model, machine learning, random forest, prediksi, probabilitas, klasifikasi, confidence',
    },
    {
      kategori: 'cara_ukur',
      judul_id: 'Cara mengukur lingkar dada',
      judul_en: 'How to measure your chest',
      konten_id: 'Lingkar dada diukur dengan meteran kain melingkari bagian dada paling penuh (di bawah ketiak) sejajar lantai. Tarik napas normal dan jangan menahan napas. Catat hasil dalam sentimeter. Jika tidak memiliki meteran, gunakan tali lalu ukur panjangnya dengan penggaris.',
      konten_en: 'Measure your chest with a soft tape around the fullest part of the chest (under the armpits), parallel to the floor. Breathe normally and do not hold your breath. Record the result in centimeters. If you do not have a tape measure, use a string and measure it against a ruler.',
      keywords: 'lingkar dada, chest, mengukur dada, cara ukur, measure, meteran, pita ukur',
    },
    {
      kategori: 'cara_ukur',
      judul_id: 'Cara mengukur lingkar pinggang',
      judul_en: 'How to measure your waist',
      konten_id: 'Lingkar pinggang diukur pada bagian paling ramping di atas pusar, biasanya tepat di atas tulang pinggul, sambil berdiri rileks dan tidak menyedot perut. Hindari mengukur di atas pakaian tebal.',
      konten_en: 'Measure your waist at the narrowest point above the navel, usually just above the hip bones, while standing relaxed and not sucking in your stomach. Avoid measuring over thick clothing.',
      keywords: 'lingkar pinggang, waist, cara ukur pinggang, mengukur pinggang, measure waist',
    },
    {
      kategori: 'cara_ukur',
      judul_id: 'Cara mengukur lingkar pinggul',
      judul_en: 'How to measure your hips',
      konten_id: 'Lingkar pinggul diukur melingkari bagian pinggul paling lebar, biasanya sekitar 18-20 cm di bawah pinggang, dengan kaki rapat dan posisi berdiri tegak.',
      konten_en: 'Measure your hips around the widest part of the hips, usually about 18-20 cm below the waist, with feet together and standing upright.',
      keywords: 'lingkar pinggul, hip, hips, pinggul, cara ukur pinggul, measure hips',
    },
    {
      kategori: 'cara_ukur',
      judul_id: 'Cara mengukur tinggi badan',
      judul_en: 'How to measure your height',
      konten_id: 'Tinggi badan diukur tanpa alas kaki, berdiri tegak dengan tumit menempel di dinding, pandangan lurus ke depan. Tandai puncak kepala di dinding lalu ukur dari lantai ke tanda tersebut. Gunakan satuan sentimeter.',
      konten_en: 'Measure your height barefoot, standing upright with heels against a wall, looking straight ahead. Mark the top of your head on the wall, then measure from the floor to the mark. Use centimeters.',
      keywords: 'tinggi badan, height, cara ukur tinggi, measure height, mengukur tinggi',
    },
    {
      kategori: 'fit',
      judul_id: 'Apa perbedaan fit Slim, Regular, dan Relaxed?',
      judul_en: 'What is the difference between Slim, Regular, and Relaxed fit?',
      konten_id: 'Fit Slim mengikuti bentuk tubuh lebih dekat dan cenderung terasa lebih ketat. Fit Regular adalah potongan standar dengan ruang gerak nyaman. Fit Relaxed atau longgar memberi ruang lebih di dada dan badan. Pilihan preferensi fit memengaruhi ukuran yang direkomendasikan, misalnya pengguna yang suka longgar cenderung mendapat satu ukuran lebih besar.',
      konten_en: 'Slim fit follows the body more closely and tends to feel tighter. Regular fit is a standard cut with comfortable room to move. Relaxed fit gives more room in the chest and body. Fit preference influences the recommended size; for example, users who prefer a looser feel tend to get one size larger.',
      keywords: 'fit, slim, regular, relaxed, longgar, ramping, potongan, preferensi, loose, tight, ketat',
    },
    {
      kategori: 'fit',
      judul_id: 'Kapan sebaiknya memilih ukuran alternatif?',
      judul_en: 'When should I choose an alternative size?',
      konten_id: 'Pilih ukuran alternatif (satu tingkat lebih kecil atau lebih besar) jika skor probabilitas ukuran utama rendah, jika kamu berada di batas atas atau bawah rentang ukuran, atau jika kamu ragu di antara dua ukuran. Periksa juga detail tabel ukuran kategori tersebut.',
      konten_en: 'Choose an alternative size (one step smaller or larger) if the main size probability score is low, if you are at the upper or lower end of the size range, or if you are undecided between two sizes. Also check the category size chart details.',
      keywords: 'alternatif, alternative, ukuran cadangan, ragu, antara dua ukuran, probabilitas rendah, bandingkan',
    },
    {
      kategori: 'metode',
      judul_id: 'Kapan menggunakan kuesioner atau pengukuran manual?',
      judul_en: 'When should I use the questionnaire or manual measurement?',
      konten_id: 'Gunakan pengukuran manual jika kamu mengetahui tinggi, berat, lingkar dada, pinggang, dan/atau pinggul; hasilnya lebih presisi karena fitur lengkap. Gunakan kuesioner jika kamu hanya mengetahui tinggi, berat, bentuk tubuh, dan preferensi fit. Kuesioner memberi estimasi yang berguna namun bisa kurang presisi dibanding pengukuran lengkap.',
      konten_en: 'Use manual measurement if you know your height, weight, chest, waist, and/or hips; results are more precise because more features are available. Use the questionnaire if you only know your height, weight, body shape, and fit preference. The questionnaire gives useful estimates but may be less precise than full measurements.',
      keywords: 'metode, method, kuesioner, questionnaire, manual, tanpa ukur, tidak tahu ukuran, estimasi',
    },
    {
      kategori: 'warna',
      judul_id: 'Bagaimana rekomendasi warna ditentukan?',
      judul_en: 'How are color recommendations determined?',
      konten_id: 'Rekomendasi warna memakai sistem aturan (rule-based), bukan Machine Learning. Palet disusun admin berdasarkan undertone (warm, cool, neutral, olive), warna kulit, dan preferensi pengguna. Hasilnya adalah saran, bukan ketentuan mutlak; pengguna tetap bebas memilih warna apa pun.',
      konten_en: 'Color recommendations use a rule-based system, not Machine Learning. Palettes are curated by admins based on undertone (warm, cool, neutral, olive), skin tone, and user preference. The result is a suggestion, not an absolute rule; users remain free to choose any color.',
      keywords: 'warna, color, warna kulit, undertone, palet, palette, rule based, rekomendasi warna, skin tone',
    },
    {
      kategori: 'warna',
      judul_id: 'Apa itu undertone?',
      judul_en: 'What is undertone?',
      konten_id: 'Undertone adalah warna dasar di bawah permukaan kulit yang memengaruhi warna apa yang membuat kulit tampak sehat. Hangat (warm) cenderung ke arah kuning/keemasan, dingin (cool) ke arah merah muda/biru, netral berada di antara keduanya, dan zaitun (olive) memiliki semburat hijau keemasan. Coba lihat urat pergelangan tangan di bawah cahaya alami: kebiruan menandakan dingin, kehijauan menandakan hangat, dan campuran keduanya menandakan netral.',
      konten_en: 'Undertone is the base color beneath the surface of your skin that affects which colors make your skin look healthy. Warm leans yellow/golden, cool leans pink/blue, neutral sits in between, and olive has a greenish-golden cast. Check the veins on your wrist under natural light: bluish suggests cool, greenish suggests warm, and a mix suggests neutral.',
      keywords: 'undertone, warm, cool, dingin, hangat, netral, zaitun, olive, urat, warna dasar kulit',
    },
    {
      kategori: 'privasi',
      judul_id: 'Bagaimana FitFinder menjaga data saya?',
      judul_en: 'How does FitFinder protect my data?',
      konten_id: 'Data tubuh dan riwayat rekomendasi hanya dapat diakses oleh akun kamu sendiri. Password disimpan dalam bentuk hash yang aman dan tidak pernah ditampilkan. Kamu dapat menghapus data profil tubuh, riwayat rekomendasi, dan akun kapan saja dari halaman Profil. FitFinder hanya mengumpulkan data minimum yang diperlukan untuk rekomendasi dan tidak meminta foto tubuh pada versi MVP.',
      konten_en: 'Body data and recommendation history are accessible only to your own account. Passwords are stored as secure hashes and are never displayed. You can delete body profile data, recommendation history, and your account at any time from the Profile page. FitFinder only collects the minimum data required for recommendations and does not request body photos in this MVP.',
      keywords: 'privasi, privacy, data, keamanan, security, hapus, delete, akun, password, aman, foto',
    },
    {
      kategori: 'akun',
      judul_id: 'Bagaimana cara mendaftar dan mengelola akun?',
      judul_en: 'How do I register and manage my account?',
      konten_id: 'Buat akun melalui halaman Daftar dengan nama, email, dan password minimal 8 karakter. Setelah login kamu dapat memperbarui profil tubuh, menyimpan preferensi warna, melihat riwayat rekomendasi, serta memberi umpan balik. Untuk keluar, klik tombol Keluar di pojok kanan atas.',
      konten_en: 'Create an account on the Register page with your name, email, and a password of at least 8 characters. After logging in you can update your body profile, save color preferences, view recommendation history, and give feedback. To sign out, click the Logout button in the top right corner.',
      keywords: 'daftar, register, akun, account, login, masuk, logout, keluar, password, profil',
    },
    {
      kategori: 'produk',
      judul_id: 'Kategori pakaian apa yang didukung?',
      judul_en: 'Which clothing categories are supported?',
      konten_id: 'MVP FitFinder mendukung empat kategori: Atasan (kaos, kemeja, blus), Celana (celana panjang, chino, jogger), Sweater (rajut/knitwear), dan Jaket (jaket, outer, parka). Setiap kategori memiliki tabel ukuran dan model prediksi tersendiri karena ukuran M pada tiap kategori tidak selalu sama.',
      konten_en: 'The FitFinder MVP supports four categories: Tops (T-shirts, shirts, blouses), Bottoms (trousers, chinos, joggers), Sweaters (knitwear), and Jackets (jackets, outerwear, parkas). Each category has its own size chart and prediction model because size M is not always the same across categories.',
      keywords: 'kategori, category, atasan, celana, sweater, jaket, produk, pakaian, size chart, tabel ukuran',
    },
  ];
  return entries;
}
