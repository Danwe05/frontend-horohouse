import type { Metadata } from 'next';
import { pageMeta } from '@/lib/pageMeta';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMeta(locale, { en: { title: 'Find a roommate', description: 'Meet students looking for a roommate near your campus.' }, fr: { title: 'Trouver un colocataire', description: 'Rencontrez des étudiants qui cherchent un colocataire près de votre campus.' } });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
