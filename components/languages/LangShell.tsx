'use client';

// The frame of the language pages: a way back, the title, and the log-in card when nobody is signed in
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeft } from '@/components/icons';
import { Empty, LoginFirst, Page, Skeleton, useSignedIn } from '@/components/account/ui';
import { useAppText } from '@/lib/app-text';
import { cn } from '@/lib/utils';
import { langText } from './langText';

export function LangShell({ title, sub, back, right, narrow, children }: { title?: string; sub?: ReactNode; back?: string; right?: ReactNode; narrow?: boolean; children: ReactNode }) {
  const { lang } = useAppText();
  const L = langText(lang);
  const { ready, user } = useSignedIn();
  return (
    <Page className={cn(narrow && 'max-w-[800px]')}>
      {back && <Link href={back} aria-label={L.back} className="mb-5 flex h-10 w-10 items-center justify-center rounded-full bg-surface-hover transition-colors hover:bg-line"><ArrowLeft className="h-5 w-5" /></Link>}
      {(title || right) && (
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            {title && <h1 className="text-[30px] font-bold leading-tight tracking-[-0.03em] md:text-[38px]">{title}</h1>}
            {sub && <p className="mt-1.5 text-[16px] text-ink-muted">{sub}</p>}
          </div>
          {right}
        </div>
      )}
      {!ready ? <Skeleton rows={3} height={110} /> : !user ? <LoginFirst art="globe" title={L.signIn} /> : children}
    </Page>
  );
}

export function LangFailed({ onRetry }: { onRetry: () => void }) {
  const { lang } = useAppText();
  const L = langText(lang);
  return <Empty art="wifi" title={L.failed} action={L.retry} onClick={onRetry} />;
}

export function Bar({ value, className }: { value: number; className?: string }) {
  return <span className={cn('block h-2 overflow-hidden rounded-full bg-line', className)}><span className="block h-full rounded-full bg-ink transition-[width]" style={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }} /></span>;
}
