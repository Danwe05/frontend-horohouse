import { notFound } from 'next/navigation';
import AccountSection from '@/components/account/AccountSection';
import { SECTIONS } from '@/components/account/sections';

export default async function AccountSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const found = SECTIONS.find((s) => s.key === section);
  if (!found) notFound();
  return <AccountSection section={found.key} />;
}
