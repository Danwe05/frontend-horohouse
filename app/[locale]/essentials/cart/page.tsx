'use client';

// The cart, grouped by shop, and the checkout: address, day and slot, recipient, then payment
// through the shared checkout (purpose "essentials").
import { CheckBox } from '@/components/ui/controls';
import { Loader } from '@/components/brand/Loader';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShoppingBag, Trash2 } from '@/components/icons';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import CheckoutModal from '@/components/payment/CheckoutModal';
import { Empty, field } from '@/components/account/ui';
import { EssShell, Failed, Photo, Spinner, Stepper, useCity, useEss } from '@/components/essentials/EssUI';
import { essentialsApi, pick, type CartLineInput, type CartView, type Slot } from '@/lib/essentials';
import { errorMessage } from '@/lib/stay';
import { cn } from '@/lib/utils';

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const input = field;

export default function CartPage() {
  const { locale, T, money, base } = useEss();
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth() as any;
  const [city] = useCity();
  const [cart, setCart] = useState<CartView | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const [address, setAddress] = useState('');
  const [district, setDistrict] = useState('');
  const [date, setDate] = useState(iso(new Date(Date.now() + 86_400_000)));
  const [slot, setSlot] = useState<Slot>('afternoon');
  const [note, setNote] = useState('');
  const [leaseId, setLeaseId] = useState<string | undefined>();
  const [someoneElse, setSomeoneElse] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [myPhone, setMyPhone] = useState('');
  const [placing, setPlacing] = useState(false);
  const [order, setOrder] = useState<{ _id: string; total: number; number: string } | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [c, d] = await Promise.all([essentialsApi.cart(), essentialsApi.deliveryDefaults().catch(() => null)]);
      setCart(c);
      if (d) {
        setAddress((cur) => cur || d.address || ''); setDistrict((cur) => cur || d.district || '');
        if (d.date) setDate(d.date);
        setLeaseId(d.leaseId); setMyPhone(d.phone || '');
      }
    } catch { setFailed(true); }
  }, []);
  useEffect(() => { if (isAuthenticated) load(); }, [isAuthenticated, load]);

  // Change one line (qty 0 = remove) and send the whole cart back
  const change = async (index: number, qty: number) => {
    if (!cart) return;
    setBusy(true);
    try {
      const all = [
        ...cart.groups.flatMap((g) => g.lines.map((l) => ({ index: l.index, line: { kind: l.kind, offerId: l.offerId, qty: l.qty, options: l.options ?? {}, removed: l.removed ?? [] } as CartLineInput }))),
        ...cart.orphans.map((o) => ({ index: o.index, line: { kind: o.kind, offerId: o.offerId, qty: o.qty } as CartLineInput })),
      ].sort((a, b) => a.index - b.index);
      const lines = all.flatMap(({ index: i, line }) => (i !== index ? [line] : qty > 0 ? [{ ...line, qty }] : []));
      setCart(await essentialsApi.putCart(cart.city || city, lines));
    } catch (e) { toast.error(errorMessage(e, T.failed)); } finally { setBusy(false); }
  };

  const days = useMemo(() => {
    const out: { key: string; top: string; bottom: string }[] = [];
    const lang = locale === 'fr' ? 'fr-FR' : 'en-US';
    for (let i = 0; i < 14; i++) {
      const d = new Date(Date.now() + i * 86_400_000);
      out.push({ key: iso(d), top: i === 0 ? T.today : i === 1 ? T.tomorrow : d.toLocaleDateString(lang, { weekday: 'short' }), bottom: d.toLocaleDateString(lang, { day: 'numeric', month: 'short' }) });
    }
    if (!out.some((x) => x.key === date)) {
      const d = new Date(`${date}T12:00:00`);
      out.push({ key: date, top: locale === 'fr' ? 'Emménagement' : 'Move-in', bottom: d.toLocaleDateString(lang, { day: 'numeric', month: 'short' }) });
    }
    return out;
  }, [locale, T, date]);

  const digits = phone.replace(/\D/g, '');
  const needsMyPhone = !someoneElse && !myPhone;
  const ready = !!cart?.canOrder && address.trim().length >= 4
    && (!someoneElse || (name.trim().length >= 2 && digits.length >= 9)) && (!needsMyPhone || digits.length >= 9);

  const place = async () => {
    if (!ready) return;
    setPlacing(true);
    try {
      const o = await essentialsApi.createOrder({
        address: address.trim(), district: district.trim() || undefined, date, slot, note: note.trim() || undefined, leaseId,
        recipientName: someoneElse ? name.trim() : undefined, recipientPhone: someoneElse || needsMyPhone ? phone.trim() : undefined,
      });
      setOrder({ _id: o._id, total: o.total, number: o.number });
    } catch (e) { toast.error(errorMessage(e, T.orderFailed)); } finally { setPlacing(false); }
  };

  if (!isLoading && !isAuthenticated) {
    return <EssShell title={T.cart} back={base}><p className="py-16 text-center text-ink-muted">{T.signIn}</p></EssShell>;
  }
  if (failed) return <EssShell title={T.cart} back={base}><Failed onRetry={load} /></EssShell>;
  if (!cart) return <EssShell title={T.cart} back={base}><Spinner /></EssShell>;

  if (!cart.count && !cart.orphans.length) {
    return (
      <EssShell title={T.cart} back={base} cartCount={0}>
        <Empty art="box" title={T.empty} sub={T.emptySub} action={T.browse} href={base} />
      </EssShell>
    );
  }

  return (
    <EssShell title={T.cart} back={base} cartCount={cart.count}>
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-10">
        <div className={cn('space-y-6', busy && 'opacity-60 pointer-events-none')}>
          {cart.groups.map((g) => (
            <section key={g.shop._id} className="rounded-[24px] border border-line p-5">
              <div className="flex items-center justify-between mb-3">
                <Link href={`${base}/shop/${g.shop.slug}`} className="text-[17px] font-semibold hover:underline">{g.shop.name}</Link>
                <span className="text-[13px] text-ink-muted">{T.deliveryFees}: {money(g.deliveryFee)}</span>
              </div>
              <ul className="divide-y divide-[#EBEBEB]">
                {g.lines.map((l) => (
                  <li key={l.index} className="py-4 flex gap-4">
                    <Photo src={l.photo} alt={pick(l.name, locale)} className="w-20 h-20 rounded-2xl shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-[15px] font-semibold">{pick(l.name, locale)}</p>
                      {!!l.choices?.length && <p className="text-[13px] text-ink-muted">{l.choices.map((c) => pick(c, locale)).join(' · ')}</p>}
                      {!!l.removedNames?.length && <p className="text-[13px] text-ink-muted">− {l.removedNames.map((c) => pick(c, locale)).join(', ')}</p>}
                      {!l.ok && l.problem && <p className="text-[13px] font-semibold text-destructive">{T.problem[l.problem]}</p>}
                      <div className="flex items-center justify-between mt-2 gap-3">
                        <Stepper value={l.qty} onChange={(n) => change(l.index, n)} max={l.stock ? Math.min(20, l.stock) : 20} />
                        <div className="flex items-center gap-3">
                          <span className="text-[15px] font-semibold">{money(l.total ?? (l.unitPrice ?? 0) * l.qty)}</span>
                          <button aria-label={T.remove} onClick={() => change(l.index, 0)} className="w-9 h-9 rounded-full hover:bg-surface-alt flex items-center justify-center"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              {g.belowMin && <p className="text-[13px] font-semibold text-destructive mt-2">{T.minOrder(money(g.shop.minOrder))}</p>}
            </section>
          ))}
          {cart.orphans.map((o) => (
            <div key={o.index} className="rounded-[24px] border border-line p-4 flex items-center justify-between">
              <span className="text-[14px] text-destructive font-semibold">{T.problem[o.problem]}</span>
              <button onClick={() => change(o.index, 0)} className="text-[14px] font-semibold underline">{T.remove}</button>
            </div>
          ))}

          <section className="rounded-[24px] border border-line p-5">
            <h2 className="text-[20px] font-bold tracking-[-0.02em] mb-4">{T.where}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="sm:col-span-2"><span className="text-[14px] font-medium">{T.address}</span><input value={address} maxLength={200} onChange={(e) => setAddress(e.target.value)} className={cn(input, 'mt-1')} /></label>
              <label><span className="text-[14px] font-medium">{T.district}</span><input value={district} maxLength={80} onChange={(e) => setDistrict(e.target.value)} className={cn(input, 'mt-1')} /></label>
              <label><span className="text-[14px] font-medium">{T.note}</span><input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} className={cn(input, 'mt-1')} /></label>
            </div>
            <h2 className="text-[20px] font-semibold mt-6 mb-3">{T.when}</h2>
            <div className="flex gap-2 overflow-x-auto pb-2">
              {days.map((d) => (
                <button key={d.key} onClick={() => setDate(d.key)} className={cn('shrink-0 w-20 py-2 rounded-2xl border text-center', date === d.key ? 'bg-ink text-white border-ink' : 'border-line hover:border-ink')}>
                  <span className="block text-[13px]">{d.top}</span><span className="block text-[14px] font-semibold">{d.bottom}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 mt-3">
              {(['morning', 'afternoon', 'evening'] as Slot[]).map((s) => (
                <button key={s} onClick={() => setSlot(s)} className={cn('h-10 px-4 rounded-full border text-[14px] font-medium', slot === s ? 'bg-ink text-white border-ink' : 'border-line hover:border-ink')}>{T.slots[s]}</button>
              ))}
            </div>
            <label className="flex items-center gap-3 mt-6 cursor-pointer">
              <CheckBox checked={someoneElse} onChange={(e) => setSomeoneElse(e.target.checked)} />
              <span className="text-[15px]">{T.someoneElse}</span>
            </label>
            {(someoneElse || needsMyPhone) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                {someoneElse && <label><span className="text-[14px] font-medium">{T.name}</span><input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className={cn(input, 'mt-1')} /></label>}
                <label><span className="text-[14px] font-medium">{someoneElse ? T.phone : T.myPhone}</span><input value={phone} inputMode="tel" maxLength={20} onChange={(e) => setPhone(e.target.value)} className={cn(input, 'mt-1')} /></label>
              </div>
            )}
          </section>
        </div>

        <aside className="lg:sticky lg:top-[100px] h-fit rounded-[24px] border border-line p-6">
          <dl className="space-y-2 text-[15px]">
            <div className="flex justify-between"><dt>{T.subtotal}</dt><dd>{money(cart.subtotal)}</dd></div>
            <div className="flex justify-between"><dt>{T.deliveryFees}</dt><dd>{money(cart.deliveryFees)}</dd></div>
            {cart.serviceFee > 0 && <div className="flex justify-between"><dt>{T.serviceFee}</dt><dd>{money(cart.serviceFee)}</dd></div>}
            <div className="flex justify-between pt-3 border-t border-line text-[17px] font-semibold"><dt>{T.total}</dt><dd>{money(cart.total)}</dd></div>
          </dl>
          <button disabled={!ready || placing} onClick={place} className="mt-5 w-full h-12 rounded-full bg-ink hover:bg-black text-white font-semibold disabled:opacity-40 flex items-center justify-center gap-2">
            {placing && <Loader className="text-current" />}{T.place}
          </button>
        </aside>
      </div>

      {order && (
        <CheckoutModal
          open
          amount={order.total}
          label={`${T.title} · ${order.number}`}
          target={{ purpose: 'essentials', orderId: order._id }}
          onClose={() => router.push(`${base}/orders/${order._id}`)}
          onPaid={() => router.push(`${base}/orders/${order._id}`)}
        />
      )}
    </EssShell>
  );
}
