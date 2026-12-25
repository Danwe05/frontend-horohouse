'use client';

// Terms, privacy, cookies, account deletion: one plain reading layout for all of them.
import type { ReactNode } from 'react';
import Link from 'next/link';
import { Page } from '@/components/account/ui';
import type { ArtName } from '@/components/brand/Art';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { useAppText } from '@/lib/app-text';

export type Part = { title: string; body: ReactNode; id?: string };

export const linkCls = 'font-semibold text-ink underline underline-offset-4';

export function TextPage({ art, title, intro, updated, parts, children }: { art: ArtName; title: string; intro?: string; /** 2026-11-09 */ updated?: string; parts: Part[]; children?: ReactNode }) {
  const { t, locale } = useAppText();
  return (
    <Page className="max-w-[760px]">
      <ArtIcon name={art} size={72} />
      <h1 className="mt-5 text-[32px] font-bold leading-tight tracking-[-0.03em] md:text-[42px]">{title}</h1>
      {intro && <p className="mt-3 text-[17px] leading-7 text-ink-muted">{intro}</p>}
      {updated && <p className="mt-3 text-[14px] text-ink-muted">{t('legal.last_updated_on', { date: new Date(updated).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) })}</p>}
      <div className="mt-8 divide-y divide-line border-t border-line">
        {parts.map((p) => (
          <section key={p.title} id={p.id} className="scroll-mt-28 py-7">
            <h2 className="text-[20px] font-bold tracking-[-0.02em]">{p.title}</h2>
            <div className="mt-2.5 space-y-3 text-[16px] leading-7 text-ink-muted">{typeof p.body === 'string' ? <p>{p.body}</p> : p.body}</div>
          </section>
        ))}
      </div>
      {children}
    </Page>
  );
}

/** The other pages of the same kind, at the end */
export function OtherPages({ not }: { not: string }) {
  const { t, lang } = useAppText();
  const all: [string, string][] = [['terms', t('legal.terms_title')], ['privacy', t('legal.privacy_title')], ['cookies', 'Cookies'], ['fees', t('legal.fees_page_title')]];
  return (
    <nav className="mt-4 flex flex-wrap gap-2 border-t border-line pt-7">
      {all.filter(([k]) => k !== not).map(([k, label]) => <Link key={k} href={`/${lang}/${k}`} className="rounded-full bg-surface-hover px-4 py-2.5 text-[14px] font-semibold transition-colors hover:bg-line">{label}</Link>)}
    </nav>
  );
}
