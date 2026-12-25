'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { LoginFirst, Skeleton, useSignedIn } from '@/components/account/ui';
import { DashPage } from '@/components/dashboard/DashPage';
import AdminHome from '@/components/dashboard/home/AdminHome';
import EarnerHome from '@/components/dashboard/home/EarnerHome';
import GuestHome from '@/components/dashboard/home/GuestHome';
import { useMenuRole } from '@/components/dashboard/Sidebar';
import { needsSetup } from '@/lib/after-auth';
import { useAppText } from '@/lib/app-text';

export default function DashboardHome() {
  const { ready, user } = useSignedIn();
  const { t } = useAppText();
  const role = useMenuRole();
  const router = useRouter();
  const setup = needsSetup(user);
  // Accounts made with Google still owe a role and a phone number
  useEffect(() => { if (ready && setup) router.replace('/onboarding/google'); }, [ready, setup, router]);

  return (
    <DashPage>
      {!ready || setup ? <Skeleton rows={3} height={168} />
        : !user ? <LoginFirst art="house" title={t('host_dashboard.title')} />
          : role === 'admin' ? <AdminHome /> : role === 'regular' || role === 'student' ? <GuestHome student={role === 'student'} /> : <EarnerHome role={role} />}
    </DashPage>
  );
}
