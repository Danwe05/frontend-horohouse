'use client';

import { useParams } from 'next/navigation';
import { ArticlePage } from '@/components/admin/ArticleEditor';

export default function EditArticlePage() {
  const { id } = useParams<{ id: string }>();
  return <ArticlePage key={id} id={id} />;
}
