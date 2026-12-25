'use client';

// One scholarship, as in the app: at a glance, what it covers, "Am I eligible?" against the
// student profile, the document checklist (kept in this browser) and the official link.
import { CheckBox } from '@/components/ui/controls';
import { blackBtn, Empty, LoginFirst, Page, Skeleton, useSignedIn } from '@/components/account/ui';
import { ArtIcon } from '@/components/brand/ArtIcon';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Check, CircleHelp, ExternalLink, Heart, X } from '@/components/icons';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { cn, dayZone } from '@/lib/utils';
import { deadlineLabel, levelsForStudy, loadDocs, saveDocs, schText, scholarshipsApi, type Scholarship } from '@/lib/scholarships';

type Line = { label: string; state: 'yes' | 'no' | 'check'; detail: string };

export default function ScholarshipPage() {
  const { locale, id } = useParams<{ locale: string; id: string }>();
  const T = schText(locale);
  const { isAuthenticated } = useAuth() as any;
  const { ready, user } = useSignedIn();
  const [s, setS] = useState<Scholarship | null>(null);
  const [failed, setFailed] = useState(false);
  const [profile, setProfile] = useState<{ studyLevel?: string; faculty?: string } | null>(null);
  const [done, setDone] = useState<number[]>([]);

  useEffect(() => {
    if (!isAuthenticated) return;
    scholarshipsApi.get(id).then(setS).catch(() => setFailed(true));
    setDone(loadDocs(id));
  }, [id, isAuthenticated]);
  useEffect(() => { if (isAuthenticated) scholarshipsApi.myProfile().then(setProfile); }, [isAuthenticated]);

  if (ready && !user) return <Page><LoginFirst art="cap" title={T.title} sub={T.subtitle} /></Page>;
  if (failed) return <Page><Empty art="cap" title={T.notFound} action={T.back} href={`/${locale}/students/scholarships`} /></Page>;
  if (!s) return <Page><Skeleton rows={4} height={110} /></Page>;

  const fmt = (d: string) => new Date(d).toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', ...dayZone(d) });
  const toggleSave = async () => {
    if (!isAuthenticated) { toast(T.signIn); return; }
    const next = !s.saved;
    setS({ ...s, saved: next });
    try { if (next) await scholarshipsApi.save(s._id); else await scholarshipsApi.unsave(s._id); }
    catch { setS((cur) => (cur ? { ...cur, saved: !next } : cur)); }
  };
  const tick = (i: number) => {
    const next = done.includes(i) ? done.filter((x) => x !== i) : [...done, i];
    setDone(next); saveDocs(s._id, next);
  };

  // "Am I eligible?", the same rules as the app
  const lines: Line[] = [];
  const mine = levelsForStudy(profile?.studyLevel);
  const levelNames = s.levels.map((l) => T.levels[l] ?? l).join(', ');
  if (!s.levels.length) lines.push({ label: T.eLevel, state: 'yes', detail: T.eLevelAny });
  else if (!mine.length) lines.push({ label: T.eLevel, state: 'check', detail: T.eLevelUnknown(levelNames) });
  else if (s.levels.some((l) => mine.includes(l))) lines.push({ label: T.eLevel, state: 'yes', detail: T.eLevelOk(profile?.studyLevel ?? '') });
  else lines.push({ label: T.eLevel, state: 'no', detail: T.eLevelNo(levelNames) });
  const faculty = String(profile?.faculty ?? '').trim().toLowerCase();
  const fields = s.fields.join(', ');
  if (!s.fields.length) lines.push({ label: T.eField, state: 'yes', detail: T.eFieldAny });
  else if (!faculty) lines.push({ label: T.eField, state: 'check', detail: T.eFieldUnknown(fields) });
  else if (s.fields.some((f) => f.toLowerCase().includes(faculty) || faculty.includes(f.toLowerCase()))) lines.push({ label: T.eField, state: 'yes', detail: T.eFieldOk(profile?.faculty ?? '') });
  else lines.push({ label: T.eField, state: 'check', detail: T.eFieldCheck(fields) });
  lines.push(s.eligibleNationalities.length
    ? { label: T.eNat, state: 'check', detail: T.eNatList(s.eligibleNationalities.join(', ')) }
    : { label: T.eNat, state: 'yes', detail: T.eNatAny });

  const covers = (['tuition', 'housing', 'allowance', 'flights'] as const).filter((k) => s.coverage?.fullyFunded || s.coverage?.[k]);
  const urgent = s.daysLeft !== null && s.daysLeft <= 14;
  const box = 'rounded-[24px] border border-line p-5';

  return (
    <main className="min-h-screen bg-white pt-[90px] pb-28">
      <div className="max-w-[820px] mx-auto px-6">
        <Link href={`/${locale}/students/scholarships`} className="inline-flex items-center gap-2 text-[14px] font-semibold mb-6 hover:underline"><ArrowLeft className="w-4 h-4" />{T.back}</Link>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[14px] text-ink-muted">{s.provider}</p>
            <h1 className="mt-1 text-[30px] font-bold leading-[1.12] tracking-[-0.03em] md:text-[40px]">{s.title}</h1>
            <p className={cn('text-[15px] font-semibold mt-2', urgent ? 'text-destructive' : 'text-ink')}>
              {deadlineLabel(s, T)}{s.deadline ? ` · ${T.closesOn(fmt(s.deadline))}` : ''}
            </p>
          </div>
          <button onClick={toggleSave} aria-label={s.saved ? T.unsave : T.saveIt} className="w-11 h-11 rounded-full border border-line flex items-center justify-center shrink-0">
            <Heart className={cn('w-5 h-5', s.saved ? 'fill-[#E51D53] text-[#E51D53]' : '')} />
          </button>
        </div>

        <section className={cn(box, 'mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4')}>
          <div><p className="text-[13px] text-ink-muted">{T.amount}</p><p className="text-[15px] font-semibold">{s.coverage?.amountText || (s.coverage?.fullyFunded ? T.fullyFunded : '—')}</p></div>
          <div><p className="text-[13px] text-ink-muted">{T.country}</p><p className="text-[15px] font-semibold">{s.destinationCity ? `${s.destinationCity}, ` : ''}{s.destinationCountry}</p></div>
          <div><p className="text-[13px] text-ink-muted">{T.eLevel}</p><p className="text-[15px] font-semibold">{levelNames || T.any}</p></div>
          <div><p className="text-[13px] text-ink-muted">{T.language}</p><p className="text-[15px] font-semibold">{s.language || '—'}</p></div>
        </section>

        {s.description && <p className="text-[16px] leading-relaxed text-ink mt-6 whitespace-pre-line">{s.description}</p>}

        <section className="mt-8">
          <h2 className="text-[20px] font-bold tracking-[-0.02em] mb-3">{T.covers}</h2>
          {covers.length ? (
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {covers.map((k) => <li key={k} className="flex items-center gap-2 text-[15px]"><Check className="w-4 h-4 text-ink" />{T.covLong[k]}</li>)}
            </ul>
          ) : <p className="text-[15px] text-ink-muted">{T.seePage}</p>}
        </section>

        <section className="mt-8">
          <h2 className="text-[20px] font-bold tracking-[-0.02em] mb-3">{T.eligible}</h2>
          <ul className={cn(box, 'space-y-3')}>
            {lines.map((l) => (
              <li key={l.label} className="flex items-start gap-3">
                <span className={cn('w-6 h-6 rounded-full flex items-center justify-center shrink-0', l.state === 'yes' ? 'bg-surface-hover text-ink' : l.state === 'no' ? 'bg-[#FDF0EE] text-destructive' : 'bg-surface-hover text-ink')}>
                  {l.state === 'yes' ? <Check className="w-3.5 h-3.5" /> : l.state === 'no' ? <X className="w-3.5 h-3.5" /> : <CircleHelp className="w-3.5 h-3.5" />}
                </span>
                <div><p className="text-[14px] font-semibold">{l.label}</p><p className="text-[14px] text-ink-muted">{l.detail}</p></div>
              </li>
            ))}
          </ul>
          {s.requirements.length > 0 && (
            <>
              <h3 className="text-[16px] font-semibold mt-5 mb-2">{T.requirements}</h3>
              <ul className="list-disc pl-5 space-y-1 text-[15px]">{s.requirements.map((r, i) => <li key={i}>{r}</li>)}</ul>
            </>
          )}
        </section>

        {s.documents.length > 0 && (
          <section className="mt-8">
            <div className="flex items-baseline justify-between gap-3 mb-3">
              <h2 className="text-[20px] font-bold tracking-[-0.02em]">{T.documents}</h2>
              <span className="text-[13px] text-ink-muted">{T.docsProgress(done.filter((i) => i < s.documents.length).length, s.documents.length)}</span>
            </div>
            <ul className={cn(box, 'space-y-1')}>
              {s.documents.map((d, i) => (
                <li key={i}>
                  <label className="flex items-center gap-3 py-2 cursor-pointer">
                    <CheckBox checked={done.includes(i)} onChange={() => tick(i)} />
                    <span className={cn('text-[15px]', done.includes(i) && 'line-through text-ink-muted')}>{d}</span>
                  </label>
                </li>
              ))}
            </ul>
            <p className="text-[13px] text-ink-muted mt-2">{T.docsPrivate}</p>
          </section>
        )}

        {s.destinationCountry && /cameroun|cameroon/i.test(s.destinationCountry) && s.destinationCity && (
          <Link href={`/${locale}/properties?city=${encodeURIComponent(s.destinationCity)}&listingType=rent`} className={cn(box, 'mt-8 flex items-center gap-4 hover:bg-surface-alt')}>
            <ArtIcon name="house-day" size={56} />
            <div><p className="text-[15px] font-semibold">{T.homes(s.destinationCity)}</p><p className="text-[13px] text-ink-muted">{T.homesSub}</p></div>
          </Link>
        )}

        {s.lastCheckedAt && <p className="text-[13px] text-ink-muted mt-8">{T.checked(fmt(s.lastCheckedAt))}</p>}
      </div>

      <div className="fixed bottom-0 inset-x-0 bg-white border-t border-line py-4 z-20">
        <div className="max-w-[820px] mx-auto px-6 flex items-center justify-between gap-4">
          <span className={cn('hidden text-[15px] font-semibold sm:block', urgent ? 'text-destructive' : '')}>{deadlineLabel(s, T)}</span>
          <a href={s.applyUrl} target="_blank" rel="noopener noreferrer" className={cn(blackBtn, 'w-full sm:w-auto')}>
            {T.apply}<ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>
    </main>
  );
}
