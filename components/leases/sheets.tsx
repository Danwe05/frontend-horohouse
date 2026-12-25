'use client';

// Signing a lease, asking a tenant for the rent, and ending the lease early.
import { useRef, useState } from 'react';
import { blackBtn } from '@/components/account/ui';
import { Loader } from '@/components/brand/Loader';
import { Sheet } from '@/components/brand/Sheet';
import { done, failed } from '@/components/feedback/notify';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { detectOperator, formatCmPhone, localDigits, type MomoOperator } from '@/lib/checkout';
import { leasesApi, leftOf, monthOf, rentAfterFee, xaf, type RentCycle, type RentShare } from '@/lib/leases';
import { idOf } from '@/lib/viewings';
import { cn } from '@/lib/utils';
import { SignaturePad, type SignatureHandle } from './SignaturePad';
import { LEASE_TEXT } from './words';

export function SignSheet({ leaseId, onClose, onSigned }: { leaseId: string; onClose: () => void; onSigned: () => void }) {
  const { t } = useAppText();
  const pad = useRef<SignatureHandle>(null);
  const [ink, setInk] = useState(false);
  const [busy, setBusy] = useState(false);
  const sign = async () => {
    const png = pad.current?.toDataUrl();
    if (!png || busy) return;
    setBusy(true);
    try { await apiClient.signDigitalLease(leaseId, png); done('Lease signed', 'Bail signé'); onSigned(); } catch (e) { failed(e); setBusy(false); }
  };
  return (
    <Sheet open onClose={() => { if (!busy) onClose(); }} title={t('leases.sign_title')}
      footer={<button type="button" disabled={!ink || busy} onClick={() => void sign()} className={cn(blackBtn, 'w-full')}>{busy && <Loader className="text-current" />}{t('leases.sign_confirm')}</button>}>
      <p className="mb-4 text-[15px] leading-6 text-ink-muted">{t('leases.sign_sub')}</p>
      <SignaturePad ref={pad} onChange={setInk} />
    </Sheet>
  );
}

export function RequestSheet({ cycle, share, onClose, onSent }: { cycle: RentCycle; share: RentShare; onClose: () => void; onSent: () => void }) {
  const { t, lang, locale } = useAppText();
  const T = LEASE_TEXT[lang];
  const [phone, setPhone] = useState(localDigits(share.tenantPhone ?? ''));
  const [picked, setPicked] = useState<MomoOperator | null>(null);
  const [busy, setBusy] = useState(false);
  const ok = /^6\d{8}$/.test(phone);
  // Some numbers (68…) don't say which operator they're with
  const operator = detectOperator(phone) ?? picked;
  const send = async () => {
    if (!ok || !operator || busy) return;
    setBusy(true);
    try { await leasesApi.requestRent(cycle._id, idOf(share.tenantUserId), phone, operator); done('Request sent', 'Demande envoyée'); onSent(); } catch (e: any) {
      const status = e?.response?.status;
      if (e?.response?.data?.code === 'RENT_REQUEST_WAITING') failed(undefined, T.waiting, T.waiting);
      else if (status === 404) failed(undefined, T.requestOff, T.requestOff);
      else failed(e);
      setBusy(false);
    }
  };
  return (
    <Sheet open onClose={() => { if (!busy) onClose(); }} title={t('leases.request_title')}
      footer={<button type="button" disabled={!ok || !operator || busy} onClick={() => void send()} className={cn(blackBtn, 'w-full')}>{busy && <Loader className="text-current" />}{t('leases.request_send')}</button>}>
      <p className="text-[17px] font-bold">{xaf(leftOf(share), locale)}</p>
      <p className="mt-0.5 text-[15px] text-ink-muted">{share.tenantName} · {monthOf(cycle.cycleStart, locale)}</p>
      <p className="mb-2 mt-5 text-[15px] leading-6 text-ink-muted">{t('leases.request_sub')}</p>
      <div className="flex h-[52px] items-center rounded-2xl border border-field px-4 focus-within:border-ink focus-within:ring-1 focus-within:ring-ink">
        <span className="text-[16px] text-ink-muted">+237</span>
        <input inputMode="numeric" value={formatCmPhone(phone)} placeholder="6 XX XX XX XX" aria-label={T.momoPhone} onChange={(e) => { setPhone(localDigits(e.target.value)); setPicked(null); }} className="h-full min-w-0 flex-1 bg-transparent px-2 text-[16px] outline-none placeholder:text-ink-faint" />
      </div>
      <div className="mt-4 flex gap-2">
        {(['mtn_momo', 'orange_money'] as MomoOperator[]).map((o) => <button key={o} type="button" aria-pressed={operator === o} disabled={!!detectOperator(phone)} onClick={() => setPicked(o)} className={cn('h-11 flex-1 rounded-full border text-[14px] font-semibold', operator === o ? 'border-ink bg-ink text-white' : 'border-line-strong text-ink-muted')}>{o === 'mtn_momo' ? 'MTN MoMo' : 'Orange Money'}</button>)}
      </div>
      <p className="mt-4 text-[14px] leading-5 text-ink-muted">{t('leases.request_you_get', { amount: xaf(rentAfterFee(leftOf(share)), locale) })}</p>
    </Sheet>
  );
}

export function EndSheet({ leaseId, onClose, onEnded }: { leaseId: string; onClose: () => void; onEnded: () => void }) {
  const { t } = useAppText();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const end = async () => {
    setBusy(true);
    try { await apiClient.terminateDigitalLease(leaseId, reason.trim()); done('Lease ended', 'Bail terminé'); onEnded(); } catch (e) { failed(e); setBusy(false); }
  };
  return (
    <Sheet open onClose={() => { if (!busy) onClose(); }} title={t('leases.end_title')}
      footer={<button type="button" disabled={reason.trim().length < 5 || busy} onClick={() => void end()} className={cn(blackBtn, 'w-full bg-destructive hover:bg-[#a32c11]')}>{busy && <Loader className="text-current" />}{t('leases.end_confirm')}</button>}>
      <p className="mb-4 text-[15px] leading-6 text-ink-muted">{t('leases.end_sub')}</p>
      <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} rows={4} placeholder={t('leases.end_reason')} aria-label={t('leases.end_reason')} className="w-full resize-none rounded-2xl border border-field p-4 text-[16px] leading-6 outline-none focus:border-ink focus:ring-1 focus:ring-ink" />
    </Sheet>
  );
}
