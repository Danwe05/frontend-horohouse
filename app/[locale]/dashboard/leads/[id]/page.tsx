import { redirect } from 'next/navigation';

// Links to one lead open it on the leads page
export default async function LeadPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  redirect(`/${locale}/dashboard/leads?lead=${encodeURIComponent(id)}`);
}
