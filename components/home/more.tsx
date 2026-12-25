'use client';

// What sits between the home page's listing rows: towns, kinds of homes, and the student shortcuts.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { ArtName } from '@/components/brand/Art';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { useLanguage } from '@/contexts/LanguageContext';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { getLocalizedHref } from '@/lib/i18n';

const WRAP = 'w-full px-5 py-6 md:px-10 md:py-8';
const H2 = 'text-[20px] font-semibold leading-[26px] tracking-[-0.01em] text-ink md:text-[22px]';
const SUB = 'mt-0.5 text-[14px] text-ink-muted md:text-[15px]';
// Same idea as the listing rows: the next tile always shows a little
const LANE = '-mx-5 mt-4 grid snap-x snap-mandatory scroll-px-5 grid-flow-col gap-3.5 overflow-x-auto overscroll-x-contain px-5 pb-2 [scrollbar-width:none] md:mx-0 md:scroll-px-0 md:gap-5 md:px-0 [&::-webkit-scrollbar]:hidden';

// The app's destinations and photos (Wikimedia Commons, credited on the students page)
const TOWNS: { name: string; photo: string; en: string; fr: string }[] = [
  { name: 'Yaoundé', photo: 'yaounde', en: 'The capital and its seven hills', fr: 'La capitale et ses sept collines' },
  { name: 'Douala', photo: 'douala', en: 'Business and nightlife', fr: 'Affaires et vie nocturne' },
  { name: 'Kribi', photo: 'kribi', en: 'White sand and waterfalls', fr: 'Sable blanc et chutes' },
  { name: 'Limbe', photo: 'limbe', en: 'Black sand by the volcano', fr: 'Sable noir au pied du volcan' },
  { name: 'Bafoussam', photo: 'bafoussam', en: 'Highlands and heritage', fr: 'Hauts plateaux et traditions' },
  { name: 'Buea', photo: 'buea', en: 'At the foot of Mount Cameroon', fr: 'Au pied du mont Cameroun' },
];
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export function Destinations() {
  const { language } = useLanguage();
  const fr = language === 'fr';
  const [count, setCount] = useState<Record<string, number>>({});
  useEffect(() => {
    let live = true;
    apiClient.request({ method: 'GET', url: '/properties/popular-cities', params: { limit: 100, listingType: 'short_term' } })
      .then((r: any) => {
        const l = Array.isArray(r) ? r : r?.data;
        if (!live || !Array.isArray(l)) return;
        const n: Record<string, number> = {};
        for (const c of l) if (c?.city) n[plain(c.city)] = (n[plain(c.city)] ?? 0) + (Number(c.count) || 0);
        setCount(n);
      }).catch(() => undefined);
    return () => { live = false; };
  }, []);
  return (
    <section className={WRAP}>
      <div className="mx-auto max-w-[1440px]">
        <h2 className={H2}>{fr ? 'Où partir ?' : 'Where to next?'}</h2>
        <p className={SUB}>{fr ? 'Des villes à découvrir au Cameroun' : 'Towns to discover in Cameroon'}</p>
        <ul className={`${LANE} auto-cols-[62%] sm:auto-cols-[calc((100%-42px)/3.35)] md:auto-cols-[calc((100%-60px)/3.35)] lg:auto-cols-[calc((100%-100px)/6)]`}>
          {TOWNS.map((c) => {
            const n = count[plain(c.name)] ?? 0;
            return (
              <li key={c.name} className="snap-start">
                <Link href={getLocalizedHref(`/stays/${plain(c.name)}`, language)} className="group relative block aspect-[4/5] overflow-hidden rounded-[24px] bg-line">
                  <img src={`/campus/city-${c.photo}.jpg`} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
                  <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                  <span className="absolute inset-x-4 bottom-4 text-white">
                    <span className="block text-[20px] font-bold leading-6 tracking-[-0.01em]">{c.name}</span>
                    <span className="mt-1 block text-[13px] leading-[18px] text-white/85">{c[fr ? 'fr' : 'en']}</span>
                    {n > 0 && <span className="mt-2.5 inline-block rounded-full bg-white px-2.5 py-1 text-[12px] font-semibold text-ink">{fr ? `${n} séjour${n > 1 ? 's' : ''}` : `${n} stay${n > 1 ? 's' : ''}`}</span>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

const TYPES: Record<'short_term' | 'rent', [type: string, art: ArtName][]> = {
  short_term: [['apartment', 'building'], ['studio', 'sofa'], ['room', 'bed'], ['house', 'house'], ['villa', 'palm'], ['guesthouse', 'key']],
  rent: [['apartment', 'building'], ['studio', 'sofa'], ['house', 'house'], ['villa', 'palm'], ['office', 'briefcase']],
};

export function ByType({ mode }: { mode: 'short_term' | 'rent' }) {
  const { language } = useLanguage();
  const { t } = useAppText();
  const fr = language === 'fr';
  return (
    <section className={WRAP}>
      <div className="mx-auto max-w-[1440px]">
        <h2 className={H2}>{fr ? 'Choisissez par type' : 'Browse by type'}</h2>
        <ul className={`${LANE} auto-cols-[30%] sm:auto-cols-[22%] md:auto-cols-fr`}>
          {TYPES[mode].map(([type, art]) => (
            <li key={type} className="snap-start">
              <Link href={getLocalizedHref(`/${mode === 'rent' ? 'rent' : 'stays'}/${type}`, language)} className="flex h-full flex-col items-center gap-2 rounded-[22px] bg-surface-alt px-2 py-5 text-center text-[14px] font-semibold text-ink transition-colors hover:bg-surface-hover">
                <ArtIcon name={art} size={56} />{t(`property_types.${type}`)}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const LINKS: { art: ArtName; to: string; en: [string, string]; fr: [string, string] }[] = [
  { art: 'school', to: '/students', en: ['Choose your school', 'See the homes near your campus'], fr: ['Choisissez votre école', 'Voyez les logements près de votre campus'] },
  { art: 'people', to: '/students/roommates', en: ['Find a roommate', 'Share the rent with another student'], fr: ['Trouvez un colocataire', 'Partagez le loyer avec un autre étudiant'] },
  { art: 'trophy', to: '/students/scholarships', en: ['Scholarships', 'Help to pay for your studies'], fr: ['Bourses', 'Une aide pour payer vos études'] },
];

export function StudentLinks() {
  const { language } = useLanguage();
  const fr = language === 'fr';
  return (
    <section className={WRAP}><div className="mx-auto max-w-[1440px]">
      <ul className={`${LANE} auto-cols-[80%] sm:auto-cols-[45%] md:auto-cols-fr`}>
        {LINKS.map((l) => {
          const [title, sub] = fr ? l.fr : l.en;
          return (
            <li key={l.to} className="snap-start">
              <Link href={getLocalizedHref(l.to, language)} className="flex h-full items-center gap-4 rounded-[24px] bg-surface-alt p-5 transition-colors hover:bg-surface-hover">
                <ArtIcon name={l.art} size={60} /><span><span className="block text-[16px] font-semibold text-ink">{title}</span><span className="mt-0.5 block text-[14px] leading-5 text-ink-muted">{sub}</span></span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div></section>
  );
}
