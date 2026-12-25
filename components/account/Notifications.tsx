'use client';

// Which notifications the account gets: the same switches as the app
// (Profile → Notifications), saved on the server at /users/me/notification-preferences.
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { ArtName } from '@/components/brand/Art';
import apiClient from '@/lib/api';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';
import { Empty, Item, List, Skeleton, Toggle } from './ui';

type Prefs = { push: boolean; messages: boolean; bookings: boolean; reminders: boolean; reviews: boolean; offers: boolean };
type GroupKey = Exclude<keyof Prefs, 'push'>;

const TEXT = {
  en: {
    push: 'Push notifications',
    pushSub: 'Alerts on your phone from the HoroHouse app.',
    trips: 'Trips and hosting',
    offers: 'Tips and offers',
    items: {
      messages: ['Messages', 'New messages from hosts and guests'],
      bookings: ['Bookings', 'Requests, confirmations and cancellations'],
      reminders: ['Booking reminders', 'Upcoming stays and reminders to leave a review'],
      reviews: ['Reviews', 'New reviews and replies to your reviews'],
      offers: ['Homes you looked at', 'A reminder about places you viewed but didn’t book. At most once a week.'],
    } as Record<GroupKey, [string, string]>,
    always: 'Notices about your account, security, payments and refunds are always sent.',
    loadFailed: 'Couldn’t load your notification settings.',
    retry: 'Retry',
    saveFailed: 'Couldn’t save. Please try again.',
    saved: 'Saved',
  },
  fr: {
    push: 'Notifications push',
    pushSub: 'Alertes sur votre téléphone depuis l’application HoroHouse.',
    trips: 'Voyages et accueil',
    offers: 'Conseils et offres',
    items: {
      messages: ['Messages', 'Nouveaux messages des hôtes et des voyageurs'],
      bookings: ['Réservations', 'Demandes, confirmations et annulations'],
      reminders: ['Rappels de réservation', 'Séjours à venir et rappels pour laisser un commentaire'],
      reviews: ['Commentaires', 'Nouveaux commentaires et réponses à vos commentaires'],
      offers: ['Logements consultés', 'Un rappel pour les logements que vous avez vus sans réserver. Au plus une fois par semaine.'],
    } as Record<GroupKey, [string, string]>,
    always: 'Les avis concernant votre compte, la sécurité, les paiements et les remboursements sont toujours envoyés.',
    loadFailed: 'Impossible de charger vos réglages de notifications.',
    retry: 'Réessayer',
    saveFailed: 'Enregistrement impossible. Veuillez réessayer.',
    saved: 'Enregistré',
  },
};

const ARTS: Record<GroupKey, ArtName> = { messages: 'chat', bookings: 'calendar', reminders: 'clock', reviews: 'star', offers: 'gift' };

export default function Notifications() {
  const { language } = useLanguage();
  const T = language === 'fr' ? TEXT.fr : TEXT.en;
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [loadError, setLoadError] = useState(false);
  // Last state the server confirmed, to roll back a failed save
  const saved = useRef<Prefs | null>(null);

  const load = useCallback(async () => {
    setLoadError(false);
    try {
      const p: Prefs = await apiClient.request({ method: 'GET', url: '/users/me/notification-preferences' });
      saved.current = p;
      setPrefs(p);
    } catch {
      setLoadError(true);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const change = async (key: keyof Prefs, value: boolean) => {
    if (!prefs) return;
    setPrefs({ ...prefs, [key]: value });
    try {
      const p: Prefs = await apiClient.request({ method: 'PATCH', url: '/users/me/notification-preferences', data: { [key]: value } });
      saved.current = p;
      setPrefs(p);
      toast.success(T.saved);
    } catch {
      setPrefs(saved.current);
      toast.error(T.saveFailed);
    }
  };

  const groups: { title: string; keys: GroupKey[] }[] = [
    { title: T.trips, keys: ['messages', 'bookings', 'reminders', 'reviews'] },
    { title: T.offers, keys: ['offers'] },
  ];

  if (loadError) return <Empty art="wifi" title={T.loadFailed} action={T.retry} onClick={() => void load()} />;
  if (!prefs) return <Skeleton rows={5} />;
  return (
    <>
      <List><Item art="bell" title={T.push} sub={T.pushSub}><Toggle on={prefs.push} onChange={(v) => void change('push', v)} label={T.push} /></Item></List>
      {groups.map((g) => (
        <List key={g.title} title={g.title} className={cn(!prefs.push && 'opacity-50')}>
          {g.keys.map((k) => (
            <Item key={k} art={ARTS[k]} title={T.items[k][0]} sub={T.items[k][1]}>
              <Toggle on={prefs.push && prefs[k]} disabled={!prefs.push} onChange={(v) => void change(k, v)} label={T.items[k][0]} />
            </Item>
          ))}
        </List>
      ))}
      <p className="mt-6 text-[14px] leading-5 text-ink-muted">{T.always}</p>
    </>
  );
}
