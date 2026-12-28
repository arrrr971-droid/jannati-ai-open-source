// Jannati own small model — SHADOW mode only (2026-12-28).
// Port of model/build_prototype.py: multinomial Naive Bayes over word +
// character (3,4)-gram features, alpha=0.1, trained on 520 curated Bengali
// examples / 17 intents (model/model.json), behind the step-3 confidence
// gate (confidence >= 0.995 and unseen-word ratio <= 0.5).
//
// Shadow means: it predicts beside the real reply and records aggregate
// agreement statistics, but its answer is NEVER sent to the user. The
// visible reply still comes from the existing instant answers / Gemini,
// so live quality cannot degrade. Any failure here is swallowed.
// Set JANNATI_OWN_MODEL_SHADOW=0 to disable. Stats are in-memory only
// (reset on restart); no user question text is stored or exposed.
const fs = require('fs');
const path = require('path');

const ALPHA = 0.1;
const ENABLED = (process.env.JANNATI_OWN_MODEL_SHADOW || '1').trim() !== '0';

let model = null;
let vocab = null;
let loadError = null;
try {
  model = JSON.parse(fs.readFileSync(path.join(__dirname, 'model', 'model.json'), 'utf8'));
  vocab = new Set(model.vocab);
} catch (e) {
  loadError = String(e && e.message || e);
  model = null;
}

const stats = {
  total: 0, accepted: 0, rejected: 0,
  agree: 0, disagree: 0, errors: 0,
  byIntent: {}, lastIntent: null, lastAccepted: null, lastAt: null,
};

function tokens(s) {
  return String(s || '').toLowerCase().match(/[a-z0-9]+|[\u0980-\u09FF]+/g) || [];
}
function features(s) {
  const w = tokens(s);
  const f = [...w];
  for (const t of w) {
    if (t.length >= 3) {
      for (const n of [3, 4]) {
        for (let i = 0; i + n <= t.length; i++) f.push('#' + t.slice(i, i + n));
      }
    }
  }
  return f;
}

// Same scoring as the Python prototype (_scores + _gate).
function predict(question) {
  if (!model) return null;
  const feats = features(question);
  const n = Object.values(model.docs).reduce((a, b) => a + b, 0);
  const scores = {};
  for (const intent of Object.keys(model.docs)) {
    const denom = model.totals[intent] + ALPHA * vocab.size;
    let sc = Math.log(model.docs[intent] / n);
    const counts = model.counts[intent] || {};
    for (const t of feats) sc += Math.log(((counts[t] || 0) + ALPHA) / denom);
    scores[intent] = sc;
  }
  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const mx = ranked[0][1];
  const confidence = 1 / Object.values(scores).reduce((a, v) => a + Math.exp(v - mx), 0);
  const w = tokens(question);
  const unseen = w.length ? w.filter(t => !vocab.has(t)).length / w.length : 1;
  const gate = model.gate || {};
  const accepted = confidence >= (gate.confidence_threshold ?? 0.995) &&
    unseen <= (gate.max_unseen_word_ratio ?? 0.5);
  return {
    intent: ranked[0][0],
    confidence: Math.round(confidence * 1e6) / 1e6,
    margin: Math.round((ranked[0][1] - ranked[1][1]) * 1000) / 1000,
    unseenWordRatio: Math.round(unseen * 1000) / 1000,
    accepted,
    answer: accepted ? (model.answers[ranked[0][0]] || null) : (gate.unknown_answer || null),
  };
}

// Key facts the visible reply should contain if the own model's accepted
// intent is right. Used only to count agree/disagree in shadow stats.
const AGREE_KEYS = {
  greeting: ['আসসালামু আলাইকুম'],
  identity: ['জান্নাতি'],
  owner: ['Mohammed Arafat'],
  version: ['Version 2', 'ভার্সন 2', 'version 2'],
  capability: ['পারি'],
  tradevian_seller: ['seller/register', 'Seller Policy', 'সেলার'],
  tradevian_commission: ['10%'],
  tradevian_delivery: ['110', '১১০', '80', '৮০'],
  tradevian_payment: ['Cash on Delivery', 'bKash', 'COD'],
  tradevian_withdraw: ['500', '৫০০'],
  tradevian_return: ['video', 'ভিডিও'],
  tradevian_trust: ['Cash on Delivery', 'COD', 'tracking', 'Verified'],
  zevran: ['ZEVRAN TECH'],
  bangladesh_capital: ['ঢাকা'],
  thanks: ['ধন্যবাদ'],
  bye: ['আল্লাহ হাফেজ', 'আবার কথা'],
  unknown_price: ['জানা নেই', 'inbox', 'ইনবক্স'],
};

// Observe one chat turn in shadow. Never throws, never changes the reply.
function shadowObserve(question, visibleReply) {
  if (!ENABLED || !model) return null;
  try {
    const p = predict(question);
    if (!p) return null;
    stats.total++;
    stats.lastIntent = p.intent;
    stats.lastAccepted = p.accepted;
    stats.lastAt = new Date().toISOString();
    if (p.accepted) {
      stats.accepted++;
      stats.byIntent[p.intent] = (stats.byIntent[p.intent] || 0) + 1;
      const keys = AGREE_KEYS[p.intent] || [];
      const reply = String(visibleReply || '');
      if (keys.some(k => reply.includes(k))) stats.agree++; else stats.disagree++;
    } else {
      stats.rejected++;
    }
    // Intent + gate result only — no user text in logs.
    console.log('own-model shadow', p.intent, 'accepted=' + p.accepted,
      'conf=' + p.confidence, 'unseen=' + p.unseenWordRatio);
    return p;
  } catch (e) {
    stats.errors++;
    console.error('own-model shadow error', e && e.message || e);
    return null;
  }
}

function shadowHealth() {
  return {
    mode: 'shadow', // predicts + counts only; never answers the user
    enabled: ENABLED,
    loaded: !!model,
    loadError,
    trainedOn: model ? model.trained_on : null,
    intents: model ? model.intents : null,
    gate: model ? model.gate : null,
    stats: { ...stats, byIntent: { ...stats.byIntent } },
  };
}

module.exports = { predict, shadowObserve, shadowHealth };
