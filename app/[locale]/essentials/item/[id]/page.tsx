'use client';

// One item from one shop: photos, options, quantity, other shops and the same shop's items.
import { Loader } from '@/components/brand/Loader';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';

import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { EssShell, Failed, ItemTile, Photo, ShopLine, Spinner, Stepper, useCity, useEss } from '@/components/essentials/EssUI';
import { essentialsApi, pick, type ItemDetail } from '@/lib/essentials';
import { errorMessage } from '@/lib/stay';
import { cn } from '@/lib/utils';

export default function ItemPage() {
  const { id } = useParams<{ id: string }>();
  const { locale, T, money, base } = useEss();
  const { isAuthenticated } = useAuth() as any;
  const [city, , ready] = useCity();
  const [item, setItem] = useState<ItemDetail | null>(null);
  const [failed, setFailed] = useState(false);
  const [choice, setChoice] = useState<Record<string, string>>({});
  const [qty, setQty] = useState(1);
  const [photo, setPhoto] = useState(0);
  const [adding, setAdding] = useState(false);
  const [cartCount, setCartCount] = useState<number | undefined>();

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const i = await essentialsApi.itemOffer(id, city);
      setItem(i); setPhoto(0);
      setChoice(Object.fromEntries(i.options.filter((o) => o.values[0]).map((o) => [o.key, o.values[0].key])));
      if (isAuthenticated) essentialsApi.cart().then((c) => setCartCount(c.count)).catch(() => undefined);
    } catch { setFailed(true); }
  }, [id, city, isAuthenticated]);
  useEffect(() => { if (ready) load(); }, [ready, load]);

  const unit = useMemo(() => {
    if (!item) return 0;
    return item.price + item.options.reduce((n, o) => n + (o.values.find((v) => v.key === choice[o.key])?.extra ?? 0), 0);
  }, [item, choice]);

  const add = async () => {
    if (!item) return;
    if (!isAuthenticated) { toast(T.signIn); return; }
    setAdding(true);
    try {
      const cart = await essentialsApi.addToCart(city, { kind: 'item', offerId: item._id, qty, options: choice });
      setCartCount(cart.count);
      toast.success(T.added);
    } catch (e) { toast.error(errorMessage(e, T.addFailed)); } finally { setAdding(false); }
  };

  if (failed) return <EssShell back={`${base}/items`}><Failed onRetry={load} /></EssShell>;
  if (!item) return <EssShell back={`${base}/items`}><Spinner /></EssShell>;
  const photos = item.photos.length ? item.photos : item.photo ? [item.photo] : [];
  const canAdd = item.available && item.stock > 0 && !!item.shop.delivery;

  return (
    <EssShell title={item.title} back={`${base}/items`} cartCount={cartCount}>
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-10">
        <div>
          <Photo src={photos[photo]} alt={item.title} className="w-full aspect-square sm:aspect-[4/3] rounded-2xl" />
          {photos.length > 1 && (
            <div className="flex gap-2 mt-3 overflow-x-auto">
              {photos.map((p, i) => (
                <button key={p} onClick={() => setPhoto(i)} className={cn('shrink-0 rounded-2xl overflow-hidden border-2', i === photo ? 'border-ink' : 'border-transparent')}>
                  <img src={p} alt="" className="w-20 h-16 object-cover" />
                </button>
              ))}
            </div>
          )}
          <p className="text-[13px] text-ink-muted mt-5">{pick(item.typeName, locale)}{item.brand ? ` · ${item.brand}` : ''}</p>
          <div className="flex flex-wrap gap-2 mt-2">
            {item.lowest && <span className="px-2 py-0.5 rounded-full bg-surface-hover text-ink text-[13px] font-semibold">{T.lowest}</span>}
            {!!item.warrantyDays && <span className="px-2 py-0.5 rounded-full bg-surface-alt text-[13px] font-medium">{T.warranty(item.warrantyDays)}</span>}
            {item.assembly && <span className="px-2 py-0.5 rounded-full bg-surface-alt text-[13px] font-medium">{T.assembly}</span>}
          </div>
          {item.description && <p className="text-[15px] leading-relaxed mt-4 whitespace-pre-line">{item.description}</p>}

          {item.options.map((o) => (
            <section key={o.key} className="mt-6">
              <h2 className="text-[16px] font-semibold mb-2">{o.label}</h2>
              <div className="flex flex-wrap gap-2">
                {o.values.map((v) => (
                  <button key={v.key} onClick={() => setChoice({ ...choice, [o.key]: v.key })}
                    className={cn('h-10 px-4 rounded-full border text-[14px] font-medium', choice[o.key] === v.key ? 'bg-ink text-white border-ink' : 'border-line hover:border-ink')}>
                    {v.label}{v.extra ? ` +${money(v.extra)}` : ''}
                  </button>
                ))}
              </div>
            </section>
          ))}

          <section className="mt-8"><h2 className="text-[20px] font-bold tracking-[-0.02em] mb-3">{T.delivery}</h2><ShopLine shop={item.shop} /></section>
          {item.others.length > 0 && (
            <section className="mt-10"><h2 className="text-[20px] font-bold tracking-[-0.02em] mb-4">{T.others}</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">{item.others.map((i) => <ItemTile key={i._id} item={i} />)}</div></section>
          )}
          {item.together.length > 0 && (
            <section className="mt-10"><h2 className="text-[20px] font-bold tracking-[-0.02em] mb-4">{T.together}</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">{item.together.map((i) => <ItemTile key={i._id} item={i} />)}</div></section>
          )}
        </div>

        <aside className="lg:sticky lg:top-[100px] h-fit rounded-[24px] border border-line p-6">
          <p className="text-[26px] font-semibold">{money(unit * qty)}</p>
          {item.stock > 0 && item.stock <= 3 && <p className="text-[13px] text-destructive">{T.stock(item.stock)}</p>}
          <div className="flex items-center justify-between mt-5">
            <span className="text-[15px]">{T.qty}</span>
            <Stepper value={qty} onChange={setQty} max={Math.max(1, Math.min(20, item.stock))} />
          </div>
          <button disabled={!canAdd || adding} onClick={add} className="mt-5 w-full h-12 rounded-full bg-ink hover:bg-black text-white font-semibold disabled:opacity-40 flex items-center justify-center gap-2">
            {adding && <Loader className="text-current" />}{T.addToCart}
          </button>
          {(!item.available || item.stock <= 0) && <p className="text-[13px] text-destructive mt-3">{T.unavailable}</p>}
          {item.available && item.stock > 0 && !item.shop.delivery && <p className="text-[13px] text-destructive mt-3">{T.noDelivery}</p>}
        </aside>
      </div>
    </EssShell>
  );
}
