export const METHODS = ['manual', 'questionnaire'];
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
export const TOP_CATEGORIES = ['atasan', 'sweater', 'jaket'];

export const FIT_MAP = { slim: 0, regular: 1, relaxed: 2 };
export const GENDER_MAP = { pria: 0, wanita: 1 };
export const SHAPE_MAP = { ramping: 0, sedang: 1, berisi: 2 };

export const FEATURE_NAMES = {
  top_manual: ['tinggi', 'berat', 'lingkar_dada', 'gender', 'fit_pref'],
  bottom_manual: ['tinggi', 'berat', 'lingkar_pinggang', 'lingkar_pinggul', 'gender', 'fit_pref'],
  bottom_waist: ['tinggi', 'berat', 'lingkar_pinggang', 'gender', 'fit_pref'],
  bottom_hip: ['tinggi', 'berat', 'lingkar_pinggul', 'gender', 'fit_pref'],
  questionnaire: ['tinggi', 'berat', 'gender', 'bentuk_tubuh', 'fit_pref'],
};

export function modelKey(method, category, input = null) {
  if (method === 'questionnaire') return 'questionnaire';
  if (TOP_CATEGORIES.includes(category)) return 'top_manual';
  if (input) {
    const w = num(input.lingkar_pinggang);
    const h = num(input.lingkar_pinggul);
    if (w !== null && h !== null) return 'bottom_manual';
    if (w !== null) return 'bottom_waist';
    if (h !== null) return 'bottom_hip';
  }
  return 'bottom_manual';
}

export function requiredManualFields(category) {
  return TOP_CATEGORIES.includes(category)
    ? ['tinggi', 'berat', 'lingkar_dada', 'gender', 'fit_preference']
    : ['tinggi', 'berat', 'gender', 'fit_preference'];
}

export function requiredQuestionnaireFields() {
  return ['tinggi', 'berat', 'gender', 'bentuk_tubuh', 'fit_preference'];
}

function num(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * Encode user input into the numeric feature vector expected by a model.
 * Returns { vector, missing } — vector is null when required fields are missing.
 */
export function encodeInput(method, category, input, requiredFields = null) {
  const m = String(method || '');
  const cat = String(category || '');
  const missing = [];
  const fit = FIT_MAP[input?.fit_preference];
  if (fit === undefined) missing.push('fit_preference');

  if (m === 'manual') {
    const tinggi = num(input?.tinggi);
    const berat = num(input?.berat);
    const gender = GENDER_MAP[input?.gender];
    if (tinggi === null) missing.push('tinggi');
    if (berat === null) missing.push('berat');
    if (gender === undefined) missing.push('gender');
    if (TOP_CATEGORIES.includes(cat)) {
      const dada = num(input?.lingkar_dada);
      if (dada === null) missing.push('lingkar_dada');
      if (missing.length) return { vector: null, missing };
      return { vector: [tinggi, berat, dada, gender, fit], missing: [] };
    }
    const pinggang = num(input?.lingkar_pinggang);
    const pinggul = num(input?.lingkar_pinggul);
    if (pinggang === null && pinggul === null) missing.push('lingkar_pinggang');
    if (missing.length) return { vector: null, missing };
    if (pinggang !== null && pinggul !== null) {
      return { vector: [tinggi, berat, pinggang, pinggul, gender, fit], missing: [] };
    }
    if (pinggang !== null) {
      return { vector: [tinggi, berat, pinggang, gender, fit], missing: [] };
    }
    return { vector: [tinggi, berat, pinggul, gender, fit], missing: [] };
  }

  if (m === 'questionnaire') {
    const tinggi = num(input?.tinggi);
    const berat = num(input?.berat);
    const gender = GENDER_MAP[input?.gender];
    const shape = SHAPE_MAP[input?.bentuk_tubuh];
    if (tinggi === null) missing.push('tinggi');
    if (berat === null) missing.push('berat');
    if (gender === undefined) missing.push('gender');
    if (shape === undefined) missing.push('bentuk_tubuh');
    if (missing.length) return { vector: null, missing };
    return { vector: [tinggi, berat, gender, shape, fit], missing: [] };
  }

  return { vector: null, missing: requiredFields || ['method'] };
}

export function validateRanges(method, category, input) {
  const errors = [];
  const check = (field, min, max) => {
    const v = num(input?.[field]);
    if (v !== null && (v < min || v > max)) errors.push({ field, min, max });
  };
  check('tinggi', 120, 220);
  check('berat', 25, 200);
  if (method === 'manual') {
    check('lingkar_dada', 55, 160);
    check('lingkar_pinggang', 45, 160);
    check('lingkar_pinggul', 60, 170);
  }
  return errors;
}
