// Estatísticas de frases e de tempo de streaming.
import { dayKey, monthKey, lastDays, daysOfMonthSoFar, daysInMonth, keyToTs } from './time.js';
import { SERVICES } from './streaming.js';

// ---------------- Frases ----------------

/** Frases que contam como "adicionadas": todas, exceto as apagadas por digitação incorreta. */
export function countedPhrases(phrases) {
  return Object.values(phrases || {}).filter((p) => p && p.createdAt && p.deleteReason !== 'typo');
}

export function learnedPhrases(phrases) {
  return Object.values(phrases || {}).filter((p) => p && p.deletedAt && p.deleteReason === 'learned');
}

/** Média de aprendizado: aprendidas ÷ adicionadas no período (em %). null quando não há dados. */
export function learningRate(added, learned) {
  if (!added && !learned) return null;
  if (!added) return 100 * learned; // aprendeu frases antigas sem adicionar novas
  return Math.round((learned / added) * 100);
}

export function rateTier(rate) {
  if (rate === null || rate === undefined) return { id: 'none', label: 'Sem dados', color: '#8b8fa3', grad: ['#5b5f73', '#9aa0b8'] };
  if (rate < 40) return { id: 'low', label: 'Baixa', color: '#ff4d6d', grad: ['#ff2e63', '#ff7a8a'] };
  if (rate < 70) return { id: 'mid', label: 'Regular', color: '#ff9f1c', grad: ['#ff7a00', '#ffc145'] };
  if (rate < 100) return { id: 'good', label: 'Boa', color: '#c6f432', grad: ['#7ed321', '#d4ff4f'] };
  return { id: 'great', label: 'Excelente', color: '#19e3c5', grad: ['#00c9a7', '#3df5ff'] };
}

function byDay(list, field) {
  const m = {};
  for (const p of list) {
    const k = dayKey(p[field]);
    m[k] = (m[k] || 0) + 1;
  }
  return m;
}

export function phraseStats(phrases, now = Date.now()) {
  const counted = countedPhrases(phrases);
  const learned = learnedPhrases(phrases);
  const addedByDay = byDay(counted, 'createdAt');
  const learnedByDay = byDay(learned, 'deletedAt');
  const today = dayKey(now);
  const month = monthKey(now);

  const addedToday = addedByDay[today] || 0;
  const learnedToday = learnedByDay[today] || 0;
  const addedMonth = counted.filter((p) => monthKey(p.createdAt) === month).length;
  const learnedMonth = learned.filter((p) => monthKey(p.deletedAt) === month).length;
  const pending = Object.values(phrases || {}).filter((p) => p && !p.deletedAt).length;

  // sequência de dias seguidos com pelo menos 1 frase aprendida (hoje conta se já houver)
  let streak = 0;
  for (let i = 0; i < 3650; i++) {
    const k = dayKey(now - i * 86400000);
    if (learnedByDay[k]) streak++;
    else if (i === 0) continue;
    else break;
  }

  const monthDays = daysOfMonthSoFar(now);
  const series30 = lastDays(30, now).map((k) => ({ key: k, added: addedByDay[k] || 0, learned: learnedByDay[k] || 0 }));
  const monthSeries = monthDays.map((k) => ({ key: k, added: addedByDay[k] || 0, learned: learnedByDay[k] || 0 }));

  let cumA = 0;
  let cumL = 0;
  const monthCumulative = monthSeries.map((d) => ({ key: d.key, added: (cumA += d.added), learned: (cumL += d.learned) }));

  const bestEntry = Object.entries(learnedByDay).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? 1 : -1))[0];

  const ages = learned.map((p) => (p.deletedAt - p.createdAt) / 86400000).filter((x) => x >= 0);
  const avgDaysToLearn = ages.length ? ages.reduce((a, b) => a + b, 0) / ages.length : null;

  const weekday = [0, 0, 0, 0, 0, 0, 0];
  for (const p of learned) weekday[new Date(p.deletedAt).getDay()]++;

  const dailyLearnAvgMonth = learnedMonth / monthDays.length;
  const dailyAddAvgMonth = addedMonth / monthDays.length;
  const netPerDay = dailyLearnAvgMonth - dailyAddAvgMonth;
  const daysToClear = pending === 0 ? 0 : netPerDay > 0 ? Math.ceil(pending / netPerDay) : null;
  const projectedLearnedMonth = Math.round(dailyLearnAvgMonth * daysInMonth(now));

  return {
    addedToday,
    learnedToday,
    rateToday: learningRate(addedToday, learnedToday),
    addedMonth,
    learnedMonth,
    rateMonth: learningRate(addedMonth, learnedMonth),
    pending,
    totalAdded: counted.length,
    totalLearned: learned.length,
    rateAll: learningRate(counted.length, learned.length),
    streak,
    bestDay: bestEntry ? { key: bestEntry[0], count: bestEntry[1] } : null,
    avgDaysToLearn,
    weekday,
    series30,
    monthSeries,
    monthCumulative,
    dailyLearnAvgMonth,
    dailyAddAvgMonth,
    daysToClear,
    projectedLearnedMonth,
  };
}

// ---------------- Streaming ----------------

export function sessionsAlive(sessions) {
  return Object.values(sessions || {}).filter((s) => s && !s.deletedAt && s.seconds > 0);
}

export function streamingStats(sessions, now = Date.now(), goalMin = 60) {
  const list = sessionsAlive(sessions);
  const today = dayKey(now);
  const month = monthKey(now);
  const perDay = {}; // key -> {total, [service]: s}
  for (const s of list) {
    const k = dayKey(s.start);
    const d = (perDay[k] ||= { total: 0 });
    d.total += s.seconds;
    d[s.service] = (d[s.service] || 0) + s.seconds;
  }
  const sumBy = (filter) => {
    const out = { total: 0 };
    for (const s of list) {
      if (!filter(s)) continue;
      out.total += s.seconds;
      out[s.service] = (out[s.service] || 0) + s.seconds;
    }
    return out;
  };
  const todayAgg = sumBy((s) => dayKey(s.start) === today);
  const monthAgg = sumBy((s) => monthKey(s.start) === month);
  const allAgg = sumBy(() => true);

  const series30 = lastDays(30, now).map((k) => ({ key: k, ...(perDay[k] || { total: 0 }) }));
  const monthDays = daysOfMonthSoFar(now);
  const monthSeries = monthDays.map((k) => ({ key: k, ...(perDay[k] || { total: 0 }) }));

  const goalSec = goalMin * 60;
  let streak = 0;
  for (let i = 0; i < 3650; i++) {
    const k = dayKey(now - i * 86400000);
    if ((perDay[k]?.total || 0) >= goalSec && goalSec > 0) streak++;
    else if (i === 0) continue;
    else break;
  }
  const best = Object.entries(perDay).sort((a, b) => b[1].total - a[1].total)[0];
  const activeDaysMonth = monthDays.filter((k) => (perDay[k]?.total || 0) > 0).length;

  // heatmap: últimas 15 semanas
  const heat = lastDays(105, now).map((k) => ({ key: k, total: perDay[k]?.total || 0, dow: new Date(keyToTs(k)).getDay() }));

  const ranking = SERVICES.map((s) => ({ id: s.id, name: s.name, color: s.color, month: monthAgg[s.id] || 0, today: todayAgg[s.id] || 0, all: allAgg[s.id] || 0 })).sort(
    (a, b) => b.month - a.month || b.all - a.all,
  );

  return {
    today: todayAgg,
    month: monthAgg,
    all: allAgg,
    series30,
    monthSeries,
    goalSec,
    goalProgress: goalSec ? todayAgg.total / goalSec : 0,
    streak,
    best: best ? { key: best[0], total: best[1].total } : null,
    avgPerDayMonth: monthAgg.total / monthDays.length,
    activeDaysMonth,
    heat,
    ranking,
    recent: list.sort((a, b) => b.start - a.start).slice(0, 40),
  };
}
