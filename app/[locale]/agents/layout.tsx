import type { Metadata } from 'next';
import { pageMeta } from '@/lib/pageMeta';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMeta(locale, { en: { title: 'Real estate agents', description: 'Find trusted real estate agents and landlords in Cameroon on HoroHouse.' }, fr: { title: 'Agents immobiliers', description: 'Trouvez des agents immobiliers et propriétaires de confiance au Cameroun sur HoroHouse.' } });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
