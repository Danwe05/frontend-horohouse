'use client';

// Scholarships, as in the app: what's open, then For you / All (search and filters) / Saved
// (grouped by deadline, with document progress).
import { Loader } from '@/components/brand/Loader';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Heart, Search } from '@/components/icons';
import { Empty, field as fieldBox, LoginFirst, Page, quietBtn, useSignedIn } from '@/components/account/ui';
import { Art } from '@/components/brand/Art';
import { Chips } from '@/components/dashboard/DashPage';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import {
  deadlineLabel, levelsForStudy, loadDocs, schText, scholarshipsApi, SCHOLARSHIP_LEVELS,
  type Scholarship, type ScholarshipLevel,
} from '@/lib/scholarships';

type Tab = 'matched' | 'all' | 'saved';
const PAGE = 20;

export default function ScholarshipsPage() {
  const { locale } = useParams<{ locale: string }>();
  const T = schText(locale);
  const { isAuthenticated } = useAuth() as any;
  const { ready, user } = useSignedIn();
  const [tab, setTab] = useState<Tab>('matched');
  const [items, setItems] = useState<Scholarship[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [summary, setSummary] = useState<{ open: number; closingSoon: number } | null>(null);
  const [profile, setProfile] = useState<{ studyLevel?: string; faculty?: string } | null>(null);
  const [q, setQ] = useState('');
  const [level, setLevel] = useState<ScholarshipLevel | null>(null);
  const [field, setField] = useState('');
  const [fullyFunded, setFullyFunded] = useState(false);
  const [within, setWithin] = useState<30 | 90 | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    scholarshipsApi.summary().then(setSummary).catch(() => undefined);
    scholarshipsApi.myProfile().then(setProfile);
  }, [isAuthenticated]);

  const reqId = useRef(0);
  const load = useCallback(async (next = 1) => {
    const id = ++reqId.current;
    setFailed(false);
    setLoading(true);
    try {
      if (tab === 'saved') {
        const list = await scholarshipsApi.saved();
        if (id !== reqId.current) return;
        setItems(Array.isArray(list) ? list : []); setTotal(list?.length ?? 0); setPage(1);
      } else {
        const res = await scholarshipsApi.list(tab === 'matched'
          ? { matched: true, page: next, limit: PAGE }
          : { q: q.trim() || undefined, level: level ?? undefined, field: field.trim() || undefined, fullyFunded, withinDays: within ?? undefined, page: next, limit: PAGE });
        if (id !== reqId.current) return;
        const got = res?.items ?? [];
        setItems((prev) => (next === 1 ? got : [...prev, ...got])); setTotal(res?.total ?? got.length); setPage(next);
      }
    } catch {
      if (id === reqId.current) setFailed(true);
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [tab, q, level, field, fullyFunded, within]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const h = setTimeout(() => load(1), q || field ? 350 : 0);
    return () => clearTimeout(h);
  }, [load, q, field, isAuthenticated]);

  const toggleSave = async (s: Scholarship) => {
    if (!isAuthenticated) { toast(T.signIn); return; }
    const next = !s.saved;
    setItems((prev) => (tab === 'saved' && !next ? prev.filter((x) => x._id !== s._id) : prev.map((x) => (x._id === s._id ? { ...x, saved: next } : x))));
    try { if (next) await scholarshipsApi.save(s._id); else await scholarshipsApi.unsave(s._id); }
    catch { setItems((prev) => prev.map((x) => (x._id === s._id ? { ...x, saved: !next } : x))); }
  };

  const groups = useMemo(() => {
    if (tab !== 'saved') return [{ label: '', list: items }];
    return [
      { label: T.week, list: items.filter((s) => s.daysLeft !== null && s.daysLeft <= 7) },
      { label: T.month, list: items.filter((s) => s.daysLeft !== null && s.daysLeft > 7 && s.daysLeft <= 30) },
      { label: T.later, list: items.filter((s) => s.daysLeft === null || s.daysLeft > 30) },
    ].filter((g) => g.list.length);
  }, [items, tab, T]);

  const anyFilter = !!(q.trim() || level || field.trim() || fullyFunded || within);
  const clear = () => { setQ(''); setLevel(null); setField(''); setFullyFunded(false); setWithin(null); };
  const myLevel = levelsForStudy(profile?.studyLevel)[0];
  const chip = (on: boolean, label: string, onClick: () => void) => (
    <button key={label} onClick={onClick} aria-pressed={on}
      className={cn('h-10 px-4 rounded-full border text-[14px] font-medium whitespace-nowrap transition-colors', on ? 'bg-ink text-white border-ink' : 'border-line-strong hover:border-ink')}>{label}</button>
  );

  // The server only answers people with an account
  if (ready && !user) return <Page><LoginFirst art="cap" title={T.title} sub={T.subtitle} /></Page>;
  return (
    <Page>
        <header className="mb-7 flex items-center justify-between gap-6">
          <div>
            <h1 className="text-[32px] font-bold leading-tight tracking-[-0.03em] md:text-[42px]">{T.title}</h1>
            <p className="mt-2 text-[16px] leading-6 text-ink-muted">{T.subtitle}</p>
            {summary && <p className="mt-2 text-[15px] font-semibold">{T.open(summary.open)}{summary.closingSoon ? ` · ${T.soon(summary.closingSoon)}` : ''}</p>}
          </div>
          <Art name="cap" size={104} className="hidden shrink-0 sm:block" />
        </header>
        {isAuthenticated && <div className="mb-6"><Chips<Tab> value={tab} onChange={setTab} items={(['matched', 'all', 'saved'] as Tab[]).map((k) => ({ key: k, label: T[k] }))} /></div>}

        {tab === 'matched' && (
          <div className="mb-6">
            <p className="text-[14px] text-ink-muted">{T.matchedNote}</p>
            {profile && (!profile.studyLevel || !profile.faculty) && (
              <div className="mt-3 rounded-2xl border border-line p-4 flex flex-wrap items-center justify-between gap-3">
                <span className="text-[14px]">{T.profileBanner}</span>
                <Link href={`/${locale}/account/student`} className="text-[14px] font-semibold underline">{T.completeProfile}</Link>
              </div>
            )}
          </div>
        )}
        {tab === 'saved' && <p className="text-[14px] text-ink-muted mb-6">{T.savedNote}</p>}
        {tab === 'all' && (
          <div className="mb-6 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={T.search}
                className={cn(fieldBox, 'rounded-full pl-11')} />
            </div>
            <div className="flex flex-wrap gap-2">
              {myLevel && chip(level === myLevel, `${T.levels[myLevel]} ✓`, () => setLevel(level === myLevel ? null : myLevel))}
              {SCHOLARSHIP_LEVELS.filter((l) => l !== myLevel).map((l) => chip(level === l, T.levels[l], () => setLevel(level === l ? null : l)))}
              {chip(fullyFunded, T.fullyFunded, () => setFullyFunded(!fullyFunded))}
              {chip(within === 30, T.within30, () => setWithin(within === 30 ? null : 30))}
              {chip(within === 90, T.within90, () => setWithin(within === 90 ? null : 90))}
              <input value={field} onChange={(e) => setField(e.target.value)} placeholder={T.fieldPh}
                className="h-10 w-full rounded-full border border-line-strong px-4 text-[14px] outline-none placeholder:text-ink-faint focus:border-ink focus:ring-1 focus:ring-ink sm:w-64" />
              {anyFilter && <button onClick={clear} className="h-9 px-3 text-[14px] font-semibold underline">{T.clear}</button>}
            </div>
          </div>
        )}

        {failed ? <Empty art="wifi" title={T.failed} action={T.retry} onClick={() => void load(1)} />
          : loading && !items.length ? <div className="grid gap-4 sm:grid-cols-2">{Array.from({ length: 6 }, (_, i) => <div key={i} className="h-[178px] animate-pulse rounded-[24px] bg-line/70" />)}</div>
            : !items.length ? <Empty art="cap" title={tab === 'saved' ? T.emptySaved : anyFilter ? T.emptyFiltered : T.empty} {...(anyFilter && tab === 'all' ? { action: T.clear, onClick: clear } : {})} /> : (
          <>
            {groups.map((g) => (
              <section key={g.label || 'all'} className="mb-6">
                {g.label && <h2 className="text-[20px] font-bold tracking-[-0.02em] mb-4">{g.label}</h2>}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {g.list.map((s) => <ScholarshipCard key={s._id} s={s} T={T} locale={locale} onSave={() => toggleSave(s)} showDocs={tab === 'saved'} />)}
                </div>
              </section>
            ))}
            {tab !== 'saved' && items.length < total && (
              <div className="flex justify-center mt-4">
                <button disabled={loading} onClick={() => load(page + 1)} className={quietBtn}>
                  {loading && <Loader className="text-current" />}{T.more}
                </button>
              </div>
            )}
          </>
        )}
    </Page>
  );
}

function ScholarshipCard({ s, T, locale, onSave, showDocs }: { s: Scholarship; T: ReturnType<typeof schText>; locale: string; onSave: () => void; showDocs: boolean }) {
  const [docsDone, setDocsDone] = useState<number | null>(null);
  useEffect(() => { if (showDocs) setDocsDone(loadDocs(s._id).filter((i) => i < s.documents.length).length); }, [showDocs, s]);
  const covers = s.coverage?.fullyFunded ? [T.fullyFunded]
    : (['tuition', 'housing', 'allowance', 'flights'] as const).filter((k) => s.coverage?.[k]).map((k) => T.cov[k]);
  const urgent = s.daysLeft !== null && s.daysLeft <= 14;
  const isNew = !!s.createdAt && Date.now() - new Date(s.createdAt).getTime() < 7 * 24 * 3600 * 1000;
  return (
    <div className="relative rounded-[24px] border border-line p-5 transition-colors hover:border-line-strong">
      <Link href={`/${locale}/students/scholarships/${s._id}`} className="absolute inset-0 rounded-2xl" aria-label={s.title} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] text-ink-muted truncate">{s.provider} · {s.destinationCity ? `${s.destinationCity}, ` : ''}{s.destinationCountry}</p>
          <h3 className="text-[18px] font-bold leading-snug tracking-[-0.01em] mt-1 line-clamp-2">{s.title}</h3>
        </div>
        <button onClick={onSave} aria-label={s.saved ? T.unsave : T.saveIt} className="relative z-10 w-9 h-9 rounded-full hover:bg-surface-alt flex items-center justify-center shrink-0">
          <Heart className={cn('w-5 h-5', s.saved ? 'fill-[#E51D53] text-[#E51D53]' : 'text-ink')} />
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5 mt-3">
        {isNew && <span className="px-2.5 py-1 rounded-full bg-ink text-white text-[12px] font-semibold">{T.newTag}</span>}
        {s.match && <span className="px-2.5 py-1 rounded-full bg-ink text-white text-[12px] font-semibold">{T.goodMatch}</span>}
        {covers.map((c) => <span key={c} className="px-2.5 py-1 rounded-full bg-surface-hover text-[12px] font-medium">{c}</span>)}
      </div>
      <div className="flex items-center justify-between mt-4 text-[13px]">
        <span className={cn('font-semibold', urgent ? 'text-destructive' : 'text-ink')}>{deadlineLabel(s, T)}</span>
        {showDocs && docsDone !== null && s.documents.length > 0 && <span className="text-ink-muted">{T.docsProgress(docsDone, s.documents.length)}</span>}
      </div>
    </div>
  );
}
