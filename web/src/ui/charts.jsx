// Gráficos SVG próprios: barras (empilhadas/agrupadas), linhas, rosca e mapa de calor.
// Marcas finas, cantos de 4px na ponta, 2px de respiro entre segmentos, grade discreta, tooltip ao passar o mouse.
import { useState, useRef, useEffect } from 'preact/hooks';

function niceMax(v) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * p;
}

function useWidth() {
  const ref = useRef(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver((e) => setW(Math.max(200, e[0].contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

export function Tooltip({ tip }) {
  if (!tip) return null;
  return (
    <div class="tooltip" style={{ left: tip.x, top: tip.y }}>
      <b>{tip.title}</b>
      {tip.rows.map((r) => (
        <div class="tr" key={r.label}>
          <span>
            {r.color && <i style={{ background: r.color }} />}
            {r.label}
          </span>
          <span>{r.value}</span>
        </div>
      ))}
    </div>
  );
}

/** Barra com topo arredondado (4px) e base reta, ancorada na linha de base. */
function barPath(x, y, w, h, r = 4) {
  if (h <= 0) return '';
  r = Math.min(r, w / 2, h);
  return `M${x},${y + h} L${x},${y + r} Q${x},${y} ${x + r},${y} L${x + w - r},${y} Q${x + w},${y} ${x + w},${y + r} L${x + w},${y + h} Z`;
}

/**
 * data: [{label, values:{key:number}}], series: [{key, label, color}]
 * mode: 'stack' | 'group'
 */
export function BarChart({ data, series, mode = 'stack', height = 220, format = (v) => String(v), labelEvery, integer = false }) {
  const [ref, width] = useWidth();
  const [tip, setTip] = useState(null);
  const [hover, setHover] = useState(-1);
  const pad = { l: 40, r: 8, t: 10, b: 26 };
  const iw = width - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const totals = data.map((d) => (mode === 'stack' ? series.reduce((a, s) => a + (d.values[s.key] || 0), 0) : Math.max(0, ...series.map((s) => d.values[s.key] || 0))));
  const rawMax = Math.max(...totals, 0);
  const max = integer ? Math.max(4, Math.ceil(rawMax / 4) * 4) : niceMax(rawMax);
  const band = iw / Math.max(1, data.length);
  const bw = Math.max(3, Math.min(28, band * 0.62));
  const every = labelEvery || Math.ceil(data.length / Math.max(1, Math.floor(iw / 46)));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);

  const show = (i, e) => {
    const d = data[i];
    setHover(i);
    const rect = ref.current.getBoundingClientRect();
    setTip({
      x: rect.left + pad.l + band * i + band / 2,
      y: rect.top + pad.t + ih * (1 - totals[i] / max),
      title: d.title || d.label,
      rows: [
        ...series.filter((s) => d.values[s.key]).map((s) => ({ label: s.label, color: s.color, value: format(d.values[s.key]) })),
        ...(mode === 'stack' && series.length > 1 ? [{ label: 'Total', value: format(totals[i]) }] : []),
      ],
    });
  };

  return (
    <div ref={ref} onMouseLeave={() => (setTip(null), setHover(-1))}>
      <svg class="chart" width={width} height={height}>
        {ticks.map((t) => (
          <g key={t}>
            <line class="gridline" x1={pad.l} x2={width - pad.r} y1={pad.t + ih * (1 - t / max)} y2={pad.t + ih * (1 - t / max)} />
            <text x={pad.l - 8} y={pad.t + ih * (1 - t / max) + 4} text-anchor="end">
              {format(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const x0 = pad.l + band * i;
          let parts = [];
          if (mode === 'stack') {
            let acc = 0;
            const visible = series.filter((s) => (d.values[s.key] || 0) > 0);
            visible.forEach((s, j) => {
              const v = d.values[s.key];
              const h = (ih * v) / max;
              const y = pad.t + ih - (ih * (acc + v)) / max;
              const isTop = j === visible.length - 1;
              const gap = j > 0 ? 2 : 0; // respiro de 2px entre segmentos
              parts.push(
                isTop ? (
                  <path d={barPath(x0 + (band - bw) / 2, y, bw, Math.max(0, h - gap))} fill={s.color} />
                ) : (
                  <rect x={x0 + (band - bw) / 2} y={y} width={bw} height={Math.max(0, h - gap)} fill={s.color} />
                ),
              );
              acc += v;
            });
          } else {
            const gw = Math.max(2, (bw - 2 * (series.length - 1)) / series.length);
            series.forEach((s, j) => {
              const v = d.values[s.key] || 0;
              const h = (ih * v) / max;
              parts.push(<path d={barPath(x0 + (band - bw) / 2 + j * (gw + 2), pad.t + ih - h, gw, h)} fill={s.color} />);
            });
          }
          return (
            <g key={i}>
              <rect class={'hover-band' + (hover === i ? ' on' : '')} x={x0 + 1} y={pad.t} width={band - 2} height={ih} rx="6" />
              {parts}
              {i % every === 0 && (
                <text x={x0 + band / 2} y={height - 8} text-anchor="middle">
                  {d.label}
                </text>
              )}
              <rect class="hit" x={x0} y={pad.t} width={band} height={ih + pad.b} onMouseEnter={(e) => show(i, e)} onClick={(e) => show(i, e)} />
            </g>
          );
        })}
        <line x1={pad.l} x2={width - pad.r} y1={pad.t + ih} y2={pad.t + ih} stroke="var(--border-strong)" />
      </svg>
      {series.length > 1 && <Legend series={series} />}
      <Tooltip tip={tip} />
    </div>
  );
}

export function Legend({ series }) {
  return (
    <div class="legend">
      {series.map((s) => (
        <span key={s.key}>
          <i style={{ background: s.color }} />
          {s.label}
        </span>
      ))}
    </div>
  );
}

/** Linhas (2px) com crosshair + tooltip. */
export function LineChart({ data, series, height = 200, format = (v) => String(v), integer = false }) {
  const [ref, width] = useWidth();
  const [idx, setIdx] = useState(-1);
  const pad = { l: 40, r: 12, t: 12, b: 26 };
  const iw = width - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const rawMax = Math.max(0, ...data.flatMap((d) => series.map((s) => d.values[s.key] || 0)));
  const max = integer ? Math.max(2, Math.ceil(rawMax / 2) * 2) : niceMax(rawMax);
  const x = (i) => pad.l + (data.length <= 1 ? iw / 2 : (iw * i) / (data.length - 1));
  const y = (v) => pad.t + ih * (1 - v / max);
  const every = Math.ceil(data.length / Math.max(1, Math.floor(iw / 50)));
  const onMove = (e) => {
    const rect = ref.current.getBoundingClientRect();
    const rel = e.clientX - rect.left - pad.l;
    const i = Math.round((rel / iw) * (data.length - 1));
    setIdx(Math.max(0, Math.min(data.length - 1, i)));
  };
  let tip = null;
  if (idx >= 0 && ref.current) {
    const rect = ref.current.getBoundingClientRect();
    const d = data[idx];
    tip = {
      x: rect.left + x(idx),
      y: rect.top + y(Math.max(...series.map((s) => d.values[s.key] || 0))),
      title: d.title || d.label,
      rows: series.map((s) => ({ label: s.label, color: s.color, value: format(d.values[s.key] || 0) })),
    };
  }
  return (
    <div ref={ref} onMouseMove={onMove} onMouseLeave={() => setIdx(-1)} onTouchStart={(e) => onMove(e.touches[0])}>
      <svg class="chart" width={width} height={height}>
        <defs>
          {series.map((s) => (
            <linearGradient id={'lg-' + s.key} x1="0" y1="0" x2="0" y2="1" key={s.key}>
              <stop offset="0" stop-color={s.color} stop-opacity=".28" />
              <stop offset="1" stop-color={s.color} stop-opacity="0" />
            </linearGradient>
          ))}
        </defs>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line class="gridline" x1={pad.l} x2={width - pad.r} y1={y(f * max)} y2={y(f * max)} />
            <text x={pad.l - 8} y={y(f * max) + 4} text-anchor="end">
              {format(f * max)}
            </text>
          </g>
        ))}
        {series.map((s) => {
          const pts = data.map((d, i) => `${x(i)},${y(d.values[s.key] || 0)}`);
          return (
            <g key={s.key}>
              <path d={`M${x(0)},${y(0)} L${pts.join(' L')} L${x(data.length - 1)},${y(0)} Z`} fill={`url(#lg-${s.key})`} />
              <path d={`M${pts.join(' L')}`} fill="none" stroke={s.color} stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
            </g>
          );
        })}
        {data.map((d, i) =>
          i % every === 0 ? (
            <text key={i} x={x(i)} y={height - 8} text-anchor="middle">
              {d.label}
            </text>
          ) : null,
        )}
        {idx >= 0 && (
          <g>
            <line x1={x(idx)} x2={x(idx)} y1={pad.t} y2={pad.t + ih} stroke="var(--border-strong)" stroke-dasharray="3 3" />
            {series.map((s) => (
              <circle key={s.key} cx={x(idx)} cy={y(data[idx].values[s.key] || 0)} r="5" fill={s.color} stroke="var(--chart-surface)" stroke-width="2" />
            ))}
          </g>
        )}
      </svg>
      {series.length > 1 && <Legend series={series} />}
      <Tooltip tip={tip} />
    </div>
  );
}

/** Rosca com 2px de respiro entre fatias e total no centro. */
export function Donut({ items, size = 190, stroke = 26, center, format = (v) => String(v) }) {
  const [hover, setHover] = useState(-1);
  const total = items.reduce((a, b) => a + b.value, 0);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let acc = 0;
  const gapLen = items.filter((i) => i.value > 0).length > 1 ? 2 : 0;
  const h = hover >= 0 ? items[hover] : null;
  return (
    <div class="ring-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" stroke-width={stroke} />
        {total > 0 &&
          items.map((it, i) => {
            if (!it.value) return null;
            const len = (it.value / total) * c;
            const el = (
              <circle
                key={it.key}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={it.color}
                stroke-width={hover === i ? stroke + 6 : stroke}
                stroke-dasharray={`${Math.max(0.1, len - gapLen)} ${c}`}
                stroke-dashoffset={-acc}
                style={{ transition: 'stroke-width .15s', cursor: 'pointer' }}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(-1)}
                onClick={() => setHover(hover === i ? -1 : i)}
              />
            );
            acc += len;
            return el;
          })}
      </svg>
      <div class="center">
        {h ? (
          <>
            <b>{format(h.value)}</b>
            <span>{h.label}</span>
          </>
        ) : (
          center
        )}
      </div>
    </div>
  );
}

/** Mapa de calor estilo calendário (sequencial: um tom, claro → escuro). */
export function Heatmap({ cells, color = '#19d8c8', format = (v) => String(v), titleOf = (c) => c.key }) {
  const [tip, setTip] = useState(null);
  const max = Math.max(1, ...cells.map((c) => c.value));
  // alinha a primeira coluna pelo dia da semana
  const lead = cells.length ? cells[0].dow : 0;
  const all = [...Array(lead).fill(null), ...cells];
  return (
    <div onMouseLeave={() => setTip(null)}>
      <div class="heat" style={{ gridTemplateColumns: `repeat(${Math.ceil(all.length / 7)}, minmax(9px, 1fr))` }}>
        {all.map((c, i) =>
          c ? (
            <i
              key={i}
              style={{ background: c.value ? color : 'var(--surface-2)', opacity: c.value ? 0.25 + 0.75 * (c.value / max) : 1 }}
              onMouseEnter={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setTip({ x: r.left + r.width / 2, y: r.top, title: titleOf(c), rows: [{ label: 'Tempo', value: format(c.value) }] });
              }}
            />
          ) : (
            <i key={i} style={{ visibility: 'hidden' }} />
          ),
        )}
      </div>
      <Tooltip tip={tip} />
    </div>
  );
}
