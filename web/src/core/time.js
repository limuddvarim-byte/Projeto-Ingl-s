// Utilitários de data/hora (sempre em horário local do dispositivo)
const pad = (n) => String(n).padStart(2, '0');

export function dayKey(ts = Date.now()) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function monthKey(ts = Date.now()) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function startOfDay(ts = Date.now()) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function addDays(ts, n) {
  const d = new Date(ts);
  d.setDate(d.getDate() + n);
  return d.getTime();
}

/** Lista das últimas `n` chaves de dia terminando em `now` (inclusive), em ordem cronológica. */
export function lastDays(n, now = Date.now()) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) out.push(dayKey(addDays(startOfDay(now), -i)));
  return out;
}

/** Dias do mês de `now` até hoje (inclusive). */
export function daysOfMonthSoFar(now = Date.now()) {
  const d = new Date(now);
  const out = [];
  for (let i = 1; i <= d.getDate(); i++) out.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(i)}`);
  return out;
}

export function daysInMonth(now = Date.now()) {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

/** 3725 -> "1h 02min" ; 125 -> "2min" ; 30 -> "30s" */
export function formatDuration(seconds) {
  seconds = Math.max(0, Math.round(seconds || 0));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${pad(m)}min`;
  if (m > 0) return `${m}min`;
  return `${seconds}s`;
}

export function formatClock(seconds) {
  seconds = Math.max(0, Math.round(seconds || 0));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function monthName(ts = Date.now()) {
  return MONTHS[new Date(ts).getMonth()];
}

export function longDate(ts = Date.now()) {
  const d = new Date(ts);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
}

export function shortDay(key) {
  const [, m, d] = key.split('-');
  return `${d}/${m}`;
}

export function keyToTs(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d || 1).getTime();
}
