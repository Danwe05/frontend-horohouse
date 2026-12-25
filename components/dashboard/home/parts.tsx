'use client';

// Pieces of the dashboard homes: greeting, things to do, number tiles, person cards.
import { Loader } from '@/components/brand/Loader';
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight } from '@/components/icons';
import { toast } from 'sonner';
import { Art, type ArtName } from '@/components/brand/Art';
import { ArtIcon, type IconName } from '@/components/brand/ArtIcon';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { sized } from '@/lib/img';
import { errorMessage } from '@/lib/stay';
import { cn } from '@/lib/utils';

/** The minute, so "today" and time left stay right while the page is open. Null on the server. */
export function useNow(): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const i = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(i); }, []);
  return now;
}

const SKY = {
  day: { art: 'sun' as const, box: 'bg-[linear-gradient(120deg,#F3F3F1,#FAFAF9)] text-ink', sub: 'text-ink-muted' },
  evening: { art: 'sunset' as const, box: 'bg-[linear-gradient(120deg,#F9EBE1,#FCF6F1)] text-ink', sub: 'text-[#6B4F42]' },
  night: { art: 'moon' as const, box: 'bg-[linear-gradient(120deg,#2B2B2E,#1C1C1E)] text-white', sub: 'text-white/70' },
};

export function Greeting({ name, now, sub, fresh }: { name: string; now: number | null; sub?: string | null; fresh?: boolean }) {
  const { t, locale } = useAppText();
  const hour = now ? new Date(now).getHours() : 12;
  const sky = SKY[hour >= 6 && hour < 17 ? 'day' : hour >= 17 && hour < 19 ? 'evening' : 'night'];
  const first = name.trim().split(/\s+/)[0];
  const hello = !first ? t('host_dashboard.title')
    : fresh ? t('today.welcome_new', { name: first })
      : hour >= 5 && hour < 12 ? t('today.good_morning', { name: first }) : hour >= 12 && hour < 18 ? t('today.good_afternoon', { name: first }) : t('today.good_evening', { name: first });
  if (!now) return <div className="h-[168px] rounded-[28px] bg-surface-alt" />;
  return (
    <section className={cn('flex min-h-[168px] items-center justify-between gap-4 overflow-hidden rounded-[28px] py-5 pl-6 pr-4 md:pl-10 md:pr-10', sky.box)}>
      <div className="min-w-0">
        <p className={cn('text-[14px] font-medium first-letter:uppercase', sky.sub)}>{new Date(now).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1 className="mt-1 text-[26px] font-bold leading-tight tracking-[-0.03em] md:text-[36px]">{hello}</h1>
        {sub && <p className={cn('mt-1.5 text-[15px] leading-6 md:text-[16px]', sky.sub)}>{sub}</p>}
      </div>
      <ArtIcon name={sky.art} size={136} className="opacity-80 max-sm:hidden" />
    </section>
  );
}

export function Section({ title, link, href, children, className }: { title: string; link?: string; href?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn('mt-10', className)}>
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="text-[21px] font-bold tracking-[-0.02em]">{title}</h2>
        {link && href && <Link href={href} className="shrink-0 text-[14px] font-semibold underline underline-offset-4 hover:text-ink-muted">{link}</Link>}
      </div>
      {children}
    </section>
  );
}

/** Something waiting for an answer */
export function Todo({ art, title, sub, href, urgent }: { art: IconName; title: string; sub?: string | null; href: string; urgent?: boolean }) {
  return (
    <Link href={href} className="flex items-center gap-4 rounded-[22px] border border-line bg-white p-4 transition-shadow hover:shadow-card">
      <ArtIcon name={art} size={48} />
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold">{title}</span>
        {sub && <span className={cn('mt-0.5 block text-[14px]', urgent ? 'font-medium text-[#B25E02]' : 'text-ink-muted')}>{sub}</span>}
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-ink-faint" />
    </Link>
  );
}
export const Todos = ({ children }: { children: ReactNode }) => <div className="mt-4 grid grid-cols-1 gap-3 empty:hidden md:grid-cols-2 xl:grid-cols-3">{children}</div>;

export function Tile({ art, label, value, href, alert }: { art: IconName; label: string; value: string; href?: string; alert?: boolean }) {
  const inside = (
    <>
      <span className="flex items-start justify-between"><ArtIcon name={art} size={44} />{alert && <span className="h-2.5 w-2.5 rounded-full bg-destructive" />}</span>
      <span className="mt-4 block truncate text-[clamp(17px,4.9vw,22px)] font-bold leading-tight tracking-[-0.02em]" title={value}>{value}</span>
      <span className="mt-1 block text-[14px] leading-5 text-ink-muted">{label}</span>
    </>
  );
  const cls = cn('block min-w-0 rounded-[22px] p-4 md:p-5', alert ? 'bg-[#FDF0EE]' : 'bg-surface-alt', href && 'transition-colors hover:bg-surface-hover');
  return href ? <Link href={href} className={cls}>{inside}</Link> : <div className={cls}>{inside}</div>;
}

/** A small sentence with a picture, where a list would be */
export function Quiet({ art, text, children }: { art: ArtName; text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-[24px] border border-line px-6 py-9 text-center">
      <Art name={art} size={84} />
      <p className="mt-3 max-w-[360px] text-[15px] leading-6 text-ink-muted">{text}</p>
      {children}
    </div>
  );
}

export function Face({ name, photo, size = 48 }: { name: string; photo?: string | null; size?: number }) {
  const letters = name.trim().split(/\s+/).slice(0, 2).map((s) => s[0]?.toUpperCase()).join('') || '?';
  return photo
    ? <img src={sized(photo, size * 2)} alt="" style={{ width: size, height: size }} className="shrink-0 rounded-full object-cover" />
    : <span style={{ width: size, height: size, fontSize: size * 0.34 }} className="flex shrink-0 items-center justify-center rounded-full bg-surface-hover font-bold text-ink">{letters}</span>;
}

/** Accounts made with Google can carry a placeholder instead of a number */
export const phoneOf = (p?: string | null) => (p && /^\+?\d{8,15}$/.test(p.replace(/[\s-]/g, '')) ? p.replace(/[\s-]/g, '') : undefined);

export function PersonCard({ when, tone, name, photo, title, line, extra, extraTone, href, personId, listingId, phone, actions }: {
  when: string; tone?: 'good' | 'wait'; name: string; photo?: string | null; title: string; line?: string; extra?: string; extraTone?: 'good' | 'wait';
  href: string; personId?: string; listingId?: string; phone?: string; actions?: ReactNode;
}) {
  const { t } = useAppText();
  const color = (x?: string) => (x === 'good' ? 'text-[#0B7A37]' : x === 'wait' ? 'text-[#B25E02]' : 'text-ink');
  return (
    <article className="overflow-hidden rounded-[24px] border border-line bg-white">
      <Link href={href} className="flex items-start gap-4 p-5 transition-colors hover:bg-surface-alt">
        <span className="min-w-0 flex-1">
          <span className={cn('block text-[14px] font-semibold', color(tone))}>{when}</span>
          <span className="mt-1 block truncate text-[18px] font-bold tracking-[-0.01em]">{name}</span>
          <span className="mt-0.5 block truncate text-[14px] text-ink-muted">{title}</span>
          {line && <span className="block truncate text-[14px] text-ink-muted">{line}</span>}
          {extra && <span className={cn('mt-1 block text-[14px] font-semibold', color(extraTone))}>{extra}</span>}
        </span>
        <Face name={name} photo={photo} />
      </Link>
      {actions && <div className="flex flex-wrap gap-2 px-5 pb-5">{actions}</div>}
      {(personId || phone) && (
        <div className="flex divide-x divide-line border-t border-line text-[14px] font-semibold">
          {personId && <MessageButton to={personId} listing={listingId} className="flex-1 py-3 hover:bg-surface-alt">{t('today.message')}</MessageButton>}
          {phone && <a href={`tel:${phone}`} className="flex-1 py-3 text-center hover:bg-surface-alt">{t('today.call')}</a>}
        </div>
      )}
    </article>
  );
}

/** Opens the conversation with someone, about a listing */
export function MessageButton({ to, listing, children, className }: { to: string; listing?: string; children: ReactNode; className?: string }) {
  const { t } = useAppText();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const open = async () => {
    setBusy(true);
    try {
      const r: any = await apiClient.createConversation({ participantId: to, ...(listing ? { propertyId: listing } : {}) });
      const id = r?._id ?? r?.data?._id ?? r?.conversation?._id;
      router.push(id ? `/dashboard/message?conversation=${id}` : '/dashboard/message');
    } catch (e) { toast.error(errorMessage(e, t('viewings.action_failed'))); setBusy(false); }
  };
  return <button type="button" disabled={busy} onClick={() => void open()} className={cn('inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60', className)}>{busy && <Loader className="text-current" />}{children}</button>;
}
