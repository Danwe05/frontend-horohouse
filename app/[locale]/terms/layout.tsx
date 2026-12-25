import type { Metadata } from 'next';
import { pageMeta } from '@/lib/pageMeta';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMeta(locale, { en: { title: 'Terms of use', description: 'The rules for using HoroHouse as a guest, tenant, host or landlord.' }, fr: { title: 'Conditions d’utilisation', description: 'Les règles d’utilisation de HoroHouse pour voyageurs, locataires, hôtes et propriétaires.' } });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
