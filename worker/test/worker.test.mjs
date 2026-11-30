import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { emptyDoc, upsert, newPhrase, deletePhrase } from '../../web/src/core/doc.js';

function kv() {
  const m = new Map();
  return {
    m,
    async get(k, type) {
      const v = m.get(k);
      if (v === undefined) return null;
      return type === 'json' ? JSON.parse(v) : v;
    },
    async put(k, v) {
      m.set(k, v);
    },
  };
}

const KEY = 'ING-ABCD-EFGH-JKLM-NPQR-STUV-WXYZ';
const req = (path, { method = 'GET', body, key = KEY } = {}) =>
  new Request('https://sync.test' + path, { method, body, headers: key ? { authorization: 'Bearer ' + key, 'content-type': 'application/json' } : {} });

test('ping e CORS', async () => {
  const env = { INGLES: kv() };
  const r = await worker.fetch(req('/v1/ping', { key: null }), env);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('access-control-allow-origin'), '*');
  const o = await worker.fetch(new Request('https://sync.test/v1/sync', { method: 'OPTIONS' }), env);
  assert.equal(o.status, 204);
});

test('recusa sem chave', async () => {
  const r = await worker.fetch(req('/v1/sync', { method: 'POST', body: '{}', key: null }), { INGLES: kv() });
  assert.equal(r.status, 401);
});

test('PC, celular e extensão convergem para o mesmo documento', async () => {
  const env = { INGLES: kv() };
  const p1 = newPhrase('from desktop', {}, 1);
  const p2 = newPhrase('from phone', {}, 2);
  const pc = upsert(emptyDoc(), 'phrases', p1, 1);
  const phone = upsert(emptyDoc(), 'phrases', p2, 2);
  const ext = upsert(emptyDoc(), 'sessions', { id: 's1', service: 'netflix', start: 3, seconds: 600 }, 3);

  const send = async (doc) => (await (await worker.fetch(req('/v1/sync', { method: 'POST', body: JSON.stringify({ doc }) }), env)).json()).doc;
  await send(pc);
  await send(phone);
  const fromExt = await send(ext);
  assert.equal(Object.keys(fromExt.phrases).length, 2);
  assert.equal(Object.keys(fromExt.sessions).length, 1);
  // celular apaga como aprendida; PC sincroniza e recebe o apagamento
  const phone2 = upsert(fromExt, 'phrases', deletePhrase(fromExt.phrases[p1.id], 'learned', 10), 10);
  await send(phone2);
  const pcAgain = await send(pc);
  assert.equal(pcAgain.phrases[p1.id].deleteReason, 'learned');
  // a chave não é gravada em texto puro
  assert.ok([...env.INGLES.m.keys()].every((k) => !k.includes(KEY)));
});

test('contas diferentes não se misturam', async () => {
  const env = { INGLES: kv() };
  const doc = upsert(emptyDoc(), 'phrases', newPhrase('secret', {}, 1), 1);
  await worker.fetch(req('/v1/sync', { method: 'POST', body: JSON.stringify({ doc }) }), env);
  const other = await (await worker.fetch(req('/v1/sync', { method: 'POST', body: JSON.stringify({ doc: emptyDoc() }), key: 'ING-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ' }), env)).json();
  assert.equal(Object.keys(other.doc.phrases).length, 0);
});

test('áudios (blobs)', async () => {
  const env = { INGLES: kv() };
  const put = await worker.fetch(req('/v1/blob/a_123', { method: 'PUT', body: 'TVAzZGF0YQ==' }), env);
  assert.equal(put.status, 200);
  const get = await worker.fetch(req('/v1/blob/a_123'), env);
  assert.equal(await get.text(), 'TVAzZGF0YQ==');
  assert.equal((await worker.fetch(req('/v1/blob/nope'), env)).status, 404);
  assert.equal((await worker.fetch(req('/v1/blob/a_123', { key: 'ING-OTHER-OTHER-OTHER-OTHER' }), env)).status, 404);
});
