// Seleciona o adaptador conforme onde a tríade está rodando.
import { callNative, onNative, waitForBridge } from './bridge.js';
import { fetchHttp, copyWithBrowser, playBase64Audio, pickImageWithInput } from './common.js';
import { ankiConnect } from '../core/anki.js';
import { AI_TARGETS } from '../core/prompts.js';

function detectKind() {
  const q = new URLSearchParams(location.search);
  const p = q.get('p');
  if (p) return p;
  const ua = navigator.userAgent || '';
  if (/InglesDesktop/.test(ua)) return 'desktop';
  if (/InglesAndroid/.test(ua)) return 'android';
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id && chrome.storage) return 'extension';
  return 'web';
}

function makeEvents() {
  const m = new Map();
  return {
    on(name, cb) {
      if (!m.has(name)) m.set(name, new Set());
      m.get(name).add(cb);
      return () => m.get(name).delete(cb);
    },
    emit(name, payload) {
      for (const cb of m.get(name) || []) cb(payload);
    },
  };
}

// ---------------- Navegador comum (desenvolvimento e testes) ----------------
function webPlatform() {
  const ev = makeEvents();
  const p = {
    kind: 'web',
    name: 'Navegador',
    caps: { launcher: true, ocr: false, autostart: false, clones: false, tracker: null, updater: null, ankiConnect: true },
    async init() {},
    async get(k) {
      return localStorage.getItem('ingles:' + k);
    },
    async set(k, v) {
      localStorage.setItem('ingles:' + k, v);
    },
    http: fetchHttp,
    copy: copyWithBrowser,
    paste: () => navigator.clipboard.readText(),
    async openUrls(urls) {
      for (const u of urls) window.open(u, '_blank', 'noopener');
    },
    async openTile(tile) {
      return p.openUrls(tile.urls || []);
    },
    playAudio: playBase64Audio,
    pickImage: pickImageWithInput,
    on: ev.on,
    emit: ev.emit,
  };
  p.anki = ankiConnect((r) => p.http(r));
  return p;
}

// ---------------- Extensão do Chrome ----------------
function extensionPlatform() {
  const ev = makeEvents();
  const p = {
    kind: 'extension',
    name: 'Extensão',
    caps: { launcher: false, ocr: false, autostart: false, clones: false, tracker: 'extension', updater: 'extension', ankiConnect: true },
    async init() {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes.doc) ev.emit('docChanged');
        if (area === 'local' && changes.tracker_live) ev.emit('live', changes.tracker_live.newValue);
      });
    },
    async get(k) {
      const r = await chrome.storage.local.get(k);
      return r[k] ?? null;
    },
    async set(k, v) {
      await chrome.storage.local.set({ [k]: v });
    },
    http: fetchHttp, // páginas da extensão com host_permissions não sofrem CORS
    copy: copyWithBrowser,
    paste: () => navigator.clipboard.readText(),
    async openUrls(urls) {
      let first = true;
      for (const u of urls) {
        await chrome.tabs.create({ url: u, active: first });
        first = false;
      }
    },
    async openTile(tile) {
      return p.openUrls(tile.urls || []);
    },
    playAudio: playBase64Audio,
    pickImage: pickImageWithInput,
    async liveTracker() {
      return (await p.get('tracker_live')) || {};
    },
    on: ev.on,
    emit: ev.emit,
  };
  p.anki = ankiConnect((r) => p.http(r));
  return p;
}

// ---------------- App do PC (Java) ----------------
function desktopPlatform() {
  const ev = makeEvents();
  const p = {
    kind: 'desktop',
    name: 'Computador',
    caps: { launcher: true, ocr: false, autostart: true, clones: false, tracker: null, updater: 'exe', ankiConnect: true, studyChrome: true },
    async init() {
      await waitForBridge();
      onNative('docChanged', () => ev.emit('docChanged'));
      onNative('focus', () => ev.emit('focus'));
    },
    get: (k) => callNative('storage.get', { key: k }),
    set: (k, v) => callNative('storage.set', { key: k, value: v }),
    http: (req) => callNative('http', req),
    copy: (text) => callNative('copy', { text }),
    paste: () => callNative('paste', {}),
    openUrls: (urls) => callNative('openUrls', { urls }),
    openTile: (tile) => callNative('openUrls', { urls: tile.urls || [] }),
    playAudio: (b64) => callNative('playAudio', { base64: b64 }),
    pickImage: () => callNative('pickImage', {}),
    native: callNative,
    on: ev.on,
    emit: ev.emit,
  };
  p.anki = ankiConnect((r) => p.http(r));
  return p;
}

// ---------------- App Android (Java) ----------------
function androidPlatform() {
  const ev = makeEvents();
  const p = {
    kind: 'android',
    name: 'Celular',
    caps: { launcher: true, ocr: true, autostart: false, clones: true, tracker: 'android', updater: 'apk', ankiConnect: false, ankiDroid: true },
    async init() {
      await waitForBridge();
      for (const n of ['docChanged', 'focus', 'back', 'shareText']) onNative(n, (x) => ev.emit(n, x));
    },
    get: (k) => callNative('storage.get', { key: k }),
    set: (k, v) => callNative('storage.set', { key: k, value: v }),
    http: (req) => callNative('http', req),
    copy: (text) => callNative('copy', { text }),
    paste: () => callNative('paste', {}),
    openUrls: (urls) => callNative('openUrls', { urls }),
    openTile: (tile) => callNative('openTile', { pkg: tile.androidPackage || '', clone: !!tile.clone, urls: tile.urls || [], kind: tile.kind }),
    playAudio: (b64) => callNative('playAudio', { base64: b64 }),
    pickImage: pickImageWithInput,
    ocr: (source) => callNative('ocr', { source }),
    native: callNative,
    on: ev.on,
    emit: ev.emit,
    anki: {
      decks: () => callNative('anki.decks', {}),
      createDeck: (name) => callNative('anki.createDeck', { name }),
      addNote: (n) => callNative('anki.addNote', n),
    },
  };
  return p;
}

const kind = detectKind();
export const platform =
  kind === 'desktop' ? desktopPlatform() : kind === 'android' ? androidPlatform() : kind === 'extension' ? extensionPlatform() : webPlatform();

if (typeof window !== 'undefined') window.__platform = platform;

/**
 * Abre o prompt nas IAs.
 * PC/extensão: copia e abre ChatGPT, Gemini e Claude em abas.
 * Celular: copia e envia para o app escolhido (target) — ou abre no navegador.
 */
export async function openPrompt(prompt, target) {
  await platform.copy(prompt);
  if (platform.kind === 'android') {
    const t = AI_TARGETS.find((x) => x.id === target) || AI_TARGETS[0];
    return platform.native('prompt.send', { pkg: t.pkg, text: prompt, url: t.url(prompt) });
  }
  return platform.openUrls(AI_TARGETS.map((t) => t.url(prompt)));
}
