'use client';

// List an event hall, or edit one with ?id=<listing id>. Admins: ?forHost= as for a home.
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Empty } from '@/components/account/ui';
import { Loader } from '@/components/brand/Loader';
import HallWizard from '@/components/halls/HallWizard';
import { HALL } from '@/components/halls/texts';
import { HostGate } from '@/components/listing-form/HostGate';
import { FORM } from '@/components/listing-form/texts';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { hallToForm, type HallForm } from '@/lib/hall-form';

function EditHall({ id, userId }: { id: string; userId: string }) {
  const { t, lang } = useAppText();
  const [form, setForm] = useState<HallForm | null>(null);
  const [bad, setBad] = useState<'' | 'missing' | 'failed'>('');
  const load = useCallback(async () => {
    setBad('');
    try { const r: any = await apiClient.getProperty(id); const p = r?.data ?? r; if (p?.listingType === 'event_hall') setForm(hallToForm(p)); else setBad('missing'); }
    catch (e: any) { setBad([400, 403, 404].includes(e?.response?.status) ? 'missing' : 'failed'); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);
  if (bad) return <main className="min-h-dvh bg-white pt-24">{bad === 'missing' ? <Empty art="search" title={HALL[lang].missing} action={FORM[lang].toList} href="/dashboard/property" /> : <Empty art="wifi" title={FORM[lang].failed} action={t('common.retry')} onClick={() => void load()} />}</main>;
  return form ? <HallWizard userId={userId} id={id} initial={form} /> : <main className="flex min-h-dvh items-center justify-center bg-white"><Loader size="large" /></main>;
}

function Hall() {
  const id = useSearchParams().get('id');
  const { lang } = useAppText();
  return (
    <HostGate art="balloons" login={HALL[lang].login}>
      {(user, forHost) => { const uid = String(user.id ?? user._id); return id ? <EditHall key={id} id={id} userId={uid} /> : <HallWizard key={forHost?.id ?? 'new'} userId={uid} phone={forHost ? '' : user.phoneNumber} forHost={forHost} />; }}
    </HostGate>
  );
}

export default function HallFormPage() {
  return <Suspense fallback={null}><Hall /></Suspense>;
}
