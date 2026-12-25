// Articles are written in French or in English. Those from before the setting existed are in English.
import type { InsightPost } from '@/types/insights';

export type ArticleLang = 'en' | 'fr';
export const articleLang = (p?: Pick<InsightPost, 'lang'> | null): ArticleLang => (p?.lang === 'fr' ? 'fr' : 'en');

/** The server keeps category names in English only */
const FR: Record<string, string> = {
  'real-estate-guides': 'Guides immobiliers', 'smart-living-tips': 'Conseils pratiques', 'market-insights-trends': 'Marché et tendances',
  'investment-wealth-building': 'Investir', 'diaspora-international-buyers': 'Diaspora', 'horohouse-updates-innovation': 'Actualités HoroHouse', tools: 'Outils',
};
export const categoryName = (c: { name: string; slug: string }, lang: string) => (lang === 'fr' && FR[c.slug]) || c.name;
