'use client';

// Home of travellers and students: the next stay, their lease, shortcuts, and places to look at.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { blackBtn, LinkItem, List } from '@/components/account/ui';
import { ArtIcon } from '@/components/brand/ArtIcon';
import ListingRow, { toRowCard } from '@/components/home/ListingRow';
import { useAuth } from '@/contexts/AuthContext';
import { useStudentMode } from '@/contexts/StudentModeContext';
import { useCurrency } from '@/hooks/useCurrency';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { sized } from '@/lib/img';
import { groupStays, mustPay, stageOf, statusOf, stayRange } from '@/lib/trips';
import { photoOf } from '@/lib/wishlists';
import { Greeting, Quiet, Section, Todo, Todos, useNow } from './parts';

const TEXT = {
  en: {
    sub: 'Your stays, favourites and messages in one place.', nextStay: 'Your next stay', allTrips: 'All trips', noStay: 'No stay planned yet. Your next trip will show up here.', explore: 'Find a place', pay: 'A stay is waiting for your payment',
    lease: 'Your lease', perMonth: 'per month', ends: 'Ends {d}', ended: 'Ended {d}', landlord: 'Landlord', shortcuts: 'Shortcuts', messages: 'Messages', messagesSub: 'Talk with hosts and agents', wishlists: 'Wishlists', wishlistsSub: 'Places you saved', searches: 'Saved searches', searchesSub: 'Get told about new places', recent: 'Recently viewed', recentSub: 'Go back to what you looked at',
    foryou: 'You may like', campus: 'Campus', housing: 'Student homes', housingSub: 'Rooms near your university', mates: 'Roommates', matesSub: 'Meet students looking to share', matesLocked: 'Confirm your student card first', kits: 'Essential kits', kitsSub: 'What you need to settle in', school: 'Scholarships', schoolSub: 'Grants open right now', card: 'Student card', split: 'Split the rent', splitSub: 'Work out each person’s share',
    unverified: 'Add your student card', unverifiedSub: 'It opens the roommates page and student homes.', pending: 'Your student card is being checked', pendingSub: 'We’ll tell you as soon as it’s done.', rejected: 'Your student card wasn’t accepted', rejectedSub: 'Send a clearer photo.',
  },
  fr: {
    sub: 'Vos séjours, favoris et messages au même endroit.', nextStay: 'Votre prochain séjour', allTrips: 'Tous les voyages', noStay: 'Aucun séjour prévu. Votre prochain voyage apparaîtra ici.', explore: 'Trouver un logement', pay: 'Un séjour attend votre paiement',
    lease: 'Votre bail', perMonth: 'par mois', ends: 'Se termine le {d}', ended: 'Terminé le {d}', landlord: 'Propriétaire', shortcuts: 'Raccourcis', messages: 'Messages', messagesSub: 'Parlez aux hôtes et aux agents', wishlists: 'Favoris', wishlistsSub: 'Les logements enregistrés', searches: 'Recherches enregistrées', searchesSub: 'Soyez prévenu des nouveautés', recent: 'Vus récemment', recentSub: 'Retrouvez ce que vous avez regardé',
    foryou: 'À découvrir', campus: 'Campus', housing: 'Logements étudiants', housingSub: 'Des chambres près de votre université', mates: 'Colocataires', matesSub: 'Rencontrez des étudiants qui cherchent', matesLocked: 'Confirmez d’abord votre carte étudiante', kits: 'Kits essentiels', kitsSub: 'De quoi bien s’installer', school: 'Bourses', schoolSub: 'Les aides ouvertes en ce moment', card: 'Carte étudiante', split: 'Partager le loyer', splitSub: 'Calculez la part de chacun',
    unverified: 'Ajoutez votre carte étudiante', unverifiedSub: 'Elle ouvre les colocataires et les logements étudiants.', pending: 'Votre carte étudiante est en cours de vérification', pendingSub: 'Nous vous prévenons dès que c’est fait.', rejected: 'Votre carte étudiante n’a pas été acceptée', rejectedSub: 'Envoyez une photo plus nette.',
  },
};

export default function GuestHome({ student }: { student?: boolean }) {
  const { user } = useAuth() as any;
  const { t, lang, locale } = useAppText();
  const T = TEXT[lang];
  const { formatMoney } = useCurrency();
  const now = useNow();
  const { verificationStatus: status, isVerified } = useStudentMode();
  const uid = user?.id ?? user?._id;
  const [stays, setStays] = useState<any[] | null>(null);
  const [lease, setLease] = useState<any>(null);
  const [places, setPlaces] = useState<any[] | null>(null);
  useEffect(() => {
    if (!uid) return;
    apiClient.getMyBookings({ limit: 100 }).then((r: any) => setStays((r?.bookings ?? r ?? []).filter?.((b: any) => b?._id) ?? [])).catch(() => setStays([]));
    // A signed lease first, else the one the landlord noted
    Promise.allSettled([apiClient.getMyTenantLeases(), apiClient.getMyLeaseInfo()]).then(([a, b]) => {
      const signed = a.status === 'fulfilled' && Array.isArray(a.value) ? a.value.find((l: any) => l.status === 'active') : null;
      setLease(signed ? { ...signed, property: signed.propertyId, landlord: signed.landlordUserId, href: `/dashboard/leases/${signed._id}` } : b.status === 'fulfilled' ? b.value?.leases?.find((l: any) => l.status !== 'ended') ?? null : null);
    });
    apiClient.getRecentProperties(10).then((r: any) => setPlaces(r?.properties ?? r?.data ?? (Array.isArray(r) ? r : []))).catch(() => setPlaces([]));
  }, [uid]);

  const g = groupStays(stays ?? [], now ?? 0);
  const next = now ? g.confirmed[0] ?? g.pending[0] : null;
  const toPay = now ? [...g.pending, ...g.confirmed].find((b) => mustPay(stageOf(b, now))) : null;
  const img = next && photoOf(next.propertyId);
  const st = next && now ? statusOf(next, now, t) : null;
  const end = lease && new Date(lease.leaseEnd);
  const cardTodo = student && status && status !== 'verified' ? status : null;

  return (
    <>
      <Greeting name={user?.name ?? ''} now={now} sub={T.sub} />
      <Todos>
        {toPay && <Todo art="coins" urgent title={T.pay} sub={toPay.propertyId?.title} href={`/trips/${toPay._id}`} />}
        {cardTodo && <Todo art="idcard" title={T[cardTodo]} sub={T[`${cardTodo}Sub`]} href="/account/student" />}
      </Todos>
      <div className="grid grid-cols-1 items-start gap-x-8 lg:grid-cols-2">
        <Section title={T.nextStay} link={T.allTrips} href="/trips">
          {!stays || !now ? <div className="h-[168px] animate-pulse rounded-[24px] bg-surface-alt" /> : !next ? (
            <Quiet art="suitcase" text={T.noStay}><Link href="/properties" className={`${blackBtn} mt-5`}>{T.explore}</Link></Quiet>
          ) : (
            <Link href={`/trips/${next._id}`} className="flex gap-4 rounded-[24px] border border-line p-4 transition-shadow hover:shadow-card md:gap-5">
              <span className="flex h-[120px] w-[120px] shrink-0 items-center justify-center overflow-hidden rounded-[18px] bg-surface-alt">{img ? <img src={sized(img, 300)} alt="" className="h-full w-full object-cover" /> : <ArtIcon name="house" size={72} className="text-ink-faint" />}</span>
              <span className="min-w-0 self-center">
                {st && <span className="flex items-center gap-2 text-[14px] font-medium"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: st.dot }} />{st.text}</span>}
                <span className="mt-1 line-clamp-2 text-[18px] font-bold leading-6 tracking-[-0.01em]">{next.propertyId?.title}</span>
                <span className="mt-1 block text-[14px] text-ink-muted">{stayRange(next.checkIn, next.checkOut, locale)}</span>
              </span>
            </Link>
          )}
          {lease && (
            <div className="mt-8">
              <h2 className="mb-4 text-[21px] font-bold tracking-[-0.02em]">{T.lease}</h2>
              <Link href={lease.href ?? '/dashboard/leases'} className="flex items-center gap-4 rounded-[24px] border border-line p-5 transition-shadow hover:shadow-card">
                <ArtIcon name="key" size={56} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px] font-bold">{lease.property?.title ?? T.lease}</span>
                  <span className="mt-0.5 block text-[15px]"><b>{formatMoney(Number(lease.monthlyRent) || 0)}</b> {T.perMonth}</span>
                  <span className="mt-0.5 block text-[14px] text-ink-muted">
                    {end && !Number.isNaN(+end) && (+end < (now ?? 0) ? T.ended : T.ends).replace('{d}', end.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }))}{lease.landlord?.name && ` · ${T.landlord}: ${lease.landlord.name}`}
                  </span>
                </span>
              </Link>
            </div>
          )}
        </Section>
        <List title={student ? T.campus : T.shortcuts} className="mt-10 first:mt-10">
          {student ? (
            <>
              <LinkItem art="bed" title={T.housing} sub={T.housingSub} href="/students" />
              <LinkItem art="people" title={T.mates} sub={isVerified ? T.matesSub : T.matesLocked} href={isVerified ? '/students/roommates' : '/account/student'} />
              <LinkItem art="cap" title={T.school} sub={T.schoolSub} href="/students/scholarships" />
              <LinkItem art="box" title={T.kits} sub={T.kitsSub} href="/essentials" />
              <LinkItem art="coins" title={T.split} sub={T.splitSub} href="/dashboard/split-rent" />
            </>
          ) : (
            <>
              <LinkItem art="chat" title={T.messages} sub={T.messagesSub} href="/dashboard/message" />
              <LinkItem art="heart" title={T.wishlists} sub={T.wishlistsSub} href="/wishlists" />
              <LinkItem art="search" title={T.searches} sub={T.searchesSub} href="/dashboard/saved-searches" />
              <LinkItem art="clock" title={T.recent} sub={T.recentSub} href="/viewed-properties" />
            </>
          )}
        </List>
      </div>
      {(!places || !!places.length) && <div className="mt-12"><ListingRow title={T.foryou} seeAllHref={student ? '/students' : '/properties'} items={(places ?? []).map(toRowCard)} loading={!places} /></div>}
    </>
  );
}
