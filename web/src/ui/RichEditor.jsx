// Editor de texto rico da tríade: negrito, itálico, sublinhado, cor da fonte,
// cor do sublinhado e setas com explicação de termos.
import { useEffect, useRef, useState } from 'preact/hooks';
import { Bold, Italic, Underline, Palette, Baseline, ArrowDown, Eraser, Undo2, Redo2 } from 'lucide-preact';
import { sanitizeHtml, textToHtml } from '../core/richtext.js';
import { Modal } from './components.jsx';

export const COLORS = [
  '#ffffff', '#000000', '#19d8c8', '#3dd6ff', '#3d7dff', '#8b5cff', '#c084fc', '#ff4fa3',
  '#ff4d6d', '#ff7a1a', '#ffb020', '#ffe14d', '#c6f432', '#22c55e', '#94a3b8', '#a16207',
];

function selectionIn(el) {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return null;
  const r = sel.getRangeAt(0);
  if (!el.contains(r.commonAncestorContainer)) return null;
  return r;
}

function unwrap(node) {
  const p = node.parentNode;
  while (node.firstChild) p.insertBefore(node.firstChild, node);
  p.removeChild(node);
}

function closestIn(node, selector, root) {
  let n = node && node.nodeType === 3 ? node.parentNode : node;
  while (n && n !== root) {
    if (n.matches && n.matches(selector)) return n;
    n = n.parentNode;
  }
  return null;
}

export function RichEditor({ html, onChange, placeholder = 'Escreva ou cole aqui…', variant = '', autoFocus, editorRef, onSelectionChange, testid = 'rte' }) {
  const ref = useRef(null);
  const savedRange = useRef(null);
  const [pop, setPop] = useState(null); // 'color' | 'underline'
  const [states, setStates] = useState({});
  const [termEdit, setTermEdit] = useState(null); // {el?, note}

  useEffect(() => {
    ref.current.innerHTML = sanitizeHtml(html || '');
    if (editorRef) editorRef.current = ref.current;
    if (autoFocus) {
      ref.current.focus();
      const r = document.createRange();
      r.selectNodeContents(ref.current);
      r.collapse(false);
      const s = window.getSelection();
      s.removeAllRanges();
      s.addRange(r);
    }
  }, []);

  const emit = () => onChange?.(ref.current.innerHTML);

  const refreshStates = () => {
    try {
      setStates({ bold: document.queryCommandState('bold'), italic: document.queryCommandState('italic'), underline: document.queryCommandState('underline') });
    } catch {}
    onSelectionChange?.(selectionIn(ref.current));
  };

  useEffect(() => {
    const h = () => {
      if (ref.current && selectionIn(ref.current)) {
        savedRange.current = selectionIn(ref.current).cloneRange();
        refreshStates();
      }
    };
    document.addEventListener('selectionchange', h);
    return () => document.removeEventListener('selectionchange', h);
  }, []);

  const restore = () => {
    ref.current.focus();
    if (savedRange.current) {
      const s = window.getSelection();
      s.removeAllRanges();
      s.addRange(savedRange.current);
    }
  };

  const exec = (cmd, val = null) => {
    restore();
    try {
      document.execCommand('styleWithCSS', false, cmd === 'foreColor');
    } catch {}
    document.execCommand(cmd, false, val);
    emit();
    refreshStates();
  };

  const underlineColor = (color) => {
    restore();
    const r = selectionIn(ref.current);
    if (!r || r.collapsed) return;
    const frag = r.extractContents();
    const u = document.createElement('u');
    u.style.textDecorationColor = color;
    u.style.textDecorationThickness = '2px';
    u.appendChild(frag);
    u.querySelectorAll('u').forEach(unwrap); // evita sublinhado duplo
    r.insertNode(u);
    const s = window.getSelection();
    s.removeAllRanges();
    const nr = document.createRange();
    nr.selectNodeContents(u);
    s.addRange(nr);
    emit();
  };

  const clearFormat = () => {
    restore();
    const r = selectionIn(ref.current);
    if (!r) return;
    document.execCommand('removeFormat');
    // remove sublinhados coloridos e cores dentro da seleção
    const root = ref.current;
    root.querySelectorAll('u, span, b, strong, i, em, font').forEach((el) => {
      if (r.intersectsNode(el) && !el.classList.contains('term')) unwrap(el);
    });
    emit();
  };

  const openTerm = () => {
    const r = savedRange.current;
    const existing = r ? closestIn(r.startContainer, '.term', ref.current) : null;
    if (existing) return setTermEdit({ el: existing, note: existing.getAttribute('data-note') || '' });
    if (!r || r.collapsed) return setTermEdit({ error: true });
    setTermEdit({ note: '' });
  };

  const saveTerm = (note) => {
    if (termEdit.el) {
      termEdit.el.setAttribute('data-note', note);
    } else {
      restore();
      const r = selectionIn(ref.current);
      if (r && !r.collapsed) {
        const span = document.createElement('span');
        span.className = 'term';
        span.setAttribute('data-note', note);
        span.appendChild(r.extractContents());
        span.querySelectorAll('.term').forEach(unwrap);
        r.insertNode(span);
      }
    }
    setTermEdit(null);
    emit();
  };

  const removeTerm = () => {
    if (termEdit.el) unwrap(termEdit.el);
    setTermEdit(null);
    emit();
  };

  const onPaste = (e) => {
    e.preventDefault();
    const dt = e.clipboardData;
    const htmlData = dt.getData('text/html');
    const clean = htmlData ? sanitizeHtml(htmlData.replace(/^[\s\S]*<!--StartFragment-->|<!--EndFragment-->[\s\S]*$/g, '')) : textToHtml(dt.getData('text/plain'));
    document.execCommand('insertHTML', false, clean);
    emit();
  };

  const onClickArea = (e) => {
    const t = closestIn(e.target, '.term', ref.current);
    if (t && e.detail === 2) setTermEdit({ el: t, note: t.getAttribute('data-note') || '' });
  };

  const T = ({ title, on, onClick, children, testid: tid }) => (
    <button class={'tool' + (on ? ' on' : '')} title={title} aria-label={title} data-testid={tid} onMouseDown={(e) => e.preventDefault()} onClick={onClick}>
      {children}
    </button>
  );

  return (
    <div class="rte" data-testid={testid}>
      <div class="rte-tools">
        <T title="Negrito" on={states.bold} onClick={() => exec('bold')} testid="tool-bold">
          <Bold />
        </T>
        <T title="Itálico" on={states.italic} onClick={() => exec('italic')} testid="tool-italic">
          <Italic />
        </T>
        <T title="Sublinhado" on={states.underline} onClick={() => exec('underline')} testid="tool-underline">
          <Underline />
        </T>
        <span class="tool-sep" />
        <T title="Cor da fonte" on={pop === 'color'} onClick={() => setPop(pop === 'color' ? null : 'color')} testid="tool-color">
          <Palette />
        </T>
        <T title="Cor do sublinhado" on={pop === 'underline'} onClick={() => setPop(pop === 'underline' ? null : 'underline')} testid="tool-ucolor">
          <Baseline />
        </T>
        <T title="Seta com explicação do termo" onClick={openTerm} testid="tool-term">
          <ArrowDown />
        </T>
        <span class="tool-sep" />
        <T title="Limpar formatação" onClick={clearFormat}>
          <Eraser />
        </T>
        <T title="Desfazer" onClick={() => exec('undo')}>
          <Undo2 />
        </T>
        <T title="Refazer" onClick={() => exec('redo')}>
          <Redo2 />
        </T>
        {pop && (
          <div class="palette-pop" onMouseDown={(e) => e.preventDefault()}>
            <div class="title">{pop === 'color' ? 'Cor da fonte (texto selecionado)' : 'Cor do sublinhado (texto selecionado)'}</div>
            {COLORS.map((c) => (
              <button
                class="sw"
                key={c}
                style={{ background: c }}
                aria-label={c}
                data-testid={'sw-' + c}
                onClick={() => {
                  pop === 'color' ? exec('foreColor', c) : underlineColor(c);
                  setPop(null);
                }}
              />
            ))}
            <label class="custom">
              Personalizada
              <input
                type="color"
                onChange={(e) => {
                  pop === 'color' ? exec('foreColor', e.target.value) : underlineColor(e.target.value);
                  setPop(null);
                }}
              />
            </label>
          </div>
        )}
      </div>
      <div
        ref={ref}
        class={'rte-area ' + variant}
        contentEditable
        data-placeholder={placeholder}
        data-testid={testid + '-area'}
        onInput={emit}
        onPaste={onPaste}
        onKeyUp={refreshStates}
        onMouseUp={refreshStates}
        onClick={onClickArea}
        spellcheck={false}
      />
      {termEdit && <TermModal state={termEdit} onSave={saveTerm} onRemove={removeTerm} onClose={() => setTermEdit(null)} />}
    </div>
  );
}

function TermModal({ state, onSave, onRemove, onClose }) {
  const [note, setNote] = useState(state.note || '');
  if (state.error)
    return (
      <Modal title="Seta com explicação" icon={ArrowDown} onClose={onClose} size="narrow" footer={<button class="btn primary" onClick={onClose}>Entendi</button>}>
        <p class="muted">Selecione primeiro a parte da frase que vai receber a seta.</p>
      </Modal>
    );
  return (
    <Modal
      title={state.el ? 'Editar explicação' : 'Seta com explicação'}
      icon={ArrowDown}
      onClose={onClose}
      size="narrow"
      footer={
        <>
          {state.el && (
            <button class="btn ghost" onClick={onRemove}>
              Remover seta
            </button>
          )}
          <button class="btn primary" data-testid="term-save" onClick={() => onSave(note.trim())}>
            Salvar
          </button>
        </>
      }
    >
      <label class="label">Explicação (opcional) — aparece ao tocar na seta e não vira áudio</label>
      <textarea class="input" data-testid="term-note" autoFocus value={note} onInput={(e) => setNote(e.target.value)} placeholder="Ex.: phrasal verb que significa desistir" />
    </Modal>
  );
}
