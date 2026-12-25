'use client';

// The weekly league (people and campuses), friends with the friends quest, and badges.
import { Loader } from '@/components/brand/Loader';
import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { toast } from 'sonner';
import { Empty } from '@/components/account/ui';
import { Chips } from '@/components/dashboard/DashPage';
import { LangShell } from '@/components/languages/LangShell';
import { langText } from '@/components/languages/langText';
import { langApi, type Badge, type Friend, type League } from '@/lib/languages';
import { cn } from '@/lib/utils';

type Tab = 'league' | 'friends' | 'badges';

export default function LeaguePage() {
  const { locale } = useParams<{ locale: string }>();
  const L = langText(locale);
  const [tab, setTab] = useState<Tab>('league');
  // Links from the app: /languages/badges and /languages/friends
  useEffect(() => { const at = new URLSearchParams(window.location.search).get('tab'); if (at === 'friends' || at === 'badges') setTab(at); }, []);
  const [league, setLeague] = useState<League | null>(null);
  const [friends, setFriends] = useState<{ friends: Friend[]; quest: { target: number; total: number; done: boolean } } | null>(null);
  const [badges, setBadges] = useState<Badge[] | null>(null);
  const [view, setView] = useState<'people' | 'campuses'>('people');

  useEffect(() => {
    if (tab === 'league' && !league) langApi.league().then(setLeague).catch(() => toast.error(L.failed));
    if (tab === 'friends' && !friends) langApi.friends().then(setFriends).catch(() => toast.error(L.failed));
    if (tab === 'badges' && !badges) langApi.badges().then((b) => setBadges(Array.isArray(b) ? b : [])).catch(() => toast.error(L.failed));
  }, [tab, league, friends, badges, L.failed]);

  const toggleFollow = async (id: string, following: boolean) => {
    setLeague((l) => (l ? { ...l, people: l.people.map((p) => (p.id === id ? { ...p, following: !following } : p)) } : l));
    try { if (following) await langApi.unfollow(id); else await langApi.follow(id); setFriends(null); }
    catch { setLeague((l) => (l ? { ...l, people: l.people.map((p) => (p.id === id ? { ...p, following } : p)) } : l)); }
  };
  const spin = <div className="flex justify-center py-20"><Loader size="large" /></div>;
  const fmt = (d: string) => new Date(d).toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'short' });

  return (
    <LangShell title={L[tab]} back={`/${locale}/languages`} narrow>
        <div className="mb-6"><Chips value={tab} onChange={setTab} items={[{ key: 'league', label: L.league }, { key: 'friends', label: L.friends }, { key: 'badges', label: L.badges }]} /></div>

        {tab === 'league' && (!league ? spin : (
          <>
            <p className="text-[14px] text-ink-muted">{L.ends(fmt(league.endsAt))} · {L.promote(league.promoteTop)}{league.campus ? ` · ${league.campus}` : ''}</p>
            {league.campuses.length > 0 && (
              <div className="flex gap-2 my-4">
                {(['people', 'campuses'] as const).map((v) => <button key={v} onClick={() => setView(v)} className={cn('h-9 px-4 rounded-full border text-[14px] font-medium', view === v ? 'bg-ink text-white border-ink' : 'border-line')}>{v === 'people' ? L.everyone : L.campus}</button>)}
              </div>
            )}
            <ol className="mt-4 divide-y divide-line">
              {view === 'people' ? league.people.map((p) => (
                <li key={p.id} className={cn('py-3 flex items-center gap-3', p.me && 'bg-surface-alt -mx-3 px-3 rounded-2xl', p.rank <= league.promoteTop && 'font-bold')}>
                  <span className="w-8 text-[15px] font-bold">{p.rank}</span>
                  {p.picture ? <img src={p.picture} alt="" className="w-9 h-9 rounded-full object-cover" /> : <span className="w-9 h-9 rounded-full bg-line flex items-center justify-center text-[14px] font-semibold text-ink">{p.name[0]}</span>}
                  <span className="flex-1 text-[15px] font-medium text-ink truncate">{p.name}{p.streak ? ` · 🔥${p.streak}` : ''}</span>
                  <span className="text-[15px] font-semibold text-ink">{p.xp} XP</span>
                  {!p.me && <button onClick={() => toggleFollow(p.id, p.following)} className={cn('h-8 px-3 rounded-full text-[13px] font-semibold', p.following ? 'border border-line text-ink' : 'bg-ink text-white')}>{p.following ? L.following : L.follow}</button>}
                </li>
              )) : league.campuses.map((c) => (
                <li key={c.name} className={cn('py-3 flex items-center gap-3', c.mine && 'bg-surface-alt -mx-3 px-3 rounded-2xl')}>
                  <span className="w-8 text-[15px] font-bold">{c.rank}</span>
                  <span className="flex-1 text-[15px] font-medium">{c.name} · {c.learners}</span>
                  <span className="text-[15px] font-semibold">{c.xp} XP</span>
                </li>
              ))}
            </ol>
          </>
        ))}

        {tab === 'friends' && (!friends ? spin : (
          <>
            <div className="rounded-2xl bg-surface-alt p-5 mb-6">
              <p className="text-[15px] font-semibold">{L.quest(friends.quest.target, friends.quest.total)}{friends.quest.done ? ' ✓' : ''}</p>
              <div className="h-2 rounded-full bg-white overflow-hidden mt-3"><div className="h-full bg-ink" style={{ width: `${Math.min(100, (friends.quest.total / Math.max(1, friends.quest.target)) * 100)}%` }} /></div>
            </div>
            {!friends.friends.length ? <Empty art="people" title={L.noFriends} /> : (
              <ul className="divide-y divide-line">
                {friends.friends.map((f) => (
                  <li key={f.id} className="py-3 flex items-center gap-3">
                    {f.picture ? <img src={f.picture} alt="" className="w-9 h-9 rounded-full object-cover" /> : <span className="w-9 h-9 rounded-full bg-line flex items-center justify-center text-[14px] font-semibold">{f.name[0]}</span>}
                    <span className="flex-1 text-[15px] font-medium">{f.name}{f.activeToday ? ' · ✅' : ''}</span>
                    <span className="text-[14px] text-ink-muted">🔥{f.streak} · {f.weekXp} XP</span>
                  </li>
                ))}
              </ul>
            )}
          </>
        ))}

        {tab === 'badges' && (!badges ? spin : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {badges.map((b) => (
              <div key={b.id} className={cn('rounded-[24px] border border-line p-4 text-center', !b.earnedAt && 'opacity-40 grayscale')}>
                <p className="text-[36px]">{b.emoji}</p>
                <p className="text-[15px] font-semibold mt-1">{b.name}</p>
                <p className="text-[13px] text-ink-muted">{b.description}</p>
              </div>
            ))}
          </div>
        ))}
    </LangShell>
  );
}
