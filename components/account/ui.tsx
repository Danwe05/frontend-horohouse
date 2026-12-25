'use client';

// Pieces shared by the account, trips and wishlist pages.
import { Loader } from '@/components/brand/Loader';
import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight } from '@/components/icons';
import { Art, type ArtName } from '@/components/brand/Art';
import { ArtIcon, type IconName } from '@/components/brand/ArtIcon';
import { Sheet } from '@/components/brand/Sheet';
import { useAuth } from '@/contexts/AuthContext';
import { useAppText } from '@/lib/app-text';
import { cn } from '@/lib/utils';

export const smallBtn = 'inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-surface-hover px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-line disabled:pointer-events-none disabled:opacity-50';
export const blackBtn = 'inline-flex h-12 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-ink px-6 text-[15px] font-semibold text-white transition-[background-color,transform] hover:bg-black active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40';
export const quietBtn = 'inline-flex h-12 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-surface-hover px-6 text-[15px] font-semibold text-ink transition-colors hover:bg-line disabled:pointer-events-none disabled:opacity-50';
export const field = 'h-[52px] w-full rounded-2xl border border-field bg-white px-4 text-[16px] text-ink outline-none placeholder:text-ink-faint focus:border-ink focus:ring-1 focus:ring-ink aria-[invalid=true]:border-destructive';

/** Page width and space under the site's bar */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <main className={cn('mx-auto min-h-screen w-full max-w-[1120px] bg-white px-5 pb-28 pt-[104px] text-ink md:px-8 md:pt-[124px]', className)}>{children}</main>;
}

/** White card with rows separated by a thin line */
export function List({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn('mt-8 first:mt-0', className)}>
      {title && <h2 className="mb-3 text-[18px] font-bold tracking-[-0.01em]">{title}</h2>}
      <div className="divide-y divide-line rounded-[24px] border border-line">{children}</div>
    </section>
  );
}

const rowBox = 'flex w-full items-center gap-4 px-5 py-4 text-left first:rounded-t-[23px] last:rounded-b-[23px]';

export function Item({ art, title, sub, children, bad }: { art?: IconName; title: ReactNode; sub?: ReactNode; children?: ReactNode; bad?: boolean }) {
  return (
    <div className={cn(rowBox, 'max-sm:flex-wrap')}>
      {art && <ArtIcon name={art} size={40} />}
      <div className="min-w-[150px] flex-1">
        <p className="text-[16px] font-semibold">{title}</p>
        {sub && <div className={cn('mt-0.5 text-[14px] leading-5', bad ? 'text-destructive' : 'text-ink-muted')}>{sub}</div>}
      </div>
      {children}
    </div>
  );
}

export function LinkItem({ art, title, sub, value, href, onClick }: { art?: IconName; title: string; sub?: string; value?: string; href?: string; onClick?: () => void }) {
  const inside = (
    <>
      {art && <ArtIcon name={art} size={40} />}
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold">{title}</span>
        {sub && <span className="mt-0.5 block text-[14px] leading-5 text-ink-muted">{sub}</span>}
      </span>
      {value && <span className="max-w-[40%] truncate text-[14px] text-ink-muted">{value}</span>}
      <ChevronRight className="h-5 w-5 shrink-0 text-ink-faint" />
    </>
  );
  const cls = cn(rowBox, 'transition-colors hover:bg-surface-alt');
  return href ? <Link href={href} className={cls}>{inside}</Link> : <button type="button" onClick={onClick} className={cls}>{inside}</button>;
}

export function Toggle({ on, onChange, disabled, label }: { on: boolean; onChange: (v: boolean) => void; disabled?: boolean; label: string }) {
  return (
    <button
      type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
      className={cn('relative h-8 w-[52px] shrink-0 rounded-full transition-colors disabled:opacity-40', on ? 'bg-ink' : 'bg-line-strong')}
    >
      <span className={cn('absolute left-1 top-1 h-6 w-6 rounded-full bg-white shadow-soft transition-transform', on && 'translate-x-5')} />
    </button>
  );
}

/** Asks before something that matters; stays open and shows the error if it fails */
export function Confirm({ open, onClose, title, body, yes, no, danger, onYes }: {
  open: boolean; onClose: () => void; title: string; body?: ReactNode; yes: string; no?: string; danger?: boolean; onYes: () => Promise<unknown> | unknown;
}) {
  const { t } = useAppText();
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { await onYes(); } finally { setBusy(false); }
  };
  return (
    <Sheet
      open={open} onClose={() => { if (!busy) onClose(); }} title={title.replace(/ ([?!:])/g, '\u00a0$1')}
      footer={(
        <div className="flex gap-3">
          <button type="button" onClick={onClose} disabled={busy} className={cn(quietBtn, 'flex-1')}>{no ?? t('common.cancel')}</button>
          <button type="button" onClick={() => void go()} disabled={busy} className={cn(blackBtn, 'flex-1', danger && 'bg-destructive hover:bg-[#a32c11]')}>{busy && <Loader className="text-current" />}{yes}</button>
        </div>
      )}
    >
      {body && <div className="text-[15px] leading-6 text-ink-muted">{body}</div>}
    </Sheet>
  );
}

/** A picture, two lines and a button: nothing here yet, not signed in, or it didn't load */
export function Empty({ art, title, sub, action, href, onClick }: { art: ArtName; title: string; sub?: string; action?: string; href?: string; onClick?: () => void }) {
  return (
    <div className="mx-auto flex max-w-[420px] flex-col items-center py-10 text-center md:py-16">
      <Art name={art} size={140} priority />
      <h2 className="mt-5 text-[22px] font-bold leading-tight tracking-[-0.02em]">{title}</h2>
      {sub && <p className="mt-2 text-[15px] leading-6 text-ink-muted">{sub}</p>}
      {action && (href ? <Link href={href} className={cn(blackBtn, 'mt-6')}>{action}</Link> : <button type="button" onClick={onClick} className={cn(blackBtn, 'mt-6')}>{action}</button>)}
    </div>
  );
}

export function LoginFirst({ art, title, sub }: { art: ArtName; title: string; sub?: string }) {
  const { t } = useAppText();
  const path = usePathname() ?? '/';
  const lang = path.split('/')[1] || 'en';
  return <Empty art={art} title={title} sub={sub} action={t('trips.login')} href={`/${lang}/auth/login?redirect=${encodeURIComponent(path)}`} />;
}

export function Skeleton({ rows = 4, height = 72 }: { rows?: number; height?: number }) {
  return <div className="space-y-3" aria-hidden>{Array.from({ length: rows }, (_, i) => <div key={i} className="animate-pulse rounded-[24px] bg-line/70" style={{ height }} />)}</div>;
}

/** true once we know who is signed in */
export function useSignedIn(): { ready: boolean; user: any } {
  const { user, isLoading } = useAuth() as any;
  return { ready: !isLoading, user };
}
