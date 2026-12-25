'use client';

// Your listings, like the app's: what is online, in review, refused, hidden or rented.
import { Select } from '@/components/ui/controls';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BarChart3, CalendarDays, Edit, Eye, EyeOff, MoreHorizontal, Plus, Search, Trash2, Zap, type AppIcon } from '@/components/icons';
import { blackBtn, Empty, LoginFirst, Skeleton, smallBtn, useSignedIn } from '@/components/account/ui';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Loader } from '@/components/brand/Loader';
import { Chips, DashPage } from '@/components/dashboard/DashPage';
import { confirmAction } from '@/components/feedback/confirm';
import { done, failed } from '@/components/feedback/notify';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useCurrency } from '@/hooks/useCurrency';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { sized } from '@/lib/img';
import { listingState, type ListingState } from '@/lib/listing-state';
import { buildPropertyPath } from '@/lib/propertyutils';
import { idOf } from '@/lib/viewings';
import { cn } from '@/lib/utils';

type Tab = 'all' | ListingState;
type Sort = 'new' | 'views' | 'low' | 'high';
const TEXT = {
  en: {
    title: 'Your listings', sub: 'Everything you rent out on HoroHouse.', add: 'Create listing', find: 'Search by title or place', sort: 'Sort by',
    tabs: { all: 'All', online: 'Online', review: 'In review', refused: 'Refused', hidden: 'Hidden', rented: 'Rented', closed: 'Closed' } as Record<Tab, string>,
    sorts: { new: 'Newest', views: 'Most viewed', low: 'Price: low to high', high: 'Price: high to low' } as Record<Sort, string>,
    kinds: { rent: 'By the month', short_term: 'By the night', event_hall: 'Event hall', sale: 'For sale' } as Record<string, string>,
    per: { rent: ' / month', event_hall: ' / day', nightly: ' / night', weekly: ' / week', monthly: ' / month', daily: ' / day', hourly: ' / hour' } as Record<string, string>,
    view: 'See the listing', edit: 'Edit', boost: 'Boost', calendar: 'Calendar', stats: 'Statistics', hide: 'Hide from visitors', show: 'Put online', remove: 'Delete', more: 'More actions for {x}',
    views: '{n} views', view1: '1 view', check: 'HoroHouse prepared this listing for you. Check it, then put it online.', noPlace: 'No address yet', noTitle: 'Untitled listing', why: 'Why it was refused: {x}', whyNone: 'It was refused. Edit it to send it again.', saleGone: 'HoroHouse no longer offers sales. This listing can’t go online again.',
    none: 'No listing yet', noneSub: 'Create your first one: it takes a few minutes.', nothing: 'Nothing here', nothingSub: 'No listing matches this choice.', reset: 'Show all', failed: 'Your listings could not be loaded',
    hideAsk: 'Hide this listing?', hideSub: 'Visitors will no longer see it. Bookings already made stay. You can put it back online at any time.', hideYes: 'Hide',
    delAsk: 'Delete this listing?', delSub: '“{x}” will be deleted for good. This can’t be undone. To take a break, hide it instead.', delYes: 'Delete',
  },
  fr: {
    title: 'Vos annonces', sub: 'Tout ce que vous louez sur HoroHouse.', add: 'Créer une annonce', find: 'Chercher un titre ou un lieu', sort: 'Trier par',
    tabs: { all: 'Toutes', online: 'En ligne', review: 'En vérification', refused: 'Refusées', hidden: 'Masquées', rented: 'Louées', closed: 'Fermées' } as Record<Tab, string>,
    sorts: { new: 'Plus récentes', views: 'Plus vues', low: 'Prix croissant', high: 'Prix décroissant' } as Record<Sort, string>,
    kinds: { rent: 'Au mois', short_term: 'À la nuit', event_hall: 'Salle de fête', sale: 'À vendre' } as Record<string, string>,
    per: { rent: ' / mois', event_hall: ' / jour', nightly: ' / nuit', weekly: ' / semaine', monthly: ' / mois', daily: ' / jour', hourly: ' / heure' } as Record<string, string>,
    view: 'Voir l’annonce', edit: 'Modifier', boost: 'Booster', calendar: 'Calendrier', stats: 'Statistiques', hide: 'Masquer aux visiteurs', show: 'Mettre en ligne', remove: 'Supprimer', more: 'Autres actions pour {x}',
    views: '{n} vues', view1: '1 vue', check: 'HoroHouse a préparé cette annonce pour vous. Vérifiez-la, puis mettez-la en ligne.', noPlace: 'Pas encore d’adresse', noTitle: 'Annonce sans titre', why: 'Raison du refus : {x}', whyNone: 'Elle a été refusée. Modifiez-la pour la renvoyer.', saleGone: 'HoroHouse ne propose plus la vente. Cette annonce ne peut plus être mise en ligne.',
    none: 'Aucune annonce pour l’instant', noneSub: 'Créez la première : cela prend quelques minutes.', nothing: 'Rien ici', nothingSub: 'Aucune annonce ne correspond à ce choix.', reset: 'Tout afficher', failed: 'Vos annonces n’ont pas pu être chargées',
    hideAsk: 'Masquer cette annonce ?', hideSub: 'Les visiteurs ne la verront plus. Les réservations déjà faites restent. Vous pourrez la remettre en ligne à tout moment.', hideYes: 'Masquer',
    delAsk: 'Supprimer cette annonce ?', delSub: '« {x} » sera supprimée définitivement. C’est irréversible. Pour faire une pause, masquez-la plutôt.', delYes: 'Supprimer',
  },
};
const TONE: Record<ListingState, string> = {
  online: 'bg-[#EAF6EE] text-[#0B7A37]', review: 'bg-[#FFF5E6] text-[#B25E02]', refused: 'bg-[#FDF0EE] text-destructive',
  hidden: 'bg-surface-hover text-ink-muted', rented: 'bg-surface-hover text-ink', closed: 'bg-surface-hover text-ink-muted',
};
const STATES: ListingState[] = ['online', 'review', 'refused', 'hidden', 'rented', 'closed'];
const plain = (s?: string) => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const priceOf = (p: any) => Number(p.price ?? p.pricePerNight ?? 0);
const photoOf = (p: any): string | undefined => { const i = p.images?.[0]; return typeof i === 'string' ? i : i?.url; };

export default function ListingsPage() {
  const { ready, user } = useSignedIn();
  const { t, lang, locale } = useAppText();
  const T = TEXT[lang];
  const router = useRouter();
  const { formatMoney } = useCurrency();
  const uid = String(user?.id ?? user?._id ?? '');
  const [all, setAll] = useState<any[] | null>(null);
  const [bad, setBad] = useState(false);
  const [tab, setTab] = useState<Tab>('all');
  const [sort, setSort] = useState<Sort>('new');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    setBad(false);
    try {
      const rows: any[] = [];
      for (let page = 1; page <= 20; page++) {
        const r: any = await apiClient.getMyProperties({ page, limit: 100, includeInactive: true });
        const l = r?.properties ?? r?.data ?? (Array.isArray(r) ? r : []);
        rows.push(...l);
        if (!l.length || page >= (Number(r?.totalPages) || 1)) break;
      }
      setAll(rows.filter((p) => idOf(p)));
    } catch { setBad(true); }
  }, []);
  useEffect(() => { if (uid) void load(); }, [uid, load]);

  const rows = useMemo(() => (all ?? []).map((p) => ({ p, state: listingState(p) })), [all]);
  const words = plain(q).split(/\s+/).filter(Boolean);
  const shown = rows
    .filter((r) => (tab === 'all' || r.state === tab) && words.every((w) => plain([r.p.title, r.p.neighborhood, r.p.city, r.p.address].join(' ')).includes(w)))
    // The server already sends the newest first
    .sort((a, b) => (sort === 'views' ? (b.p.viewsCount ?? 0) - (a.p.viewsCount ?? 0) : sort === 'low' ? priceOf(a.p) - priceOf(b.p) : sort === 'high' ? priceOf(b.p) - priceOf(a.p) : 0));

  const setActive = async (p: any, isActive: boolean) => {
    if (!isActive && !(await confirmAction({ title: T.hideAsk, body: T.hideSub, yes: T.hideYes }))) return;
    const id = idOf(p);
    setBusy(id);
    try {
      await apiClient.togglePropertyActive(id, isActive);
      setAll((l) => (l ?? []).map((x) => (idOf(x) === id ? { ...x, isActive } : x)));
      if (isActive) done('Your listing is online', 'Votre annonce est en ligne'); else done('Your listing is hidden', 'Votre annonce est masquée');
    } catch (e) { failed(e); } finally { setBusy(''); }
  };
  const remove = async (p: any) => {
    if (!(await confirmAction({ title: T.delAsk, body: T.delSub.replace('{x}', p.title || T.noTitle), yes: T.delYes, danger: true }))) return;
    const id = idOf(p);
    setBusy(id);
    try {
      await apiClient.deleteProperty(id);
      setAll((l) => (l ?? []).filter((x) => idOf(x) !== id));
      done('Listing deleted', 'Annonce supprimée');
    } catch (e) { failed(e); } finally { setBusy(''); }
  };

  const add = <Link href="/dashboard/propertyForm" className={blackBtn}><Plus className="h-4 w-4" />{T.add}</Link>;

  return (
    <DashPage title={T.title} sub={T.sub} actions={ready && user ? add : undefined}>
      {ready && !user ? <LoginFirst art="house" title={T.title} sub={T.sub} />
        : bad && !all ? <Empty art="wifi" title={T.failed} action={t('common.retry')} onClick={() => void load()} />
          : !all ? <Skeleton rows={4} height={148} />
            : !all.length ? <Empty art="house" title={T.none} sub={T.noneSub} action={T.add} href="/dashboard/propertyForm" /> : (
              <>
                <div className="mb-6 space-y-4">
                  <Chips<Tab> value={tab} onChange={setTab} items={[
                    { key: 'all', label: T.tabs.all, count: rows.length },
                    ...STATES.map((k) => ({ key: k as Tab, label: T.tabs[k], count: rows.filter((r) => r.state === k).length })).filter((x) => x.count > 0 || x.key === tab),
                  ]} />
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <label className="flex h-12 min-w-0 items-center gap-2.5 rounded-full bg-surface-hover px-5 focus-within:bg-white focus-within:ring-1 focus-within:ring-ink sm:max-w-[380px] sm:flex-1">
                      <Search className="h-4 w-4 shrink-0" />
                      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={T.find} aria-label={T.find} className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink-muted sm:text-[15px]" />
                    </label>
                    <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label={T.sort} className="h-12 rounded-full border border-line-strong bg-white px-4 text-[15px] font-semibold outline-none focus:border-ink">
                      {(Object.keys(T.sorts) as Sort[]).map((k) => <option key={k} value={k}>{T.sorts[k]}</option>)}
                    </Select>
                  </div>
                </div>

                {!shown.length ? <Empty art="search" title={T.nothing} sub={T.nothingSub} action={T.reset} onClick={() => { setTab('all'); setQ(''); }} /> : (
                  <ul className="divide-y divide-line">
                    {shown.map(({ p, state }) => {
                      const id = idOf(p);
                      const photo = photoOf(p);
                      const night = p.listingType === 'short_term';
                      const unit = T.per[night ? p.shortTermAmenities?.pricingUnit ?? p.pricingUnit ?? 'nightly' : p.listingType] ?? '';
                      const place = [p.neighborhood, p.city].filter(Boolean).join(', ') || p.address || T.noPlace;
                      const mine = !p.ownerId || idOf(p.ownerId) === uid || user?.role === 'admin';
                      const views = Number(p.viewsCount ?? 0);
                      const menu: { icon: AppIcon; text: string; go?: string; run?: () => void }[] = [
                        { icon: Eye, text: T.view, go: buildPropertyPath(id, p.slug) },
                        ...(night ? [{ icon: CalendarDays, text: T.calendar, go: `/dashboard/host/calendar?listing=${id}` }] : []),
                        ...(state === 'online' ? [{ icon: Zap, text: T.boost, go: `/dashboard/boosts?propertyId=${id}` }] : []),
                        { icon: BarChart3, text: T.stats, go: '/dashboard/analytics' },
                        ...(state === 'hidden' && p.listingType !== 'sale' ? [{ icon: Eye, text: T.show, run: () => void setActive(p, true) }] : []),
                        ...(state === 'online' ? [{ icon: EyeOff, text: T.hide, run: () => void setActive(p, false) }] : []),
                      ];
                      return (
                        <li key={id} className="py-5 first:pt-0">
                          <div className="flex gap-4 sm:items-center sm:gap-5">
                            <Link href={`/dashboard/property/edit/${id}`} aria-label={`${T.edit} : ${p.title || T.noTitle}`} className="relative h-[92px] w-[92px] shrink-0 overflow-hidden rounded-[18px] bg-surface-alt sm:h-[104px] sm:w-[132px]">
                              {photo ? <img src={sized(photo, 300)} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center"><ArtIcon name="house" size={56} className="text-ink-faint" /></span>}
                            </Link>
                            <div className="min-w-0 flex-1">
                              <span className={cn('inline-block rounded-full px-2.5 py-1 text-[12px] font-semibold', TONE[state])}>{T.tabs[state]}</span>
                              <h2 className="mt-1.5 truncate text-[17px] font-bold tracking-[-0.01em]">{p.title || T.noTitle}</h2>
                              <p className="truncate text-[14px] text-ink-muted">{place}{T.kinds[p.listingType] && ` · ${T.kinds[p.listingType]}`}</p>
                              <p className="mt-1 text-[15px] font-semibold">{formatMoney(priceOf(p))}<span className="font-normal text-ink-muted">{unit}</span></p>
                              <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ink-muted">
                                <span className="inline-flex items-center gap-1.5"><Eye className="h-4 w-4" />{views === 1 ? T.view1 : T.views.replace('{n}', views.toLocaleString(locale))}</span>
                              </p>
                            </div>
                            <div className="flex shrink-0 flex-col-reverse items-end gap-2 self-start sm:flex-row sm:items-center sm:self-center">
                              <Link href={`/dashboard/property/edit/${id}`} className={cn(smallBtn, 'max-sm:hidden')}><Edit className="h-4 w-4" />{T.edit}</Link>
                              <DropdownMenu>
                                <DropdownMenuTrigger disabled={busy === id} aria-label={T.more.replace('{x}', p.title || T.noTitle)} className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-hover transition-colors hover:bg-line">
                                  {busy === id ? <Loader className="text-current" /> : <MoreHorizontal className="h-5 w-5" />}
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-60 rounded-[20px] border-line p-2 shadow-float">
                                  <DropdownMenuItem onSelect={() => router.push(`/dashboard/property/edit/${id}`)} className="gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium sm:hidden"><Edit className="h-[18px] w-[18px] text-ink" />{T.edit}</DropdownMenuItem>
                                  {menu.map(({ icon: Icon, text, go, run }) => (
                                    <DropdownMenuItem key={text} onSelect={() => (go ? router.push(go) : run?.())} className="gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium"><Icon className="h-[18px] w-[18px] text-ink" />{text}</DropdownMenuItem>
                                  ))}
                                  {mine && (
                                    <>
                                      <DropdownMenuSeparator className="mx-1 bg-line" />
                                      <DropdownMenuItem onSelect={() => void remove(p)} className="gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium text-destructive focus:text-destructive"><Trash2 className="h-[18px] w-[18px] text-destructive" />{T.remove}</DropdownMenuItem>
                                    </>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </div>
                          {state === 'refused' && <p className="mt-3 rounded-2xl bg-[#FDF0EE] px-4 py-3 text-[14px] leading-5 text-destructive">{p.rejectionReason ? T.why.replace('{x}', p.rejectionReason) : T.whyNone}</p>}
                          {p.awaitingHostConfirmation && state === 'hidden' && <p className="mt-3 rounded-2xl bg-[#FFF5E6] px-4 py-3 text-[14px] leading-5 text-[#B25E02]">{T.check}</p>}
                          {p.listingType === 'sale' && state !== 'closed' && <p className="mt-3 rounded-2xl bg-surface-alt px-4 py-3 text-[14px] leading-5 text-ink-muted">{T.saleGone}</p>}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            )}
    </DashPage>
  );
}
