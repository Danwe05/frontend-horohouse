'use client';

// The frame of the listing forms (homes and event halls): one question per screen, a progress line
// when adding, tabs when editing.
import Link from 'next/link';
import type { ReactNode, RefObject } from 'react';
import { blackBtn, smallBtn } from '@/components/account/ui';
import { Loader } from '@/components/brand/Loader';
import { useAppText } from '@/lib/app-text';
import { cn } from '@/lib/utils';
import { FORM } from './texts';

// On a phone the tabs scroll sideways: the open one stays in sight
const shown = (el: HTMLButtonElement | null) => { const row = el?.parentElement; if (el && row) row.scrollTo({ left: el.offsetLeft - (row.clientWidth - el.clientWidth) / 2, behavior: 'smooth' }); };

export function WizardFrame({ editing, steps, at, go, scroll, busy, changed, title, intro, why, note, onExit, onNext, onSave, publish, children }: {
  editing: boolean; steps: { id: string; name: string; bad: boolean }[]; at: number; go: (i: number) => void; /** The part that scrolls */ scroll: RefObject<HTMLDivElement | null>;
  /** What is being sent, if anything */ busy: string; changed: boolean; title: string; intro?: string; /** What is missing here */ why: string; note?: ReactNode;
  onExit: () => void; onNext: () => void; onSave: () => void; /** The last button when adding */ publish?: string; children: ReactNode;
}) {
  const { lang } = useAppText();
  const T = FORM[lang];
  const last = at === steps.length - 1;
  return (
    <div className="flex h-dvh flex-col bg-white text-ink">
      <header className="shrink-0 border-b border-line">
        <div className="flex h-[68px] items-center justify-between gap-4 px-5 md:px-8">
          <Link href="/" className="shrink-0"><img src="/logoHoroHouseBleueOrdinateur.png" alt="HoroHouse" className="h-9 w-auto" /></Link>
          <button type="button" onClick={onExit} disabled={!!busy} className={smallBtn}>{editing ? T.leave : T.exit}</button>
        </div>
        {editing && <nav className="scrollbar-hide relative flex gap-6 overflow-x-auto px-5 md:justify-center md:px-8">{steps.map((s, i) => <button key={s.id} type="button" aria-current={i === at} ref={i === at ? shown : undefined} onClick={() => go(i)} className={cn('shrink-0 border-b-2 pb-3 pt-1 text-[15px] font-semibold', i === at ? 'border-ink' : 'border-transparent text-ink-muted hover:text-ink', s.bad && 'text-destructive')}>{s.name}</button>)}</nav>}
      </header>

      <div ref={scroll} className="min-h-0 flex-1 overflow-y-auto">
        <main className="mx-auto w-full max-w-[720px] px-5 pb-16 pt-8 md:pt-14">
          {note}
          <h1 className="text-[30px] font-bold leading-tight tracking-[-0.03em] md:text-[38px]">{title}</h1>
          {intro && <p className="mt-2 text-[16px] leading-6 text-ink-muted">{intro}</p>}
          <fieldset disabled={!!busy} className="mt-8 min-w-0">{children}</fieldset>
        </main>
      </div>

      <footer className="shrink-0 border-t border-line pb-[env(safe-area-inset-bottom)]">
        {!editing && <div className="-mt-px h-[3px] bg-line"><div className="h-full bg-ink transition-[width] duration-300" style={{ width: `${((at + 1) / steps.length) * 100}%` }} /></div>}
        <div className="mx-auto flex h-[80px] max-w-[1120px] items-center justify-between gap-4 px-5 md:px-8">
          {at > 0 ? <button type="button" disabled={!!busy} onClick={() => go(at - 1)} className="text-[16px] font-semibold underline underline-offset-4 disabled:opacity-40">{T.back}</button> : <span />}
          <div className="flex min-w-0 items-center gap-4">
            {why && <p role="alert" className="min-w-0 text-right text-[14px] leading-5 text-destructive">{why}</p>}
            {editing || last ? <button type="button" disabled={!!busy || (editing && !changed)} onClick={onSave} className={blackBtn}>{busy ? <><Loader className="text-white" />{busy}</> : editing ? T.save : publish ?? T.publish}</button> : <button type="button" onClick={onNext} className={blackBtn}>{T.next}</button>}
          </div>
        </div>
      </footer>
    </div>
  );
}
