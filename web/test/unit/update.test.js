import test from 'node:test';
import assert from 'node:assert/strict';
import { compareVersions, checkUpdate } from '../../src/core/update.js';
import { syncDoc } from '../../src/core/sync.js';
import { emptyDoc, upsert, newPhrase } from '../../src/core/doc.js';
import { ankiConnect } from '../../src/core/anki.js';
import { textToSpeech } from '../../src/core/elevenlabs.js';

test('compareVersions', () => {
  assert.equal(compareVersions('1.0.10', '1.0.9'), 1);
  assert.equal(compareVersions('v1.0.3', '1.0.3'), 0);
  assert.equal(compareVersions('1.0', '1.0.1'), -1);
});

test('checkUpdate escolhe o arquivo certo para cada plataforma', async () => {
  const http = async () => ({ status: 200, text: JSON.stringify({ tag_name: 'v1.0.7', html_url: 'page', assets: [{ name: 'Ingles.apk', browser_download_url: 'apk-url' }, { name: 'Ingles-Setup.exe', browser_download_url: 'exe-url' }] }) });
  const a = await checkUpdate(http, 'o/r', '1.0.5', 'android');
  assert.deepEqual([a.hasUpdate, a.url, a.latest], [true, 'apk-url', '1.0.7']);
  const d = await checkUpdate(http, 'o/r', '1.0.7', 'desktop');
  assert.deepEqual([d.hasUpdate, d.url], [false, 'exe-url']);
});

test('syncDoc envia chave e mescla resposta do servidor', async () => {
  const local = upsert(emptyDoc(), 'phrases', newPhrase('local', {}, 1), 1);
  const remotePhrase = newPhrase('remote', {}, 2);
  let sent;
  const http = async (req) => {
    sent = req;
    return { status: 200, text: JSON.stringify({ doc: upsert(emptyDoc(), 'phrases', remotePhrase, 2) }) };
  };
  const merged = await syncDoc(http, { url: 'sync.example.dev/', key: 'ING-KEY' }, local);
  assert.equal(sent.url, 'https://sync.example.dev/v1/sync');
  assert.equal(sent.headers.authorization, 'Bearer ING-KEY');
  assert.equal(Object.keys(merged.phrases).length, 2);
  await assert.rejects(() => syncDoc(async () => ({ status: 401, text: '' }), { url: 'x', key: 'k' }, local), /inválida/);
});

test('ankiConnect cria modelo, baralho e envia áudio', async () => {
  const calls = [];
  const http = async (req) => {
    const body = JSON.parse(req.body);
    calls.push(body);
    const result = body.action === 'modelNames' ? ['Basic'] : body.action === 'addNote' ? 123 : null;
    return { status: 200, text: JSON.stringify({ result, error: null }) };
  };
  const anki = ankiConnect(http);
  const id = await anki.addNote({ deck: 'Inglês', front: 'F', back: 'B', audioB64: 'AAA', audioName: 'a.mp3' });
  assert.equal(id, 123);
  const actions = calls.map((c) => c.action);
  assert.deepEqual(actions, ['requestPermission', 'modelNames', 'createModel', 'createDeck', 'addNote', 'sync']);
  const note = calls[4].params.note;
  assert.equal(note.deckName, 'Inglês');
  assert.deepEqual(note.audio[0].fields, ['Audio']);
});

test('ankiConnect propaga erros do Anki', async () => {
  const anki = ankiConnect(async (r) => ({ status: 200, text: JSON.stringify(JSON.parse(r.body).action === 'requestPermission' ? { result: { permission: 'granted' }, error: null } : { result: null, error: 'deck was not found' }) }));
  await assert.rejects(() => anki.decks(), /deck was not found/);
  const off = ankiConnect(async () => {
    throw new Error('ECONNREFUSED');
  });
  await assert.rejects(() => off.decks(), /Anki aberto/);
});

test('textToSpeech envia só o texto e devolve base64', async () => {
  let req;
  const b64 = await textToSpeech(async (r) => ((req = r), { status: 200, base64: 'TVAz' }), { apiKey: 'k', voiceId: 'v 1', modelId: 'm' }, 'Hello there');
  assert.equal(b64, 'TVAz');
  assert.match(req.url, /text-to-speech\/v%201\?/);
  assert.deepEqual(JSON.parse(req.body), { text: 'Hello there', model_id: 'm' });
  assert.equal(req.headers['xi-api-key'], 'k');
});
