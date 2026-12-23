import { db } from '../db.mjs';

const STOPWORDS = new Set([
  'yang','dan','di','ke','dari','untuk','dengan','atau','ini','itu','saya','aku','kamu','anda','apa','apakah','bagaimana','gimana','cara','kapan','kenapa','mengapa','berapa','bisa','dapat','tidak','nggak','gak','ya','adalah','pada','dalam','akan','sudah','belum','kalau','jika','biar','agar','oleh','sebagai','ada','buat','the','a','an','is','are','am','was','were','be','to','of','in','on','for','with','and','or','this','that','these','those','i','you','it','we','they','my','your','our','their','what','how','why','when','where','which','who','can','could','should','would','do','does','did','not','no','yes','about','from','at','by','as','if','then','so','me','us','them','please','tolong','dong','sih','nya','kah','pun','juga','saja','harus','mau','ingin','want','need','know','tahu',
]);

export function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));
}

let indexCache = null;

export function invalidateKbIndex() {
  indexCache = null;
}

function buildIndex() {
  if (indexCache) return indexCache;
  const entries = db.prepare('SELECT * FROM knowledge_base ORDER BY id_kb').all();
  const docs = entries.map((entry) => {
    const tokens = [
      ...tokenize(entry.judul_id), ...tokenize(entry.judul_id),
      ...tokenize(entry.judul_en), ...tokenize(entry.judul_en),
      ...tokenize(entry.judul_en),
      ...tokenize(entry.keywords), ...tokenize(entry.keywords),
      ...tokenize(entry.konten_id),
      ...tokenize(entry.konten_en),
    ];
    const tf = new Map();
    for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
    return { entry, tf, length: tokens.length };
  });
  const df = new Map();
  for (const doc of docs) {
    for (const term of doc.tf.keys()) df.set(term, (df.get(term) || 0) + 1);
  }
  indexCache = { docs, df, nDocs: docs.length };
  return indexCache;
}

function vectorize(tokens, index) {
  const tf = new Map();
  for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
  const weights = new Map();
  let norm = 0;
  for (const [term, count] of tf) {
    const idf = Math.log((index.nDocs + 1) / ((index.df.get(term) || 0) + 1)) + 1;
    const w = (1 + Math.log(count)) * idf;
    weights.set(term, w);
    norm += w * w;
  }
  return { weights, norm: Math.sqrt(norm) };
}

function cosine(query, doc, index) {
  let dot = 0;
  let docNorm = 0;
  for (const [term, count] of query.weights) {
    const wDoc = doc.tf.get(term);
    if (!wDoc) continue;
    const idf = Math.log((index.nDocs + 1) / ((index.df.get(term) || 0) + 1)) + 1;
    const wD = (1 + Math.log(wDoc)) * idf;
    dot += count * wD;
  }
  for (const [term, count] of doc.tf) {
    const idf = Math.log((index.nDocs + 1) / ((index.df.get(term) || 0) + 1)) + 1;
    const w = (1 + Math.log(count)) * idf;
    docNorm += w * w;
  }
  docNorm = Math.sqrt(docNorm);
  if (!docNorm || !query.norm) return 0;
  return dot / (query.norm * docNorm);
}

const LIMIT_MESSAGE = {
  id: 'Maaf, saya belum menemukan informasi tersebut di basis pengetahuan FitFinder. Saya hanya dapat menjawab pertanyaan seputar ukuran, cara mengukur tubuh, fit pakaian, rekomendasi warna, akun, dan privasi FitFinder. Silakan coba dengan kata kunci lain.',
  en: 'Sorry, I could not find that information in the FitFinder knowledge base. I can only answer questions about sizes, how to measure your body, clothing fit, color recommendations, accounts, and FitFinder privacy. Please try other keywords.',
};

const NO_INPUT_MESSAGE = {
  id: 'Silakan tulis pertanyaan kamu terlebih dahulu.',
  en: 'Please type your question first.',
};

export function retrieve(question, maxResults = 3) {
  const tokens = tokenize(question);
  if (!tokens.length) return { tokens, results: [] };
  const index = buildIndex();
  const query = vectorize(tokens, index);
  const scored = index.docs
    .map((doc) => ({ doc, score: cosine(query, doc, index) }))
    .sort((a, b) => b.score - a.score);
  const top = scored[0]?.score || 0;
  const results = scored
    .filter((s) => s.score >= 0.08 && s.score >= top * 0.6)
    .slice(0, maxResults)
    .map((s) => ({ entry: s.doc.entry, score: Math.round(s.score * 1000) / 1000 }));
  return { tokens, results };
}

async function askLLM(question, contextEntries, lang) {
  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey) return null;
  const baseUrl = (process.env.LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const model = process.env.LLM_MODEL || 'gpt-4o-mini';
  const language = lang === 'en' ? 'English' : 'Bahasa Indonesia';
  const context = contextEntries
    .map((e, i) => `[${i + 1}] ${lang === 'en' ? e.judul_en : e.judul_id}\n${lang === 'en' ? e.konten_en : e.konten_id}`)
    .join('\n\n');
  const systemPrompt = [
    'You are the FitFinder assistant. FitFinder is an independent concept, not an official UNIQLO product.',
    `Answer ONLY using the provided knowledge base context. Reply in ${language}.`,
    'If the context does not contain the answer, say you do not have that information in the knowledge base and suggest rephrasing. Do not invent product sizes, prices, or policies.',
    'A chatbot answer is not a machine-learning size prediction; remind the user to consult the size recommendation feature and the product size chart when relevant.',
    'Keep the answer concise (max 6 sentences). Do not use markdown headings.',
  ].join(' ');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 400,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Knowledge base context:\n${context}\n\nUser question: ${question}` },
        ],
      }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    return typeof content === 'string' && content.trim() ? content.trim() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function answerQuestion(question, lang = 'id', idUser = null) {
  const q = String(question || '').trim().slice(0, 1000);
  const language = lang === 'en' ? 'en' : 'id';
  if (!q) {
    return { answer: NO_INPUT_MESSAGE[language], sources: [], provider: 'none' };
  }

  const { results } = retrieve(q);
  let answer;
  let provider;
  let sources = [];

  if (results.length) {
    const llmAnswer = await askLLM(q, results.map((r) => r.entry), language);
    if (llmAnswer) {
      answer = llmAnswer;
      provider = 'llm';
    } else {
      const parts = results
        .filter((r, idx) => idx === 0 || r.score >= results[0].score * 0.8)
        .map((r) => (language === 'en' ? r.entry.konten_en : r.entry.konten_id));
      answer = parts.join('\n\n');
      provider = 'rag-fallback';
    }
    sources = results.map((r) => ({
      id_kb: r.entry.id_kb,
      kategori: r.entry.kategori,
      judul: language === 'en' ? r.entry.judul_en : r.entry.judul_id,
    }));
  } else {
    answer = LIMIT_MESSAGE[language];
    provider = 'none';
  }

  try {
    db.prepare(
      'INSERT INTO chatbot_logs (id_user, pertanyaan, jawaban, sumber, provider) VALUES (?, ?, ?, ?, ?)'
    ).run(idUser ?? null, q, answer, JSON.stringify(sources), provider);
  } catch {
    // logging failure should not break the chat response
  }

  return { answer, sources, provider, llm_configured: Boolean(process.env.LLM_API_KEY) };
}
