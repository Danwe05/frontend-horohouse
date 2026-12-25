'use client';

// One course's path, as in the app: units with lessons (done, current, locked), stories and
// a checkpoint, plus practice, mistakes, mock exam, placement test and my words.
import { Loader } from '@/components/brand/Loader';
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { BookOpen, Check, Crown, Flag, Lock } from '@/components/icons';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { LangFailed, LangShell } from '@/components/languages/LangShell';
import { langText } from '@/components/languages/langText';
import { langApi, type PathData } from '@/lib/languages';
import { cn } from '@/lib/utils';

export default function CoursePage() {
  const { locale, courseId } = useParams<{ locale: string; courseId: string }>();
  const L = langText(locale);
  const [data, setData] = useState<PathData | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => { setFailed(false); langApi.path(courseId).then(setData).catch(() => setFailed(true)); }, [courseId]);
  useEffect(() => { load(); }, [load]);

  const play = (q: string) => `/${locale}/languages/${courseId}/play?${q}`;
  const started = !!data?.units.some((u) => u.lessons.some((l) => l.state === 'done'));

  return (
    <LangShell back={`/${locale}/languages`} narrow>
        {failed ? <LangFailed onRetry={load} />
          : !data ? <div className="flex justify-center py-20"><Loader size="large" /></div> : (
            <>
              <h1 className="text-[30px] font-bold leading-tight tracking-[-0.03em] md:text-[38px]">{data.course.title}</h1>
              <p className="text-[14px] text-ink-muted mt-1">{L.streak(data.profile.streak)} · {L.today(data.profile.todayXp, data.profile.dailyGoal)}</p>

              <div className="flex flex-wrap gap-2 mt-5 mb-8">
                <Link href={play('mode=practice')} className="h-10 px-4 rounded-full bg-ink text-white text-[14px] font-semibold flex items-center">{L.practice}{data.dueCount ? ` · ${L.due(data.dueCount)}` : ''}</Link>
                {!!data.mistakesCount && <Link href={play('mode=mistakes')} className="h-10 px-4 rounded-full bg-surface-hover hover:bg-line text-[14px] font-semibold flex items-center">{L.mistakes} · {data.mistakesCount}</Link>}
                {started && <Link href={play('mode=mock')} className="h-10 px-4 rounded-full bg-surface-hover hover:bg-line text-[14px] font-semibold flex items-center">{L.mock}{data.bestMock != null ? ` · ${data.bestMock}%` : ''}</Link>}
                <Link href={`/${locale}/languages/${courseId}/words`} className="h-10 px-4 rounded-full bg-surface-hover hover:bg-line text-[14px] font-semibold flex items-center">{L.words}</Link>
              </div>

              {!started && (
                <Link href={play('mode=placement')} className="block rounded-2xl bg-surface-alt p-5 mb-8">
                  <p className="text-[16px] font-semibold">{L.placement}</p><p className="text-[14px] text-ink-muted">{L.placementSub}</p>
                </Link>
              )}

              <div className="space-y-8">
                {data.units.map((u, ui) => (
                  <section key={u._id} className="rounded-[28px] border border-line overflow-hidden">
                    <div className="bg-surface-alt p-5">
                      <p className="text-[14px] text-ink-muted">{u.level} · {ui + 1}</p>
                      <p className="text-[20px] font-semibold">{u.title}</p>
                      {u.description && <p className="text-[14px] text-ink-muted mt-1">{u.description}</p>}
                    </div>
                    {u.tips && <details className="px-5 pt-4"><summary className="text-[14px] font-semibold cursor-pointer">{L.tips}</summary><p className="text-[14px] text-ink-muted whitespace-pre-line mt-2">{u.tips}</p></details>}
                    <ul className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {u.lessons.map((l) => {
                        const inner = (
                          <div className={cn('flex items-center gap-3 rounded-2xl border p-4 h-full', l.state === 'current' ? 'border-ink ring-1 ring-ink' : 'border-line', l.state === 'locked' && 'opacity-50')}>
                            <span className={cn('w-10 h-10 rounded-full flex items-center justify-center shrink-0', l.state === 'done' ? (l.gold ? 'bg-ink text-white' : 'bg-ink text-white') : l.state === 'current' ? 'bg-surface-hover text-ink' : 'bg-surface-hover text-ink-faint')}>
                              {l.state === 'done' ? (l.gold ? <Crown className="w-5 h-5" /> : <Check className="w-5 h-5" />) : l.state === 'locked' ? <Lock className="w-4 h-4" /> : <BookOpen className="w-5 h-5" />}
                            </span>
                            <div className="min-w-0"><p className="text-[15px] font-semibold truncate">{l.title}</p><p className="text-[13px] text-ink-muted">{l.state === 'locked' ? L.locked : l.state === 'done' ? (l.gold ? L.gold : L.done) : L.start}</p></div>
                          </div>
                        );
                        return <li key={l._id}>{l.state === 'locked' ? inner : <Link href={play(`mode=lesson&lessonId=${l._id}`)}>{inner}</Link>}</li>;
                      })}
                      {(u.stories ?? []).map((s) => (
                        <li key={s._id}>
                          {s.open ? (
                            <Link href={`/${locale}/languages/${courseId}/story/${s._id}`} className="flex items-center gap-3 rounded-[24px] border border-line p-4 hover:shadow-card">
                              <ArtIcon name="chat" size={40} /><div><p className="text-[15px] font-semibold">{s.title}</p><p className="text-[13px] text-ink-muted">{L.stories}{s.done ? ` · ${L.done}` : ''}</p></div>
                            </Link>
                          ) : <div className="flex items-center gap-3 rounded-[24px] border border-line p-4 opacity-50"><ArtIcon name="chat" size={40} /><p className="text-[15px] font-semibold">{s.title}</p></div>}
                        </li>
                      ))}
                      {u.checkpoint && (
                        <li className="sm:col-span-2">
                          {u.checkpoint.open ? (
                            <Link href={play(`mode=checkpoint&unitId=${u._id}`)} className={cn('flex items-center gap-3 rounded-2xl border p-4', u.checkpoint.passed ? 'border-line bg-surface-alt' : 'border-ink')}>
                              <Flag className="w-5 h-5" /><span className="text-[15px] font-semibold">{u.checkpoint.passed ? L.checkpointPassed : L.checkpoint}</span>
                            </Link>
                          ) : <div className="flex items-center gap-3 rounded-[24px] border border-line p-4 opacity-50"><Flag className="w-5 h-5" /><span className="text-[15px] font-semibold">{L.checkpoint}</span></div>}
                        </li>
                      )}
                    </ul>
                  </section>
                ))}
              </div>
            </>
          )}
    </LangShell>
  );
}
