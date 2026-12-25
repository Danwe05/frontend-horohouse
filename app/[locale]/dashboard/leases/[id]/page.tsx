'use client';

// One lease: the terms, who has signed, the rent month by month, the clauses, ending it.
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ChevronRight, PenLine, Plus } from '@/components/icons';
import { blackBtn, Empty, LoginFirst, Skeleton, smallBtn, useSignedIn } from '@/components/account/ui';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { DashPage } from '@/components/dashboard/DashPage';
import { MessageButton, phoneOf } from '@/components/dashboard/home/parts';
import { confirmAction } from '@/components/feedback/confirm';
import { done, failed } from '@/components/feedback/notify';
import { clausesIn } from '@/components/leases/clauses';
import { RentRow } from '@/components/leases/RentRow';
import { EndSheet, RequestSheet, SignSheet } from '@/components/leases/sheets';
import { LEASE_COLOR, LEASE_TEXT } from '@/components/leases/words';
import CheckoutModal from '@/components/payment/CheckoutModal';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { sized } from '@/lib/img';
import { dayOf, leasesApi, leftOf, monthOf, nextCycle, xaf, type Lease, type RentCycle, type RentShare } from '@/lib/leases';
import { idOf } from '@/lib/viewings';
import { cn } from '@/lib/utils';

const Part = ({ title, children, side }: { title: string; children: ReactNode; side?: ReactNode }) => <section className="mt-10"><div className="mb-3 flex items-center justify-between gap-4"><h2 className="text-[20px] font-bold tracking-[-0.02em]">{title}</h2>{side}</div>{children}</section>;
const Row = ({ k, v }: { k: string; v: string }) => <div className="flex justify-between gap-6 px-5 py-4 text-[15px]"><dt className="text-ink-muted">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>;
const box = 'divide-y divide-line overflow-hidden rounded-[24px] border border-line';

export default function LeasePage() {
  const { id } = useParams<{ id: string }>();
  const { ready, user } = useSignedIn();
  const { t, lang, locale } = useAppText();
  const T = LEASE_TEXT[lang];
  const uid = String(user?.id ?? user?._id ?? '');
  const [lease, setLease] = useState<Lease | null>(null);
  const [cycles, setCycles] = useState<RentCycle[]>([]);
  const [bad, setBad] = useState<'' | 'none' | 'net'>('');
  const [sheet, setSheet] = useState<'' | 'sign' | 'end'>('');
  const [paying, setPaying] = useState<{ cycle: RentCycle; amount: number } | null>(null);
  const [asking, setAsking] = useState<{ cycle: RentCycle; share: RentShare } | null>(null);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    setBad('');
    try {
      const l = await leasesApi.get(id);
      const mine = idOf(l.landlordUserId) === uid;
      const rent = mine ? await leasesApi.rentOf(id).catch(() => []) : (await leasesApi.myRent().catch(() => [])).filter((c) => idOf(c.leaseId) === id);
      setLease(l);
      setCycles(rent);
    } catch (e: any) { setBad(e?.response && e.response.status < 500 ? 'none' : 'net'); }
  }, [id, uid]);
  useEffect(() => { if (uid) void load(); }, [uid, load]);

  const back = <Link href="/dashboard/leases" className="mb-5 inline-flex items-center gap-2 text-[15px] font-semibold hover:underline"><ArrowLeft className="h-4 w-4" />{T.back}</Link>;
  if (ready && !user) return <DashPage narrow><LoginFirst art="clipboard" title={t('leases.title')} sub={T.sub} /></DashPage>;
  if (!lease) return <DashPage narrow>{back}{bad === 'none' ? <Empty art="clipboard" title={T.notFound} sub={T.notFoundSub} /> : bad ? <Empty art="wifi" title={t('leases.load_failed')} action={t('leases.retry')} onClick={() => void load()} /> : <Skeleton rows={4} height={130} />}</DashPage>;

  const p = typeof lease.propertyId === 'object' ? lease.propertyId : null;
  const img = p?.images?.[0];
  const photo = typeof img === 'string' ? img : img?.url;
  const owner = typeof lease.landlordUserId === 'object' ? lease.landlordUserId : null;
  const isLandlord = idOf(lease.landlordUserId) === uid;
  const me = lease.tenants.find((x) => idOf(x.tenantUserId) === uid);
  const closed = lease.status === 'expired' || lease.status === 'terminated';
  const signed = isLandlord ? !!lease.landlordSignedAt : !!me?.signedAt;
  // The landlord signs first
  const waiting = !isLandlord && !!me && !lease.landlordSignedAt && !closed;
  const canSign = !closed && lease.status !== 'active' && (isLandlord || !!me) && !signed && !waiting;
  const clauses = clausesIn(lang, [...(lease.clauses ?? []), ...(lease.customClauses ?? [])]);
  const next = isLandlord ? nextCycle(lease, cycles) : null;
  const month = next ? monthOf(next.cycleStart, locale) : '';
  // French months take no capital inside a sentence
  const nextName = lang === 'fr' ? month.toLowerCase() : month;
  const phone = isLandlord ? undefined : phoneOf(owner?.phoneNumber);

  const markPaid = async (c: RentCycle, s: RentShare) => {
    const amount = leftOf(s);
    if (!(await confirmAction({ title: t('leases.mark_paid_title', { name: s.tenantName }), body: t('leases.mark_paid_body', { amount: xaf(amount, locale) }), yes: t('leases.mark_paid') }))) return;
    setBusy(c._id);
    try { await apiClient.recordTenantPayment(c._id, { tenantUserId: idOf(s.tenantUserId), amountPaid: amount }); done('Payment recorded', 'Paiement enregistré'); await load(); } catch (e) { failed(e); } finally { setBusy(''); }
  };
  const addMonth = async () => {
    if (!next || !(await confirmAction({ title: T.monthAsk.replace('{month}', nextName), body: T.monthBody.replace('{total}', xaf(next.totalRent, locale)), yes: T.add }))) return;
    setBusy('month');
    try { await apiClient.createPaymentCycle(next); done('Month added', 'Mois ajouté'); await load(); } catch (e) { failed(e); } finally { setBusy(''); }
  };
  const signer = (key: string, name: string, role: string, at?: string) => <div key={key} className="flex items-center justify-between gap-4 px-5 py-4"><div className="min-w-0"><p className="truncate text-[16px] font-semibold">{name}</p><p className="text-[14px] text-ink-muted">{role}</p></div><span className={cn('shrink-0 text-right text-[14px] font-semibold', at ? 'text-[#0B7A37]' : 'text-[#B25E02]')}>{at ? t('leases.signed_on', { date: dayOf(at, locale, 'short') }) : t('leases.not_signed')}</span></div>;

  return (
    <DashPage narrow>
      {back}
      <div className="flex items-center gap-5">
        {photo ? <img src={sized(photo, 260)} alt="" className="h-24 w-24 shrink-0 rounded-[22px] object-cover sm:h-28 sm:w-28" /> : <span className="flex h-24 w-24 shrink-0 items-center justify-center rounded-[22px] bg-surface-alt"><ArtIcon name="house" size={60} className="text-ink-faint" /></span>}
        <div className="min-w-0">
          <h1 className="text-[24px] font-bold leading-tight tracking-[-0.03em] md:text-[30px]">{p?.title ?? t('leases.listing_fallback')}</h1>
          <p className="mt-1 text-[15px] text-ink-muted">{[p?.address, p?.city].filter(Boolean).join(', ')}</p>
          <p className={cn('mt-1.5 text-[15px] font-semibold', LEASE_COLOR[lease.status])}>{t(`leases.status_${lease.status}`)}</p>
        </div>
      </div>

      {canSign && <div className="mt-7 flex flex-wrap items-center gap-4 rounded-[24px] bg-surface-alt p-5"><ArtIcon name="clipboard" size={56} /><p className="min-w-[180px] flex-1 text-[17px] font-bold">{t('leases.your_signature_needed')}</p><button type="button" onClick={() => setSheet('sign')} className={blackBtn}><PenLine className="h-4 w-4" />{t('leases.sign')}</button></div>}
      {waiting && <p className="mt-6 rounded-[20px] bg-surface-alt px-5 py-4 text-[15px] leading-6">{t('leases.waiting_landlord')}</p>}

      <Part title={t('leases.terms')}>
        <dl className={box}>
          <Row k={t('leases.dates')} v={`${dayOf(lease.leaseStart, locale, 'short')} – ${dayOf(lease.leaseEnd, locale, 'short')}`} />
          <Row k={t('leases.monthly_rent')} v={xaf(lease.monthlyRent, locale)} />
          {me && lease.tenants.length > 1 && <Row k={t('leases.your_share')} v={xaf(me.rentShare, locale)} />}
          <Row k={t('leases.deposit')} v={xaf(lease.depositAmount, locale)} />
          {lease.advanceMonths > 0 && <Row k={t('leases.advance')} v={t('leases.months', { count: lease.advanceMonths })} />}
          {lease.terminationReason && <Row k={T.reason} v={lease.terminationReason} />}
        </dl>
      </Part>

      <Part title={t('leases.signatures')}>
        <div className={box}>
          {signer('owner', owner?.name ?? t('leases.landlord'), t('leases.landlord'), lease.landlordSignedAt)}
          {lease.tenants.map((x) => signer(idOf(x.tenantUserId), x.tenantName, lease.tenants.length > 1 ? `${t('leases.tenant')} · ${xaf(x.rentShare, locale)}` : t('leases.tenant'), x.signedAt))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {!isLandlord && me && owner?._id && <MessageButton to={idOf(owner)} listing={idOf(p) || undefined} className={smallBtn}>{T.message} · {owner.name}</MessageButton>}
          {phone && <a href={`tel:${phone}`} className={smallBtn}>{t('today.call')}</a>}
          {isLandlord && lease.tenants.map((x) => <MessageButton key={idOf(x.tenantUserId)} to={idOf(x.tenantUserId)} listing={idOf(p) || undefined} className={smallBtn}>{T.message} · {x.tenantName}</MessageButton>)}
        </div>
      </Part>

      {!closed || cycles.length > 0 ? (
        <Part title={t('leases.rent')} side={next && <button type="button" disabled={!!busy} onClick={() => void addMonth()} className={smallBtn}><Plus className="h-4 w-4" />{T.addMonth.replace('{month}', nextName)}</button>}>
          {!cycles.length ? <p className="text-[15px] text-ink-muted">{T.noRent}</p> : (
            <div className="space-y-4">
              {cycles.map((c) => (
                <div key={c._id}>
                  <h3 className="mb-2 text-[15px] font-semibold text-ink-muted">{monthOf(c.cycleStart, locale)}</h3>
                  <div className={box}>
                    {c.tenantShares.filter((s) => isLandlord || idOf(s.tenantUserId) === uid).map((s) => {
                      const left = leftOf(s);
                      return (
                        <RentRow key={idOf(s.tenantUserId)} share={s} title={isLandlord ? s.tenantName : t('leases.your_rent')}>
                          {left > 0 && (isLandlord ? <><button type="button" disabled={!!busy} onClick={() => setAsking({ cycle: c, share: s })} className={cn(blackBtn, 'h-10 px-5 text-[14px]')}>{t('leases.request')}</button><button type="button" disabled={!!busy} onClick={() => void markPaid(c, s)} className={smallBtn}>{t('leases.mark_paid')}</button></> : <button type="button" onClick={() => setPaying({ cycle: c, amount: left })} className={cn(blackBtn, 'h-10 px-5 text-[14px]')}>{t('leases.pay_share')}</button>)}
                        </RentRow>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
          {isLandlord && <p className="mt-3 text-[14px] leading-5 text-ink-muted">{t('leases.online_fee')}</p>}
        </Part>
      ) : null}

      {me && !closed && <Link href="/essentials" className="mt-8 flex items-center gap-4 rounded-[24px] border border-line p-5 transition-shadow hover:shadow-card"><ArtIcon name="gift" size={48} /><span className="min-w-0 flex-1"><span className="block text-[16px] font-semibold">{T.kit}</span><span className="block text-[14px] text-ink-muted">{T.kitSub}</span></span><ChevronRight className="h-5 w-5 text-ink-faint" /></Link>}

      {!!lease.conditionLogs?.length && (
        <Part title={T.state}>
          <div className="space-y-4">
            {lease.conditionLogs.map((log) => (
              <div key={log.type}>
                <h3 className="mb-2 text-[15px] font-semibold text-ink-muted">{T[log.type]}{log.loggedAt ? ` · ${dayOf(log.loggedAt, locale)}` : ''}</h3>
                <div className={box}>{log.items.map((x, i) => <div key={i} className="flex justify-between gap-4 px-5 py-3.5 text-[15px]"><span className="min-w-0"><span className="font-semibold">{x.label}</span>{x.notes && <span className="block text-[14px] text-ink-muted">{x.notes}</span>}</span><span className="shrink-0 text-ink-muted">{T.rating[x.rating] ?? x.rating}</span></div>)}</div>
                {log.overallNotes && <p className="mt-2 text-[14px] text-ink-muted">{log.overallNotes}</p>}
              </div>
            ))}
          </div>
        </Part>
      )}

      {clauses.rows.length > 0 && (
        <Part title={t('leases.clauses')}>
          {clauses.translated && <p className="-mt-1 mb-4 text-[14px] text-ink-muted">{T.translated}</p>}
          <ol className="space-y-5">{clauses.rows.map((c, i) => <li key={i}><h3 className="text-[16px] font-semibold">{i + 1}. {c.heading}</h3><p className="mt-1 whitespace-pre-wrap text-[15px] leading-6 text-ink-muted">{c.body}</p></li>)}</ol>
        </Part>
      )}

      {!closed && (isLandlord || !!me) && <button type="button" onClick={() => setSheet('end')} className="mt-10 text-[15px] font-semibold text-destructive underline underline-offset-4">{t('leases.end')}</button>}
      {sheet === 'sign' && <SignSheet leaseId={lease._id} onClose={() => setSheet('')} onSigned={() => { setSheet(''); void load(); }} />}
      {sheet === 'end' && <EndSheet leaseId={lease._id} onClose={() => setSheet('')} onEnded={() => { setSheet(''); void load(); }} />}
      {asking && <RequestSheet cycle={asking.cycle} share={asking.share} onClose={() => setAsking(null)} onSent={() => { setAsking(null); void load(); }} />}
      {paying && <CheckoutModal open onClose={() => { setPaying(null); void load(); }} onPaid={() => { void load(); }} amount={paying.amount} label={`${t('leases.pay_summary')} · ${monthOf(paying.cycle.cycleStart, locale)}`} target={{ purpose: 'rent', cycleId: paying.cycle._id }} />}
    </DashPage>
  );
}
