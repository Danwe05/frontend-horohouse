'use client';

// "List your place" banner, drawn with the app's 3D illustrations instead of a stock photo.
import Link from 'next/link';
import { useLanguage } from '@/contexts/LanguageContext';
import { getLocalizedHref } from '@/lib/i18n';
import { Art } from '@/components/brand/Art';
import type { Mode } from '@/lib/listing-search';

// Hotels and halls are asked in their own words
const TITLE: Partial<Record<Mode, [en: string, fr: string]>> = {
  hotel: ['Put your hotel on HoroHouse', 'Mettez votre hôtel sur HoroHouse'],
  event_hall: ['Put your hall on HoroHouse', 'Mettez votre salle sur HoroHouse'],
};

export default function BecomeHostCTA({ mode }: { mode: Mode }) {
  const { language } = useLanguage();
  const fr = language === 'fr';
  return (
    <section className="w-full px-5 py-10 md:px-10 md:py-14" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <div className="relative mx-auto flex max-w-[1440px] flex-col items-center gap-8 overflow-hidden rounded-[28px] bg-surface-alt px-6 py-12 md:flex-row md:gap-12 md:px-16 md:py-16">
        <div className="flex-1 text-center md:text-start">
          <h2 className="text-balance text-[30px] font-bold leading-[1.1] tracking-[-0.02em] text-ink md:text-[42px]">
            {(TITLE[mode] ?? ['Put your place on HoroHouse', 'Mettez votre logement sur HoroHouse'])[fr ? 1 : 0]}
          </h2>
          <p className="mx-auto mt-4 max-w-md text-[16px] leading-relaxed text-ink-muted md:mx-0 md:text-[17px]">
            {fr
              ? 'Appartement, chambre, maison d’hôtes ou salle de fête : publiez gratuitement, recevez des demandes et soyez payé par Mobile Money.'
              : 'Apartment, room, guesthouse or event hall: list it for free, get requests and get paid by Mobile Money.'}
          </p>
          <Link
            href={getLocalizedHref('/dashboard/propertyForm', language)}
            className="mt-8 inline-flex h-12 items-center rounded-xl bg-ink px-6 text-[15px] font-semibold text-white transition-colors hover:bg-black"
          >
            {mode === 'event_hall' ? (fr ? 'Publier ma salle' : 'List my hall') : mode === 'hotel' ? (fr ? 'Publier mon hôtel' : 'List my hotel') : fr ? 'Publier mon logement' : 'List my place'}
          </Link>
        </div>

        <div aria-hidden className="relative h-[220px] w-[260px] shrink-0 md:h-[300px] md:w-[360px]">
          <Art name="house-day" size={240} className="absolute inset-x-0 bottom-0 mx-auto h-[190px] w-[190px] md:h-[250px] md:w-[250px]" />
          <Art name="key" size={96} className="absolute left-0 top-4 h-16 w-16 -rotate-12 md:h-24 md:w-24" />
          <Art name="coins" size={96} className="absolute right-0 top-0 h-16 w-16 rotate-6 md:h-24 md:w-24" />
        </div>
      </div>
    </section>
  );
}
