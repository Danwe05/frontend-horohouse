'use client';

// Where it is: an address looked up, then a pin on the map. For homes and event halls.
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { MapPin } from '@/components/icons';
import { field, smallBtn } from '@/components/account/ui';
import { Loader } from '@/components/brand/Loader';
import { warn } from '@/components/feedback/notify';
import { useAppText } from '@/lib/app-text';
import { searchSpots, spotAt, type Spot } from '@/lib/geocode';
import type { ListingForm } from '@/lib/listing-form';
import { Labeled } from './parts';
import { FORM } from './texts';

const PinMap = dynamic(() => import('./PinMap'), { ssr: false, loading: () => <div className="h-full animate-pulse bg-line/70" /> });
export type Place = Pick<ListingForm, 'address' | 'city' | 'neighborhood' | 'lat' | 'lng'>;

export function PlaceStep({ f, set }: { f: Place; set: (x: Partial<Place>) => void }) {
  const { lang } = useAppText();
  const T = FORM[lang];
  const [found, setFound] = useState<Spot[]>([]);
  const [open, setOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const call = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { call.current?.abort(); if (timer.current) clearTimeout(timer.current); }, []);

  const type = (address: string) => {
    set({ address });
    if (timer.current) clearTimeout(timer.current);
    call.current?.abort();
    if (address.trim().length < 3) { setFound([]); return; }
    timer.current = setTimeout(async () => {
      const c = new AbortController(); call.current = c;
      try { const l = await searchSpots(address, lang, c.signal); setFound(l); setOpen(true); } catch { if (!c.signal.aborted) setFound([]); }
    }, 300);
  };
  const pick = (s: Spot) => { set({ address: s.label, city: s.city || f.city, neighborhood: s.area || f.neighborhood, lat: s.lat, lng: s.lng }); setOpen(false); setFound([]); };
  // A pin moved by hand: the address typed is kept, the city follows
  const move = async (lat: number, lng: number) => {
    set({ lat, lng });
    call.current?.abort();
    const c = new AbortController(); call.current = c;
    try { const s = await spotAt(lat, lng, lang, c.signal); if (s && !c.signal.aborted) set({ ...(s.city && { city: s.city }), ...(s.area && { neighborhood: s.area }), ...(!f.address.trim() && { address: s.label }) }); } catch { /* the city can be typed */ }
  };
  const here = () => {
    if (!navigator.geolocation) { warn(FORM.en.noPlace, FORM.fr.noPlace); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition((p) => { setLocating(false); void move(p.coords.latitude, p.coords.longitude); }, () => { setLocating(false); warn(FORM.en.noPlace, FORM.fr.noPlace); }, { timeout: 10_000, enableHighAccuracy: true });
  };
  return (
    <div className="space-y-5">
      <div className="relative" onBlur={() => setTimeout(() => setOpen(false), 150)}>
        <Labeled label={T.look}><input value={f.address} maxLength={200} autoComplete="off" onFocus={() => found.length && setOpen(true)} onChange={(e) => type(e.target.value)} placeholder={T.lookPh} className={field} /></Labeled>
        {open && found.length > 0 && <ul className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-[22px] bg-white p-2 shadow-float">{found.map((s, i) => <li key={i}><button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(s)} className="w-full rounded-2xl px-4 py-3 text-left hover:bg-surface-hover"><span className="block truncate text-[15px] font-semibold">{s.label}</span><span className="block truncate text-[13px] text-ink-muted">{[s.area, s.city].filter(Boolean).join(', ')}</span></button></li>)}</ul>}
      </div>
      <button type="button" disabled={locating} onClick={here} className={smallBtn}>{locating ? <Loader className="text-current" /> : <MapPin className="h-4 w-4" />}{T.here}</button>
      <div className="h-[320px] overflow-hidden rounded-[24px] bg-surface-alt"><PinMap lat={f.lat} lng={f.lng} onMove={(a, b) => void move(a, b)} /></div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><Labeled label={T.cityL}><input value={f.city} maxLength={60} onChange={(e) => set({ city: e.target.value })} className={field} /></Labeled><Labeled label={T.areaL} hint={T.optional}><input value={f.neighborhood} maxLength={80} onChange={(e) => set({ neighborhood: e.target.value })} className={field} /></Labeled></div>
    </div>
  );
}
