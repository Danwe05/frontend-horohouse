'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { blackBtn, Confirm, Empty, LoginFirst, Skeleton, smallBtn, Toggle, useSignedIn } from '@/components/account/ui';
import { DashPage } from '@/components/dashboard/DashPage';
import SaveSearchModal, { FREQ_TEXT } from '@/components/saved-searches/SaveSearchModal';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { filtersLine, type SavedSearch } from '@/lib/saved-search';
import { errorMessage } from '@/lib/stay';

const TEXT = {
  en: { title: 'Saved searches', sub: 'We look for new places and tell you.', none: 'No saved search yet', noneSub: 'Search for a place, then tap “Save” to be told about new ones.', find: 'Search for a place', failed: 'Your searches couldn’t be loaded', retry: 'Try again', fresh: (n: number) => `${n} new`, total: (n: number) => (n === 1 ? '1 place' : `${n} places`), see: 'See the places', edit: 'Change', remove: 'Delete', ask: 'Delete this search?', askSub: 'You’ll no longer be told about new places.', gone: 'Search deleted', on: 'Alerts turned on', off: 'Alerts turned off', saved: 'Changes saved', error: 'That didn’t work. Try again.', alerts: 'Alerts', paused: 'Alerts off' },
  fr: { title: 'Recherches enregistrées', sub: 'Nous guettons les nouveaux logements et vous prévenons.', none: 'Aucune recherche enregistrée', noneSub: 'Cherchez un logement, puis touchez « Enregistrer » pour être prévenu des nouveaux.', find: 'Chercher un logement', failed: 'Impossible de charger vos recherches', retry: 'Réessayer', fresh: (n: number) => `${n} nouveau${n > 1 ? 'x' : ''}`, total: (n: number) => `${n} logement${n > 1 ? 's' : ''}`, see: 'Voir les logements', edit: 'Modifier', remove: 'Supprimer', ask: 'Supprimer cette recherche ?', askSub: 'Vous ne serez plus prévenu des nouveaux logements.', gone: 'Recherche supprimée', on: 'Alertes activées', off: 'Alertes désactivées', saved: 'Modifications enregistrées', error: 'Cela n’a pas marché. Réessayez.', alerts: 'Alertes', paused: 'Alertes coupées' },
};

export default function SavedSearchesPage() {
  const { ready, user } = useSignedIn();
  const { t, lang, locale } = useAppText();
  const T = TEXT[lang];
  const uid = user?.id ?? user?._id;
  const [list, setList] = useState<SavedSearch[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [edit, setEdit] = useState<SavedSearch | null>(null);
  const [gone, setGone] = useState<SavedSearch | null>(null);
  const load = useCallback(() => { setFailed(false); apiClient.getSavedSearches().then((r: any) => setList(Array.isArray(r) ? r : [])).catch(() => setFailed(true)); }, []);
  useEffect(() => { if (uid) load(); }, [uid, load]);

  const alerts = (s: SavedSearch) => s.isActive && s.notificationFrequency !== 'never';
  const change = async (s: SavedSearch, data: any, said: string) => {
    setBusy(s._id);
    try { const next = await apiClient.updateSavedSearch(s._id, data); setList((l) => l?.map((x) => (x._id === s._id ? { ...x, ...data, ...next } : x)) ?? l); toast.success(said); }
    catch (e) { toast.error(errorMessage(e, T.error)); throw e; } finally { setBusy(null); }
  };
  const flip = (s: SavedSearch, on: boolean) => change(s, { isActive: on, ...(on && s.notificationFrequency === 'never' ? { notificationFrequency: 'daily' } : {}) }, on ? T.on : T.off).catch(() => undefined);
  const remove = async () => {
    if (!gone) return;
    try { await apiClient.deleteSavedSearch(gone._id); setList((l) => l?.filter((x) => x._id !== gone._id) ?? l); toast.success(T.gone); setGone(null); }
    catch (e) { toast.error(errorMessage(e, T.error)); }
  };

  return (
    <DashPage title={T.title} sub={T.sub} actions={!!list?.length && <Link href={`/${lang}/properties`} className={blackBtn}>{T.find}</Link>}>
      {ready && !user ? <LoginFirst art="search" title={T.title} />
        : failed && !list ? <Empty art="wifi" title={T.failed} action={T.retry} onClick={load} />
          : !list ? <Skeleton rows={3} height={170} />
            : !list.length ? <Empty art="search" title={T.none} sub={T.noneSub} action={T.find} href={`/${lang}/properties`} /> : (
              <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {list.map((s) => {
                  const fresh = s.newMatchingProperties?.length ?? 0;
                  return (
                    <li key={s._id} className="flex flex-col rounded-[24px] border border-line p-5">
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <h2 className="truncate text-[18px] font-bold tracking-[-0.01em]">{s.name}</h2>
                          <p className="mt-1 text-[14px] leading-5 text-ink-muted">{filtersLine(s.searchCriteria, lang, locale, (x) => t(`property_types.${x}`))}</p>
                        </div>
                        <Toggle on={alerts(s)} disabled={busy === s._id} onChange={(on) => void flip(s, on)} label={`${T.alerts}: ${s.name}`} />
                      </div>
                      <p className="mt-3 text-[14px]"><span className="font-semibold">{T.total(s.resultsCount ?? 0)}</span>{fresh > 0 && <span className="font-semibold text-[#0B7A37]"> · {T.fresh(fresh)}</span>}<span className="text-ink-muted"> · {alerts(s) ? FREQ_TEXT[lang][s.notificationFrequency][0] : T.paused}</span></p>
                      <div className="mt-auto flex flex-wrap gap-2 pt-5">
                        <Link href={`/${lang}/dashboard/saved-searches/${s._id}`} className={`${smallBtn} !bg-ink !text-white hover:!bg-black`}>{T.see}</Link>
                        <button type="button" onClick={() => setEdit(s)} className={smallBtn}>{T.edit}</button>
                        <button type="button" onClick={() => setGone(s)} className={smallBtn}>{T.remove}</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
      {edit && <SaveSearchModal initial={edit} onClose={() => setEdit(null)} onSave={async (d) => { await change(edit, d, T.saved); setEdit(null); load(); }} />}
      <Confirm open={!!gone} onClose={() => setGone(null)} title={T.ask} body={T.askSub} yes={T.remove} danger onYes={remove} />
    </DashPage>
  );
}
