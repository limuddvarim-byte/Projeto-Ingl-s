// Verificação de atualizações nas Releases do GitHub.
export function compareVersions(a, b) {
  const pa = String(a).replace(/^v/, '').split('.').map((x) => parseInt(x, 10) || 0);
  const pb = String(b).replace(/^v/, '').split('.').map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
}

export const ASSET_NAMES = { desktop: 'Ingles-Setup.exe', android: 'Ingles.apk', extension: 'Ingles-extensao.zip' };

export async function checkUpdate(http, repo, current, kind) {
  const res = await http({ method: 'GET', url: `https://api.github.com/repos/${repo}/releases/latest`, headers: { accept: 'application/vnd.github+json' } });
  if (res.status !== 200) throw new Error('Não consegui consultar as atualizações (' + res.status + ')');
  const rel = JSON.parse(res.text);
  const latest = String(rel.tag_name || '').replace(/^v/, '');
  const asset = (rel.assets || []).find((a) => a.name === ASSET_NAMES[kind]);
  return {
    latest,
    hasUpdate: !!latest && compareVersions(latest, current) > 0,
    url: asset ? asset.browser_download_url : rel.html_url,
    page: rel.html_url,
    notes: rel.body || '',
  };
}
