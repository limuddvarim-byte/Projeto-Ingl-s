// Service worker da extensão Inglês: cronômetro de streaming, legendas → frases, sincronização.
import { trackerReduce, SERVICE_BY_ID } from '../../web/src/core/streaming.js';
import { mergeDocs, normalizeDoc, getSettings, upsert, newPhrase } from '../../web/src/core/doc.js';
import { textToHtml } from '../../web/src/core/richtext.js';
import { syncDoc } from '../../web/src/core/sync.js';
import { fetchHttp } from '../../web/src/platform/common.js';

const parse = (v) => {
  if (!v) return null;
  if (typeof v === 'object') return v;
  try {
    return JSON.parse(v);
  } catch {
    return null;
  }
};

// fila única: todas as escritas no documento acontecem uma de cada vez
let queue = Promise.resolve();
function withDoc(fn) {
  queue = queue.then(async () => {
    const { doc } = await chrome.storage.local.get('doc');
    const current = normalizeDoc(parse(doc));
    const next = await fn(current);
    if (next && next !== current) await chrome.storage.local.set({ doc: JSON.stringify(mergeDocs(current, next)) });
  }).catch((e) => console.error('[Inglês]', e));
  return queue;
}

async function loadTracker() {
  const { tracker_state } = await chrome.storage.session.get('tracker_state');
  return tracker_state || { active: {} };
}

async function saveTracker(state) {
  await chrome.storage.session.set({ tracker_state: state });
  const live = {};
  for (const [k, v] of Object.entries(state.active || {})) if (v.playing) live[k] = { service: v.service, start: v.start, seconds: Math.round(v.seconds) };
  await chrome.storage.local.set({ tracker_live: live });
}

let trackerQueue = Promise.resolve();
function track(ev) {
  trackerQueue = trackerQueue.then(async () => {
    const state = await loadTracker();
    const { doc } = await chrome.storage.local.get('doc');
    const settings = getSettings(normalizeDoc(parse(doc)));
    if (ev.type === 'play' && (!settings.trackingEnabled || settings.pausedServices?.[ev.service])) {
      // serviço pausado pelo usuário: fecha o que estiver aberto e não conta
      ev = { ...ev, type: 'pause' };
    }
    const { state: next, upserts } = trackerReduce(state, ev, 'auto');
    await saveTracker(next);
    if (upserts.length) {
      await withDoc((d) => {
        let out = d;
        for (const s of upserts) out = upsert(out, 'sessions', s, s.updatedAt);
        return out;
      });
    }
  }).catch((e) => console.error('[Inglês] tracker', e));
  return trackerQueue;
}

async function addPhraseFromText(text, extra = {}) {
  const clean = String(text || '').replace(/\s+\n/g, '\n').trim();
  if (!clean) return false;
  await withDoc((d) => upsert(d, 'phrases', newPhrase(textToHtml(clean), extra)));
  return true;
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
  chrome.contextMenus.create({ id: 'ingles-add', title: 'Adicionar “%s” às Frases do Inglês', contexts: ['selection'] });
  chrome.alarms.create('sync', { periodInMinutes: 5 });
});
chrome.runtime.onStartup.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
  chrome.alarms.create('sync', { periodInMinutes: 5 });
});

chrome.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId === 'ingles-add' && info.selectionText) {
    await addPhraseFromText(info.selectionText, { source: 'web' });
    notify('Frase adicionada', info.selectionText);
  }
});

function notify(title, message) {
  chrome.notifications?.create({ type: 'basic', iconUrl: 'ui/icons/logo-128.png', title, message: String(message).slice(0, 200), priority: 0 }, () => void chrome.runtime.lastError);
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  (async () => {
    if (msg.type === 'media' && sender.tab) {
      const key = `${sender.tab.id}:${sender.frameId || 0}`;
      await track({ type: msg.event, key, service: msg.service, now: Date.now() });
      reply({ ok: true });
    } else if (msg.type === 'addSubtitle') {
      const ok = await addPhraseFromText(msg.text, { source: 'subtitle', sourceService: msg.service || null });
      reply({ ok });
    } else if (msg.type === 'isPaused') {
      const { doc } = await chrome.storage.local.get('doc');
      const s = getSettings(normalizeDoc(parse(doc)));
      reply({ paused: !s.trackingEnabled || !!s.pausedServices?.[msg.service] });
    } else reply({});
  })();
  return true;
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const state = await loadTracker();
  for (const key of Object.keys(state.active || {})) if (key.startsWith(tabId + ':')) await track({ type: 'close', key, now: Date.now() });
});

chrome.commands.onCommand.addListener(async (cmd) => {
  if (cmd !== 'capture-subtitle') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab) chrome.tabs.sendMessage(tab.id, { type: 'captureSubtitle' }).catch(() => {});
});

chrome.alarms.onAlarm.addListener(async (a) => {
  if (a.name !== 'sync') return;
  const { local } = await chrome.storage.local.get('local');
  const cfg = parse(local) || {};
  if (!cfg.syncUrl || !cfg.syncKey) return;
  await withDoc(async (d) => {
    try {
      return await syncDoc(fetchHttp, { url: cfg.syncUrl, key: cfg.syncKey }, d);
    } catch (e) {
      console.warn('[Inglês] sync', e.message);
      return d;
    }
  });
});

// exporta para testes
globalThis.__ingles = { track, addPhraseFromText, SERVICE_BY_ID };
