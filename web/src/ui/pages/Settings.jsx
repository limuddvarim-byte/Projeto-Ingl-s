// Ajustes da tríade.
import { useEffect, useState } from 'preact/hooks';
import {
  Palette, Moon, Sun, Mic, Key, RefreshCw, Cloud, Copy, ClipboardPaste, Power, Download, Info, Check, Play, Send, Smartphone, Boxes, Languages, Target, Sparkles, Monitor, Globe, Type,
} from 'lucide-preact';
import { useStore, setSetting, setLocal, syncNow, toast, syncConfigured } from '../store.js';
import { Seg, Switch, Modal } from '../components.jsx';
import { FONTS, fontStack } from '../../core/fonts.js';
import { listVoices, ELEVEN_MODELS } from '../../core/elevenlabs.js';
import { newSyncKey } from '../../core/ids.js';
import { platform } from '../../platform/index.js';
import { checkUpdate } from '../../core/update.js';
import { CONFIG } from '../../config.js';
import { DEFAULT_TILES } from '../../core/tiles.js';
import { TileIcon } from '../icons.jsx';

function Group({ icon: Icon, grad, title, children, id }) {
  return (
    <div class="card set-group" id={id}>
      <div class="set-head">
        <span class="hic" style={{ background: grad }}>
          <Icon />
        </span>
        <h3>{title}</h3>
      </div>
      {children}
    </div>
  );
}

function Row({ title, sub, children }) {
  return (
    <div class="set-row">
      <div class="t">
        <b>{title}</b>
        {sub && <span>{sub}</span>}
      </div>
      {children}
    </div>
  );
}

function FontPicker({ value, onPick, onClose, title }) {
  const [q, setQ] = useState('');
  const list = FONTS.filter((f) => f.name.toLowerCase().includes(q.toLowerCase()) || f.cat.toLowerCase().includes(q.toLowerCase()));
  return (
    <Modal title={title} icon={Type} onClose={onClose} size="wide">
      <input class="input" placeholder={`Buscar entre ${FONTS.length} fontes…`} value={q} onInput={(e) => setQ(e.target.value)} style={{ marginBottom: 12 }} />
      <div class="font-grid" style={{ maxHeight: '60vh' }}>
        {list.map((f) => (
          <button class={'font-opt' + (f.name === value ? ' on' : '')} key={f.name} onClick={() => (onPick(f.name), onClose())} data-testid={'font-' + f.pkg}>
            <span class="fs" style={{ fontFamily: fontStack(f.name) }}>
              Hello there!
            </span>
            <span class="fn">
              {f.name} · {f.cat}
            </span>
          </button>
        ))}
      </div>
    </Modal>
  );
}

function Appearance() {
  const s = useStore((x) => x.settings);
  const [picker, setPicker] = useState(null);
  return (
    <Group icon={Palette} grad="var(--grad-brand)" title="Aparência" id="aparencia">
      <Row title="Tema" sub="O escuro é preto absoluto (AMOLED)">
        <Seg
          value={s.theme}
          onChange={(v) => setSetting('theme', v)}
          options={[
            { value: 'dark', label: 'AMOLED', icon: Moon },
            { value: 'light', label: 'Claro', icon: Sun },
          ]}
        />
      </Row>
      <div class="set-row" style={{ display: 'block' }}>
        <div class="t" style={{ marginBottom: 10 }}>
          <b>Cor das frases e palavras</b>
          <span>Padrão: preto no tema claro e branco no AMOLED</span>
        </div>
        <div class="row">
          <button class={'color-opt' + (s.phraseColor === 'auto' ? ' on' : '')} onClick={() => setSetting('phraseColor', 'auto')} data-testid="color-auto">
            <i style={{ background: 'linear-gradient(135deg,#000 50%,#fff 50%)' }} /> Preto / branco
          </button>
          <button class={'color-opt' + (s.phraseColor === 'turquoise' ? ' on' : '')} onClick={() => setSetting('phraseColor', 'turquoise')} data-testid="color-turquoise">
            <i style={{ background: 'var(--phrase-turq)' }} /> Azul turquesa
          </button>
        </div>
      </div>
      <Row title="Fonte da tríade" sub="Nomes das funções, menus e botões">
        <button class="btn sm" style={{ fontFamily: fontStack(s.uiFont) }} onClick={() => setPicker('ui')} data-testid="pick-ui-font">
          {s.uiFont}
        </button>
      </Row>
      <Row title="Fonte das frases" sub="Frases e palavras adicionadas">
        <button class="btn sm" style={{ fontFamily: fontStack(s.phraseFont) }} onClick={() => setPicker('phrase')} data-testid="pick-phrase-font">
          {s.phraseFont}
        </button>
      </Row>
      <Row title="Tamanho das frases" sub={`${s.phraseSize}px`}>
        <input type="range" min="14" max="34" value={s.phraseSize} onInput={(e) => setSetting('phraseSize', Number(e.target.value))} />
      </Row>
      <div class="phrase" style={{ marginTop: 8 }}>
        <div class="phrase-text">
          I <b>ran out of</b> time, so I <u style={{ textDecorationColor: '#ff4fa3' }}>gave up</u>.
        </div>
      </div>
      {picker && (
        <FontPicker
          title={picker === 'ui' ? 'Fonte da tríade' : 'Fonte das frases'}
          value={picker === 'ui' ? s.uiFont : s.phraseFont}
          onPick={(f) => setSetting(picker === 'ui' ? 'uiFont' : 'phraseFont', f)}
          onClose={() => setPicker(null)}
        />
      )}
    </Group>
  );
}

function Voice() {
  const s = useStore((x) => x.settings);
  const [key, setKey] = useState(s.elevenKey);
  const [voices, setVoices] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = async () => {
    setBusy(true);
    try {
      if (key !== s.elevenKey) setSetting('elevenKey', key.trim());
      setVoices(await listVoices(platform.http, key.trim()));
    } catch (e) {
      toast(e.message, 'error', 4000);
    }
    setBusy(false);
  };
  const preview = async (v) => {
    if (!v.preview) return;
    try {
      const r = await platform.http({ method: 'GET', url: v.preview, responseType: 'base64' });
      if (r.base64) platform.playAudio(r.base64);
    } catch {}
  };
  return (
    <Group icon={Mic} grad="var(--grad-cool)" title="Voz (ElevenLabs)" id="voz">
      <p class="muted small" style={{ marginTop: 4 }}>
        Usada para gerar o áudio da frente das frases — inclusive todas de uma vez. A chave fica guardada na sua sincronização.
      </p>
      <label class="label">Chave da API</label>
      <div class="row">
        <input class="input" type="password" value={key} onInput={(e) => setKey(e.target.value)} placeholder="sk_…" data-testid="eleven-key" />
        <button class="btn cool" disabled={!key || busy} onClick={load}>
          {busy ? <RefreshCw class="spin" /> : <Key />} Carregar vozes
        </button>
      </div>
      {s.elevenVoiceId && !voices && (
        <p class="small">
          Voz atual: <b>{s.elevenVoiceName || s.elevenVoiceId}</b>
        </p>
      )}
      {voices && (
        <div style={{ marginTop: 12, maxHeight: 330, overflow: 'auto' }}>
          {voices.map((v) => (
            <div class={'voice' + (v.id === s.elevenVoiceId ? ' on' : '')} key={v.id}>
              <span class="av">{v.name[0]}</span>
              <button style={{ flex: 1, border: 0, background: 'none', textAlign: 'left', padding: 0 }} onClick={() => (setSetting('elevenVoiceId', v.id), setSetting('elevenVoiceName', v.name), toast(`Voz “${v.name}” escolhida`))}>
                <b>{v.name}</b>
                <span>{[v.gender, v.accent, v.category].filter(Boolean).join(' · ')}</span>
              </button>
              {v.preview && (
                <button class="btn sm icon ghost" onClick={() => preview(v)} title="Ouvir amostra">
                  <Play />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      <Row title="Modelo de voz">
        <select class="input" style={{ width: 'auto' }} value={s.elevenModel} onChange={(e) => setSetting('elevenModel', e.target.value)}>
          {ELEVEN_MODELS.map((m) => (
            <option value={m.id} key={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </Row>
    </Group>
  );
}

function Anki() {
  const s = useStore((x) => x.settings);
  const [deck, setDeck] = useState(s.ankiDeck);
  return (
    <Group icon={Send} grad="var(--grad-warm)" title={platform.kind === 'android' ? 'AnkiDroid' : 'Anki / AnkiWeb'} id="anki">
      {platform.kind === 'android' ? (
        <p class="muted small">Os flashcards vão direto para o AnkiDroid (com o áudio). Na primeira vez o celular pede permissão.</p>
      ) : (
        <p class="muted small">
          Os flashcards vão para o Anki do computador pelo complemento <b>AnkiConnect</b> (código 2055492159) e o Anki sincroniza com o AnkiWeb automaticamente. Deixe o Anki aberto ao enviar.
        </p>
      )}
      <Row title="Baralho padrão">
        <input class="input" style={{ width: 200 }} value={deck} onInput={(e) => setDeck(e.target.value)} onBlur={() => setSetting('ankiDeck', deck.trim() || 'Inglês')} />
      </Row>
      {platform.kind === 'android' && (
        <Row title="Permissão do AnkiDroid">
          <button class="btn sm" onClick={() => platform.native('anki.permission', {}).then((ok) => toast(ok ? 'Permissão concedida' : 'Permissão negada', ok ? 'ok' : 'error'))}>
            Permitir
          </button>
        </Row>
      )}
    </Group>
  );
}

function Goal() {
  const s = useStore((x) => x.settings);
  return (
    <Group icon={Target} grad="linear-gradient(135deg,#ff9b3d,#ff4fa3)" title="Streaming" id="streaming">
      <Row title="Meta diária de inglês" sub={`${s.dailyGoalMin} minutos por dia`}>
        <input type="range" min="10" max="300" step="5" value={s.dailyGoalMin} onInput={(e) => setSetting('dailyGoalMin', Number(e.target.value))} />
      </Row>
      <Row title="Cronômetro automático" sub="Conta o tempo quando você dá play nos streamings">
        <Switch on={s.trackingEnabled} onChange={(v) => setSetting('trackingEnabled', v)} label="Cronômetro" />
      </Row>
    </Group>
  );
}

function Sync() {
  const local = useStore((x) => x.local);
  const sync = useStore((x) => x.sync);
  const [url, setUrl] = useState(local.syncUrl);
  const [key, setKey] = useState(local.syncKey);
  const save = async () => {
    await setLocal({ syncUrl: url.trim(), syncKey: key.trim() });
    syncNow({ manual: true });
  };
  return (
    <Group icon={Cloud} grad="linear-gradient(135deg,#3d7dff,#19d8c8)" title="Sincronização (Cloudflare)" id="sync">
      <p class="muted small">
        Use o <b>mesmo endereço e a mesma chave</b> no app do PC, no celular e na extensão: frases, textos, tempos e atalhos ficam iguais nos três.
      </p>
      <label class="label">Endereço do servidor</label>
      <input class="input" value={url} onInput={(e) => setUrl(e.target.value)} placeholder="https://ingles-sync.seu-nome.workers.dev" data-testid="sync-url" />
      <label class="label" style={{ marginTop: 12 }}>
        Chave da sua conta
      </label>
      <div class="row">
        <input class="input" value={key} onInput={(e) => setKey(e.target.value)} placeholder="ING-XXXX-…" style={{ fontFamily: "'JetBrains Mono', monospace" }} data-testid="sync-key" />
        <button class="btn icon" title="Copiar" onClick={() => key && platform.copy(key).then(() => toast('Chave copiada'))}>
          <Copy />
        </button>
        <button
          class="btn icon"
          title="Colar"
          onClick={async () => {
            try {
              setKey((await platform.paste()).trim());
            } catch {}
          }}
        >
          <ClipboardPaste />
        </button>
      </div>
      <div class="row wrap" style={{ marginTop: 12 }}>
        <button class="btn" onClick={() => setKey(newSyncKey())}>
          <Sparkles /> Gerar chave nova
        </button>
        <button class="btn primary" onClick={save} disabled={!url || !key} data-testid="sync-save">
          <RefreshCw class={sync.status === 'syncing' ? 'spin' : ''} /> Salvar e sincronizar
        </button>
      </div>
      <p class="small" style={{ marginBottom: 0 }}>
        <span class={'dot ' + sync.status} style={{ display: 'inline-block', marginRight: 6 }} />
        {!syncConfigured()
          ? 'Ainda não configurado'
          : sync.status === 'error'
            ? `Erro: ${sync.error}`
            : local.lastSync
              ? `Última sincronização: ${new Date(local.lastSync).toLocaleString('pt-BR')}`
              : 'Aguardando a primeira sincronização'}
      </p>
    </Group>
  );
}

function DesktopSystem() {
  const [auto, setAuto] = useState(null);
  useEffect(() => {
    platform.native('autostart.get', {}).then(setAuto).catch(() => setAuto(false));
  }, []);
  return (
    <Group icon={Monitor} grad="linear-gradient(135deg,#8b5cff,#3dd6ff)" title="Computador" id="sistema">
      <Row title="Abrir junto com o Windows" sub="O Inglês abre sozinho quando o computador liga">
        {auto !== null && (
          <Switch
            on={auto}
            onChange={async (v) => {
              await platform.native('autostart.set', { enabled: v });
              setAuto(v);
            }}
            label="Iniciar com o Windows"
          />
        )}
      </Row>
      <Row title="Chrome de estudos" sub="Um Chrome separado do seu normal — abre os sites em abas, não em várias janelas">
        <button class="btn sm" onClick={() => platform.openUrls(['https://www.google.com/?hl=en'])}>
          <Globe /> Abrir
        </button>
      </Row>
      <Row title="Extensão no Chrome de estudos" sub="Instale a extensão “Inglês” nesse Chrome para contar o tempo de streaming">
        <button class="btn sm" onClick={() => platform.native('extension.install', {}).catch((e) => toast(e.message, 'error'))}>
          <Download /> Como instalar
        </button>
      </Row>
    </Group>
  );
}

function AndroidSystem() {
  const [st, setSt] = useState(null);
  const refresh = () => platform.native('clones.status', {}).then(setSt).catch((e) => setSt({ error: e.message }));
  useEffect(() => {
    refresh();
    return platform.on('focus', refresh);
  }, []);
  const cloneTiles = DEFAULT_TILES.filter((t) => t.clone);
  return (
    <Group icon={Boxes} grad="linear-gradient(135deg,#ff9b3d,#8b5cff)" title="Espaço Inglês (apps clonados)" id="clones">
      <p class="muted small">
        Um espaço secundário isolado no celular (perfil de trabalho do Android). Os apps clonados lá têm contas totalmente separadas das suas contas principais — ideal para um Instagram “Real World”, YouTube, ChatGPT e Gemini só em inglês.
      </p>
      {!st ? (
        <p class="muted">Verificando…</p>
      ) : st.error ? (
        <p class="muted">{st.error}</p>
      ) : !st.supported ? (
        <p class="muted">Este celular não permite criar o espaço secundário (perfil de trabalho).</p>
      ) : !st.exists ? (
        <button class="btn primary" onClick={() => platform.native('clones.setup', {}).then(refresh).catch((e) => toast(e.message, 'error', 4000))}>
          <Boxes /> Criar Espaço Inglês
        </button>
      ) : (
        <>
          {cloneTiles.map((t) => {
            const installed = (st.installed || []).includes(t.androidPackage);
            return (
              <div class="set-row" key={t.id}>
                <div class="row">
                  <TileIcon tile={t} size={40} />
                  <div class="t">
                    <b>{t.name}</b>
                    <span>{installed ? 'Clonado no Espaço Inglês' : (st.available || []).includes(t.androidPackage) ? 'Pronto para clonar' : 'Instale o app normal primeiro'}</span>
                  </div>
                </div>
                <div class="row">
                  {installed ? (
                    <button class="btn sm" onClick={() => platform.native('clones.language', { pkg: t.androidPackage }).catch((e) => toast(e.message, 'error', 4000))} title="Deixar o app em inglês">
                      <Languages /> Inglês
                    </button>
                  ) : (
                    <button
                      class="btn sm primary"
                      disabled={!(st.available || []).includes(t.androidPackage)}
                      onClick={() =>
                        platform
                          .native('clones.install', { pkg: t.androidPackage })
                          .then(() => (toast(`${t.name} clonado`), refresh()))
                          .catch((e) => toast(e.message, 'error', 4000))
                      }
                    >
                      <Copy /> Clonar
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          <div class="banner" style={{ marginTop: 12 }}>
            <Info />
            <span>
              Dica para o algoritmo do Real World: crie a conta nova com idioma em inglês, siga só perfis de países que falam inglês (EUA, Reino Unido, Canadá, Austrália) e use “Não tenho interesse” em conteúdo em português nas primeiras semanas.
            </span>
          </div>
        </>
      )}
    </Group>
  );
}

function Updates() {
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const check = async () => {
    setBusy(true);
    try {
      setRes(await checkUpdate(platform.http, CONFIG.repo, CONFIG.version, platform.kind));
    } catch (e) {
      toast(e.message, 'error');
    }
    setBusy(false);
  };
  const install = async () => {
    if (platform.kind === 'extension' || !platform.native) return platform.openUrls([res.url]);
    try {
      toast('Baixando atualização…');
      await platform.native('update.install', { url: res.url, version: res.latest });
    } catch (e) {
      toast(e.message, 'error', 4000);
    }
  };
  return (
    <Group icon={Download} grad="linear-gradient(135deg,#00c9a7,#3d7dff)" title="Atualizações" id="updates">
      <Row title={`Versão ${CONFIG.version}`} sub={res ? (res.hasUpdate ? `Nova versão ${res.latest} disponível!` : 'Você está na versão mais recente ✨') : `Inglês para ${platform.name}`}>
        <div class="row">
          <button class="btn sm" disabled={busy} onClick={check}>
            <RefreshCw class={busy ? 'spin' : ''} /> Verificar
          </button>
          {res?.hasUpdate && (
            <button class="btn sm primary" onClick={install}>
              <Download /> Atualizar
            </button>
          )}
        </div>
      </Row>
    </Group>
  );
}

export default function SettingsPage() {
  return (
    <div class="page" style={{ maxWidth: 820 }}>
      <div class="page-head">
        <div>
          <h1 class="page-title">
            <span class="grad">Ajustes</span>
          </h1>
          <p class="page-sub">Tudo sincroniza entre o computador, o celular e a extensão</p>
        </div>
      </div>
      <Appearance />
      <Sync />
      <Voice />
      <Anki />
      <Goal />
      {platform.kind === 'desktop' && <DesktopSystem />}
      {platform.kind === 'android' && <AndroidSystem />}
      <Updates />
    </div>
  );
}
