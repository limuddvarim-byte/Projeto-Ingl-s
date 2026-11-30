// Estatísticas completas das frases (mês + histórico).
import { useMemo, useState } from 'preact/hooks';
import { BookmarkPlus, GraduationCap, TrendingUp, Flame, Trophy, Hourglass, Inbox, Target, Rocket, CalendarDays, Library } from 'lucide-preact';
import { useStore } from '../store.js';
import { phraseStats, rateTier } from '../../core/stats.js';
import { shortDay, monthName, WEEKDAYS_SHORT, keyToTs } from '../../core/time.js';
import { BarChart, LineChart } from '../charts.jsx';
import { Ring } from '../components.jsx';

function Kpi({ icon: Icon, label, value, sub, grad }) {
  return (
    <div class="card">
      <div class="kpi">
        <span class="k-l">
          <span style={{ width: 26, height: 26, borderRadius: 8, display: 'grid', placeItems: 'center', background: grad, color: '#fff' }}>
            <Icon />
          </span>
          {label}
        </span>
        <span class="k-v">{value}</span>
        {sub && <span class="k-s">{sub}</span>}
      </div>
    </div>
  );
}

export default function StatsPage() {
  const phrases = useStore((s) => s.doc.phrases);
  const theme = useStore((s) => s.settings.theme);
  const [range, setRange] = useState('30');
  const s = useMemo(() => phraseStats(phrases), [phrases]);
  const tierM = rateTier(s.rateMonth);
  const tierAll = rateTier(s.rateAll);
  const cA = theme === 'light' ? '#257de0' : '#338ced';
  const cL = theme === 'light' ? '#f47230' : '#e76624';
  const series = [
    { key: 'added', label: 'Adicionadas', color: cA },
    { key: 'learned', label: 'Aprendidas', color: cL },
  ];
  const days = range === '30' ? s.series30 : s.monthSeries;
  const fmtDay = (k) => new Date(keyToTs(k)).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div class="page">
      <div class="page-head">
        <div>
          <h1 class="page-title">
            <span class="grad">Estatísticas</span> das frases
          </h1>
          <p class="page-sub">Frases apagadas por digitação incorreta não entram em nenhuma conta</p>
        </div>
      </div>

      <div class="grid g2 stack-sm">
        <div class="card glow">
          <div class="row" style={{ gap: 22, flexWrap: 'wrap' }}>
            <Ring value={Math.min(1, (s.rateMonth || 0) / 100)} size={150} stroke={14} grad={tierM.grad} id="rate-month">
              <b style={{ color: tierM.color }} data-testid="rate-month">
                {s.rateMonth === null ? '—' : s.rateMonth + '%'}
              </b>
              <span>média de {monthName()}</span>
            </Ring>
            <div class="col" style={{ gap: 12 }}>
              <div class="kpi">
                <span class="k-l">
                  <BookmarkPlus /> Adicionadas no mês
                </span>
                <span class="k-v" data-testid="added-month">{s.addedMonth}</span>
              </div>
              <div class="kpi">
                <span class="k-l">
                  <GraduationCap /> Aprendidas no mês
                </span>
                <span class="k-v" data-testid="learned-month">{s.learnedMonth}</span>
              </div>
              <span class="tier-tag" style={{ background: tierM.color, alignSelf: 'flex-start' }}>
                Aprendizado {tierM.label.toLowerCase()}
              </span>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="row" style={{ gap: 22, flexWrap: 'wrap' }}>
            <Ring value={Math.min(1, (s.rateAll || 0) / 100)} size={150} stroke={14} grad={tierAll.grad} id="rate-all">
              <b style={{ color: tierAll.color }}>{s.rateAll === null ? '—' : s.rateAll + '%'}</b>
              <span>desde o início</span>
            </Ring>
            <div class="col" style={{ gap: 12 }}>
              <div class="kpi">
                <span class="k-l">
                  <Library /> Total adicionadas
                </span>
                <span class="k-v">{s.totalAdded}</span>
              </div>
              <div class="kpi">
                <span class="k-l">
                  <GraduationCap /> Total aprendidas
                </span>
                <span class="k-v">{s.totalLearned}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="grid g4" style={{ marginTop: 14 }} data-testid="kpis">
        <Kpi icon={Inbox} label="Para aprender" value={s.pending} sub="frases na fila" grad="var(--grad-cool)" />
        <Kpi icon={Flame} label="Sequência" value={`${s.streak} dia${s.streak === 1 ? '' : 's'}`} sub="seguidos aprendendo" grad="var(--grad-warm)" />
        <Kpi icon={Trophy} label="Melhor dia" value={s.bestDay ? s.bestDay.count : '—'} sub={s.bestDay ? `aprendidas em ${shortDay(s.bestDay.key)}` : 'ainda sem dados'} grad="var(--grad-violet)" />
        <Kpi icon={Hourglass} label="Tempo até aprender" value={s.avgDaysToLearn === null ? '—' : `${s.avgDaysToLearn.toFixed(1)}d`} sub="média por frase" grad="linear-gradient(135deg,#00c9a7,#c6f432)" />
        <Kpi icon={TrendingUp} label="Ritmo do mês" value={`${s.dailyLearnAvgMonth.toFixed(1)}/dia`} sub={`adicionando ${s.dailyAddAvgMonth.toFixed(1)}/dia`} grad="linear-gradient(135deg,#3d7dff,#8b5cff)" />
        <Kpi icon={Target} label="Projeção do mês" value={s.projectedLearnedMonth} sub="aprendidas até o fim do mês" grad="linear-gradient(135deg,#ff4d6d,#ff9b3d)" />
        <Kpi
          icon={Rocket}
          label="Fila zerada em"
          value={s.daysToClear === null ? '∞' : s.daysToClear === 0 ? 'Zerada!' : `${s.daysToClear}d`}
          sub={s.daysToClear === null ? 'aprenda mais do que adiciona' : 'no ritmo atual'}
          grad="linear-gradient(135deg,#19d8c8,#ff4fa3)"
        />
        <Kpi icon={CalendarDays} label="Hoje" value={`${s.learnedToday}/${s.addedToday}`} sub="aprendidas / adicionadas" grad="linear-gradient(135deg,#8b5cff,#3dd6ff)" />
      </div>

      <div class="card chart-card" style={{ marginTop: 16 }}>
        <div class="row between">
          <div>
            <h4>Adicionadas × aprendidas por dia</h4>
            <div class="sub">Barras lado a lado</div>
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
        <BarChart integer mode="group" data={days.map((d) => ({ label: shortDay(d.key), title: fmtDay(d.key), values: d }))} series={series} />
      </div>

      <div class="grid g2 stack-sm" style={{ marginTop: 16 }}>
        <div class="card chart-card">
          <h4>Acumulado de {monthName()}</h4>
          <div class="sub">Quando a linha laranja alcança a azul, você aprendeu tudo o que adicionou</div>
          <LineChart integer data={s.monthCumulative.map((d) => ({ label: shortDay(d.key), title: fmtDay(d.key), values: d }))} series={series} />
        </div>
        <div class="card chart-card">
          <h4>Dias da semana em que você mais aprende</h4>
          <div class="sub">Total de frases aprendidas</div>
          <BarChart data={s.weekday.map((v, i) => ({ label: WEEKDAYS_SHORT[i], values: { learned: v } }))} series={[series[1]]} labelEvery={1} integer />
        </div>
      </div>
    </div>
  );
}
