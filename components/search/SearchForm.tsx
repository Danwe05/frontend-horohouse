'use client';

// The search bar of the home page and the listings: one row on computers, a stacked card on phones.
import { DateInput, Select } from '@/components/ui/controls';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from '@/components/icons';
import { useAppText } from '@/lib/app-text';
import { cityName, modeQuery, openSearch, queryHref, type Mode, type Query } from '@/lib/listing-search';
import { cn } from '@/lib/utils';
import PlaceField, { FIELD } from './PlaceField';

const TEXT = {
  en: { where: 'Where', type: 'Type', anyType: 'Any type', budget: 'Budget', anyBudget: 'Any budget', upTo: 'Up to', in: 'Check in', out: 'Check out', who: 'Guests', anyone: 'Any number', search: 'Search', month: '/ month' },
  fr: { where: 'Destination', type: 'Type', anyType: 'Tous les types', budget: 'Budget', anyBudget: 'Tous les budgets', upTo: 'Jusqu’à', in: 'Arrivée', out: 'Départ', who: 'Voyageurs', anyone: 'Peu importe', search: 'Rechercher', month: '/ mois' },
};
export const RENT_TYPES = ['apartment', 'studio', 'room', 'house', 'duplex', 'villa'];
const BUDGETS = { rent: [50000, 100000, 200000, 500000], student: [30000, 50000, 80000, 150000], event_hall: [100000, 250000, 500000, 1000000] };
const short = (n: number) => `${n >= 1e6 ? `${n / 1e6}M` : `${n / 1000}k`} FCFA`;

function Part({ label, id, children, compact, className }: { label: string; id: string; children: React.ReactNode; compact?: boolean; className?: string }) {
  return (
    <div className={cn('relative flex min-w-0 flex-col justify-center rounded-2xl border border-line px-4 py-3 transition-colors md:flex-1 md:rounded-full md:border-0 md:px-6 md:hover:bg-surface-hover md:focus-within:bg-white md:focus-within:shadow-float', compact && 'md:px-5 md:py-1.5', className)}>
      <label htmlFor={id} className="text-[12px] font-semibold text-ink">{label}</label>{children}
    </div>
  );
}
const Line = () => <span aria-hidden className="mx-0.5 hidden h-8 w-px shrink-0 bg-line md:block" />;

export default function SearchForm({ mode, start = {}, compact = false, onDone }: { mode: Mode; start?: Query; compact?: boolean; onDone?: () => void }) {
  const router = useRouter();
  const { t, lang } = useAppText();
  const T = TEXT[lang];
  const [f, setF] = useState({ city: start.city ?? '', type: start.propertyType ?? '', max: start.maxPrice ?? '', in: start.checkIn ?? '', out: start.checkOut ?? '', guests: start.minGuests ?? '' });
  const set = (v: Partial<typeof f>) => setF((p) => ({ ...p, ...v }));
  const stay = mode === 'short_term' || mode === 'hotel';
  const d = new Date();
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const pre = compact ? 'list' : 'hero';

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    // Filters already chosen stay, except those this bar sets itself
    const { city, checkIn, checkOut, minGuests, maxPrice, propertyType, listingType, isStudentFriendly, ...kept } = start;
    const q: Query = { ...kept, ...modeQuery(mode) };
    if (f.city.trim()) q.city = cityName(f.city);
    if (stay) {
      if (f.in && f.out) { q.checkIn = f.in; q.checkOut = f.out; }
      if (f.guests) q.minGuests = f.guests;
      if (maxPrice) q.maxPrice = maxPrice;
      if (mode === 'short_term' && propertyType) q.propertyType = propertyType;
    } else {
      if (mode === 'rent' && f.type) q.propertyType = f.type;
      if (f.max) q.maxPrice = f.max;
    }
    openSearch(router, queryHref(lang, q));
    onDone?.();
  };
  const pickable = cn(FIELD, 'h-auto cursor-pointer justify-start rounded-none border-0 p-0 hover:border-0 focus-visible:ring-0');
  const budgets = stay ? [] : BUDGETS[mode as keyof typeof BUDGETS];
  const max = f.max && !budgets.includes(Number(f.max)) ? [Number(f.max), ...budgets] : budgets;

  return (
    <form onSubmit={submit} className={cn('grid w-full grid-cols-2 gap-1.5 bg-white text-left md:flex md:items-center md:gap-0 md:rounded-full md:border md:border-line md:p-2', compact ? 'md:p-1.5 md:shadow-soft' : 'rounded-3xl border border-line p-2 shadow-float')}>
      <Part label={T.where} id={`${pre}-where`} compact={compact} className="max-md:col-span-2 md:flex-[1.4]"><PlaceField id={`${pre}-where`} value={f.city} onChange={(city) => set({ city })} /></Part>
      <Line />
      {stay ? (
        <>
          <Part label={T.in} id={`${pre}-in`} compact={compact}><DateInput bare id={`${pre}-in`} min={today} value={f.in} onChange={(e) => set({ in: e.target.value, ...(f.out && e.target.value >= f.out ? { out: '' } : {}) })} className={cn(pickable, !f.in && 'text-ink-faint')} /></Part>
          <Line />
          <Part label={T.out} id={`${pre}-out`} compact={compact}><DateInput bare id={`${pre}-out`} min={f.in || today} required={!!f.in} value={f.out} onChange={(e) => set({ out: e.target.value })} className={cn(pickable, !f.out && 'text-ink-faint')} /></Part>
          <Line />
          <Part label={T.who} id={`${pre}-who`} compact={compact} className="max-md:col-span-2"><Select bare id={`${pre}-who`} value={f.guests} onChange={(e) => set({ guests: e.target.value })} className={cn(pickable, !f.guests && 'text-ink-faint')}><option value="">{T.anyone}</option>{[1, 2, 3, 4, 5, 6, 8, 10].map((n) => <option key={n} value={n}>{n}</option>)}</Select></Part>
        </>
      ) : (
        <>
          {mode === 'rent' && (
            <>
              <Part label={T.type} id={`${pre}-type`} compact={compact}><Select bare id={`${pre}-type`} value={f.type} onChange={(e) => set({ type: e.target.value })} className={cn(pickable, !f.type && 'text-ink-faint')}><option value="">{T.anyType}</option>{RENT_TYPES.map((v) => <option key={v} value={v}>{t(`property_types.${v}`)}</option>)}</Select></Part>
              <Line />
            </>
          )}
          <Part label={T.budget} id={`${pre}-max`} compact={compact} className={mode === 'rent' ? undefined : 'max-md:col-span-2'}><Select bare id={`${pre}-max`} value={f.max} onChange={(e) => set({ max: e.target.value })} className={cn(pickable, !f.max && 'text-ink-faint')}><option value="">{T.anyBudget}</option>{max.map((n) => <option key={n} value={n}>{T.upTo} {short(n)}{mode === 'event_hall' ? '' : ` ${T.month}`}</option>)}</Select></Part>
        </>
      )}
      <button type="submit" aria-label={T.search} className={cn('mt-1 flex h-12 shrink-0 items-center max-md:col-span-2 justify-center gap-2 rounded-2xl bg-ink px-5 text-[15px] font-semibold text-white transition-colors hover:bg-black md:ml-2 md:mt-0 md:rounded-full', compact ? 'md:w-11 md:px-0 md:h-11' : 'md:h-14 md:px-6')}>
        <Search className="h-[18px] w-[18px]" strokeWidth={2.5} /><span className={cn(compact && 'md:sr-only')}>{T.search}</span>
      </button>
    </form>
  );
}
