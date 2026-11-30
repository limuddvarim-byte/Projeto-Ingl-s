// Mini parser/sanitizador de HTML para o texto rico das frases.
// Funciona sem DOM (Node, service worker) e é usado em toda a tríade.

const VOID = new Set(['br', 'img', 'hr', 'wbr']);
const BLOCK = new Set(['div', 'p', 'li', 'ul', 'ol', 'h1', 'h2', 'h3', 'h4', 'blockquote', 'section', 'article']);
const ALLOWED = new Set(['b', 'strong', 'i', 'em', 'u', 's', 'span', 'br', 'div', 'p', 'font', 'mark', 'sub', 'sup', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'blockquote']);
const FORMAT_TAGS = new Set(['b', 'strong', 'i', 'em', 'u', 'mark', 's']);
const ALLOWED_STYLES = new Set([
  'color', 'background-color', 'font-weight', 'font-style', 'text-decoration', 'text-decoration-line',
  'text-decoration-color', 'text-decoration-style', 'text-decoration-thickness', 'text-underline-offset', 'font-family', 'font-size',
]);

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };

export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (m, e) => {
    const k = e.toLowerCase();
    if (k[0] === '#') {
      const code = k[1] === 'x' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[k] ?? m;
  });
}

export function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function parseAttrs(src) {
  const attrs = {};
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(src))) attrs[m[1].toLowerCase()] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
  return attrs;
}

/** Converte HTML em árvore: {type:'root'|'el'|'text', tag, attrs, children, text} */
export function parseHtml(html) {
  const root = { type: 'root', children: [] };
  const stack = [root];
  const re = /<!--[\s\S]*?-->|<\/?([a-zA-Z][a-zA-Z0-9]*)([^>]*)>|([^<]+)|</g;
  let m;
  html = String(html ?? '');
  while ((m = re.exec(html))) {
    const top = stack[stack.length - 1];
    if (m[0].startsWith('<!--')) continue;
    if (m[3] !== undefined || m[0] === '<') {
      const text = decodeEntities(m[3] ?? '<');
      top.children.push({ type: 'text', text });
      continue;
    }
    const tag = m[1].toLowerCase();
    if (m[0][1] === '/') {
      // fecha o elemento correspondente mais próximo
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].tag === tag) {
          stack.length = i;
          break;
        }
      }
      continue;
    }
    const el = { type: 'el', tag, attrs: parseAttrs(m[2] || ''), children: [] };
    top.children.push(el);
    const selfClosing = /\/\s*$/.test(m[2] || '');
    if (!VOID.has(tag) && !selfClosing && tag !== 'script' && tag !== 'style') stack.push(el);
    if (tag === 'script' || tag === 'style') {
      // descarta conteúdo de script/style
      const end = html.toLowerCase().indexOf(`</${tag}`, re.lastIndex);
      re.lastIndex = end === -1 ? html.length : end;
      el.drop = true;
    }
  }
  return root;
}

export function parseStyle(style) {
  const out = {};
  for (const part of String(style || '').split(';')) {
    const i = part.indexOf(':');
    if (i < 0) continue;
    const k = part.slice(0, i).trim().toLowerCase();
    const v = part.slice(i + 1).trim();
    if (k && v) out[k] = v;
  }
  return out;
}

function safeStyleValue(v) {
  return !/url\s*\(|expression|javascript:|[<>]/i.test(v);
}

function serializeStyle(obj) {
  return Object.entries(obj)
    .map(([k, v]) => `${k}: ${v}`)
    .join('; ');
}

/** Remove tudo que não for formatação de texto permitida. */
export function sanitizeHtml(html) {
  return serialize(parseHtml(html));
}

function serialize(node) {
  if (node.type === 'text') return escapeHtml(node.text).replace(/ /g, '&nbsp;');
  if (node.drop) return '';
  const inner = (node.children || []).map(serialize).join('');
  if (node.type === 'root') return inner;
  let tag = node.tag;
  if (!ALLOWED.has(tag)) return inner; // desembrulha tags desconhecidas
  const attrs = [];
  let style = {};
  if (tag === 'font') {
    // <font color> vira <span style="color">
    if (node.attrs.color) style.color = node.attrs.color;
    tag = 'span';
  }
  if (node.attrs.style) {
    for (const [k, v] of Object.entries(parseStyle(node.attrs.style))) {
      if (ALLOWED_STYLES.has(k) && safeStyleValue(v)) style[k] = v;
    }
  }
  const cls = (node.attrs.class || '').split(/\s+/).filter((c) => c === 'term' || c === 'hl');
  if (cls.length) attrs.push(`class="${cls.join(' ')}"`);
  if (cls.includes('term') && node.attrs['data-note'] !== undefined) attrs.push(`data-note="${escapeHtml(node.attrs['data-note'])}"`);
  if (Object.keys(style).length) attrs.push(`style="${escapeHtml(serializeStyle(style))}"`);
  if (tag === 'span' && !attrs.length) return inner; // span vazio é inútil
  if (VOID.has(tag)) return `<${tag}>`;
  return `<${tag}${attrs.length ? ' ' + attrs.join(' ') : ''}>${inner}</${tag}>`;
}

/** Texto puro (as explicações das setas ficam em atributos, então nunca entram aqui). */
export function plainText(html) {
  const out = [];
  const walk = (n) => {
    if (n.drop) return;
    if (n.type === 'text') out.push(n.text);
    else if (n.type === 'el' && n.tag === 'br') out.push('\n');
    else {
      const block = n.type === 'el' && BLOCK.has(n.tag);
      if (block && out.length && !out[out.length - 1].endsWith('\n')) out.push('\n');
      (n.children || []).forEach(walk);
      if (block) out.push('\n');
    }
  };
  walk(parseHtml(html));
  return out
    .join('')
    .replace(/ /g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

/** Texto em uma única linha (para prompts e para o áudio). */
export function oneLine(html) {
  return plainText(html).replace(/\s*\n\s*/g, ' ').trim();
}

function isFormatting(node) {
  if (node.type !== 'el') return false;
  if (FORMAT_TAGS.has(node.tag)) return true;
  if (node.tag === 'font' && node.attrs.color) return true;
  const cls = node.attrs.class || '';
  if (/\b(term|hl)\b/.test(cls)) return true;
  const st = parseStyle(node.attrs.style);
  if (st.color || st['background-color']) return true;
  if (st['font-weight'] && /bold|[6-9]00/.test(st['font-weight'])) return true;
  if (st['font-style'] && /italic|oblique/.test(st['font-style'])) return true;
  if (/underline|line-through/.test((st['text-decoration'] || '') + (st['text-decoration-line'] || ''))) return true;
  return false;
}

/**
 * Trechos destacados (negrito/itálico/sublinhado/cor/seta).
 * Trechos formatados vizinhos (separados só por espaço) viram um único trecho.
 */
export function highlights(html) {
  const runs = []; // {text, hl}
  const walk = (n, hl) => {
    if (n.drop) return;
    if (n.type === 'text') runs.push({ text: n.text, hl });
    else if (n.type === 'el' && n.tag === 'br') runs.push({ text: ' ', hl: false });
    else {
      const h = hl || isFormatting(n);
      const block = n.type === 'el' && BLOCK.has(n.tag);
      if (block) runs.push({ text: ' ', hl: false });
      (n.children || []).forEach((c) => walk(c, h));
      if (block) runs.push({ text: ' ', hl: false });
    }
  };
  walk(parseHtml(html), false);
  const segs = [];
  let cur = null;
  let gap = '';
  for (const r of runs) {
    if (r.hl) {
      if (cur !== null) {
        cur += gap + r.text;
      } else cur = r.text;
      gap = '';
    } else if (cur !== null) {
      if (/^\s*$/.test(r.text)) gap += r.text;
      else {
        segs.push(cur);
        cur = null;
        gap = '';
      }
    }
  }
  if (cur !== null) segs.push(cur);
  return segs.map((s) => s.replace(/ /g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
}

export function hasFormatting(html) {
  return highlights(html).length > 0;
}

/** Lista de termos com seta: [{text, note}] */
export function terms(html) {
  const out = [];
  const walk = (n) => {
    if (n.type === 'el' && /\bterm\b/.test(n.attrs.class || '')) {
      out.push({ text: plainText(serialize(n)).replace(/\s+/g, ' '), note: n.attrs['data-note'] || '' });
    }
    (n.children || []).forEach(walk);
  };
  walk(parseHtml(html));
  return out;
}

/** HTML para enviar ao Anki: frase + explicações das setas embaixo. */
export function toAnkiFront(html) {
  const clean = sanitizeHtml(html);
  const t = terms(clean).filter((x) => x.note);
  if (!t.length) return clean;
  const notes = t.map((x) => `<div style="font-size:0.75em;opacity:.8">↳ <b>${escapeHtml(x.text)}</b>: ${escapeHtml(x.note)}</div>`).join('');
  return `${clean}<div style="margin-top:10px">${notes}</div>`;
}

/** Converte texto simples em HTML seguro (quebras de linha viram <br>). */
export function textToHtml(text) {
  return escapeHtml(String(text ?? '')).replace(/\r?\n/g, '<br>');
}

export function isEmptyHtml(html) {
  return plainText(html).length === 0;
}
