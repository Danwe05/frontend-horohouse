import type { Metadata } from 'next';
import { pageMeta } from '@/lib/pageMeta';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMeta(locale, { en: { title: 'Cookie policy', description: 'Which cookies HoroHouse uses and how to control them.' }, fr: { title: 'Politique des cookies', description: 'Les cookies utilisés par HoroHouse et comment les contrôler.' } });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
