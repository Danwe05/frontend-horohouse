'use client';

// Frame for the admin pages: the dashboard's own, plus a guard that lets in the owner (role admin)
// and team members with the right area.
import React, { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Skeleton } from '@/components/account/ui';
import { Chips, DashPage } from '@/components/dashboard/DashPage';
import { useAuth } from '@/contexts/AuthContext';
import { TEAM_AREAS, type TeamArea } from '@/lib/access';
import { AskHost } from './kit';

export { TEAM_AREAS };
export type { TeamArea };

export function useTeamAccess() {
  const { user } = useAuth() as any;
  const isOwner = user?.role === 'admin';
  const areas: string[] = isOwner ? TEAM_AREAS : (user?.staffPermissions ?? []);
  return { isOwner, can: (...need: TeamArea[]) => isOwner || need.every((a) => areas.includes(a)) };
}

export function AdminShell({ title, sub, actions, area, ownerOnly, narrow, children }: {
  title: string; sub?: React.ReactNode; actions?: React.ReactNode; area?: TeamArea; ownerOnly?: boolean; narrow?: boolean; children: React.ReactNode;
}) {
  const { user, isLoading } = useAuth() as any;
  const router = useRouter();
  const { locale } = useParams<{ locale: string }>();
  const { isOwner, can } = useTeamAccess();
  const allowed = !!user && (ownerOnly ? isOwner : area ? can(area) : isOwner);
  useEffect(() => { if (!isLoading && !allowed) router.push(`/${locale}/dashboard`); }, [isLoading, allowed, router, locale]);
  return (
    <DashPage title={title} sub={sub} actions={allowed ? actions : undefined} narrow={narrow}>
      {allowed ? children : <Skeleton rows={4} height={104} />}
      <AskHost />
    </DashPage>
  );
}

/** The page's sections, or what a list shows */
export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { key: T; label: string; count?: number }[] }) {
  return <div className="mb-6"><Chips value={value} onChange={onChange} items={items.map((x) => ({ ...x, count: x.count || undefined }))} /></div>;
}
