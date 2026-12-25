'use client';

import type { ReactNode } from 'react';
import { AlertCircle, Star, X } from '@/components/icons';
import { useRouter } from 'next/navigation';
import type { ArtName } from '@/components/brand/Art';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAppText } from '@/lib/app-text';
import { sized } from '@/lib/img';
import { capital, placeLine } from '@/lib/listing-details';
import { cn } from '@/lib/utils';

export const pill = 'shrink-0 rounded-xl bg-surface-hover px-4 py-2 text-[14px] font-semibold text-ink transition-colors hover:bg-line';
export const area = 'mt-4 w-full resize-none rounded-2xl border border-field p-4 text-[16px] leading-6 text-ink outline-none placeholder:text-ink-faint focus:border-ink focus:ring-1 focus:ring-ink';

/** Title with a cross at the right; two columns on computers, one with a fixed footer on phones */
export function ReserveFrame({ title, sub, property, aside, footer, children }: { title: string; sub?: string; property: any; aside: ReactNode; footer: ReactNode; children: ReactNode }) {
  const { t } = useAppText();
  const { language } = useLanguage();
  const router = useRouter();
  return (
    <main className="mx-auto min-h-screen max-w-[1080px] bg-white px-5 pb-48 pt-5 text-ink md:px-8 md:pt-[116px] lg:pb-20">
      <div className="mb-6 flex items-start justify-between gap-4 md:mb-9">
        <div>
          <h1 className="text-[28px] font-bold leading-tight tracking-[-0.03em] md:text-[34px]">{title}</h1>
          {sub && <p className="mt-2 text-[15px] leading-6 text-ink-muted">{sub}</p>}
        </div>
        <button type="button" aria-label={t('reserve.close')} onClick={() => router.push(`/${language}/properties/${property._id}`)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-hover transition-colors hover:bg-line"><X className="h-5 w-5" /></button>
      </div>
      <div className="grid grid-cols-1 items-start gap-x-16 lg:grid-cols-[minmax(0,1fr)_420px]">
        <div className="lg:sticky lg:top-[108px] lg:order-2">{aside}</div>
        <div className="min-w-0 lg:order-1">
          {children}
          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 lg:static lg:border-0 lg:px-0 lg:pt-8">{footer}</div>
        </div>
      </div>
    </main>
  );
}

export function PlaceHead({ property: p }: { property: any }) {
  const { locale } = useAppText();
  const photo = (p.images ?? []).find((i: any) => i.isMain)?.url ?? p.images?.[0]?.url;
  return (
    <div className="flex items-center gap-4 p-5">
      <span className="flex h-[92px] w-[92px] shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-surface-alt">{photo ? <img src={sized(photo, 240)} alt="" className="h-full w-full object-cover" /> : <ArtIcon name="house" size={60} className="text-ink-faint" />}</span>
      <div className="min-w-0">
        <p className="line-clamp-2 text-[17px] font-semibold leading-snug">{capital(p.title)}</p>
        <p className="mt-1 truncate text-[14px] text-ink-muted">{placeLine(p)}</p>
        {Number(p.reviewCount) > 0 && Number(p.averageRating) > 0 && <p className="mt-1 flex items-center gap-1 text-[14px]"><Star className="h-3.5 w-3.5 fill-[#FFC107] text-[#FFC107]" />{Number(p.averageRating).toLocaleString(locale, { maximumFractionDigits: 2 })} ({p.reviewCount})</p>}
      </div>
    </div>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-line overflow-hidden rounded-[24px] border border-line-strong">{children}</div>;
}

export function Row({ label, children, action, bad }: { label: string; children: ReactNode; action?: ReactNode; bad?: string | null }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-4">
      <div className="min-w-0">
        <p className="text-[15px] font-semibold">{label}</p>
        <div className="mt-0.5 text-[15px] leading-6 text-ink-muted">{children}</div>
        {bad && <p role="alert" className="mt-1 text-[14px] text-destructive">{bad}</p>}
      </div>
      {action}
    </div>
  );
}

export function Block({ title, sub, children }: { title?: string; sub?: string; children: ReactNode }) {
  return (
    <section className="border-b border-line py-8 last:border-0 lg:first:pt-0">
      {title && <h2 className="text-[21px] font-bold tracking-[-0.02em]">{title}</h2>}
      {sub && <p className="mt-1.5 text-[15px] leading-6 text-ink-muted">{sub}</p>}
      {children}
    </section>
  );
}

export function ArtRow({ art, title, body, action, size = 48 }: { art: ArtName; title: string; body?: string; action?: ReactNode; size?: number }) {
  return (
    <div className="flex items-center gap-4 py-3">
      <ArtIcon name={art} size={size} />
      <div className="min-w-0 flex-1"><p className="text-[16px] font-semibold">{title}</p>{body && <p className="mt-0.5 text-[14px] leading-5 text-ink-muted">{body}</p>}</div>
      {action}
    </div>
  );
}

export function Banner({ art, children, action }: { art: ArtName; children: ReactNode; action?: ReactNode }) {
  return <div className="mt-4 flex items-center gap-4 rounded-[20px] bg-surface-alt px-5 py-4 text-[15px] leading-6"><ArtIcon name={art} size={40} /><div className="flex-1">{children}</div>{action}</div>;
}

export function Notice({ children, className }: { children: ReactNode; className?: string }) {
  return <div role="alert" className={cn('flex items-start gap-3 rounded-[18px] bg-[#FFF4F2] px-4 py-3.5 text-[14px] leading-5 text-[#B42318]', className)}><AlertCircle className="mt-px h-[18px] w-[18px] shrink-0" /><div>{children}</div></div>;
}

export function PriceRow({ label, value, good, total }: { label: ReactNode; value: ReactNode; good?: boolean; total?: boolean }) {
  return <div className={cn('flex justify-between gap-4 text-[15px]', good && 'text-[#008A05]', total && 'border-t border-line pt-4 text-[17px] font-bold')}><span>{label}</span><span className="shrink-0">{value}</span></div>;
}
