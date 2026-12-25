'use client';

// What a payment came to, on a page of its own: waiting, done, or not done.
import Link from 'next/link';
import type { ReactNode } from 'react';
import { blackBtn, quietBtn } from '@/components/account/ui';
import { Art, type ArtName } from '@/components/brand/Art';
import { Loader } from '@/components/brand/Loader';

type Go = { label: string; href?: string; onClick?: () => void };
export function PaymentState({ art, title, sub, wait, main, other }: { art?: ArtName; title: string; sub?: ReactNode; wait?: boolean; main?: Go; other?: Go }) {
  const btn = (g: Go, c: string) => (g.href ? <Link href={g.href} className={`${c} w-full`}>{g.label}</Link> : <button type="button" onClick={g.onClick} className={`${c} w-full`}>{g.label}</button>);
  return (
    <main className="flex min-h-[78dvh] items-center justify-center bg-white px-5 pb-16 pt-[120px] text-ink">
      <div className="flex w-full max-w-[400px] flex-col items-center text-center" role="status" aria-live="polite">
        {wait ? <Loader size="large" /> : art && <Art name={art} size={128} />}
        <h1 className="mt-6 text-[26px] font-bold leading-tight tracking-[-0.03em]">{title}</h1>
        {sub && <p className="mt-2 text-[16px] leading-6 text-ink-muted">{sub}</p>}
        {(main || other) && <div className="mt-8 w-full space-y-3">{main && btn(main, blackBtn)}{other && btn(other, quietBtn)}</div>}
      </div>
    </main>
  );
}
