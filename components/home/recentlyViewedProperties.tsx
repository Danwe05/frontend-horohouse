'use client';

// "Recently viewed" in the chosen category: signed-in people only; hidden when there is nothing yet.
import { useEffect, useState } from 'react';
import apiClient from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { modeQuery, type Mode } from '@/lib/listing-search';
import ListingRow, { toRowCard } from './ListingRow';

export default function RecentlyViewedProperties({ mode }: { mode: Mode }) {
  const { t, language } = useLanguage();
  const _t = t as any;
  const fr = language === 'fr';
  const { isAuthenticated } = useAuth();
  const [items, setItems] = useState<any[]>([]);

  useEffect(() => {
    if (!isAuthenticated) { setItems([]); return; }
    let cancelled = false;
    apiClient
      .getViewedProperties({ page: 1, limit: 40, sortBy: 'viewedAt', sortOrder: 'desc' })
      .then((data: any) => { if (!cancelled) setItems(Array.isArray(data?.properties) ? data.properties : []); })
      .catch(() => { if (!cancelled) setItems([]); });
    return () => { cancelled = true; };
  }, [isAuthenticated]);

  const want = modeQuery(mode);
  const cards = items
    .filter((p) => (!want.listingType || p.listingType === want.listingType) && (!want.propertyType || (p.type ?? p.propertyType) === want.propertyType) && (!want.isStudentFriendly || p.isStudentFriendly))
    .slice(0, 12).map(toRowCard);
  if (!isAuthenticated || !cards.length) return null;
  return (
    <ListingRow
      title={_t.recentlyViewed?.title || (fr ? 'Vus récemment' : 'Recently viewed')}
      seeAllHref="/viewed-properties"
      seeAllLabel={fr ? 'Voir l’historique' : 'See history'}
      items={cards}
      loading={false}
    />
  );
}
