'use client';

// Choose a university, school or city: the search opened from the student pages.
import { useMemo, useState } from 'react';
import { Check, MapPin, Search } from '@/components/icons';
import { Sheet } from '@/components/brand/Sheet';
import { CAMPUSES } from '@/lib/campuses';
import { useAppText } from '@/lib/app-text';

export const CITIES = [...new Set(CAMPUSES.map((c) => c.city))];
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ').toLowerCase();

export type Place = { campus?: string; city?: string };

export function SchoolPicker({ open, onClose, now, onPick, schoolsOnly }: { /** No cities: for "where do you study" */ schoolsOnly?: boolean; open: boolean; onClose: () => void; now: Place; onPick: (p: Place) => void }) {
  const { t, lang } = useAppText();
  const [q, setQ] = useState('');
  const { cities, schools } = useMemo(() => {
    const words = plain(q).split(/\s+/).filter(Boolean);
    const fits = (s: string) => words.every((w) => plain(s).includes(w));
    return { cities: schoolsOnly ? [] : CITIES.filter(fits), schools: CAMPUSES.filter((c) => fits(`${c.name} ${c.short} ${c.city}`)) };
  }, [q, schoolsOnly]);
  const row = 'flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition-colors hover:bg-surface-alt';
  const head = 'px-3 pb-1 pt-4 text-[14px] font-semibold text-ink-muted';
  return (
    <Sheet open={open} onClose={onClose} title={t('campus.choose')}>
      <label className="sticky top-0 z-10 flex h-[52px] items-center gap-3 rounded-full border border-field bg-white px-5 focus-within:border-ink focus-within:ring-1 focus-within:ring-ink">
        <Search className="h-5 w-5 shrink-0" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('campus.search_placeholder')} aria-label={t('campus.search_placeholder')} className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink-faint" />
      </label>
      <div className="-mx-3 min-h-[45vh]">
        {!!schools.length && <p className={head}>{lang === 'fr' ? 'Universités et écoles' : 'Universities and schools'}</p>}
        {schools.map((c) => (
          <button key={c.id} type="button" className={row} onClick={() => onPick({ campus: c.id })}>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface-hover text-[15px] font-bold">{c.short[0]}</span>
            <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold leading-5">{c.name}</span><span className="block text-[14px] text-ink-muted">{c.short} · {c.city}</span></span>
            {now.campus === c.id && <Check className="h-5 w-5 shrink-0" />}
          </button>
        ))}
        {!!cities.length && <p className={head}>{lang === 'fr' ? 'Villes' : 'Cities'}</p>}
        {cities.map((c) => (
          <button key={c} type="button" className={row} onClick={() => onPick({ city: c })}>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface-hover"><MapPin className="h-5 w-5" /></span>
            <span className="flex-1 text-[15px] font-semibold">{c}</span>
            {now.city === c && <Check className="h-5 w-5 shrink-0" />}
          </button>
        ))}
        {!schools.length && !cities.length && <p className="px-3 py-10 text-center text-[15px] text-ink-muted">{lang === 'fr' ? 'Aucune école ni ville à ce nom.' : 'No school or city with that name.'}</p>}
      </div>
    </Sheet>
  );
}
