const ALPHA = 'abcdefghijklmnopqrstuvwxyz0123456789';

function randomBytes(n) {
  const a = new Uint8Array(n);
  const c = globalThis.crypto;
  if (c && c.getRandomValues) c.getRandomValues(a);
  else for (let i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256);
  return a;
}

export function uid(prefix = '') {
  const b = randomBytes(12);
  let s = '';
  for (const x of b) s += ALPHA[x % ALPHA.length];
  return prefix + Date.now().toString(36) + s;
}

/** Chave de sincronização legível: ING-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX */
export function newSyncKey() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const b = randomBytes(24);
  const groups = [];
  for (let g = 0; g < 6; g++) {
    let s = '';
    for (let i = 0; i < 4; i++) s += chars[b[g * 4 + i] % chars.length];
    groups.push(s);
  }
  return 'ING-' + groups.join('-');
}

/** Hash rápido e estável (FNV-1a 32 bits) em hex — usado para detectar se o texto mudou. */
export function hashText(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}
