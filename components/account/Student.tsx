'use client';

// Student profile, as in the app: your school and studies, your student card for the team to check,
// and, for campus ambassadors, the code to share and what it earned.
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Camera, Check, Copy, Share2 } from '@/components/icons';
import { toast } from 'sonner';
import { Loader } from '@/components/brand/Loader';
import { Sheet } from '@/components/brand/Sheet';
import { SchoolPicker } from '@/components/students/SchoolPicker';
import { useAuth } from '@/contexts/AuthContext';
import { useStudentMode } from '@/contexts/StudentModeContext';
import { useCurrency } from '@/hooks/useCurrency';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { CAMPUSES, campusByName } from '@/lib/campuses';
import { errorMessage } from '@/lib/stay';
import { cn } from '@/lib/utils';
import { mayStudy } from './sections';
import { blackBtn, Confirm, Empty, field, quietBtn, Skeleton, smallBtn } from './ui';

type Status = 'unverified' | 'pending' | 'verified' | 'rejected';
type Profile = {
  universityName: string; campusCity?: string; faculty?: string; studyLevel?: string; enrollmentYear?: number;
  verificationStatus: Status; verificationRejectionReason?: string; isAmbassador?: boolean;
};
type Stats = { isAmbassador: boolean; ambassadorCode: string | null; ambassadorEarnings: number; rewardPerLease: number; referrals: { name: string; joinedAt: string; rewarded: boolean }[] };
type Studies = { campus: string | null; faculty: string; level: string; year: number | null };

const LEVELS = ['L1', 'L2', 'L3', 'M1', 'M2', 'PhD', 'BTS', 'other'];
const FIELDS = ['engineering', 'computer_science', 'medicine', 'law', 'economics', 'business', 'sciences', 'agriculture', 'arts', 'education'];
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 10 * 1024 * 1024;
const COLOR: Record<Status, string> = { unverified: 'text-ink-muted', pending: 'text-[#B45309]', verified: 'text-[#008A05]', rejected: 'text-destructive' };
const TEXT = {
  en: { badPhoto: 'Choose a JPG, PNG or WebP photo of 10 MB at most.', sent: 'Student card sent', copied: 'Code copied', copy: 'Copy the code', saved: 'Saved', failed: 'Couldn’t load your student profile' },
  fr: { badPhoto: 'Choisissez une photo JPG, PNG ou WebP de 10 Mo au plus.', sent: 'Carte d’étudiant envoyée', copied: 'Code copié', copy: 'Copier le code', saved: 'Enregistré', failed: 'Impossible de charger votre profil étudiant' },
};
const unwrap = (r: any) => (r?.data !== undefined && !r._id ? r.data : r);
const pill = (on: boolean) => cn('h-10 rounded-full px-4 text-[14px] font-semibold transition-colors', on ? 'bg-ink text-white' : 'bg-surface-hover hover:bg-line');

export default function Student() {
  const { t, lang } = useAppText();
  const T = TEXT[lang];
  const { user, refreshAuth } = useAuth();
  const { refreshStudentProfile } = useStudentMode();
  // undefined: loading. null: no student profile yet
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState<Studies | null>(null);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [moving, setMoving] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try { setProfile(unwrap(await apiClient.getMyStudentProfile())); } catch (e: any) {
      if (e?.response?.status === 404) setProfile(null); else setFailed(true);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (failed) return <Empty art="cap" title={T.failed} action={t('student.retry')} onClick={() => void load()} />;
  if (profile === undefined) return <Skeleton rows={4} />;
  // Hosting and listing accounts keep their role (the API refuses too)
  if (!profile && !mayStudy(user?.role)) return <p className="text-[15px] leading-6 text-ink-muted">{t('student.not_for_hosts')}</p>;

  const school = (id: string | null) => {
    const c = CAMPUSES.find((x) => x.id === id);
    return c ? { universityName: c.name, campusName: c.short, campusCity: c.city, campusLatitude: c.lat, campusLongitude: c.lng } : null;
  };
  const create = async (d: Studies) => {
    const at = school(d.campus);
    if (!at) return;
    setBusy(true);
    try {
      setProfile(unwrap(await apiClient.createStudentProfile({ ...at, ...(d.faculty.trim() && { faculty: d.faculty.trim() }), ...(d.level && { studyLevel: d.level }), ...(d.year && { enrollmentYear: d.year }) })));
      toast.success(T.saved);
      // The account is now a student account: the menus follow
      await refreshAuth().catch(() => undefined);
    } catch (e) { toast.error(errorMessage(e, t('student.save_failed'))); } finally { setBusy(false); }
  };
  const save = async (d: Studies) => {
    if (!profile) return;
    const at = d.campus && CAMPUSES.find((c) => c.id === d.campus)?.name !== profile.universityName ? school(d.campus) : null;
    const body = {
      ...at,
      ...(d.faculty.trim() && d.faculty.trim() !== profile.faculty && { faculty: d.faculty.trim() }),
      ...(d.level && d.level !== profile.studyLevel && { studyLevel: d.level }),
      ...(d.year && d.year !== profile.enrollmentYear && { enrollmentYear: d.year }),
    };
    setBusy(true);
    try {
      if (Object.keys(body).length) { setProfile(unwrap(await apiClient.updateMyStudentProfile(body))); toast.success(T.saved); void refreshStudentProfile(); }
      setDraft(null); setMoving(false);
    } catch (e) { setMoving(false); toast.error(errorMessage(e, t('student.save_failed'))); } finally { setBusy(false); }
  };
  const sendCard = async (f?: File) => {
    if (!f) return;
    if (!TYPES.includes(f.type) || f.size > MAX_BYTES) { toast.error(T.badPhoto); return; }
    setSending(true);
    try { await apiClient.uploadStudentId(f); toast.success(T.sent, { description: t('student.pending_sub') }); await load(); void refreshStudentProfile(); } catch (e) { toast.error(errorMessage(e, t('student.upload_failed'))); } finally { setSending(false); }
  };

  if (!profile) return <NewProfile busy={busy} onCreate={create} />;

  const st = profile.verificationStatus ?? 'unverified';
  const moved = !!draft?.campus && CAMPUSES.find((c) => c.id === draft.campus)?.name !== profile.universityName;
  const level = (l?: string) => (l === 'other' ? t('student.level_other') : l);
  const rows: [string, string | undefined][] = [
    [t('student.your_campus'), profile.universityName], [t('student.faculty'), profile.faculty],
    [t('student.level'), level(profile.studyLevel)], [t('student.year'), profile.enrollmentYear ? String(profile.enrollmentYear) : undefined],
  ];
  const edit = () => setDraft({ campus: campusByName(profile.universityName)?.id ?? null, faculty: profile.faculty ?? '', level: profile.studyLevel ?? '', year: profile.enrollmentYear ?? null });

  return (
    <div className="space-y-10">
      <section className="rounded-[28px] bg-surface-alt p-6 md:p-8">
        <Steps status={st} />
        <p className={cn('mt-6 text-center text-[17px] font-semibold', COLOR[st])}>{t(`student.status_${st}`)}</p>
        {st === 'rejected' && profile.verificationRejectionReason && <p className="mt-1 text-center text-[15px] text-ink-muted">{profile.verificationRejectionReason}</p>}
        {st === 'pending' && <p className="mt-1 text-center text-[15px] text-ink-muted">{t('student.pending_sub')}</p>}
        {st === 'verified' && !profile.isAmbassador && <p className="mx-auto mt-1 max-w-[460px] text-center text-[15px] leading-6 text-ink-muted">{t('student.ambassador_hint')}</p>}
        {(st === 'unverified' || st === 'rejected') && (
          <div className="mt-6 border-t border-line pt-6 text-center">
            <p className="text-[17px] font-semibold">{t('student.card_title')}</p>
            <p className="mx-auto mt-1 max-w-[460px] text-[15px] leading-6 text-ink-muted">{t('student.card_sub')}</p>
            <input ref={input} type="file" accept={TYPES.join(',')} className="hidden" onChange={(e) => { void sendCard(e.target.files?.[0]); e.target.value = ''; }} />
            <button type="button" onClick={() => input.current?.click()} disabled={sending} className={cn(blackBtn, 'mt-5')}>{sending ? <Loader className="text-current" /> : <Camera className="h-[18px] w-[18px]" />}{t('student.choose_photo')}</button>
          </div>
        )}
      </section>

      {profile.isAmbassador && <Ambassador />}

      <section>
        <div className="flex items-center justify-between gap-4"><h2 className="text-[20px] font-bold tracking-[-0.02em]">{t('student.studies_title')}</h2><button type="button" onClick={edit} className={smallBtn}>{t('student.edit')}</button></div>
        <dl className="mt-3 divide-y divide-line border-y border-line">
          {rows.map(([k, v]) => (
            <div key={k} className="py-4"><dt className="text-[14px] text-ink-muted">{k}</dt><dd className="mt-0.5 text-[16px] font-semibold">{v || <button type="button" onClick={edit} className="underline underline-offset-4">{t('student.add_missing')}</button>}</dd></div>
          ))}
        </dl>
        {(!profile.faculty || !profile.studyLevel) && <p className="mt-4 text-[14px] text-ink-muted">{t('student.complete_hint')}</p>}
      </section>

      <Sheet open={!!draft && !moving} onClose={() => setDraft(null)} title={t('student.studies_title')} footer={(
        <div className="flex gap-3">
          <button type="button" onClick={() => setDraft(null)} disabled={busy} className={cn(quietBtn, 'flex-1')}>{t('common.cancel')}</button>
          {/* A new school means a new student card check: say so first */}
          <button type="button" disabled={busy} onClick={() => { if (draft) { if (moved && (st === 'verified' || st === 'pending')) setMoving(true); else void save(draft); } }} className={cn(blackBtn, 'flex-1')}>{busy && <Loader className="text-current" />}{t('student.save')}</button>
        </div>
      )}>
        {draft && <StudiesForm value={draft} onChange={setDraft} />}
        {moved && st === 'verified' && <p className="mt-4 text-[14px] text-[#B45309]">{t('student.move_note')}</p>}
      </Sheet>
      <Confirm open={moving} onClose={() => setMoving(false)} title={t('student.move_title')} body={t('student.move_body', { from: profile.universityName, to: CAMPUSES.find((c) => c.id === draft?.campus)?.name ?? '' })} yes={t('student.move_ok')} no={t('common.cancel')} onYes={() => (draft ? save(draft) : undefined)} />
    </div>
  );
}

function Steps({ status }: { status: Status }) {
  const { t } = useAppText();
  const done = [true, status === 'pending' || status === 'verified', status === 'verified'];
  const now = done.indexOf(false);
  return (
    <ol className="mx-auto flex max-w-[420px] items-start">
      {[t('student.step_profile'), t('student.step_card'), t('student.step_verified')].map((label, i) => (
        <Fragment key={label}>
          {i > 0 && <li aria-hidden className={cn('-mx-5 mt-[17px] h-0.5 flex-1 rounded-full sm:mx-0', done[i] ? 'bg-ink' : 'bg-line-strong')} />}
          <li aria-current={i === now ? 'step' : undefined} className="flex w-[92px] flex-col items-center gap-2 text-center">
            <span className={cn('flex h-9 w-9 items-center justify-center rounded-full text-[14px] font-bold', done[i] ? 'bg-ink text-white' : i === now ? 'border-2 border-ink bg-white' : 'border border-line-strong bg-white text-ink-muted')}>{done[i] ? <Check className="h-4 w-4" /> : i + 1}</span>
            <span className={cn('text-[13px] font-semibold leading-4', !done[i] && i !== now && 'text-ink-muted')}>{label}</span>
          </li>
        </Fragment>
      ))}
    </ol>
  );
}

function StudiesForm({ value, onChange }: { value: Studies; onChange: (s: Studies) => void }) {
  const { t } = useAppText();
  const [picking, setPicking] = useState(false);
  const campus = CAMPUSES.find((c) => c.id === value.campus);
  const thisYear = new Date().getFullYear();
  const head = 'mb-2 block text-[15px] font-semibold';
  return (
    <div className="space-y-6">
      <div>
        <span className={head}>{t('student.your_campus')}</span>
        <button type="button" onClick={() => setPicking(true)} className="flex w-full items-center gap-3 rounded-2xl border border-field bg-white px-4 py-3 text-left hover:border-ink">
          <span className="min-w-0 flex-1">{campus ? <><span className="block text-[16px] font-semibold leading-5">{campus.name}</span><span className="block text-[14px] text-ink-muted">{campus.city}</span></> : <span className="text-[16px] text-ink-faint">{t('student_form.campus_search')}</span>}</span>
          {campus && <span className="text-[14px] font-semibold underline underline-offset-4">{t('student.change')}</span>}
        </button>
        <SchoolPicker open={picking} onClose={() => setPicking(false)} now={{ campus: value.campus ?? undefined }} schoolsOnly onPick={(p) => { if (p.campus) onChange({ ...value, campus: p.campus }); setPicking(false); }} />
      </div>
      <div>
        <label><span className={head}>{t('student.faculty')}</span><input value={value.faculty} maxLength={80} onChange={(e) => onChange({ ...value, faculty: e.target.value })} placeholder={t('student.faculty_placeholder')} className={field} /></label>
        <div className="mt-3 flex flex-wrap gap-2">
          {FIELDS.map((f) => { const label = t(`student.field_${f}`); const on = value.faculty.trim().toLowerCase() === label.toLowerCase(); return <button key={f} type="button" aria-pressed={on} onClick={() => onChange({ ...value, faculty: on ? '' : label })} className={pill(on)}>{label}</button>; })}
        </div>
      </div>
      <div>
        <span className={head}>{t('student.level')}</span>
        <div className="flex flex-wrap gap-2">{LEVELS.map((l) => <button key={l} type="button" aria-pressed={value.level === l} onClick={() => onChange({ ...value, level: value.level === l ? '' : l })} className={pill(value.level === l)}>{l === 'other' ? t('student.level_other') : l}</button>)}</div>
      </div>
      <div>
        <span className={head}>{t('student.year')}</span>
        <div className="flex flex-wrap gap-2">{Array.from({ length: 7 }, (_, i) => thisYear - i).map((y) => <button key={y} type="button" aria-pressed={value.year === y} onClick={() => onChange({ ...value, year: value.year === y ? null : y })} className={pill(value.year === y)}>{y}</button>)}</div>
      </div>
    </div>
  );
}

function NewProfile({ busy, onCreate }: { busy: boolean; onCreate: (s: Studies) => Promise<void> }) {
  const { t } = useAppText();
  const [v, setV] = useState<Studies>({ campus: null, faculty: '', level: '', year: null });
  return (
    <div className="max-w-[640px]">
      <p className="mb-7 text-[15px] leading-6 text-ink-muted">{t('student.intro')}</p>
      <StudiesForm value={v} onChange={setV} />
      <p className="mt-7 text-[14px] leading-5 text-ink-muted">{t('student.role_note')}</p>
      <button type="button" disabled={!v.campus || busy} onClick={() => void onCreate(v)} className={cn(blackBtn, 'mt-5 max-sm:w-full')}>{busy && <Loader className="text-current" />}{t('student.create')}</button>
    </div>
  );
}

function Ambassador() {
  const { t, lang, locale } = useAppText();
  const { formatMoney } = useCurrency();
  const [stats, setStats] = useState<Stats | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => { setFailed(false); apiClient.getAmbassadorStats().then((r: any) => setStats(unwrap(r))).catch(() => setFailed(true)); }, []);
  useEffect(load, [load]);

  if (failed) return <button type="button" onClick={load} className={smallBtn}>{t('student.retry')}</button>;
  if (!stats) return <Skeleton rows={2} height={110} />;
  if (!stats.ambassadorCode) return null;
  const code = stats.ambassadorCode;
  const copy = async () => { try { await navigator.clipboard.writeText(code); toast.success(TEXT[lang].copied); } catch { /* the code can still be selected */ } };
  const share = async () => {
    const text = t('ambassador.share_message', { code });
    if (!navigator.share) { try { await navigator.clipboard.writeText(text); toast.success(TEXT[lang].copied); } catch { /* same */ } return; }
    await navigator.share({ text }).catch(() => undefined); // closed without sharing
  };
  return (
    <section id="ambassador" className="scroll-mt-28">
      <h2 className="text-[20px] font-bold tracking-[-0.02em]">{t('ambassador.title')}</h2>
      <p className="mt-1.5 max-w-[620px] text-[15px] leading-6 text-ink-muted">{t('ambassador.how', { amount: formatMoney(stats.rewardPerLease) })}</p>
      <div className="mt-5 rounded-[28px] bg-ink p-7 text-center text-white">
        <p className="text-[14px] font-semibold text-white/70">{t('ambassador.your_code')}</p>
        <p className="mt-2 select-all break-all text-[26px] font-extrabold tracking-[0.06em] md:text-[34px] md:tracking-[0.08em]">{code}</p>
        <p className="mt-1 text-[14px] text-white/70">{t('ambassador.code_hint')}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => void share()} className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[15px] font-semibold text-ink hover:bg-surface-hover"><Share2 className="h-[18px] w-[18px]" />{t('ambassador.share')}</button>
          <button type="button" onClick={() => void copy()} aria-label={TEXT[lang].copy} title={TEXT[lang].copy} className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"><Copy className="h-[18px] w-[18px]" /></button>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-4">
        {[[formatMoney(stats.ambassadorEarnings), t('ambassador.earned')], [String(stats.referrals.length), t('ambassador.people')]].map(([v, k]) => <div key={k} className="rounded-[24px] bg-surface-alt p-5"><p className="text-[22px] font-bold">{v}</p><p className="mt-0.5 text-[14px] text-ink-muted">{k}</p></div>)}
      </div>
      <Link href={`/${lang}/dashboard/earnings`} className="mt-4 inline-block text-[15px] font-semibold underline underline-offset-4">{t('ambassador.withdraw')}</Link>
      <h3 className="mt-7 text-[17px] font-bold">{t('ambassador.referrals')}</h3>
      {!stats.referrals.length ? <p className="mt-1.5 text-[15px] text-ink-muted">{t('ambassador.none')}</p> : (
        <ul className="mt-2 divide-y divide-line border-y border-line">
          {stats.referrals.map((r, i) => (
            <li key={i} className="flex items-center gap-4 py-3.5">
              <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold">{r.name}</span><span className="block text-[14px] text-ink-muted">{new Date(r.joinedAt).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })}</span></span>
              <span className={cn('text-[14px] font-semibold', r.rewarded ? 'text-[#008A05]' : 'text-ink-muted')}>{r.rewarded ? t('ambassador.rewarded', { amount: formatMoney(stats.rewardPerLease) }) : t('ambassador.waiting')}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
