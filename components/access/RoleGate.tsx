'use client';

// Every dashboard page passes through here: the table in lib/access.ts says who may open it.
import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { notFound, usePathname } from 'next/navigation';
import { Empty } from '@/components/account/ui';
import { Loader } from '@/components/brand/Loader';
import { DashPage } from '@/components/dashboard/DashPage';
import { useAuth } from '@/contexts/AuthContext';
import { canOpen, isAdminPage, ruleFor } from '@/lib/access';
import { useAppText } from '@/lib/app-text';

const TEXT = {
  en: { no: 'This page isn’t part of your account', noSub: 'It’s for people who list places on HoroHouse. You can change how you use HoroHouse from the menu under your photo.', back: 'Go to your dashboard' },
  fr: { no: 'Cette page ne fait pas partie de votre compte', noSub: 'Elle est réservée aux personnes qui publient des annonces sur HoroHouse. Vous pouvez changer d’usage de HoroHouse dans le menu sous votre photo.', back: 'Aller au tableau de bord' },
};

export function RoleGate({ children }: { children: ReactNode }) {
  const path = usePathname() ?? '';
  const { user, isLoading, accessChecked } = useAuth();
  const { lang } = useAppText();
  const T = TEXT[lang];
  const open = ruleFor(path).kind === 'open';
  const admin = isAdminPage(path);
  // Signed out (or just signed out on this page): the login page, never a piece of the dashboard
  const leave = !open && !admin && !isLoading && !user;
  useEffect(() => {
    if (leave) window.location.replace(`/${path.split('/')[1] || 'en'}/auth/login?redirect=${encodeURIComponent(path + window.location.search)}`);
  }, [leave, path]);
  if (open) return <>{children}</>;

  const wait = <div className="flex min-h-[100dvh] items-center justify-center bg-white"><Loader size="large" /></div>;
  if (isLoading) return wait;
  if (!user) {
    if (admin) notFound();
    return wait;
  }
  if (canOpen(path, { role: user.role, staffPermissions: user.staffPermissions ?? [] })) return <>{children}</>;
  // The saved copy of the account can be old: ask the server before saying no
  if (!accessChecked) return wait;
  if (admin) notFound();
  return <DashPage><Empty art="key" title={T.no} sub={T.noSub} action={T.back} href={`/${path.split('/')[1] || 'en'}/dashboard`} /></DashPage>;
}
