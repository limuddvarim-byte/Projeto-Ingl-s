// Content script nos sites de streaming: cronômetro (play/pause) + botão "Legenda → Frases".
import { serviceForUrl } from '../../web/src/core/streaming.js';
import { readSubtitle } from './subtitles.js';

const TICK_MS = 15000;
let playing = false;
let current = null;
let ticker = null;

function alive() {
  try {
    return !!chrome.runtime?.id;
  } catch {
    return false;
  }
}

function send(msg) {
  if (!alive()) return Promise.resolve(null);
  return chrome.runtime.sendMessage(msg).catch(() => null);
}

function service() {
  return serviceForUrl(location.href);
}

function activeVideo() {
  return [...document.querySelectorAll('video')].find((v) => !v.paused && !v.ended && v.readyState > 2 && !v.muted && v.volume > 0 && (v.offsetWidth > 120 || document.fullscreenElement));
}

function evaluate() {
  const s = service();
  const v = s && activeVideo();
  if (v && (!playing || current !== s.id)) {
    playing = true;
    current = s.id;
    send({ type: 'media', event: 'play', service: s.id });
    clearInterval(ticker);
    ticker = setInterval(() => playing && send({ type: 'media', event: 'tick', service: current }), TICK_MS);
  } else if (!v && playing) {
    playing = false;
    send({ type: 'media', event: 'pause', service: current });
    clearInterval(ticker);
  }
  updateButton();
}

for (const ev of ['play', 'playing', 'pause', 'ended', 'volumechange', 'emptied', 'seeked', 'loadeddata']) document.addEventListener(ev, () => setTimeout(evaluate, 50), true);
setInterval(evaluate, 4000);
window.addEventListener('pagehide', () => playing && send({ type: 'media', event: 'pause', service: current }));
document.addEventListener('visibilitychange', evaluate);

// ---------------- Botão de legenda ----------------
let host = null;
let btn = null;
let hideTimer = null;

function ensureButton() {
  if (host || window.top !== window && !document.querySelector('video')) return;
  host = document.createElement('div');
  host.id = 'ingles-subtitle-host';
  host.style.cssText = 'position:fixed;top:18px;right:18px;z-index:2147483647;pointer-events:none;';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
    .b{pointer-events:auto;display:flex;align-items:center;gap:8px;border:0;cursor:pointer;padding:10px 16px 10px 12px;border-radius:999px;color:#fff;font:600 14px Poppins,Segoe UI,system-ui,sans-serif;
       background:linear-gradient(135deg,#19d8c8,#3d8bff 45%,#8b5cff 75%,#ff4fa3);box-shadow:0 8px 30px rgba(0,0,0,.45);opacity:0;transform:translateY(-6px);transition:opacity .25s,transform .25s}
    .b.on{opacity:1;transform:none}.b:active{transform:scale(.96)}
    .b i{width:22px;height:22px;border-radius:50%;background:rgba(255,255,255,.25);display:grid;place-items:center;font-style:normal;font-size:16px}
    .t{pointer-events:none;position:absolute;right:0;top:52px;max-width:360px;padding:10px 14px;border-radius:14px;background:#0c0c12;color:#fff;font:500 13px Poppins,Segoe UI,system-ui,sans-serif;
       border:1px solid rgba(255,255,255,.18);box-shadow:0 10px 30px rgba(0,0,0,.5);opacity:0;transition:opacity .25s;white-space:normal}
    .t.on{opacity:1}
  </style><button class="b" title="Adicionar a legenda da tela às Frases (Alt+Shift+S)"><i>+</i>Legenda → Frases</button><div class="t"></div>`;
  btn = root.querySelector('.b');
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    capture();
  });
  btn.addEventListener('mouseenter', () => clearTimeout(hideTimer));
  attach();
}

function attach() {
  if (!host) return;
  const fs = document.fullscreenElement;
  const parent = fs && fs.tagName !== 'VIDEO' ? fs : document.documentElement;
  if (host.parentNode !== parent) parent.appendChild(host);
}

function toastMsg(text) {
  if (!host) return;
  const t = host.shadowRoot.querySelector('.t');
  t.textContent = text;
  t.classList.add('on');
  setTimeout(() => t.classList.remove('on'), 2600);
}

function updateButton() {
  const show = !!service() && !!document.querySelector('video');
  if (show) ensureButton();
  if (host) host.style.display = show ? '' : 'none';
}

function reveal() {
  if (!btn || host.style.display === 'none') return;
  btn.classList.add('on');
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => btn.classList.remove('on'), 3000);
}

async function capture() {
  const s = service();
  const text = readSubtitle(document, s?.id);
  if (!text) {
    toastMsg('Não encontrei legenda na tela. Ative as legendas em inglês e tente de novo.');
    return;
  }
  const r = await send({ type: 'addSubtitle', text, service: s?.id });
  toastMsg(r?.ok ? `✓ Adicionada às Frases: “${text.slice(0, 90)}${text.length > 90 ? '…' : ''}”` : 'Recarregue a página para reconectar a extensão.');
  try {
    await navigator.clipboard.writeText(text);
  } catch {}
}

document.addEventListener('mousemove', reveal, true);
document.addEventListener('fullscreenchange', () => (attach(), reveal()));
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'captureSubtitle' && (window.top === window || document.querySelector('video'))) capture();
});
evaluate();
