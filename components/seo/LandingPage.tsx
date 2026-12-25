// A search page made for people arriving from a search engine: the homes, their real prices, the
// neighbourhoods, and the closest other searches. Drawn on the server, so it reads without JavaScript.
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Art } from '@/components/brand/Art';
import { ChevronRight } from '@/components/icons';
import PropertyCard from '@/components/property/PropertyCard';
import { jsonLdHtml } from '@/lib/jsonLd';
import { KIND, KINDS, landingPath, readSpot, spotQuery, spotTitle, type Kind, type Spot } from '@/lib/landing';
import { queryHref } from '@/lib/listing-search';
import { allListings, areas, inSpot, listingPath, pool, SITE, towns, types, worthListing, type Count, type Listing } from '@/lib/seo/listings';

type Params = { params: Promise<{ locale: string; place?: string[] }> };
const SHOWN = 48;
// The kit's black button: its class can't be read from a browser file on the server
const blackBtn = 'inline-flex h-12 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-ink px-6 text-[15px] font-semibold text-white transition-[background-color,transform] hover:bg-black active:scale-[0.98]';

const unitOf = (k: Kind, fr: boolean) => (k === 'rent' ? (fr ? 'par mois' : 'a month') : k === 'event-halls' ? (fr ? 'par jour' : 'a day') : fr ? 'la nuit' : 'a night');
const money = (n: number, fr: boolean) => (fr ? `${Math.round(n).toLocaleString('fr-FR').replace(/\u202f/g, '\u00a0')} FCFA` : `FCFA ${Math.round(n).toLocaleString('en-US')}`);
// Only listings priced the usual way for their category can be compared
const prices = (list: Listing[], k: Kind) => list.filter((l) => k === 'rent' || k === 'event-halls' || !l.card.pricingUnit || l.card.pricingUnit === 'nightly').map((l) => l.card.price).sort((a, b) => a - b);
const middle = (s: number[]) => (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2);

async function read(params: Params['params'], kind: Kind) {
  const { locale, place } = await params;
  const spot = readSpot(kind, place);
  if (!spot) notFound();
  const all = await allListings();
  const list = inSpot(all, spot);
  const every = pool(all, kind);
  const here = spot.town ? every.filter((l) => l.town === spot.town) : every;
  const near = areas(all, here);
  const areaName = spot.area ? near.find((a) => a.key === spot.area)?.name : undefined;
  if (spot.area && !areaName) notFound();
  return { locale, fr: locale === 'fr', lang: locale === 'fr' ? 'fr' as const : 'en' as const, spot, all, list, every, here, near, areaName };
}

export const landingMetadata = (kind: Kind) => async ({ params }: Params): Promise<Metadata> => {
  const { locale, fr, lang, spot, list, near, areaName } = await read(params, kind);
  const heading = spotTitle(spot, lang, areaName);
  const n = list.length;
  const p = prices(list, kind);
  const title = n > 2 ? (fr ? `${heading} : ${n} annonces` : `${heading}: ${n} listings`) : heading;
  const quarters = !spot.area && spot.town ? near.slice(0, 3).map((a) => a.name).join(', ') : '';
  const price = p.length > 1 && p[0] !== p[p.length - 1] ? (fr ? `De ${money(p[0], fr)} à ${money(p[p.length - 1], fr)} ${unitOf(kind, fr)}` : `${money(p[0], fr)} to ${money(p[p.length - 1], fr)} ${unitOf(kind, fr)}`) : p.length ? (fr ? `Dès ${money(p[0], fr)} ${unitOf(kind, fr)}` : `From ${money(p[0], fr)} ${unitOf(kind, fr)}`) : '';
  const description = [
    fr ? `${heading} sur HoroHouse.` : `${heading} on HoroHouse.`, price && `${price}.`,
    quarters && (fr ? `Quartiers : ${quarters}.` : `Areas: ${quarters}.`),
    fr ? 'Photos, prix et contact direct.' : 'Photos, prices and direct contact.',
  ].filter(Boolean).join(' ');
  const path = landingPath(spot);
  const at = (l: string) => `${SITE}/${l}${path}`;
  return {
    title, description,
    alternates: { canonical: at(locale), languages: { en: at('en'), fr: at('fr'), 'x-default': at('fr') } },
    openGraph: { type: 'website', siteName: 'HoroHouse', locale: fr ? 'fr_FR' : 'en_US', url: at(locale), title, description, images: [{ url: '/og-image.png', width: 1200, height: 630, alt: title }] },
    twitter: { card: 'summary_large_image', title, description, images: ['/og-image.png'] },
    // A page with (almost) nothing on it helps nobody who searches
    ...(worthListing(spot, n) ? {} : { robots: { index: false, follow: true } }),
  };
};

const H2 = 'text-[22px] font-bold leading-7 tracking-[-0.02em] text-ink md:text-[26px]';
function Block({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return <section className="mt-14 md:mt-20"><h2 className={H2}>{title}</h2>{sub && <p className="mt-1 text-[15px] text-ink-muted">{sub}</p>}<div className="mt-5">{children}</div></section>;
}
function Chips({ items }: { items: { href: string; name: string; n?: number }[] }) {
  return (
    <ul className="flex flex-wrap gap-2.5">
      {items.map((i) => (
        <li key={i.href}><Link href={i.href} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line-strong bg-white px-4 py-2 text-[15px] font-semibold text-ink transition-colors hover:border-ink">{i.name}{i.n !== undefined && <span className="font-medium text-ink-muted">{i.n}</span>}</Link></li>
      ))}
    </ul>
  );
}

export const landingPage = (kind: Kind) => async function Page({ params }: Params) {
  const { locale, fr, lang, spot, all, list, every, here, near, areaName } = await read(params, kind);
  const to = (s: Spot) => `/${locale}${landingPath(s)}`;
  const heading = spotTitle(spot, lang, areaName);
  const n = list.length;
  const unit = unitOf(kind, fr);
  const p = prices(list, kind);
  const where = [areaName, spot.town].filter(Boolean).join(', ');
  const inWhere = where ? (fr ? `à ${where}` : `in ${where}`) : fr ? 'au Cameroun' : 'in Cameroon';
  const search = queryHref(locale, spotQuery(spot, areaName));
  const enough = (s: Spot) => (c: Count) => worthListing(s, c.n);

  // The page itself, from the widest to the closest
  const trail: { name: string; path: string }[] = [
    { name: 'HoroHouse', path: `/${locale}` }, { name: KIND[kind].short[lang], path: to({ kind }) },
    ...(spot.town ? [{ name: spot.town, path: to({ kind, town: spot.town }) }] : []),
    ...(spot.type ? [{ name: KIND[kind].types[spot.type][lang], path: to(spot) }] : areaName ? [{ name: areaName, path: to(spot) }] : []),
  ];
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'BreadcrumbList', itemListElement: trail.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, item: SITE + x.path })) },
      { '@type': 'CollectionPage', name: heading, url: SITE + to(spot), inLanguage: lang, isPartOf: { '@id': `${SITE}/#website` },
        mainEntity: { '@type': 'ItemList', numberOfItems: n, itemListElement: list.slice(0, SHOWN).map((l, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/${locale}${listingPath(l)}`, name: l.card.title })) } },
    ],
  };

  const byType = types(here, kind);
  const rows = (spot.type || spot.area ? [] : byType).map((c) => ({ c, p: prices(here.filter((l) => l.type === c.key), kind) })).filter((r) => r.p.length);
  const typeChips = byType.filter((c) => c.key !== spot.type).filter(enough({ kind, type: 'x' })).map((c) => ({ href: to({ kind, town: spot.town, type: c.key }), name: KIND[kind].types[c.key][lang], n: c.n }));
  const areaChips = (spot.town ? near : []).filter((c) => c.key !== spot.area).filter(enough({ kind, area: 'x' })).map((c) => ({ href: to({ kind, town: spot.town, area: c.key }), name: c.name, n: c.n }));
  const townChips = towns(every).filter((c) => c.key !== spot.town).slice(0, 16).map((c) => ({ href: to({ kind, town: c.key }), name: c.name, n: c.n }));
  const others = KINDS.filter((k) => k !== kind).flatMap((k) => { const m = inSpot(all, { kind: k, town: spot.town }).length; return m ? [{ href: to({ kind: k, town: spot.town }), name: spotTitle({ kind: k, town: spot.town }, lang), n: m }] : []; });
  const alsoHere = n < 4 ? KINDS.filter((k) => k !== kind && k !== 'event-halls').flatMap((k) => inSpot(all, { kind: k, town: spot.town })).filter((l) => !list.some((x) => x.id === l.id)).slice(0, 12) : [];

  const night = kind === 'stays' || kind === 'hotels';
  const answers: [string, ReactNode][] = [
    ...(p.length >= 3 ? [[fr ? `Quel budget prévoir ${inWhere} ?` : `What does it cost ${inWhere}?`,
      fr ? `Sur HoroHouse, les prix vont de ${money(p[0], fr)} à ${money(p[p.length - 1], fr)} ${unit}. La moitié des annonces sont à ${money(middle(p), fr)} ou moins.` : `On HoroHouse, prices go from ${money(p[0], fr)} to ${money(p[p.length - 1], fr)} ${unit}. Half of the listings are at ${money(middle(p), fr)} or less.`] as [string, ReactNode]] : []),
    night
      ? [fr ? 'Comment réserver ?' : 'How do I book?', fr ? 'Ouvrez une annonce, choisissez vos dates et le nombre de personnes, puis réservez en ligne. Vous pouvez écrire à l’hôte avant de réserver.' : 'Open a listing, choose your dates and number of guests, then book online. You can write to the host before booking.']
      : kind === 'rent'
        ? [fr ? 'Comment visiter un logement ?' : 'How do I visit a home?', fr ? 'Ouvrez l’annonce et demandez une visite : le propriétaire ou l’agent vous répond sur HoroHouse. Visitez toujours avant de payer.' : 'Open the listing and ask for a visit: the owner or agent answers you on HoroHouse. Always visit before you pay.']
        : [fr ? 'Comment réserver une salle ?' : 'How do I book a hall?', fr ? 'Ouvrez une salle, choisissez la date et le créneau, puis envoyez votre demande.' : 'Open a hall, choose the date and time slot, then send your request.'],
    [fr ? 'Comment payer ?' : 'How do I pay?', <>{fr ? 'Par MTN Mobile Money, Orange Money ou carte bancaire. ' : 'With MTN Mobile Money, Orange Money or a bank card. '}<Link href={`/${locale}/fees`} className="font-semibold text-ink underline underline-offset-4">{fr ? 'Voir les frais de service' : 'See the service fees'}</Link></>],
  ];

  return (
    <main className="mx-auto min-h-screen w-full max-w-[1440px] bg-white px-5 pb-24 pt-[104px] text-ink md:px-10 md:pt-[120px]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(ld) }} />
      <nav aria-label={fr ? 'Fil d’Ariane' : 'Breadcrumb'}>
        <ol className="flex flex-wrap items-center gap-1.5 text-[14px] text-ink-muted">
          {trail.map((x, i) => <li key={x.path} className="flex items-center gap-1.5">{i > 0 && <ChevronRight className="h-3.5 w-3.5" aria-hidden />}{i < trail.length - 1 ? <Link href={x.path} className="hover:underline">{x.name}</Link> : <span aria-current="page" className="text-ink">{x.name}</span>}</li>)}
        </ol>
      </nav>
      <header className="mb-8 mt-4 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="max-w-[760px]">
          <h1 className="text-[30px] font-bold leading-[1.12] tracking-[-0.03em] md:text-[42px]">{heading}</h1>
          <p className="mt-3 text-[16px] leading-6 text-ink-muted md:text-[17px]">
            {n > 0 ? (fr ? `${n} annonce${n > 1 ? 's' : ''} en ce moment${p.length ? `, dès ${money(p[0], fr)} ${unit}` : ''}. ` : `${n} listing${n > 1 ? 's' : ''} right now${p.length ? `, from ${money(p[0], fr)} ${unit}` : ''}. `) : fr ? 'Aucune annonce pour l’instant. ' : 'No listing for now. '}
            {fr ? 'Regardez les photos, comparez les prix et parlez directement aux hôtes et propriétaires.' : 'See the photos, compare prices and talk directly to hosts and owners.'}
          </p>
        </div>
        <Link href={search} className={`${blackBtn} shrink-0`}>{fr ? 'Carte et filtres' : 'Map and filters'}</Link>
      </header>

      {n > 0 ? (
        <div className="grid grid-cols-2 gap-x-3.5 gap-y-6 sm:grid-cols-3 md:gap-x-5 md:gap-y-8 lg:grid-cols-5 2xl:grid-cols-6">
          {list.slice(0, SHOWN).map((l) => <PropertyCard key={l.id} card={l.card} />)}
        </div>
      ) : (
        <div className="flex flex-col items-center rounded-3xl bg-surface-alt px-6 py-14 text-center">
          <Art name="search" size={96} />
          <p className="mt-4 text-[19px] font-bold">{fr ? `Rien ${inWhere} pour l’instant` : `Nothing ${inWhere} yet`}</p>
          <p className="mb-6 mt-1 text-[15px] text-ink-muted">{fr ? 'Vous avez un logement ici ? Soyez le premier à le publier.' : 'Do you have a place here? Be the first to list it.'}</p>
          <Link href={`/${locale}/dashboard/propertyForm`} className={blackBtn}>{fr ? 'Publier un logement' : 'List your place'}</Link>
        </div>
      )}
      {n > SHOWN && <p className="mt-10 text-center"><Link href={search} className="text-[16px] font-semibold underline underline-offset-4">{fr ? `Voir les ${n} annonces` : `See all ${n} listings`}</Link></p>}

      {alsoHere.length > 0 && (
        <Block title={fr ? `Aussi ${spot.town ? `à ${spot.town}` : 'au Cameroun'}` : `Also in ${spot.town ?? 'Cameroon'}`}>
          <div className="grid grid-cols-2 gap-x-3.5 gap-y-6 sm:grid-cols-3 md:gap-x-5 md:gap-y-8 lg:grid-cols-5 2xl:grid-cols-6">{alsoHere.map((l) => <PropertyCard key={l.id} card={l.card} />)}</div>
        </Block>
      )}

      {rows.length > 0 && (
        <Block title={fr ? `Les prix ${inWhere}` : `Prices ${inWhere}`} sub={fr ? `D’après les annonces en ligne sur HoroHouse, ${unit}` : `From the listings on HoroHouse now, ${unit}`}>
          <div className="overflow-x-auto rounded-3xl bg-surface-alt p-2">
            <table className="w-full text-left text-[13px] md:text-[15px]">
              <thead><tr className="text-[13px] text-ink-muted">{(fr ? ['Type', 'Annonces', 'À partir de', 'Prix médian'] : ['Type', 'Listings', 'From', 'Median price']).map((h, i) => <th key={h} scope="col" className={`px-2 py-3 font-medium md:px-4 ${i === 1 ? 'max-md:hidden' : ''}`}>{h}</th>)}</tr></thead>
              <tbody>{rows.map(({ c, p: q }) => <tr key={c.key} className="border-t border-line"><th scope="row" className="px-2 py-3.5 font-semibold md:px-4">{KIND[kind].types[c.key][lang]}</th><td className="px-4 py-3.5 max-md:hidden">{c.n}</td><td className="whitespace-nowrap px-2 py-3.5 md:px-4">{money(q[0], fr)}</td><td className="whitespace-nowrap px-2 py-3.5 md:px-4">{q.length > 2 ? money(middle(q), fr) : '–'}</td></tr>)}</tbody>
            </table>
          </div>
        </Block>
      )}
      {areaChips.length > 0 && <Block title={fr ? `Quartiers de ${spot.town}` : `Areas of ${spot.town}`}><Chips items={areaChips} /></Block>}
      {typeChips.length > 0 && <Block title={fr ? `Par type ${spot.town ? `à ${spot.town}` : 'de logement'}` : `By type${spot.town ? ` in ${spot.town}` : ''}`}><Chips items={typeChips} /></Block>}
      {townChips.length > 0 && <Block title={fr ? `${KIND[kind].short.fr} dans d’autres villes` : `${KIND[kind].short.en} in other towns`}><Chips items={townChips} /></Block>}
      {others.length > 0 && <Block title={fr ? 'Vous cherchez autre chose ?' : 'Looking for something else?'}><Chips items={others} /></Block>}
      <Block title={fr ? 'Bon à savoir' : 'Good to know'}>
        <div className="grid gap-4 md:grid-cols-3">{answers.map(([q, a]) => <div key={q} className="rounded-3xl bg-surface-alt p-6"><h3 className="text-[17px] font-bold">{q}</h3><p className="mt-2 text-[15px] leading-6 text-ink-soft">{a}</p></div>)}</div>
      </Block>
    </main>
  );
};
