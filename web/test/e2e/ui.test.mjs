// Testes de ponta a ponta da interface (Chromium headless) sobre web/dist.
// Rode: npm run build && npm run e2e
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { seedDoc } from './seed.mjs';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = require('/opt/node-tools/node_modules/playwright'));
}

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../dist');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' };
let server, base, browser;

before(async () => {
  server = http.createServer((req, res) => {
    const p = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!p.startsWith(dist) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' });
    fs.createReadStream(p).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}/index.html`;
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  server?.close();
});

/** Abre a tríade com dados opcionais e um "espião" nas funções de plataforma. */
async function open(t, { doc = null, hash = 'phrases', viewport = { width: 1280, height: 860 } } = {}) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((d) => {
    if (d) localStorage.setItem('ingles:doc', d);
    window.__calls = [];
    const hook = () => {
      const p = window.__platform;
      if (!p) return setTimeout(hook, 1);
      p.copy = async (text) => window.__calls.push(['copy', text]);
      p.openUrls = async (urls) => window.__calls.push(['openUrls', urls]);
      p.openTile = async (tile) => window.__calls.push(['openTile', tile.urls]);
    };
    hook();
  }, doc ? JSON.stringify(doc) : null);
  await page.goto(base + '#' + hash);
  await page.waitForSelector('.shell');
  t.after(async () => {
    assert.deepEqual(errors, [], 'sem erros de JavaScript');
    await ctx.close();
  });
  return page;
}

const calls = (page) => page.evaluate(() => window.__calls);
const storedDoc = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('ingles:doc')));

async function selectText(page, selector, text) {
  await page.evaluate(
    ([sel, txt]) => {
      const root = document.querySelector(sel);
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const n = walker.currentNode;
        const i = n.nodeValue.indexOf(txt);
        if (i >= 0) {
          const r = document.createRange();
          r.setStart(n, i);
          r.setEnd(n, i + txt.length);
          const s = window.getSelection();
          s.removeAllRanges();
          s.addRange(r);
          document.dispatchEvent(new Event('selectionchange'));
          return;
        }
      }
      throw new Error('texto não encontrado: ' + txt);
    },
    [selector, text],
  );
  await page.waitForTimeout(30);
}

test('adicionar frase com negrito, seta e sublinhado colorido', async (t) => {
  const page = await open(t);
  assert.equal(await page.textContent('[data-testid=added-today]'), '0');
  await page.click('[data-testid=new-phrase]');
  await page.click('[data-testid=front-area]');
  await page.keyboard.type('I ran out of milk and gave up');
  await selectText(page, '[data-testid=front-area]', 'ran out of');
  await page.click('[data-testid=tool-bold]');
  await selectText(page, '[data-testid=front-area]', 'gave up');
  await page.click('[data-testid=tool-term]');
  await page.fill('[data-testid=term-note]', 'desistiu');
  await page.click('[data-testid=term-save]');
  await selectText(page, '[data-testid=front-area]', 'milk');
  await page.click('[data-testid=tool-ucolor]');
  await page.click('[data-testid="sw-#ff4fa3"]');
  await page.click('[data-testid=save-phrase]');
  await page.waitForSelector('[data-testid=phrase-text] .w');
  assert.equal(await page.textContent('[data-testid=added-today]'), '1');
  const html = await page.innerHTML('[data-testid=phrase-text]');
  assert.match(html, /<b>.*ran.*out.*of.*<\/b>/s);
  assert.match(html, /class="term" data-note="desistiu"/);
  assert.match(html, /text-decoration-color: (#ff4fa3|rgb\(255, 79, 163\))/);
  // a explicação abre ao tocar na seta
  await page.click('.term-arrow');
  assert.match(await page.textContent('.term-note'), /desistiu/);
  // e está persistida
  await page.waitForTimeout(500);
  const doc = await storedDoc(page);
  const p = Object.values(doc.phrases)[0];
  assert.equal(p.text, 'I ran out of milk and gave up');
});

test('tocar numa palavra copia só aquela palavra', async (t) => {
  const page = await open(t, { doc: seedDoc() });
  const word = page.locator('[data-testid=phrase-text] .w', { hasText: 'milk' }).first();
  await word.click();
  const c = await calls(page);
  assert.deepEqual(c.at(-1), ['copy', 'milk']);
  assert.match(await page.textContent('.toasts'), /copiado/);
});

test('apagar como aprendida conta; apagar por digitação incorreta descarta das adicionadas', async (t) => {
  const page = await open(t, { doc: seedDoc() });
  const added0 = Number(await page.textContent('[data-testid=added-today]'));
  const learned0 = Number(await page.textContent('[data-testid=learned-today]'));
  const first = page.locator('[data-testid=phrase]').first();
  await first.click({ delay: 650 }); // pressionar e segurar
  await page.waitForSelector('[data-testid=action-bar]');
  await page.click('[data-testid=delete-phrase]');
  await page.click('[data-testid=del-learned]');
  await page.waitForTimeout(100);
  assert.equal(Number(await page.textContent('[data-testid=learned-today]')), learned0 + 1);
  assert.equal(Number(await page.textContent('[data-testid=added-today]')), added0);

  await page.locator('[data-testid=phrase]').first().click({ delay: 650 });
  await page.click('[data-testid=delete-phrase]');
  await page.click('[data-testid=del-typo]');
  await page.waitForTimeout(100);
  assert.equal(Number(await page.textContent('[data-testid=added-today]')), added0 - 1);
  assert.equal(Number(await page.textContent('[data-testid=learned-today]')), learned0 + 1);
  await page.waitForTimeout(500);
  const doc = await storedDoc(page);
  const reasons = Object.values(doc.phrases).filter((p) => p.deletedAt && p.id.startsWith('p_demo')).map((p) => p.deleteReason).sort();
  assert.deepEqual(reasons, ['learned', 'typo']);
});

test('clique simples não abre a barra de ações (só pressionar)', async (t) => {
  const page = await open(t, { doc: seedDoc() });
  await page.locator('[data-testid=phrase]').first().click();
  await page.waitForTimeout(600);
  assert.equal(await page.locator('[data-testid=action-bar]').count(), 0);
});

test('prompts: tradução simples e definição com destaque abrem as 3 IAs', async (t) => {
  const page = await open(t, { doc: seedDoc() });
  // "It is raining cats and dogs" não tem formatação
  await page.locator('[data-testid=phrase]', { hasText: 'raining' }).click({ delay: 650 });
  await page.click('.action-bar >> text=Tradução');
  let c = (await calls(page)).filter((x) => x[0] === 'openUrls').at(-1)[1];
  assert.equal(c.length, 3);
  assert.match(decodeURIComponent(c[0]), /Qual tradução daria para fazer com "It is raining cats and dogs"/);
  assert.match(c[1], /gemini\.google\.com/);
  assert.match(c[2], /claude\.ai\/new\?q=/);
  // "I ran out of milk" tem negrito → definição com ênfase no trecho
  await page.locator('[data-testid=phrase]', { hasText: 'milk' }).click({ delay: 650 });
  await page.click('.action-bar >> text=Definição');
  c = (await calls(page)).filter((x) => x[0] === 'openUrls').at(-1)[1];
  assert.match(decodeURIComponent(c[0]), /What does "ran out of" mean in this sentence\?/);
  const copied = (await calls(page)).filter((x) => x[0] === 'copy').at(-1)[1];
  assert.match(copied, /Sentence: "I ran out of milk this morning\."/);
});

test('verso do flashcard: colar resposta e salvar', async (t) => {
  const page = await open(t, { doc: seedDoc() });
  await page.evaluate(() => (window.__platform.paste = async () => 'Está chovendo muito'));
  await page.locator('[data-testid=phrase]', { hasText: 'raining' }).click({ delay: 650 });
  await page.click('.action-bar >> text=Flashcard');
  await page.click('[data-testid=paste-back]');
  await page.click('[data-testid=save-phrase]');
  await page.waitForTimeout(500);
  const doc = await storedDoc(page);
  const p = Object.values(doc.phrases).find((x) => x.text.includes('raining'));
  assert.match(p.back, /Está chovendo muito/);
});

test('tema claro e cor turquesa', async (t) => {
  const page = await open(t, { hash: 'settings' });
  await page.click('.seg button:has-text("Claro")');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'light', null, { timeout: 3000 }).catch(() => {});
  assert.equal(await page.getAttribute('html', 'data-theme'), 'light');
  await page.click('[data-testid=color-turquoise]');
  await page.waitForFunction(() => document.documentElement.dataset.phraseColor === 'turquoise', null, { timeout: 3000 }).catch(() => {});
  assert.equal(await page.getAttribute('html', 'data-phrase-color'), 'turquoise');
  const color = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--phrase-color').trim());
  assert.ok(color.length > 0);
  await page.click('[data-testid=pick-phrase-font]');
  await page.click('[data-testid=font-caveat]');
  await page.waitForTimeout(100);
  const font = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--font-phrase'));
  assert.match(font, /Caveat/);
});

test('streaming: adicionar tempo manual e pausar um serviço', async (t) => {
  const page = await open(t, { hash: 'streaming' });
  assert.equal(await page.textContent('[data-testid=today-total]'), '0s');
  await page.click('[data-testid=manual-add]');
  await page.fill('[data-testid=manual-min]', '45');
  await page.click('[data-testid=manual-save]');
  assert.equal(await page.textContent('[data-testid=today-total]'), '45min');
  await page.click('[data-testid=pause-netflix]');
  assert.match(await page.getAttribute('[data-testid=svc-netflix]', 'class'), /paused/);
  await page.waitForTimeout(500);
  const doc = await storedDoc(page);
  assert.equal(doc.settings.pausedServices.v.netflix, true);
});

test('launcher: atalhos padrão, abrir e criar atalho com várias abas', async (t) => {
  const page = await open(t, { hash: 'home' });
  const names = await page.locator('[data-testid=tile] .name').allTextContents();
  for (const n of ['HBO Max', 'Disney+', 'Crunchyroll', 'Real World', 'Netflix', 'Apple TV', 'Prime Video', 'YouTube', 'ChatGPT', 'Gemini']) assert.ok(names.includes(n), n);
  await page.locator('[data-testid=tile]', { hasText: 'Netflix' }).click();
  assert.deepEqual((await calls(page)).at(-1), ['openTile', ['https://www.netflix.com']]);
  await page.click('[data-testid=add-tile]');
  await page.fill('[data-testid=tile-name]', 'Estudos');
  await page.click('text=Vários sites (abas)');
  await page.fill('[data-testid=tile-url-0]', 'bbc.co.uk/learningenglish');
  await page.click('text=Mais um site');
  await page.fill('[data-testid=tile-url-1]', 'https://www.ted.com');
  await page.click('[data-testid=tile-save]');
  await page.locator('[data-testid=tile]', { hasText: 'Estudos' }).click();
  assert.deepEqual((await calls(page)).at(-1), ['openTile', ['https://bbc.co.uk/learningenglish', 'https://www.ted.com']]);
  // busca do Google
  await page.fill('[data-testid=gsearch]', 'phrasal verbs list');
  await page.keyboard.press('Enter');
  assert.deepEqual((await calls(page)).at(-1), ['openUrls', ['https://www.google.com/search?q=phrasal%20verbs%20list']]);
});

test('textos: selecionar trecho e adicionar às frases', async (t) => {
  const page = await open(t);
  await page.click('text=Textos');
  await page.click('[data-testid=new-text]');
  await page.click('[data-testid=text-editor-area]');
  await page.keyboard.type('Subtitle line: we need to call it a day now.');
  await selectText(page, '[data-testid=text-editor-area]', 'call it a day');
  await page.click('[data-testid=add-selection]');
  await page.waitForFunction(() => document.querySelector('[data-testid=front-area]')?.textContent.trim().length > 0);
  assert.equal((await page.textContent('[data-testid=front-area]')).trim(), 'call it a day');
  await page.click('[data-testid=save-phrase]');
  await page.click('.seg >> text=Frases');
  await page.waitForSelector('[data-testid=phrase-text] .w');
  assert.match(await page.textContent('[data-testid=phrase]'), /call it a day/);
});

test('estatísticas mensais e gráficos renderizam', async (t) => {
  const page = await open(t, { doc: seedDoc(), hash: 'stats' });
  assert.match(await page.textContent('[data-testid=rate-month]'), /%$/);
  assert.ok(Number(await page.textContent('[data-testid=added-month]')) > 0);
  assert.ok((await page.locator('svg.chart').count()) >= 3);
  await page.goto(base + '#streaming');
  await page.reload();
  assert.ok((await page.locator('svg.chart').count()) >= 1);
});

test('layout de celular: navegação inferior e sem rolagem horizontal', async (t) => {
  const page = await open(t, { doc: seedDoc(), hash: 'home', viewport: { width: 390, height: 844 } });
  assert.ok(await page.isVisible('.bottom-nav'));
  for (const id of ['phrases', 'streaming', 'stats', 'settings', 'home']) {
    await page.click(`[data-testid=bnav-${id}]`);
    await page.waitForTimeout(80);
    const overflow = await page.evaluate(() => document.querySelector('.main').scrollWidth - document.querySelector('.main').clientWidth);
    assert.ok(overflow <= 1, `${id} tem rolagem horizontal (${overflow}px)`);
  }
});
