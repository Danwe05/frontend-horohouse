import { after } from 'next/server';
import type { Metadata } from 'next';
import HomeWrapper from '@/components/home/HomeWrapper';
import type { FirstRows } from '@/components/home/homePage';
import { buildRows } from '@/components/home/rows-plan';
import { jsonLdHtml } from '@/lib/jsonLd';
import { MODES, type Mode } from '@/lib/listing-search';
import { allListings, searchHere, SITE } from '@/lib/seo/listings';
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '@/lib/support-contact';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ tab?: string | string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  // The name, then the words people type. The rest comes from the layout.
  return { title: { absolute: locale === 'fr' ? 'HoroHouse : maisons à louer, appartements meublés et hôtels au Cameroun' : 'HoroHouse: homes for rent, short stays and hotels in Cameroon' } };
}

/** The first rows, or nothing when the listings take too long: the browser then loads them itself */
async function firstRows(mode: Mode): Promise<FirstRows | null> {
  const listings = allListings();
  after(() => listings.then(() => undefined, () => undefined)); // finish filling the memory anyway
  const all = await Promise.race([listings.catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), 2500))]);
  if (!all) return null;
  const rows = await buildRows(mode, (q, limit) => searchHere(all, q, limit), async () => null).catch(() => []);
  return rows.length ? { mode, rows } : null;
}

const jsonLd = (locale: string) => ({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', '@id': `${SITE}/#website`, name: 'HoroHouse', alternateName: ['Horo House', 'horohouse.com'], url: `${SITE}/`, inLanguage: ['fr', 'en'], publisher: { '@id': `${SITE}/#organization` } },
    {
      '@type': 'Organization', '@id': `${SITE}/#organization`, name: 'HoroHouse', alternateName: 'Horo House', url: `${SITE}/`,
      logo: { '@type': 'ImageObject', url: `${SITE}/stores/app-icon.png` }, image: `${SITE}/og-image.png`,
      description: locale === 'fr' ? 'Logements à louer, courts séjours, hôtels, salles de fête et logements étudiants au Cameroun.' : 'Homes to rent, short stays, hotels, event halls and student homes in Cameroon.',
      areaServed: { '@type': 'Country', name: 'Cameroon' },
      contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', telephone: SUPPORT_PHONE, email: SUPPORT_EMAIL, areaServed: 'CM', availableLanguage: ['French', 'English'] },
      sameAs: ['https://www.instagram.com/horohouseofficiel', 'https://www.tiktok.com/@horohouseofficiel', 'https://apps.apple.com/app/id6821951355', 'https://play.google.com/store/apps/details?id=com.horohouse.app'],
    },
  ],
});

export default async function Home({ params, searchParams }: Props) {
  const [{ locale }, { tab }] = await Promise.all([params, searchParams]);
  const first = await firstRows(MODES.find((m) => m.key === tab)?.key ?? 'short_term');
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd(locale)) }} />
      <HomeWrapper first={first} />
    </>
  );
}
