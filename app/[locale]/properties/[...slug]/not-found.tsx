'use client';

// A listing that was removed or isn't public. Still a real "not found" for search engines; people get
// the homes of the same town, read from the old address (/properties/bastos-yaounde/…).
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { blackBtn, quietBtn } from '@/components/account/ui';
import { Art } from '@/components/brand/Art';
import PropertyCard, { PropertyCardSkeleton } from '@/components/property/PropertyCard';
import apiClient from '@/lib/api';
import { useLanguage } from '@/contexts/LanguageContext';
import { landingPath } from '@/lib/landing';
import { toCard, type Card } from '@/lib/listing-card';
import { townOf } from '@/lib/towns';

const SHOWN = 10;
const ask = (q: Record<string, string>): Promise<Card[]> =>
  apiClient.searchProperties({ sortBy: 'viewsCount', sortOrder: 'desc', limit: SHOWN, ...q }).then((r: any) => (r?.properties ?? []).map(toCard));

export default function ListingGone() {
  const path = usePathname() ?? '';
  const { language } = useLanguage();
  const fr = language === 'fr';
  const town = useMemo(() => { try { return townOf({ city: decodeURIComponent(path) }); } catch { return null; } }, [path]);
  const [homes, setHomes] = useState<{ list: Card[]; near: boolean } | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      const near = town ? await ask({ city: town }).catch(() => []) : [];
      const list = near.length ? near : await ask({}).catch(() => []);
      if (live) setHomes({ list, near: near.length > 0 });
    })();
    return () => { live = false; };
  }, [town]);
  const to = (kind: 'rent' | 'stays') => `/${language}${landingPath({ kind, town: town ?? undefined })}`;
  const at = town ? (fr ? ` à ${town}` : ` in ${town}`) : '';
  return (
    <main className="mx-auto min-h-screen w-full max-w-[1440px] bg-white px-5 pb-24 pt-[112px] text-ink md:px-10 md:pt-[132px]">
      <header className="flex flex-col items-center text-center">
        <Art name="search" size={104} />
        <h1 className="mt-4 text-[26px] font-bold leading-tight tracking-[-0.03em] md:text-[34px]">{fr ? 'Ce logement n’est pas disponible' : 'This home isn’t available'}</h1>
        <p className="mt-2 max-w-[460px] text-[16px] leading-6 text-ink-muted">{fr ? 'L’annonce a été retirée ou n’est pas en ligne. D’autres logements vous attendent.' : 'The listing was removed or isn’t online. There are other homes to see.'}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href={to('stays')} className={blackBtn}>{fr ? `Séjours${at}` : `Stays${at}`}</Link>
          <Link href={to('rent')} className={quietBtn}>{fr ? `Locations${at}` : `Homes to rent${at}`}</Link>
        </div>
      </header>
      {(!homes || homes.list.length > 0) && (
        <section className="mt-14">
          <h2 className="mb-5 text-[22px] font-bold tracking-[-0.02em]">{homes?.near ? (fr ? `Autres logements${at}` : `Other homes${at}`) : fr ? 'Logements populaires' : 'Popular homes'}</h2>
          <div className="grid grid-cols-2 gap-x-3.5 gap-y-6 sm:grid-cols-3 md:gap-x-5 md:gap-y-8 lg:grid-cols-4 xl:grid-cols-5">
            {homes ? homes.list.map((c) => <PropertyCard key={c.id} card={c} />) : Array.from({ length: SHOWN }, (_, i) => <PropertyCardSkeleton key={i} />)}
          </div>
        </section>
      )}
    </main>
  );
}
