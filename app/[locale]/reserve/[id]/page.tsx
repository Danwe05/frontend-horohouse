'use client';

import { use, useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import apiClient from '@/lib/api';
import { Art } from '@/components/brand/Art';
import RentFlow from '@/components/reserve/RentFlow';
import StayFlow from '@/components/reserve/StayFlow';
import { primaryBtn, softBtn } from '@/components/reserve/StayPickers';
import { Skeleton } from '@/components/ui/skeleton';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAppText } from '@/lib/app-text';
import { isHotel, rememberedListing } from '@/lib/stay-booking';

export default function ReservePage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { id } = use(params);
  const { t } = useAppText();
  const { language } = useLanguage();
  const router = useRouter();
  const [property, setProperty] = useState<any>(() => rememberedListing(id));
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    apiClient.getProperty(id).then((r: any) => { const p = r?.data ?? r; if (p?._id) setProperty(p); else setFailed(true); }).catch(() => setFailed(true));
  }, [id]);
  useEffect(load, [load]);

  const listing = `/${language}/properties/${id}`;
  const stay = property && (property.listingType === 'short_term' || (isHotel(property) && property.listingType !== 'rent'));
  const rent = property?.listingType === 'rent';
  // Halls and anything else are asked for on their own page
  useEffect(() => { if (property && !stay && !rent) router.replace(listing); }, [property, stay, rent, router, listing]);

  if (stay) return <StayFlow property={property} />;
  if (rent) return <RentFlow property={property} />;
  if (failed) {
    return (
      <div className="flex min-h-[80vh] flex-col items-center justify-center gap-3 px-6 text-center">
        <Art name="search" size={124} />
        <h1 className="mb-3 mt-3 text-[22px] font-bold text-ink">{t('reserve.property_not_found')}</h1>
        <button type="button" onClick={load} className={`${primaryBtn} max-w-[260px]`}>{language === 'fr' ? 'Réessayer' : 'Try again'}</button>
        <button type="button" onClick={() => router.push(listing)} className={`${softBtn} max-w-[260px]`}>{t('reserve.go_back')}</button>
      </div>
    );
  }
  return (
    <div className="mx-auto min-h-screen max-w-[1080px] space-y-6 px-5 pt-8 md:px-8 md:pt-[116px]" aria-busy>
      <Skeleton className="h-10 w-64 bg-surface-hover" /><Skeleton className="h-[320px] w-full rounded-[24px] bg-surface-hover" />
    </div>
  );
}
