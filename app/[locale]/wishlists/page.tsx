'use client';

// The app's Saved tab: everything saved, my lists, and what I looked at lately.
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ChevronRight, Link2 } from '@/components/icons';
import { Art } from '@/components/brand/Art';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Empty, LoginFirst, Page, Skeleton, useSignedIn } from '@/components/account/ui';
import WishlistPlaceCard from '@/components/wishlists/WishlistPlaceCard';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { sized } from '@/lib/img';
import { photoOf, wishlistsApi, type WishlistSummary } from '@/lib/wishlists';

const grid = 'grid grid-cols-2 gap-x-3.5 gap-y-6 sm:grid-cols-3 md:gap-x-5 md:gap-y-8 lg:grid-cols-5';

export default function WishlistsPage() {
  const { locale } = useParams<{ locale: string }>();
  const { t } = useAppText();
  const { ready, user } = useSignedIn();
  const uid = user?.id ?? user?._id;
  const [lists, setLists] = useState<WishlistSummary[] | null>(null);
  const [saved, setSaved] = useState<{ total: number; covers: string[] }>({ total: 0, covers: [] });
  const [recent, setRecent] = useState<any[]>([]);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    const [a, b, c] = await Promise.allSettled([wishlistsApi.mine(), apiClient.getMyFavoriteProperties({ limit: 3 }), apiClient.getRecentlyViewed(8)]);
    if (b.status === 'fulfilled') { const l = b.value?.properties ?? []; setSaved({ total: b.value?.total ?? l.length, covers: l.map(photoOf).filter(Boolean) }); }
    if (c.status === 'fulfilled') { const l = c.value?.data ?? c.value; setRecent(Array.isArray(l) ? l.filter((x: any) => x?._id) : []); }
    if (a.status === 'fulfilled') setLists(Array.isArray(a.value) ? a.value : []); else setFailed(true);
  }, []);
  useEffect(() => { if (uid) void load(); }, [uid, load]);

  if (!ready) return <Page><Skeleton rows={2} height={260} /></Page>;
  if (!user) return <Page><LoginFirst art="heart" title={t('wishlists.login_title')} sub={t('wishlists.login_body')} /></Page>;

  return (
    <Page>
      <h1 className="mb-7 text-[32px] font-bold tracking-[-0.03em] md:text-[38px]">{t('wishlists.title')}</h1>
      {failed ? <Empty art="wifi" title={t('wishlists.error')} action={t('messages.retry')} onClick={() => void load()} />
        : !lists ? <Skeleton rows={2} height={260} />
          : !lists.length && !saved.total ? <Empty art="heart" title={t('wishlists.empty_title')} sub={t('wishlists.empty_body')} action={t('wishlists.start_exploring')} href={`/${locale}/properties`} />
            : (
              <>
                <div className={grid}>
                  {saved.total > 0 && <Tile href={`/${locale}/wishlists/saved`} covers={saved.covers} name={t('favorites.all_saved')} sub={t('wishlists.saved_count', { count: saved.total })} />}
                  {lists.map((l) => <Tile key={l.id} href={`/${locale}/wishlists/${l.id}`} covers={l.coverUrls ?? []} name={l.name} sub={t('wishlists.saved_count', { count: l.count })} shared={l.shareLink ? t('wishlists.shared') : undefined} />)}
                </div>
                <div className="mt-10 flex items-center gap-4 rounded-[24px] bg-surface-alt p-5"><ArtIcon name="gift" size={56} /><p className="text-[15px] leading-6">{t('wishlists.tip')}</p></div>
              </>
            )}
      {recent.length > 0 && (
        <section className="mt-14">
          <Link href={`/${locale}/viewed-properties`} className="mb-5 inline-flex items-center gap-1 text-[24px] font-bold tracking-[-0.02em]">{t('favorites.recently_viewed')}<ChevronRight className="h-6 w-6" /></Link>
          <div className={grid}>{recent.slice(0, 4).map((p) => <WishlistPlaceCard key={p._id} place={p} />)}</div>
        </section>
      )}
    </Page>
  );
}

function Tile({ href, covers, name, sub, shared }: { href: string; covers: string[]; name: string; sub: string; shared?: string }) {
  const img = 'h-full min-h-0 w-full object-cover';
  return (
    <Link href={href} className="group block">
      <div className="aspect-square overflow-hidden rounded-[22px] bg-surface-alt transition-shadow group-hover:shadow-card">
        {!covers.length ? <span className="flex h-full items-center justify-center"><Art name="heart" size={96} /></span>
          : covers.length < 3 ? <img src={sized(covers[0], 600)} alt="" loading="lazy" className={img} />
            : <div className="grid h-full grid-cols-[2fr_1fr] gap-0.5"><img src={sized(covers[0], 600)} alt="" loading="lazy" className={img} /><div className="grid min-h-0 grid-rows-2 gap-0.5">{covers.slice(1, 3).map((c) => <img key={c} src={sized(c, 300)} alt="" loading="lazy" className={img} />)}</div></div>}
      </div>
      <p className="mt-3 truncate text-[16px] font-semibold">{name}</p>
      <p className="flex items-center gap-1.5 text-[14px] text-ink-muted">{sub}{shared && <><span aria-hidden>·</span><Link2 className="h-3.5 w-3.5" />{shared}</>}</p>
    </Link>
  );
}
