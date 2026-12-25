'use client';

// What a student tells others when looking for (or offering) a shared home
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { blackBtn, field, Toggle } from '@/components/account/ui';
import { Loader } from '@/components/brand/Loader';
import { Sheet } from '@/components/brand/Sheet';
import { DateInput, Select } from '@/components/ui/controls';
import { apiClient } from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { leasesApi } from '@/lib/leases';
import { cn } from '@/lib/utils';
import { CITIES } from './SchoolPicker';
import { HABITS, MATE_TEXT } from './roommate-text';

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function RoommateForm({ profile, city, onClose, onSaved }: { profile: any; city?: string; onClose: () => void; onSaved: () => void }) {
  const { lang } = useAppText();
  const T = MATE_TEXT[lang];
  const [f, setF] = useState({
    mode: profile?.mode ?? 'need_room', campusCity: profile?.campusCity ?? city ?? '', preferredNeighborhood: profile?.preferredNeighborhood ?? '',
    budget: String(profile?.budgetPerPersonMax ?? ''), moveInDate: profile?.moveInDate?.slice(0, 10) ?? '',
    sleepSchedule: profile?.sleepSchedule ?? 'flexible', cleanlinessLevel: profile?.cleanlinessLevel ?? 'neat', socialHabit: profile?.socialHabit ?? 'balanced', studyHabit: profile?.studyHabit ?? 'mixed',
    isSmoker: !!profile?.isSmoker, acceptsSmoker: !!profile?.acceptsSmoker, hasPet: !!profile?.hasPet, acceptsPet: !!profile?.acceptsPet,
    preferredRoommateGender: profile?.preferredRoommateGender ?? 'any', bio: profile?.bio ?? '', propertyId: String(profile?.propertyId?._id ?? profile?.propertyId ?? ''),
  });
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: any) => setF((x) => ({ ...x, [k]: v }));
  const amount = Number(f.budget.replace(/\D/g, ''));
  const area = f.preferredNeighborhood.trim();
  const offers = f.mode === 'have_room';
  // Someone offering a room links the home it is in: the rentals listed in that city, and their own leases first
  const [homes, setHomes] = useState<{ id: string; title: string }[] | null>(null);
  useEffect(() => {
    if (!offers || !f.campusCity) return;
    let on = true;
    setHomes(null);
    void Promise.all([
      leasesApi.asTenant().then((l) => l.map((x) => x.propertyId)).catch(() => []),
      apiClient.searchProperties({ city: f.campusCity, listingType: 'rent', limit: 50 }).then((r: any) => r?.properties ?? []).catch(() => []),
    ]).then(([mine, listed]) => {
      const all = [profile?.propertyId, ...mine, ...listed].filter((h: any) => h?._id && h.title).map((h: any) => ({ id: String(h._id), title: h.title as string }));
      if (on) setHomes([...new Map(all.map((h) => [h.id, h])).values()]);
    });
    return () => { on = false; };
  }, [offers, f.campusCity, profile?.propertyId]);
  const bad = { home: offers && !f.propertyId, city: !f.campusCity, budget: !amount, date: !f.moveInDate, area: area.length === 1 };

  const save = async () => {
    setTried(true);
    if (Object.values(bad).some(Boolean)) { toast.error(T.missing); return; }
    setBusy(true);
    const { budget, preferredNeighborhood, propertyId, ...rest } = f;
    // The server refuses an empty neighbourhood, so it is left out
    const body = { ...rest, bio: f.bio.trim(), budgetPerPersonMax: amount, ...(area ? { preferredNeighborhood: area } : {}), ...(offers ? { propertyId } : {}) };
    try {
      if (profile) await apiClient.updateMyRoommateProfile(body);
      else await apiClient.createRoommateProfile(body as any);
      toast.success(profile ? T.updated : T.created);
      onSaved(); onClose();
    } catch (e: any) {
      const m = e?.response?.data?.message;
      toast.error((Array.isArray(m) ? m[0] : m) || T.saveFailed);
    } finally { setBusy(false); }
  };

  const label = 'mb-2 block text-[15px] font-semibold';
  const pills = (value: string, items: [string, string][], pick: (v: string) => void) => (
    <div className="flex flex-wrap gap-2">
      {items.map(([k, name]) => (
        <button key={k} type="button" aria-pressed={value === k} onClick={() => pick(k)} className={cn('h-11 rounded-full px-5 text-[15px] font-medium transition-colors', value === k ? 'bg-ink text-white' : 'bg-surface-hover hover:bg-line')}>{name}</button>
      ))}
    </div>
  );
  const err = (on: boolean) => tried && on ? <span className="mt-1.5 block text-[14px] text-destructive">{T.required}</span> : null;

  return (
    <Sheet
      open wide onClose={() => { if (!busy) onClose(); }} title={profile ? T.editTitle : T.createTitle}
      footer={<button type="button" onClick={() => void save()} disabled={busy} className={cn(blackBtn, 'w-full')}>{busy && <Loader className="text-current" />}{profile ? T.save : T.join}</button>}
    >
      <div className="space-y-7 pt-1">
        <div><span className={label}>{T.looking}</span>{pills(f.mode, [['need_room', T.need], ['have_room', T.have]], set('mode'))}</div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="rm-city" className={label}>{T.city}</label>
            <Select id="rm-city" value={f.campusCity} onChange={(e) => set('campusCity')(e.target.value)} placeholder={T.cityPick} className={field} aria-invalid={tried && bad.city}>
              {[...new Set([...CITIES, ...(f.campusCity ? [f.campusCity] : [])])].map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
            {err(bad.city)}
          </div>
          <div>
            <label htmlFor="rm-area" className={label}>{T.area} <span className="font-normal text-ink-muted">({T.optional})</span></label>
            <input id="rm-area" value={f.preferredNeighborhood} maxLength={80} onChange={(e) => set('preferredNeighborhood')(e.target.value)} placeholder={T.areaPh} className={field} aria-invalid={tried && bad.area} />
          </div>
          <div>
            <label htmlFor="rm-budget" className={label}>{T.budget}</label>
            <input id="rm-budget" inputMode="numeric" value={f.budget} onChange={(e) => set('budget')(e.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="50000" className={field} aria-invalid={tried && bad.budget} />
            {err(bad.budget)}
          </div>
          <div>
            <label htmlFor="rm-date" className={label}>{T.date}</label>
            <DateInput id="rm-date" value={f.moveInDate} min={today()} onChange={(e) => set('moveInDate')(e.target.value)} className={field} />
            {err(bad.date)}
          </div>
        </div>
        {offers && f.campusCity && (
          <div>
            <label htmlFor="rm-home" className={label}>{T.home}</label>
            {homes && !homes.length ? <p className="rounded-2xl bg-surface-alt p-4 text-[15px] leading-6 text-ink-muted">{T.homeNone}</p> : (
              <Select id="rm-home" value={f.propertyId} disabled={!homes} onChange={(e) => set('propertyId')(e.target.value)} placeholder={homes ? T.homePick : '…'} className={field} aria-invalid={tried && bad.home}>
                {(homes ?? []).map((h) => <option key={h.id} value={h.id}>{h.title}</option>)}
              </Select>
            )}
            {err(bad.home)}
          </div>
        )}
        {(Object.keys(HABITS) as (keyof typeof HABITS)[]).map((k) => (
          <div key={k}><span className={label}>{T.habits[k]}</span>{pills((f as any)[k], HABITS[k].map((v) => [v, T.values[v]]), set(k as any))}</div>
        ))}
        <div>
          <span className={label}>{T.smoke}</span>
          <div className="divide-y divide-line rounded-[24px] border border-line px-5">
            {(['isSmoker', 'acceptsSmoker', 'hasPet', 'acceptsPet'] as const).map((k) => (
              <div key={k} className="flex items-center justify-between gap-4 py-3.5 text-[15px]">{T.flags[k]}<Toggle on={f[k]} onChange={set(k)} label={T.flags[k]} /></div>
            ))}
          </div>
        </div>
        <div><span className={label}>{T.gender}</span>{pills(f.preferredRoommateGender, [['any', T.any], ['female', T.female], ['male', T.male]], set('preferredRoommateGender'))}</div>
        <div>
          <label htmlFor="rm-bio" className={label}>{T.bio} <span className="font-normal text-ink-muted">({T.optional})</span></label>
          <textarea id="rm-bio" value={f.bio} maxLength={300} rows={4} onChange={(e) => set('bio')(e.target.value)} placeholder={T.bioPh} className={cn(field, 'h-auto resize-none py-3 leading-6')} />
          <span className="mt-1 block text-right text-[14px] text-ink-muted">{f.bio.length}/300</span>
        </div>
      </div>
    </Sheet>
  );
}
