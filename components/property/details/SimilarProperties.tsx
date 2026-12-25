'use client';

// "More places to explore" under a listing: one sideways row of cards.
import { useEffect, useState } from 'react';
import ListingRow, { toRowCard, type RowCard } from '@/components/home/ListingRow';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';

export default function SimilarProperties({ propertyId }: { propertyId: string; city?: string; type?: string; listingType?: string }) {
  const { t } = useAppText();
  const [items, setItems] = useState<RowCard[] | null>(null);
  useEffect(() => {
    let off = false;
    setItems(null);
    apiClient.getSimilarProperties(propertyId)
      .then((r: any) => { const l = r?.data ?? r?.properties ?? r; if (!off) setItems((Array.isArray(l) ? l : []).map(toRowCard)); })
      .catch(() => { if (!off) setItems([]); });
    return () => { off = true; };
  }, [propertyId]);
  return <ListingRow flush title={t('property_details.more_places_to_explore')} items={items ?? []} loading={!items} />;
}
