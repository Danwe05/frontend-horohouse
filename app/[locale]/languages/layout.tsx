import type { Metadata } from 'next';
import { pageMeta } from '@/lib/pageMeta';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMeta(locale, { en: { title: 'Learn a language', description: 'Short daily lessons in English, French and Chinese, with stories and a league.' }, fr: { title: 'Apprendre une langue', description: 'Des leçons courtes chaque jour en anglais, français et chinois, avec des histoires et une ligue.' } });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
