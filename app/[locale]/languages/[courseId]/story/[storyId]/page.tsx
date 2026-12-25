'use client';

// A short story: the dialogue appears line by line (read aloud), with a translation on tap, then a few questions about it.
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, X } from '@/components/icons';
import { blackBtn, Page, quietBtn, useSignedIn } from '@/components/account/ui';
import { Art } from '@/components/brand/Art';
import { Loader } from '@/components/brand/Loader';
import { Choice, Prompt } from '@/components/languages/Exercises';
import { LangFailed, LangShell } from '@/components/languages/LangShell';
import { langText } from '@/components/languages/langText';
import { checkAnswer, langApi, speak, stopSpeaking, type LessonResult } from '@/lib/languages';
import { cn } from '@/lib/utils';

type Story = Awaited<ReturnType<typeof langApi.story>>;
const TEXT = {
  en: { done: 'Story complete!', score: (a: number, b: number) => `${a}/${b} questions right`, about: 'About the story', hint: 'Tap a line to see its translation.', questions: 'Answer the questions', finish: 'Finish', listen: 'Listen', saveFail: 'We couldn’t save your story. Check your connection.' },
  fr: { done: 'Histoire terminée !', score: (a: number, b: number) => `${a}/${b} bonnes réponses`, about: 'À propos de l’histoire', hint: 'Touchez une ligne pour voir sa traduction.', questions: 'Répondre aux questions', finish: 'Terminer', listen: 'Écouter', saveFail: 'Impossible d’enregistrer votre histoire. Vérifiez votre connexion.' },
};

export default function StoryPage() {
  const { locale, courseId, storyId } = useParams<{ locale: string; courseId: string; storyId: string }>();
  const L = langText(locale);
  const T = locale === 'fr' ? TEXT.fr : TEXT.en;
  const back = `/${locale}/languages/${courseId}`;
  const { ready, user } = useSignedIn();
  const [story, setStory] = useState<Story | null>(null);
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState(1);
  const [open, setOpen] = useState<number[]>([]);
  const [q, setQ] = useState(-1); // -1: still reading
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState<'answering' | 'correct' | 'wrong'>('answering');
  const [right, setRight] = useState(0);
  const [end, setEnd] = useState<'' | 'saving' | 'failed'>('');
  const [result, setResult] = useState<LessonResult | null>(null);
  const last = useRef<HTMLDivElement>(null);

  const load = useCallback(() => { setFailed(false); langApi.story(courseId, storyId).then(setStory).catch(() => setFailed(true)); }, [courseId, storyId]);
  useEffect(() => { if (user) load(); return stopSpeaking; }, [user, load]);
  useEffect(() => { if (shown > 1) last.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, [shown]);

  if (!ready || !user) return <LangShell back={back}>{null}</LangShell>;
  if (failed) return <LangShell back={back}><LangFailed onRetry={load} /></LangShell>;
  if (!story) return <Page className="flex items-center justify-center"><Loader size="large" /></Page>;

  const total = story.questions.length;
  const save = async () => {
    setEnd('saving');
    try { setResult(await langApi.completeStory(courseId, storyId, { correct: right, total })); setEnd(''); } catch { setEnd('failed'); }
  };
  if (end || result) {
    return (
      <Page className="flex max-w-[480px] flex-col items-center justify-center text-center">
        {end === 'saving' ? <Loader size="large" /> : end === 'failed' ? (
          <><Art name="wifi" size={130} /><p className="mt-5 text-[17px] font-semibold">{T.saveFail}</p><button type="button" onClick={() => void save()} className={cn(blackBtn, 'mt-6')}>{L.retry}</button></>
        ) : result && (
          <>
            <Art name="trophy" size={150} />
            <h1 className="mt-5 text-[28px] font-bold tracking-[-0.03em]">{T.done}</h1>
            {!!total && <p className="mt-1 text-[16px] text-ink-muted">{T.score(right, total)}</p>}
            <p className="mt-4 text-[17px] font-semibold">{L.xp(result.xpGained)}{result.starsGained ? ` · +${result.starsGained} ★` : ''}</p>
            {!!result.newBadges?.length && <p className="mt-2 text-[15px]">{L.newBadge}: {result.newBadges.map((b) => b.name).join(', ')}</p>}
            <Link href={back} className={cn(blackBtn, 'mt-7')}>{L.home}</Link>
          </>
        )}
      </Page>
    );
  }

  const speakers = [...new Set(story.lines.map((l) => l.speaker))];
  const question = q >= 0 ? story.questions[q] : undefined;
  const steps = story.lines.length + total;
  const more = () => {
    if (shown < story.lines.length) { speak(story.lines[shown].text, story.targetLang); setShown(shown + 1); }
    else { stopSpeaking(); if (total) setQ(0); else void save(); }
  };
  const check = () => {
    const ok = checkAnswer(question!, answer) !== 'wrong';
    setStatus(ok ? 'correct' : 'wrong');
    if (ok) setRight(right + 1);
  };
  const nextQuestion = () => {
    if (q + 1 >= total) { void save(); return; }
    setQ(q + 1); setAnswer(''); setStatus('answering');
  };

  return (
    <Page className="max-w-[720px] pb-44">
      <div className="mb-8 flex items-center gap-4">
        <Link href={back} aria-label={L.back} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-hover hover:bg-line"><X className="h-5 w-5" /></Link>
        <span className="h-3 flex-1 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-ink transition-[width]" style={{ width: `${((q < 0 ? shown : story.lines.length + q) / Math.max(1, steps)) * 100}%` }} /></span>
      </div>
      {question ? (
        <>
          <h1 className="mb-5 text-[24px] font-bold tracking-[-0.02em]">{T.about}</h1>
          <Prompt ex={question} target={story.targetLang} />
          <Choice ex={question} value={answer} onChange={setAnswer} disabled={status !== 'answering'} result={status === 'answering' ? null : status} />
        </>
      ) : (
        <>
          <h1 className="text-[28px] font-bold tracking-[-0.03em]">{story.title}</h1>
          <p className="mt-1 text-[15px] text-ink-muted">{T.hint}</p>
          <div className="mt-6 space-y-4">
            {story.lines.slice(0, shown).map((l, i) => {
              const other = speakers.indexOf(l.speaker) % 2 === 1;
              return (
                <div key={i} ref={i === shown - 1 ? last : undefined} className={cn('flex items-end gap-2.5', other && 'flex-row-reverse')}>
                  <span aria-hidden className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[15px] font-bold', other ? 'bg-ink text-white' : 'bg-line')}>{l.speaker[0]}</span>
                  <button type="button" aria-expanded={open.includes(i)} onClick={() => setOpen(open.includes(i) ? open.filter((x) => x !== i) : [...open, i])} className={cn('max-w-[78%] rounded-[22px] px-4 py-3 text-left', other ? 'bg-surface-hover' : 'border border-line')}>
                    <span className="block text-[13px] font-semibold text-ink-muted">{l.speaker}</span>
                    {l.romanization && <span className="block text-[14px] text-ink-muted">{l.romanization}</span>}
                    <span className="block text-[17px] leading-6">{l.text}</span>
                    {open.includes(i) && <span className="mt-1.5 block border-t border-line pt-1.5 text-[15px] text-ink-muted">{l.translation}</span>}
                  </button>
                  <button type="button" aria-label={T.listen} onClick={() => speak(l.text, story.targetLang)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-hover hover:bg-line"><Volume2 className="h-[18px] w-[18px]" /></button>
                </div>
              );
            })}
          </div>
        </>
      )}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white">
        <div className="mx-auto flex max-w-[720px] flex-wrap items-center justify-between gap-3 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-8">
          <p aria-live="polite" className={cn('text-[16px] font-semibold', status === 'wrong' ? 'text-destructive' : 'text-green-700')}>{status === 'correct' ? L.correct : status === 'wrong' ? `${L.answer} ${question?.answers[0] ?? ''}` : ''}</p>
          {question
            ? <button type="button" disabled={!answer} onClick={status === 'answering' ? check : nextQuestion} className={cn(blackBtn, 'max-sm:w-full')}>{status === 'answering' ? L.check : L.next}</button>
            : <button type="button" onClick={more} className={cn(shown < story.lines.length ? quietBtn : blackBtn, 'max-sm:w-full')}>{shown < story.lines.length ? L.next : total ? T.questions : T.finish}</button>}
        </div>
      </div>
    </Page>
  );
}
