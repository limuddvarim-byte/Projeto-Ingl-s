// Criar/editar frase + flashcard (frente/verso), prompts para IAs, áudio e Anki.
import { useEffect, useRef, useState } from 'preact/hooks';
import { Sparkles, Languages, BookOpen, ClipboardPaste, Volume2, Send, Layers, Plus, RefreshCw, PenLine, Check } from 'lucide-preact';
import { Modal } from './components.jsx';
import { RichEditor } from './RichEditor.jsx';
import { addPhrase, updatePhrase, toast, useStore, setSetting } from './store.js';
import { isEmptyHtml, textToHtml, sanitizeHtml } from '../core/richtext.js';
import { promptLabel, AI_TARGETS, buildPrompt } from '../core/prompts.js';
import { platform } from '../platform/index.js';
import { generateAudio, playPhrase, sendToAnki, runPrompt, ttsReady } from './actions.js';
import { audioUpToDate } from '../core/doc.js';

export function AiChooser({ prompt, onClose }) {
  // Celular: o prompt já foi copiado; escolhe em qual IA abrir
  return (
    <Modal title="Abrir em qual IA?" icon={Sparkles} onClose={onClose} size="narrow">
      <p class="muted small" style={{ marginTop: 0 }}>
        O prompt já está copiado. Se o app não preencher sozinho, é só colar.
      </p>
      {AI_TARGETS.map((t) => (
        <button
          class="choice"
          key={t.id}
          onClick={async () => {
            await platform.native('prompt.send', { pkg: t.pkg, text: prompt, url: t.url(prompt) });
            onClose();
          }}
        >
          <span class="cic" style={{ background: t.color }}>
            <Sparkles />
          </span>
          <span>
            <b>{t.name}</b>
            <span>Abrir com o prompt</span>
          </span>
        </button>
      ))}
    </Modal>
  );
}

export function usePromptRunner() {
  const [chooser, setChooser] = useState(null);
  const run = async (kind, html) => {
    if (isEmptyHtml(html)) return toast('Escreva a frase primeiro', 'error');
    if (platform.kind === 'android') {
      const prompt = buildPrompt(kind, html);
      await platform.copy(prompt);
      setChooser(prompt);
    } else {
      await runPrompt(kind, html);
      toast('Prompt copiado e aberto no ChatGPT, Gemini e Claude');
    }
  };
  const ui = chooser ? <AiChooser prompt={chooser} onClose={() => setChooser(null)} /> : null;
  return [run, ui];
}

export function PhraseEditor({ phrase, initialHtml = '', focusBack = false, onClose, source }) {
  const settings = useStore((s) => s.settings);
  const live = useStore((s) => (phrase ? s.doc.phrases[phrase.id] : null));
  const [html, setHtml] = useState(phrase ? phrase.html : initialHtml);
  const [back, setBack] = useState(phrase ? phrase.back || '' : '');
  const [showBack, setShowBack] = useState(focusBack || !!(phrase && phrase.back));
  const [busy, setBusy] = useState('');
  const [decks, setDecks] = useState(null);
  const [deck, setDeck] = useState(settings.ankiDeck || 'Inglês');
  const [newDeck, setNewDeck] = useState('');
  const backKey = useRef(0);
  const [runPromptKind, chooserUi] = usePromptRunner();
  const backRef = useRef(null);

  useEffect(() => {
    if (focusBack && backRef.current) setTimeout(() => backRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
  }, []);

  const current = live || phrase;

  const save = (keepOpen = false) => {
    if (isEmptyHtml(html)) return toast('A frase está vazia', 'error');
    if (current) {
      updatePhrase(current.id, { html, back });
      toast('Frase atualizada');
    } else {
      addPhrase(html, { back: sanitizeHtml(back), source: source || 'manual' });
      toast('Frase adicionada ✨');
    }
    if (keepOpen) {
      setHtml('');
      setBack('');
      backKey.current++;
    } else onClose();
  };

  const pasteBack = async () => {
    try {
      const t = await platform.paste();
      if (!t) return toast('Área de transferência vazia', 'error');
      setBack((b) => (isEmptyHtml(b) ? '' : b + '<br><br>') + textToHtml(t.trim()));
      backKey.current++;
      setShowBack(true);
    } catch {
      toast('Não consegui ler a área de transferência — cole com Ctrl+V', 'error');
    }
  };

  const ensureSaved = () => {
    if (current) {
      updatePhrase(current.id, { html, back });
      return { ...current, html, back };
    }
    return null;
  };

  const audio = async () => {
    const p = ensureSaved();
    if (!p) return toast('Salve a frase antes de gerar o áudio', 'error');
    if (!ttsReady()) return toast('Configure a ElevenLabs em Ajustes → Voz', 'error');
    setBusy('audio');
    try {
      const b64 = await generateAudio(p);
      await platform.playAudio(b64);
    } catch (e) {
      toast(e.message, 'error', 3500);
    }
    setBusy('');
  };

  const loadDecks = async () => {
    setBusy('decks');
    try {
      const d = await platform.anki.decks();
      setDecks(d);
      if (!d.includes(deck) && d.length) setDeck(d.includes('Inglês') ? 'Inglês' : d[0]);
    } catch (e) {
      toast(e.message, 'error', 4000);
      setDecks([]);
    }
    setBusy('');
  };

  const anki = async () => {
    const p = ensureSaved();
    if (!p) return toast('Salve a frase antes de enviar ao Anki', 'error');
    const target = (newDeck || deck).trim();
    if (!target) return toast('Escolha um baralho', 'error');
    setBusy('anki');
    try {
      await sendToAnki(p, target);
      setSetting('ankiDeck', target);
      toast(`Enviado para o baralho “${target}”`);
    } catch (e) {
      toast(e.message, 'error', 4500);
    }
    setBusy('');
  };

  const hasAudio = current && audioUpToDate(current, settings.elevenVoiceId);

  return (
    <Modal
      title={current ? 'Editar frase' : 'Nova frase'}
      icon={PenLine}
      size="wide"
      onClose={onClose}
      footer={
        <>
          {!current && (
            <button class="btn" onClick={() => save(true)} data-testid="save-another">
              <Plus /> Salvar e adicionar outra
            </button>
          )}
          <button class="btn primary" onClick={() => save(false)} data-testid="save-phrase">
            <Check /> {current ? 'Salvar' : 'Adicionar frase'}
          </button>
        </>
      }
    >
      <label class="label">Frente — a frase ou palavra para estudar</label>
      <RichEditor key={'f' + backKey.current} html={html} onChange={setHtml} autoFocus={!focusBack} testid="front" placeholder="Digite ou cole a frase em inglês…" />

      <div class="back-section" ref={backRef}>
        <div class="sec-h">
          <b>
            <Layers /> Verso do flashcard <span class="muted small">(opcional)</span>
          </b>
          {!showBack && (
            <button class="btn sm" onClick={() => setShowBack(true)} data-testid="open-back">
              <Plus /> Adicionar verso
            </button>
          )}
        </div>
        <div class="row wrap" style={{ gap: 8 }}>
          <button class="prompt-btn" onClick={() => runPromptKind('translation', html)} data-testid="prompt-translation">
            <b>
              <Languages /> {promptLabel('translation', html)}
            </b>
            <span>Prompt em PT-BR · abre ChatGPT, Gemini e Claude</span>
          </button>
          <button class="prompt-btn" onClick={() => runPromptKind('definition', html)} data-testid="prompt-definition">
            <b>
              <BookOpen /> {promptLabel('definition', html)}
            </b>
            <span>Prompt em inglês · abre ChatGPT, Gemini e Claude</span>
          </button>
        </div>
        {showBack && (
          <div style={{ marginTop: 12 }}>
            <div class="row between" style={{ marginBottom: 8 }}>
              <span class="label" style={{ margin: 0 }}>
                Tradução / definição (não gera áudio)
              </span>
              <button class="btn sm" onClick={pasteBack} data-testid="paste-back">
                <ClipboardPaste /> Colar resposta da IA
              </button>
            </div>
            <RichEditor key={'b' + backKey.current} html={back} onChange={setBack} variant="compact" testid="back" placeholder="Cole aqui a resposta da IA ou escreva o verso…" autoFocus={focusBack} />
          </div>
        )}
      </div>

      <div class="grid g2 stack-sm" style={{ marginTop: 16 }}>
        <div class="back-section" style={{ marginTop: 0 }}>
          <div class="sec-h">
            <b>
              <Volume2 /> Áudio (ElevenLabs)
            </b>
          </div>
          <p class="muted small" style={{ margin: '0 0 10px' }}>
            {ttsReady() ? `Voz: ${settings.elevenVoiceName || settings.elevenVoiceId}. Só a frente vira áudio.` : 'Configure sua chave e voz em Ajustes → Voz.'}
          </p>
          <div class="row wrap">
            <button class="btn sm cool" disabled={!!busy} onClick={audio}>
              {busy === 'audio' ? <RefreshCw class="spin" /> : <Sparkles />} {hasAudio ? 'Gerar de novo' : 'Gerar áudio'}
            </button>
            {current?.audio && (
              <button class="btn sm" onClick={() => playPhrase(current)}>
                <Volume2 /> Ouvir
              </button>
            )}
          </div>
        </div>
        <div class="back-section" style={{ marginTop: 0 }}>
          <div class="sec-h">
            <b>
              <Send /> {platform.kind === 'android' ? 'AnkiDroid' : 'Anki / AnkiWeb'}
            </b>
            {current?.anki && <span class="chip">Enviado · {current.anki.deck}</span>}
          </div>
          {decks === null ? (
            <button class="btn sm" disabled={!!busy || !platform.anki} onClick={loadDecks}>
              {busy === 'decks' ? <RefreshCw class="spin" /> : <Layers />} Escolher baralho
            </button>
          ) : (
            <div class="col" style={{ gap: 8 }}>
              <select class="input" value={deck} onChange={(e) => (setDeck(e.target.value), setNewDeck(''))}>
                {[...new Set([...(decks || []), deck])].map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
              <input class="input" placeholder="…ou crie um baralho novo" value={newDeck} onInput={(e) => setNewDeck(e.target.value)} />
              <button class="btn sm warm" disabled={!!busy} onClick={anki}>
                {busy === 'anki' ? <RefreshCw class="spin" /> : <Send />} Enviar flashcard
              </button>
            </div>
          )}
        </div>
      </div>
      {chooserUi}
    </Modal>
  );
}
