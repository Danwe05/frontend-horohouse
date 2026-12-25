'use client';

// Notifications as the app shows them; used by the bell's menu and the notifications page.
import { useRouter } from 'next/navigation';
import { X } from '@/components/icons';
import type { ArtName } from '@/components/brand/Art';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { useAppText } from '@/lib/app-text';
import { safeRedirect } from '@/lib/safeRedirect';
import { cn } from '@/lib/utils';
import type { Notification } from '@/types/notification';

export const NOTIF_TEXT = {
  en: { title: 'Notifications', markAll: 'Mark all as read', empty: 'You’re all caught up', emptySub: 'We’ll let you know when something needs you.', seeAll: 'See all', settings: 'Settings', remove: 'Remove', now: 'Now', close: 'Close', all: 'All', unread: 'Unread', clearRead: 'Remove read ones', more: 'Show more', failed: 'Your notifications couldn’t be loaded.', retry: 'Try again', noUnread: 'Nothing unread' },
  fr: { title: 'Notifications', markAll: 'Tout marquer comme lu', empty: 'Vous êtes à jour', emptySub: 'Nous vous préviendrons dès que quelque chose vous attend.', seeAll: 'Tout voir', settings: 'Réglages', remove: 'Retirer', now: 'Maintenant', close: 'Fermer', all: 'Toutes', unread: 'Non lues', clearRead: 'Retirer les notifications lues', more: 'Voir plus', failed: 'Vos notifications n’ont pas pu être chargées.', retry: 'Réessayer', noUnread: 'Rien de non lu' },
} as const;

const artOf = (type: string): ArtName =>
  /review/.test(type) ? 'star' : /payment|refund|payout|wallet/.test(type) ? 'coins' : /booking|stay|appointment|viewing/.test(type) ? 'calendar'
    : /message|inquiry|chat/.test(type) ? 'chat' : /favorite/.test(type) ? 'heart' : /property|listing/.test(type) ? 'house' : /student/.test(type) ? 'cap' : /system|security/.test(type) ? 'shield' : 'bell';

/** Where a notification leads. Only pages of this site. */
export function linkOf(n: any): string | null {
  const own = n.link ? safeRedirect(String(n.link), '') : '';
  if (own) return own;
  if (n.metadata?.bookingId) return `/dashboard/bookings/${n.metadata.bookingId}`;
  if (n.metadata?.propertyId) return `/properties/${n.metadata.propertyId}`;
  return String(n.type).includes('review') ? '/dashboard/reviews' : null;
}

export function ago(iso: string, lang: 'en' | 'fr', locale: string): string {
  const min = Math.floor((Date.now() - Date.parse(iso)) / 60_000);
  if (Number.isNaN(min)) return '';
  if (min < 1) return NOTIF_TEXT[lang].now;
  if (min < 60) return `${min} min`;
  if (min < 1440) return `${Math.floor(min / 60)} h`;
  if (min < 10_080) return lang === 'fr' ? `${Math.floor(min / 1440)} j` : `${Math.floor(min / 1440)} d`;
  return new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short' });
}

export function NotificationRows({ items, onRead, onRemove, onOpen }: { items: Notification[]; onRead: (id: string) => unknown; onRemove: (id: string) => unknown; onOpen?: () => void }) {
  const { lang, locale } = useAppText();
  const T = NOTIF_TEXT[lang];
  const router = useRouter();
  return (
    <ul>
      {items.map((n) => (
        <li key={n._id} className="group relative">
          <button
            type="button"
            onClick={() => { if (!n.read) void onRead(n._id); const to = linkOf(n); if (to) { router.push(to); onOpen?.(); } }}
            className="flex w-full items-start gap-4 rounded-2xl px-4 py-3.5 pr-12 text-left transition-colors hover:bg-surface-alt"
          >
            <ArtIcon name={artOf(String(n.type))} size={44} />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className={cn('min-w-0 truncate text-[15px] text-ink', n.read ? 'font-medium' : 'font-bold')}>{n.title}</span>
                {!n.read && <span className="h-2 w-2 shrink-0 rounded-full bg-destructive" aria-label={T.unread} />}
              </span>
              <span className="mt-0.5 line-clamp-2 text-[14px] leading-5 text-ink-muted">{n.message}</span>
              <span className="mt-1 block text-[12px] text-ink-faint">{ago(n.createdAt, lang, locale)}</span>
            </span>
          </button>
          <button type="button" aria-label={T.remove} title={T.remove} onClick={() => void onRemove(n._id)}
            className="absolute right-2 top-3 flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition hover:bg-surface-hover hover:text-ink focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100">
            <X className="h-4 w-4" />
          </button>
        </li>
      ))}
    </ul>
  );
}
