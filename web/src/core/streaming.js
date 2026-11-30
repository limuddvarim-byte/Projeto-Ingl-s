// Serviços de streaming e lógica (pura) do cronômetro automático.
import { uid } from './ids.js';
import { dayKey } from './time.js';

// Ordem fixa = ordem das cores nos gráficos (paleta validada para daltonismo nos dois temas).
export const SERVICES = [
  {
    id: 'disney', chartLight: '#257de0', chartDark: '#338ced', name: 'Disney+', color: '#1f6fff', gradient: ['#0b1a5e', '#1f80ff'],
    domains: ['disneyplus.com'], watch: /\/(video|play)\//,
    packages: ['com.disney.disneyplus'], url: 'https://www.disneyplus.com',
  },
  {
    id: 'crunchyroll', chartLight: '#f47230', chartDark: '#e76624', name: 'Crunchyroll', color: '#ff7a1a', gradient: ['#ff5e00', '#ffa83d'],
    domains: ['crunchyroll.com'], watch: /\/watch\//,
    packages: ['com.crunchyroll.crunchyroid'], url: 'https://www.crunchyroll.com',
  },
  {
    id: 'prime', chartLight: '#00b894', chartDark: '#00a888', name: 'Prime Video', color: '#00a8e1', gradient: ['#002a5c', '#00a8e1'],
    domains: ['primevideo.com', 'amazon.com', 'amazon.com.br'], watch: /primevideo|\/gp\/video|\/dp\//,
    packages: ['com.amazon.avod.thirdpartyclient', 'com.amazon.avod'], url: 'https://www.primevideo.com',
  },
  {
    id: 'appletv', chartLight: '#f2a600', chartDark: '#d28e05', name: 'Apple TV', color: '#a1a1aa', gradient: ['#111114', '#4b4b55'],
    domains: ['tv.apple.com'], watch: /./,
    packages: ['com.apple.atve.androidtv.appletv', 'com.apple.atve.sony.appletv', 'com.apple.atve.amazon.appletv'], url: 'https://tv.apple.com',
  },
  {
    id: 'youtube', chartLight: '#ee7fac', chartDark: '#e24d8b', name: 'YouTube', color: '#ff0033', gradient: ['#b00020', '#ff3355'],
    domains: ['youtube.com'], watch: /\/(watch|shorts|live|embed)/,
    packages: ['com.google.android.youtube'], url: 'https://www.youtube.com/?hl=en&gl=US',
  },
  {
    id: 'max', chartLight: '#6a4ce2', chartDark: '#9887ef', name: 'HBO Max', color: '#7b2ff7', gradient: ['#1b0f8f', '#7b2ff7'],
    domains: ['max.com', 'hbomax.com'], watch: /\/(video|player|watch)/,
    packages: ['com.wbd.stream', 'com.hbo.hbonow', 'com.hbo.max'], url: 'https://play.hbomax.com',
  },
  {
    id: 'netflix', chartLight: '#ec4647', chartDark: '#eb6263', name: 'Netflix', color: '#e50914', gradient: ['#7a0006', '#ff1f2b'],
    domains: ['netflix.com'], watch: /\/watch\//,
    packages: ['com.netflix.mediaclient'], url: 'https://www.netflix.com',
  },
];

export const SERVICE_BY_ID = Object.fromEntries(SERVICES.map((s) => [s.id, s]));

export function serviceForHost(hostname) {
  const h = String(hostname || '').toLowerCase();
  return SERVICES.find((s) => s.domains.some((d) => h === d || h.endsWith('.' + d))) || null;
}

/** O serviço se a URL é uma página de reprodução (evita contar trailers da home). */
export function serviceForUrl(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const s = serviceForHost(u.hostname);
  if (!s) return null;
  const target = u.hostname + u.pathname;
  return s.watch.test(target) ? s : null;
}

export function serviceForPackage(pkg) {
  return SERVICES.find((s) => s.packages.includes(pkg)) || null;
}

export const MAX_GAP_MS = 30000; // um "tick" nunca soma mais que 30s (evita contar suspensão)

/**
 * Redutor do cronômetro. Estado por "fonte" (aba do navegador ou app do celular).
 * ev: {type:'play'|'pause'|'tick'|'close', key, service, now}
 * Retorna {state, upserts} — upserts são sessões para gravar.
 */
export function trackerReduce(state, ev, deviceSource = 'auto') {
  const active = { ...(state.active || {}) };
  const upserts = [];
  const now = ev.now ?? Date.now();
  const key = String(ev.key);
  let cur = active[key];

  const accumulate = () => {
    if (!cur || !cur.playing) return;
    const delta = Math.max(0, Math.min(now - cur.lastTick, MAX_GAP_MS));
    // virada do dia: fecha a sessão de ontem e abre outra hoje
    if (dayKey(cur.lastTick) !== dayKey(now)) {
      const midnight = new Date(now);
      midnight.setHours(0, 0, 0, 0);
      const before = Math.max(0, Math.min(midnight.getTime() - cur.lastTick, delta));
      cur = { ...cur, seconds: cur.seconds + before / 1000 };
      upserts.push(toSession(cur, true, now, deviceSource));
      cur = { ...cur, id: uid('s_'), start: midnight.getTime(), seconds: (delta - before) / 1000, lastTick: now };
    } else {
      cur = { ...cur, seconds: cur.seconds + delta / 1000, lastTick: now };
    }
  };

  switch (ev.type) {
    case 'play': {
      if (cur && cur.service !== ev.service) {
        accumulate();
        upserts.push(toSession(cur, true, now, deviceSource));
        cur = null;
      }
      if (!cur) cur = { id: uid('s_'), service: ev.service, start: now, seconds: 0, lastTick: now, playing: true };
      else {
        accumulate();
        cur = { ...cur, playing: true, lastTick: now };
      }
      upserts.push(toSession(cur, false, now, deviceSource));
      active[key] = cur;
      break;
    }
    case 'tick': {
      if (!cur) break;
      accumulate();
      active[key] = cur;
      upserts.push(toSession(cur, false, now, deviceSource));
      break;
    }
    case 'pause':
    case 'close': {
      if (!cur) break;
      accumulate();
      upserts.push(toSession(cur, true, now, deviceSource));
      delete active[key];
      break;
    }
    default:
      break;
  }
  // sessões vazias (play/pause instantâneo) não interessam
  const filtered = upserts.filter((s) => s.seconds >= 1 || !s.ended);
  return { state: { ...state, active }, upserts: filtered };
}

function toSession(cur, ended, now, source) {
  return {
    id: cur.id,
    service: cur.service,
    start: cur.start,
    seconds: Math.round(cur.seconds),
    source,
    ended,
    updatedAt: now,
    deletedAt: null,
  };
}

export function manualSession(service, minutes, ts = Date.now()) {
  return {
    id: uid('s_'),
    service,
    start: ts,
    seconds: Math.round(minutes * 60),
    source: 'manual',
    ended: true,
    updatedAt: Date.now(),
    deletedAt: null,
  };
}
