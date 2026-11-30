// Ponte JS <-> Java (usada pelo app do PC e pelo app Android).
let seq = 0;
const pending = new Map();
const listeners = new Map();

if (typeof window !== 'undefined') {
  window.__native = {
    resolve(id, result, error) {
      const p = pending.get(String(id));
      if (!p) return;
      pending.delete(String(id));
      if (error) p.reject(new Error(error));
      else p.resolve(result);
    },
    emit(name, payload) {
      for (const cb of listeners.get(name) || []) {
        try {
          cb(payload);
        } catch (e) {
          console.error(e);
        }
      }
    },
  };
}

export function waitForBridge(timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    const check = () => {
      if (window.NativeBridge) return resolve(window.NativeBridge);
      if (Date.now() - t0 > timeoutMs) return reject(new Error('Ponte nativa indisponível'));
      setTimeout(check, 20);
    };
    check();
  });
}

export function callNative(method, args = {}) {
  return new Promise((resolve, reject) => {
    const id = String(++seq);
    pending.set(id, { resolve, reject });
    try {
      window.NativeBridge.call(method, JSON.stringify(args), id);
    } catch (e) {
      pending.delete(id);
      reject(e);
    }
  });
}

export function onNative(name, cb) {
  if (!listeners.has(name)) listeners.set(name, new Set());
  listeners.get(name).add(cb);
  return () => listeners.get(name).delete(cb);
}
