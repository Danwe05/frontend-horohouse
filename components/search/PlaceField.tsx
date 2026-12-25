'use client';

// "Where": a city or an area, with suggestions in Cameroon.
import { useEffect, useRef, useState } from 'react';
import { MapPin } from '@/components/icons';
import { Loader } from '@/components/brand/Loader';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';

type Place = { name: string; full: string };
export const FIELD = 'w-full min-w-0 truncate bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-faint';
const KINDS = ['place', 'municipality', 'locality', 'neighbourhood', 'neighborhood', 'district', 'region'];

export default function PlaceField({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  const { language } = useLanguage();
  const fr = language === 'fr';
  const [places, setPlaces] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cursor, setCursor] = useState(-1);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wanted = useRef('');
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const lookUp = async (q: string) => {
    const key = process.env.NEXT_PUBLIC_MAPTILER_API_KEY;
    if (!key || q.trim().length < 2) { setPlaces([]); return; }
    setBusy(true);
    try {
      const r = await fetch(`https://api.maptiler.com/geocoding/${encodeURIComponent(q)}.json?key=${key}&limit=6&autocomplete=true&country=cm&language=${fr ? 'fr' : 'en'}`);
      const d = await r.json();
      if (wanted.current === q) setPlaces((d.features ?? []).filter((f: any) => (f.place_type ?? []).some((k: string) => KINDS.includes(k))).map((f: any) => ({ name: f.text, full: f.place_name })));
    } catch { setPlaces([]); } finally { setBusy(false); }
  };
  const type = (v: string) => {
    onChange(v); setOpen(true); setCursor(-1); wanted.current = v;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void lookUp(v), 280);
  };
  const pick = (p: Place) => { onChange(p.name); setOpen(false); setPlaces([]); };
  const onKey = (e: React.KeyboardEvent) => {
    if (!open || !places.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setCursor((c) => Math.min(c + 1, places.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setCursor((c) => Math.max(c - 1, -1)); }
    else if (e.key === 'Enter' && cursor >= 0) { e.preventDefault(); pick(places[cursor]); }
    else if (e.key === 'Escape') setOpen(false);
  };

  return (
    <div onBlur={() => setOpen(false)}>
      <input id={id} value={value} onChange={(e) => type(e.target.value)} onFocus={() => value && setOpen(true)} onKeyDown={onKey} placeholder={fr ? 'Une ville ou un quartier' : 'Search a city or area'}
        autoComplete="off" role="combobox" aria-expanded={open && !!places.length} aria-controls={`${id}-list`} className={FIELD} />
      {busy && <Loader className="absolute right-4 top-1/2 -translate-y-1/2" />}
      {open && !!places.length && (
        <ul id={`${id}-list`} role="listbox" className="absolute left-0 top-full z-30 mt-3 w-full min-w-[300px] overflow-hidden rounded-3xl bg-white p-2 shadow-float">
          {places.map((p, i) => (
            <li key={p.full} role="option" aria-selected={i === cursor}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(p)} className={cn('flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left', i === cursor ? 'bg-surface-hover' : 'hover:bg-surface-alt')}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-hover"><MapPin className="h-5 w-5" strokeWidth={1.75} /></span>
                <span className="min-w-0"><span className="block truncate text-[15px]">{p.name}</span><span className="block truncate text-[13px] text-ink-muted">{p.full}</span></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
