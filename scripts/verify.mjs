const BASE = process.env.BASE_URL || 'http://localhost:3000';

let passed = 0;
let failed = 0;

function check(name, cond, extra = '') {
  if (cond) {
    passed++;
    console.log(`  ok  ${name}`);
  } else {
    failed++;
    console.log(`FAIL  ${name} ${extra}`);
  }
}

class Client {
  constructor() {
    this.cookie = '';
  }
  async req(path, { method = 'GET', body } = {}) {
    const res = await fetch(BASE + '/api' + path, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(this.cookie ? { Cookie: this.cookie } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) this.cookie = setCookie.split(';')[0];
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    return { status: res.status, data };
  }
}

async function main() {
  const stamp = Date.now();
  const customer = new Client();
  const admin = new Client();
  const guest = new Client();

  console.log('\n1) Meta & pages');
  {
    const meta = await guest.req('/meta');
    check('GET /api/meta returns 4 categories', meta.status === 200 && meta.data.categories.length === 4);
    check('meta has size charts', meta.data.categories.every((c) => c.size_charts.length === 6));
    const atasanChart = meta.data.categories.find((c) => c.slug === 'atasan');
    const atasanM = atasanChart.size_charts.find((s) => s.ukuran === 'M').detail_ukuran;
    check(
      'atasan chart uses new weight/height/chest data',
      atasanM.berat_min === 56 && atasanM.berat_max === 66 && atasanM.tinggi_min === 162 && atasanM.tinggi_max === 172 && atasanM.dada_min === 92 && atasanM.dada_max === 98 && atasanM.panjang_badan === undefined
    );
    const celanaChart = meta.data.categories.find((c) => c.slug === 'celana');
    const celanaXL = celanaChart.size_charts.find((s) => s.ukuran === 'XXL').detail_ukuran;
    check(
      'celana chart uses new XXL ranges',
      celanaXL.berat_min === 89 && celanaXL.berat_max === 110 && celanaXL.tinggi_min === 178 && celanaXL.tinggi_max === 200 && celanaXL.pinggang_min === 100 && celanaXL.pinggang_max === 107 && celanaXL.pinggul_min === 115 && celanaXL.pinggul_max === 121
    );
    for (const p of ['/', '/login', '/register', '/recommend', '/history', '/profile', '/chat', '/admin']) {
      const r = await fetch(BASE + p);
      check(`GET ${p} returns 200`, r.status === 200);
    }
  }

  console.log('\n2) Auth & profile isolation');
  const email = `verify_${stamp}@test.local`;
  {
    const r1 = await customer.req('/auth/register', { method: 'POST', body: { nama: 'Verify User', email, password: 'short' } });
    check('register rejects short password', r1.status === 400 && r1.data.error === 'invalid_password');
    const r2 = await customer.req('/auth/register', { method: 'POST', body: { nama: 'Verify User', email, password: 'Verify12345!' } });
    check('register succeeds', r2.status === 201 && r2.data.user.email === email);
    check('registered as customer', r2.data.user.role === 'customer');
    const r3 = await guest.req('/auth/register', { method: 'POST', body: { nama: 'Dup', email, password: 'Verify12345!' } });
    check('duplicate email rejected', r3.status === 409 && r3.data.error === 'email_taken');

    const me = await customer.req('/auth/me');
    check('session cookie works (/auth/me)', me.status === 200 && me.data.user.email === email);

    const other = new Client();
    await other.req('/auth/register', { method: 'POST', body: { nama: 'Other User', email: `other_${stamp}@test.local`, password: 'Other12345!' } });
    const otherHistory = await other.req('/history');
    check('new user has empty history', otherHistory.status === 200 && otherHistory.data.history.length === 0);

    const bad = await guest.req('/auth/login', { method: 'POST', body: { email, password: 'wrongpassword' } });
    check('login rejects wrong password', bad.status === 401);

    const prof = await customer.req('/profile', {
      method: 'PUT',
      body: { tinggi: 174, berat: 68, lingkar_dada: 96, lingkar_pinggang: 82, lingkar_pinggul: 96, gender: 'pria', bentuk_tubuh: 'sedang', fit_preference: 'regular', warna_kulit: 'sedang', undertone: 'hangat', preferensi: 'netral' },
    });
    check('PUT /profile saves body + color', prof.status === 200 && prof.data.body_profile.tinggi === 174 && prof.data.color_profile.undertone === 'hangat');
    const profInvalid = await customer.req('/profile', { method: 'PUT', body: { tinggi: 999 } });
    check('PUT /profile rejects out-of-range', profInvalid.status === 400 && profInvalid.data.error === 'invalid_range');
    const roleChange = await customer.req('/admin/stats');
    check('customer blocked from admin API', roleChange.status === 403);
  }

  console.log('\n3) Size prediction (ML model)');
  let recId = null;
  {
    const guestTry = await guest.req('/recommend', { method: 'POST', body: { method: 'manual', category: 'atasan', input: { tinggi: 174, berat: 68, gender: 'pria', lingkar_dada: 96, fit_preference: 'regular' } } });
    check('guest can try recommendation without login (not saved)', guestTry.status === 201 && guestTry.data.recommendation.saved === false && guestTry.data.recommendation.id_rekomendasi === null);
    const guestHistory = await guest.req('/history');
    check('guest still cannot access history API', guestHistory.status === 401);
    const unauthWrong = await guest.req('/recommend', { method: 'POST', body: { method: 'manual', category: 'atasan', input: { fit_preference: 'regular' } } });
    check('guest prediction still validates input', unauthWrong.status === 400 && unauthWrong.data.error === 'missing_fields');

    const missing = await customer.req('/recommend', { method: 'POST', body: { method: 'manual', category: 'atasan', input: { fit_preference: 'regular' } } });
    check('missing fields rejected', missing.status === 400 && missing.data.error === 'missing_fields' && missing.data.missing.includes('tinggi') && missing.data.missing.includes('gender'));
    const missingGender = await customer.req('/recommend', { method: 'POST', body: { method: 'manual', category: 'atasan', input: { tinggi: 174, berat: 68, lingkar_dada: 96, fit_preference: 'regular' } } });
    check('manual requires gender', missingGender.status === 400 && missingGender.data.error === 'missing_fields' && missingGender.data.missing.includes('gender'));
    const range = await customer.req('/recommend', { method: 'POST', body: { method: 'manual', category: 'atasan', input: { tinggi: 300, berat: 68, gender: 'pria', lingkar_dada: 96, fit_preference: 'regular' } } });
    check('out-of-range rejected', range.status === 400 && range.data.error === 'invalid_range');

    const okTop = await customer.req('/recommend', {
      method: 'POST',
      body: { method: 'manual', category: 'atasan', input: { tinggi: 174, berat: 68, gender: 'pria', lingkar_dada: 96, fit_preference: 'regular' } },
    });
    check('manual atasan returns size + confidence', okTop.status === 201 && ['XS', 'S', 'M', 'L', 'XL', 'XXL'].includes(okTop.data.recommendation.ukuran) && okTop.data.recommendation.confidence > 0);
    check('logged-in recommendation is saved', okTop.data.recommendation.saved === true && typeof okTop.data.recommendation.id_rekomendasi === 'number');
    check('prediction has model_version', okTop.data.recommendation.model_version === '1.4.0');
    check('prediction includes alternatives array', Array.isArray(okTop.data.recommendation.alternatives));
    check('color from saved profile attached', okTop.data.recommendation.color && okTop.data.recommendation.color.colors.length === 5);
    recId = okTop.data.recommendation.id_rekomendasi;

    const bigger = await customer.req('/recommend', {
      method: 'POST',
      body: { method: 'manual', category: 'atasan', input: { tinggi: 185, berat: 95, gender: 'pria', lingkar_dada: 112, fit_preference: 'relaxed' } },
    });
    const smaller = await customer.req('/recommend', {
      method: 'POST',
      body: { method: 'manual', category: 'atasan', input: { tinggi: 155, berat: 45, gender: 'wanita', lingkar_dada: 80, fit_preference: 'slim' } },
    });
    const order = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
    check(
      'larger body predicts larger size than smaller body',
      bigger.status === 201 &&
        smaller.status === 201 &&
        order.indexOf(bigger.data.recommendation.ukuran) > order.indexOf(smaller.data.recommendation.ukuran),
      `(bigger=${bigger.data?.recommendation?.ukuran}, smaller=${smaller.data?.recommendation?.ukuran})`
    );

    const celana = await customer.req('/recommend', {
      method: 'POST',
      body: { method: 'manual', category: 'celana', input: { tinggi: 174, berat: 68, gender: 'pria', lingkar_pinggang: 82, lingkar_pinggul: 96, fit_preference: 'regular' } },
    });
    check('manual celana works with waist+hip', celana.status === 201 && celana.data.recommendation.size_detail.pinggang_min !== undefined);
    const celanaWaist = await customer.req('/recommend', {
      method: 'POST',
      body: { method: 'manual', category: 'celana', input: { tinggi: 174, berat: 68, gender: 'pria', lingkar_pinggang: 82, fit_preference: 'regular' } },
    });
    check('celana waist-only works', celanaWaist.status === 201 && celanaWaist.data.recommendation.model_key === 'bottom_waist');
    const celanaHip = await customer.req('/recommend', {
      method: 'POST',
      body: { method: 'manual', category: 'celana', input: { tinggi: 174, berat: 68, gender: 'pria', lingkar_pinggul: 96, fit_preference: 'regular' } },
    });
    check('celana hip-only works', celanaHip.status === 201 && celanaHip.data.recommendation.model_key === 'bottom_hip');
    const celanaNone = await customer.req('/recommend', {
      method: 'POST',
      body: { method: 'manual', category: 'celana', input: { tinggi: 174, berat: 68, gender: 'pria', fit_preference: 'regular' } },
    });
    check('celana without waist/hip rejected', celanaNone.status === 400 && celanaNone.data.error === 'missing_fields');

    const q = await customer.req('/recommend', {
      method: 'POST',
      body: { method: 'questionnaire', category: 'sweater', input: { tinggi: 170, berat: 65, gender: 'pria', bentuk_tubuh: 'sedang', fit_preference: 'regular' } },
    });
    check('questionnaire works and returns warning', q.status === 201 && q.data.recommendation.warnings.includes('questionnaire_estimate'));

    const tableCases = [
      ['atasan', 'XS', { tinggi: 150, berat: 44, lingkar_dada: 83 }],
      ['atasan', 'S', { tinggi: 160, berat: 52, lingkar_dada: 89 }],
      ['atasan', 'M', { tinggi: 167, berat: 60, lingkar_dada: 95 }],
      ['atasan', 'L', { tinggi: 173, berat: 71, lingkar_dada: 101 }],
      ['atasan', 'XL', { tinggi: 178, berat: 83, lingkar_dada: 107 }],
      ['atasan', 'XXL', { tinggi: 188, berat: 100, lingkar_dada: 113 }],
      ['celana', 'XS', { tinggi: 150, berat: 44, lingkar_pinggang: 71, lingkar_pinggul: 90 }],
      ['celana', 'S', { tinggi: 160, berat: 52, lingkar_pinggang: 77, lingkar_pinggul: 96 }],
      ['celana', 'M', { tinggi: 167, berat: 60, lingkar_pinggang: 84, lingkar_pinggul: 101 }],
      ['celana', 'L', { tinggi: 173, berat: 71, lingkar_pinggang: 90, lingkar_pinggul: 107 }],
      ['celana', 'XL', { tinggi: 178, berat: 83, lingkar_pinggang: 97, lingkar_pinggul: 113 }],
      ['celana', 'XXL', { tinggi: 188, berat: 100, lingkar_pinggang: 104, lingkar_pinggul: 118 }],
      ['sweater', 'XS', { tinggi: 150, berat: 41, lingkar_dada: 87 }],
      ['sweater', 'M', { tinggi: 167, berat: 58, lingkar_dada: 100 }],
      ['sweater', 'L', { tinggi: 173, berat: 68, lingkar_dada: 106 }],
      ['sweater', 'XXL', { tinggi: 188, berat: 96, lingkar_dada: 119 }],
      ['jaket', 'XS', { tinggi: 150, berat: 39, lingkar_dada: 92 }],
      ['jaket', 'M', { tinggi: 167, berat: 56, lingkar_dada: 105 }],
      ['jaket', 'L', { tinggi: 173, berat: 66, lingkar_dada: 113 }],
      ['jaket', 'XXL', { tinggi: 188, berat: 95, lingkar_dada: 126 }],
    ];
    const tableResults = [];
    for (const [category, expected, input] of tableCases) {
      const res = await customer.req('/recommend', {
        method: 'POST',
        body: { method: 'manual', category, input: { ...input, gender: 'pria', fit_preference: 'regular' } },
      });
      tableResults.push({ category, expected, got: res.data?.recommendation?.ukuran, status: res.status });
    }
    const mismatches = tableResults.filter((r) => r.status !== 201 || r.got !== r.expected);
    check(
      'all size chart rows match recommendations (20 cases)',
      mismatches.length === 0,
      mismatches.length ? JSON.stringify(mismatches) : ''
    );
    const qTable = await customer.req('/recommend', {
      method: 'POST',
      body: { method: 'questionnaire', category: 'atasan', input: { tinggi: 167, berat: 60, gender: 'pria', bentuk_tubuh: 'sedang', fit_preference: 'regular' } },
    });
    check('questionnaire matches size chart row (M)', qTable.status === 201 && qTable.data.recommendation.ukuran === 'M');

    const fitRec = async (category, input, method = 'manual') =>
      (await customer.req('/recommend', { method: 'POST', body: { method, category, input } })).data?.recommendation?.ukuran;
    const upperBody = { tinggi: 170, berat: 64, lingkar_dada: 97, gender: 'pria' };
    const lowerBody = { tinggi: 164, berat: 58, lingkar_dada: 93, gender: 'pria' };
    check('regular fit at upper boundary returns M', (await fitRec('atasan', { ...upperBody, fit_preference: 'regular' })) === 'M');
    check('relaxed fit at upper boundary sizes up to L (loose, not oversized)', (await fitRec('atasan', { ...upperBody, fit_preference: 'relaxed' })) === 'L');
    check('relaxed fit at lower boundary stays M (not oversized)', (await fitRec('atasan', { ...lowerBody, fit_preference: 'relaxed' })) === 'M');
    check('slim fit at lower boundary sizes down to S', (await fitRec('atasan', { ...lowerBody, fit_preference: 'slim' })) === 'S');
    check('relaxed fit mid-body stays M', (await fitRec('atasan', { tinggi: 167, berat: 60, lingkar_dada: 95, gender: 'pria', fit_preference: 'relaxed' })) === 'M');
    check(
      'relaxed fit celana at upper boundary sizes up to L',
      (await fitRec('celana', { tinggi: 170, berat: 64, lingkar_pinggang: 86, lingkar_pinggul: 103, gender: 'pria', fit_preference: 'relaxed' })) === 'L'
    );

    const color = await customer.req('/recommend/color', { method: 'POST', body: { warna_kulit: 'gelap', undertone: 'hangat', preferensi: 'berani' } });
    check('color recommendation rule-based returns 5 colors', color.status === 200 && color.data.color.colors.length === 5 && color.data.color.rule_based === true);
    check('color recommendation includes avoid suggestions', Array.isArray(color.data.color.avoid) && color.data.color.avoid.length === 3);
    const colorAuto = await customer.req('/recommend/color', { method: 'POST', body: { warna_kulit: 'gelap', undertone: 'auto', preferensi: 'netral' } });
    check('auto undertone resolves from skin tone', colorAuto.status === 200 && colorAuto.data.color.undertone === 'hangat' && colorAuto.data.color.undertone_auto === true);
    const colorInvalid = await customer.req('/recommend/color', { method: 'POST', body: { warna_kulit: 'x', undertone: 'y', preferensi: 'z' } });
    check('color rejects invalid input', colorInvalid.status === 400);
  }

  console.log('\n4) History & feedback');
  {
    const hist = await customer.req('/history');
    check('history has saved recommendations', hist.status === 200 && hist.data.history.length >= 4);
    check('history newest first', hist.data.history[0].id_rekomendasi >= hist.data.history[hist.data.history.length - 1].id_rekomendasi);
    check('history includes color + input snapshot', hist.data.history.some((h) => h.warna_rekomendasi && h.input_snapshot));

    const fb = await customer.req('/feedback', { method: 'POST', body: { id_rekomendasi: recId, penilaian: 5, komentar: 'Pas sekali!' } });
    check('feedback submit works', fb.status === 201 && fb.data.feedback.penilaian === 5);
    const fbUpdate = await customer.req('/feedback', { method: 'POST', body: { id_rekomendasi: recId, penilaian: 4, komentar: 'Cukup pas' } });
    check('feedback upsert works (one per recommendation)', fbUpdate.status === 201 && fbUpdate.data.feedback.penilaian === 4);
    const fbInvalid = await customer.req('/feedback', { method: 'POST', body: { id_rekomendasi: recId, penilaian: 9 } });
    check('feedback rejects invalid rating', fbInvalid.status === 400);

    const other = new Client();
    await other.req('/auth/login', { method: 'POST', body: { email: `other_${stamp}@test.local`, password: 'Other12345!' } });
    const steal = await other.req('/feedback', { method: 'POST', body: { id_rekomendasi: recId, penilaian: 1 } });
    check('other user cannot feedback on foreign recommendation', steal.status === 404);
    const stealDel = await other.req(`/history/${recId}`, { method: 'DELETE' });
    check('other user cannot delete foreign history', stealDel.status === 404);

    const delOne = await customer.req(`/history/${recId}`, { method: 'DELETE' });
    check('owner can delete one history item', delOne.status === 200);
    const delAll = await customer.req('/history', { method: 'DELETE' });
    check('owner can delete all history', delAll.status === 200);
    const histAfter = await customer.req('/history');
    check('history empty after delete all', histAfter.data.history.length === 0);
  }

  console.log('\n5) Chatbot RAG');
  {
    const q1 = await guest.req('/chat', { method: 'POST', body: { message: 'Bagaimana cara mengukur lingkar dada?', lang: 'id' } });
    check('chat answers measurement question with sources', q1.status === 200 && /dada/i.test(q1.data.answer) && q1.data.sources.length > 0);
    const q2 = await guest.req('/chat', { method: 'POST', body: { message: 'How do I measure my chest?', lang: 'en' } });
    check('chat answers in English', q2.status === 200 && /chest/i.test(q2.data.answer));
    const q3 = await guest.req('/chat', { method: 'POST', body: { message: 'resep nasi goreng spesial', lang: 'id' } });
    check('chat states limitation for unknown topic', q3.status === 200 && q3.data.sources.length === 0 && /belum menemukan|tidak/i.test(q3.data.answer));
    const q4 = await guest.req('/chat', { method: 'POST', body: { message: 'tabel ukuran jaket', lang: 'id' } });
    check('chat retrieves size chart knowledge', q4.status === 200 && /jaket/i.test(q4.data.answer) && q4.data.sources.some((s) => s.kategori === 'tabel_ukuran'));
    const q5 = await guest.req('/chat', { method: 'POST', body: { message: '', lang: 'id' } });
    check('empty chat message rejected', q5.status === 400);
  }

  console.log('\n6) Admin');
  {
    const login = await admin.req('/auth/login', { method: 'POST', body: { email: 'admin@fitfinder.id', password: 'Admin12345!' } });
    check('admin login works', login.status === 200 && login.data.user.role === 'admin');
    const stats = await admin.req('/admin/stats');
    check('admin stats returns metrics + model info', stats.status === 200 && stats.data.stats.users >= 2 && stats.data.model.summary.models.length === 10);
    const model = await admin.req('/admin/model');
    check('model info has 10 trained models', model.status === 200 && model.data.model.summary.models.length === 10);
    check('model has confusion matrix metrics', Object.values(stats.data.model.models).every((byCat) => Object.values(byCat).every((m) => m.metrics.confusion_matrix)));

    const kb = await admin.req('/admin/knowledge', { method: 'POST', body: { kategori: 'umum', judul_id: 'Pertanyaan uji verifikasi', judul_en: 'Verification test question', konten_id: 'Ini adalah konten uji verifikasi zebra unicorn.', konten_en: 'This is verification test content zebra unicorn.', keywords: 'zebra unicorn verifikasi' } });
    check('admin can create KB entry', kb.status === 201);
    const kbId = kb.data.entry.id_kb;
    const chatKb = await guest.req('/chat', { method: 'POST', body: { message: 'zebra unicorn verifikasi', lang: 'id' } });
    check('new KB entry used by chatbot immediately', chatKb.status === 200 && /zebra unicorn/i.test(chatKb.data.answer));
    const kbDel = await admin.req(`/admin/knowledge/${kbId}`, { method: 'DELETE' });
    check('admin can delete KB entry', kbDel.status === 200);

    const pal = await admin.req('/admin/color-palettes', { method: 'POST', body: { undertone: 'netral', preferensi: 'netral', nama_id: 'Test Color', nama_en: 'Test Color', hex: '#123456', urutan: 9 } });
    check('admin can create palette color', pal.status === 201);
    const palDel = await admin.req(`/admin/color-palettes/${pal.data.palette.id_palette}`, { method: 'DELETE' });
    check('admin can delete palette color', palDel.status === 200);

    const meta = await admin.req('/meta');
    const topCat = meta.data.categories.find((c) => c.slug === 'atasan');
    const sizeRow = topCat.size_charts.find((s) => s.ukuran === 'M');
    const upd = await admin.req(`/admin/size-charts/${sizeRow.id_size}`, { method: 'PUT', body: { detail_ukuran: { ...sizeRow.detail_ukuran, panjang_badan: 69 } } });
    check('admin can update size chart', upd.status === 200 && JSON.parse(upd.data.size_chart.detail_ukuran).panjang_badan === 69);
    await admin.req(`/admin/size-charts/${sizeRow.id_size}`, { method: 'PUT', body: { detail_ukuran: sizeRow.detail_ukuran } });

    const cat = await admin.req('/admin/categories', { method: 'POST', body: { slug: 'uji-kategori', nama_kategori: 'Uji', deskripsi_id: 'x', deskripsi_en: 'x' } });
    check('admin can create category', cat.status === 201);
    const catDel = await admin.req(`/admin/categories/${cat.data.category.id_kategori}`, { method: 'DELETE' });
    check('admin can delete category', catDel.status === 200);

    const users = await admin.req('/admin/users');
    check('admin lists users', users.status === 200 && users.data.users.length >= 2);
    const fbAll = await admin.req('/admin/feedback');
    check('admin lists feedback', fbAll.status === 200 && Array.isArray(fbAll.data.feedback));

    const logout = await admin.req('/auth/logout', { method: 'POST' });
    check('logout works', logout.status === 200);
    const afterLogout = await admin.req('/admin/stats');
    check('admin API blocked after logout', afterLogout.status === 401);
  }

  console.log('\n7) Account deletion');
  {
    const del = await customer.req('/auth/account', { method: 'DELETE', body: { password: 'Verify12345!' } });
    check('account deletion works', del.status === 200);
    const me = await customer.req('/auth/me');
    check('deleted account session invalid', me.status === 401);
  }

  console.log(`\nResult: ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error('Verification crashed:', err);
  process.exit(1);
});
