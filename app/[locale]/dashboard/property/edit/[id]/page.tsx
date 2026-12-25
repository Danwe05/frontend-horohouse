'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Empty, LoginFirst, useSignedIn } from '@/components/account/ui';
import { Loader } from '@/components/brand/Loader';
import ListingWizard from '@/components/listing-form/ListingWizard';
import { FORM } from '@/components/listing-form/texts';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { listingToForm, type ListingForm } from '@/lib/listing-form';

export default function EditListingPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { ready, user } = useSignedIn();
  const { t, lang } = useAppText();
  const T = FORM[lang];
  const [form, setForm] = useState<ListingForm | null>(null);
  const [bad, setBad] = useState<'' | 'missing' | 'failed'>('');
  const uid = String(user?.id ?? user?._id ?? '');
  const load = useCallback(async () => {
    setBad('');
    try {
      const r: any = await apiClient.getProperty(id); const p = r?.data ?? r;
      // Event halls have their own form
      if (p?.listingType === 'event_hall') { router.replace(`/dashboard/hall-form?id=${id}`); return; }
      setForm(listingToForm(p));
    } catch (e: any) { setBad([400, 403, 404].includes(e?.response?.status) ? 'missing' : 'failed'); }
  }, [id, router]);
  useEffect(() => { if (uid) void load(); }, [uid, load]);
  if (ready && !user) return <main className="min-h-dvh bg-white pt-24"><LoginFirst art="house" title={T.login} /></main>;
  if (bad) return <main className="min-h-dvh bg-white pt-24">{bad === 'missing' ? <Empty art="search" title={T.missing} action={T.toList} href="/dashboard/property" /> : <Empty art="wifi" title={T.failed} action={t('common.retry')} onClick={() => void load()} />}</main>;
  return form ? <ListingWizard key={id} userId={uid} id={id} initial={form} /> : <main className="flex min-h-dvh items-center justify-center bg-white"><Loader size="large" /></main>;
}
