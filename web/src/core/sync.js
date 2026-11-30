// Cliente de sincronização com o servidor Cloudflare Worker.
import { mergeDocs, normalizeDoc } from './doc.js';

export function normalizeUrl(url) {
  url = String(url || '').trim();
  if (!url) return '';
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  return url.replace(/\/+$/, '');
}

/**
 * Envia o documento local, o servidor faz o merge e devolve o resultado.
 * Retorna o doc mesclado (local ∪ servidor).
 */
export async function syncDoc(http, { url, key }, localDoc) {
  const base = normalizeUrl(url);
  if (!base || !key) throw new Error('Sincronização não configurada');
  const res = await http({
    method: 'POST',
    url: base + '/v1/sync',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
    body: JSON.stringify({ doc: localDoc }),
  });
  if (res.status === 401) throw new Error('Chave de sincronização inválida');
  if (res.status < 200 || res.status >= 300) throw new Error('Servidor respondeu ' + res.status);
  const data = JSON.parse(res.text);
  // merge de novo localmente: garante que nada local se perca mesmo se o servidor estiver atrasado
  return mergeDocs(localDoc, normalizeDoc(data.doc));
}

export async function pushBlob(http, { url, key }, id, base64) {
  const res = await http({
    method: 'PUT',
    url: normalizeUrl(url) + '/v1/blob/' + encodeURIComponent(id),
    headers: { 'content-type': 'text/plain', authorization: 'Bearer ' + key },
    body: base64,
  });
  return res.status >= 200 && res.status < 300;
}

export async function pullBlob(http, { url, key }, id) {
  const res = await http({
    method: 'GET',
    url: normalizeUrl(url) + '/v1/blob/' + encodeURIComponent(id),
    headers: { authorization: 'Bearer ' + key },
  });
  if (res.status !== 200) return null;
  return res.text;
}

export async function pingServer(http, url) {
  const res = await http({ method: 'GET', url: normalizeUrl(url) + '/v1/ping' });
  return res.status === 200;
}
