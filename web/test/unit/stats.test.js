import test from 'node:test';
import assert from 'node:assert/strict';
import { phraseStats, learningRate, rateTier, streamingStats } from '../../src/core/stats.js';
import { manualSession } from '../../src/core/streaming.js';

const NOW = new Date(2026, 10, 30, 15, 0, 0).getTime(); // 30/11/2026 15h
const H = 3600000, D = 86400000;
const ph = (id, created, deleted = null, reason = null) => ({ id, createdAt: created, deletedAt: deleted, deleteReason: reason, updatedAt: created });

test('learningRate', () => {
  assert.equal(learningRate(0, 0), null);
  assert.equal(learningRate(4, 2), 50);
  assert.equal(learningRate(0, 3), 300);
  assert.equal(rateTier(null).id, 'none');
  assert.equal(rateTier(20).id, 'low');
  assert.equal(rateTier(50).id, 'mid');
  assert.equal(rateTier(80).id, 'good');
  assert.equal(rateTier(150).id, 'great');
});

test('frases apagadas por digitação incorreta não contam em lugar nenhum', () => {
  const phrases = {
    a: ph('a', NOW - H),
    b: ph('b', NOW - 2 * H, NOW - H, 'learned'),
    c: ph('c', NOW - 2 * H, NOW - H, 'typo'),
    d: ph('d', NOW - 3 * D, NOW - H, 'learned'), // antiga aprendida hoje
  };
  const s = phraseStats(phrases, NOW);
  assert.equal(s.addedToday, 2); // a, b (c descartada)
  assert.equal(s.learnedToday, 2); // b, d
  assert.equal(s.rateToday, 100);
  assert.equal(s.pending, 1);
  assert.equal(s.totalAdded, 3);
  assert.equal(s.totalLearned, 2);
  assert.equal(s.addedMonth, 3);
  assert.equal(s.learnedMonth, 2);
  assert.equal(s.series30.length, 30);
  assert.equal(s.series30[29].added, 2);
  assert.equal(s.monthSeries.length, 30);
  assert.equal(s.monthCumulative.at(-1).added, 3);
});

test('sequência (streak) de dias aprendendo', () => {
  const phrases = {};
  for (let i = 0; i < 4; i++) phrases['p' + i] = ph('p' + i, NOW - 10 * D, NOW - i * D, 'learned');
  phrases.gap = ph('gap', NOW - 10 * D, NOW - 6 * D, 'learned');
  assert.equal(phraseStats(phrases, NOW).streak, 4);
  delete phrases.p0; // hoje ainda sem aprender: não quebra a sequência
  assert.equal(phraseStats(phrases, NOW).streak, 3);
});

test('streaming: totais diário, mensal e por serviço', () => {
  const s1 = { ...manualSession('netflix', 30, NOW - H) };
  const s2 = { ...manualSession('youtube', 15, NOW - 2 * H) };
  const s3 = { ...manualSession('netflix', 60, NOW - 2 * D) };
  const s4 = { ...manualSession('netflix', 60, NOW - 40 * D) };
  const s5 = { ...manualSession('netflix', 99, NOW - H), deletedAt: NOW };
  const sessions = Object.fromEntries([s1, s2, s3, s4, s5].map((s) => [s.id, s]));
  const st = streamingStats(sessions, NOW, 30);
  assert.equal(st.today.total, 45 * 60);
  assert.equal(st.today.netflix, 30 * 60);
  assert.equal(st.month.total, 105 * 60);
  assert.equal(st.month.netflix, 90 * 60);
  assert.equal(st.all.total, 165 * 60);
  assert.equal(st.ranking[0].id, 'netflix');
  assert.equal(st.goalProgress, 1.5);
  assert.equal(st.streak, 1);
  assert.equal(st.series30.at(-1).total, 45 * 60);
  assert.equal(st.heat.length, 105);
});
