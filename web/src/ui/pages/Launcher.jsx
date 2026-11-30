// Página inicial (PC e celular): launcher com atalhos, busca do Google e resumo do dia.
import { useMemo, useState, useRef } from 'preact/hooks';
import { Plus, Pencil, Check, Search, BookmarkPlus, GraduationCap, Timer, Trash2, Copy, Globe, Layers, Smartphone, Upload, Smile, Shapes, Link, X } from 'lucide-preact';
import { useStore, saveRecord, deleteRecord, toast, getState } from '../store.js';
import { alive } from '../../core/doc.js';
import { phraseStats, streamingStats } from '../../core/stats.js';
import { formatDuration, longDate } from '../../core/time.js';
import { TileIcon, GRADIENTS, LUCIDE_CHOICES, EMOJI_CHOICES, L } from '../icons.jsx';
import { Modal, Seg, Switch, Ring } from '../components.jsx';
import { platform } from '../../platform/index.js';
import { uid } from '../../core/ids.js';
import { normalizeUrlInput } from '../../core/tiles.js';
import { resizeImage } from '../../platform/common.js';

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

function TileEditor({ tile, onClose }) {
  const isNew = !tile;
  const [t, setT] = useState(() =>
    tile ? { ...tile, urls: [...(tile.urls || [])] } : { id: uid('t_'), name: '', kind: 'web', urls: [''], androidPackage: '', clone: true, icon: { type: 'favicon', value: '' }, gradient: GRADIENTS[0], order: Date.now(), createdAt: Date.now(), deletedAt: null },
  );
  const [iconTab, setIconTab] = useState(t.icon?.type === 'builtin' ? 'builtin' : t.icon?.type || 'favicon');
  const [apps, setApps] = useState(null);
  const set = (patch) => setT((x) => ({ ...x, ...patch }));
  const isAndroid = platform.kind === 'android';

  const save = () => {
    const urls = t.urls.map(normalizeUrlInput).filter(Boolean);
    if (!t.name.trim()) return toast('Dê um nome ao atalho', 'error');
    if (t.kind !== 'app' && !urls.length) return toast('Adicione pelo menos um site', 'error');
    if (t.kind === 'app' && !t.androidPackage) return toast('Escolha o app', 'error');
    saveRecord('tiles', { ...t, name: t.name.trim(), urls });
    toast(isNew ? 'Atalho criado' : 'Atalho salvo');
    onClose();
  };

  const loadApps = async () => {
    try {
      setApps(await platform.native('apps.list', {}));
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const upload = async () => {
    const data = await platform.pickImage();
    if (data) set({ icon: { type: 'image', value: await resizeImage(data, 192) } });
  };

  return (
    <Modal
      title={isNew ? 'Novo atalho' : 'Editar atalho'}
      icon={Pencil}
      onClose={onClose}
      footer={
        <>
          {!isNew && (
            <button
              class="btn ghost"
              onClick={() => {
                deleteRecord('tiles', t.id);
                onClose();
              }}
            >
              <Trash2 /> Remover
            </button>
          )}
          <button class="btn primary" onClick={save} data-testid="tile-save">
            <Check /> Salvar
          </button>
        </>
      }
    >
      <div class="row" style={{ gap: 16, marginBottom: 16 }}>
        <TileIcon tile={t} />
        <div style={{ flex: 1 }}>
          <label class="label">Nome</label>
          <input class="input" value={t.name} onInput={(e) => set({ name: e.target.value })} placeholder="Ex.: BBC Learning English" data-testid="tile-name" />
        </div>
      </div>
      <div class="field">
        <label class="label">O que abre</label>
        <Seg
          value={t.kind}
          onChange={(kind) => set({ kind })}
          options={[
            { value: 'web', label: 'Um site', icon: Globe },
            { value: 'group', label: 'Vários sites (abas)', icon: Layers },
            ...(isAndroid ? [{ value: 'app', label: 'App', icon: Smartphone }] : []),
          ]}
        />
      </div>
      {t.kind !== 'app' && (
        <div class="field">
          <label class="label">{t.kind === 'group' ? 'Sites — abrem juntos, em abas' : 'Endereço do site'}</label>
          {(t.kind === 'group' ? t.urls : t.urls.slice(0, 1)).map((u, i) => (
            <div class="row" style={{ marginBottom: 8 }} key={i}>
              <input
                class="input"
                value={u}
                placeholder="https://…"
                data-testid={'tile-url-' + i}
                onInput={(e) => {
                  const urls = [...t.urls];
                  urls[i] = e.target.value;
                  set({ urls });
                }}
              />
              {t.kind === 'group' && t.urls.length > 1 && (
                <button class="btn icon ghost" onClick={() => set({ urls: t.urls.filter((_, j) => j !== i) })}>
                  <X />
                </button>
              )}
            </div>
          ))}
          {t.kind === 'group' && (
            <button class="btn sm" onClick={() => set({ urls: [...t.urls, ''] })}>
              <Plus /> Mais um site
            </button>
          )}
        </div>
      )}
      {isAndroid && (
        <div class="field">
          <label class="label">App do celular {t.kind !== 'app' && '(opcional — se instalado, abre o app em vez do site)'}</label>
          <div class="row">
            <input class="input" value={t.androidPackage} onInput={(e) => set({ androidPackage: e.target.value.trim() })} placeholder="com.exemplo.app" />
            <button class="btn" onClick={loadApps}>
              Escolher
            </button>
          </div>
          {apps && (
            <div class="font-grid" style={{ marginTop: 8, maxHeight: 220 }}>
              {apps.map((a) => (
                <button class={'font-opt' + (a.pkg === t.androidPackage ? ' on' : '')} key={a.pkg} onClick={() => (set({ androidPackage: a.pkg, name: t.name || a.label }), setApps(null))}>
                  <span class="fs" style={{ fontSize: 14 }}>
                    {a.label}
                  </span>
                  <span class="fn">{a.pkg}</span>
                </button>
              ))}
            </div>
          )}
          <div class="set-row">
            <div class="t">
              <b>Abrir no Espaço Inglês (clone)</b>
              <span>Conta separada da sua principal, isolada do resto do celular</span>
            </div>
            <Switch on={t.clone} onChange={(clone) => set({ clone })} label="Clone" />
          </div>
        </div>
      )}
      <label class="label">Ícone</label>
      <Seg
        value={iconTab}
        onChange={setIconTab}
        options={[
          { value: 'favicon', label: 'Do site', icon: Link },
          { value: 'lucide', label: 'Símbolo', icon: Shapes },
          { value: 'emoji', label: 'Emoji', icon: Smile },
          { value: 'image', label: 'Imagem', icon: Upload },
        ]}
      />
      <div style={{ marginTop: 12 }}>
        {iconTab === 'favicon' && (
          <button class="btn sm" onClick={() => set({ icon: { type: 'favicon', value: '' } })}>
            Usar o ícone oficial do site
          </button>
        )}
        {iconTab === 'lucide' && (
          <div class="row wrap" style={{ gap: 6 }}>
            {LUCIDE_CHOICES.map((n) => {
              const C = L[n];
              return (
                <button class={'tool' + (t.icon.type === 'lucide' && t.icon.value === n ? ' on' : '')} key={n} onClick={() => set({ icon: { type: 'lucide', value: n } })}>
                  <C />
                </button>
              );
            })}
          </div>
        )}
        {iconTab === 'emoji' && (
          <div class="row wrap" style={{ gap: 6 }}>
            {EMOJI_CHOICES.map((e) => (
              <button class={'tool' + (t.icon.value === e ? ' on' : '')} style={{ fontSize: 20 }} key={e} onClick={() => set({ icon: { type: 'emoji', value: e } })}>
                {e}
              </button>
            ))}
          </div>
        )}
        {iconTab === 'image' && (
          <button class="btn sm" onClick={upload}>
            <Upload /> Escolher imagem (PNG/JPG)
          </button>
        )}
        {tile?.icon?.type === 'builtin' && iconTab !== 'builtin' && (
          <button class="btn sm ghost" style={{ marginLeft: 8 }} onClick={() => set({ icon: tile.icon, gradient: tile.gradient })}>
            Voltar ao ícone original
          </button>
        )}
      </div>
      <label class="label" style={{ marginTop: 16 }}>
        Cor de fundo
      </label>
      <div class="row wrap" style={{ gap: 8 }}>
        {GRADIENTS.map((g) => (
          <button
            key={g.join()}
            onClick={() => set({ gradient: g })}
            style={{
              width: 34, height: 34, borderRadius: 11, border: 0,
              background: `linear-gradient(135deg, ${g[0]}, ${g[1]})`,
              boxShadow: t.gradient && t.gradient.join() === g.join() ? '0 0 0 3px var(--turquoise)' : 'none',
            }}
          />
        ))}
      </div>
    </Modal>
  );
}

export default function LauncherPage({ go }) {
  const doc = useStore((s) => s.doc);
  const settings = useStore((s) => s.settings);
  const [editing, setEditing] = useState(false);
  const [editTile, setEditTile] = useState(null); // tile | 'new'
  const [q, setQ] = useState('');
  const dragId = useRef(null);
  const tiles = useMemo(() => alive(doc.tiles).sort((a, b) => a.order - b.order), [doc.tiles]);
  const ps = useMemo(() => phraseStats(doc.phrases), [doc.phrases]);
  const ss = useMemo(() => streamingStats(doc.sessions, Date.now(), settings.dailyGoalMin), [doc.sessions, settings.dailyGoalMin]);

  const open = async (tile) => {
    if (editing) return setEditTile(tile);
    try {
      await platform.openTile(tile);
    } catch (e) {
      toast(e.message, 'error', 4000);
    }
  };

  const search = (e) => {
    e.preventDefault();
    if (!q.trim()) return;
    const isUrl = /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(q.trim()) || /^https?:\/\//.test(q.trim());
    platform.openUrls([isUrl ? normalizeUrlInput(q.trim()) : `https://www.google.com/search?q=${encodeURIComponent(q.trim())}`]);
    setQ('');
  };

  const drop = (target) => {
    const from = dragId.current;
    if (!from || from === target.id) return;
    const ids = tiles.map((t) => t.id).filter((id) => id !== from);
    ids.splice(ids.indexOf(target.id), 0, from);
    const d = getState().doc;
    ids.forEach((id, i) => d.tiles[id].order !== i && saveRecord('tiles', { ...d.tiles[id], order: i }));
  };

  return (
    <div class="page">
      <div class="hero">
        <div class="row between" style={{ alignItems: 'flex-start' }}>
          <div>
            <h1>
              {greeting()}! <span style={{ fontSize: 30 }}>👋</span>
            </h1>
            <div class="date">{longDate()} · let's learn some English</div>
          </div>
          <div class="hidden-sm">
            <Ring value={ss.goalProgress} size={92} stroke={10} grad={['#ff9b3d', '#ff4fa3']} id="hero-ring">
              <b style={{ fontSize: 17 }}>{Math.round(Math.min(9.99, ss.goalProgress) * 100)}%</b>
              <span>meta</span>
            </Ring>
          </div>
        </div>
        <div class="quick">
          <button class="quick-pill" style={{ border: 0, textAlign: 'left' }} onClick={() => go('phrases')}>
            <span class="ic" style={{ background: 'var(--grad-cool)' }}>
              <BookmarkPlus />
            </span>
            <span>
              <b>{ps.addedToday}</b>
              <span>adicionadas hoje</span>
            </span>
          </button>
          <button class="quick-pill" style={{ border: 0, textAlign: 'left' }} onClick={() => go('stats')}>
            <span class="ic" style={{ background: 'var(--grad-violet)' }}>
              <GraduationCap />
            </span>
            <span>
              <b>{ps.learnedToday}</b>
              <span>aprendidas hoje</span>
            </span>
          </button>
          <button class="quick-pill" style={{ border: 0, textAlign: 'left' }} onClick={() => go('streaming')}>
            <span class="ic" style={{ background: 'var(--grad-warm)' }}>
              <Timer />
            </span>
            <span>
              <b>{formatDuration(ss.today.total)}</b>
              <span>de inglês hoje</span>
            </span>
          </button>
        </div>
        <form class="gsearch" onSubmit={search}>
          <svg class="g" viewBox="0 0 48 48">
            <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z" />
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
            <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
          </svg>
          <input value={q} onInput={(e) => setQ(e.target.value)} placeholder={platform.caps.studyChrome ? 'Pesquisar no Google (Chrome de estudos)…' : 'Pesquisar no Google ou digitar um site…'} data-testid="gsearch" />
          <button class="btn primary sm" type="submit" aria-label="Pesquisar">
            <Search />
          </button>
        </form>
      </div>

      <div class="row between" style={{ marginBottom: 14 }}>
        <div class="section-title" style={{ margin: 0, flex: 1 }}>
          Seus apps
        </div>
        <button class={'btn sm' + (editing ? ' primary' : '')} style={{ marginLeft: 12 }} onClick={() => setEditing(!editing)} data-testid="edit-tiles">
          {editing ? <Check /> : <Pencil />} {editing ? 'Pronto' : 'Editar'}
        </button>
      </div>
      <div class="apps" data-testid="apps">
        {tiles.map((t) => (
          <button
            class={'app' + (editing ? ' editing' : '')}
            key={t.id}
            onClick={() => open(t)}
            draggable={editing}
            onDragStart={() => (dragId.current = t.id)}
            onDragOver={(e) => editing && e.preventDefault()}
            onDrop={() => drop(t)}
            data-testid="tile"
            title={t.name}
          >
            {editing && (
              <span class="badge">
                <Pencil />
              </span>
            )}
            {!editing && t.clone && platform.caps.clones && (
              <span class="badge" title="Abre no Espaço Inglês">
                <Copy />
              </span>
            )}
            <TileIcon tile={t} />
            <span class="name">{t.name}</span>
          </button>
        ))}
        <button class="app add" onClick={() => setEditTile('new')} data-testid="add-tile">
          <div class="app-icon">
            <Plus />
          </div>
          <span class="name">Adicionar</span>
        </button>
      </div>
      {editing && <p class="muted small" style={{ marginTop: 16 }}>Toque num atalho para editar nome, ícone ou sites. Arraste para reordenar.</p>}
      {editTile && <TileEditor tile={editTile === 'new' ? null : editTile} onClose={() => setEditTile(null)} />}
    </div>
  );
}
