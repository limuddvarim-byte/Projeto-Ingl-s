// Estatísticas do cronômetro de streaming (inglês diário).
import { useMemo, useState, useEffect } from 'preact/hooks';
import { Plus, Pause, Play, Flame, Trophy, CalendarDays, Target, Timer, Trash2, Bell, Accessibility, Puzzle, Check, TrendingUp } from 'lucide-preact';
import { useStore, saveRecord, deleteRecord, toast, setSetting } from '../store.js';
import { streamingStats } from '../../core/stats.js';
import { SERVICES, SERVICE_BY_ID, manualSession } from '../../core/streaming.js';
import { formatDuration, formatClock, shortDay, monthName, keyToTs } from '../../core/time.js';
import { BarChart, Donut, Heatmap } from '../charts.jsx';
import { Ring, Modal, Switch, Empty } from '../components.jsx';
import { ServiceLogo } from '../icons.jsx';
import { platform } from '../../platform/index.js';

const fmtMin = (s) => (s >= 3600 ? `${(s / 3600).toFixed(s % 3600 ? 1 : 0)}h` : `${Math.round(s / 60)}m`);

function chartColor(svc, theme) {
  return theme === 'light' ? svc.chartLight : svc.chartDark;
}

function ManualAdd({ onClose }) {
  const [service, setService] = useState('netflix');
  const [minutes, setMinutes] = useState(30);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const add = () => {
    const m = Number(minutes);
    if (!(m > 0)) return toast('Informe os minutos', 'error');
    const [y, mo, d] = date.split('-').map(Number);
    const now = new Date();
    const ts = new Date(y, mo - 1, d, now.getHours(), now.getMinutes()).getTime();
    saveRecord('sessions', manualSession(service, m, ts));
    toast(`${formatDuration(m * 60)} adicionados em ${SERVICE_BY_ID[service].name}`);
    onClose();
  };
  return (
    <Modal
      title="Adicionar tempo manualmente"
      icon={Plus}
      iconBg="var(--grad-warm)"
      size="narrow"
      onClose={onClose}
      footer={
        <button class="btn primary" onClick={add} data-testid="manual-save">
          <Check /> Adicionar
        </button>
      }
    >
      <label class="label">Serviço</label>
      <div class="svc-grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', marginBottom: 14 }}>
        {SERVICES.map((s) => (
          <button class="svc" key={s.id} style={service === s.id ? { boxShadow: '0 0 0 2px var(--turquoise)', borderColor: 'transparent' } : null} onClick={() => setService(s.id)}>
            <ServiceLogo id={s.id} />
            <span class="info">
              <b>{s.name}</b>
            </span>
          </button>
        ))}
      </div>
      <div class="grid g2">
        <div>
          <label class="label">Minutos</label>
          <input class="input" type="number" min="1" value={minutes} onInput={(e) => setMinutes(e.target.value)} data-testid="manual-min" />
        </div>
        <div>
          <label class="label">Dia</label>
          <input class="input" type="date" value={date} onInput={(e) => setDate(e.target.value)} />
        </div>
      </div>
    </Modal>
  );
}

function TrackerStatus() {
  const [st, setSt] = useState(null);
  const refresh = () => platform.native('tracker.status', {}).then(setSt).catch(() => {});
  useEffect(() => {
    if (platform.kind !== 'android') return;
    refresh();
    const off = platform.on('focus', refresh);
    return off;
  }, []);
  if (platform.kind === 'extension')
    return (
      <div class="banner">
        <Puzzle />
        <span>Cronômetro automático ativo: conta sozinho quando você dá play e para no pause em HBO Max, Disney+, Crunchyroll, Netflix, Apple TV, Prime Video e YouTube.</span>
      </div>
    );
  if (platform.kind === 'desktop' || platform.kind === 'web')
    return (
      <div class="banner">
        <Puzzle />
        <span>No computador, o cronômetro automático é feito pela extensão “Inglês” no Chrome de estudos. Os tempos chegam aqui pela sincronização.</span>
      </div>
    );
  if (!st) return null;
  if (st.notifications && st.accessibility) return null;
  return (
    <div class="card" style={{ marginBottom: 16 }}>
      <b>Ative o cronômetro automático no celular</b>
      <p class="muted small">O app detecta play/pause pelas notificações de mídia e, como reforço, pelo serviço de acessibilidade (para apps que não mostram notificação).</p>
      <div class="row wrap">
        {!st.notifications && (
          <button class="btn sm cool" onClick={() => platform.native('tracker.openNotifications', {})}>
            <Bell /> Permitir acesso às notificações
          </button>
        )}
        {!st.accessibility && (
          <button class="btn sm" onClick={() => platform.native('tracker.openAccessibility', {})}>
            <Accessibility /> Ativar acessibilidade
          </button>
        )}
      </div>
    </div>
  );
}

export default function StreamingPage() {
  const sessions = useStore((s) => s.doc.sessions);
  const settings = useStore((s) => s.settings);
  const live = useStore((s) => s.live);
  const [manual, setManual] = useState(false);
  const [range, setRange] = useState('30');
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const st = useMemo(() => streamingStats(sessions, Date.now(), settings.dailyGoalMin), [sessions, settings.dailyGoalMin]);
  const theme = settings.theme;
  const series = SERVICES.map((s) => ({ key: s.id, label: s.name, color: chartColor(s, theme) }));
  const paused = settings.pausedServices || {};
  const togglePause = (id) => setSetting('pausedServices', { ...paused, [id]: !paused[id] });
  const liveIds = new Set(Object.values(live || {}).map((x) => x.service));

  const days = range === '30' ? st.series30 : st.monthSeries;
  const barData = days.map((d) => ({ label: shortDay(d.key), title: new Date(keyToTs(d.key)).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }), values: d }));
  const donutItems = SERVICES.map((s) => ({ key: s.id, label: s.name, color: chartColor(s, theme), value: st.month[s.id] || 0 }));

  return (
    <div class="page">
      <div class="page-head">
        <div>
          <h1 class="page-title">
            <span class="grad">Streaming</span>
          </h1>
          <p class="page-sub">Seu tempo diário de inglês nos serviços de streaming</p>
        </div>
        <button class="btn warm" onClick={() => setManual(true)} data-testid="manual-add">
          <Plus /> Adicionar tempo
        </button>
      </div>
      <TrackerStatus />

      <div class="card glow" style={{ marginBottom: 16 }}>
        <div class="stream-hero">
          <Ring value={st.goalProgress} size={170} stroke={16} grad={['#ff9b3d', '#ff4fa3']} id="goal-ring">
            <b data-testid="today-total">{formatDuration(st.today.total)}</b>
            <span>meta {formatDuration(st.goalSec)}</span>
          </Ring>
          <div>
            <div class="muted small" style={{ fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.08em' }}>
              {liveIds.size ? (
                <>
                  <span class="live-dot" /> contando agora
                </>
              ) : (
                'Hoje'
              )}
            </div>
            <div class="big-clock">{formatClock(st.today.total)}</div>
            <div class="grid g3" style={{ marginTop: 18 }}>
              <div class="kpi">
                <span class="k-l">
                  <CalendarDays /> Em {monthName()}
                </span>
                <span class="k-v" data-testid="month-total">{formatDuration(st.month.total)}</span>
                <span class="k-s">média {formatDuration(st.avgPerDayMonth)}/dia</span>
              </div>
              <div class="kpi">
                <span class="k-l">
                  <Flame /> Sequência
                </span>
                <span class="k-v">{st.streak}d</span>
                <span class="k-s">dias batendo a meta</span>
              </div>
              <div class="kpi">
                <span class="k-l">
                  <Trophy /> Recorde
                </span>
                <span class="k-v">{st.best ? formatDuration(st.best.total) : '—'}</span>
                <span class="k-s">{st.best ? shortDay(st.best.key) : 'ainda sem dados'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="section-title">Hoje por serviço</div>
      <div class="svc-grid">
        {SERVICES.map((s) => {
          const isLive = liveIds.has(s.id) && !paused[s.id];
          return (
            <div class={'svc' + (paused[s.id] ? ' paused' : '')} key={s.id} data-testid={'svc-' + s.id}>
              <ServiceLogo id={s.id} />
              <div class="info">
                <b>
                  {isLive && <span class="live-dot" />}
                  {s.name}
                </b>
                <span>
                  {formatDuration(st.today[s.id] || 0)} hoje · {formatDuration(st.month[s.id] || 0)} no mês
                </span>
              </div>
              <button class="btn sm icon ghost" title={paused[s.id] ? 'Retomar contagem' : 'Pausar contagem deste serviço'} onClick={() => togglePause(s.id)} data-testid={'pause-' + s.id}>
                {paused[s.id] ? <Play /> : <Pause />}
              </button>
            </div>
          );
        })}
      </div>

      <div class="grid g-wide" style={{ marginTop: 16 }}>
        <div class="card chart-card">
          <div class="row between">
            <div>
              <h4>Tempo por dia</h4>
              <div class="sub">Empilhado por serviço</div>
            </div>
            <div class="seg">
              <button class={range === '30' ? 'on' : ''} onClick={() => setRange('30')}>
                30 dias
              </button>
              <button class={range === 'month' ? 'on' : ''} onClick={() => setRange('month')}>
                Mês
              </button>
            </div>
          </div>
          <BarChart data={barData} series={series} format={fmtMin} />
        </div>
        <div class="card chart-card">
          <h4>Divisão do mês</h4>
          <div class="sub">Passe o mouse/toque numa fatia</div>
          <div class="row" style={{ justifyContent: 'center' }}>
            <Donut items={donutItems} format={formatDuration} center={<><b>{formatDuration(st.month.total)}</b><span>no mês</span></>} />
          </div>
          <div style={{ marginTop: 14 }}>
            {st.ranking.map((r) => (
              <div class="row between small" key={r.id} style={{ padding: '4px 0' }}>
                <span class="row" style={{ gap: 8 }}>
                  <i style={{ width: 10, height: 10, borderRadius: 3, background: chartColor(SERVICE_BY_ID[r.id], theme), display: 'inline-block' }} />
                  {r.name}
                </span>
                <b>{formatDuration(r.month)}</b>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div class="card chart-card" style={{ marginTop: 16 }}>
        <h4>Constância — últimas 15 semanas</h4>
        <div class="sub">Quanto mais forte a cor, mais tempo de inglês no dia</div>
        <Heatmap
          cells={st.heat.map((h) => ({ key: h.key, value: h.total, dow: h.dow }))}
          color={theme === 'light' ? '#0ea59c' : '#19d8c8'}
          format={formatDuration}
          titleOf={(c) => new Date(keyToTs(c.key)).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' })}
        />
      </div>

      <div class="section-title">Sessões recentes</div>
      <div class="card" style={{ padding: '6px 16px' }}>
        {st.recent.length === 0 ? (
          <Empty icon={Timer} title="Nenhuma sessão ainda" text="Dê play em uma série em inglês — ou adicione o tempo manualmente." />
        ) : (
          st.recent.map((s) => {
            const svc = SERVICE_BY_ID[s.service];
            return (
              <div class="session-row" key={s.id}>
                <span class="sw" style={{ background: svc ? chartColor(svc, theme) : '#888' }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ fontSize: 14 }}>{svc?.name || s.service}</b>
                  <div class="muted small">
                    {new Date(s.start).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · {s.source === 'manual' ? 'manual' : s.source === 'android' ? 'celular' : 'automático'}
                    {!s.ended && ' · em andamento'}
                  </div>
                </div>
                <b style={{ fontVariantNumeric: 'tabular-nums' }}>{formatDuration(s.seconds)}</b>
                <button class="btn sm icon ghost" title="Apagar sessão" onClick={() => deleteRecord('sessions', s.id)}>
                  <Trash2 />
                </button>
              </div>
            );
          })
        )}
      </div>
      {manual && <ManualAdd onClose={() => setManual(false)} />}
    </div>
  );
}
