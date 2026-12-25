'use client';

// Before a listing form: signed in, and an account the server takes listings from (better said now
// than after the form). Admins: ?forHost=<user id>&forHostName= sets it up for that host.
import { useSearchParams } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { blackBtn, LoginFirst, useSignedIn } from '@/components/account/ui';
import { Art, type ArtName } from '@/components/brand/Art';
import { Loader } from '@/components/brand/Loader';
import { done, failed } from '@/components/feedback/notify';
import { useAuth } from '@/contexts/AuthContext';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { FORM } from './texts';

export function HostGate({ art, login, children }: { art: ArtName; login?: string; children: (user: any, forHost?: { id: string; name: string }) => ReactNode }) {
  const { ready, user } = useSignedIn();
  const { refreshAuth } = useAuth() as any;
  const { lang } = useAppText();
  const T = FORM[lang];
  const q = useSearchParams();
  const [busy, setBusy] = useState(false);
  if (!ready) return <main className="flex min-h-dvh items-center justify-center bg-white"><Loader size="large" /></main>;
  if (!user) return <main className="min-h-dvh bg-white pt-24"><LoginFirst art={art} title={login ?? T.login} /></main>;
  if (!['host', 'landlord', 'agent', 'admin'].includes(user.role)) {
    const become = async () => {
      setBusy(true);
      try { await apiClient.setRole('host'); await refreshAuth(); done('You are now a host', 'Vous êtes maintenant hôte'); } catch (e) { failed(e); } finally { setBusy(false); }
    };
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center bg-white px-6 text-center text-ink">
        <Art name={art} size={170} priority /><h1 className="mt-5 text-[30px] font-bold leading-tight tracking-[-0.03em]">{T.hostStart}</h1><p className="mt-2 max-w-[430px] text-[16px] leading-6 text-ink-muted">{T.hostStartSub}</p>
        <button type="button" disabled={busy} onClick={() => void become()} className={`${blackBtn} mt-7`}>{busy && <Loader className="text-white" />}{T.host}</button>
      </main>
    );
  }
  const host = user.role === 'admin' ? q.get('forHost') : null;
  return <>{children(user, host ? { id: host, name: q.get('forHostName') ?? '' } : undefined)}</>;
}
