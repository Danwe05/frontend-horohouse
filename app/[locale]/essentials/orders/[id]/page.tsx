'use client';

// One order, as in the app: pay if it waits for payment, then per shop the progress, the
// delivery code, "I received everything", cancel, report a problem and rate.
import { confirmAction } from '@/components/feedback/confirm';
import { Loader } from '@/components/brand/Loader';
import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Star } from '@/components/icons';
import { toast } from 'sonner';
import CheckoutModal from '@/components/payment/CheckoutModal';
import { EssShell, Failed, Photo, Spinner, useEss } from '@/components/essentials/EssUI';
import { essentialsApi, pick, type DisputeReason, type OrderDetail, type OrderPart } from '@/lib/essentials';
import { errorMessage } from '@/lib/stay';
import { cn } from '@/lib/utils';

const STEPS = ['placed', 'accepted', 'packed', 'out', 'delivered'] as const;

export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  const { locale, T, money, base } = useEss();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [failed, setFailed] = useState(false);
  const [paying, setPaying] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    essentialsApi.order(id).then(setOrder).catch(() => setFailed(true));
  }, [id]);
  useEffect(() => { load(); }, [load]);
  // Follow the delivery while something is on its way
  useEffect(() => {
    if (!order || order.status !== 'paid' || !order.parts.some((p) => ['placed', 'accepted', 'packed', 'out'].includes(p.status))) return;
    const h = setInterval(load, 30_000);
    return () => clearInterval(h);
  }, [order, load]);

  if (failed) return <EssShell back={`${base}/orders`}><Failed onRetry={load} /></EssShell>;
  if (!order) return <EssShell back={`${base}/orders`}><Spinner /></EssShell>;
  const dt = (d: string, time = false) => new Date(d).toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'short', ...(time ? { hour: '2-digit', minute: '2-digit' } : { year: 'numeric' }) });

  return (
    <EssShell title={`#${order.number}`} back={`${base}/orders`}>
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-10">
        <div className="space-y-6">
          {order.status === 'pending_payment' && (
            <div className="rounded-2xl bg-surface-alt p-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[15px]">{T.payBy(dt(order.expiresAt, true))}</p>
              <button onClick={() => setPaying(true)} className="h-11 px-6 rounded-full bg-ink hover:bg-black text-white font-semibold">{T.pay}</button>
            </div>
          )}
          {order.parts.map((p) => <PartCard key={p._id} orderId={order._id} part={p} paid={order.status === 'paid'} onChange={setOrder} />)}
        </div>
        <aside className="h-fit rounded-[24px] border border-line p-6 space-y-4">
          <div>
            <p className="text-[13px] text-ink-muted">{T.status[order.status] ?? order.status}</p>
            <p className="text-[15px] font-semibold">{dt(order.delivery.date)} · {T.slots[order.delivery.slot]}</p>
            <p className="text-[14px] text-ink-muted">{order.delivery.address}{order.delivery.district ? `, ${order.delivery.district}` : ''}, {order.delivery.city}</p>
            {order.delivery.note && <p className="text-[14px] text-ink-muted italic mt-1">“{order.delivery.note}”</p>}
          </div>
          <div><p className="text-[13px] text-ink-muted">{T.recipient}</p><p className="text-[15px]">{order.recipient.name} · {order.recipient.phone}</p></div>
          <dl className="space-y-1 text-[15px] pt-3 border-t border-line">
            <div className="flex justify-between"><dt>{T.subtotal}</dt><dd>{money(order.subtotal)}</dd></div>
            <div className="flex justify-between"><dt>{T.deliveryFees}</dt><dd>{money(order.deliveryFees)}</dd></div>
            {order.serviceFee > 0 && <div className="flex justify-between"><dt>{T.serviceFee}</dt><dd>{money(order.serviceFee)}</dd></div>}
            <div className="flex justify-between font-semibold text-[17px] pt-2"><dt>{T.total}</dt><dd>{money(order.total)}</dd></div>
          </dl>
        </aside>
      </div>
      {paying && (
        <CheckoutModal open amount={order.total} label={`${T.title} · ${order.number}`} target={{ purpose: 'essentials', orderId: order._id }}
          onClose={() => { setPaying(false); load(); }} onPaid={() => load()} />
      )}
    </EssShell>
  );
}

function PartCard({ orderId, part, paid, onChange }: { orderId: string; part: OrderPart; paid: boolean; onChange: (o: OrderDetail) => void }) {
  const { locale, T, money } = useEss();
  const [busy, setBusy] = useState<string | null>(null);
  const [mode, setMode] = useState<'none' | 'dispute' | 'rate'>('none');
  const [reason, setReason] = useState<DisputeReason>('missing');
  const [text, setText] = useState('');
  const [rating, setRating] = useState(5);

  const run = async (key: string, fn: () => Promise<OrderDetail>) => {
    setBusy(key);
    try { onChange(await fn()); setMode('none'); setText(''); } catch (e) { toast.error(errorMessage(e, T.failed)); } finally { setBusy(null); }
  };
  const stepAt = STEPS.indexOf(part.status as (typeof STEPS)[number]);

  return (
    <section className="rounded-[24px] border border-line p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[17px] font-semibold">{part.shop.name}</p>
        <span className={cn('text-[13px] font-semibold px-2 py-1 rounded-full', part.status === 'cancelled' || part.status === 'disputed' ? 'bg-surface-hover text-destructive' : part.status === 'delivered' ? 'bg-surface-hover text-ink' : 'bg-surface-alt')}>{T.part[part.status]}</span>
      </div>

      {paid && stepAt >= 0 && (
        <div className="flex gap-1 mt-4">
          {STEPS.map((s, i) => <div key={s} title={T.part[s]} className={cn('h-1.5 flex-1 rounded-full', i <= stepAt ? 'bg-ink' : 'bg-line')} />)}
        </div>
      )}

      <ul className="mt-4 space-y-3">
        {part.lines.map((l, i) => (
          <li key={i} className="flex gap-3">
            <Photo src={l.photo} alt={pick(l.name, locale)} className="w-14 h-14 rounded-2xl shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-[15px] font-medium">{pick(l.name, locale)}{l.qty > 1 ? ` ×${l.qty}` : ''}</p>
              {!!l.choices?.length && <p className="text-[13px] text-ink-muted">{l.choices.map((c) => pick(c, locale)).join(' · ')}</p>}
            </div>
            <span className="text-[15px]">{money(l.total)}</span>
          </li>
        ))}
      </ul>

      {part.deliveryCode && part.status !== 'delivered' && part.status !== 'cancelled' && (
        <div className="mt-4 rounded-2xl bg-surface-alt p-4">
          <p className="text-[13px] text-ink-muted">{T.code}</p>
          <p className="text-[26px] font-bold tracking-[0.3em]">{part.deliveryCode}</p>
          <p className="text-[13px] text-ink-muted">{T.codeSub}</p>
        </div>
      )}
      {part.cancelReason && <p className="text-[14px] text-ink-muted mt-3">{part.cancelReason}</p>}
      {part.refund && <p className="text-[14px] mt-2">{T.refund(money(part.refund.amount), T.refundStatus[part.refund.status])}</p>}
      {part.dispute && <p className="text-[14px] mt-2">{T.reasons[part.dispute.reason]}{part.dispute.decision ? ` · ${part.dispute.decision}` : ''}{part.dispute.note ? ` · ${part.dispute.note}` : ''}</p>}
      {part.rating && <p className="text-[14px] mt-2">{'★'.repeat(part.rating)}{part.review ? ` · ${part.review}` : ''}</p>}

      <div className="flex flex-wrap gap-2 mt-4">
        {part.canReceive && <button disabled={!!busy} onClick={() => run('rcv', () => essentialsApi.received(orderId, part._id))} className="h-10 px-4 rounded-full bg-ink text-white text-[14px] font-semibold flex items-center gap-2 disabled:opacity-40">{busy === 'rcv' && <Loader className="text-current" />}{T.received}</button>}
        {part.canRate && <button onClick={() => setMode(mode === 'rate' ? 'none' : 'rate')} className="h-10 px-4 rounded-full border border-ink text-[14px] font-semibold">{T.rate}</button>}
        {part.canDispute && <button onClick={() => setMode(mode === 'dispute' ? 'none' : 'dispute')} className="h-10 px-4 rounded-full border border-line text-[14px] font-semibold">{T.report}</button>}
        {part.canCancel && <button disabled={!!busy} onClick={async () => { if (await confirmAction({ title: T.cancelConfirm, danger: true })) run('cancel', () => essentialsApi.cancel(orderId, part._id)); }} className="h-10 px-4 rounded-full border border-line text-[14px] font-semibold text-destructive disabled:opacity-40">{T.cancel}</button>}
      </div>

      {mode === 'dispute' && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            {(Object.keys(T.reasons) as DisputeReason[]).map((r) => (
              <button key={r} onClick={() => setReason(r)} className={cn('h-9 px-3 rounded-full border text-[13px] font-medium', reason === r ? 'bg-ink text-white border-ink' : 'border-line')}>{T.reasons[r]}</button>
            ))}
          </div>
          <textarea value={text} maxLength={800} onChange={(e) => setText(e.target.value)} placeholder={T.details} rows={3} className="w-full rounded-2xl border border-field p-3 text-[15px]" />
          <button disabled={!!busy} onClick={() => run('dispute', () => essentialsApi.dispute(orderId, part._id, { reason, text: text.trim() || undefined }))} className="h-10 px-5 rounded-full bg-ink text-white text-[14px] font-semibold disabled:opacity-40">{T.send}</button>
        </div>
      )}
      {mode === 'rate' && (
        <div className="mt-4 space-y-3">
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => <button key={n} aria-label={`${n}`} onClick={() => setRating(n)}><Star className={cn('w-7 h-7', n <= rating ? 'fill-ink text-ink' : 'text-ink-faint')} /></button>)}
          </div>
          <textarea value={text} maxLength={500} onChange={(e) => setText(e.target.value)} placeholder={T.reviewPh} rows={3} className="w-full rounded-2xl border border-field p-3 text-[15px]" />
          <button disabled={!!busy} onClick={() => run('rate', () => essentialsApi.rate(orderId, part._id, { rating, review: text.trim() || undefined }))} className="h-10 px-5 rounded-full bg-ink text-white text-[14px] font-semibold disabled:opacity-40">{T.send}</button>
        </div>
      )}
    </section>
  );
}
