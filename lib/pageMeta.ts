import type { Metadata } from 'next';

// Titles and descriptions for pages whose content is drawn in the browser. The root layout adds
// "| HoroHouse", the canonical link and the language alternates.
type Words = { title: string; description?: string };
export function pageMeta(locale: string, words: { en: Words; fr: Words }, opts: { noindex?: boolean } = {}): Metadata {
  const w = locale === 'fr' ? words.fr : words.en;
  return {
    // The template again, or the pages inside this folder would lose it
    title: { default: w.title, template: '%s | HoroHouse' },
    ...(w.description ? { description: w.description, openGraph: { type: 'website' as const, siteName: 'HoroHouse', locale: locale === 'fr' ? 'fr_FR' : 'en_US', title: w.title, description: w.description, images: [{ url: '/og-image.png', width: 1200, height: 630, alt: w.title }] }, twitter: { card: 'summary_large_image' as const, title: w.title, description: w.description, images: ['/og-image.png'] } } : {}),
    ...(opts.noindex ? { robots: { index: false, follow: false } } : {}),
  };
}
