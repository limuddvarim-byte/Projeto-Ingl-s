import test from 'node:test';
import assert from 'node:assert/strict';
import { trackerReduce, serviceForUrl, serviceForHost, serviceForPackage, MAX_GAP_MS } from '../../src/core/streaming.js';

test('detecção de serviço por URL de reprodução', () => {
  assert.equal(serviceForUrl('https://www.netflix.com/watch/8123?trackId=1').id, 'netflix');
  assert.equal(serviceForUrl('https://www.netflix.com/browse'), null);
  assert.equal(serviceForUrl('https://www.youtube.com/watch?v=abc').id, 'youtube');
  assert.equal(serviceForUrl('https://www.youtube.com/'), null);
  assert.equal(serviceForUrl('https://www.disneyplus.com/pt-br/play/abc').id, 'disney');
  assert.equal(serviceForUrl('https://play.hbomax.com/video/watch/x/y').id, 'max');
  assert.equal(serviceForUrl('https://www.crunchyroll.com/pt-br/watch/G1/ep').id, 'crunchyroll');
  assert.equal(serviceForUrl('https://www.primevideo.com/detail/0ABC').id, 'prime');
  assert.equal(serviceForUrl('https://www.amazon.com.br/gp/video/detail/X').id, 'prime');
  assert.equal(serviceForUrl('https://www.amazon.com.br/livros'), null);
  assert.equal(serviceForUrl('https://tv.apple.com/br/episode/x').id, 'appletv');
  assert.equal(serviceForUrl('not a url'), null);
  assert.equal(serviceForHost('evilnetflix.com'), null);
  assert.equal(serviceForPackage('com.netflix.mediaclient').id, 'netflix');
});

test('play → ticks → pause acumula o tempo', () => {
  let st = { active: {} };
  const t0 = new Date(2026, 10, 30, 10, 0, 0).getTime();
  let r = trackerReduce(st, { type: 'play', key: 1, service: 'netflix', now: t0 });
  assert.equal(r.upserts.length, 1);
  const id = r.upserts[0].id;
  st = r.state;
  for (let i = 1; i <= 4; i++) st = trackerReduce(st, { type: 'tick', key: 1, now: t0 + i * 15000 }).state;
  r = trackerReduce(st, { type: 'pause', key: 1, now: t0 + 65000 });
  assert.equal(r.upserts[0].id, id);
  assert.equal(r.upserts[0].seconds, 65);
  assert.equal(r.upserts[0].ended, true);
  assert.deepEqual(r.state.active, {});
});

test('suspensão do computador não conta tempo infinito', () => {
  const t0 = new Date(2026, 10, 30, 10, 0, 0).getTime();
  let st = trackerReduce({ active: {} }, { type: 'play', key: 'a', service: 'youtube', now: t0 }).state;
  const r = trackerReduce(st, { type: 'tick', key: 'a', now: t0 + 3600000 });
  assert.equal(r.upserts[0].seconds, MAX_GAP_MS / 1000);
});

test('troca de serviço na mesma aba fecha a sessão anterior', () => {
  const t0 = new Date(2026, 10, 30, 10, 0, 0).getTime();
  let st = trackerReduce({ active: {} }, { type: 'play', key: 'a', service: 'youtube', now: t0 }).state;
  const r = trackerReduce(st, { type: 'play', key: 'a', service: 'netflix', now: t0 + 20000 });
  const yt = r.upserts.find((s) => s.service === 'youtube');
  assert.equal(yt.ended, true);
  assert.equal(yt.seconds, 20);
  assert.equal(r.state.active.a.service, 'netflix');
});

test('virada da meia-noite divide a sessão', () => {
  const t0 = new Date(2026, 10, 29, 23, 59, 50).getTime();
  let st = trackerReduce({ active: {} }, { type: 'play', key: 'a', service: 'netflix', now: t0 }).state;
  const r = trackerReduce(st, { type: 'tick', key: 'a', now: t0 + 20000 });
  assert.equal(r.upserts.length, 2);
  assert.equal(r.upserts[0].seconds, 10);
  assert.equal(r.upserts[0].ended, true);
  assert.equal(r.upserts[1].seconds, 10);
  assert.notEqual(r.upserts[0].id, r.upserts[1].id);
});

test('pause sem play é ignorado; play/pause instantâneo não gera sessão vazia', () => {
  assert.deepEqual(trackerReduce({ active: {} }, { type: 'pause', key: 'x', now: 1 }).upserts, []);
  const t0 = Date.now();
  const st = trackerReduce({ active: {} }, { type: 'play', key: 'x', service: 'netflix', now: t0 }).state;
  assert.deepEqual(trackerReduce(st, { type: 'pause', key: 'x', now: t0 + 200 }).upserts, []);
});
