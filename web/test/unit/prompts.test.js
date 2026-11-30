import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPrompt, AI_TARGETS } from '../../src/core/prompts.js';

test('tradução sem formatação usa o prompt exato do usuário', () => {
  const p = buildPrompt('translation', 'I ran out of milk');
  assert.equal(p, 'Qual tradução daria para fazer com "I ran out of milk" na lingua portuguesa (do Brasil) para se parecer com a estrutura do inglês, mas mesmo assim fazendo o mesmo sentido em português');
});

test('tradução com destaque envia a frase toda com ênfase no trecho', () => {
  const p = buildPrompt('translation', 'I <b>ran out of</b> milk');
  assert.ok(p.startsWith('Traduza somente a parte destacada'));
  assert.match(p, /Frase inteira: "I ran out of milk"/);
  assert.match(p, /Parte destacada: "ran out of"/);
});

test('definição sem formatação', () => {
  const p = buildPrompt('definition', 'break a leg');
  assert.ok(p.startsWith('What does "break a leg" mean?'));
  assert.match(p, /15 examples of usage each\.$/);
});

test('definição com destaque coloca o trecho entre aspas', () => {
  const p = buildPrompt('definition', 'You <u>nailed it</u> today');
  assert.ok(p.startsWith('What does "nailed it" mean in this sentence? What did the narrator mean by it?'));
  assert.match(p, /Sentence: "You nailed it today"/);
});

test('URLs das IAs codificam o prompt', () => {
  const q = 'a & b?';
  assert.equal(AI_TARGETS[0].url(q), 'https://chatgpt.com/?q=a%20%26%20b%3F');
  assert.match(AI_TARGETS[1].url(q), /gemini\.google\.com\/app#ingles_q=/);
  assert.match(AI_TARGETS[2].url(q), /^https:\/\/claude\.ai\/new\?q=/);
});
