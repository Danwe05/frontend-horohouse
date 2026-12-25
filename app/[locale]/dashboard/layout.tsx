import type { Metadata } from 'next';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { RoleGate } from '@/components/access/RoleGate';
import { dashboardTitle } from '@/components/dashboard/menu';

/** The browser tab says which page it is, in the menu's words */
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const path = (await headers()).get('x-pathname') || '/dashboard';
  return { title: dashboardTitle(path, locale === 'fr' ? 'fr' : 'en'), robots: { index: false, follow: false } };
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <RoleGate>{children}</RoleGate>;
}
