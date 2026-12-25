'use client';

// Add or edit a listing, one question at a time, like the app's wizard.
// Editing: every step is open from the tabs, and saving is possible from any of them.
import { TimeInput } from '@/components/ui/controls';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Bath, Bed, Cctv, CloudFog, Coffee, ConciergeBell, Accessibility, Building, Cross, Droplets, Dumbbell, Fence, FireExtinguisher, KeyRound, Monitor, Plane, ShieldCheck, Snowflake, Sofa, SprayCan, Star, Sun, Trees, Tv, Utensils, WashingMachine, Waves, Wifi, Zap, type AppIcon } from '@/components/icons';
import { blackBtn, field, quietBtn } from '@/components/account/ui';
import { Art, type ArtName } from '@/components/brand/Art';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { confirmAction } from '@/components/feedback/confirm';
import { done, failed, warn } from '@/components/feedback/notify';
import { useCurrency } from '@/hooks/useCurrency';
import { useAppText } from '@/lib/app-text';
import { sized } from '@/lib/img';
import { AMENITY_GROUPS, blankListing, cheapest, hotelForm, MIN_PHOTOS, missingIn, stepsOf, TYPES, WORK_TYPES, type ListingForm, type Photo, type Step } from '@/lib/listing-form';
import { saveListing } from '@/lib/listing-save';
import { cn } from '@/lib/utils';
import { Block, Counter, Labeled, Num, Photos, SwitchRow, Tick } from './parts';
import { LiveRoomTypes, RoomTypes } from './Rooms';
import { StudentFields } from './StudentFields';
import { AMENITY, FORM, TYPE } from './texts';
import { PlaceStep } from './PlaceStep';
import { WizardFrame } from './WizardFrame';

const ICON: Record<string, AppIcon> = { wifi: Wifi, kitchen: Utensils, ac: Snowflake, tv: Tv, washer: WashingMachine, workspace: Monitor, furnished: Sofa, pool: Waves, gym: Dumbbell, garden: Trees, balcony: Fence, elevator: Building, generator: Zap, watertank: Droplets, solar: Sun, guard: ShieldCheck, smoke: CloudFog, extinguisher: FireExtinguisher, firstaid: Cross, cctv: Cctv, breakfast: Coffee, concierge: ConciergeBell, transfer: Plane, housekeeping: SprayCan, wheelchair: Accessibility, selfcheckin: KeyRound };
const DRAFT = 'hh_listing_draft';

export default function ListingWizard({ userId, id, initial, forHost }: { userId: string; id?: string; initial?: ListingForm; forHost?: { id: string; name: string } }) {
  const { lang } = useAppText();
  const T = FORM[lang];
  const router = useRouter();
  const { formatMoney } = useCurrency();
  const editing = !!id;
  const [f, setF] = useState<ListingForm>(() => initial ?? blankListing());
  const [step, setStep] = useState<Step>('kind');
  const [seen, setSeen] = useState(false);
  const [kept, setKept] = useState(false);
  const [busy, setBusy] = useState('');
  const [end, setEnd] = useState<{ approved: boolean } | null>(null);
  // What the server already has, so a retry sends only the rest
  const sent = useRef<{ id: string; before: Photo[]; tries: number }>({ id: id ?? '', before: initial?.photos ?? [], tries: 0 });
  const clean = useRef(JSON.stringify(initial ?? null));
  const set = useCallback((x: Partial<ListingForm>) => setF((o) => ({ ...o, ...x })), []);
  // A draft belongs to one person, and to one host when an admin prepares it
  const draftKey = `${DRAFT}:${userId}:${forHost?.id ?? ''}`;

  useEffect(() => {
    if (editing) return;
    try {
      localStorage.removeItem('horohouse_property_draft'); // left by the old form, not tied to an account
      const d = JSON.parse(localStorage.getItem(draftKey) ?? 'null');
      if (d?.f) { setF({ ...blankListing(), ...d.f, photos: [], rooms: (d.f.rooms ?? []).map((r: any) => ({ ...r, photos: [] })) }); sent.current.id = d.id ?? ''; setKept(true); }
    } catch { /* a broken draft is ignored */ }
  }, [editing, draftKey]);
  const keep = useCallback((x: ListingForm) => {
    if (editing) return;
    try { localStorage.setItem(draftKey, JSON.stringify({ f: { ...x, photos: [], rooms: x.rooms.map((r) => ({ ...r, photos: [] })) }, id: sent.current.id })); } catch { /* storage full */ }
  }, [editing, draftKey]);
  useEffect(() => {
    if (editing || end || (!f.type && !f.title)) return;
    const i = setTimeout(() => keep(f), 800);
    return () => clearTimeout(i);
  }, [f, editing, end, keep]);

  const steps = useMemo(() => stepsOf(f).filter((s) => !editing || s !== 'review'), [f, editing]);
  const at = Math.max(0, steps.indexOf(step));
  const now = steps[at];
  const need = editing ? Math.max(1, Math.min(MIN_PHOTOS, initial?.photos.length || 1)) : MIN_PHOTOS;
  const lacks = (s: Step) => missingIn(s, f, editing, need);
  const why = (s: Step) => { const m = lacks(s); return m ? T.need[m].replace('{n}', String(need)) : ''; };
  const hotel = hotelForm(f); const short = f.listingType === 'short_term';
  const top = useRef<HTMLDivElement>(null);
  const go = (s: Step) => { setStep(s); setSeen(false); top.current?.scrollTo({ top: 0 }); };
  const changed = editing && JSON.stringify(f) !== clean.current;
  useEffect(() => {
    if (!changed) return;
    const stop = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', stop);
    return () => window.removeEventListener('beforeunload', stop);
  }, [changed]);

  const next = () => { if (lacks(now)) { setSeen(true); return; } go(steps[at + 1]); };
  const exit = async () => {
    if (changed && !(await confirmAction({ title: T.lose, body: T.loseSub, yes: T.leaveYes, no: T.stay, danger: true }))) return;
    keep(f);
    router.push(editing ? '/dashboard/property' : '/dashboard');
  };
  const save = async () => {
    const bad = steps.find((s) => lacks(s));
    if (bad) { setStep(bad); setSeen(true); warn(FORM.en.need[lacks(bad)!].replace('{n}', String(need)), FORM.fr.need[lacks(bad)!].replace('{n}', String(need))); return; }
    setBusy(T.saving);
    try {
      const r = await saveListing(f, {
        id: sent.current.id || undefined, before: sent.current.before, again: sent.current.tries > 0, wasStudent: !!initial?.student.enabled, forHost: forHost?.id,
        report: (x, saved) => { sent.current.id = saved; sent.current.before = x.photos.filter((p) => p.publicId); setF(x); keep(x); },
        step: (w, a = 0, b = 0) => setBusy(w === 'photos' ? T.sendingPhotos.replace('{a}', String(a)).replace('{b}', String(b)) : w === 'rooms' ? T.sendingRooms.replace('{a}', String(a + 1)).replace('{b}', String(b)) : T.saving),
      });
      if (r.studentFailed) warn(FORM.en.studentFailed, FORM.fr.studentFailed);
      if (editing) { done(FORM.en.saved, FORM.fr.saved); router.push('/dashboard/property'); return; }
      try { localStorage.removeItem(draftKey); } catch { /* nothing to do */ }
      setEnd({ approved: r.approved });
    } catch (e) {
      failed(e);
      if (!editing && sent.current.id) warn(FORM.en.keepGoing, FORM.fr.keepGoing);
      sent.current.tries += 1;
    } finally { setBusy(''); }
  };
  const restart = () => { try { localStorage.removeItem(draftKey); } catch { /* nothing to do */ } sent.current = { id: '', before: [], tries: 0 }; setF(blankListing()); setKept(false); setEnd(null); go('kind'); };

  if (end) {
    const [title, sub] = forHost ? [T.hostTitle, T.hostSub] : end.approved ? [T.okTitle, T.okSub] : [T.doneTitle, T.doneSub];
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-white px-6 text-center text-ink">
        <Art name="house" size={170} priority /><h1 className="mt-6 text-[30px] font-bold tracking-[-0.03em]">{title}</h1><p className="mt-2 max-w-[420px] text-[16px] leading-6 text-ink-muted">{sub}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3"><Link href={forHost ? '/dashboard/admin/publish-for-host' : '/dashboard/property'} className={blackBtn}>{forHost ? T.leave : T.toList}</Link>{!forHost && <button type="button" onClick={restart} className={quietBtn}>{T.another}</button>}</div>
      </div>
    );
  }

  const screen: Record<Step, () => ReactNode> = {
    kind: () => (
      <>
        {editing && !initial?.listingType && <p className="mb-5 rounded-[18px] bg-[#FFF5E6] px-5 py-4 text-[15px] text-[#8A4B00]">{T.gone}</p>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {([['short_term', 'moon', T.short, T.shortSub], ['rent', 'key', T.rent, T.rentSub]] as ['short_term' | 'rent', ArtName, string, string][]).map(([k, art, a, b]) => (
            <button key={k} type="button" aria-pressed={f.listingType === k} onClick={() => set({ listingType: k, ...(k === 'rent' && hotel ? { type: '' } : {}), ...(k === 'short_term' && WORK_TYPES.includes(f.type) ? { type: '' } : {}) })} className={cn('flex items-center gap-4 rounded-[24px] border p-5 text-left transition-colors sm:flex-col sm:items-start', f.listingType === k ? 'border-ink ring-1 ring-ink' : 'border-line-strong hover:border-ink')}><ArtIcon name={art} size={60} /><span><span className="block text-[17px] font-bold">{a}</span><span className="mt-0.5 block text-[14px] leading-5 text-ink-muted">{b}</span></span></button>
          ))}
          {!editing && <Link href={`/dashboard/hall-form${forHost ? `?forHost=${encodeURIComponent(forHost.id)}&forHostName=${encodeURIComponent(forHost.name)}` : ''}`} className="flex items-center gap-4 rounded-[24px] border border-line-strong p-5 transition-colors hover:border-ink sm:flex-col sm:items-start"><ArtIcon name="balloons" size={60} /><span><span className="block text-[17px] font-bold">{T.hall}</span><span className="mt-0.5 block text-[14px] leading-5 text-ink-muted">{T.hallSub}</span></span></Link>}
        </div>
        {!!f.listingType && <div className="mt-9"><Block title={T.typeOf}><div className="flex flex-wrap gap-2">{[...TYPES.filter((k) => short || !hotelForm({ type: k })), ...(short ? [] : WORK_TYPES)].map((k) => <Tick key={k} on={f.type === k} onClick={() => set({ type: k })}>{TYPE[lang][k]}</Tick>)}</div></Block></div>}
      </>
    ),
    place: () => <PlaceStep f={f} set={set} />,
    size: () => (
      <>
        {!WORK_TYPES.includes(f.type) && (
          <div className="mb-6 rounded-[24px] border border-line px-5">
            {short && <Counter label={T.guests} value={f.guests} min={1} onChange={(guests) => set({ guests })} />}
            <Counter label={T.bedrooms} value={f.bedrooms} onChange={(bedrooms) => set({ bedrooms })} />
            <Counter label={T.beds} value={f.beds} min={1} onChange={(beds) => set({ beds })} />
            <Counter label={T.bathrooms} value={f.bathrooms} max={20} onChange={(bathrooms) => set({ bathrooms })} />
            <Counter label={T.parking} value={f.parking} onChange={(parking) => set({ parking })} />
          </div>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><Num label={T.area} hint={T.optional} unit="m²" value={f.area} onChange={(area) => set({ area })} /><Num label={T.built} hint={T.optional} grouped={false} max={new Date().getFullYear()} value={f.yearBuilt} onChange={(yearBuilt) => set({ yearBuilt })} /></div>
      </>
    ),
    hotel: () => (
      <>
        <div className="flex items-center gap-2">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-label={n === 1 ? T.star1 : T.stars.replace('{n}', String(n))} aria-pressed={f.stars === n} onClick={() => set({ stars: f.stars === n ? 0 : n })} className="p-1"><Star className={cn('h-10 w-10', n <= f.stars ? 'fill-ink text-ink' : 'text-line-strong')} /></button>)}</div>
        <p className="mb-6 mt-2 text-[15px] text-ink-muted">{!f.stars ? T.noStars : f.stars === 1 ? T.star1 : T.stars.replace('{n}', String(f.stars))}</p>
        <div className="rounded-[24px] border border-line px-5"><Counter label={T.parking} value={f.parking} max={500} onChange={(parking) => set({ parking })} /></div>
      </>
    ),
    has: () => <>{(Object.keys(AMENITY_GROUPS) as (keyof typeof AMENITY_GROUPS)[]).filter((g) => g !== 'services' || short).map((g) => <Block key={g} title={T[g]}><div className="flex flex-wrap gap-2">{AMENITY_GROUPS[g].map((k) => <Tick key={k} icon={ICON[k]} on={f.has.includes(k)} onClick={() => set({ has: f.has.includes(k) ? f.has.filter((x) => x !== k) : [...f.has, k] })}>{AMENITY[lang][k]}</Tick>)}</div></Block>)}</>,
    rooms: () => (id ? <LiveRoomTypes listingId={id} price={f.price} onPrice={(price) => { clean.current = JSON.stringify({ ...JSON.parse(clean.current), price }); set({ price }); }} /> : <RoomTypes rooms={f.rooms} onChange={(rooms) => set({ rooms })} />),
    photos: () => <Photos photos={f.photos} need={need} onChange={(photos) => set({ photos })} />,
    text: () => (
      <div className="space-y-5">
        <Labeled label={T.title} hint={`${f.title.length}/100`}><input value={f.title} maxLength={100} onChange={(e) => set({ title: e.target.value })} placeholder={T.titlePh} className={field} /></Labeled>
        <Labeled label={T.desc} hint={`${f.description.length}/5000`}><textarea rows={9} maxLength={5000} value={f.description} onChange={(e) => set({ description: e.target.value })} placeholder={T.descPh} className={cn(field, 'h-auto py-3.5 leading-6')} /></Labeled>
      </div>
    ),
    price: () => (
      <div className="space-y-5">
        {hotel ? <p className="rounded-[18px] bg-surface-alt px-5 py-4 text-[15px] leading-6">{cheapest(f.rooms) || f.price ? T.hotelPrice.replace('{x}', formatMoney(cheapest(f.rooms) || f.price)) : T.hotelPrice0}</p>
          : (
            <label className="block"><span className="text-[15px] font-semibold">{short ? T.perNight : T.perMonth}</span>
              <span className="mt-1 flex items-baseline gap-3 border-b-2 border-line-strong pb-2 focus-within:border-ink"><input inputMode="numeric" value={f.price ? f.price.toLocaleString('fr-FR') : ''} placeholder="0" onChange={(e) => set({ price: Math.min(999_999_999, Number(e.target.value.replace(/\D/g, '')) || 0) })} className="w-full min-w-0 bg-transparent text-[44px] font-bold tracking-[-0.03em] outline-none placeholder:text-line-strong" /><span className="text-[20px] font-semibold text-ink-muted">FCFA</span></span>
            </label>
          )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {short ? (
            <><Num className="sm:col-span-2" label={T.cleaning} hint={T.optional} unit="FCFA" value={f.cleaningFee} onChange={(cleaningFee) => set({ cleaningFee })} /><Num label={T.weekly} hint={T.optional} unit="%" max={90} value={f.weekly} onChange={(weekly) => set({ weekly })} /><Num label={T.monthly} hint={T.optional} unit="%" max={90} value={f.monthly} onChange={(monthly) => set({ monthly })} /></>
          ) : <><Num label={T.deposit} hint={T.optional} unit="FCFA" value={f.deposit} onChange={(deposit) => set({ deposit })} /><Num label={T.charges} hint={T.optional} unit="FCFA" value={f.charges} onChange={(charges) => set({ charges })} /></>}
        </div>
      </div>
    ),
    rules: () => (
      <>
        <div className="grid grid-cols-2 gap-4"><Labeled label={T.checkIn}><TimeInput value={f.checkIn} onChange={(e) => e.target.value && set({ checkIn: e.target.value })} className={field} /></Labeled><Labeled label={T.checkOut}><TimeInput value={f.checkOut} onChange={(e) => e.target.value && set({ checkOut: e.target.value })} className={field} /></Labeled></div>
        <div className="mt-6 rounded-[24px] border border-line px-5"><Counter label={T.min} value={f.minNights} min={1} max={90} text={f.minNights === 1 ? T.night1 : T.nights.replace('{n}', String(f.minNights))} onChange={(minNights) => set({ minNights })} /><div className="py-4"><Num label={T.max} unit={T.nights.replace('{n} ', '')} max={365} value={f.maxNights} onChange={(maxNights) => set({ maxNights })} /></div></div>
        <div className="mt-9"><Block title={T.cancel}><div className="space-y-2.5" role="radiogroup">{['flexible', 'moderate', 'strict'].map((k) => <button key={k} type="button" role="radio" aria-checked={f.cancellation === k} onClick={() => set({ cancellation: k })} className={cn('flex w-full items-center gap-4 rounded-[20px] border p-4 text-left', f.cancellation === k ? 'border-ink ring-1 ring-ink' : 'border-line-strong hover:border-ink')}><span className="flex-1"><span className="block text-[16px] font-semibold">{T.policy[k]}</span><span className="block text-[14px] leading-5 text-ink-muted">{T.policySub[k]}</span></span><span className={cn('h-5 w-5 shrink-0 rounded-full border', f.cancellation === k ? 'border-[6px] border-ink' : 'border-field')} /></button>)}</div></Block></div>
        <div className="mt-6 rounded-[24px] border border-line px-5"><SwitchRow label={T.instant} sub={T.instantSub} on={f.instant} onChange={(instant) => set({ instant })} /><SwitchRow label={T.pets} on={f.pets} onChange={(pets) => set({ pets })} /><SwitchRow label={T.smoking} on={f.smoking} onChange={(smoking) => set({ smoking })} /><SwitchRow label={T.parties} on={f.parties} onChange={(parties) => set({ parties })} /></div>
      </>
    ),
    student: () => <StudentFields value={f.student} onChange={(student) => set({ student })} home={f.lat !== null && f.lng !== null ? { lat: f.lat, lng: f.lng } : null} />,
    review: () => {
      const price = hotel ? cheapest(f.rooms) : f.price;
      return (
        <>
          <div className="overflow-hidden rounded-[28px] border border-line shadow-soft sm:flex">
            <span className="block aspect-[16/10] bg-surface-alt sm:aspect-auto sm:w-[46%]">{f.photos[0] && <img src={f.photos[0].file ? f.photos[0].url : sized(f.photos[0].url, 700)} alt="" className="h-full w-full object-cover" />}</span>
            <div className="flex-1 p-6"><p className="text-[14px] text-ink-muted">{TYPE[lang][f.type]} · {[f.neighborhood, f.city].filter(Boolean).join(', ')}</p><p className="mt-1 text-[22px] font-bold leading-tight tracking-[-0.02em]">{f.title || T.noTitle}</p>{!hotel && !WORK_TYPES.includes(f.type) && <p className="mt-3 flex gap-5 text-[15px]"><span className="flex items-center gap-1.5"><Bed className="h-5 w-5" />{f.bedrooms}</span><span className="flex items-center gap-1.5"><Bath className="h-5 w-5" />{f.bathrooms}</span></p>}<p className="mt-4 text-[17px]"><b>{formatMoney(price)}</b> <span className="text-ink-muted">{short ? T.nightU : T.month}</span></p></div>
          </div>
          <ul className="mt-6 divide-y divide-line rounded-[24px] border border-line">{steps.filter((s) => s !== 'review').map((s) => { const m = why(s); return <li key={s} className="flex items-center gap-4 px-5 py-3.5"><span className="min-w-0 flex-1"><span className="block text-[16px] font-semibold">{T.step[s]}</span>{m && <span className="block text-[14px] text-destructive">{m}</span>}</span><button type="button" onClick={() => go(s)} className="text-[14px] font-semibold underline underline-offset-2">{T.edit}</button></li>; })}</ul>
        </>
      );
    },
  };

  return (
    <WizardFrame editing={editing} steps={steps.map((s) => ({ id: s, name: T.step[s], bad: !!lacks(s) }))} at={at} go={(i) => go(steps[i])} scroll={top} busy={busy} changed={changed}
      title={T.head[now]} intro={T.intro[now].replace('{n}', String(need))} why={seen || editing ? why(now) : ''} onExit={() => void exit()} onNext={next} onSave={() => void save()}
      note={<>
        {forHost && <p className="mb-6 rounded-[18px] bg-[#FFF5E6] px-5 py-4 text-[15px] leading-6 text-[#8A4B00]">{T.forHost.replace('{x}', forHost.name || T.theHost)}</p>}
        {kept && at === 0 && <p className="mb-6 rounded-[18px] bg-surface-alt px-5 py-4 text-[15px] leading-6">{T.draft} <button type="button" onClick={restart} className="font-semibold underline underline-offset-2">{T.fresh}</button></p>}
      </>}>
      {screen[now]()}
    </WizardFrame>
  );
}
