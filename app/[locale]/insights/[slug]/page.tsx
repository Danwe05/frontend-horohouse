import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import ArticleView from '@/components/insights/ArticleView';
import { articleLang } from '@/lib/article-lang';
import { jsonLdHtml } from '@/lib/jsonLd';
import { articleBySlug, relatedArticles } from '@/lib/seo/articles';

// ─── Metadata ─────────────────────────────────────────────────────────────────

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  try {
    const { slug } = await params;
    const post = await articleBySlug(slug);
    if (!post) return { title: 'Article', robots: { index: false } };
    const description = post.seo?.metaDescription ?? post.excerpt;
    
    return {
      title: post.seo?.metaTitle ?? post.title,
      description: description,
      openGraph: {
        title: post.seo?.ogTitle ?? post.title,
        description: post.seo?.ogDescription ?? description,
        images: [{ url: post.coverImage?.url ?? "https://www.horohouse.com/og-image.png" }],
        type: "article",
        publishedTime: post.publishedAt?.toString(),
        modifiedTime: post.updatedAt?.toString(),
        section: post.category?.name,
        authors: [post.author?.displayName || "HoroHouse Author"],
      },
      twitter: {
        card: "summary_large_image",
        title: post.title,
        description: description,
        images: [post.coverImage?.url ?? "https://www.horohouse.com/og-image.png"],
      },
      ...((post.seo as any)?.noIndex ? { robots: { index: false, follow: true } } : {}),
      alternates: {
        // One text, one address: the page in the language it is written in
        canonical: `/${articleLang(post)}/insights/${post.slug}`,
      },
    };
  } catch {
    return { title: 'Article' };
  }
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default async function ArticlePage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { slug } = await params;
  const post = await articleBySlug(slug);
  if (!post) notFound();
  const related = await relatedArticles(post).catch(() => []);
  const url = `https://www.horohouse.com/${articleLang(post)}/insights/${post.slug}`;
  const ld = {
    '@context': 'https://schema.org', '@type': 'Article', inLanguage: articleLang(post), headline: post.title, description: post.seo?.metaDescription ?? post.excerpt, url, mainEntityOfPage: url,
    ...(post.coverImage?.url && { image: [post.coverImage.url] }), datePublished: post.publishedAt, dateModified: post.publishedAt,
    author: { '@type': 'Organization', name: post.author?.displayName || 'HoroHouse' },
    publisher: { '@type': 'Organization', '@id': 'https://www.horohouse.com/#organization', name: 'HoroHouse', logo: { '@type': 'ImageObject', url: 'https://www.horohouse.com/stores/app-icon.png' } },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(ld) }} />
      <ArticleView post={post} related={related} />
    </>
  );
}
