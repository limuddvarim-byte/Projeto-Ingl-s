// Estado global da tríade + persistência + sincronização.
import { useEffect, useState, useRef } from 'preact/hooks';
import { platform } from '../platform/index.js';
import { emptyDoc, mergeDocs, normalizeDoc, getSettings, setSetting as setSettingDoc, upsert, newPhrase, editPhrase, deletePhrase } from '../core/doc.js';
import { seedTiles } from '../core/tiles.js';
import { uid } from '../core/ids.js';
import { syncDoc, pushBlob, pullBlob } from '../core/sync.js';
import { CONFIG } from '../config.js';

const listeners = new Set();
let state = {
  ready: false,
  doc: emptyDoc(),
  settings: getSettings(emptyDoc()),
  local: { syncUrl: CONFIG.syncUrl || '', syncKey: '', deviceId: '', lastSync: 0, pushedBlobs: {} },
  sync: { status: 'idle', error: '' },
  toasts: [],
  live: {},
};

export function getState() {
  return state;
}

function setState(patch) {
  state = { ...state, ...patch };
  if (patch.doc) state.settings = getSettings(state.doc);
  for (const l of listeners) l(state);
}

export function useStore(selector = (s) => s) {
  const [val, setVal] = useState(() => selector(state));
  const selRef = useRef(selector);
  selRef.current = selector;
  useEffect(() => {
    const l = (s) => setVal(() => selRef.current(s));
    listeners.add(l);
    l(state);
    return () => listeners.delete(l);
  }, []);
  return val;
}

// ---------------- Toasts ----------------
export function toast(message, type = 'ok', ms = 2200) {
  const id = uid('t');
  setState({ toasts: [...state.toasts, { id, message, type }] });
  setTimeout(() => setState({ toasts: state.toasts.filter((t) => t.id !== id) }), ms);
}

// ---------------- Persistência ----------------
function parse(json) {
  if (!json) return null;
  if (typeof json === 'object') return json;
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

let persistTimer = null;
let persisting = Promise.resolve();

export async function load() {
  await platform.init();
  const stored = normalizeDoc(parse(await platform.get('doc')));
  const local = { ...state.local, ...(parse(await platform.get('local')) || {}) };
  if (!local.deviceId) local.deviceId = uid('d_');
  if (!local.syncUrl && CONFIG.syncUrl) local.syncUrl = CONFIG.syncUrl;
  const doc = seedTiles(stored);
  setState({ doc, local, ready: true });
  await platform.set('local', JSON.stringify(local));
  if (doc !== stored) schedulePersist(0);
  platform.on('docChanged', () => reloadFromStorage());
  platform.on('focus', () => {
    reloadFromStorage();
    scheduleSync(500);
  });
  platform.on('live', (live) => setState({ live: live || {} }));
  if (platform.liveTracker) platform.liveTracker().then((live) => setState({ live }));
  scheduleSync(800);
  setInterval(() => scheduleSync(0), 60000);
  setInterval(() => reloadFromStorage(), 15000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      reloadFromStorage();
      scheduleSync(300);
    }
  });
}

export async function reloadFromStorage() {
  const stored = normalizeDoc(parse(await platform.get('doc')));
  const merged = mergeDocs(stored, state.doc);
  if (JSON.stringify(merged) !== JSON.stringify(state.doc)) setState({ doc: merged });
}

export function schedulePersist(delay = 300) {
  clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    persisting = persisting.then(persistNow).catch((e) => console.error('persist', e));
  }, delay);
}

async function persistNow() {
  // ler-mesclar-gravar: nunca sobrescreve o que outro processo (extensão/serviço Android) gravou
  const stored = normalizeDoc(parse(await platform.get('doc')));
  const merged = mergeDocs(stored, state.doc);
  await platform.set('doc', JSON.stringify(merged));
  if (JSON.stringify(merged) !== JSON.stringify(state.doc)) setState({ doc: merged });
}

export function flush() {
  clearTimeout(persistTimer);
  persisting = persisting.then(persistNow);
  return persisting;
}

export function updateDoc(fn, { sync = true } = {}) {
  setState({ doc: fn(state.doc) });
  schedulePersist();
  if (sync) scheduleSync(2500);
}

export async function setLocal(patch) {
  const local = { ...state.local, ...patch };
  setState({ local });
  await platform.set('local', JSON.stringify(local));
}

// ---------------- Ações ----------------
export const setSetting = (k, v) => updateDoc((d) => setSettingDoc(d, k, v));

export function addPhrase(html, extra = {}) {
  const p = newPhrase(html, extra);
  updateDoc((d) => upsert(d, 'phrases', p));
  return p;
}

export function updatePhrase(id, patch) {
  updateDoc((d) => (d.phrases[id] ? { ...d, phrases: { ...d.phrases, [id]: editPhrase(d.phrases[id], patch) } } : d));
}

export function removePhrase(id, reason) {
  updateDoc((d) => (d.phrases[id] ? { ...d, phrases: { ...d.phrases, [id]: deletePhrase(d.phrases[id], reason) } } : d));
}

export function saveRecord(collection, record) {
  updateDoc((d) => upsert(d, collection, record));
}

export function deleteRecord(collection, id) {
  updateDoc((d) => (d[collection][id] ? upsert(d, collection, { ...d[collection][id], deletedAt: Date.now() }) : d));
}

// ---------------- Áudios (blobs) ----------------
const blobCache = new Map();
export async function getBlob(id) {
  if (blobCache.has(id)) return blobCache.get(id);
  let b = await platform.get('blob:' + id);
  if (!b && state.local.syncUrl && state.local.syncKey) {
    try {
      b = await pullBlob(platform.http, { url: state.local.syncUrl, key: state.local.syncKey }, id);
      if (b) await platform.set('blob:' + id, b);
    } catch {}
  }
  if (b) blobCache.set(id, b);
  return b || null;
}

export async function putBlob(id, b64) {
  blobCache.set(id, b64);
  await platform.set('blob:' + id, b64);
}

// ---------------- Sincronização ----------------
let syncTimer = null;
let syncing = false;
export function scheduleSync(delay = 2000) {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(syncNow, delay);
}

export function syncConfigured() {
  return !!(state.local.syncUrl && state.local.syncKey);
}

export async function syncNow({ manual = false } = {}) {
  if (!syncConfigured() || syncing) return;
  syncing = true;
  setState({ sync: { status: 'syncing', error: '' } });
  try {
    await flush();
    const cfg = { url: state.local.syncUrl, key: state.local.syncKey };
    const merged = await syncDoc(platform.http, cfg, state.doc);
    setState({ doc: mergeDocs(merged, state.doc) });
    await persistNow();
    // envia áudios gerados neste aparelho que o servidor ainda não tem
    const pushed = { ...(state.local.pushedBlobs || {}) };
    for (const p of Object.values(state.doc.phrases)) {
      const id = p?.audio?.blobId;
      if (!id || pushed[id] || p.deletedAt) continue;
      const b = await platform.get('blob:' + id);
      if (b && (await pushBlob(platform.http, cfg, id, b))) pushed[id] = 1;
    }
    await setLocal({ lastSync: Date.now(), pushedBlobs: pushed });
    setState({ sync: { status: 'ok', error: '' } });
    if (manual) toast('Tudo sincronizado ✨');
  } catch (e) {
    setState({ sync: { status: 'error', error: e.message || String(e) } });
    if (manual) toast(e.message || 'Falha ao sincronizar', 'error', 3500);
  } finally {
    syncing = false;
  }
}
