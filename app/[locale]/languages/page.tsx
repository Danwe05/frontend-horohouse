'use client';

// Language courses, as in the app: streak, today's XP against the goal, lives and stars, then
// the courses.
import { Loader } from '@/components/brand/Loader';
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { langText } from '@/components/languages/langText';
import { langApi, type CourseSummary, type LangProfile, type ShopState } from '@/lib/languages';
import { cn } from '@/lib/utils';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { LangFailed, LangShell } from '@/components/languages/LangShell';

const HELLO: Record<string, string> = { en: 'Hello!', fr: 'Bonjour !', zh: '你好！' };

export default function LanguagesPage() {
  const { locale } = useParams<{ locale: string }>();
  const L = langText(locale);
  const { isAuthenticated } = useAuth() as any;
  const [data, setData] = useState<{ profile: LangProfile; courses: CourseSummary[] } | null>(null);
  const [shop, setShop] = useState<ShopState | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    langApi.courses().then(setData).catch(() => setFailed(true));
    langApi.shop().then(setShop).catch(() => undefined);
  }, []);
  useEffect(() => { if (isAuthenticated) load(); }, [isAuthenticated, load]);

  const setGoal = async (g: number) => {
    try { const p = await langApi.updateMe({ dailyGoal: g }); setData((d) => (d ? { ...d, profile: { ...d.profile, ...p } } : d)); } catch { toast.error(L.failed); }
  };
  const buy = async (item: 'freeze' | 'refill') => {
    try { setShop(await langApi.buy(item)); load(); } catch (e: any) { toast.error(e?.response?.data?.message ?? L.failed); }
  };

  const p = data?.profile;
  return (
    <LangShell title={L.title} sub={L.subtitle}>
        {failed ? <LangFailed onRetry={load} />
            : !data || !p ? <div className="flex justify-center py-20"><Loader size="large" /></div> : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
                  <div className="rounded-[24px] border border-line p-4"><ArtIcon name="bolt" size={44} className={cn(!p.doneToday && 'opacity-40 grayscale')} /><p className="text-[17px] font-semibold mt-2">{L.streak(p.streak)}</p></div>
                  <div className="rounded-[24px] border border-line p-4">
                    <ArtIcon name="target" size={44} /><div className="h-2 rounded-full bg-line overflow-hidden mt-3"><div className="h-full rounded-full bg-ink" style={{ width: `${Math.min(100, (p.todayXp / Math.max(1, p.dailyGoal)) * 100)}%` }} /></div>
                    <p className="text-[15px] font-semibold mt-3">{L.today(p.todayXp, p.dailyGoal)}</p>
                  </div>
                  <div className="rounded-[24px] border border-line p-4"><ArtIcon name="heart" size={44} /><p className="text-[17px] font-semibold mt-2">{p.unlimitedLives ? L.unlimited : `${p.lives}/${p.livesMax}`}</p><p className="text-[13px] text-ink-muted">{L.lives}</p></div>
                  <div className="rounded-[24px] border border-line p-4"><ArtIcon name="star" size={44} /><p className="text-[17px] font-semibold mt-2">{p.stars}</p><p className="text-[13px] text-ink-muted">{L.stars}</p></div>
                </div>

                <div className="flex flex-wrap items-center gap-2 mb-8">
                  <span className="text-[14px] font-medium mr-2">{L.goal}</span>
                  {[10, 20, 30, 50].map((g) => (
                    <button key={g} onClick={() => setGoal(g)} className={cn('h-9 px-4 rounded-full border text-[14px] font-medium', p.dailyGoal === g ? 'bg-ink text-white border-ink' : 'border-line')}>{L.goals[g]} · {g} XP</button>
                  ))}
                  <Link href={`/${locale}/languages/league`} className="ml-auto h-9 px-4 rounded-full border border-line text-[14px] font-semibold flex items-center gap-2 hover:bg-surface-alt">{L.league} · {L.badges} · {L.friends}</Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {data.courses.map((c) => (
                    <Link key={c._id} href={`/${locale}/languages/${c._id}`} className="rounded-[24px] border border-line p-6 hover:shadow-card transition-shadow">
                      <p className="inline-flex h-12 items-center rounded-full rounded-bl-md bg-surface-hover px-4 text-[17px] font-bold" lang={c.targetLang}>{HELLO[c.targetLang] ?? '…'}</p>
                      <p className="text-[20px] font-semibold mt-2">{c.title}</p>
                      {c.description && <p className="text-[14px] text-ink-muted mt-1 line-clamp-2">{c.description}</p>}
                      <div className="h-2 rounded-full bg-line overflow-hidden mt-4"><div className="h-full rounded-full bg-ink" style={{ width: `${c.lessons ? (c.completed / c.lessons) * 100 : 0}%` }} /></div>
                      <div className="flex justify-between mt-2 text-[13px] text-ink-muted"><span>{L.progress(c.completed, c.lessons)}</span><span className="font-semibold text-ink">{c.started ? L.resume : L.start}</span></div>
                    </Link>
                  ))}
                </div>

                {shop && (
                  <section className="mt-10">
                    <h2 className="text-[20px] font-semibold mb-3">{L.shop}</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {shop.items.map((it) => (
                        <div key={it.id} className="rounded-[24px] border border-line p-5 flex items-center justify-between gap-3">
                          <div><p className="text-[16px] font-semibold">{it.id === 'freeze' ? L.freeze : L.refill}</p><p className="text-[13px] text-ink-muted">{it.price} ★ · {L.owned(it.owned, it.max)}</p></div>
                          <button disabled={!it.available || shop.stars < it.price} onClick={() => buy(it.id)} className="h-10 px-4 rounded-full bg-ink text-white text-[14px] font-semibold disabled:opacity-40">{L.buy}</button>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
    </LangShell>
  );
}
