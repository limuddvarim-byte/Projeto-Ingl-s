// Modelo de dados sincronizado da tríade + merge (usado também pelo servidor Cloudflare).
import { uid, hashText } from './ids.js';
import { sanitizeHtml, oneLine } from './richtext.js';

export const SCHEMA = 1;
export const COLLECTIONS = ['phrases', 'texts', 'sessions', 'tiles'];

export const DEFAULT_SETTINGS = {
  theme: 'dark', // 'dark' (AMOLED true black) | 'light'
  phraseColor: 'auto', // 'auto' (preto no claro / branco no escuro) | 'turquoise'
  uiFont: 'Poppins',
  phraseFont: 'Inter',
  phraseSize: 20,
  elevenKey: '',
  elevenVoiceId: '',
  elevenVoiceName: '',
  elevenModel: 'eleven_multilingual_v2',
  ankiDeck: 'Inglês',
  dailyGoalMin: 60,
  trackingEnabled: true,
  pausedServices: {},
};

export function emptyDoc() {
  return { schema: SCHEMA, phrases: {}, texts: {}, sessions: {}, tiles: {}, settings: {} };
}

export function normalizeDoc(doc) {
  const d = doc && typeof doc === 'object' ? doc : {};
  const out = emptyDoc();
  for (const c of COLLECTIONS) out[c] = d[c] && typeof d[c] === 'object' ? { ...d[c] } : {};
  out.settings = d.settings && typeof d.settings === 'object' ? { ...d.settings } : {};
  return out;
}

function newer(a, b) {
  // retorna o registro vencedor (last-write-wins, desempate determinístico)
  if (!a) return b;
  if (!b) return a;
  const ta = a.updatedAt || 0;
  const tb = b.updatedAt || 0;
  if (ta !== tb) return ta > tb ? a : b;
  return JSON.stringify(a) >= JSON.stringify(b) ? a : b;
}

/** Merge comutativo, associativo e idempotente. */
export function mergeDocs(a, b) {
  const A = normalizeDoc(a);
  const B = normalizeDoc(b);
  const out = emptyDoc();
  for (const c of COLLECTIONS) {
    const ids = new Set([...Object.keys(A[c]), ...Object.keys(B[c])]);
    for (const id of ids) out[c][id] = newer(A[c][id], B[c][id]);
  }
  const keys = new Set([...Object.keys(A.settings), ...Object.keys(B.settings)]);
  for (const k of keys) {
    const x = A.settings[k];
    const y = B.settings[k];
    out.settings[k] = !x ? y : !y ? x : (x.t || 0) !== (y.t || 0) ? ((x.t || 0) > (y.t || 0) ? x : y) : JSON.stringify(x) >= JSON.stringify(y) ? x : y;
  }
  return out;
}

export function getSettings(doc) {
  const s = { ...DEFAULT_SETTINGS };
  for (const [k, v] of Object.entries(doc?.settings || {})) if (v && 'v' in v) s[k] = v.v;
  return s;
}

export function setSetting(doc, key, value, now = Date.now()) {
  return { ...doc, settings: { ...doc.settings, [key]: { v: value, t: now } } };
}

export function upsert(doc, collection, record, now = Date.now()) {
  return { ...doc, [collection]: { ...doc[collection], [record.id]: { ...record, updatedAt: now } } };
}

export function alive(map) {
  return Object.values(map || {}).filter((r) => r && !r.deletedAt);
}

// ---------- Frases ----------

export function newPhrase(html, extra = {}, now = Date.now()) {
  const clean = sanitizeHtml(html);
  return {
    id: uid('p_'),
    html: clean,
    text: oneLine(clean),
    back: '',
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    deleteReason: null,
    audio: null,
    anki: null,
    source: 'manual',
    ...extra,
  };
}

export function editPhrase(p, patch, now = Date.now()) {
  const next = { ...p, ...patch, updatedAt: now };
  if (patch.html !== undefined) {
    next.html = sanitizeHtml(patch.html);
    next.text = oneLine(next.html);
  }
  if (patch.back !== undefined) next.back = sanitizeHtml(patch.back);
  return next;
}

/** reason: 'learned' (foi aprendida) | 'typo' (digitação incorreta — descartada das estatísticas) */
export function deletePhrase(p, reason, now = Date.now()) {
  return { ...p, deletedAt: now, deleteReason: reason === 'typo' ? 'typo' : 'learned', updatedAt: now };
}

export function audioUpToDate(p, voiceId) {
  return !!(p.audio && p.audio.blobId && p.audio.textHash === hashText(p.text) && (!voiceId || p.audio.voiceId === voiceId));
}

export function sortedPhrases(doc) {
  return alive(doc.phrases).sort((a, b) => b.createdAt - a.createdAt);
}
