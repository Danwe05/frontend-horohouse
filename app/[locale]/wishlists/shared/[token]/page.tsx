'use client';

// A wishlist someone shared by link: read-only, no sign-in needed.
import { Loader } from '@/components/brand/Loader';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';

import WishlistPlaceCard from '@/components/wishlists/WishlistPlaceCard';
import { wishlistsApi, type SharedWishlist } from '@/lib/wishlists';

const TEXT = {
  en: {
    by: (n: string) => `Shared by ${n}`, byNone: 'A shared wishlist', places: (n: number) => (n === 1 ? '1 place' : `${n} places`),
    gone: 'This link no longer works', goneBody: 'The person who shared this wishlist may have stopped sharing it.',
    explore: 'Explore HoroHouse', perNight: '/ night',
  },
  fr: {
    by: (n: string) => `Partagée par ${n}`, byNone: 'Une liste partagée', places: (n: number) => `${n} logement(s)`,
    gone: 'Ce lien ne fonctionne plus', goneBody: 'La personne qui a partagé cette liste a peut-être arrêté de la partager.',
    explore: 'Découvrir HoroHouse', perNight: '/ nuit',
  },
};

export default function SharedWishlistPage() {
  const { locale, token } = useParams<{ locale: string; token: string }>();
  const T = locale === 'fr' ? TEXT.fr : TEXT.en;
  const [list, setList] = useState<SharedWishlist | null>(null);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    wishlistsApi.shared(token).then(setList).catch(() => setGone(true));
  }, [token]);

  return (
    <main className="min-h-screen bg-white pt-[104px] pb-28 md:pt-[124px]">
      <div className="max-w-[1120px] mx-auto px-5 md:px-8">
        {gone ? (
          <div className="max-w-md py-10">
            <h1 className="text-[26px] font-semibold text-ink">{T.gone}</h1>
            <p className="text-[16px] text-ink-muted mt-2">{T.goneBody}</p>
            <Link href={`/${locale}`} className="inline-flex mt-6 h-12 px-6 items-center rounded-full bg-blue-600 hover:bg-blue-700 text-white font-semibold">{T.explore}</Link>
          </div>
        ) : !list ? (
          <div className="flex justify-center py-20"><Loader size="large" /></div>
        ) : (
          <>
            <div className="flex items-center gap-3 mb-2">
              {list.ownerPicture && <img src={list.ownerPicture} alt="" className="w-10 h-10 rounded-full object-cover" />}
              <p className="text-[15px] text-ink-muted">{list.ownerFirstName ? T.by(list.ownerFirstName) : T.byNone}</p>
            </div>
            <h1 className="text-[32px] font-bold text-ink tracking-[-0.03em]">{list.name}</h1>
            <p className="text-[15px] text-ink-muted mb-8">{T.places(list.properties.length)}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-10">
              {list.properties.map((p) => (
                <WishlistPlaceCard key={String(p?._id ?? p?.id)} place={p} />
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
