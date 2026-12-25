import type { Metadata } from 'next';
import { pageMeta } from '@/lib/pageMeta';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMeta(locale, { en: { title: 'Privacy policy', description: 'How HoroHouse collects, uses and protects your personal data.' }, fr: { title: 'Politique de confidentialité', description: 'Comment HoroHouse collecte, utilise et protège vos données personnelles.' } });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
