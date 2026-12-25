'use client';

// The exercise player for every mode, as in the app: lesson (a life per mistake, mistakes come
// back at the end), practice, mistakes, checkpoint, mock exam (timed) and placement test.
import { confirmAction } from '@/components/feedback/confirm';
import { Empty } from '@/components/account/ui';
import { Art } from '@/components/brand/Art';
import { Loader } from '@/components/brand/Loader';
import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Heart, Sparkles, X } from '@/components/icons';
import { Choice, Listen, Match, Prompt, Speak, Tiles, TypeIn, type Result } from '@/components/languages/Exercises';
import { langText } from '@/components/languages/langText';
import { checkAnswer, langApi, speak, stopSpeaking, type Exercise, type LessonResult, type Mode, type Session } from '@/lib/languages';
import { cn } from '@/lib/utils';

const MODES: Mode[] = ['lesson', 'practice', 'mistakes', 'checkpoint', 'mock', 'placement'];
type Item = { ex: Exercise; key: string; retry: boolean };
type Placed = { unitsPassed: number; lessonsOpened: number; totalUnits: number; levelReached?: string | null };

function Player() {
  const { locale, courseId } = useParams<{ locale: string; courseId: string }>();
  const sp = useSearchParams();
  const router = useRouter();
  const L = langText(locale);
  const mode: Mode = MODES.includes(sp.get('mode') as Mode) ? (sp.get('mode') as Mode) : 'lesson';
  const ids = { lessonId: sp.get('lessonId') ?? undefined, unitId: sp.get('unitId') ?? undefined };
  const isTest = mode === 'placement' || mode === 'checkpoint' || mode === 'mock';
  const back = `/${locale}/languages/${courseId}`;

  const [session, setSession] = useState<Session | null>(null);
  const [failed, setFailed] = useState(false);
  const [queue, setQueue] = useState<Item[]>([]);
  const [initial, setInitial] = useState(0);
  const [idx, setIdx] = useState(0);
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState<'answering' | 'correct' | 'typo' | 'wrong'>('answering');
  const [firstTry, setFirstTry] = useState<Record<string, boolean>>({});
  const [wrongKeys, setWrongKeys] = useState<Set<string>>(new Set());
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [lives, setLives] = useState<number | null>(null);
  const [livesLost, setLivesLost] = useState(0);
  const [outOfLives, setOutOfLives] = useState(false);
  const [explain, setExplain] = useState<{ loading: boolean; text?: string } | null>(null);
  const [result, setResult] = useState<LessonResult | null>(null);
  const [placed, setPlaced] = useState<Placed | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [finishFailed, setFinishFailed] = useState(false);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const ended = useRef(false);

  useEffect(() => {
    langApi.session(mode, courseId, ids).then((s) => {
      setSession(s);
      const items = (s.exercises ?? []).map((ex, i) => ({ ex, key: ex._id ?? String(i), retry: false }));
      setQueue(items); setInitial(items.length);
      if (mode === 'lesson' && typeof s.lives === 'number') setLives(s.lives);
      if (mode === 'mock' && s.minutes) setDeadline(Date.now() + s.minutes * 60_000);
    }).catch(() => setFailed(true));
  }, [courseId, mode, ids.lessonId, ids.unitId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!deadline) return;
    const h = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(h);
  }, [deadline]);

  const finish = useCallback(async () => {
    if (ended.current) return;
    ended.current = true;
    setFinishing(true); setFinishFailed(false);
    try {
      const results = queue.filter((q) => !q.retry && !skipped.has(q.key) && q.key in firstTry)
        .map((q) => ({ exerciseId: q.key, correct: firstTry[q.key] !== false, ...(q.ex.unitId ? { unitId: q.ex.unitId } : {}) }));
      const r = await langApi.finish(mode, courseId, ids, { results, mistakes: wrongKeys.size, total: Math.max(1, initial), livesLost });
      if (mode === 'placement') setPlaced(r as Placed); else setResult(r as LessonResult);
    } catch {
      ended.current = false; setFinishFailed(true);
    }
    setFinishing(false);
  }, [queue, skipped, firstTry, mode, courseId, ids.lessonId, ids.unitId, wrongKeys, initial, livesLost]); // eslint-disable-line react-hooks/exhaustive-deps

  const timeLeft = deadline ? Math.max(0, deadline - now) : null;
  useEffect(() => { if (timeLeft === 0 && !ended.current && queue.length) { setIdx(queue.length); finish(); } }, [timeLeft, queue.length, finish]);

  const item = queue[idx];
  const ex = item?.ex;
  const answered = status !== 'answering';
  const target = session?.targetLang;

  const markWrong = (it: Item) => {
    setWrongKeys((s) => new Set(s).add(it.key));
    if (mode === 'lesson' && lives !== null) {
      const left = Math.max(0, lives - 1);
      setLives(left); setLivesLost((n) => n + 1);
      if (left === 0) setOutOfLives(true);
    }
  };
  const check = () => {
    if (!item || answered || !answer.trim()) return;
    const res = checkAnswer(item.ex, answer);
    setStatus(res); setExplain(null);
    if (!item.retry) setFirstTry((m) => ({ ...m, [item.key]: res !== 'wrong' }));
    if (res === 'wrong') {
      markWrong(item);
      if (!item.retry && !isTest) setQueue((q) => [...q, { ...item, retry: true }]);
    } else if (item.ex.answerLang === target && item.ex.type !== 'listen' && item.ex.type !== 'speak') {
      speak(item.ex.answers[0], target);
    }
  };
  const onMatched = (wrongTaps: number) => {
    if (!item) return;
    if (wrongTaps > 0) markWrong(item);
    if (!item.retry) setFirstTry((m) => ({ ...m, [item.key]: wrongTaps === 0 }));
    setStatus('correct');
  };
  const next = () => {
    const n = idx + 1;
    setAnswer(''); setStatus('answering'); setExplain(null); stopSpeaking();
    setIdx(n);
    if (n >= queue.length) finish();
  };
  const skipSpeaking = () => {
    if (!item) return;
    setSkipped((s) => new Set(s).add(item.key));
    next();
  };
  const leave = async () => {
    if (!(await confirmAction({ title: L.quit }))) return;
    if (mode === 'lesson' && livesLost > 0) langApi.spendLives(Math.min(5, livesLost)).catch(() => undefined);
    router.push(back);
  };
  const askExplain = async () => {
    if (!item || !session) return;
    setExplain({ loading: true });
    try {
      const r = await langApi.explain({ targetLang: session.targetLang, baseLang: session.baseLang, prompt: item.ex.prompt, expected: item.ex.answers[0] ?? '', given: answer || undefined });
      setExplain({ loading: false, text: r.text });
    } catch { setExplain(null); }
  };
  // Enter checks, then moves on
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || (e.target as HTMLElement)?.tagName === 'TEXTAREA' || (e.target as HTMLElement)?.closest?.('[role="dialog"]')) return;
      if (answered) next(); else check();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const frame = (children: React.ReactNode) => <main className="min-h-screen bg-white pt-[104px] pb-40"><div className="max-w-[720px] mx-auto px-5 md:px-8">{children}</div></main>;

  if (failed) return frame(<Empty art="wifi" title={L.failed} action={L.home} href={back} />);
  if (!session) return frame(<div className="flex justify-center py-20"><Loader size="large" /></div>);

  if (outOfLives && !answered) {
    return frame(
      <div className="py-16 text-center">
        <Art name="heart" size={140} className="mx-auto" />
        <p className="text-[24px] font-semibold mt-4">{L.outOfLives}</p>
        <p className="text-[15px] text-ink-muted mt-1 mb-6">{L.outSub}</p>
        <div className="flex flex-col items-center gap-3">
          <button onClick={() => { langApi.spendLives(Math.min(5, livesLost)).catch(() => undefined); router.replace(`/${locale}/languages/${courseId}/play?mode=practice`); }} className="h-12 px-6 rounded-full bg-ink text-white font-semibold">{L.practiseLife}</button>
          <button onClick={() => { langApi.spendLives(Math.min(5, livesLost)).catch(() => undefined); router.push(back); }} className="text-[14px] font-semibold underline">{L.home}</button>
        </div>
      </div>,
    );
  }

  if (placed || result || finishing || finishFailed || (queue.length > 0 && idx >= queue.length) || !queue.length) {
    const failedCheckpoint = mode === 'checkpoint' && result?.passed === false;
    return frame(
      <div className="py-16 text-center">
        {(finishing || (!result && !placed && !finishFailed && queue.length > 0)) ? <Loader size="large" className="mx-auto" />
          : finishFailed ? <><p className="text-ink-muted mb-4">{L.failed}</p><button onClick={finish} className="h-12 px-6 rounded-full bg-ink text-white font-semibold">{L.again}</button></>
            : placed ? <><Art name="target" size={140} className="mx-auto" /><p className="text-[22px] font-semibold mt-2">{L.placed(placed.unitsPassed, placed.totalUnits)}</p></>
              : result ? (
                <>
                  <Art name={failedCheckpoint ? 'target' : result.gold || result.perfect ? 'trophy' : mode === 'mock' ? 'clipboard' : 'balloons'} size={150} className="mx-auto" />
                  <p className="text-[26px] font-semibold mt-2">
                    {failedCheckpoint ? L.notPassed : mode === 'checkpoint' ? L.passed : mode === 'mock' && result.score != null ? L.score(result.score) : result.perfect ? L.perfect : L.finished}
                  </p>
                  <div className="flex justify-center gap-3 mt-6 flex-wrap">
                    <span className="px-4 py-2 rounded-2xl bg-surface-hover text-ink font-semibold">{L.xp(result.xpGained)}</span>
                    <span className="px-4 py-2 rounded-2xl bg-surface-hover text-ink font-semibold">{L.streak(result.streak)}</span>
                    {!!result.starsGained && <span className="px-4 py-2 rounded-2xl bg-surface-hover text-ink font-semibold">+{result.starsGained} ★</span>}
                  </div>
                  {result.goalReached && <p className="text-[15px] font-semibold text-green-600 mt-4">{L.goalReached}</p>}
                  {!!result.newBadges?.length && <p className="text-[15px] mt-3">{L.newBadge}: {result.newBadges.map((b) => `${b.emoji} ${b.name}`).join(', ')}</p>}
                </>
              ) : <p className="text-ink-muted">{L.failed}</p>}
        {!finishing && <Link href={back} className="inline-flex mt-8 h-12 px-8 rounded-full bg-ink text-white font-semibold items-center">{L.home}</Link>}
      </div>,
    );
  }

  const progress = mode === 'lesson' ? Math.min(1, Object.keys(firstTry).length / Math.max(1, initial)) : idx / Math.max(1, queue.length);
  const mm = timeLeft !== null ? `${Math.floor(timeLeft / 60000)}:${String(Math.floor((timeLeft % 60000) / 1000)).padStart(2, '0')}` : '';
  const ok = status === 'correct' || status === 'typo';
  const res: Result = answered ? status as Result : null;
  const insKey = ex!.instruction ?? (ex!.type === 'match' ? 'pairs' : ex!.type === 'listen' ? 'listen' : ex!.type === 'speak' ? 'speak' : 'translate');

  return (
    <main className="min-h-screen bg-white pt-[104px] pb-48">
      <div className="max-w-[720px] mx-auto px-5 md:px-8">
        <div className="flex items-center gap-4 mb-8">
          <button aria-label={L.back} onClick={leave} className="text-ink-faint hover:text-ink"><X className="w-6 h-6" /></button>
          <div className="flex-1 h-4 rounded-full bg-line overflow-hidden"><div className="h-full rounded-full bg-ink transition-all" style={{ width: `${progress * 100}%` }} /></div>
          {timeLeft !== null ? <span className={cn('text-[15px] font-semibold', timeLeft < 60_000 && 'text-destructive')}>{mm}</span>
            : mode === 'lesson' && lives !== null ? <span className="flex items-center gap-1 text-destructive font-semibold"><Heart className="w-5 h-5 fill-current" />{lives}</span> : null}
        </div>
        {item!.retry && <p className="text-[14px] font-semibold text-ink-muted mb-2">{L.previous}</p>}
        <h1 className="text-[24px] font-semibold mb-5">{L.ins[insKey]}</h1>
        <Prompt ex={ex!} target={target} />
        <div key={`${idx}-${item!.key}`}>
          {ex!.type === 'choice' || ex!.type === 'fill' ? <Choice ex={ex!} value={answer} onChange={setAnswer} disabled={answered} result={res} />
            : ex!.type === 'tiles' ? <Tiles ex={ex!} onChange={setAnswer} disabled={answered} L={L} />
              : ex!.type === 'type' ? <TypeIn value={answer} onChange={setAnswer} disabled={answered} onEnter={() => (answered ? next() : check())} L={L} />
                : ex!.type === 'listen' ? (
                  <Listen ex={ex!} target={target}>
                    {ex!.options.length ? <Choice ex={ex!} value={answer} onChange={setAnswer} disabled={answered} result={res} />
                      : <TypeIn value={answer} onChange={setAnswer} disabled={answered} onEnter={() => (answered ? next() : check())} L={L} />}
                  </Listen>
                ) : ex!.type === 'speak' ? <Speak ex={ex!} target={target} onChange={setAnswer} onSkip={skipSpeaking} disabled={answered} L={L} />
                  : <Match ex={ex!} onSolved={onMatched} disabled={answered} />}
        </div>
      </div>

      <div className={cn('fixed bottom-0 inset-x-0 border-t py-5 z-20', answered ? (ok ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100') : 'bg-white border-line')}>
        <div className="max-w-[720px] mx-auto px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            {answered && (
              <>
                <p className={cn('text-[20px] font-bold', ok ? 'text-green-600' : 'text-destructive')}>{status === 'correct' ? L.correct : status === 'typo' ? L.typo : L.wrong}</p>
                {(status === 'wrong' || status === 'typo') && ex!.answers[0] && <p className={cn('text-[15px]', ok ? 'text-green-700' : 'text-destructive')}>{L.answer} <b>{ex!.answerLang === 'zh' ? ex!.answers[0].replace(/\s+/g, '') : ex!.answers[0]}</b></p>}
                {(ex!.type === 'fill' || ex!.type === 'listen' || ex!.type === 'speak') && ex!.explanation && <p className="text-[14px] text-ink-muted mt-1">{ex!.explanation}</p>}
                {explain?.text && <p className="text-[14px] text-ink-muted mt-1 whitespace-pre-line">{explain.text}</p>}
                {(status === 'wrong' || status === 'typo') && !explain && (
                  <button onClick={askExplain} className="mt-1 inline-flex items-center gap-1 text-[14px] font-semibold text-ink"><Sparkles className="w-4 h-4" />{L.explain}</button>
                )}
                {explain?.loading && <Loader className="text-current mt-1" />}
              </>
            )}
          </div>
          {ex!.type !== 'match' || answered ? (
            <button onClick={answered ? next : check} disabled={!answered && !answer.trim()}
              className={cn('h-12 px-10 rounded-full text-white font-semibold disabled:bg-line disabled:text-ink-faint shrink-0', answered && !ok ? 'bg-destructive' : 'bg-ink')}>
              {answered ? L.next : L.check}
            </button>
          ) : null}
        </div>
      </div>
    </main>
  );
}

export default function PlayPage() {
  return <Suspense fallback={null}><Player /></Suspense>;
}
