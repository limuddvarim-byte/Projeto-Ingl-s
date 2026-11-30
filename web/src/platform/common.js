// Funções compartilhadas pelos adaptadores de plataforma.
export function bytesToBase64(buf) {
  const bytes = new Uint8Array(buf);
  let s = '';
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return btoa(s);
}

export async function fetchHttp(req) {
  const res = await fetch(req.url, { method: req.method || 'GET', headers: req.headers || {}, body: req.body });
  if (req.responseType === 'base64') {
    if (res.status !== 200) return { status: res.status, text: await res.text() };
    return { status: res.status, base64: bytesToBase64(await res.arrayBuffer()) };
  }
  return { status: res.status, text: await res.text() };
}

export async function copyWithBrowser(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

let currentAudio = null;
export function playBase64Audio(b64) {
  if (currentAudio) currentAudio.pause();
  currentAudio = new Audio('data:audio/mpeg;base64,' + b64);
  return currentAudio.play();
}

export function pickImageWithInput() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return resolve(null);
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.readAsDataURL(f);
    };
    input.click();
  });
}

/** Reduz uma imagem (dataURL) para um ícone quadrado de `size` px. */
export function resizeImage(dataUrl, size = 192) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const ctx = c.getContext('2d');
      const s = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      resolve(c.toDataURL('image/png'));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
