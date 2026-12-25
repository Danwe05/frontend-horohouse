'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Empty } from '@/components/account/ui';
import { Loader } from '@/components/brand/Loader';
import { useAuth } from '@/contexts/AuthContext';
import { canOpen, isAdminPage } from '@/lib/access';
import { useAppText } from '@/lib/app-text';

const TEXT = {
  en: { title: 'We can’t find this page', sub: 'The link may be old, or the page may have moved.', back: 'Go to the home page' },
  fr: { title: 'Cette page est introuvable', sub: 'Le lien est peut-être ancien, ou la page a changé d’adresse.', back: 'Aller à l’accueil' },
};
const TRIED = 'hh_admin_retry';

export default function NotFound() {
  const path = usePathname() ?? '';
  const { user, isLoading, accessChecked } = useAuth();
  const { lang } = useAppText();
  const T = TEXT[lang];
  const [reopening, setReopening] = useState(false);

  // An admin whose server session had run out (a bookmark, the next morning): AuthContext has just
  // renewed it, so ask for the page again. Once per half minute, so a real refusal stays a refusal.
  useEffect(() => {
    if (isLoading || !accessChecked || !user || !isAdminPage(path)) return;
    if (!canOpen(path, { role: user.role, staffPermissions: user.staffPermissions ?? [] })) return;
    if (Date.now() - Number(sessionStorage.getItem(TRIED) ?? 0) < 30_000) return;
    sessionStorage.setItem(TRIED, String(Date.now()));
    setReopening(true);
    window.location.reload();
  }, [isLoading, accessChecked, user, path]);

  if (reopening) return <div className="flex min-h-[100dvh] items-center justify-center bg-white"><Loader size="large" /></div>;
  return (
    <main className="flex min-h-[80dvh] items-center bg-white px-6 text-ink">
      <Empty art="trip-map" title={T.title} sub={T.sub} action={T.back} href={`/${path.split('/')[1] || 'en'}`} />
    </main>
  );
}
