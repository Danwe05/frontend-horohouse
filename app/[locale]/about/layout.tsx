import type { Metadata } from 'next';
import { pageMeta } from '@/lib/pageMeta';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMeta(locale, { en: { title: 'About us', description: 'Who we are and why we built HoroHouse: homes, short stays and student housing across Cameroon.' }, fr: { title: 'À propos', description: 'Qui nous sommes et pourquoi nous avons créé HoroHouse : logements, courts séjours et logements étudiants au Cameroun.' } });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
