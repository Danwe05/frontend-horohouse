'use client';

// One of my wishlists: its places, rename, delete, share by link.
import { Loader } from '@/components/brand/Loader';
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ChevronLeft, Link2, MoreHorizontal, Pencil, Share2, Trash2 } from '@/components/icons';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import WishlistPlaceCard from '@/components/wishlists/WishlistPlaceCard';
import { useFavorites } from '@/contexts/FavoritesContext';
import { wishlistsApi, type WishlistDetail } from '@/lib/wishlists';

const TEXT = {
  en: {
    back: 'Wishlists', share: 'Share', rename: 'Rename', del: 'Delete wishlist', save: 'Save', cancel: 'Cancel',
    shareTitle: 'Share this wishlist', shareBody: 'Anyone with the link can see the places in this list. They can’t change it.',
    copy: 'Copy link', copied: 'Link copied', stop: 'Stop sharing', stopped: 'The link no longer works',
    makeLink: 'Create a link', delTitle: 'Delete this wishlist?', delBody: (n: string) => `“${n}” will be deleted. Places saved in other lists stay there.`,
    deleted: 'Wishlist deleted', removed: 'Removed from this list', remove: 'Remove from this list',
    empty: 'No saves yet', emptyBody: 'Tap the heart on a place you like to save it here.', explore: 'Start exploring',
    perNight: '/ night', failed: 'Couldn’t load this wishlist', error: 'Something went wrong',
  },
  fr: {
    back: 'Listes', share: 'Partager', rename: 'Renommer', del: 'Supprimer la liste', save: 'Enregistrer', cancel: 'Annuler',
    shareTitle: 'Partager cette liste', shareBody: 'Toute personne disposant du lien peut voir les logements de cette liste, sans pouvoir la modifier.',
    copy: 'Copier le lien', copied: 'Lien copié', stop: 'Arrêter le partage', stopped: 'Le lien ne fonctionne plus',
    makeLink: 'Créer un lien', delTitle: 'Supprimer cette liste ?', delBody: (n: string) => `« ${n} » sera supprimée. Les logements enregistrés dans d’autres listes y restent.`,
    deleted: 'Liste supprimée', removed: 'Retiré de cette liste', remove: 'Retirer de cette liste',
    empty: 'Aucun favori pour l’instant', emptyBody: 'Touchez le cœur d’un logement qui vous plaît pour l’enregistrer ici.', explore: 'Commencer à explorer',
    perNight: '/ nuit', failed: 'Impossible de charger cette liste', error: 'Une erreur est survenue',
  },
};

export default function WishlistPage() {
  const { locale, id } = useParams<{ locale: string; id: string }>();
  const router = useRouter();
  // A home taken out of its last list is no longer saved: the hearts must know
  const { refetch } = useFavorites();
  const T = locale === 'fr' ? TEXT.fr : TEXT.en;
  const [list, setList] = useState<WishlistDetail | null>(null);
  const [failed, setFailed] = useState(false);
  const [dialog, setDialog] = useState<null | 'rename' | 'share' | 'delete'>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setList(await wishlistsApi.detail(id));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [id]);
  useEffect(() => { void load(); }, [load]);

  const fail = (e: any) => {
    const m = e?.response?.data?.message;
    toast.error(typeof m === 'string' ? m : T.error);
  };

  const act = async (fn: () => Promise<void>) => {
    setBusy(true);
    try { await fn(); } catch (e) { fail(e); } finally { setBusy(false); }
  };

  const copy = (link: string) => {
    navigator.clipboard?.writeText(link).then(() => toast.success(T.copied)).catch(() => undefined);
  };

  if (failed) {
    return <main className="min-h-screen pt-[120px] text-center"><p className="text-[18px] font-semibold">{T.failed}</p></main>;
  }
  if (!list) {
    return <main className="min-h-screen pt-[120px] flex justify-center"><Loader size="large" /></main>;
  }

  return (
    <main className="min-h-screen bg-white pt-[104px] pb-28 md:pt-[124px]">
      <div className="max-w-[1120px] mx-auto px-5 md:px-8">
        <div className="flex items-center justify-between gap-4 mb-6">
          <Link href={`/${locale}/wishlists`} className="flex items-center gap-1 text-[15px] font-semibold text-ink hover:underline">
            <ChevronLeft className="w-5 h-5" />{T.back}
          </Link>
          <div className="flex items-center gap-2">
            <button onClick={() => setDialog('share')} className="h-10 px-4 rounded-lg hover:bg-surface-alt flex items-center gap-2 text-[15px] font-semibold underline">
              <Share2 className="w-4 h-4" />{T.share}
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger className="w-10 h-10 rounded-full hover:bg-surface-alt flex items-center justify-center" aria-label="More">
                <MoreHorizontal className="w-5 h-5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => { setName(list.name); setDialog('rename'); }}><Pencil className="w-4 h-4 mr-2" />{T.rename}</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setDialog('delete')} className="text-destructive"><Trash2 className="w-4 h-4 mr-2" />{T.del}</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <h1 className="text-[32px] font-bold text-ink tracking-[-0.03em] mb-8">{list.name}</h1>

        {list.properties.length === 0 ? (
          <div className="max-w-md">
            <h2 className="text-[22px] font-semibold text-ink">{T.empty}</h2>
            <p className="text-[16px] text-ink-muted mt-2">{T.emptyBody}</p>
            <Link href={`/${locale}/properties`} className="inline-flex mt-6 h-12 px-6 items-center rounded-full border border-ink font-semibold text-ink hover:bg-surface-alt">{T.explore}</Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-3.5 gap-y-6 sm:grid-cols-3 md:gap-x-5 md:gap-y-8 lg:grid-cols-4 xl:grid-cols-5">
            {list.properties.map((p) => {
              const pid = String(p?._id ?? p?.id);
              return (
                <WishlistPlaceCard
                  key={pid}
                  place={p}
                  removeLabel={T.remove}
                  onRemove={() => act(async () => {
                    await wishlistsApi.removeProperty(list.id, pid);
                    refetch().catch(() => undefined);
                    setList((l) => (l ? { ...l, properties: l.properties.filter((x) => String(x?._id ?? x?.id) !== pid) } : l));
                    toast.success(T.removed);
                  })}
                />
              );
            })}
          </div>
        )}
      </div>

      <Dialog open={dialog !== null} onOpenChange={(v) => { if (!v) setDialog(null); }}>
        <DialogContent className="sm:max-w-[460px] rounded-2xl p-6">
          {dialog === 'rename' && (
            <>
              <DialogTitle className="text-[20px] font-semibold">{T.rename}</DialogTitle>
              <input
                autoFocus
                value={name}
                maxLength={50}
                onChange={(e) => setName(e.target.value)}
                className="mt-4 w-full h-12 px-4 rounded-full border border-line-strong text-[16px] focus:outline-none focus:ring-2 focus:ring-[#222222]"
              />
              <div className="flex justify-end gap-3 mt-6">
                <button onClick={() => setDialog(null)} className="h-11 px-5 font-semibold underline">{T.cancel}</button>
                <button
                  disabled={!name.trim() || busy}
                  onClick={() => act(async () => {
                    await wishlistsApi.rename(list.id, name.trim());
                    setList((l) => (l ? { ...l, name: name.trim() } : l));
                    setDialog(null);
                  })}
                  className="h-11 px-6 rounded-full bg-ink text-white font-semibold disabled:opacity-40"
                >{T.save}</button>
              </div>
            </>
          )}
          {dialog === 'share' && (
            <>
              <DialogTitle className="text-[20px] font-semibold">{T.shareTitle}</DialogTitle>
              <p className="text-[15px] text-ink-muted mt-2">{T.shareBody}</p>
              {list.shareLink ? (
                <>
                  <div className="mt-4 flex items-center gap-2 p-3 rounded-full border border-line-strong">
                    <Link2 className="w-4 h-4 shrink-0" />
                    <span className="text-[14px] truncate flex-1">{list.shareLink}</span>
                  </div>
                  <div className="flex justify-between gap-3 mt-6">
                    <button
                      disabled={busy}
                      onClick={() => act(async () => {
                        await wishlistsApi.stopSharing(list.id);
                        setList((l) => (l ? { ...l, shareLink: null } : l));
                        toast.success(T.stopped);
                      })}
                      className="h-11 px-2 font-semibold underline text-ink"
                    >{T.stop}</button>
                    <button onClick={() => copy(list.shareLink!)} className="h-11 px-6 rounded-full bg-ink text-white font-semibold">{T.copy}</button>
                  </div>
                </>
              ) : (
                <button
                  disabled={busy}
                  onClick={() => act(async () => {
                    const r = await wishlistsApi.share(list.id);
                    setList((l) => (l ? { ...l, shareLink: r.shareLink } : l));
                    copy(r.shareLink);
                  })}
                  className="mt-6 w-full h-12 rounded-full bg-ink text-white font-semibold flex items-center justify-center gap-2"
                >
                  {busy ? <Loader className="text-current" /> : T.makeLink}
                </button>
              )}
            </>
          )}
          {dialog === 'delete' && (
            <>
              <DialogTitle className="text-[20px] font-semibold">{T.delTitle}</DialogTitle>
              <p className="text-[15px] text-ink-muted mt-2">{T.delBody(list.name)}</p>
              <div className="flex justify-end gap-3 mt-6">
                <button onClick={() => setDialog(null)} className="h-11 px-5 font-semibold underline">{T.cancel}</button>
                <button
                  disabled={busy}
                  onClick={() => act(async () => {
                    await wishlistsApi.remove(list.id);
                      refetch().catch(() => undefined);
                    toast.success(T.deleted);
                    router.push(`/${locale}/wishlists`);
                  })}
                  className="h-11 px-6 rounded-full bg-destructive text-white font-semibold disabled:opacity-40"
                >{T.del}</button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
