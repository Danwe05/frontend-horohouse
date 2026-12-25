import { buildPropertyPath } from '@/lib/propertyutils';
import { jsonLdHtml } from '@/lib/jsonLd';
import { Metadata } from "next";
import ListingsPage from "@/components/listings/ListingsPage";
import { landingPath, spotOfQuery } from '@/lib/landing';
import { allListings, inSpot, worthListing } from '@/lib/seo/listings';
import { PAGE_SIZE, queryKey, readQuery, searchTitle, type Query } from "@/lib/listing-search";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1";
const BASE_URL =
  process.env.NEXT_PUBLIC_BASE_URL || "https://www.horohouse.com";

const LOCALE_TO_OG: Record<string, string> = {
  en: "en_US",
  fr: "fr_FR",
  ar: "ar_SA",
};

// ─── Fetch ────────────────────────────────────────────────────────────────────

/** The first places of a search; null when the server can't be reached (the browser then tries itself) */
async function fetchFirst(q: Query) {
  const params = new URLSearchParams({ sortBy: "createdAt", sortOrder: "desc", ...q, page: "1", limit: String(PAGE_SIZE) });
  try {
    const res = await fetch(`${API_BASE_URL}/properties?${params}`, { next: { revalidate: 60 }, signal: AbortSignal.timeout(8000) });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

async function originalOf(q: Query): Promise<string> {
  if (q.isStudentFriendly === 'true') return '/students';
  const spot = spotOfQuery(q);
  if (!spot) return '/properties';
  const all = await allListings().catch(() => null);
  // The closest page that is really offered to search engines: neighbourhood or type, town, category
  if (all) for (const s of [spot, { kind: spot.kind, town: spot.town }, { kind: spot.kind }]) if (worthListing(s, inSpot(all, s).length)) return landingPath(s);
  return '/properties';
}

function describe(locale: string, q: Query): string {
  const what = searchTitle(locale, q);
  return locale === "fr"
    ? `${what} sur HoroHouse : photos, prix et disponibilités, avec des hôtes et propriétaires à qui écrire directement.`
    : `${what} on HoroHouse: photos, prices and availability, with hosts and owners you can write to directly.`;
}

// ─── generateMetadata ─────────────────────────────────────────────────────────

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}): Promise<Metadata> {
  const [{ locale }, resolvedSearchParams] = await Promise.all([params, searchParams]);

  const query = readQuery(resolvedSearchParams);
  const title = searchTitle(locale, query);
  const description = describe(locale, query);

  // A search that has a page of its own (/rent/douala) names it as the original; any other search is
  // a variation of the whole list. An address with filters is never listed by itself.
  const path = await originalOf(query);
  const canonical = `${BASE_URL}/${locale}${path}`;

  return {
    title,
    description,

    alternates: {
      canonical,
      languages: {
        en: `${BASE_URL}/en${path}`,
        fr: `${BASE_URL}/fr${path}`,
        "x-default": `${BASE_URL}/fr${path}`,
      },
    },

    openGraph: {
      title,
      description,
      url: canonical,
      type: "website",
      locale: LOCALE_TO_OG[locale] ?? "en_US",
      alternateLocale: Object.values(LOCALE_TO_OG).filter((l) => !l.startsWith(locale)),
      siteName: "HoroHouse",
      images: [
        {
          url: `${BASE_URL}/og-image.png`,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },

    twitter: {
      card: "summary_large_image",
      site: "@HoroHouse",
      title,
      description,
    },
  };
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default async function PropertyPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const [{ locale }, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);

  const query = readQuery(resolvedSearchParams);
  const result = await fetchFirst(query);

  // ── ItemList JSON-LD ─────────────────────────────────────────────────────
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: (result?.properties ?? []).map((prop: any, index: number) => {
      return {
        "@type": "ListItem",
        position: index + 1,
        url: `${BASE_URL}/${locale}${buildPropertyPath(prop._id, prop.slug)}`,
        name: prop.title,
        image: prop.images?.[0]?.url,
      };
    }),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }}
      />
      <ListingsPage first={{ key: queryKey(query), result }} />
    </>
  );
}