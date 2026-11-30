// Servidor de sincronização da tríade Inglês — Cloudflare Worker + KV.
// Cada conta é identificada por uma chave secreta (ING-XXXX-...). Os dados ficam no KV
// sob o hash SHA-256 da chave, então a chave em si nunca é gravada.
import { mergeDocs, normalizeDoc } from '../../web/src/core/doc.js';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type',
  'access-control-max-age': '86400',
};

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', ...CORS } });

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function account(req) {
  const m = (req.headers.get('authorization') || '').match(/^Bearer\s+(.+)$/i);
  const key = m && m[1].trim();
  if (!key || key.length < 20) return null;
  return sha256(key);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (url.pathname === '/' || url.pathname === '/v1/ping') return json({ ok: true, app: 'Inglês', time: Date.now() });

    const acc = await account(req);
    if (!acc) return json({ error: 'chave ausente ou inválida' }, 401);

    if (url.pathname === '/v1/sync' && req.method === 'POST') {
      let body;
      try {
        body = await req.json();
      } catch {
        return json({ error: 'JSON inválido' }, 400);
      }
      const stored = normalizeDoc(await env.INGLES.get('doc:' + acc, 'json'));
      const merged = mergeDocs(stored, normalizeDoc(body.doc));
      const text = JSON.stringify(merged);
      if (text !== JSON.stringify(stored)) await env.INGLES.put('doc:' + acc, text);
      return json({ doc: merged, serverTime: Date.now() });
    }

    const blob = url.pathname.match(/^\/v1\/blob\/([\w.-]{1,120})$/);
    if (blob) {
      const k = `blob:${acc}:${blob[1]}`;
      if (req.method === 'PUT') {
        const data = await req.text();
        if (data.length > 20 * 1024 * 1024) return json({ error: 'arquivo grande demais' }, 413);
        await env.INGLES.put(k, data);
        return json({ ok: true });
      }
      if (req.method === 'GET') {
        const data = await env.INGLES.get(k);
        return data === null ? json({ error: 'não encontrado' }, 404) : new Response(data, { headers: { 'content-type': 'text/plain', ...CORS } });
      }
    }
    return json({ error: 'rota não encontrada' }, 404);
  },
};
