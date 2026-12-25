'use client';

// The places found, as price pins. Hovering a card only repaints its own pin.
import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { X } from '@/components/icons';
import { Loader } from '@/components/brand/Loader';
import PropertyCard from '@/components/property/PropertyCard';
import { useCurrency } from '@/hooks/useCurrency';
import { useAppText } from '@/lib/app-text';
import type { Card } from '@/lib/listing-card';

// See MapView: the map's worker is served from this site
if (typeof window !== 'undefined' && maplibregl.getVersion() === '6.18.0') maplibregl.setWorkerUrl('/maplibre/maplibre-gl-worker-6.18.0.mjs');

export type Pin = { card: Card; lng: number; lat: number };
const PIN = 'cursor-pointer font-sans whitespace-nowrap rounded-full border border-black/10 bg-white px-2.5 py-1 text-[13px] font-bold text-ink shadow-soft transition-colors';

export default function ResultsMap({ pins, search, active }: { pins: Pin[]; /** Changes with each new search: the map then frames its places */ search: string; active: string | null }) {
  const { lang } = useAppText();
  const { formatMoney } = useCurrency();
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const shown = useRef(new Map<string, { marker: maplibregl.Marker; el: HTMLElement }>());
  const lit = useRef<string[]>([]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<Card | null>(null);
  const pinsRef = useRef(pins);
  pinsRef.current = pins;

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_MAPTILER_API_KEY;
    if (!box.current || !key) { setFailed(true); return; }
    const all = shown.current;
    let m: maplibregl.Map;
    try {
      m = new maplibregl.Map({ container: box.current, style: `https://api.maptiler.com/maps/streets-v4/style.json?key=${key}`, center: [11.5167, 3.8667], zoom: 11, attributionControl: { compact: true } });
    } catch { setFailed(true); return; }
    map.current = m;
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    m.once('style.load', () => setReady(true));
    m.on('click', () => setOpen(null));
    return () => { all.clear(); m.remove(); map.current = null; };
  }, []);

  // Add the new pins, drop those gone, leave the others alone
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const all = shown.current;
    const want = new Set(pins.map((p) => p.card.id));
    all.forEach((v, id) => { if (!want.has(id)) { v.marker.remove(); all.delete(id); } });
    for (const p of pins) {
      const price = formatMoney(p.card.price, { compact: true }).replace(/^([A-Z]{3,4})(.+)$/, lang === 'fr' ? '$2 $1' : '$1 $2');
      const old = all.get(p.card.id);
      if (old) { old.el.firstElementChild!.textContent = price; continue; }
      const el = document.createElement('div');
      const b = document.createElement('button');
      b.type = 'button'; b.className = PIN; b.textContent = price; b.setAttribute('aria-label', `${p.card.title}, ${price}`);
      b.addEventListener('click', (e) => { e.stopPropagation(); setOpen(p.card); });
      el.append(b);
      all.set(p.card.id, { el, marker: new maplibregl.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(m) });
    }
  }, [pins, ready, formatMoney, lang]);

  // Frame the places of a new search, not each time more are loaded
  useEffect(() => {
    setOpen(null);
    const m = map.current;
    const l = pinsRef.current;
    if (!m || !ready || !search || !l.length) return;
    const b = new maplibregl.LngLatBounds();
    l.forEach((p) => b.extend([p.lng, p.lat]));
    m.fitBounds(b, { padding: 70, maxZoom: 14, duration: 600 });
  }, [search, ready]);

  useEffect(() => {
    for (const id of lit.current) { const v = shown.current.get(id); if (v) { v.el.style.zIndex = ''; (v.el.firstElementChild as HTMLElement).style.cssText = ''; } }
    lit.current = [active, open?.id].filter((x): x is string => !!x);
    for (const id of lit.current) { const v = shown.current.get(id); if (v) { v.el.style.zIndex = '2'; (v.el.firstElementChild as HTMLElement).style.cssText = 'background:#222;color:#fff'; } }
  }, [active, open]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-surface-hover">
      <div ref={box} className="h-full w-full" />
      {!ready && <div className="absolute inset-0 flex items-center justify-center bg-surface-hover text-[14px] text-ink-muted">{failed ? (lang === 'fr' ? 'La carte n’est pas disponible.' : 'The map isn’t available.') : <Loader size="large" />}</div>}
      {open && (
        <div className="absolute bottom-5 left-1/2 z-10 w-[240px] -translate-x-1/2 rounded-3xl bg-white p-2 pb-3 shadow-float">
          <PropertyCard key={open.id} card={open} single />
          <button type="button" onClick={() => setOpen(null)} aria-label={lang === 'fr' ? 'Fermer' : 'Close'} className="absolute left-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-soft"><X className="h-4 w-4" /></button>
        </div>
      )}
    </div>
  );
}
