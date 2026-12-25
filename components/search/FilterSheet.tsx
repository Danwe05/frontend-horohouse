'use client';

// More filters: price, type of place, rooms and equipment, with the number of places found.
import { useEffect, useState } from 'react';
import { Minus, Plus } from '@/components/icons';
import { blackBtn, field } from '@/components/account/ui';
import { Sheet } from '@/components/brand/Sheet';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { modeOf, type Query } from '@/lib/listing-search';
import { cn } from '@/lib/utils';
import { RENT_TYPES } from './SearchForm';

const TEXT = {
  en: { title: 'Filters', price: 'Price in FCFA', min: 'Lowest', max: 'Highest', type: 'Type of place', any: 'Any', rooms: 'Rooms', beds: 'Bedrooms', baths: 'Bathrooms', has: 'Equipment', clear: 'Clear all', show: 'Show places', none: 'No place matches', found: (n: number) => `Show ${n} ${n === 1 ? 'place' : 'places'}`, less: 'Less', more: 'More' },
  fr: { title: 'Filtres', price: 'Prix en FCFA', min: 'Minimum', max: 'Maximum', type: 'Type de logement', any: 'Tous', rooms: 'Pièces', beds: 'Chambres', baths: 'Salles de bain', has: 'Équipements', clear: 'Tout effacer', show: 'Voir les logements', none: 'Aucun logement trouvé', found: (n: number) => `Voir ${n} ${n < 2 ? 'logement' : 'logements'}`, less: 'Moins', more: 'Plus' },
};
// Only what the server can search
const HAS: [string, string, string][] = [
  ['hasInternet', 'Internet', 'Internet'], ['hasAirConditioning', 'Air conditioning', 'Climatisation'], ['hasGenerator', 'Generator', 'Groupe électrogène'], ['hasWaterTank', 'Water tank', 'Réservoir d’eau'], ['hasSecurity', 'Security', 'Sécurité'],
  ['furnished', 'Furnished', 'Meublé'], ['hasPool', 'Pool', 'Piscine'], ['hasGym', 'Gym', 'Salle de sport'], ['hasBalcony', 'Balcony', 'Balcon'], ['hasGarden', 'Garden', 'Jardin'], ['hasElevator', 'Lift', 'Ascenseur'],
];
const STAY_TYPES = ['apartment', 'studio', 'house', 'villa', 'guesthouse', 'hotel', 'room'];
const SET = ['minPrice', 'maxPrice', 'bedrooms', 'bathrooms', 'amenities'];

export default function FilterSheet({ query, onClose, onApply }: { query: Query; onClose: () => void; onApply: (q: Query) => void }) {
  const { t, lang } = useAppText();
  const T = TEXT[lang];
  const [q, setQ] = useState<Query>(query);
  const [found, setFound] = useState<number | null>(null);
  const mode = modeOf(query);
  const types = mode === 'short_term' ? STAY_TYPES : mode === 'rent' || mode === null ? RENT_TYPES : [];
  const has = q.amenities?.split(',') ?? [];
  const set = (k: string, v?: string) => setQ(({ [k]: _, ...rest }) => (v ? { ...rest, [k]: v } : rest));
  const chip = (on: boolean) => cn('h-11 rounded-full border px-4 text-[14px] font-medium transition-colors', on ? 'border-ink bg-ink text-white' : 'border-line-strong hover:border-ink');

  useEffect(() => {
    let off = false;
    setFound(null);
    const id = setTimeout(() => { apiClient.searchProperties({ ...q, page: 1, limit: 1 }).then((r: any) => { if (!off) setFound(r?.total ?? 0); }).catch(() => undefined); }, 350);
    return () => { off = true; clearTimeout(id); };
  }, [q]);

  const Count = ({ k, label }: { k: string; label: string }) => {
    const n = Number(q[k] ?? 0);
    const b = 'flex h-9 w-9 items-center justify-center rounded-full border border-line-strong hover:border-ink disabled:opacity-30';
    return (
      <div className="flex items-center justify-between py-2.5 text-[16px]">{label}
        <span className="flex items-center gap-3">
          <button type="button" disabled={!n} aria-label={`${label}: ${T.less}`} onClick={() => set(k, n > 1 ? String(n - 1) : undefined)} className={b}><Minus className="h-4 w-4" /></button>
          <span className="w-9 text-center">{n ? `${n}+` : T.any}</span>
          <button type="button" disabled={n >= 8} aria-label={`${label}: ${T.more}`} onClick={() => set(k, String(n + 1))} className={b}><Plus className="h-4 w-4" /></button>
        </span>
      </div>
    );
  };
  const head = 'mb-4 text-[18px] font-bold';

  return (
    <Sheet open wide onClose={onClose} title={T.title} footer={
      <div className="flex items-center justify-between gap-4">
        <button type="button" onClick={() => setQ((p) => Object.fromEntries(Object.entries(p).filter(([k, v]) => !SET.includes(k) && !(k === 'propertyType' && v !== 'hotel'))))} className="text-[15px] font-semibold underline underline-offset-4">{T.clear}</button>
        <button type="button" onClick={() => onApply(q)} className={blackBtn}>{found === null ? T.show : found ? T.found(found) : T.none}</button>
      </div>
    }>
      <div className="divide-y divide-line [&>section]:py-6 [&>section:first-child]:pt-2">
        <section><h3 className={head}>{T.price}</h3>
          <div className="grid grid-cols-2 gap-3">
            {([['minPrice', T.min], ['maxPrice', T.max]] as const).map(([k, label]) => <label key={k} className="text-[13px] text-ink-muted">{label}<input type="text" inputMode="numeric" value={q[k] ? Number(q[k]).toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US') : ''} onChange={(e) => set(k, e.target.value.replace(/\D/g, '').slice(0, 10).replace(/^0+/, ''))} className={cn(field, 'mt-1.5 text-ink')} /></label>)}
          </div>
        </section>
        {!!types.length && <section><h3 className={head}>{T.type}</h3><div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={!q.propertyType} onClick={() => set('propertyType')} className={chip(!q.propertyType)}>{T.any}</button>
          {types.map((x) => <button key={x} type="button" aria-pressed={q.propertyType === x} onClick={() => set('propertyType', x)} className={chip(q.propertyType === x)}>{t(`property_types.${x}`)}</button>)}
        </div></section>}
        {mode !== 'event_hall' && <section><h3 className="mb-2 text-[18px] font-bold">{T.rooms}</h3>{Count({ k: 'bedrooms', label: T.beds })}{Count({ k: 'bathrooms', label: T.baths })}</section>}
        <section><h3 className={head}>{T.has}</h3><div className="flex flex-wrap gap-2">
          {HAS.map(([k, en, fr]) => { const on = has.includes(k); return <button key={k} type="button" aria-pressed={on} onClick={() => set('amenities', (on ? has.filter((x) => x !== k) : [...has, k]).join(','))} className={chip(on)}>{lang === 'fr' ? fr : en}</button>; })}
        </div></section>
      </div>
    </Sheet>
  );
}
