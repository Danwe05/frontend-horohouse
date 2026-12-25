import type { Metadata } from 'next';
import { pageMeta } from '@/lib/pageMeta';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMeta(locale, { en: { title: 'Scholarships', description: 'Scholarships for students in Cameroon, with deadlines and what each one covers.' }, fr: { title: 'Bourses d’études', description: 'Des bourses pour les étudiants au Cameroun, avec les dates limites et ce que chacune couvre.' } });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
