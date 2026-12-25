'use client';

// The exercise types, for the web: choose, tiles, type, listen, speak and match pairs.
import React, { useEffect, useMemo, useState } from 'react';
import { Mic, Volume2 } from '@/components/icons';
import { canListen, listen, speak, type Exercise, type Lang } from '@/lib/languages';
import { cn } from '@/lib/utils';
import type { LT } from './langText';

export type Result = 'correct' | 'typo' | 'wrong' | null;

export function Prompt({ ex, target }: { ex: Exercise; target?: Lang }) {
  if (ex.type === 'listen' || ex.type === 'match') return null;
  const inTarget = (ex.promptLang ?? target) === target;
  return (
    <div className="flex items-start gap-3 mb-6">
      {inTarget && <button aria-label="Play" onClick={() => speak(ex.prompt, target)} className="w-11 h-11 rounded-2xl bg-ink text-white flex items-center justify-center shrink-0"><Volume2 className="w-5 h-5" /></button>}
      <div>
        <p className="text-[22px] font-medium leading-snug">{ex.prompt}</p>
        {ex.promptRomanization && <p className="text-[14px] text-ink-muted">{ex.promptRomanization}</p>}
      </div>
    </div>
  );
}

export function Choice({ ex, value, onChange, disabled, result }: { ex: Exercise; value: string; onChange: (v: string) => void; disabled: boolean; result: Result }) {
  return (
    <div className="grid gap-3">
      {ex.options.map((o, i) => (
        <button key={i} disabled={disabled} onClick={() => onChange(o)}
          className={cn('text-left rounded-2xl border-2 px-5 py-4 text-[17px] font-medium transition-colors',
            value === o ? (result === 'wrong' ? 'border-destructive bg-red-50' : result ? 'border-green-500 bg-green-50' : 'border-ink bg-surface-hover') : 'border-line hover:bg-surface-alt')}>
          {o}{ex.optionsRomanization?.[i] ? <span className="block text-[13px] text-ink-muted">{ex.optionsRomanization[i]}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Tiles({ ex, onChange, disabled, L }: { ex: Exercise; onChange: (v: string) => void; disabled: boolean; L: LT }) {
  const [picked, setPicked] = useState<number[]>([]);
  useEffect(() => { setPicked([]); }, [ex]);
  useEffect(() => { onChange(picked.map((i) => ex.options[i]).join(' ')); }, [picked]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div>
      <div className="min-h-[64px] border-b-2 border-line flex flex-wrap gap-2 pb-3 mb-5">
        {!picked.length && <span className="text-[14px] text-ink-faint self-center">{L.tapWords}</span>}
        {picked.map((i) => <button key={i} disabled={disabled} onClick={() => setPicked(picked.filter((x) => x !== i))} className="px-4 py-2 rounded-2xl border-2 border-line text-[16px] font-medium">{ex.options[i]}</button>)}
      </div>
      <div className="flex flex-wrap gap-2 justify-center">
        {ex.options.map((o, i) => (
          <button key={i} disabled={disabled || picked.includes(i)} onClick={() => setPicked([...picked, i])}
            className={cn('px-4 py-2 rounded-2xl border-2 text-[16px] font-medium', picked.includes(i) ? 'border-line text-transparent bg-surface-hover' : 'border-line hover:bg-surface-alt')}>{o}</button>
        ))}
      </div>
    </div>
  );
}

export function TypeIn({ value, onChange, disabled, onEnter, L }: { value: string; onChange: (v: string) => void; disabled: boolean; onEnter: () => void; L: LT }) {
  return (
    <textarea autoFocus value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} rows={3} placeholder={L.typeHere}
      onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onEnter(); } }}
      className="w-full rounded-2xl border-2 border-line bg-surface-alt p-4 text-[17px] focus:outline-none focus:border-ink" />
  );
}

export function Listen({ ex, target, children }: { ex: Exercise; target?: Lang; children: React.ReactNode }) {
  const lang = target ?? ex.promptLang;
  useEffect(() => { const h = setTimeout(() => speak(ex.prompt, lang), 350); return () => clearTimeout(h); }, [ex, lang]);
  return (
    <div>
      <div className="flex items-center justify-center gap-4 mb-6">
        <button aria-label="Play" onClick={() => speak(ex.prompt, lang)} className="w-24 h-24 rounded-[28px] bg-ink text-white flex items-center justify-center"><Volume2 className="w-10 h-10" /></button>
        <button aria-label="Play slowly" onClick={() => speak(ex.prompt, lang, true)} className="w-16 h-16 rounded-2xl bg-surface-hover text-[26px]">🐢</button>
      </div>
      {children}
    </div>
  );
}

export function Speak({ ex, target, onChange, onSkip, disabled, L }: { ex: Exercise; target?: Lang; onChange: (v: string) => void; onSkip: () => void; disabled: boolean; L: LT }) {
  const [on, setOn] = useState(false);
  const [heard, setHeard] = useState<string[]>([]);
  const able = useMemo(() => canListen(), []);
  useEffect(() => { setHeard([]); }, [ex]);
  const start = () => {
    if (!target) return;
    setOn(true);
    listen(target, (g) => { setHeard(g); onChange(g.join('\n')); }, () => setOn(false));
  };
  return (
    <div className="text-center">
      {able && (
        <button disabled={disabled || on} onClick={start} className={cn('w-full h-20 rounded-2xl border-2 flex items-center justify-center gap-3 text-[17px] font-semibold', on ? 'border-ink bg-surface-hover text-ink' : 'border-line hover:bg-surface-alt')}>
          <Mic className="w-6 h-6" />{on ? L.listening : L.speakNow}
        </button>
      )}
      {!!heard.length && <p className="text-[14px] text-ink-muted mt-3">{L.heard} {heard[0]}</p>}
      {!disabled && <button onClick={onSkip} className="mt-4 text-[14px] font-semibold text-ink-muted underline">{L.skip}</button>}
    </div>
  );
}

export function Match({ ex, onSolved, disabled }: { ex: Exercise; onSolved: (wrongTaps: number) => void; disabled: boolean }) {
  const rights = useMemo(() => ex.pairs.map((p) => p.right).sort(() => Math.random() - 0.5), [ex]);
  const [left, setLeft] = useState<number | null>(null);
  const [done, setDone] = useState<number[]>([]);
  const [bad, setBad] = useState<string | null>(null);
  const [wrongTaps, setWrongTaps] = useState(0);
  useEffect(() => { setLeft(null); setDone([]); setWrongTaps(0); }, [ex]);
  const pickRight = (r: string) => {
    if (left === null) return;
    if (ex.pairs[left].right === r) {
      const next = [...done, left];
      setDone(next); setLeft(null);
      if (next.length === ex.pairs.length) setTimeout(() => onSolved(wrongTaps), 300);
    } else {
      setWrongTaps((n) => n + 1); setBad(r); setTimeout(() => setBad(null), 500);
    }
  };
  const tile = 'w-full rounded-2xl border-2 px-4 py-3 text-[16px] font-medium';
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="space-y-3">
        {ex.pairs.map((p, i) => (
          <button key={i} disabled={disabled || done.includes(i)} onClick={() => setLeft(i)}
            className={cn(tile, done.includes(i) ? 'border-line text-ink-faint' : left === i ? 'border-ink bg-surface-hover' : 'border-line hover:bg-surface-alt')}>{p.left}</button>
        ))}
      </div>
      <div className="space-y-3">
        {rights.map((r, i) => {
          const used = done.some((d) => ex.pairs[d].right === r);
          return <button key={i} disabled={disabled || used} onClick={() => pickRight(r)}
            className={cn(tile, used ? 'border-line text-ink-faint' : bad === r ? 'border-destructive bg-red-50' : 'border-line hover:bg-surface-alt')}>{r}</button>;
        })}
      </div>
    </div>
  );
}
