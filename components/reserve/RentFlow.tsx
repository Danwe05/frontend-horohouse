'use client';

// Applying for a monthly rental: nothing is paid here (the app's LongTermRentFlow).
import { Loader } from '@/components/brand/Loader';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Paperclip } from '@/components/icons';
import { enGB, fr as frDates } from 'date-fns/locale';
import { toast } from 'sonner';
import apiClient from '@/lib/api';
import { Sheet } from '@/components/brand/Sheet';
import { Calendar } from '@/components/ui/calendar';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCurrency } from '@/hooks/useCurrency';
import { useAppText } from '@/lib/app-text';
import { errorMessage } from '@/lib/stay';
import { addDays, dayKey, keyDate, longDay, priceDrop, reserveHref, todayKey } from '@/lib/stay-booking';
import { primaryBtn } from './StayPickers';
import { ArtRow, Banner, Block, Card, PlaceHead, PriceRow, ReserveFrame, area, pill } from './parts';

export default function RentFlow({ property: p }: { property: any }) {
  const { t, lang, locale } = useAppText();
  const { language } = useLanguage();
  const { formatMoney } = useCurrency();
  const { user, isAuthenticated } = useAuth() as any;
  const router = useRouter();
  const [open, setOpen] = useState<'date' | 'lease' | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  // Lease length: starts from the landlord's minimum
  const minLease = Math.max(0, Number(p.rentTerms?.minLeaseDuration || 0));
  const options = useMemo(() => [...new Set([...(minLease ? [minLease] : []), 6, 12, 24])].filter((m) => m >= Math.max(1, minLease)).sort((a, b) => a - b), [minLease]);
  const [lease, setLease] = useState(() => (options.includes(12) ? 12 : options[0]));
  const leaseText = (m: number) => (m % 12 === 0 ? t('reserve.lease_years', { count: m / 12 }) : t('reserve.lease_months', { count: m }));

  // Move-in: never before the home is free
  const from = String(p.availableFrom ?? '').slice(0, 10);
  const earliest = from > todayKey() ? from : todayKey();
  const [moveIn, setMoveIn] = useState(() => { const d = addDays(todayKey(), 14); return d > earliest ? d : earliest; });

  // Only amounts the landlord really set
  const rent = Number(p.price) || 0;
  const drop = priceDrop(p);
  const months = Number(p.rentTerms?.depositMonths) || 0;
  const deposit = Number(p.depositAmount) > 0 ? Number(p.depositAmount) : months > 0 ? months * rent : null;
  const fee = Number(p.agencyFee ?? p.serviceFee) > 0 ? Number(p.agencyFee ?? p.serviceFee) : null;
  const total = rent + (deposit ?? 0) + (fee ?? 0);
  const unsure = deposit == null || fee == null;
  const verified = !!(user?.isVerified || user?.identityVerified || user?.verification?.status === 'verified');
  const hostId = [p.ownerId, p.agentId].map((x) => x && (x._id ?? x)).find(Boolean);
  const self = !!user && String(hostId) === String(user.id ?? user._id);

  const submit = async () => {
    if (!isAuthenticated) { router.push(`/${language}/auth/login?redirect=${encodeURIComponent(reserveHref(language, String(p._id)))}`); return; }
    if (!hostId) { toast.error(t('reserve.host_missing')); return; }
    setBusy(true);
    const note = message.trim();
    const text = [
      t('reserve.rent_msg_header', { title: p.title }), `• ${t('reserve.target_move_in')}: ${longDay(moveIn, locale)}`, `• ${t('reserve.lease_duration')}: ${leaseText(lease)}`,
      `• ${t('reserve.estimated_move_in_total')}: ${formatMoney(total)}${unsure ? ` ${t('reserve.excl_unconfirmed')}` : ''}`, `• ${t(verified ? 'reserve.identity_verified' : 'reserve.identity_not_verified')}`,
    ].join('\n') + (note ? `\n\n${note}` : '');
    try {
      await apiClient.createConversation({ participantId: String(hostId), propertyId: String(p._id), initialMessage: text });
      // Also listed with the landlord's enquiries; the message above is what counts
      await apiClient.sendInquiry({ propertyId: String(p._id), message: note || t('reserve.rent_inquiry_default', { lease: leaseText(lease) }), type: 'availability', moveInDate: moveIn }).catch(() => undefined);
      toast.success(t('reserve.app_submitted_title'), { description: t('reserve.app_submitted_msg') });
      router.push(`/${language}/dashboard/message`);
    } catch (e) { toast.error(t('reserve.app_failed_title'), { description: errorMessage(e, t('reserve.app_failed_msg')) }); setBusy(false); }
  };

  return (
    <>
      <ReserveFrame property={p} title={t('reserve.tenancy_application')} sub={t('reserve.tenancy_sub')}
        aside={(
          <>
            <Card>
              <PlaceHead property={p} />
              <div className="space-y-3.5 p-5">
                <p className="text-[17px] font-bold">{t('reserve.move_in_costs')}</p>
                <PriceRow label={<>{t('reserve.first_month_rent')} {drop && <span className="text-ink-muted line-through">{formatMoney(drop.was)}</span>}</>} value={formatMoney(rent)} />
                <PriceRow label={months > 0 && !Number(p.depositAmount) ? t('reserve.security_deposit_months', { count: months }) : t('reserve.security_deposit')} value={deposit == null ? <span className="text-ink-muted">{t('reserve.to_be_confirmed')}</span> : formatMoney(deposit)} />
                <PriceRow label={t('reserve.agency_fee')} value={fee == null ? <span className="text-ink-muted">{t('reserve.to_be_confirmed')}</span> : formatMoney(fee)} />
                <PriceRow total label={unsure ? t('reserve.total_known') : t('reserve.total_required')} value={formatMoney(total)} />
              </div>
            </Card>
            <Banner art="coins">{unsure ? t('reserve.move_in_note_unconfirmed') : t('reserve.move_in_note')}</Banner>
          </>
        )}
        footer={(
          <>
            <button type="button" onClick={() => void submit()} disabled={busy || self} className={primaryBtn}>{busy && <Loader className="text-current" />}{isAuthenticated ? t('reserve.submit_application') : t('property_details.login_to_rent')}</button>
            <p className="mt-3 text-center text-[13px] leading-5 text-ink-muted">{t('reserve.footer_rent_note')}</p>
          </>
        )}
      >
        <Block title={t('reserve.lease_details')}>
          <div className="mt-3">
            <ArtRow art="key" title={t('reserve.target_move_in')} body={longDay(moveIn, locale)} action={<button type="button" onClick={() => setOpen('date')} className={pill}>{t('reserve.change')}</button>} />
            <ArtRow art="clipboard" title={t('reserve.lease_duration')} body={`${leaseText(lease)}${minLease ? ` · ${t('reserve.min_lease_note', { lease: leaseText(minLease) })}` : ''}`} action={options.length > 1 && <button type="button" onClick={() => setOpen('lease')} className={pill}>{t('reserve.change')}</button>} />
          </div>
        </Block>
        <Block title={t('reserve.profile_checklist')} sub={t('reserve.profile_checklist_sub')}>
          <div className="mt-3"><ArtRow art={verified ? 'shield' : 'idcard'} title={t(verified ? 'reserve.identity_verified' : 'reserve.identity_not_verified_hint')} /></div>
          <p className="mt-2 flex items-start gap-2.5 text-[14px] leading-5 text-ink-muted"><Paperclip className="mt-px h-4 w-4 shrink-0" />{t('reserve.share_docs_hint')}</p>
        </Block>
        <Block title={t('reserve.message_optional')} sub={t('reserve.message_landlord_sub')}>
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} rows={4} aria-label={t('reserve.message_optional')} placeholder={t('reserve.message_landlord_placeholder')} className={area} />
        </Block>
      </ReserveFrame>
      <Sheet open={open === 'date'} onClose={() => setOpen(null)} title={t('reserve.target_move_in')}>
        <Calendar mode="single" required locale={lang === 'fr' ? frDates : enGB} selected={keyDate(moveIn)} defaultMonth={keyDate(moveIn)} startMonth={keyDate(earliest)} disabled={(d) => dayKey(d) < earliest} onSelect={(d) => { if (d) { setMoveIn(dayKey(d)); setOpen(null); } }} className="w-full p-0 [--cell-size:44px]" classNames={{ root: 'w-full' }} />
      </Sheet>
      <Sheet open={open === 'lease'} onClose={() => setOpen(null)} title={t('reserve.lease_duration')}>
        <div role="radiogroup" className="divide-y divide-line">{options.map((m) => <button key={m} type="button" role="radio" aria-checked={m === lease} onClick={() => { setLease(m); setOpen(null); }} className="flex w-full items-center justify-between py-4 text-left text-[16px] font-medium text-ink">{leaseText(m)}{m === lease && <Check className="h-5 w-5" />}</button>)}</div>
      </Sheet>
    </>
  );
}
