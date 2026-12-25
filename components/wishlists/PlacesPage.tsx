'use client';

// A grid of places with "show more": all saved, or recently viewed.
import { Loader } from '@/components/brand/Loader';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from '@/components/icons';
import { toast } from 'sonner';
import { Confirm, Empty, LoginFirst, Page, quietBtn, Skeleton, smallBtn, useSignedIn } from '@/components/account/ui';
import { useFavorites } from '@/contexts/FavoritesContext';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import WishlistPlaceCard from './WishlistPlaceCard';

const TEXT = {
  en: { more: 'Show more', remove: 'Remove', removed: 'Removed', failed: 'Something went wrong', clear: 'Clear', clearTitle: 'Clear what you viewed?', clearBody: 'The list of places you looked at will be emptied. Your wishlists stay.', noRecent: 'No places viewed yet', noRecentSub: 'The places you open will show up here.' },
  fr: { more: 'Voir plus', remove: 'Retirer', removed: 'Retiré', failed: 'Une erreur est survenue', clear: 'Effacer', clearTitle: 'Effacer les logements vus ?', clearBody: 'La liste des logements consultés sera vidée. Vos favoris restent.', noRecent: 'Aucun logement vu pour l’instant', noRecentSub: 'Les logements que vous ouvrez apparaîtront ici.' },
};

export default function PlacesPage({ kind }: { kind: 'saved' | 'recent' }) {
  const { t, lang, locale } = useAppText();
  const T = TEXT[lang];
  const base = `/${locale.slice(0, 2)}`;
  const { ready, user } = useSignedIn();
  const { refetch } = useFavorites();
  const uid = user?.id ?? user?._id;
  const saved = kind === 'saved';
  const [items, setItems] = useState<any[] | null>(null);
  const [page, setPage] = useState({ now: 1, all: 1 });
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const title = saved ? t('favorites.all_saved') : t('favorites.recently_viewed');

  const load = useCallback(async (n: number) => {
    setBusy(true); setFailed(false);
    try {
      const r: any = await (saved ? apiClient.getMyFavoriteProperties({ page: n, limit: 24 }) : apiClient.getViewedProperties({ page: n, limit: 24 }));
      const l = (r?.properties ?? []).filter((p: any) => p?._id);
      setItems((p) => (n === 1 ? l : [...(p ?? []), ...l.filter((x: any) => !p?.some((y) => y._id === x._id))]));
      setPage({ now: n, all: r?.totalPages ?? 1 });
    } catch { setFailed(true); } finally { setBusy(false); }
  }, [saved]);
  useEffect(() => { if (uid) void load(1); }, [uid, load]);

  const remove = async (id: string) => {
    try { await (saved ? apiClient.removeFromFavorites(id) : apiClient.removeFromViewingHistory(id)); setItems((l) => l?.filter((p) => p._id !== id) ?? l); toast.success(T.removed); if (saved) refetch().catch(() => undefined); }
    catch { toast.error(T.failed); }
  };
  const clear = async () => {
    try { await apiClient.clearViewingHistory(); setItems([]); setAsking(false); } catch { toast.error(T.failed); }
  };

  if (!ready) return <Page><Skeleton rows={2} height={260} /></Page>;
  if (!user) return <Page><LoginFirst art="heart" title={t('wishlists.login_title')} sub={t('wishlists.login_body')} /></Page>;
  return (
    <Page>
      <Link href={`${base}/wishlists`} className="mb-5 inline-flex items-center gap-2 text-[15px] font-semibold hover:underline"><ArrowLeft className="h-4 w-4" />{t('wishlists.title')}</Link>
      <div className="mb-7 flex items-center justify-between gap-4">
        <h1 className="text-[30px] font-bold tracking-[-0.03em] md:text-[36px]">{title}</h1>
        {!saved && !!items?.length && <button type="button" onClick={() => setAsking(true)} className={smallBtn}>{T.clear}</button>}
      </div>
      {!items ? (failed ? <Empty art="wifi" title={T.failed} action={t('messages.retry')} onClick={() => void load(1)} /> : <Skeleton rows={2} height={260} />)
        : !items.length ? <Empty art={saved ? 'heart' : 'house'} title={saved ? t('wishlists.empty_title') : T.noRecent} sub={saved ? t('wishlists.empty_body') : T.noRecentSub} action={t('wishlists.start_exploring')} href={`${base}/properties`} />
          : <div className="grid grid-cols-2 gap-x-3.5 gap-y-6 sm:grid-cols-3 md:gap-x-5 md:gap-y-8 lg:grid-cols-5">{items.map((p) => <WishlistPlaceCard key={p._id} place={p} removeLabel={T.remove} onRemove={() => void remove(p._id)} />)}</div>}
      {!!items?.length && page.now < page.all && <div className="mt-10 text-center"><button type="button" disabled={busy} onClick={() => void load(page.now + 1)} className={quietBtn}>{busy && <Loader className="text-current" />}{T.more}</button></div>}
      <Confirm open={asking} onClose={() => setAsking(false)} title={T.clearTitle} body={T.clearBody} yes={T.clear} danger onYes={clear} />
    </Page>
  );
}
