import type { MetadataRoute } from 'next';

// Never worth a visit. The other personal pages (trips, wishlists, account…) say "noindex" themselves,
// which a search engine can only read if it may open them.
const PRIVATE = ['dashboard', 'auth', 'onboarding', 'admin'];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', ...['en', 'fr', 'ar'].flatMap((l) => PRIVATE.map((p) => `/${l}/${p}/`))] },
    sitemap: 'https://www.horohouse.com/sitemap.xml',
  };
}
