'use client';

// Churches, hospitals, restaurants… around a listing (found by the server in OpenStreetMap).
// Hidden when nothing is known nearby.
import { useEffect, useState } from 'react';
import apiClient from '@/lib/api';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Sheet } from '@/components/brand/Sheet';
import { useAppText } from '@/lib/app-text';
import { PLACE_ICONS, distanceText, type Line } from '@/lib/listing-details';
import { cn } from '@/lib/utils';
import { IconLine, PlainLines, ShowAll } from './parts';

interface Place { category: string; name?: string; distance: number }
const SHOWN = 6;

export default function NearbyPlaces({ propertyId }: { propertyId: string }) {
  const { t, locale } = useAppText();
  const [places, setPlaces] = useState<Place[]>([]);
  const [cat, setCat] = useState('all');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let on = true;
    apiClient.request({ method: 'GET', url: `/properties/${propertyId}/nearby` })
      .then((r: any) => { if (on) setPlaces((Array.isArray(r?.places) ? r.places : []).filter((p: Place) => PLACE_ICONS[p.category])); })
      .catch(() => undefined);
    return () => { on = false; };
  }, [propertyId]);

  if (!places.length) return null;
  const cats = Object.keys(PLACE_ICONS).filter((c) => places.some((p) => p.category === c));
  const lines: Line[] = places.filter((p) => cat === 'all' || p.category === cat).map((p) => {
    const one = t(`nearby.one_${p.category}`);
    const minutes = Math.max(1, Math.ceil(p.distance / 80));
    const d = distanceText(p.distance, locale);
    const away = minutes <= 25 ? t('nearby.walk', { distance: d, n: minutes }) : d;
    return { icon: PLACE_ICONS[p.category], text: p.name ?? one, sub: p.name ? `${one} · ${away}` : away };
  });

  return (
    <div className="mt-8">
      <div className="flex items-center gap-3">
        <ArtIcon name="pin" size={42} />
        <div>
          <h3 className="text-[18px] font-bold tracking-[-0.01em] text-ink">{t('nearby.title')}</h3>
          <p className="text-[14px] text-ink-muted">{t('nearby.sub')}</p>
        </div>
      </div>
      <div className="-mx-5 mt-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
        {['all', ...cats].map((c) => (
          <button key={c} type="button" onClick={() => setCat(c)} aria-pressed={cat === c}
            className={cn('h-10 shrink-0 rounded-full px-4 text-[14px] font-semibold transition-colors', cat === c ? 'bg-ink text-white' : 'bg-surface-hover text-ink hover:bg-line')}>
            {c === 'all' ? t('nearby.all') : t(`nearby.many_${c}`)}
          </button>
        ))}
      </div>
      <div className="mt-6 grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
        {lines.slice(0, SHOWN).map((l, i) => <IconLine key={i} line={l} />)}
      </div>
      {lines.length > SHOWN && <ShowAll onClick={() => setOpen(true)}>{t('nearby.show_all', { count: lines.length })}</ShowAll>}
      <p className="mt-4 text-[13px] text-ink-muted">{t('nearby.source')}</p>
      <Sheet open={open} onClose={() => setOpen(false)} title={cat === 'all' ? t('nearby.title') : t(`nearby.many_${cat}`)}>
        <PlainLines lines={lines} />
      </Sheet>
    </div>
  );
}
