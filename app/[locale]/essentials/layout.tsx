import type { Metadata } from 'next';
import { pageMeta } from '@/lib/pageMeta';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMeta(locale, { en: { title: 'Essentials for your new home', description: 'Furniture, kitchen and bedroom kits from local shops, delivered to your new home.' }, fr: { title: 'Essentiels pour votre logement', description: 'Meubles, kits cuisine et chambre de boutiques locales, livrés chez vous.' } });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
