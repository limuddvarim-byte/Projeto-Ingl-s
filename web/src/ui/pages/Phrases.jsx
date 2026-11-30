// Página "Frases": estatísticas do dia, lista de frases e aba "Textos" (editor).
import { useMemo, useRef, useState, useEffect } from 'preact/hooks';
import {
  Plus, Search, Trash2, Volume2, Languages, BookOpen, Send, Pencil, Layers, Sparkles, GraduationCap, Ban, TrendingUp, BookmarkPlus,
  CircleCheck, RefreshCw, MessageSquareText, FileText, ScanText, Camera, Image as ImageIcon, X,
} from 'lucide-preact';
import { useStore, removePhrase, toast, saveRecord, deleteRecord } from '../store.js';
import { sortedPhrases, alive } from '../../core/doc.js';
import { phraseStats, rateTier } from '../../core/stats.js';
import { PhraseText } from '../PhraseText.jsx';
import { PhraseEditor, usePromptRunner } from '../PhraseEditor.jsx';
import { Modal, Empty, Choice, Seg, Progress } from '../components.jsx';
import { RichEditor } from '../RichEditor.jsx';
import { playPhrase, sendToAnki, generateAll, phrasesNeedingAudio, ttsReady } from '../actions.js';
import { platform } from '../../platform/index.js';
import { uid } from '../../core/ids.js';
import { textToHtml, oneLine, sanitizeHtml } from '../../core/richtext.js';
import { shortDay } from '../../core/time.js';

export function PhraseStatCards({ phrases }) {
  const s = useMemo(() => phraseStats(phrases), [phrases]);
  const tier = rateTier(s.rateToday);
  return (
    <div class="stat-cards" data-testid="phrase-stats">
      <div class="stat">
        <span class="bar" style={{ background: 'var(--grad-cool)' }} />
        <span class="ic" style={{ background: 'var(--grad-cool)' }}>
          <BookmarkPlus />
        </span>
        <div class="lbl">Frases adicionadas (para aprender) hoje</div>
        <div class="val" data-testid="added-today">{s.addedToday}</div>
      </div>
      <div class="stat">
        <span class="bar" style={{ background: 'var(--grad-violet)' }} />
        <span class="ic" style={{ background: 'var(--grad-violet)' }}>
          <GraduationCap />
        </span>
        <div class="lbl">Frases aprendidas hoje</div>
        <div class="val" data-testid="learned-today">{s.learnedToday}</div>
      </div>
      <div class="stat" style={{ background: `linear-gradient(135deg, ${tier.grad[0]}22, ${tier.grad[1]}11), var(--surface)` }}>
        <span class="bar" style={{ background: `linear-gradient(${tier.grad[0]}, ${tier.grad[1]})` }} />
        <span class="ic" style={{ background: `linear-gradient(135deg, ${tier.grad[0]}, ${tier.grad[1]})` }}>
          <TrendingUp />
        </span>
        <div class="lbl">Média de aprendizado</div>
        <div class="val" data-testid="rate-today" style={{ color: tier.color }}>
          {s.rateToday === null ? '—' : s.rateToday}
          {s.rateToday !== null && <small>%</small>}
        </div>
        <span class="tier-tag" style={{ background: tier.color }}>{tier.label}</span>
      </div>
    </div>
  );
}

function useLongPress(onLong, ms = 480) {
  const timer = useRef(null);
  const start = useRef(null);
  const fired = useRef(false);
  const clear = () => clearTimeout(timer.current);
  return {
    fired,
    handlers: {
      onPointerDown: (e) => {
        if (e.button === 2) return;
        fired.current = false;
        start.current = { x: e.clientX, y: e.clientY };
        e.currentTarget.classList.add('pressing');
        const el = e.currentTarget;
        timer.current = setTimeout(() => {
          fired.current = true;
          el.classList.remove('pressing');
          if (navigator.vibrate) navigator.vibrate(18);
          onLong();
        }, ms);
      },
      onPointerMove: (e) => {
        if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 9) {
          clear();
          e.currentTarget.classList.remove('pressing');
        }
      },
      onPointerUp: (e) => {
        clear();
        e.currentTarget.classList.remove('pressing');
        setTimeout(() => (fired.current = false), 60);
      },
      onPointerLeave: (e) => {
        clear();
        e.currentTarget.classList.remove('pressing');
      },
      onContextMenu: (e) => {
        e.preventDefault();
        clear();
        onLong();
      },
    },
  };
}

function PhraseCard({ p, selected, onSelect, index }) {
  const lp = useLongPress(() => onSelect(p.id));
  return (
    <div class={'phrase' + (selected ? ' selected' : '')} {...lp.handlers} data-testid="phrase" style={{ animationDelay: Math.min(index, 12) * 25 + 'ms' }}>
      <PhraseText html={p.html} suppressRef={lp.fired} />
      <div class="phrase-meta">
        {p.audio && (
          <button
            class="mini"
            onClick={(e) => {
              e.stopPropagation();
              playPhrase(p);
            }}
            title="Ouvir"
          >
            <Volume2 /> ouvir
          </button>
        )}
        {p.back && (
          <span class="mini">
            <Layers /> verso
          </span>
        )}
        {p.anki && (
          <span class="mini">
            <Send /> {p.anki.deck}
          </span>
        )}
        <span class="mini" style={{ background: 'transparent', paddingLeft: 0 }}>
          {shortDay(new Date(p.createdAt).toISOString().slice(0, 10))}
        </span>
      </div>
    </div>
  );
}

function DeleteChoice({ phrase, onClose }) {
  return (
    <Modal title="Apagar frase" icon={Trash2} iconBg="linear-gradient(135deg,#ff4d6d,#ff7a59)" onClose={onClose} size="narrow">
      <p class="muted small" style={{ marginTop: 0 }}>
        “{oneLine(phrase.html).slice(0, 120)}”
      </p>
      <Choice
        icon={CircleCheck}
        bg="linear-gradient(135deg,#00c9a7,#3df5ff)"
        title="Apagar frase (foi aprendida)"
        text="Conta nas suas estatísticas de aprendizado"
        testid="del-learned"
        onClick={() => {
          removePhrase(phrase.id, 'learned');
          toast('Mais uma aprendida! 🎉');
          onClose(true);
        }}
      />
      <Choice
        icon={Ban}
        bg="linear-gradient(135deg,#ff4d6d,#ff7a59)"
        title="Apagar frase (Digitação incorreta)"
        text="Descartada: sai também da contagem de adicionadas"
        testid="del-typo"
        onClick={() => {
          removePhrase(phrase.id, 'typo');
          toast('Frase descartada');
          onClose(true);
        }}
      />
    </Modal>
  );
}

function AnkiQuick({ phrase, onClose }) {
  const settings = useStore((s) => s.settings);
  const [decks, setDecks] = useState(null);
  const [deck, setDeck] = useState(settings.ankiDeck);
  const [newDeck, setNewDeck] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    platform.anki
      .decks()
      .then(setDecks)
      .catch((e) => {
        toast(e.message, 'error', 4500);
        setDecks([]);
      });
  }, []);
  const send = async () => {
    setBusy(true);
    try {
      const target = (newDeck || deck).trim();
      await sendToAnki(phrase, target);
      toast(`Enviado para “${target}”`);
      onClose();
    } catch (e) {
      toast(e.message, 'error', 4500);
    }
    setBusy(false);
  };
  return (
    <Modal
      title="Enviar ao Anki"
      icon={Send}
      iconBg="var(--grad-warm)"
      size="narrow"
      onClose={onClose}
      footer={
        <button class="btn warm" disabled={busy || decks === null} onClick={send}>
          {busy ? <RefreshCw class="spin" /> : <Send />} Enviar
        </button>
      }
    >
      {decks === null ? (
        <p class="muted">Procurando baralhos…</p>
      ) : (
        <>
          <label class="label">Baralho existente</label>
          <select class="input" value={deck} onChange={(e) => (setDeck(e.target.value), setNewDeck(''))}>
            {[...new Set([...decks, deck])].map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
          <label class="label" style={{ marginTop: 12 }}>
            Ou crie um novo
          </label>
          <input class="input" value={newDeck} onInput={(e) => setNewDeck(e.target.value)} placeholder="Nome do baralho" />
          <p class="muted small">O áudio da ElevenLabs (se houver) vai junto com o card.</p>
        </>
      )}
    </Modal>
  );
}

function AudioBatch({ onClose }) {
  const [state, setState] = useState({ running: false, done: 0, total: phrasesNeedingAudio().length, result: null });
  const cancel = useRef(false);
  const start = async () => {
    cancel.current = false;
    setState((s) => ({ ...s, running: true }));
    const r = await generateAll((done, total) => setState((s) => ({ ...s, done, total })), () => cancel.current);
    setState((s) => ({ ...s, running: false, result: r }));
    if (r.errors.length) toast(r.errors[0], 'error', 4500);
    else toast(`Áudio gerado para ${r.done} frase(s) 🎧`);
  };
  return (
    <Modal
      title="Áudio para todas as frases"
      icon={Volume2}
      iconBg="var(--grad-cool)"
      size="narrow"
      onClose={() => ((cancel.current = true), onClose())}
      footer={
        state.running ? (
          <button class="btn" onClick={() => (cancel.current = true)}>
            Parar
          </button>
        ) : (
          <button class="btn primary" disabled={!ttsReady() || state.total === 0} onClick={start} data-testid="batch-start">
            <Sparkles /> Gerar {state.total} áudio(s)
          </button>
        )
      }
    >
      {!ttsReady() ? (
        <p class="muted">Configure sua chave da ElevenLabs e escolha uma voz em Ajustes → Voz.</p>
      ) : state.total === 0 && !state.result ? (
        <p class="muted">Todas as frases já têm áudio com a voz atual. ✨</p>
      ) : (
        <>
          <p class="muted small" style={{ marginTop: 0 }}>
            Gera o áudio da frente de cada frase com a voz escolhida. As explicações das setas e o verso não viram áudio.
          </p>
          <Progress value={state.total ? state.done / state.total : 1} />
          <p class="small" style={{ marginBottom: 0 }}>
            {state.done} de {state.total}
          </p>
        </>
      )}
    </Modal>
  );
}

function PhraseList() {
  const doc = useStore((s) => s.doc);
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(null); // {phrase?, focusBack?}
  const [deleting, setDeleting] = useState(null);
  const [ankiFor, setAnkiFor] = useState(null);
  const [batch, setBatch] = useState(false);
  const [runPrompt, chooserUi] = usePromptRunner();
  const list = useMemo(() => sortedPhrases(doc), [doc.phrases]);
  const filtered = q ? list.filter((p) => p.text.toLowerCase().includes(q.toLowerCase()) || oneLine(p.back || '').toLowerCase().includes(q.toLowerCase())) : list;
  const sel = selected ? doc.phrases[selected] : null;

  useEffect(() => {
    if (!selected) return;
    const off = (e) => {
      if (!e.target.closest('.phrase.selected') && !e.target.closest('.action-bar') && !e.target.closest('.overlay')) setSelected(null);
    };
    window.addEventListener('pointerdown', off);
    return () => window.removeEventListener('pointerdown', off);
  }, [selected]);

  useEffect(() => {
    const h = () => setEditing({});
    window.addEventListener('ingles:new-phrase', h);
    return () => window.removeEventListener('ingles:new-phrase', h);
  }, []);

  return (
    <>
      <PhraseStatCards phrases={doc.phrases} />
      <div class="toolbar">
        <div class="search">
          <Search />
          <input class="input" placeholder="Buscar nas frases…" value={q} onInput={(e) => setQ(e.target.value)} />
        </div>
        <button class="btn" onClick={() => setBatch(true)} title="Gerar áudio para todas as frases">
          <Volume2 /> <span class="hidden-sm">Áudio para todas</span>
        </button>
        <button class="btn primary" onClick={() => setEditing({})} data-testid="new-phrase">
          <Plus /> <span class="hidden-sm">Nova frase</span>
        </button>
      </div>
      {filtered.length === 0 ? (
        <Empty icon={MessageSquareText} title={q ? 'Nada encontrado' : 'Sua coleção começa aqui'} text={q ? 'Tente outra busca.' : 'Adicione frases e palavras em inglês para estudar depois.'}>
          {!q && (
            <button class="btn primary" onClick={() => setEditing({})}>
              <Plus /> Adicionar a primeira frase
            </button>
          )}
        </Empty>
      ) : (
        <div class="phrase-list">
          {filtered.map((p, i) => (
            <PhraseCard key={p.id} p={p} index={i} selected={selected === p.id} onSelect={setSelected} />
          ))}
        </div>
      )}
      {sel && !sel.deletedAt && (
        <div class="action-bar" data-testid="action-bar">
          <button onClick={() => setEditing({ phrase: sel })}>
            <Pencil /> Editar
          </button>
          <button onClick={() => setEditing({ phrase: sel, focusBack: true })}>
            <Layers /> Flashcard
          </button>
          <button onClick={() => runPrompt('translation', sel.html)}>
            <Languages /> Tradução
          </button>
          <button onClick={() => runPrompt('definition', sel.html)}>
            <BookOpen /> Definição
          </button>
          {sel.audio && (
            <button onClick={() => playPhrase(sel)}>
              <Volume2 /> Ouvir
            </button>
          )}
          <button onClick={() => setAnkiFor(sel)}>
            <Send /> Anki
          </button>
          <span class="sep" />
          <button class="del" onClick={() => setDeleting(sel)} data-testid="delete-phrase">
            <Trash2 /> Apagar
          </button>
        </div>
      )}
      {editing && <PhraseEditor phrase={editing.phrase} focusBack={editing.focusBack} onClose={() => setEditing(null)} />}
      {deleting && <DeleteChoice phrase={deleting} onClose={(done) => (setDeleting(null), done && setSelected(null))} />}
      {ankiFor && <AnkiQuick phrase={ankiFor} onClose={() => setAnkiFor(null)} />}
      {batch && <AudioBatch onClose={() => setBatch(false)} />}
      {chooserUi}
    </>
  );
}

// ---------------- Textos (editor da tríade) ----------------
function Texts() {
  const texts = useStore((s) => s.doc.texts);
  const list = useMemo(() => alive(texts).sort((a, b) => b.updatedAt - a.updatedAt), [texts]);
  const [currentId, setCurrentId] = useState(() => list[0]?.id || null);
  const current = currentId ? texts[currentId] : null;
  const [floating, setFloating] = useState(null);
  const [adding, setAdding] = useState(null);
  const [ocrBusy, setOcrBusy] = useState(false);
  const saveTimer = useRef(null);
  const editorRef = useRef(null);

  const create = (html = '', title = 'Novo texto') => {
    const t = { id: uid('x_'), title, html, createdAt: Date.now(), deletedAt: null };
    saveRecord('texts', t);
    setCurrentId(t.id);
    return t;
  };

  const change = (patch) => {
    const base = texts[currentId];
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => saveRecord('texts', { ...base, ...patch, html: patch.html !== undefined ? sanitizeHtml(patch.html) : base.html }), 500);
  };

  const onSel = (range) => {
    if (!range || range.collapsed) return setFloating(null);
    const rect = range.getBoundingClientRect();
    const div = document.createElement('div');
    div.appendChild(range.cloneContents());
    const html = div.innerHTML;
    if (!oneLine(html)) return setFloating(null);
    setFloating({ x: Math.min(window.innerWidth - 190, Math.max(10, rect.left + rect.width / 2 - 90)), y: Math.max(10, rect.top - 52), html });
  };

  const ocr = async (source) => {
    setOcrBusy(true);
    try {
      const r = await platform.ocr(source);
      if (r && r.text) {
        const now = new Date();
        create(textToHtml(r.text), `Imagem ${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`);
        toast('Texto extraído da imagem ✨');
      } else if (r && r.cancelled) {
      } else toast('Não encontrei texto na imagem', 'error');
    } catch (e) {
      toast(e.message, 'error', 4000);
    }
    setOcrBusy(false);
  };

  return (
    <div class="texts-layout">
      <div>
        <div class="col" style={{ gap: 8, marginBottom: 12 }}>
          <button class="btn primary" onClick={() => create()} data-testid="new-text">
            <Plus /> Novo texto
          </button>
          {platform.caps.ocr && (
            <div class="row">
              <button class="btn cool" style={{ flex: 1 }} disabled={ocrBusy} onClick={() => ocr('gallery')} data-testid="ocr-gallery">
                {ocrBusy ? <RefreshCw class="spin" /> : <ScanText />} Ler imagem
              </button>
              <button class="btn icon" disabled={ocrBusy} onClick={() => ocr('camera')} title="Tirar foto">
                <Camera />
              </button>
            </div>
          )}
        </div>
        {list.map((t) => (
          <button class={'text-item' + (t.id === currentId ? ' on' : '')} key={t.id} onClick={() => setCurrentId(t.id)}>
            <b>{t.title || 'Sem título'}</b>
            <span>{oneLine(t.html).slice(0, 60) || 'vazio'}</span>
          </button>
        ))}
      </div>
      <div>
        {current ? (
          <div class="card" key={current.id}>
            <div class="row between">
              <input class="title-input" value={current.title} onInput={(e) => change({ title: e.target.value })} placeholder="Título" />
              <button
                class="btn sm icon ghost"
                title="Apagar texto"
                onClick={() => {
                  deleteRecord('texts', current.id);
                  setCurrentId(list.find((x) => x.id !== current.id)?.id || null);
                }}
              >
                <Trash2 />
              </button>
            </div>
            <p class="muted small" style={{ marginTop: -4 }}>
              Selecione palavras ou frases e toque em <b>Adicionar às frases</b> — a formatação vai junto.
            </p>
            <RichEditor html={current.html} variant="tall" onChange={(html) => change({ html })} onSelectionChange={onSel} editorRef={editorRef} testid="text-editor" />
          </div>
        ) : (
          <Empty icon={FileText} title="Editor de textos" text={platform.caps.ocr ? 'Crie um texto ou leia uma imagem para extrair o texto.' : 'Cole legendas, artigos ou letras de música e separe as frases que quer estudar.'} />
        )}
      </div>
      {floating && (
        <div class="floating-add" style={{ left: floating.x, top: floating.y }}>
          <button class="btn sm primary" onMouseDown={(e) => e.preventDefault()} onClick={() => (setAdding(floating.html), setFloating(null))} data-testid="add-selection">
            <Plus /> Adicionar às frases
          </button>
        </div>
      )}
      {adding !== null && <PhraseEditor initialHtml={adding} source="text" onClose={() => setAdding(null)} />}
    </div>
  );
}

export default function PhrasesPage() {
  const [tab, setTab] = useState('phrases');
  return (
    <div class="page">
      <div class="page-head">
        <div>
          <h1 class="page-title">
            <span class="grad">Frases</span>
          </h1>
          <p class="page-sub">Toque numa palavra para copiar · pressione a frase para ver as opções</p>
        </div>
        <Seg
          value={tab}
          onChange={setTab}
          options={[
            { value: 'phrases', label: 'Frases', icon: MessageSquareText },
            { value: 'texts', label: 'Textos', icon: FileText },
          ]}
        />
      </div>
      {tab === 'phrases' ? <PhraseList /> : <Texts />}
    </div>
  );
}
