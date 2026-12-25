import type { Metadata } from 'next';
import { pageMeta } from '@/lib/pageMeta';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMeta(locale, { en: { title: 'Service fees', description: 'Guests pay the price shown. HoroHouse keeps 10% of each paid booking, and listing your place is free.' }, fr: { title: 'Frais de service', description: 'Les voyageurs paient le prix affiché. HoroHouse garde 10 % de chaque réservation payée, et publier un logement est gratuit.' } });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
