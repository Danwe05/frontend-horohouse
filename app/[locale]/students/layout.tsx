import type { Metadata } from 'next';
import { pageMeta } from '@/lib/pageMeta';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMeta(locale, { en: { title: 'Student homes', description: 'Rooms and studios near universities in Yaoundé, Douala, Buea and more, roommates and scholarships.' }, fr: { title: 'Logements étudiants', description: 'Chambres et studios près des universités de Yaoundé, Douala, Buea et plus, colocataires et bourses.' } });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
