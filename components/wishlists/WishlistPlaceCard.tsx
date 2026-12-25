'use client';

// One saved place (my lists, a shared list, all saved or recently viewed): the listing card, with a remove button instead of the heart.
import { useMemo } from 'react';
import { X } from '@/components/icons';
import PropertyCard from '@/components/property/PropertyCard';
import { toCard } from '@/lib/listing-card';

export default function WishlistPlaceCard({ place, onRemove, removeLabel }: { place: any; onRemove?: () => void; removeLabel?: string }) {
  const card = useMemo(() => toCard(place), [place]);
  return (
    <PropertyCard card={card} corner={onRemove && (
      <button type="button" onClick={onRemove} aria-label={removeLabel} title={removeLabel} className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white text-ink shadow-soft transition-transform hover:scale-105"><X className="h-4 w-4" /></button>
    )} />
  );
}
