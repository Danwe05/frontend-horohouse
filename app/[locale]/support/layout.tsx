import type { Metadata } from 'next';
import { pageMeta } from '@/lib/pageMeta';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMeta(locale, { en: { title: 'Help and support', description: 'Get help with bookings, payments and your HoroHouse account.' }, fr: { title: 'Aide et support', description: 'De l’aide pour les réservations, les paiements et votre compte HoroHouse.' } });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
