import { useEffect, useState } from 'preact/hooks';
import { House, MessageSquareText, Clapperboard, ChartColumnBig, Settings as SettingsIcon, Download, X } from 'lucide-preact';
import { useStore, getState } from './store.js';
import { Toasts } from './components.jsx';
import { platform } from '../platform/index.js';
import { fontStack } from '../core/fonts.js';
import { CONFIG } from '../config.js';
import { checkUpdate } from '../core/update.js';
import { PhraseEditor } from './PhraseEditor.jsx';
import { textToHtml } from '../core/richtext.js';
import Launcher from './pages/Launcher.jsx';
import Phrases from './pages/Phrases.jsx';
import Streaming from './pages/Streaming.jsx';
import Stats from './pages/Stats.jsx';
import Settings from './pages/Settings.jsx';

const ALL = [
  { id: 'home', label: 'Início', icon: House, comp: Launcher },
  { id: 'phrases', label: 'Frases', icon: MessageSquareText, comp: Phrases },
  { id: 'streaming', label: 'Streaming', icon: Clapperboard, comp: Streaming },
  { id: 'stats', label: 'Estatísticas', short: 'Stats', icon: ChartColumnBig, comp: Stats },
  { id: 'settings', label: 'Ajustes', icon: SettingsIcon, comp: Settings },
];

function useTheme() {
  const s = useStore((x) => x.settings);
  useEffect(() => {
    const r = document.documentElement;
    r.classList.toggle('fx', platform.kind === 'desktop');
    r.dataset.theme = s.theme === 'light' ? 'light' : 'dark';
    r.dataset.phraseColor = s.phraseColor === 'turquoise' ? 'turquoise' : 'auto';
    r.style.setProperty('--font-ui', fontStack(s.uiFont));
    r.style.setProperty('--font-phrase', fontStack(s.phraseFont));
    r.style.setProperty('--phrase-size', s.phraseSize + 'px');
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = s.theme === 'light' ? '#f3f5fb' : '#000000';
    if (platform.native && platform.kind === 'android') platform.native('theme', { dark: s.theme !== 'light' }).catch(() => {});
  }, [s.theme, s.phraseColor, s.uiFont, s.phraseFont, s.phraseSize]);
}

function UpdateBanner() {
  const [upd, setUpd] = useState(null);
  useEffect(() => {
    if (!platform.caps.updater) return;
    const t = setTimeout(async () => {
      try {
        const r = await checkUpdate(platform.http, CONFIG.repo, CONFIG.version, platform.kind);
        if (r.hasUpdate) setUpd(r);
      } catch {}
    }, 4000);
    return () => clearTimeout(t);
  }, []);
  if (!upd) return null;
  const install = () => (platform.kind === 'extension' ? platform.openUrls([upd.page]) : platform.native('update.install', { url: upd.url, version: upd.latest }));
  return (
    <div class="banner" style={{ position: 'fixed', zIndex: 50, top: 12, right: 12, maxWidth: 380, boxShadow: 'var(--shadow)', background: 'var(--surface-solid)' }}>
      <Download />
      <span style={{ flex: 1 }}>
        Nova versão <b>{upd.latest}</b> disponível
      </span>
      <button class="btn sm primary" onClick={install}>
        Atualizar
      </button>
      <button class="btn sm icon ghost" onClick={() => setUpd(null)}>
        <X />
      </button>
    </div>
  );
}

export function App() {
  useTheme();
  const sync = useStore((s) => s.sync);
  const local = useStore((s) => s.local);
  const tabs = ALL.filter((t) => t.id !== 'home' || platform.caps.launcher);
  const [page, setPage] = useState(() => {
    const h = location.hash.replace('#', '');
    return tabs.some((t) => t.id === h) ? h : tabs[0].id;
  });
  const [shared, setShared] = useState(null);

  useEffect(() => {
    const h = () => {
      const id = location.hash.replace('#', '');
      if (tabs.some((t) => t.id === id)) setPage(id);
    };
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);

  useEffect(() => {
    history.replaceState(null, '', '#' + page);
    document.querySelector('.main')?.scrollTo(0, 0);
  }, [page]);

  useEffect(() => {
    const offShare = platform.on('shareText', (t) => {
      setPage('phrases');
      setShared(textToHtml(typeof t === 'string' ? t : t?.text || ''));
    });
    const offBack = platform.on('back', () => {
      if (document.querySelector('.overlay')) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      else if (page !== tabs[0].id) setPage(tabs[0].id);
      else platform.native('app.minimize', {}).catch(() => {});
    });
    return () => (offShare(), offBack());
  }, [page]);

  const Page = (tabs.find((t) => t.id === page) || tabs[0]).comp;
  const syncLabel = !local.syncKey ? 'Sincronização desligada' : sync.status === 'error' ? 'Erro ao sincronizar' : sync.status === 'syncing' ? 'Sincronizando…' : 'Sincronizado';

  return (
    <>
      <div class="ambient">
        <i />
        <i />
        <i />
      </div>
      <div class="shell">
        <aside class="sidebar">
          <div class="brand">
            <img src="icons/logo-128.png" alt="" />
            <div>
              <b>Inglês</b>
              <small>{platform.name}</small>
            </div>
          </div>
          {tabs.map((t) => (
            <button class={'nav-item' + (page === t.id ? ' active' : '')} key={t.id} onClick={() => setPage(t.id)} data-testid={'nav-' + t.id}>
              <t.icon /> {t.label}
            </button>
          ))}
          <div class="spacer" />
          <button class="sync-pill" style={{ border: 0, textAlign: 'left' }} onClick={() => setPage('settings')}>
            <span class={'dot ' + (local.syncKey ? sync.status : '')} />
            {syncLabel}
          </button>
        </aside>
        <main class="main">
          <Page go={setPage} key={page} />
        </main>
      </div>
      <nav class="bottom-nav">
        {tabs.map((t) => (
          <button class={page === t.id ? 'active' : ''} key={t.id} onClick={() => setPage(t.id)} data-testid={'bnav-' + t.id}>
            <t.icon />
            {t.short || t.label}
          </button>
        ))}
      </nav>
      <UpdateBanner />
      <Toasts />
      {shared !== null && <PhraseEditor initialHtml={shared} source="share" onClose={() => setShared(null)} />}
    </>
  );
}
