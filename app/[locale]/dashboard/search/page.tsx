'use client';

// Finds your listings, reservations, trips, conversations and dashboard pages, then public listings.
import { Suspense, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Search } from '@/components/icons';
import { Empty, LinkItem, List, LoginFirst, Skeleton, useSignedIn } from '@/components/account/ui';
import type { ArtName } from '@/components/brand/Art';
import { useTeamAccess } from '@/components/admin/AdminShell';
import { DashPage } from '@/components/dashboard/DashPage';
import { MENU_BOTTOM, MENU_TEXT, menuFor } from '@/components/dashboard/menu';
import { useMenuRole } from '@/components/dashboard/Sidebar';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { stayRange } from '@/lib/trips';
import { listingHref } from '@/lib/wishlists';

const TEXT = {
  en: { title: 'Search', hint: 'A listing, a guest, a page…', start: 'What are you looking for?', startSub: 'Search your listings, reservations, trips and messages.', none: 'Nothing found', noneSub: 'Check the spelling or try another word.', pages: 'Pages', mine: 'Your listings', stays: 'Reservations', trips: 'Trips', chats: 'Messages', homes: 'On HoroHouse' },
  fr: { title: 'Recherche', hint: 'Une annonce, un voyageur, une page…', start: 'Que cherchez-vous ?', startSub: 'Cherchez dans vos annonces, réservations, voyages et messages.', none: 'Aucun résultat', noneSub: 'Vérifiez l’orthographe ou essayez un autre mot.', pages: 'Pages', mine: 'Vos annonces', stays: 'Réservations', trips: 'Voyages', chats: 'Messages', homes: 'Sur HoroHouse' },
};
type Row = { id: string; art: ArtName; title: string; sub?: string; href: string };
type Own = { mine: Row[]; stays: Row[]; trips: Row[]; chats: Row[] };
const plain = (s?: string) => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const rowsOf = (r: any, ...keys: string[]): any[] => { for (const x of [...keys.map((k) => r?.[k]), r?.data, r]) if (Array.isArray(x)) return x.filter((y) => y?._id); return []; };

function Results() {
  const { ready, user } = useSignedIn();
  const { lang, locale } = useAppText();
  const path = (usePathname() ?? '/').split('/')[1] || 'en';
  const T = TEXT[lang];
  const M = MENU_TEXT[lang] as Record<string, string>;
  const router = useRouter();
  const role = useMenuRole();
  const { can, isOwner } = useTeamAccess();
  const q = useSearchParams()?.get('q')?.trim() ?? '';
  const [text, setText] = useState(q);
  const [own, setOwn] = useState<Own | null>(null);
  const [homes, setHomes] = useState<Row[] | null>(null);
  const uid = user?.id ?? user?._id;
  const earns = role === 'host' || role === 'landlord' || role === 'agent' || role === 'admin';
  useEffect(() => setText(q), [q]);

  useEffect(() => {
    if (!uid) return;
    let live = true;
    const safe = (p: Promise<any>) => p.catch(() => null);
    void Promise.all([
      earns ? safe(apiClient.getMyProperties({ limit: 100 })) : null, earns ? safe(apiClient.getHostingBookings({ limit: 100 })) : null,
      safe(apiClient.getMyBookings({ limit: 100 })), safe(apiClient.getConversations({ limit: 100 })),
    ]).then(([a, b, c, d]) => {
      if (!live) return;
      const stay = (x: any, href: string, who?: string): Row => ({ id: x._id, art: who === undefined ? 'suitcase' : 'calendar', title: who || x.propertyId?.title || '—', sub: [who ? x.propertyId?.title : '', stayRange(x.checkIn, x.checkOut, locale)].filter(Boolean).join(' · '), href });
      setOwn({
        mine: rowsOf(a, 'properties').map((x) => ({ id: x._id, art: 'house', title: x.title, sub: [x.neighborhood, x.city].filter(Boolean).join(', '), href: listingHref(path, x) })),
        stays: rowsOf(b, 'bookings').map((x) => stay(x, `/dashboard/host/bookings/${x._id}`, x.guestId?.name ?? '')),
        trips: rowsOf(c, 'bookings').map((x) => stay(x, `/trips/${x._id}`)),
        chats: rowsOf(d, 'conversations').map((x) => {
          const other = x.otherUser ?? x.participants?.map((p: any) => p.userId ?? p).find((p: any) => p?._id && p._id !== uid);
          return { id: x._id, art: 'chat', title: other?.name ?? '—', sub: x.propertyId?.title ?? x.lastMessage?.content, href: `/dashboard/message?conversation=${x._id}` };
        }),
      });
    });
    return () => { live = false; };
  }, [uid, earns, locale, path]);

  useEffect(() => {
    if (!q) { setHomes(null); return; }
    let live = true;
    setHomes(null);
    apiClient.request({ method: 'GET', url: '/properties/search', params: { q, limit: 8 } })
      .then((r: any) => { if (live) setHomes(rowsOf(r, 'properties').map((x) => ({ id: x._id, art: 'house', title: x.title, sub: [x.neighborhood, x.city].filter(Boolean).join(', '), href: listingHref(path, x) }))); })
      .catch(() => { if (live) setHomes([]); });
    return () => { live = false; };
  }, [q, path]);

  const groups = useMemo(() => {
    const words = plain(q).split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const hit = (l: Row[] = []) => l.filter((x) => { const s = plain(`${x.title} ${x.sub ?? ''}`); return words.every((w) => s.includes(w)); }).slice(0, 6);
    const seen = new Set<string>();
    const pages: Row[] = [...menuFor(role, { can, isOwner }).flatMap((g) => g.items), ...MENU_BOTTOM].filter((x) => !seen.has(x.path) && seen.add(x.path)).map((x) => ({ id: x.path, art: 'grid', title: M[x.key] ?? x.key, href: x.path }));
    const mine = hit(own?.mine);
    return ([[T.pages, hit(pages)], [T.mine, mine], [T.stays, hit(own?.stays)], [T.trips, hit(own?.trips)], [T.chats, hit(own?.chats)], [T.homes, (homes ?? []).filter((x) => !mine.some((m) => m.id === x.id))]] as [string, Row[]][]).filter(([, l]) => l.length);
  }, [q, role, can, isOwner, own, homes, M, T]);

  if (ready && !user) return <LoginFirst art="search" title={T.title} />;
  const loading = !!q && (!own || !homes);
  return (
    <>
      <form role="search" onSubmit={(e) => { e.preventDefault(); router.replace(`/dashboard/search?q=${encodeURIComponent(text.trim())}`); }} className="mb-8 flex h-14 items-center gap-3 rounded-full border border-line px-5 shadow-soft focus-within:border-ink">
        <Search className="h-5 w-5 shrink-0" />
        <input autoFocus type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={T.hint} aria-label={T.title} className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink-muted" />
      </form>
      {!q ? <Empty art="search" title={T.start} sub={T.startSub} /> : groups.map(([title, l]) => <List key={title} title={title}>{l.map((x) => <LinkItem key={x.id} art={x.art} title={x.title} sub={x.sub} href={x.href} />)}</List>)}
      {loading ? <div className="mt-8"><Skeleton rows={2} /></div> : !!q && !groups.length && <Empty art="search" title={T.none} sub={T.noneSub} />}
    </>
  );
}

export default function SearchPage() {
  const { lang } = useAppText();
  return <DashPage narrow title={TEXT[lang].title}><Suspense fallback={<Skeleton />}><Results /></Suspense></DashPage>;
}
