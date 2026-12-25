'use client';

// Building blocks of the listing page, sized like the app's listing screen.
import { useState, type ReactNode } from 'react';
import { Check, ChevronRight } from '@/components/icons';
import { Art, type ArtName } from '@/components/brand/Art';
import { Sheet } from '@/components/brand/Sheet';
import { sized } from '@/lib/img';
import type { Line } from '@/lib/listing-details';
import { cn } from '@/lib/utils';

export function Section({ title, art, id, children, className }: { title?: string; art?: ArtName; id?: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={cn('scroll-mt-28 border-b border-line py-8 md:py-10', className)}>
      {title && (
        <div className="mb-5 flex items-center gap-3">
          {art && <Art name={art} size={38} />}
          <h2 className="text-[22px] font-bold tracking-[-0.02em] text-ink">{title}</h2>
        </div>
      )}
      {children}
    </section>
  );
}

export function Feature({ art, title, sub }: { art: ArtName; title: string; sub?: string }) {
  return (
    <div className="flex items-center gap-4">
      <Art name={art} size={46} />
      <div>
        <p className="text-[16px] font-semibold text-ink">{title}</p>
        {sub && <p className="mt-0.5 text-[14px] leading-5 text-ink-muted">{sub}</p>}
      </div>
    </div>
  );
}

/** Line icon on a soft tile, with its text */
export function IconLine({ line, plain = false }: { line: Line; plain?: boolean }) {
  const Icon = line.icon;
  return (
    <div className="flex items-center gap-4">
      {plain
        ? <Icon className={cn('h-6 w-6 shrink-0', line.off ? 'text-ink-faint' : 'text-ink')} strokeWidth={1.6} aria-hidden />
        : <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface-alt"><Icon className="h-[22px] w-[22px] text-ink" strokeWidth={1.6} aria-hidden /></span>}
      <div className="min-w-0">
        <p className={cn('text-[16px] leading-snug', line.off ? 'text-ink-muted' : 'text-ink')}>{line.text}</p>
        {line.sub && <p className="mt-0.5 text-[14px] text-ink-muted">{line.sub}</p>}
      </div>
    </div>
  );
}

export function ShowAll({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="mt-7 flex h-[52px] w-full items-center justify-center rounded-2xl bg-surface-hover px-7 text-[16px] font-semibold text-ink transition-colors hover:bg-line sm:w-auto">
      {children}
    </button>
  );
}

/** The first few lines, the rest in a sheet */
export function LineList({ lines, more, title, first = 6 }: { lines: Line[]; more: string; title: string; first?: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
        {lines.slice(0, first).map((l) => <IconLine key={l.text} line={l} />)}
      </div>
      {lines.length > first && <ShowAll onClick={() => setOpen(true)}>{more}</ShowAll>}
      <Sheet open={open} onClose={() => setOpen(false)} title={title}>
        <PlainLines lines={lines} />
      </Sheet>
    </>
  );
}

export function PlainLines({ lines }: { lines: Line[] }) {
  return <div className="divide-y divide-line">{lines.map((l) => <div key={l.text} className="py-4"><IconLine line={l} plain /></div>)}</div>;
}

export function Facts({ items }: { items: ([string, ReactNode] | null | false | undefined)[] }) {
  const shown = items.filter(Boolean) as [string, ReactNode][];
  if (!shown.length) return null;
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
      {shown.map(([k, v]) => (
        <div key={k}>
          <dt className="text-[14px] text-ink-muted">{k}</dt>
          <dd className="mt-1 text-[16px] font-semibold text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Long text cut after a few lines, whole in a sheet */
export function LongText({ text, title, more, cut = 280 }: { text: string; title: string; more: string; cut?: number }) {
  const [open, setOpen] = useState(false);
  const long = text.length > cut || text.split('\n').length > 5;
  return (
    <>
      <p className={cn('whitespace-pre-line text-[16px] leading-[1.65] text-ink', long && 'line-clamp-5')}>{text}</p>
      {long && (
        <button type="button" onClick={() => setOpen(true)} className="mt-3 flex items-center gap-1 text-[16px] font-semibold text-ink underline underline-offset-4">
          {more}<ChevronRight className="h-4 w-4" />
        </button>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title={title}>
        <p className="whitespace-pre-line text-[16px] leading-[1.65] text-ink">{text}</p>
      </Sheet>
    </>
  );
}

export function Person({ name, photo, size = 56, verified }: { name: string; photo?: string; size?: number; verified?: boolean }) {
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      {photo
        ? <img src={sized(photo, size * 2)} alt="" width={size} height={size} loading="lazy" className="h-full w-full rounded-full bg-surface-alt object-cover" />
        : <span className="flex h-full w-full items-center justify-center rounded-full bg-ink font-semibold text-white" style={{ fontSize: size * 0.38 }}>{(name || '?').charAt(0).toUpperCase()}</span>}
      {verified && <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-ink"><Check className="h-3 w-3 text-white" strokeWidth={3} /></span>}
    </span>
  );
}

export function Laurel({ size, flip }: { size: number; flip?: boolean }) {
  return <Art name="laurel" size={size} className={flip ? '-scale-x-100' : undefined} />;
}
