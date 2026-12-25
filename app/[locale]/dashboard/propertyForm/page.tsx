'use client';

// Add a listing. Admins: ?forHost=<user id>&forHostName= sets it up for that host.
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { blackBtn, LoginFirst, useSignedIn } from '@/components/account/ui';
import { Art } from '@/components/brand/Art';
import { Loader } from '@/components/brand/Loader';
import { done, failed } from '@/components/feedback/notify';
import ListingWizard from '@/components/listing-form/ListingWizard';
import { FORM } from '@/components/listing-form/texts';
import { useAuth } from '@/contexts/AuthContext';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';

function NewListing() {
  const { ready, user } = useSignedIn();
  const { refreshAuth } = useAuth() as any;
  const { lang } = useAppText();
  const T = FORM[lang];
  const q = useSearchParams();
  const [busy, setBusy] = useState(false);
  if (!ready) return <main className="flex min-h-dvh items-center justify-center bg-white"><Loader size="large" /></main>;
  if (!user) return <main className="min-h-dvh bg-white pt-24"><LoginFirst art="house" title={T.login} /></main>;
  // The server only takes listings from these accounts: better said now than after the form
  if (!['host', 'landlord', 'agent', 'admin'].includes(user.role)) {
    const become = async () => {
      setBusy(true);
      try { await apiClient.setRole('host'); await refreshAuth(); done('You are now a host', 'Vous êtes maintenant hôte'); } catch (e) { failed(e); } finally { setBusy(false); }
    };
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center bg-white px-6 text-center text-ink">
        <Art name="house" size={170} priority /><h1 className="mt-5 text-[30px] font-bold leading-tight tracking-[-0.03em]">{T.hostStart}</h1><p className="mt-2 max-w-[430px] text-[16px] leading-6 text-ink-muted">{T.hostStartSub}</p>
        <button type="button" disabled={busy} onClick={() => void become()} className={`${blackBtn} mt-7`}>{busy && <Loader className="text-white" />}{T.host}</button>
      </main>
    );
  }
  const host = user.role === 'admin' ? q.get('forHost') : null;
  return <ListingWizard key={host ?? 'mine'} userId={String(user.id ?? user._id)} forHost={host ? { id: host, name: q.get('forHostName') ?? '' } : undefined} />;
}

export default function NewListingPage() {
  return <Suspense fallback={null}><NewListing /></Suspense>;
}
