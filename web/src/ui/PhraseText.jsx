// Mostra a frase formatada: cada palavra é clicável (copia para a área de transferência)
// e cada termo com seta abre sua explicação.
import { useEffect, useRef, useState } from 'preact/hooks';
import { sanitizeHtml } from '../core/richtext.js';
import { platform } from '../platform/index.js';
import { toast } from './store.js';

const WORD = /[\p{L}\p{N}][\p{L}\p{N}'’\-]*/gu;

function wrapWords(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const text = node.nodeValue;
    WORD.lastIndex = 0;
    if (!WORD.test(text)) continue;
    WORD.lastIndex = 0;
    const frag = document.createDocumentFragment();
    let last = 0;
    let m;
    while ((m = WORD.exec(text))) {
      if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
      const s = document.createElement('span');
      s.className = 'w';
      s.textContent = m[0];
      frag.appendChild(s);
      last = m.index + m[0].length;
    }
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
    node.parentNode.replaceChild(frag, node);
  }
  root.querySelectorAll('.term').forEach((t) => {
    const a = document.createElement('i');
    a.className = 'term-arrow';
    a.setAttribute('role', 'button');
    a.setAttribute('aria-label', 'Ver explicação');
    t.appendChild(a);
  });
}

export function PhraseText({ html, suppressRef }) {
  const ref = useRef(null);
  const [note, setNote] = useState(null);

  useEffect(() => {
    ref.current.innerHTML = sanitizeHtml(html);
    wrapWords(ref.current);
  }, [html]);

  useEffect(() => {
    if (!note) return;
    const close = () => setNote(null);
    window.addEventListener('pointerdown', close);
    window.addEventListener('scroll', close, true);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [note]);

  const onClick = async (e) => {
    if (suppressRef?.current) return;
    const arrow = e.target.closest('.term-arrow');
    const term = e.target.closest('.term');
    if (arrow && term) {
      e.stopPropagation();
      const r = term.getBoundingClientRect();
      const left = Math.max(10, Math.min(window.innerWidth - 330, r.left + r.width / 2 - 30));
      setNote({ x: left, y: r.bottom + 14, arrowX: r.left + r.width / 2 - left - 6, text: term.getAttribute('data-note') || '(sem explicação)', term: term.textContent });
      return;
    }
    const w = e.target.closest('.w');
    if (w) {
      e.stopPropagation();
      await platform.copy(w.textContent);
      w.classList.add('copied');
      setTimeout(() => w.classList.remove('copied'), 650);
      toast(`“${w.textContent}” copiado`);
    }
  };

  return (
    <>
      <div class="phrase-text" ref={ref} onClick={onClick} data-testid="phrase-text" />
      {note && (
        <div class="term-note" style={{ left: note.x, top: note.y, '--arrow-x': note.arrowX + 'px' }} onPointerDown={(e) => e.stopPropagation()}>
          <b>{note.term}</b>
          {note.text}
        </div>
      )}
    </>
  );
}
