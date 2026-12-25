'use client';

// Numbers of your listings. Admins get the platform's own.
import { Skeleton, useSignedIn } from '@/components/account/ui';
import { AdminStats } from '@/components/admin/AdminStats';
import { DashPage } from '@/components/dashboard/DashPage';
import { HostInsights } from '@/components/host-insights/HostInsights';

export default function AnalyticsPage() {
  const { user } = useSignedIn();
  if (!user) return <DashPage><Skeleton rows={3} height={170} /></DashPage>;
  if (user.role === 'admin') return <AdminStats />;
  return <HostInsights role={user.role} />;
}
