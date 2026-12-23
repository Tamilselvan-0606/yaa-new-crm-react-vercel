// ui/ui.tsx — YaaERP component kit (WEB_DESIGN_SYSTEM.md §9).
import { useEffect, useId, useRef } from 'react';
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Search, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/** Internal links go through the router; external ones stay plain anchors. */
const isExternal = (href: string) => /^(https?:|mailto:|tel:)/.test(href);

export const formatCurrency = (n: number) =>
  `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const initialsOf = (name: string) =>
  name.trim().split(/\s+/).map(p => p[0]).slice(0, 2).join('').toUpperCase();

// Buttons

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'soft' | 'outline' | 'neutral' | 'danger' | 'ghost';
  size?: 'sm' | 'md';
  icon?: LucideIcon;
  loading?: boolean;
  full?: boolean;
};

export function Button({ variant = 'primary', size = 'md', icon: Icon, loading, full, disabled, className, children, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx('btn', `btn--${variant}`, size === 'sm' && 'btn--sm', full && 'btn--full', className)}
    >
      {loading ? <span className="spinner" aria-hidden /> : Icon ? <Icon size={17} aria-hidden /> : null}
      {children}
    </button>
  );
}

export function SplitButton({ onDark, loading, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { onDark?: boolean; loading?: boolean }) {
  return (
    <button type="button" {...rest} disabled={rest.disabled || loading} aria-busy={loading || undefined} className={cx('split', onDark && 'split--on-dark')}>
      <span className="split__label">{children}</span>
      <span className="split__arrow">
        {loading ? <span className="spinner" aria-hidden /> : <ArrowRight size={22} strokeWidth={2.4} aria-hidden />}
      </span>
    </button>
  );
}

/** `label` is required: it is the only name a screen reader gets. */
export function IconButton({ icon: Icon, label, variant = 'surface', count, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: LucideIcon;
  label: string;
  variant?: 'surface' | 'soft' | 'glass' | 'highlight' | 'danger';
  count?: number;
}) {
  return (
    <button type="button" title={label} aria-label={count ? `${label}, ${count} new` : label} {...rest} className={cx('icon-btn', `icon-btn--${variant}`, className)}>
      <Icon size={18} aria-hidden />
      {count ? <span className="count-badge" aria-hidden>{count > 9 ? '9+' : count}</span> : null}
    </button>
  );
}

// Tiles and pills

export function Tile({ icon: Icon, name, tone = 'highlight' }: { icon?: LucideIcon; name?: string; tone?: 'highlight' | 'ink' | 'tint' }) {
  return <span className={`tile tile--${tone}`} aria-hidden>{Icon ? <Icon size={18} strokeWidth={2.2} /> : initialsOf(name ?? '?')}</span>;
}

export type Tone = 'brand' | 'success' | 'warning' | 'danger' | 'info' | 'orange' | 'muted';
export const Pill = ({ tone = 'brand', children }: { tone?: Tone; children: ReactNode }) => <span className={`pill pill--${tone}`}>{children}</span>;

// Header

const LANES = Array.from({ length: 7 }, (_, i) => {
  const offset = (i - 3) * 5;
  const y0 = 9 + i * 24;
  const neck = 90 + offset;
  const end = 32 + offset;
  return `M-12 ${y0} C128 ${y0} 120 ${neck} 232 ${neck} C328 ${neck} 312 ${end} 412 ${end}`;
});

/** Still, decorative backdrop for ink panels. Not for auth pages. */
export function PipelineLines() {
  // React's ids contain characters that are not valid inside url(#...).
  const id = `pl${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg className="pipeline" viewBox="0 0 400 160" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="400" y2="0">
          <stop offset="0" stopColor="#7fb2c8" stopOpacity=".12" />
          <stop offset=".6" stopColor="#7fb2c8" stopOpacity=".2" />
          <stop offset="1" stopColor="#ffc24b" stopOpacity=".25" />
        </linearGradient>
      </defs>
      {LANES.map(d => <path key={d} d={d} fill="none" stroke={`url(#${id})`} vectorEffect="non-scaling-stroke" />)}
    </svg>
  );
}

export function AppBar({ title, subtitle, large, onBack, actions, children }: {
  title: string; subtitle?: string; large?: boolean; onBack?: () => void; actions?: ReactNode; children?: ReactNode;
}) {
  return (
    <header className="ink-header on-ink">
      <PipelineLines />
      <div className={cx('app-bar', large && 'app-bar--large')}>
        {onBack ? <IconButton icon={ArrowLeft} label="Go back" variant="glass" onClick={onBack} /> : null}
        <div className="app-bar__titles">
          <h1 className="app-bar__title truncate">{title}</h1>
          {subtitle ? <p className="app-bar__sub truncate">{subtitle}</p> : null}
        </div>
        {actions ? <div className="app-bar__actions">{actions}</div> : null}
      </div>
      {children}
    </header>
  );
}

// Fields

export function TextField({ label, icon: Icon, error, hint, required, right, ...rest }: InputHTMLAttributes<HTMLInputElement> & {
  label: string; icon?: LucideIcon; error?: string; hint?: string; right?: ReactNode;
}) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className="field">
      <label className="field__label t-label" htmlFor={id}>
        {label}{required ? <span className="field__req" aria-hidden> *</span> : null}
      </label>
      <div className={cx('input', error && 'input--error')}>
        {Icon ? <Icon size={18} aria-hidden /> : null}
        <input id={id} required={required} aria-invalid={!!error} aria-describedby={note ? `${id}-note` : undefined} {...rest} />
        {right}
      </div>
      {note ? <p id={`${id}-note`} className={cx('field__note', error && 'field__note--error')}>{note}</p> : null}
    </div>
  );
}

export function SearchBar({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="input search" role="search">
      <Search size={18} aria-hidden />
      <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      {value ? <button type="button" aria-label="Clear search" onClick={() => onChange('')}><X size={16} aria-hidden /></button> : null}
    </div>
  );
}

type Option<T extends string> = { label: string; value: T };

/** Filters. Use for three or more choices, or when the list may grow. */
export function Chips<T extends string>({ label, options, value, onChange, wrap }: { label: string; options: Option<T>[]; value: T; onChange: (v: T) => void; wrap?: boolean }) {
  return (
    <div className={cx('chips', wrap && 'chips--wrap')} role="group" aria-label={label}>
      {options.map(o => <button key={o.value} type="button" className="chip" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>)}
    </div>
  );
}

/** Switches a view. Two to four short choices. */
export function Segmented<T extends string>({ label, options, value, onChange, onInk }: { label: string; options: Option<T>[]; value: T; onChange: (v: T) => void; onInk?: boolean }) {
  const index = Math.max(0, options.findIndex(o => o.value === value));
  return (
    <div className={cx('segmented', onInk && 'segmented--on-ink')} role="group" aria-label={label}>
      <span className="segmented__thumb" style={{ width: `calc((100% - 8px) / ${options.length})`, transform: `translateX(${index * 100}%)` }} />
      {options.map(o => <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>)}
    </div>
  );
}

// Lists

export interface RecordCardProps {
  title: string;
  subtitle?: string;
  /** Icon for documents. Leave out for people to show their initials. */
  icon?: LucideIcon;
  value?: string;
  status?: { label: string; tone: Tone };
  meta?: { icon: LucideIcon; text: string }[];
  footer?: ReactNode;
  actions?: { label: string; icon: LucideIcon; onClick: () => void; tone?: 'primary' | 'danger' }[];
  /** Opens the record. The whole card becomes the target. */
  href?: string;
  /** Alternative to `href` when opening the record is not a route change. */
  onOpen?: () => void;
  /** Red spine, for overdue records. */
  alert?: boolean;
}

/** Place inside <ul className="records">. */
export function RecordCard({ title, subtitle, icon, value, status, meta = [], footer, actions = [], href, onOpen, alert }: RecordCardProps) {
  const heading = href
    ? <Link className="record__open" to={href}>{title}</Link>
    : onOpen
      ? <button type="button" className="record__open" style={{ textAlign: 'left' }} onClick={onOpen}>{title}</button>
      : title;
  return (
    <li className={cx('record', alert && 'record--alert')}>
      <div className="record__main">
        <Tile icon={icon} name={title} />
        <div className="record__body">
          <div className="record__top">
            <div className="record__names">
              <h3 className="record__title truncate">{heading}</h3>
              {subtitle ? <p className="t-secondary truncate">{subtitle}</p> : null}
            </div>
            <div className="record__side">
              {value ? <span className="record__value num">{value}</span> : null}
              {status ? <Pill tone={status.tone}>{status.label}</Pill> : null}
            </div>
          </div>
          {meta.length ? <div className="record__meta">{meta.map(({ icon: Icon, text }) => <span key={text}><Icon size={13} aria-hidden />{text}</span>)}</div> : null}
          {footer ? <div className="record__footer">{footer}</div> : null}
        </div>
      </div>
      {actions.length ? (
        <div className="record__actions">
          {actions.map(({ label, icon: Icon, onClick, tone }) => (
            <button key={label} type="button" className={tone && `is-${tone}`} onClick={onClick}><Icon size={15} aria-hidden />{label}</button>
          ))}
        </div>
      ) : null}
    </li>
  );
}

export const Stats = ({ items }: { items: { label: string; value: string | number }[] }) => (
  <dl className="stats">{items.map(i => <div key={i.label}><dt>{i.label}</dt><dd className="num">{i.value}</dd></div>)}</dl>
);

// Dashboard

export const compactAmount = (n: number) => (n >= 1e7 ? `${+(n / 1e7).toFixed(1)}Cr` : n >= 1e5 ? `${+(n / 1e5).toFixed(1)}L` : n >= 1e3 ? `${+(n / 1e3).toFixed(1)}k` : `${Math.round(n)}`);

/** The last bar is the current period and is drawn in the brand colour. */
export function BarChart({ title, data }: { title: string; data: { label: string; value: number }[] }) {
  const max = Math.max(0, ...data.map(d => d.value));
  return (
    <figure style={{ margin: 0 }}>
      <figcaption className="sr-only">{title}: {data.map(d => `${d.label} ${formatCurrency(d.value)}`).join(', ')}</figcaption>
      <div className="bars num" aria-hidden>
        <div className="bars__axis">{[4, 3, 2, 1, 0].map(i => <span key={i}>₹{compactAmount((max * i) / 4)}</span>)}</div>
        <div className="bars__plot">
          {data.map((d, i) => (
            <div key={d.label} className="bars__slot" title={`${d.label}: ${formatCurrency(d.value)}`}>
              <div className="bars__bar" style={{ height: max ? `${(d.value / max) * 100}%` : 0, animationDelay: `${i * 80}ms` }} />
            </div>
          ))}
        </div>
        <div className="bars__labels">{data.map(d => <span key={d.label}>{d.label}</span>)}</div>
      </div>
    </figure>
  );
}

/** Fixed category colours on ink panels (§3). */
export const SERIES_ON_INK = ['#ffc24b', '#7fb2c8', '#f2957a', '#8fd3b2', '#c6b5e6'];

export function ExpenseCard({ categories, href }: { categories: { name: string; amount: number }[]; href: string }) {
  const spent = categories.filter(c => c.amount > 0).sort((a, b) => b.amount - a.amount);
  const total = spent.reduce((s, c) => s + c.amount, 0);
  const shown = spent.length <= 5 ? spent : spent.slice(0, 4);
  const rest = total - shown.reduce((s, c) => s + c.amount, 0);
  const slices = spent.length > 5 ? [...shown, { name: 'Everything else', amount: rest }] : shown;
  return (
    <div className="offset">
      <section className="expense on-ink">
        <div className="panel__head" style={{ margin: 0 }}>
          <div>
            <h2 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-on-dark)' }}>Expenses</h2>
            <p className="expense__total num">{formatCurrency(total)}</p>
          </div>
          <Link className="icon-btn icon-btn--highlight" style={{ width: 48, height: 48 }} to={href} aria-label="Open expenses"><ArrowRight size={22} aria-hidden /></Link>
        </div>
        <div className="expense__bar" aria-hidden>{slices.map((c, i) => <i key={c.name} style={{ flexGrow: c.amount, background: SERIES_ON_INK[i] }} />)}</div>
        {slices.length ? (
          <ul className="num">
            {slices.map((c, i) => <li key={c.name}><i style={{ background: SERIES_ON_INK[i] }} /><span className="truncate">{c.name}</span><span>{Math.round((c.amount / total) * 100)}%</span><b>{formatCurrency(c.amount)}</b></li>)}
          </ul>
        ) : <p style={{ color: 'var(--text-on-dark)' }}>Nothing recorded yet. Add rent, petrol or salary to see where the money goes.</p>}
      </section>
    </div>
  );
}

// Modals

/** `form` is full screen on phones and a centred panel on desktop. `left` and `right` are drawers. */
export function Modal({ open, onClose, kind = 'form', title, subtitle, footer, children }: {
  open: boolean; onClose: () => void; kind?: 'form' | 'left' | 'right'; title: string; subtitle?: string; footer?: ReactNode; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (open && !el?.open) el?.showModal();
    if (!open && el?.open) el.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={`modal modal--${kind}`}
      aria-label={title}
      // The target check ignores "cancel" events from a file picker inside the form.
      onCancel={e => { if (e.target === ref.current) { e.preventDefault(); onClose(); } }}
      // Browsers can force a dialog shut on a second Escape. Reopen it if the parent kept it open.
      onClose={e => { if (open && e.target === ref.current) ref.current?.showModal(); }}
      // A stray click must not throw away a half-filled form, so only drawers close this way.
      onClick={e => { if (kind !== 'form' && e.target === ref.current) onClose(); }}
    >
      {open ? (
        <>
          <header className="ink-header on-ink">
            <PipelineLines />
            <div className="app-bar">
              <div className="app-bar__titles">
                <h2 className="t-h2 truncate">{title}</h2>
                {subtitle ? <p className="app-bar__sub truncate">{subtitle}</p> : null}
              </div>
              <IconButton icon={X} label="Close" variant="glass" onClick={onClose} />
            </div>
          </header>
          <div className="modal__body">{children}</div>
          {footer ? <footer className="modal__footer">{footer}</footer> : null}
        </>
      ) : null}
    </dialog>
  );
}

// States and brand

export const EmptyState = ({ icon: Icon, title, message, action }: { icon: LucideIcon; title: string; message?: string; action?: ReactNode }) => (
  <div className="state">
    <div className="offset"><span className="state__icon" style={{ margin: 0 }}><Icon size={34} strokeWidth={1.8} aria-hidden /></span></div>
    <h2 className="t-section" style={{ marginTop: 20 }}>{title}</h2>
    {message ? <p>{message}</p> : null}
    {action}
  </div>
);

/** Brand logo: the full YAA ERP logo (public/logo-full.png). On dark surfaces it sits on a white plate so the navy lettering stays readable. */
export const Wordmark = () => (
  <span className="wordmark">
    <img src="/logo-full.png" alt="YAA ERP — Plan, Manage, Grow" width={720} height={187} className="wordmark__full" />
  </span>
);

export const MarkedHeadline = ({ before, marked }: { before: string; marked: string }) => (
  <h1 className="headline">{before} <mark>{marked}</mark></h1>
);

export const PoweredBy = () => (
  <footer className="powered">
    <Wordmark />
    <span>Powered by <mark>YAA Creations</mark></span>
    <nav aria-label="YAA Creations">
      <a href="https://yaacreations.com">Website</a>
      <a href="mailto:support@yaacreations.com">Support</a>
      <a href="https://yaacreations.com/privacy">Privacy</a>
    </nav>
  </footer>
);

// Navigation

export interface NavItem { label: string; href: string; icon: LucideIcon }

const NavLinkItem = ({ href, current, children }: { href: string; current: boolean; children: ReactNode; key?: string }) =>
  isExternal(href)
    ? <a href={href}>{children}</a>
    : <Link to={href} aria-current={current ? 'page' : undefined}>{children}</Link>;

/** [Web] Desktop navigation. Hidden below 1024px. */
export const Sidebar = ({ groups, current }: { groups: { title: string; items: NavItem[] }[]; current: string }) => (
  <aside className="sidebar on-ink">
    <Wordmark />
    <nav className="nav" aria-label="Main">
      {groups.map(g => (
        <div key={g.title}>
          <p className="nav__group">{g.title}</p>
          {g.items.map(({ label, href, icon: Icon }) => (
            <NavLinkItem key={href} href={href} current={href === current}><span className="tile"><Icon size={18} aria-hidden /></span>{label}</NavLinkItem>
          ))}
        </div>
      ))}
    </nav>
  </aside>
);

/** Phone and tablet navigation: exactly four items. */
export function TabBar({ items, current }: { items: NavItem[]; current: string }) {
  const index = items.findIndex(i => i.href === current);
  return (
    <nav className="tabbar on-ink" aria-label="Main">
      {index >= 0 ? (
        <span className="tabbar__pocket" style={{ transform: `translateX(${index * 100}%)` }} aria-hidden>
          <svg width="80" height="50"><path d="M0 0 Q12 0 12 12 V34 Q12 50 28 50 H52 Q68 50 68 34 V12 Q68 0 80 0 Z" /></svg>
          <i />
        </span>
      ) : null}
      {items.map(({ label, href, icon: Icon }) => (
        <NavLinkItem key={href} href={href} current={href === current}><span><Icon size={22} aria-hidden /></span><span>{label}</span></NavLinkItem>
      ))}
    </nav>
  );
}
