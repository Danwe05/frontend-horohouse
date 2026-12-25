'use client';

// Add or edit an event hall, one question at a time: the app's hall questions in the frame of the home form.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Check, Plus, Trash2, type AppIcon } from '@/components/icons';
import { blackBtn, field, quietBtn, smallBtn, Toggle } from '@/components/account/ui';
import { Art, type ArtName } from '@/components/brand/Art';
import { ArtIcon, type IconName } from '@/components/brand/ArtIcon';
import { confirmAction } from '@/components/feedback/confirm';
import { done, failed, warn } from '@/components/feedback/notify';
import { Block, Labeled, Num, Photos, SwitchRow, Tick } from '@/components/listing-form/parts';
import { PlaceStep } from '@/components/listing-form/PlaceStep';
import { FORM } from '@/components/listing-form/texts';
import { WizardFrame } from '@/components/listing-form/WizardFrame';
import { TimeInput } from '@/components/ui/controls';
import { useCurrency } from '@/hooks/useCurrency';
import { useAppText } from '@/lib/app-text';
import { blankHall, HALL_KINDS, hallFrom, hallMissing, realPhone, type HallForm, type HallStep } from '@/lib/hall-form';
import { eventName, HALL_SLOTS, type HallSlot } from '@/lib/halls';
import { sized } from '@/lib/img';
import { HALL_EQUIPMENT_ICONS, HALL_EVENT_ICONS } from '@/lib/listing-details';
import { MIN_PHOTOS, type Photo } from '@/lib/listing-form';
import { saveHall } from '@/lib/listing-save';
import { cn } from '@/lib/utils';
import { HALL } from './texts';

const KIND_ART: Record<string, ArtName> = { party_hall: 'balloons', reception_hall: 'bell', outdoor: 'palm', conference: 'briefcase' };
const SLOT_ART: Record<HallSlot, IconName> = { full_day: 'calendar', day: 'sun', evening: 'moon' };
const flip = (l: string[], x: string) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]);

function Tile({ on, onClick, icon: Icon, children }: { on: boolean; onClick: () => void; icon: AppIcon; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cn('relative flex min-h-[104px] flex-col justify-between gap-3 rounded-[20px] border p-4 text-left transition-colors', on ? 'border-ink bg-surface-alt ring-1 ring-ink' : 'border-line-strong hover:border-ink')}>
      <Icon className="h-7 w-7" /><span className="text-[15px] font-semibold leading-5">{children}</span>
      {on && <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-ink text-white"><Check className="h-4 w-4" /></span>}
    </button>
  );
}
/** A few usual answers; one already saved that isn't among them is shown too */
function Pick<V extends string | number>({ title, options, value, onChange, name }: { title: string; options: V[]; value: V; onChange: (v: V) => void; name: (v: V) => string }) {
  const all = options.includes(value) ? options : [...options, value];
  return <Block title={title}><div className="flex flex-wrap gap-2">{all.map((v) => <Tick key={String(v)} on={v === value} onClick={() => onChange(v)}>{name(v)}</Tick>)}</div></Block>;
}
function Big({ label, unit, value, max, onChange }: { label: string; unit: string; value: number; max: number; onChange: (n: number) => void }) {
  return (
    <span className="flex items-baseline gap-3 border-b-2 border-line-strong pb-2 focus-within:border-ink">
      <input aria-label={label} inputMode="numeric" value={value ? value.toLocaleString('fr-FR') : ''} placeholder="0" onChange={(e) => onChange(Math.min(max, Number(e.target.value.replace(/\D/g, '')) || 0))} className="w-full min-w-0 bg-transparent text-[40px] font-bold tracking-[-0.03em] outline-none placeholder:text-line-strong" />
      <span className="shrink-0 text-[18px] font-semibold text-ink-muted">{unit}</span>
    </span>
  );
}

export default function HallWizard({ userId, phone = '', id, initial, forHost }: { userId: string; /** The account's own number */ phone?: string; id?: string; initial?: HallForm; forHost?: { id: string; name: string } }) {
  const { t, lang } = useAppText();
  const T = FORM[lang]; const H = HALL[lang];
  const router = useRouter();
  const { formatMoney } = useCurrency();
  const editing = !!id;
  const fresh = useCallback((): HallForm => ({ ...blankHall(), phone: realPhone(phone) }), [phone]);
  const [f, setF] = useState<HallForm>(() => initial ?? fresh());
  const [step, setStep] = useState<HallStep>('kind');
  const [seen, setSeen] = useState(false);
  const [kept, setKept] = useState(false);
  const [busy, setBusy] = useState('');
  const [end, setEnd] = useState<{ approved: boolean } | null>(null);
  // What the server already has, so a retry sends only the rest
  const sent = useRef<{ id: string; before: Photo[]; tries: number }>({ id: id ?? '', before: initial?.photos ?? [], tries: 0 });
  const clean = useRef(JSON.stringify(initial ?? null));
  const set = useCallback((x: Partial<HallForm>) => setF((o) => ({ ...o, ...x })), []);
  const setSlot = (s: HallSlot, x: Partial<HallForm['slots'][HallSlot]>) => setF((o) => ({ ...o, slots: { ...o.slots, [s]: { ...o.slots[s], ...x } } }));
  const draftKey = `hh_hall_draft:${userId}:${forHost?.id ?? ''}`;

  useEffect(() => {
    if (editing) return;
    try {
      const d = JSON.parse(localStorage.getItem(draftKey) ?? 'null');
      if (d?.f) { setF({ ...fresh(), ...d.f, photos: [] }); sent.current.id = d.id ?? ''; setKept(true); }
    } catch { /* a broken draft is ignored */ }
  }, [editing, draftKey, fresh]);
  const keep = useCallback((x: HallForm) => {
    if (editing || (!x.kind && !x.title)) return;
    try { localStorage.setItem(draftKey, JSON.stringify({ f: { ...x, photos: [] }, id: sent.current.id })); } catch { /* storage full */ }
  }, [editing, draftKey]);
  useEffect(() => {
    if (editing || end) return;
    const i = setTimeout(() => keep(f), 800);
    return () => clearTimeout(i);
  }, [f, editing, end, keep]);

  // The account's number is used as it is; asked only when there is none, or for someone else
  const ask = editing || !!forHost || !realPhone(phone);
  const steps = useMemo<HallStep[]>(() => ['kind', 'place', 'capacity', 'events', 'has', 'photos', 'text', 'price', 'extras', 'rules', ...(ask ? ['contact' as const] : []), ...(editing ? [] : ['review' as const])], [ask, editing]);
  const at = Math.max(0, steps.indexOf(step));
  const now = steps[at];
  const need = editing ? Math.max(1, Math.min(MIN_PHOTOS, initial?.photos.length || 1)) : MIN_PHOTOS;
  const lacks = (s: HallStep) => hallMissing(s, f, need);
  const why = (s: HallStep) => { const m = lacks(s); return m ? H.need[m].replace('{n}', String(need)) : ''; };
  const top = useRef<HTMLDivElement>(null);
  const go = (s: HallStep) => { setStep(s); setSeen(false); top.current?.scrollTo({ top: 0 }); };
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
    if (bad) { const m = lacks(bad)!; setStep(bad); setSeen(true); warn(HALL.en.need[m].replace('{n}', String(need)), HALL.fr.need[m].replace('{n}', String(need))); return; }
    setBusy(T.saving);
    try {
      const r = await saveHall(f, {
        id: sent.current.id || undefined, before: sent.current.before, again: sent.current.tries > 0, forHost: forHost?.id,
        report: (x, saved) => { sent.current.id = saved; sent.current.before = x.photos.filter((p) => p.publicId); setF(x); keep(x); },
        step: (w, a = 0, b = 0) => setBusy(w === 'photos' ? T.sendingPhotos.replace('{a}', String(a)).replace('{b}', String(b)) : T.saving),
      });
      if (editing) { done(HALL.en.saved, HALL.fr.saved); router.push('/dashboard/property'); return; }
      try { localStorage.removeItem(draftKey); } catch { /* nothing to do */ }
      setEnd({ approved: r.approved });
    } catch (e) {
      failed(e);
      if (!editing && sent.current.id) warn(FORM.en.keepGoing, FORM.fr.keepGoing);
      sent.current.tries += 1;
    } finally { setBusy(''); }
  };
  const restart = () => { try { localStorage.removeItem(draftKey); } catch { /* nothing to do */ } sent.current = { id: '', before: [], tries: 0 }; setF(fresh()); setKept(false); setEnd(null); go('kind'); };

  if (end) {
    const [title, sub] = forHost ? [T.hostTitle, T.hostSub] : end.approved ? [H.okTitle, T.okSub] : [H.doneTitle, T.doneSub];
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-white px-6 text-center text-ink">
        <Art name="balloons" size={170} priority /><h1 className="mt-6 text-[30px] font-bold tracking-[-0.03em]">{title}</h1><p className="mt-2 max-w-[420px] text-[16px] leading-6 text-ink-muted">{sub}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3"><Link href={forHost ? '/dashboard/admin/publish-for-host' : '/dashboard/property'} className={blackBtn}>{forHost ? T.leave : T.toList}</Link>{!forHost && <button type="button" onClick={restart} className={quietBtn}>{T.another}</button>}</div>
      </div>
    );
  }

  const events = f.eventTypes.map((e) => (e === 'other' && f.otherEvents.trim() ? f.otherEvents.trim() : eventName(e, lang))).join(', ');
  // The owner's answer to each step, for the last screen
  const answer: Partial<Record<HallStep, string>> = {
    kind: f.kind && t(`hall_wizard.kind_${f.kind}`), place: [f.neighborhood, f.city].filter(Boolean).join(', '), capacity: t('hall_wizard.capacity_line', { n: f.seated }), events,
    has: f.equipment.map((e) => t(`hall_wizard.eq_${e}`)).join(', ') || H.nothing, photos: String(f.photos.length), text: f.title,
    price: HALL_SLOTS.filter((s) => f.slots[s].enabled).map((s) => `${t(`hall_wizard.slot_${s}`)} ${formatMoney(f.slots[s].price)}`).join(' · '),
    extras: [f.caution > 0 && `${H.caution} ${formatMoney(f.caution)}`, ...f.extras.filter((e) => e.name.trim()).map((e) => e.name.trim())].filter(Boolean).join(', ') || H.nothing,
    contact: f.phone,
  };

  const screen: Record<HallStep, () => ReactNode> = {
    kind: () => <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{HALL_KINDS.map((k) => <button key={k} type="button" aria-pressed={f.kind === k} onClick={() => set({ kind: k })} className={cn('flex items-center gap-4 rounded-[24px] border p-5 text-left transition-colors sm:flex-col sm:items-start', f.kind === k ? 'border-ink ring-1 ring-ink' : 'border-line-strong hover:border-ink')}><ArtIcon name={KIND_ART[k]} size={64} /><span><span className="block text-[17px] font-bold">{t(`hall_wizard.kind_${k}`)}</span><span className="mt-0.5 block text-[14px] leading-5 text-ink-muted">{t(`hall_wizard.kind_${k}_sub`)}</span></span></button>)}</div>,
    place: () => <PlaceStep f={f} set={set} />,
    capacity: () => (
      <>
        <Big label={H.seated} unit={H.seated} max={100_000} value={f.seated} onChange={(seated) => set({ seated })} />
        <div className="mt-9"><Block title={H.setting}><div className="flex flex-wrap gap-2">{(['indoor', 'outdoor', 'both'] as const).map((s) => <Tick key={s} on={f.setting === s} onClick={() => set({ setting: s })}>{t(`hall_wizard.setting_${s}`)}</Tick>)}</div></Block></div>
        <div className="mt-9"><Block title={H.details}><div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Num label={H.standing} hint={T.optional} max={100_000} value={f.standing} onChange={(standing) => set({ standing })} /><Num label={H.area} hint={T.optional} unit="m²" max={1_000_000} value={f.area} onChange={(area) => set({ area })} />
          <Num label={H.chairs} hint={T.optional} max={100_000} value={f.chairs} onChange={(chairs) => set({ chairs })} /><Num label={H.tables} hint={T.optional} max={10_000} value={f.tables} onChange={(tables) => set({ tables })} />
          <Num label={H.parking} hint={T.optional} max={10_000} value={f.parkingSpots} onChange={(parkingSpots) => set({ parkingSpots })} />
        </div></Block></div>
      </>
    ),
    events: () => (
      <>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{Object.entries(HALL_EVENT_ICONS).map(([k, icon]) => <Tile key={k} icon={icon} on={f.eventTypes.includes(k)} onClick={() => set({ eventTypes: flip(f.eventTypes, k) })}>{eventName(k, lang)}</Tile>)}</div>
        {f.eventTypes.includes('other') && <Labeled label={H.otherEvents} className="mt-6"><input value={f.otherEvents} maxLength={120} onChange={(e) => set({ otherEvents: e.target.value })} placeholder={H.otherPh} className={field} /></Labeled>}
      </>
    ),
    has: () => <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{Object.entries(HALL_EQUIPMENT_ICONS).map(([k, icon]) => <Tile key={k} icon={icon} on={f.equipment.includes(k)} onClick={() => set({ equipment: flip(f.equipment, k) })}>{t(`hall_wizard.eq_${k}`)}</Tile>)}</div>,
    photos: () => <Photos photos={f.photos} need={need} onChange={(photos) => set({ photos })} />,
    text: () => (
      <div className="space-y-5">
        <Labeled label={H.name} hint={`${f.title.length}/100`}><input value={f.title} maxLength={100} onChange={(e) => set({ title: e.target.value })} placeholder={H.namePh} className={field} /></Labeled>
        <Labeled label={H.desc} hint={T.optional}><textarea rows={8} maxLength={5000} value={f.description} onChange={(e) => set({ description: e.target.value })} placeholder={H.descPh} className={cn(field, 'h-auto py-3.5 leading-6')} /></Labeled>
      </div>
    ),
    price: () => (
      <>
        <div className="space-y-3">
          {HALL_SLOTS.map((s) => {
            const x = f.slots[s]; const name = t(`hall_wizard.slot_${s}`);
            return (
              <section key={s} className={cn('rounded-[24px] border p-5 transition-colors', x.enabled ? 'border-ink ring-1 ring-ink' : 'border-line-strong')}>
                <div className="flex items-center gap-4"><ArtIcon name={SLOT_ART[s]} size={48} /><span className="min-w-0 flex-1"><span className="block text-[17px] font-bold">{name}</span><span className="block text-[14px] text-ink-muted">{t(`hall_wizard.slot_${s}_sub`, { start: x.start, end: x.end })}{x.end <= x.start && ` (${H.nextDay})`}</span></span><Toggle label={name} on={x.enabled} onChange={(enabled) => setSlot(s, { enabled })} /></div>
                {x.enabled && (
                  <div className="mt-5 space-y-5">
                    <Big label={`${name}, ${t('hall_wizard.slot_price')}`} unit="FCFA" max={999_999_999} value={x.price} onChange={(price) => setSlot(s, { price })} />
                    <div className="grid grid-cols-2 gap-4">{(['start', 'end'] as const).map((k) => <Labeled key={k} label={t(`hall_wizard.slot_${k}`)}><TimeInput value={x[k]} onChange={(e) => e.target.value && setSlot(s, { [k]: e.target.value })} className={field} /></Labeled>)}</div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
        <div className="mt-9"><Pick title={H.weekend} options={[0, 10, 20, 30, 50]} value={f.weekendExtraPercent} onChange={(weekendExtraPercent) => set({ weekendExtraPercent })} name={(v) => (v ? `+${v} %` : H.same)} /></div>
      </>
    ),
    extras: () => (
      <>
        <Num label={H.caution} hint={T.optional} unit="FCFA" value={f.caution} onChange={(caution) => set({ caution })} /><p className="mt-2 text-[14px] leading-5 text-ink-muted">{t('hall_wizard.caution_sub')}</p>
        <div className="mt-9"><Block title={H.options}>
          <p className="-mt-2 mb-4 text-[15px] leading-6 text-ink-muted">{H.optionsSub}</p>
          <div className="space-y-3">{f.extras.map((e, i) => {
            const put = (x: Partial<typeof e>) => set({ extras: f.extras.map((y, j) => (j === i ? { ...y, ...x } : y)) });
            return <div key={i} className="flex items-end gap-3 rounded-[20px] border border-line p-4"><div className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2"><Labeled label={H.option}><input value={e.name} maxLength={60} placeholder={H.optionPh} onChange={(x) => put({ name: x.target.value })} className={field} /></Labeled><Num label={t('hall_wizard.slot_price')} unit="FCFA" value={e.price} onChange={(price) => put({ price })} /></div><button type="button" aria-label={`${T.remove} ${e.name}`} onClick={() => set({ extras: f.extras.filter((_, j) => j !== i) })} className="flex h-[52px] w-11 shrink-0 items-center justify-center rounded-full hover:bg-surface-hover"><Trash2 className="h-5 w-5" /></button></div>;
          })}</div>
          {f.extras.length < 20 && <button type="button" onClick={() => set({ extras: [...f.extras, { name: '', price: 0 }] })} className={cn(smallBtn, f.extras.length > 0 && 'mt-4')}><Plus className="h-4 w-4" />{H.addOption}</button>}
        </Block></div>
      </>
    ),
    rules: () => (
      <>
        <div className="rounded-[24px] border border-line px-5"><SwitchRow label={t('hall_wizard.music')} on={f.musicAllowed} onChange={(musicAllowed) => set({ musicAllowed })} /><SwitchRow label={t('hall_wizard.alcohol')} on={f.alcoholAllowed} onChange={(alcoholAllowed) => set({ alcoholAllowed })} /><SwitchRow label={t('hall_wizard.catering')} on={f.outsideCateringAllowed} onChange={(outsideCateringAllowed) => set({ outsideCateringAllowed })} /></div>
        <div className="mt-9 space-y-9">
          <Pick title={H.end} options={['22:00', '00:00', '02:00', '04:00', '']} value={f.endTime} onChange={(endTime) => set({ endTime })} name={(v) => v || H.noEnd} />
          <Pick title={H.setup} options={[0, 2, 4, 6, 12]} value={f.setupHours} onChange={(setupHours) => set({ setupHours })} name={(v) => (v ? H.hours.replace('{n}', String(v)) : H.none)} />
          <Pick title={H.notice} options={[0, 1, 3, 7, 14]} value={f.minNoticeDays} onChange={(minNoticeDays) => set({ minNoticeDays })} name={(v) => (!v ? H.sameDay : v === 1 ? H.day1 : H.days.replace('{n}', String(v)))} />
        </div>
      </>
    ),
    contact: () => <div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><Labeled label={H.phone}><input type="tel" value={f.phone} maxLength={20} onChange={(e) => set({ phone: e.target.value })} placeholder="+237 6…" className={field} /></Labeled><Labeled label={H.whatsapp} hint={T.optional}><input type="tel" value={f.whatsapp} maxLength={20} onChange={(e) => set({ whatsapp: e.target.value })} placeholder="+237 6…" className={field} /></Labeled></div>,
    review: () => (
      <>
        <div className="overflow-hidden rounded-[28px] border border-line shadow-soft sm:flex">
          <span className="block aspect-[16/10] bg-surface-alt sm:aspect-auto sm:w-[46%]">{f.photos[0] && <img src={f.photos[0].file ? f.photos[0].url : sized(f.photos[0].url, 700)} alt="" className="h-full w-full object-cover" />}</span>
          <div className="flex-1 p-6"><p className="text-[14px] text-ink-muted">{[answer.kind, answer.place].filter(Boolean).join(' · ')}</p><p className="mt-1 text-[22px] font-bold leading-tight tracking-[-0.02em]">{f.title || H.name}</p><p className="mt-3 text-[15px]">{answer.capacity}</p><p className="mt-4 text-[17px]"><span className="text-ink-muted">{H.from}</span> <b>{formatMoney(hallFrom(f))}</b></p></div>
        </div>
        <ul className="mt-6 divide-y divide-line rounded-[24px] border border-line">{steps.filter((s) => s !== 'review').map((s) => { const m = why(s); return <li key={s} className="flex items-center gap-4 px-5 py-3.5"><span className="min-w-0 flex-1"><span className="block text-[16px] font-semibold">{H.step[s]}</span>{(m || answer[s]) && <span className={cn('line-clamp-2 text-[14px] leading-5', m ? 'text-destructive' : 'text-ink-muted')}>{m || answer[s]}</span>}</span><button type="button" onClick={() => go(s)} className="text-[14px] font-semibold underline underline-offset-2">{T.edit}</button></li>; })}</ul>
      </>
    ),
  };

  return (
    <WizardFrame editing={editing} steps={steps.map((s) => ({ id: s, name: H.step[s], bad: !!lacks(s) }))} at={at} go={(i) => go(steps[i])} scroll={top} busy={busy} changed={changed} publish={H.publish}
      title={H.head[now]} intro={H.intro[now].replace('{n}', String(need))} why={seen || editing ? why(now) : ''} onExit={() => void exit()} onNext={next} onSave={() => void save()}
      note={<>
        {forHost && <p className="mb-6 rounded-[18px] bg-[#FFF5E6] px-5 py-4 text-[15px] leading-6 text-[#8A4B00]">{T.forHost.replace('{x}', forHost.name || T.theHost)}</p>}
        {kept && at === 0 && <p className="mb-6 rounded-[18px] bg-surface-alt px-5 py-4 text-[15px] leading-6">{H.draft} <button type="button" onClick={restart} className="font-semibold underline underline-offset-2">{T.fresh}</button></p>}
      </>}>
      {screen[now]()}
    </WizardFrame>
  );
}
