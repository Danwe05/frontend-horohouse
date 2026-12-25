'use client';

// Dates and guests of a stay, shared by the listing page and the reservation page (the app's
// DateRangeSheet and GuestSheets).
import { useEffect, useState } from 'react';
import { fr as frDates, enGB } from 'date-fns/locale';
import { Minus, Plus } from '@/components/icons';
import { Calendar } from '@/components/ui/calendar';
import { Sheet } from '@/components/brand/Sheet';
import { useIsMobile } from '@/hooks/use-mobile';
import { useAppText } from '@/lib/app-text';
import {
  NO_DATES, addDays, bookingWindow, dayKey, hasBlockedNight, keyDate, maxNightsOf, minNightsOf, nightsBetween, rangeText,
  type GuestRules, type StayDates, type StayGuests,
} from '@/lib/stay-booking';

export const primaryBtn = 'flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-ink px-6 text-[16px] font-semibold text-white transition-[background-color,transform] hover:bg-black active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40';
export const softBtn = 'flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-surface-hover px-6 text-[16px] font-semibold text-ink transition-colors hover:bg-line';

/** First tap: arrival. Second tap: departure. A night already taken can still be a departure day. */
export function StayCalendar({ property, blocked, value, onChange }: { property: any; blocked: Set<string>; value: StayDates; onChange: (d: StayDates) => void }) {
  const { lang } = useAppText();
  const mobile = useIsMobile();
  const w = bookingWindow(property);
  const picking = !!value.start && !value.end;
  // While choosing the departure, days after the first taken night can't close the stay
  const lastOut = picking ? (() => {
    for (let k = value.start, i = 0; i < 800; i++, k = addDays(k, 1)) if (blocked.has(k)) return k;
    return null;
  })() : null;

  const off = (d: Date) => {
    const k = dayKey(d);
    if (k < w.first) return true;
    if (picking && k > value.start && k === lastOut) return false;
    return blocked.has(k) || (!!w.last && k > w.last && !(picking && k > value.start));
  };
  const pick = (d: Date) => {
    const k = dayKey(d);
    if (off(d)) return;
    if (picking && k > value.start && !hasBlockedNight({ start: value.start, end: k }, blocked)) onChange({ start: value.start, end: k });
    else if (!blocked.has(k)) onChange({ start: k, end: '' });
  };

  return (
    <Calendar
      mode="range"
      locale={lang === 'fr' ? frDates : enGB}
      numberOfMonths={mobile ? 1 : 2}
      showOutsideDays={false}
      defaultMonth={value.start ? keyDate(value.start) : keyDate(w.first)}
      startMonth={keyDate(w.first)}
      selected={value.start ? { from: keyDate(value.start), to: value.end ? keyDate(value.end) : undefined } : undefined}
      onSelect={() => undefined}
      onDayClick={pick}
      disabled={off}
      className="w-full p-0 [--cell-size:44px]"
      classNames={{ root: 'w-full' }}
    />
  );
}

export function DatesSheet({ open, onClose, property, blocked, value, onSave }: {
  open: boolean; onClose: () => void; property: any; blocked: Set<string>; value: StayDates; onSave: (d: StayDates) => void;
}) {
  const { t, locale } = useAppText();
  const [draft, setDraft] = useState<StayDates>(value);
  useEffect(() => { if (open) setDraft(value); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = nightsBetween(draft.start, draft.end);
  const min = minNightsOf(property);
  const max = maxNightsOf(property);
  const bad = n > 0 && (n < min || n > max);
  return (
    <Sheet
      wide
      open={open}
      onClose={onClose}
      title={n ? t(`reserve.night_${n === 1 ? 'one' : 'other'}`, { count: n }) : draft.start ? t('reserve.pick_checkout') : t('reserve.pick_checkin')}
      footer={(
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => setDraft(NO_DATES)} disabled={!draft.start} className="px-1 text-[15px] font-semibold text-ink underline underline-offset-4 disabled:opacity-40">{t('reserve.clear_dates')}</button>
          <button type="button" disabled={!n || bad} onClick={() => { onSave(draft); onClose(); }} className={`${primaryBtn} ml-auto !w-auto min-w-[140px]`}>{t('reserve.save')}</button>
        </div>
      )}
    >
      <p className={`mb-5 text-[15px] ${bad ? 'text-destructive' : 'text-ink-muted'}`} aria-live="polite">
        {bad ? (n < min ? t('reserve.min_stay', { count: min }) : `${t('property_details.max_stay')} ${t('property_details.night', { count: max })}`)
          : n ? rangeText(draft, locale) : draft.start ? t('reserve.pick_checkout_hint') : min > 1 ? t('reserve.min_stay', { count: min }) : t('reserve.add_dates_hint')}
      </p>
      <StayCalendar property={property} blocked={blocked} value={draft} onChange={setDraft} />
    </Sheet>
  );
}

export function GuestSteppers({ value, onChange, rules }: { value: StayGuests; onChange: (g: StayGuests) => void; rules: GuestRules }) {
  const { t } = useAppText();
  const full = value.adults + value.children >= rules.max;
  const names: Record<keyof StayGuests, [string, string]> = {
    adults: [t('reserve.adults'), t('reserve.adults_sub')], children: [t('reserve.children'), t('reserve.children_sub')],
    infants: [t('reserve.infants'), t('reserve.infants_sub')], pets: [t('reserve.pets'), t('reserve.pets_sub')],
  };
  const rows: { k: keyof StayGuests; min: number; max: boolean; note?: string; off?: boolean }[] = [
    { k: 'adults', min: 1, max: full },
    { k: 'children', min: 0, max: full, off: !rules.children, note: rules.children ? undefined : t('reserve.children_not_allowed') },
    { k: 'infants', min: 0, max: value.infants >= 5, off: !rules.infants, note: rules.infants ? undefined : t('reserve.infants_not_allowed') },
    { k: 'pets', min: 0, max: value.pets >= 5, off: !rules.pets, note: rules.pets ? undefined : t('reserve.pets_not_allowed') },
  ];
  const btn = 'flex h-9 w-9 items-center justify-center rounded-full border border-field text-ink transition-colors hover:border-ink disabled:pointer-events-none disabled:opacity-25';
  return (
    <div>
      {rows.map((r) => (
        <div key={r.k} className="flex items-center justify-between gap-4 border-b border-line py-4 last:border-0">
          <div>
            <p className="text-[16px] font-semibold text-ink">{names[r.k][0]}</p>
            <p className="mt-0.5 text-[14px] text-ink-muted">{r.note ?? names[r.k][1]}</p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <button type="button" className={btn} aria-label={`− ${names[r.k][0]}`} disabled={r.off || value[r.k] <= r.min} onClick={() => onChange({ ...value, [r.k]: value[r.k] - 1 })}><Minus className="h-4 w-4" /></button>
            <span className="w-5 text-center text-[16px] font-medium tabular-nums text-ink">{value[r.k]}</span>
            <button type="button" className={btn} aria-label={`+ ${names[r.k][0]}`} disabled={r.off || r.max} onClick={() => onChange({ ...value, [r.k]: value[r.k] + 1 })}><Plus className="h-4 w-4" /></button>
          </div>
        </div>
      ))}
      <p className="pt-3 text-[13px] leading-relaxed text-ink-muted">{t('reserve.guests_limit', { count: rules.max })}</p>
    </div>
  );
}

export function GuestsSheet({ open, onClose, value, onSave, rules }: { open: boolean; onClose: () => void; value: StayGuests; onSave: (g: StayGuests) => void; rules: GuestRules }) {
  const { t } = useAppText();
  const [draft, setDraft] = useState(value);
  useEffect(() => { if (open) setDraft(value); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet open={open} onClose={onClose} title={t('reserve.guests')}
      footer={<button type="button" onClick={() => { onSave(draft); onClose(); }} className={primaryBtn}>{t('reserve.save')}</button>}>
      <GuestSteppers value={draft} onChange={setDraft} rules={rules} />
    </Sheet>
  );
}
