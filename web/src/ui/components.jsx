import { useEffect } from 'preact/hooks';
import { X, CircleCheck, CircleAlert } from 'lucide-preact';
import { useStore } from './store.js';

export function Modal({ title, icon: Icon, onClose, children, footer, size = '', iconBg }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div class="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div class={'modal ' + size} role="dialog" aria-label={typeof title === 'string' ? title : undefined}>
        <div class="modal-head">
          <h3>
            {Icon && (
              <span class="hic" style={iconBg ? { background: iconBg } : null}>
                <Icon />
              </span>
            )}
            {title}
          </h3>
          <button class="btn sm icon ghost" onClick={onClose} aria-label="Fechar">
            <X />
          </button>
        </div>
        <div class="modal-body">{children}</div>
        {footer && <div class="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Switch({ on, onChange, label }) {
  return <button class={'switch' + (on ? ' on' : '')} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />;
}

export function Seg({ value, options, onChange }) {
  return (
    <div class="seg">
      {options.map((o) => (
        <button class={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)} key={o.value}>
          {o.icon && <o.icon />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toasts() {
  const toasts = useStore((s) => s.toasts);
  return (
    <div class="toasts">
      {toasts.map((t) => (
        <div class={'toast ' + t.type} key={t.id}>
          {t.type === 'error' ? <CircleAlert /> : <CircleCheck />}
          {t.message}
        </div>
      ))}
    </div>
  );
}

export function Empty({ icon: Icon, title, text, children }) {
  return (
    <div class="empty">
      <div class="eic">
        <Icon />
      </div>
      <h3>{title}</h3>
      <p>{text}</p>
      {children}
    </div>
  );
}

export function Choice({ icon: Icon, bg, title, text, onClick, testid }) {
  return (
    <button class="choice" onClick={onClick} data-testid={testid}>
      <span class="cic" style={{ background: bg }}>
        <Icon />
      </span>
      <span>
        <b>{title}</b>
        <span>{text}</span>
      </span>
    </button>
  );
}

/** Anel de progresso com gradiente. */
export function Ring({ value, size = 120, stroke = 12, grad = ['#19d8c8', '#8b5cff'], children, id = 'rg' + Math.round(size) }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value || 0));
  return (
    <div class="ring-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color={grad[0]} />
            <stop offset="1" stop-color={grad[1]} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" stroke-width={stroke} />
        {v > 0 && <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${id})`}
          stroke-width={stroke}
          stroke-linecap="round"
          stroke-dasharray={c}
          stroke-dashoffset={c * (1 - v)}
          style={{ transition: 'stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)' }}
        />}
      </svg>
      <div class="center">{children}</div>
    </div>
  );
}

export function Progress({ value }) {
  return (
    <div class="progress">
      <i style={{ width: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%` }} />
    </div>
  );
}
