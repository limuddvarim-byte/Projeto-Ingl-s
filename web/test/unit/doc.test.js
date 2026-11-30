import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyDoc, mergeDocs, newPhrase, editPhrase, deletePhrase, upsert, getSettings, setSetting, audioUpToDate, sortedPhrases } from '../../src/core/doc.js';
import { hashText } from '../../src/core/ids.js';

test('newPhrase sanitiza e gera texto puro', () => {
  const p = newPhrase('<b>Hi</b> there<script>x</script>', {}, 1000);
  assert.equal(p.html, '<b>Hi</b> there');
  assert.equal(p.text, 'Hi there');
  assert.equal(p.createdAt, 1000);
});

test('merge last-write-wins por registro', () => {
  let a = emptyDoc();
  let b = emptyDoc();
  const p = newPhrase('one', {}, 1);
  a = upsert(a, 'phrases', p, 10);
  b = upsert(b, 'phrases', editPhrase(p, { html: 'one edited' }, 20), 20);
  const m = mergeDocs(a, b);
  assert.equal(m.phrases[p.id].text, 'one edited');
  assert.deepEqual(mergeDocs(b, a), m, 'comutativo');
  assert.deepEqual(mergeDocs(m, m), m, 'idempotente');
});

test('merge preserva registros exclusivos de cada lado e apagamentos', () => {
  const p1 = newPhrase('a', {}, 1);
  const p2 = newPhrase('b', {}, 1);
  const a = upsert(emptyDoc(), 'phrases', p1, 5);
  let b = upsert(emptyDoc(), 'phrases', p2, 5);
  b = upsert(b, 'phrases', deletePhrase(p1, 'learned', 9), 9);
  const m = mergeDocs(a, b);
  assert.equal(Object.keys(m.phrases).length, 2);
  assert.equal(m.phrases[p1.id].deleteReason, 'learned');
  assert.equal(sortedPhrases(m).length, 1);
});

test('merge é associativo', () => {
  const docs = [1, 2, 3].map((i) => upsert(setSetting(emptyDoc(), 'theme', 'x' + i, i), 'phrases', { id: 'p', html: String(i), text: String(i) }, 10 - i));
  const l = mergeDocs(mergeDocs(docs[0], docs[1]), docs[2]);
  const r = mergeDocs(docs[0], mergeDocs(docs[1], docs[2]));
  assert.deepEqual(l, r);
  assert.equal(getSettings(l).theme, 'x3');
  assert.equal(l.phrases.p.text, '1');
});

test('merge tolera documentos inválidos', () => {
  const m = mergeDocs(null, { phrases: 5, settings: null });
  assert.deepEqual(m, emptyDoc());
});

test('deletePhrase com motivo', () => {
  const p = newPhrase('x', {}, 1);
  assert.equal(deletePhrase(p, 'typo', 2).deleteReason, 'typo');
  assert.equal(deletePhrase(p, 'qualquer', 2).deleteReason, 'learned');
});

test('audioUpToDate detecta texto/voz alterados', () => {
  const p = newPhrase('hello', {}, 1);
  const withAudio = { ...p, audio: { blobId: 'b', textHash: hashText('hello'), voiceId: 'v1' } };
  assert.equal(audioUpToDate(withAudio, 'v1'), true);
  assert.equal(audioUpToDate(withAudio, 'v2'), false);
  assert.equal(audioUpToDate(editPhrase(withAudio, { html: 'hello!' }), 'v1'), false);
});
