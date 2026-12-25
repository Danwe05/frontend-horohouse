import type { Metadata } from 'next';
import { pageMeta } from '@/lib/pageMeta';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMeta(locale, { en: { title: 'My hall bookings' }, fr: { title: 'Mes réservations de salles' } }, { noindex: true });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
