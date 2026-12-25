'use client';

// Pieces shared by the admin pages: two-language text, lists that load, fail and grow, a form in
// a sheet for anything that needs a reason or an amount, and small layout parts.
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useParams } from 'next/navigation';
import { Empty as Nothing, Skeleton, blackBtn, field, quietBtn, smallBtn } from '@/components/account/ui';
import type { ArtName } from '@/components/brand/Art';
import { Loader } from '@/components/brand/Loader';
import { Sheet } from '@/components/brand/Sheet';
import { failed } from '@/components/feedback/notify';
import { Search, X } from '@/components/icons';
import { cn, dayZone } from '@/lib/utils';

export type Tx = (en: string, fr: string) => string;
export const black = 'inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-ink px-4 text-[14px] font-semibold text-white transition-colors hover:bg-black disabled:pointer-events-none disabled:opacity-40';
export const soft = smallBtn;
export const red = 'inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#FDF0EE] px-4 text-[14px] font-semibold text-destructive transition-colors hover:bg-[#FADFDA] disabled:pointer-events-none disabled:opacity-50';
export const card = 'rounded-[24px] border border-line bg-white p-5';
export const area = 'w-full rounded-2xl border border-field bg-white px-4 py-3 text-[16px] leading-6 text-ink outline-none placeholder:text-ink-faint focus:border-ink focus:ring-1 focus:ring-ink';
export { field };

export function useTx() {
  const { locale: lang } = useParams<{ locale: string }>();
  const fr = lang === 'fr';
  const locale = fr ? 'fr-FR' : 'en-GB';
  return {
    fr, lang, locale,
    tx: useCallback<Tx>((en, f) => (fr ? f : en), [fr]),
    day: (d?: string | null) => (d ? new Date(d).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', ...dayZone(d) }) : '–'),
    time: (d?: string | null) => (d ? new Date(d).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '–'),
  };
}

/** The value once the person stops typing */
export function useSlow<T>(value: T, ms = 350): T {
  const [v, setV] = useState(value);
  useEffect(() => { const h = setTimeout(() => setV(value), ms); return () => clearTimeout(h); }, [value, ms]);
  return v;
}

export interface Loaded { ready: boolean; bad: boolean; reload: () => void }

/** One thing from the server. Emptied when `key` changes; reload() keeps what is shown meanwhile. */
export function useLoad<T>(get: () => Promise<T>, key = ''): Loaded & { data: T | null; setData: (f: (old: T | null) => T | null) => void } {
  const [data, setData] = useState<T | null>(null);
  const [bad, setBad] = useState(false);
  const last = useRef(get);
  last.current = get;
  const turn = useRef(0);
  const reload = useCallback(() => {
    const mine = ++turn.current;
    setBad(false);
    last.current().then((r) => { if (mine === turn.current) setData(r); }).catch(() => { if (mine === turn.current) setBad(true); });
  }, []);
  useEffect(() => { setData(null); reload(); const t = turn; return () => { t.current += 1; }; }, [key, reload]);
  return { data, setData, bad, ready: data !== null, reload };
}

/** A list from the server, page after page */
export function usePages<T>(get: (page: number) => Promise<{ items: T[]; total?: number; pages?: number }>, key = '') {
  const [items, setItems] = useState<T[] | null>(null);
  const [at, setAt] = useState({ page: 1, pages: 1, total: 0 });
  const [bad, setBad] = useState(false);
  const [busy, setBusy] = useState(false);
  const last = useRef(get);
  last.current = get;
  const turn = useRef(0);
  const go = useCallback((page: number) => {
    const mine = ++turn.current;
    setBad(false); setBusy(true);
    last.current(page).then((r) => {
      if (mine !== turn.current) return;
      setItems((old) => (page === 1 ? r.items : [...(old ?? []), ...r.items]));
      setAt({ page, pages: r.pages ?? 1, total: r.total ?? r.items.length });
    }).catch((e) => { if (mine !== turn.current) return; setBad(true); if (page > 1) failed(e); }).finally(() => { if (mine === turn.current) setBusy(false); });
  }, []);
  useEffect(() => { setItems(null); go(1); const t = turn; return () => { t.current += 1; }; }, [key, go]);
  return { items, setItems, total: at.total, bad, busy, ready: items !== null, reload: () => go(1), more: items && at.page < at.pages ? () => go(at.page + 1) : null };
}

/** Loading, "couldn't load", "nothing here", or the content */
export function Body({ of, none, art = 'box', empty, children, rows = 4, height = 104 }: { of: Loaded; none?: boolean; art?: ArtName; empty?: string; children: ReactNode; rows?: number; height?: number }) {
  const { tx } = useTx();
  if (!of.ready) {
    return of.bad
      ? <Nothing art="wifi" title={tx('This didn’t load', 'Le chargement a échoué')} sub={tx('Check your connection and try again.', 'Vérifiez votre connexion et réessayez.')} action={tx('Try again', 'Réessayer')} onClick={of.reload} />
      : <Skeleton rows={rows} height={height} />;
  }
  return none ? <Nothing art={art} title={empty ?? tx('Nothing here', 'Rien ici')} /> : <>{children}</>;
}

export function More({ list }: { list: { more: (() => void) | null; busy: boolean } }) {
  const { tx } = useTx();
  if (!list.more) return null;
  return <div className="mt-6 flex justify-center"><button type="button" disabled={list.busy} onClick={list.more} className={quietBtn}>{list.busy && <Loader className="text-current" />}{tx('Show more', 'Voir plus')}</button></div>;
}

export function SearchBox({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  const { tx } = useTx();
  return (
    <div className={cn('relative w-full md:max-w-[420px]', className)}>
      <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-faint" />
      <input type="text" inputMode="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className={cn(field, 'rounded-full pl-12 pr-12')} />
      {value && <button type="button" onClick={() => onChange('')} aria-label={tx('Clear', 'Effacer')} className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full hover:bg-surface-hover"><X className="h-4 w-4" /></button>}
    </div>
  );
}

export type Tone = 'good' | 'wait' | 'bad' | 'plain';
const TONES: Record<Tone, string> = { good: 'bg-[#EAF6EE] text-[#0B7A37]', wait: 'bg-[#FFF5E6] text-[#B25E02]', bad: 'bg-[#FDF0EE] text-destructive', plain: 'bg-surface-hover text-ink' };
export const Tag = ({ tone = 'plain', children }: { tone?: Tone; children: ReactNode }) => <span className={cn('inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold', TONES[tone])}>{children}</span>;

/** Label and value pairs; empty ones are left out */
export function Facts({ items, className }: { items: [string, ReactNode][]; className?: string }) {
  return (
    <dl className={cn('grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2', className)}>
      {items.filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-[13px] text-ink-muted">{k}</dt><dd className="break-words text-[15px] font-medium">{v}</dd></div>)}
    </dl>
  );
}

/** Name, phone and email, each one usable */
export function Contact({ of }: { of?: { name?: string | null; phoneNumber?: string | null; email?: string | null } | null }) {
  const link = 'break-all underline underline-offset-2';
  const parts: ReactNode[] = [];
  if (of?.name) parts.push(of.name);
  if (of?.phoneNumber && /^\+?[\d\s-]{8,}$/.test(of.phoneNumber)) parts.push(<a href={`tel:${of.phoneNumber}`} className={link}>{of.phoneNumber}</a>);
  if (of?.email) parts.push(<a href={`mailto:${of.email}`} className={link}>{of.email}</a>);
  return parts.length ? <>{parts.map((x, i) => <span key={i}>{i > 0 && ' · '}{x}</span>)}</> : <>–</>;
}

/** An action button that shows it is working and says so if it fails */
export function Act({ run, className = soft, children, disabled }: { run: () => Promise<unknown>; className?: string; children: ReactNode; disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const go = async () => {
    setBusy(true);
    try { await run(); } catch (e) { failed(e); } finally { if (alive.current) setBusy(false); }
  };
  return <button type="button" disabled={busy || disabled} onClick={() => void go()} className={className}>{busy && <Loader className="text-current" />}{children}</button>;
}

// ─── A small form in a sheet, in place of the browser's grey box ──────────────
export interface AskField {
  key: string; label: string; kind?: 'text' | 'area' | 'amount' | 'choice'; value?: string; required?: boolean; min?: number; max?: number; hint?: string; placeholder?: string;
  options?: { value: string; label: string }[]; show?: (v: Record<string, string>) => boolean;
}
interface Ask { title: string; body?: ReactNode; fields: AskField[]; yes: string; danger?: boolean; run: (v: Record<string, string>) => Promise<unknown> }
let open: ((a: Ask) => void) | null = null;
/** Opens the form. It closes when run() worked, and stays with what was typed when it failed or gave false. */
export const askForm = (a: Ask) => open?.(a);

export function AskHost() {
  const { tx } = useTx();
  const id = useId();
  const [ask, setAsk] = useState<Ask | null>(null);
  const [on, setOn] = useState(false);
  const [v, setV] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  useEffect(() => {
    open = (a) => { setAsk(a); setV(Object.fromEntries(a.fields.map((f) => [f.key, f.value ?? f.options?.[0]?.value ?? '']))); setTried(false); setOn(true); };
    return () => { open = null; };
  }, []);
  if (!ask) return null;
  const shown = ask.fields.filter((f) => !f.show || f.show(v));
  const wrong = (f: AskField): string | null => {
    const s = (v[f.key] ?? '').trim();
    if (!s) return f.required ? tx('Fill this in.', 'À remplir.') : null;
    if (f.kind === 'amount') {
      const n = Number(s);
      if (f.min !== undefined && n < f.min) return tx(`At least ${f.min.toLocaleString('en-GB')}.`, `Au moins ${f.min.toLocaleString('fr-FR')}.`);
      return f.max !== undefined && n > f.max ? tx(`At most ${f.max.toLocaleString('en-GB')}.`, `Au plus ${f.max.toLocaleString('fr-FR')}.`) : null;
    }
    return f.min && s.length < f.min ? tx(`At least ${f.min} characters.`, `Au moins ${f.min} caractères.`) : null;
  };
  const go = async () => {
    setTried(true);
    if (shown.some(wrong)) return;
    setBusy(true);
    try { if (await ask.run(Object.fromEntries(shown.map((f) => [f.key, (v[f.key] ?? '').trim()]))) !== false) setOn(false); } catch (e) { failed(e); } finally { setBusy(false); }
  };
  return (
    <Sheet open={on} onClose={() => { if (!busy) setOn(false); }} title={ask.title} footer={(
      <div className="flex gap-3">
        <button type="button" disabled={busy} onClick={() => setOn(false)} className={cn(quietBtn, 'flex-1 px-4')}>{tx('Cancel', 'Annuler')}</button>
        <button type="submit" form={id} disabled={busy} className={cn(blackBtn, 'flex-1 px-4', ask.danger && 'bg-destructive hover:bg-[#a32c11]')}>{busy && <Loader className="text-current" />}{ask.yes}</button>
      </div>
    )}>
      <form id={id} noValidate onSubmit={(e) => { e.preventDefault(); if (!busy) void go(); }} className="space-y-4">
        {ask.body && <div className="text-[15px] leading-6 text-ink-muted">{ask.body}</div>}
        {shown.map((f) => {
          const err = tried ? wrong(f) : null;
          const set = (x: string) => setV((o) => ({ ...o, [f.key]: x }));
          const common = { id: `${id}-${f.key}`, value: v[f.key] ?? '', placeholder: f.placeholder, 'aria-invalid': !!err };
          return (
            <div key={f.key}>
              <label htmlFor={`${id}-${f.key}`} className="mb-1.5 block text-[14px] font-semibold">{f.label}</label>
              {f.kind === 'choice' ? (
                <div role="radiogroup" aria-label={f.label} className="flex flex-wrap gap-2">
                  {f.options?.map((o) => <button key={o.value} type="button" role="radio" aria-checked={v[f.key] === o.value} onClick={() => set(o.value)} className={cn('h-10 rounded-full px-4 text-[14px] font-semibold', v[f.key] === o.value ? 'bg-ink text-white' : 'bg-surface-hover hover:bg-line')}>{o.label}</button>)}
                </div>
              ) : f.kind === 'area' ? <textarea {...common} rows={4} maxLength={f.max} onChange={(e) => set(e.target.value)} className={cn(area, err && 'border-destructive')} />
                : <input {...common} inputMode={f.kind === 'amount' ? 'numeric' : undefined} maxLength={f.kind === 'amount' ? 12 : f.max} onChange={(e) => set(f.kind === 'amount' ? e.target.value.replace(/\D/g, '') : e.target.value)} className={field} />}
              {(err || f.hint) && <p className={cn('mt-1.5 text-[13px] leading-5', err ? 'text-destructive' : 'text-ink-muted')}>{err ?? f.hint}</p>}
            </div>
          );
        })}
      </form>
    </Sheet>
  );
}
