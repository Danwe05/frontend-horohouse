'use client';

import { Empty, Page } from '@/components/account/ui';
import { useAppText } from '@/lib/app-text';

export default function ArticleNotFound() {
  const { lang } = useAppText();
  return <Page><Empty art="search" title={lang === 'fr' ? 'Article introuvable' : 'Article not found'} sub={lang === 'fr' ? 'Il a peut-être été déplacé ou n’est pas encore publié.' : 'It may have been moved, or isn’t published yet.'} action={lang === 'fr' ? 'Voir tous les articles' : 'See all articles'} href={`/${lang}/insights`} /></Page>;
}
