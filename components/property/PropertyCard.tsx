'use client';

// The app's listing card: photo, "Apartment in Yaoundé", beds and baths, price and rating.
import { memo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Heart, ShieldCheck, Star } from '@/components/icons';
import { Art } from '@/components/brand/Art';
import { useFavorites } from '@/contexts/FavoritesContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCurrency } from '@/hooks/useCurrency';
import { useAppText } from '@/lib/app-text';
import { getLocalizedHref } from '@/lib/i18n';
import { sized } from '@/lib/img';
import type { Card } from '@/lib/listing-card';
import { buildPropertyPath } from '@/lib/propertyutils';
import { cn, dayZone } from '@/lib/utils';

const PHOTO = 'relative aspect-[1/0.88] w-full overflow-hidden rounded-[18px]';

export const PropertyCardSkeleton = () => (
  <div className="animate-pulse" aria-hidden>
    <div className={cn(PHOTO, 'bg-line')} />
    <div className="space-y-[7px] pt-[13px]">
      <div className="h-3.5 w-3/4 rounded bg-line" />
      <div className="h-3 w-1/2 rounded bg-surface-hover" />
      <div className="h-3 w-2/5 rounded bg-line" />
    </div>
  </div>
);

const words = (s: string) => s.replace(/_/g, ' ').replace(/(^|\s)\S/g, (c) => c.toUpperCase());

function Photo({ src, alt, onLost }: { src: string; alt: string; /** The photo no longer exists */ onLost: () => void }) {
  return (
    <img src={sized(src, 480)} alt={alt} loading="lazy" decoding="async" draggable={false} onError={onLost}
      // It may have failed before the page was ready to hear about it
      ref={(el) => { if (el?.complete && el.naturalWidth === 0 && el.currentSrc) onLost(); }}
      className="h-full w-full object-cover text-transparent" />
  );
}

function PropertyCard({ card, single = false, corner, onHover }: { card: Card; /** Takes the heart's place (removing from a list) */ corner?: ReactNode; /** One photo, in sideways rows: a swipe always moves the row */ single?: boolean; onHover?: (id: string | null) => void }) {
  const { t, locale } = useAppText();
  const { language } = useLanguage();
  const { formatMoney } = useCurrency();
  const { isFavorite, toggleFavorite } = useFavorites();
  const fr = language === 'fr';
  const saved = isFavorite(card.id);

  // Photos are only fetched once they are about to be seen
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [ready, setReady] = useState(1);
  const [lost, setLost] = useState<string[]>([]);
  const alive = card.images.filter((x) => !lost.includes(x));
  const photos = single ? alive.slice(0, 1) : alive;
  const see = (n: number) => setReady((r) => Math.max(r, n));
  const step = (d: 1 | -1) => { const el = box.current; if (el) { see(at + d + 2); el.scrollTo({ left: (at + d) * el.clientWidth, behavior: 'smooth' }); } };

  const typeKey = `property_types.${card.type}`;
  const type = card.type === 'event_hall' ? (fr ? 'Salle de fête' : 'Event hall') : card.type ? (t(typeKey) === typeKey ? words(card.type) : t(typeKey)) : '';
  const place = card.place ? words(card.place) : '';
  const name = type && place ? `${type} ${t('property_types.in')} ${place}` : type || place || card.title;
  const sub = [card.beds && t(card.beds > 1 ? 'property.bed_other' : 'property.bed_one', { count: card.beds }), card.baths && t(card.baths > 1 ? 'property.bath_other' : 'property.bath_one', { count: card.baths })].filter(Boolean).join(' · ')
    || (card.availableFrom ? t('property.available_from', { date: new Date(card.availableFrom).toLocaleDateString(locale, { day: 'numeric', month: 'short', ...dayZone(card.availableFrom) }) }) : card.title);
  const night = card.listingType === 'short_term';
  const unit = card.listingType === 'rent' || (night && card.pricingUnit === 'monthly') ? t('property_types.per_month')
    : night ? (card.pricingUnit === 'weekly' ? (fr ? '/semaine' : '/week') : t('property_types.per_night')) : card.listingType === 'event_hall' ? t('property_types.per_day') : '';
  const was = card.originalPrice && card.originalPrice > card.price && card.price > 0 ? card.originalPrice : null;
  // Beyond an hour nobody walks: say how far instead (80 m a minute, streets 1.3 times longer than a straight line)
  const km = card.walk && card.walk > 60 ? Math.round((card.walk * 80) / 1300) : 0;
  const note = km ? (fr ? `Campus à ${km} km` : `${km} km from campus`) : card.walk ? (fr ? `Campus à ${card.walk} min à pied` : `${card.walk} min walk to campus`)
    : card.nights && card.nightsPercent ? t('explore.night_discount', { percent: card.nightsPercent, nights: card.nights })
    : night && card.monthly ? t('explore.monthly_discount', { percent: card.monthly }) : night && card.weekly ? t('explore.weekly_discount', { percent: card.weekly }) : '';
  const href = getLocalizedHref(buildPropertyPath(card.id, card.slug), language);
  const arrow = 'absolute top-1/2 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-ink opacity-0 shadow-soft transition-opacity focus-visible:opacity-100 group-hover:opacity-100 md:flex';

  return (
    <article className="group relative min-w-0" onMouseEnter={() => { see(2); onHover?.(card.id); }} onMouseLeave={() => onHover?.(null)}>
      <div className={cn(PHOTO, 'bg-line')}>
        <Link href={href} tabIndex={-1} aria-hidden className="block h-full">
          <div ref={box} onScroll={(e) => { const el = e.currentTarget; const n = Math.round(el.scrollLeft / el.clientWidth); if (n !== at) { setAt(n); see(n + 2); } }} dir="ltr"
            className={cn('flex h-full', photos.length > 1 && 'snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden')}>
            {photos.length ? photos.map((src, i) => <span key={src} className="block h-full w-full shrink-0 snap-start snap-always">{i < ready && <Photo src={src} alt={i ? '' : name} onLost={() => setLost((l) => (l.includes(src) ? l : [...l, src]))} />}</span>)
              : <span className="flex h-full w-full items-center justify-center bg-surface-alt"><Art name="house" size={72} /></span>}
          </div>
        </Link>
        {photos.length > 1 && (
          <>
            {at > 0 && <button type="button" onClick={() => step(-1)} aria-label={fr ? 'Photo précédente' : 'Previous photo'} className={cn(arrow, 'left-2')}><ChevronLeft className="h-4 w-4" /></button>}
            {at < photos.length - 1 && <button type="button" onClick={() => step(1)} aria-label={fr ? 'Photo suivante' : 'Next photo'} className={cn(arrow, 'right-2')}><ChevronRight className="h-4 w-4" /></button>}
            <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-2.5 flex justify-center gap-1">
              {photos.slice(0, 5).map((_, i) => <span key={i} className={cn('h-[5px] w-[5px] rounded-full', i === Math.min(at, 4) ? 'bg-white' : 'bg-white/55')} />)}
            </span>
          </>
        )}
        <span className="pointer-events-none absolute left-2.5 right-12 top-2.5 flex flex-wrap items-center gap-1.5">
          {!!card.rating && card.rating >= 4.8 && (card.reviewCount ?? 0) >= 3 && <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-ink">{t('property.guest_favourite')}</span>}
          {card.verified && <span title={fr ? 'Vérifié' : 'Verified'} className="rounded-full bg-black/45 p-[5px]"><ShieldCheck className="h-3.5 w-3.5 text-white" /></span>}
        </span>
        {corner ?? (
          <button type="button" onClick={() => toggleFavorite(card.id)} aria-pressed={saved} aria-label={saved ? (fr ? 'Retirer des favoris' : 'Remove from wishlists') : (fr ? 'Ajouter aux favoris' : 'Save to wishlists')} className="absolute right-0.5 top-0.5 flex h-11 w-11 items-center justify-center transition-transform active:scale-90">
            <Heart className={cn('h-[22px] w-[22px]', saved ? 'fill-[#E51D53] text-[#E51D53]' : 'fill-black/25 text-white')} strokeWidth={2} />
          </button>
        )}
      </div>
      <Link href={href} className="block px-0.5 pt-2.5 text-ink">
        <h3 className="truncate text-[14px] font-bold leading-5">{name}</h3>
        <p className="truncate text-[13px] leading-[19px] text-ink-muted">{sub}</p>
        <div className="flex items-baseline justify-between gap-2 text-[13px] leading-5">
          <p className="min-w-0 truncate">
            {was && <span className="mr-1.5 text-ink-faint line-through">{formatMoney(was)}</span>}
            <span className="font-bold">{formatMoney(card.price)}</span><span className="text-ink-muted">{unit}</span>
          </p>
          {!!card.rating && <span className="flex shrink-0 items-center gap-1 font-medium"><Star className="h-3 w-3 fill-[#FFC107] text-[#FFC107]" />{card.rating.toFixed(1)}</span>}
        </div>
        {was ? <p className="mt-0.5"><span className="rounded bg-[#DEF7EC] px-1.5 py-0.5 text-[11px] font-bold text-[#03543F]">{t('explore.save_percent', { percent: Math.round(((was - card.price) / was) * 100) })}</span></p>
          : note ? <p className="truncate text-[12px] leading-[18px] text-ink-muted">{note}</p> : null}
      </Link>
    </article>
  );
}

export default memo(PropertyCard);
