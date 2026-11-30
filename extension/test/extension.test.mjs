// Testa a extensão carregada de verdade no Chromium (sites de streaming simulados via interceptação de rede).
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
for (const load of [() => require('playwright'), () => createRequire(new URL('../../web/package.json', import.meta.url))('playwright'), () => require('/opt/node-tools/node_modules/playwright')]) {
  try {
    ({ chromium } = load());
    break;
  } catch {}
}
const extDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../build/Ingles-extensao');
let ctx, sw, extId;

const PLAYER = `<!doctype html><html><body style="margin:0;background:#000">
<div id="movie_player" style="position:relative;width:800px;height:450px">
<video id="v" width="800" height="450"></video>
<div class="ytp-caption-window-container"><span class="captions-text"><span class="ytp-caption-segment">You've got to be kidding me</span><br><span class="ytp-caption-segment">right now.</span></span></div>
</div>
<script>
const c=document.createElement('canvas');c.width=320;c.height=180;const g=c.getContext('2d');let i=0;
setInterval(()=>{g.fillStyle='hsl('+(i++*7%360)+',80%,50%)';g.fillRect(0,0,320,180)},50);
const v=document.getElementById('v');v.srcObject=c.captureStream(20);
</script></body></html>`;

const GEMINI = `<!doctype html><html><body><rich-textarea><div class="ql-editor" contenteditable="true"></div></rich-textarea>
<button class="send-button" onclick="document.body.dataset.sent=document.querySelector('.ql-editor').textContent">Send</button></body></html>`;

before(async () => {
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'ingles-ext-'));
  ctx = await chromium.launchPersistentContext(userData, {
    channel: 'chromium',
    headless: true,
    args: [`--disable-extensions-except=${extDir}`, `--load-extension=${extDir}`, '--autoplay-policy=no-user-gesture-required'],
  });
  sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker'));
  extId = sw.url().split('/')[2];
  await ctx.route('https://www.youtube.com/**', (r) => r.fulfill({ contentType: 'text/html', body: PLAYER }));
  await ctx.route('https://gemini.google.com/**', (r) => r.fulfill({ contentType: 'text/html', body: GEMINI }));
});

after(async () => ctx?.close());

const getDoc = () => sw.evaluate(async () => JSON.parse((await chrome.storage.local.get('doc')).doc || '{}'));

test('ID fixo da extensão (chave no manifest)', () => {
  assert.equal(extId, 'nocopcajbmolffcoddppdgpdlibkhgep');
});

test('painel lateral abre a interface sem launcher', async () => {
  const page = await ctx.newPage();
  await page.goto(`chrome-extension://${extId}/ui/index.html`);
  await page.waitForSelector('.shell');
  assert.equal(await page.locator('[data-testid=nav-home]').count(), 0);
  assert.ok(await page.locator('[data-testid=nav-phrases]').count());
  assert.ok(await page.locator('[data-testid=nav-streaming]').count());
  await page.close();
});

test('cronômetro conta play → pause no YouTube', async () => {
  const page = await ctx.newPage();
  await page.goto('https://www.youtube.com/watch?v=test123');
  await page.waitForTimeout(800);
  await page.evaluate(() => document.getElementById('v').play());
  await page.waitForTimeout(3500);
  let doc = await getDoc();
  let s = Object.values(doc.sessions || {}).find((x) => x.service === 'youtube');
  assert.ok(s, 'sessão criada ao dar play');
  assert.equal(s.ended, false);
  const live = await sw.evaluate(async () => (await chrome.storage.local.get('tracker_live')).tracker_live);
  assert.equal(Object.values(live)[0].service, 'youtube');
  await page.evaluate(() => document.getElementById('v').pause());
  await page.waitForTimeout(800);
  doc = await getDoc();
  s = Object.values(doc.sessions).find((x) => x.service === 'youtube');
  assert.equal(s.ended, true);
  assert.ok(s.seconds >= 3 && s.seconds <= 6, `segundos = ${s.seconds}`);
  await page.close();
});

test('serviço pausado pelo usuário não conta', async () => {
  await sw.evaluate(async () => {
    const d = JSON.parse((await chrome.storage.local.get('doc')).doc);
    d.settings.pausedServices = { v: { youtube: true }, t: Date.now() };
    await chrome.storage.local.set({ doc: JSON.stringify(d) });
  });
  const before = Object.values((await getDoc()).sessions).length;
  const page = await ctx.newPage();
  await page.goto('https://www.youtube.com/watch?v=paused');
  await page.waitForTimeout(600);
  await page.evaluate(() => document.getElementById('v').play());
  await page.waitForTimeout(2500);
  await page.evaluate(() => document.getElementById('v').pause());
  await page.waitForTimeout(600);
  assert.equal(Object.values((await getDoc()).sessions).length, before);
  await page.close();
});

test('botão “Legenda → Frases” adiciona a legenda inteira', async () => {
  const page = await ctx.newPage();
  await page.goto('https://www.youtube.com/watch?v=subs');
  await page.waitForTimeout(800);
  await page.mouse.move(200, 200);
  await page.mouse.move(250, 220);
  await page.evaluate(() => document.querySelector('#ingles-subtitle-host').shadowRoot.querySelector('.b').click());
  await page.waitForTimeout(800);
  const doc = await getDoc();
  const p = Object.values(doc.phrases).find((x) => x.source === 'subtitle');
  assert.ok(p, 'frase criada');
  assert.equal(p.text, "You've got to be kidding me right now.");
  assert.equal(p.sourceService, 'youtube');
  await page.close();
});

test('Gemini recebe o prompt automaticamente', async () => {
  const page = await ctx.newPage();
  await page.goto('https://gemini.google.com/app#ingles_q=' + encodeURIComponent('What does "nailed it" mean?'));
  await page.waitForFunction(() => document.body.dataset.sent, null, { timeout: 10000 });
  assert.equal(await page.evaluate(() => document.body.dataset.sent), 'What does "nailed it" mean?');
  await page.close();
});
