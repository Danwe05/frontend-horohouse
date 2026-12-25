'use client';

import { useCallback, useEffect, useState } from 'react';
import apiClient from '@/lib/api';
import { Art } from '@/components/brand/Art';
import ListingView from '@/components/property/listing/ListingView';
import { primaryBtn } from '@/components/reserve/StayPickers';
import { Skeleton } from '@/components/ui/skeleton';
import { useLanguage } from '@/contexts/LanguageContext';

export default function PropertyDetailClient({ id, initialData, trail }: { id: string; initialData?: any; /** The pages this listing is in: "Short stays › Douala" */ trail?: { name: string; path: string }[] }) {
  const { language } = useLanguage();
  const fr = language === 'fr';
  const [property, setProperty] = useState<any>(initialData ?? null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    apiClient.getProperty(id).then((r: any) => setProperty(r?.data ?? r)).catch(() => setFailed(true));
  }, [id]);
  useEffect(() => { if (!initialData) load(); }, [initialData, load]);

  if (property) return <ListingView property={property} trail={trail} />;
  if (failed) {
    return (
      <div className="flex min-h-[80vh] flex-col items-center justify-center px-6 text-center">
        <Art name="search" size={124} />
        <h1 className="mb-6 mt-5 text-[22px] font-bold text-ink">{fr ? 'Ce logement n’a pas pu s’afficher' : 'This listing couldn’t load'}</h1>
        <button type="button" onClick={load} className={`${primaryBtn} !w-auto`}>{fr ? 'Réessayer' : 'Try again'}</button>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-[1200px] md:px-8 md:pt-[148px]">
      <Skeleton className="h-[340px] w-full rounded-none bg-surface-hover md:h-[480px] md:rounded-[28px]" />
      <div className="space-y-4 p-6"><Skeleton className="mx-auto h-8 w-2/3 bg-surface-hover" /><Skeleton className="mx-auto h-5 w-1/3 bg-surface-hover" /></div>
    </div>
  );
}
