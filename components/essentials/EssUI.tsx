'use client';

// Pieces shared by the Essentials pages: the page frame with city and cart, item tiles and
// the remembered delivery city.
import { Loader } from '@/components/brand/Loader';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ShoppingBag, Star } from '@/components/icons';
import { Empty, LoginFirst, Page, smallBtn, useSignedIn } from '@/components/account/ui';
import { Art, type ArtName } from '@/components/brand/Art';
import { useCurrency } from '@/hooks/useCurrency';
import { cn } from '@/lib/utils';
import { essText, pick, readCity, writeCity, type ItemCard } from '@/lib/essentials';
import { sized } from '@/lib/img';

export const CAT_ART: Record<string, ArtName> = { bedroom: 'bed', kitchen: 'shop', cleaning: 'spray', furniture: 'sofa', study: 'cap', bathroom: 'house-day' };

export function useEss() {
  const { locale } = useParams<{ locale: string }>();
  const { formatMoney } = useCurrency();
  return { locale, T: essText(locale), money: (n: number) => formatMoney(n), base: `/${locale}/essentials` };
}

/** The delivery city: remembered in this browser, Yaoundé until one is chosen */
export function useCity(): [string, (c: string) => void, boolean] {
  const [city, setCity] = useState('');
  const [ready, setReady] = useState(false);
  useEffect(() => { setCity(readCity() || 'Yaoundé'); setReady(true); }, []);
  return [city, (c: string) => { setCity(c); writeCity(c); }, ready];
}

export function EssShell({ title, back, cartCount, children, right }: {
  title?: string; back?: string; cartCount?: number; children: React.ReactNode; right?: React.ReactNode;
}) {
  const { T, base } = useEss();
  const { ready, user } = useSignedIn();
  return (
    <Page>
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          {back && <Link href={back} aria-label={T.back} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-hover transition-colors hover:bg-line"><ArrowLeft className="h-5 w-5" /></Link>}
          {title && <h1 className="text-[28px] font-bold leading-tight tracking-[-0.03em] md:text-[36px]">{title}</h1>}
        </div>
        {user && (
          <div className="flex shrink-0 items-center gap-2">
            {right}
            <Link href={`${base}/orders`} className={smallBtn}>{T.orders}</Link>
            <Link href={`${base}/cart`} className={cn(smallBtn, 'bg-ink text-white hover:bg-black')}>
              <ShoppingBag className="h-[18px] w-[18px]" />{T.cart}{!!cartCount && ` (${cartCount})`}
            </Link>
          </div>
        )}
      </div>
      {!ready ? <Spinner /> : !user ? <LoginFirst art="box" title={T.signIn} sub={T.subtitle} /> : children}
    </Page>
  );
}

export function Spinner() {
  return <div className="flex justify-center py-24"><Loader size="large" /></div>;
}

export function Failed({ onRetry }: { onRetry: () => void }) {
  const { T } = useEss();
  return <Empty art="wifi" title={T.failed} action={T.retry} onClick={onRetry} />;
}

export function Photo({ src, alt, className }: { src?: string; alt: string; className?: string }) {
  return src
    ? <img src={sized(src, 600)} alt={alt} loading="lazy" decoding="async" className={cn('bg-surface-hover object-cover', className)} />
    : <span className={cn('flex items-center justify-center bg-surface-hover', className)}><Art name="box" size={72} className="!h-auto max-h-[60%] w-[45%] max-w-[72px] object-contain" /></span>;
}

export function ItemTile({ item }: { item: ItemCard }) {
  const { locale, T, money, base } = useEss();
  return (
    <Link href={`${base}/item/${item._id}`} className="group block">
      <Photo src={item.photo} alt={item.title} className="aspect-square w-full rounded-[20px]" />
      <p className="text-[13px] text-ink-muted mt-2 truncate">{pick(item.typeName, locale)}{item.brand ? ` · ${item.brand}` : ''}</p>
      <p className="text-[15px] font-semibold text-ink line-clamp-1">{item.title}</p>
      <p className="text-[15px] text-ink">{money(item.price)}</p>
      <p className="text-[13px] text-ink-muted truncate flex items-center gap-1">
        {item.shop?.name}{item.shop?.ratingCount ? <><Star className="w-3 h-3 fill-current" />{item.shop.rating.toFixed(1)}</> : null}
        {item.stock > 0 && item.stock <= 3 ? ` · ${T.stock(item.stock)}` : ''}
      </p>
    </Link>
  );
}

export function ShopLine({ shop }: { shop: ItemCard['shop'] }) {
  const { T, money, base } = useEss();
  return (
    <Link href={`${base}/shop/${shop.slug}`} className="flex items-center gap-3 rounded-[24px] border border-line p-4 hover:bg-surface-alt">
      <Photo src={shop.logo || shop.photo} alt={shop.name} className="w-12 h-12 rounded-full shrink-0" />
      <div className="min-w-0">
        <p className="text-[15px] font-semibold truncate">{shop.name}{shop.verified ? ' ✓' : ''}</p>
        <p className="text-[13px] text-ink-muted truncate">
          {shop.ratingCount ? `★ ${shop.rating.toFixed(1)} (${shop.ratingCount}) · ` : ''}
          {shop.delivery ? T.deliveryIn(money(shop.delivery.fee), shop.delivery.minutes) : T.noDelivery}
        </p>
      </div>
    </Link>
  );
}

export function Stepper({ value, onChange, min = 1, max = 20 }: { value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  return (
    <div className="inline-flex items-center gap-3">
      <button type="button" aria-label="-" disabled={value <= min} onClick={() => onChange(value - 1)} className="h-10 w-10 rounded-full bg-surface-hover text-[18px] hover:bg-line disabled:opacity-30">−</button>
      <span className="w-6 text-center text-[15px] font-semibold">{value}</span>
      <button type="button" aria-label="+" disabled={value >= max} onClick={() => onChange(value + 1)} className="h-10 w-10 rounded-full bg-surface-hover text-[18px] hover:bg-line disabled:opacity-30">+</button>
    </div>
  );
}
