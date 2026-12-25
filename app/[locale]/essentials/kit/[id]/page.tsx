'use client';

// One shop's kit, as in the app: options, what's inside (untick to pay less), how much the kit
// saves against buying each thing alone, delivery, add-ons and the total.
import { Loader } from '@/components/brand/Loader';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Check } from '@/components/icons';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { EssShell, Failed, ItemTile, Photo, ShopLine, Spinner, Stepper, useCity, useEss } from '@/components/essentials/EssUI';
import { essentialsApi, pick, type KitOfferDetail } from '@/lib/essentials';
import { errorMessage } from '@/lib/stay';
import { cn } from '@/lib/utils';

export default function KitPage() {
  const { id } = useParams<{ id: string }>();
  const { locale, T, money, base } = useEss();
  const { isAuthenticated } = useAuth() as any;
  const [city, , ready] = useCity();
  const [kit, setKit] = useState<KitOfferDetail | null>(null);
  const [failed, setFailed] = useState(false);
  const [choice, setChoice] = useState<Record<string, string>>({});
  const [removed, setRemoved] = useState<string[]>([]);
  const [qty, setQty] = useState(1);
  const [photo, setPhoto] = useState(0);
  const [adding, setAdding] = useState(false);
  const [cartCount, setCartCount] = useState<number | undefined>();

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const k = await essentialsApi.kitOffer(id, city);
      setKit(k);
      setChoice((cur) => {
        const next = { ...cur };
        for (const o of k.template.options) if (!next[o.key] && o.values[0]) next[o.key] = o.values[0].key;
        return next;
      });
      if (isAuthenticated) essentialsApi.cart().then((c) => setCartCount(c.count)).catch(() => undefined);
    } catch { setFailed(true); }
  }, [id, city, isAuthenticated]);
  useEffect(() => { if (ready) load(); }, [ready, load]);

  const unit = useMemo(() => {
    if (!kit) return 0;
    let p = kit.price;
    for (const o of kit.template.options) p += o.values.find((v) => v.key === choice[o.key])?.extra ?? 0;
    for (const l of kit.template.lines) if (removed.includes(l.itemTypeKey)) p -= l.discount;
    return Math.max(0, p);
  }, [kit, choice, removed]);
  const alone = useMemo(() => {
    if (!kit) return null;
    const kept = kit.template.lines.filter((l) => !removed.includes(l.itemTypeKey));
    if (!kept.length || kept.some((l) => l.alonePrice == null)) return null;
    return kept.reduce((n, l) => n + (l.alonePrice ?? 0) * l.qty, 0);
  }, [kit, removed]);
  const saves = alone != null && alone > unit ? alone - unit : 0;

  const add = async () => {
    if (!kit) return;
    if (!isAuthenticated) { toast(T.signIn); return; }
    setAdding(true);
    try {
      const cart = await essentialsApi.addToCart(city, { kind: 'kit', offerId: kit._id, qty, options: choice, removed });
      setCartCount(cart.count);
      toast.success(T.added);
    } catch (e) { toast.error(errorMessage(e, T.addFailed)); } finally { setAdding(false); }
  };

  if (failed) return <EssShell back={base}><Failed onRetry={load} /></EssShell>;
  if (!kit) return <EssShell back={base}><Spinner /></EssShell>;
  const canAdd = kit.available && !!kit.shop.delivery;
  const name = pick(kit.template.name, locale);

  return (
    <EssShell title={name} back={`${base}/kits/${kit.template._id}`} cartCount={cartCount}>
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-10">
        <div>
          <Photo src={kit.photos[photo]} alt={name} className="w-full aspect-[16/10] rounded-2xl" />
          {kit.photos.length > 1 && (
            <div className="flex gap-2 mt-3 overflow-x-auto">
              {kit.photos.map((p, i) => (
                <button key={p} onClick={() => setPhoto(i)} className={cn('shrink-0 rounded-2xl overflow-hidden border-2', i === photo ? 'border-ink' : 'border-transparent')}>
                  <img src={p} alt="" className="w-20 h-16 object-cover" />
                </button>
              ))}
            </div>
          )}
          <p className="text-[15px] text-ink-muted mt-5">{pick(kit.template.description, locale)}</p>

          {kit.template.options.map((o) => (
            <section key={o.key} className="mt-6">
              <h2 className="text-[16px] font-semibold mb-2">{pick(o.label, locale)}</h2>
              <div className="flex flex-wrap gap-2">
                {o.values.map((v) => (
                  <button key={v.key} onClick={() => setChoice({ ...choice, [o.key]: v.key })}
                    className={cn('h-10 px-4 rounded-full border text-[14px] font-medium', choice[o.key] === v.key ? 'bg-ink text-white border-ink' : 'border-line hover:border-ink')}>
                    {pick(v.label, locale)}{v.extra ? ` +${money(v.extra)}` : ''}
                  </button>
                ))}
              </div>
            </section>
          ))}

          <section className="mt-8">
            <h2 className="text-[20px] font-semibold">{T.inside}</h2>
            <p className="text-[14px] text-ink-muted mb-3">{T.insideSub}</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {kit.template.lines.map((l) => {
                const out = removed.includes(l.itemTypeKey);
                return (
                  <button key={l.itemTypeKey} disabled={!l.removable}
                    onClick={() => setRemoved(out ? removed.filter((k) => k !== l.itemTypeKey) : [...removed, l.itemTypeKey])}
                    className={cn('rounded-2xl border p-3 text-left', out ? 'border-line opacity-50' : 'border-ink', !l.removable && 'cursor-default')}>
                    <div className="flex items-start justify-between gap-2">
                      <span className={cn('text-[14px] font-medium', out && 'line-through')}>{pick(l.name, locale)}{l.qty > 1 ? ` ×${l.qty}` : ''}</span>
                      {l.removable && <span className={cn('w-5 h-5 rounded border flex items-center justify-center shrink-0', out ? 'border-field' : 'bg-ink border-ink text-white')}>{!out && <Check className="w-3 h-3" />}</span>}
                    </div>
                    {l.removable && l.discount > 0 && <p className="text-[13px] text-ink-muted mt-1">−{money(l.discount)}</p>}
                  </button>
                );
              })}
            </div>
            {saves > 0 && <p className="mt-4 text-[14px] font-semibold text-ink">{T.saves(money(saves))}</p>}
          </section>

          <section className="mt-8">
            <h2 className="text-[20px] font-bold tracking-[-0.02em] mb-3">{T.delivery}</h2>
            <ShopLine shop={kit.shop} />
            {kit.otherShops > 0 && <Link href={`${base}/kits/${kit.template._id}`} className="inline-block mt-3 text-[14px] font-semibold underline">{T.compare} · {T.otherShops(kit.otherShops)}</Link>}
          </section>

          {kit.addOns.length > 0 && (
            <section className="mt-10">
              <h2 className="text-[20px] font-bold tracking-[-0.02em] mb-4">{T.addOns}</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">{kit.addOns.map((i) => <ItemTile key={i._id} item={i} />)}</div>
            </section>
          )}
        </div>

        <aside className="lg:sticky lg:top-[100px] h-fit rounded-[24px] border border-line p-6">
          <p className="text-[26px] font-semibold">{money(unit * qty)}</p>
          {qty > 1 && <p className="text-[13px] text-ink-muted">{money(unit)} × {qty}</p>}
          <div className="flex items-center justify-between mt-5">
            <span className="text-[15px]">{T.qty}</span>
            <Stepper value={qty} onChange={setQty} max={10} />
          </div>
          <button disabled={!canAdd || adding} onClick={add} className="mt-5 w-full h-12 rounded-full bg-ink hover:bg-black text-white font-semibold disabled:opacity-40 flex items-center justify-center gap-2">
            {adding && <Loader className="text-current" />}{T.addToCart}
          </button>
          {!kit.available && <p className="text-[13px] text-destructive mt-3">{T.unavailable}</p>}
          {kit.available && !kit.shop.delivery && <p className="text-[13px] text-destructive mt-3">{T.noDelivery}</p>}
        </aside>
      </div>
    </EssShell>
  );
}
