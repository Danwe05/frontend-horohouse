'use client';

// The places that match a saved search. Opening it tells the server they have been seen.
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ArrowLeft } from '@/components/icons';
import { Empty, LoginFirst, quietBtn, smallBtn, useSignedIn } from '@/components/account/ui';
import { Loader } from '@/components/brand/Loader';
import { DashPage } from '@/components/dashboard/DashPage';
import PropertyCard, { PropertyCardSkeleton } from '@/components/property/PropertyCard';
import SaveSearchModal from '@/components/saved-searches/SaveSearchModal';
import FilterSheet from '@/components/search/FilterSheet';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { toCard } from '@/lib/listing-card';
import { criteriaOf, filtersLine, queryOf, type SavedSearch } from '@/lib/saved-search';
import { errorMessage } from '@/lib/stay';

const TEXT = {
  en: { back: 'Saved searches', filters: 'Change filters', edit: 'Name and alerts', total: (n: number) => (n === 1 ? '1 place' : `${n} places`), none: 'No place matches yet', noneSub: 'We’ll tell you as soon as one does.', failed: 'This search couldn’t be loaded', failedSub: 'It may have been deleted, or the connection is weak.', retry: 'Try again', more: 'Show more', saved: 'Changes saved', error: 'That didn’t work. Try again.' },
  fr: { back: 'Recherches enregistrées', filters: 'Changer les filtres', edit: 'Nom et alertes', total: (n: number) => `${n} logement${n > 1 ? 's' : ''}`, none: 'Aucun logement ne correspond pour l’instant', noneSub: 'Nous vous préviendrons dès qu’il y en aura un.', failed: 'Impossible de charger cette recherche', failedSub: 'Elle a peut-être été supprimée, ou la connexion est faible.', retry: 'Réessayer', more: 'Afficher plus', saved: 'Modifications enregistrées', error: 'Cela n’a pas marché. Réessayez.' },
};

export default function SavedSearchPage() {
  const { id } = useParams<{ id: string }>();
  const { ready, user } = useSignedIn();
  const { t, lang, locale } = useAppText();
  const T = TEXT[lang];
  const uid = user?.id ?? user?._id;
  const [s, setS] = useState<SavedSearch | null>(null);
  const [homes, setHomes] = useState<{ list: any[]; total: number; page: number; pages: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<'filters' | 'edit' | null>(null);

  const load = useCallback(async () => {
    setFailed(false); setHomes(null);
    try {
      setS(await apiClient.getSavedSearchById(id));
      const r = await apiClient.getSavedSearchProperties(id, 1, 24);
      setHomes({ list: r?.properties ?? [], total: r?.total ?? 0, page: 1, pages: r?.totalPages ?? 1 });
    } catch { setFailed(true); }
  }, [id]);
  useEffect(() => { if (uid) void load(); }, [uid, load]);
  const more = async () => {
    if (!homes) return;
    setBusy(true);
    try {
      const r = await apiClient.getSavedSearchProperties(id, homes.page + 1, 24);
      setHomes({ ...homes, page: homes.page + 1, list: [...homes.list, ...(r?.properties ?? []).filter((p: any) => !homes.list.some((x) => x._id === p._id))] });
    } catch (e) { toast.error(errorMessage(e, T.error)); } finally { setBusy(false); }
  };
  const change = async (data: any) => {
    try { await apiClient.updateSavedSearch(id, data); toast.success(T.saved); setSheet(null); void load(); }
    catch (e) { toast.error(errorMessage(e, T.error)); }
  };

  return (
    <DashPage>
      <Link href={`/${lang}/dashboard/saved-searches`} className="mb-5 inline-flex items-center gap-2 text-[15px] font-semibold"><ArrowLeft className="h-[18px] w-[18px]" />{T.back}</Link>
      {ready && !user ? <LoginFirst art="search" title={T.back} />
        : failed ? <Empty art="search" title={T.failed} sub={T.failedSub} action={T.retry} onClick={() => void load()} /> : (
          <>
            {s ? (
              <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0">
                  <h1 className="text-[28px] font-bold leading-tight tracking-[-0.03em] md:text-[34px]">{s.name}</h1>
                  <p className="mt-1.5 text-[15px] leading-6 text-ink-muted">{homes ? `${T.total(homes.total)} · ` : ''}{filtersLine(s.searchCriteria, lang, locale, (x) => t(`property_types.${x}`))}</p>
                </div>
                <div className="flex gap-2"><button type="button" onClick={() => setSheet('filters')} className={smallBtn}>{T.filters}</button><button type="button" onClick={() => setSheet('edit')} className={smallBtn}>{T.edit}</button></div>
              </div>
            ) : <div className="mb-8 h-[70px] w-2/3 animate-pulse rounded-2xl bg-line/70" />}
            {homes && !homes.list.length ? <Empty art="bell" title={T.none} sub={T.noneSub} /> : (
              <div className="grid grid-cols-2 gap-x-3.5 gap-y-6 sm:grid-cols-3 md:gap-x-5 md:gap-y-8 xl:grid-cols-4">
                {homes ? homes.list.map((p) => <PropertyCard key={p._id} card={toCard(p)} />) : Array.from({ length: 8 }, (_, i) => <PropertyCardSkeleton key={i} />)}
              </div>
            )}
            {homes && homes.page < homes.pages && <div className="mt-10 flex justify-center"><button type="button" disabled={busy} onClick={() => void more()} className={quietBtn}>{busy && <Loader className="text-current" />}{T.more}</button></div>}
          </>
        )}
      {s && sheet === 'filters' && <FilterSheet query={queryOf(s.searchCriteria)} onClose={() => setSheet(null)} onApply={(q) => void change({ searchCriteria: criteriaOf(q) })} />}
      {s && sheet === 'edit' && <SaveSearchModal initial={s} onClose={() => setSheet(null)} onSave={change} />}
    </DashPage>
  );
}
