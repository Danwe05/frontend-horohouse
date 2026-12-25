'use client';

// Students looking to share a home: browse, say you're interested, and chat once both agree
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { MapPin } from '@/components/icons';
import { blackBtn, Empty, List, LoginFirst, Page, quietBtn, Skeleton, smallBtn, useSignedIn } from '@/components/account/ui';
import { Loader } from '@/components/brand/Loader';
import { Chips } from '@/components/dashboard/DashPage';
import { Person } from '@/components/property/listing/parts';
import { Select } from '@/components/ui/controls';
import { useStudentMode } from '@/contexts/StudentModeContext';
import { apiClient } from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { cn, dayZone } from '@/lib/utils';
import { RoommateForm } from './RoommateForm';
import { MATE_TEXT } from './roommate-text';

type Mode = 'all' | 'need_room' | 'have_room';
const BUDGETS = [30000, 50000, 75000, 100000];

export default function RoommatesPage() {
  const { lang } = useAppText();
  const T = MATE_TEXT[lang];
  const { ready, user } = useSignedIn();
  const { isStudent, isVerified, verificationStatus, isLoadingProfile, studentProfile } = useStudentMode();
  const account = `/${lang}/account/student`;

  if (!ready || (isStudent && !verificationStatus && isLoadingProfile)) return <Page><Skeleton rows={4} height={110} /></Page>;
  if (!user) return <Page><LoginFirst art="people" title={T.gateLogin} sub={T.sub} /></Page>;
  if (!isStudent) return <Page><Empty art="cap" title={T.gateStudent} sub={T.gateStudentSub} action={T.gateStudentCta} href={account} /></Page>;
  if (!isVerified) {
    return (
      <Page>{verificationStatus === 'pending'
        ? <Empty art="clock" title={T.gatePending} sub={T.gatePendingSub} />
        : <Empty art="idcard" title={T.gateCard} sub={T.gateCardSub} action={T.gateCardCta} href={account} />}
      </Page>
    );
  }
  return <Pool me={String(user._id ?? user.id)} city={studentProfile?.campusCity} />;
}

function Pool({ me, city }: { me: string; city?: string }) {
  const { lang, locale } = useAppText();
  const T = MATE_TEXT[lang];
  const [tab, setTab] = useState<'browse' | 'matches'>('browse');
  const [mine, setMine] = useState<any>(undefined);
  const [form, setForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [matches, setMatches] = useState<{ pending: any[]; matched: any[] } | null>(null);
  const [matchFail, setMatchFail] = useState(false);
  const [mode, setMode] = useState<Mode>('all');
  const [budget, setBudget] = useState('');
  const [people, setPeople] = useState<any[] | null>(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [state, setState] = useState<'loading' | 'ok' | 'failed'>('loading');
  const turn = useRef(0);

  const loadMine = useCallback(() => { apiClient.getMyRoommateProfile().then((p: any) => setMine(p || null)).catch(() => setMine(null)); }, []);
  const loadMatches = useCallback(() => {
    setMatchFail(false);
    apiClient.getMyRoommateMatches().then((r: any) => setMatches({ pending: r?.pending ?? [], matched: r?.matched ?? [] })).catch(() => setMatchFail(true));
  }, []);
  useEffect(() => { loadMine(); loadMatches(); }, [loadMine, loadMatches]);

  const load = useCallback(async (next: number) => {
    const id = ++turn.current;
    setState('loading');
    if (next === 1) setPeople(null);
    try {
      const r: any = await apiClient.searchRoommates({ page: next, limit: 12, ...(mode !== 'all' ? { mode } : {}), ...(budget ? { maxBudget: Number(budget) } : {}) });
      if (id !== turn.current) return;
      setPeople((was) => (next === 1 ? r?.profiles ?? [] : [...(was ?? []), ...(r?.profiles ?? [])]));
      setPages(r?.totalPages ?? 1); setPage(next); setState('ok');
    } catch { if (id === turn.current) setState('failed'); }
  }, [mode, budget]);
  useEffect(() => { void load(1); }, [load]);

  const flip = async () => {
    setBusy(true);
    try {
      if (mine.isActive) await apiClient.pauseRoommateProfile(); else await apiClient.reactivateRoommateProfile();
      toast.success(mine.isActive ? T.paused : T.resumed);
      setMine({ ...mine, isActive: !mine.isActive });
    } catch { toast.error(T.failed); } finally { setBusy(false); }
  };
  const forMe = (matches?.pending ?? []).filter((m) => String(m.receiverId?._id) === me).length;
  const clear = () => { setMode('all'); setBudget(''); };

  return (
    <Page>
      <h1 className="text-[32px] font-bold leading-tight tracking-[-0.03em] md:text-[42px]">{T.title}</h1>
      <p className="mt-2 max-w-[600px] text-[16px] leading-6 text-ink-muted">{T.sub}</p>

      <div className="mt-7 flex min-h-[92px] flex-wrap items-center gap-4 rounded-[24px] bg-surface-alt p-5">
        {mine === undefined ? <Loader className="mx-auto" /> : (
          <>
            <div className="min-w-[200px] flex-1">
              <p className="text-[16px] font-semibold">{!mine ? T.mineNone : mine.isActive ? T.visible : T.hidden}</p>
              <p className="mt-0.5 text-[14px] text-ink-muted">{mine ? [mine.mode === 'have_room' ? T.have : T.need, mine.campusCity, mine.preferredNeighborhood].filter(Boolean).join(' · ') : T.mineNoneSub}</p>
            </div>
            {mine && <button type="button" onClick={() => void flip()} disabled={busy} className={cn(smallBtn, 'bg-white')}>{busy && <Loader className="text-current" />}{mine.isActive ? T.pause : T.resume}</button>}
            <button type="button" onClick={() => setForm(true)} className={mine ? cn(smallBtn, 'bg-ink text-white hover:bg-black') : blackBtn}>{mine ? T.edit : T.create}</button>
          </>
        )}
      </div>

      <div className="mt-8"><Chips value={tab} onChange={setTab} items={[{ key: 'browse', label: T.browse }, { key: 'matches', label: T.matches, ...(forMe ? { count: forMe } : {}) }]} /></div>

      {tab === 'browse' ? (
        <>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <Select value={mode} onChange={(e) => setMode(e.target.value as Mode)} aria-label={T.looking} className="h-11 rounded-full border border-line-strong px-4 text-[15px] sm:w-[220px]">
              <option value="all">{T.all}</option><option value="need_room">{T.needs}</option><option value="have_room">{T.has}</option>
            </Select>
            <Select value={budget} onChange={(e) => setBudget(e.target.value)} aria-label={T.budget} className="h-11 rounded-full border border-line-strong px-4 text-[15px] sm:w-[220px]">
              <option value="">{T.anyBudget}</option>
              {BUDGETS.map((b) => <option key={b} value={b}>{T.upTo(b.toLocaleString(locale))}</option>)}
            </Select>
          </div>
          <div className="mt-6">
            {state === 'failed' && !people?.length ? <Empty art="wifi" title={T.loadFailed} sub={T.loadFailedSub} action={T.retry} onClick={() => void load(1)} />
              : !people ? <Skeleton rows={3} height={200} />
                : !people.length ? <Empty art="people" title={T.none} sub={T.noneSub} {...(mode !== 'all' || budget ? { action: T.clear, onClick: clear } : {})} />
                  : (
                    <>
                      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{people.map((p) => <Mate key={p._id} p={p} onSent={loadMatches} />)}</ul>
                      {page < pages && <div className="mt-8 flex justify-center"><button type="button" disabled={state === 'loading'} onClick={() => void load(page + 1)} className={quietBtn}>{state === 'loading' && <Loader className="text-current" />}{T.more}</button></div>}
                    </>
                  )}
          </div>
        </>
      ) : (
        <div className="mt-6">
          {matchFail ? <Empty art="wifi" title={T.loadFailed} sub={T.loadFailedSub} action={T.retry} onClick={loadMatches} />
            : !matches ? <Skeleton rows={3} />
              : !matches.matched.length && !matches.pending.length ? <Empty art="chat" title={T.noMatches} sub={T.noMatchesSub} />
                : (
                  <>
                    {!!matches.matched.length && <List title={T.confirmed}>{matches.matched.map((m) => <Match key={m._id} m={m} me={me} onChange={loadMatches} />)}</List>}
                    {!!matches.pending.length && <List title={T.waiting}>{matches.pending.map((m) => <Match key={m._id} m={m} me={me} onChange={loadMatches} />)}</List>}
                  </>
                )}
        </div>
      )}
      {form && <RoommateForm profile={mine} city={city} onClose={() => setForm(false)} onSaved={loadMine} />}
    </Page>
  );
}

function Mate({ p, onSent }: { p: any; onSent: () => void }) {
  const { lang, locale } = useAppText();
  const T = MATE_TEXT[lang];
  const [state, setState] = useState<'' | 'sending' | 'sent'>('');
  const name = p.userId?.name || T.student;
  const go = async () => {
    setState('sending');
    try {
      const r: any = await apiClient.expressRoommateInterest(p.userId._id);
      setState('sent'); onSent();
      toast.success(r?.status === 'matched' ? T.accepted : T.sentTo(name));
    } catch (e: any) { setState(''); toast.error(e?.response?.data?.message || T.failed); }
  };
  const tags = [p.sleepSchedule, p.cleanlinessLevel, p.socialHabit, p.studyHabit].map((v) => T.values[v]).filter(Boolean);
  if (p.isSmoker) tags.push(T.smoker);
  if (p.hasPet) tags.push(T.pet);
  return (
    <li className="flex flex-col rounded-[24px] border border-line p-5">
      <div className="flex items-center gap-3.5">
        <Person name={name} photo={p.userId?.profilePicture} size={56} verified />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-semibold">{name}</p>
          <p className="flex items-center gap-1 text-[14px] text-ink-muted"><MapPin className="h-4 w-4 shrink-0" /><span className="truncate">{[p.preferredNeighborhood, p.campusCity].filter(Boolean).join(', ')}</span></p>
        </div>
      </div>
      <p className="mt-4 text-[14px] font-semibold">{p.mode === 'have_room' ? T.has : T.needs}{p.compatibilityScore !== undefined && <span className="font-normal text-ink-muted"> · {T.match(Math.round(p.compatibilityScore))}</span>}</p>
      {p.bio && <p className="mt-1.5 line-clamp-3 text-[15px] leading-6">{p.bio}</p>}
      <p className="mt-3 flex flex-wrap gap-1.5">{tags.map((x) => <span key={x} className="rounded-full bg-surface-hover px-3 py-1 text-[13px] font-medium">{x}</span>)}</p>
      {p.mode === 'have_room' && p.propertyId?._id && <Link href={`/${lang}/properties/${p.propertyId._id}`} className="mt-3 truncate text-[14px] font-semibold underline underline-offset-4">{p.propertyId.title}</Link>}
      <div className="mt-auto flex items-end justify-between gap-3 pt-5">
        <p className="text-[14px] leading-5 text-ink-muted">
          <span className="block text-[16px] font-bold text-ink">{Number(p.budgetPerPersonMax ?? 0).toLocaleString(locale)} FCFA</span>
          {p.moveInDate ? `${T.moveIn} ${new Date(p.moveInDate).toLocaleDateString(locale, { month: 'short', year: 'numeric', ...dayZone(p.moveInDate) })}` : T.perMonth}
        </p>
        <button type="button" onClick={() => void go()} disabled={!!state || !p.userId?._id} className={cn(smallBtn, 'bg-ink text-white hover:bg-black')}>{state === 'sending' && <Loader className="text-current" />}{state === 'sent' ? T.sent : T.interested}</button>
      </div>
    </li>
  );
}

function Match({ m, me, onChange }: { m: any; me: string; onChange: () => void }) {
  const { lang, locale } = useAppText();
  const T = MATE_TEXT[lang];
  const [busy, setBusy] = useState<'' | 'yes' | 'no'>('');
  const sentByMe = String(m.initiatorId?._id) === me;
  const other = sentByMe ? m.receiverId : m.initiatorId;
  const profile = sentByMe ? m.receiverProfileId : m.initiatorProfileId;
  const answer = async (yes: boolean) => {
    setBusy(yes ? 'yes' : 'no');
    try {
      if (yes) await apiClient.acceptRoommateMatch(m._id); else await apiClient.rejectRoommateMatch(m._id);
      toast.success(yes ? T.accepted : T.declined); onChange();
    } catch (e: any) { toast.error(e?.response?.data?.message || T.failed); } finally { setBusy(''); }
  };
  return (
    <div className="flex flex-wrap items-center gap-4 px-5 py-4">
      <Person name={other?.name || T.student} photo={other?.profilePicture} size={52} verified />
      <div className="min-w-[150px] flex-1">
        <p className="text-[16px] font-semibold">{other?.name || T.student}</p>
        <p className="text-[14px] text-ink-muted">{m.status === 'matched' ? [profile?.campusCity, profile?.budgetPerPersonMax && `${Number(profile.budgetPerPersonMax).toLocaleString(locale)} FCFA`].filter(Boolean).join(' · ') : sentByMe ? T.waitingFor : T.wants}</p>
      </div>
      {m.status === 'matched' ? <Link href={`/${lang}/dashboard/message${m.chatRoomId ? `?conversation=${m.chatRoomId}` : ''}`} className={cn(smallBtn, 'bg-ink text-white hover:bg-black')}>{T.chat}</Link>
        : !sentByMe && (
          <span className="flex gap-2">
            <button type="button" disabled={!!busy} onClick={() => void answer(false)} className={smallBtn}>{busy === 'no' && <Loader className="text-current" />}{T.decline}</button>
            <button type="button" disabled={!!busy} onClick={() => void answer(true)} className={cn(smallBtn, 'bg-ink text-white hover:bg-black')}>{busy === 'yes' && <Loader className="text-current" />}{T.accept}</button>
          </span>
        )}
    </div>
  );
}
