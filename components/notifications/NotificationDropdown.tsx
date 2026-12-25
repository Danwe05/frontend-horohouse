'use client';

// The bell: latest notifications, in a card on computers and a full-width sheet on phones.
import { useState } from 'react';
import Link from 'next/link';
import { Bell } from '@/components/icons';
import { Art } from '@/components/brand/Art';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useNotifications } from '@/hooks/useNotifications';
import { useAppText } from '@/lib/app-text';
import { NOTIF_TEXT, NotificationRows } from './NotificationRows';

export default function NotificationDropdown() {
  const { lang } = useAppText();
  const T = NOTIF_TEXT[lang];
  const [open, setOpen] = useState(false);
  const { notifications, unreadCount, markAsRead, markAllAsRead, deleteNotification } = useNotifications();
  const close = () => setOpen(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger aria-label={unreadCount > 0 ? `${T.title}, ${unreadCount}` : T.title} className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-surface-hover data-[state=open]:bg-surface-hover">
        <Bell className="h-[19px] w-[19px]" strokeWidth={1.75} />
        {unreadCount > 0 && <span className="absolute right-0.5 top-0.5 min-w-[18px] rounded-full bg-destructive px-1 text-center text-[10px] font-bold leading-[18px] text-white ring-2 ring-white">{unreadCount > 9 ? '9+' : unreadCount}</span>}
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={10} collisionPadding={12} className="flex max-h-[min(600px,calc(100dvh-100px))] w-[min(420px,calc(100vw-24px))] flex-col overflow-hidden rounded-[24px] border-line bg-white p-0 shadow-float">
        <div className="flex shrink-0 items-center justify-between gap-3 px-6 pb-2 pt-5">
          <h2 className="text-[20px] font-bold tracking-[-0.02em] text-ink">{T.title}</h2>
          {unreadCount > 0 && <button type="button" onClick={() => void markAllAsRead()} className="text-[14px] font-semibold text-ink underline underline-offset-4 hover:text-ink-muted">{T.markAll}</button>}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center px-8 py-10 text-center">
              <Art name="bell" size={96} />
              <p className="mt-4 text-[17px] font-bold text-ink">{T.empty}</p>
              <p className="mt-1 text-[14px] leading-5 text-ink-muted">{T.emptySub}</p>
            </div>
          ) : <NotificationRows items={notifications.slice(0, 15)} onRead={markAsRead} onRemove={deleteNotification} onOpen={close} />}
        </div>
        <div className="flex shrink-0 items-center justify-between border-t border-line px-6 py-3.5 text-[14px] font-semibold text-ink">
          <Link href="/account/notifications" onClick={close} className="hover:underline">{T.settings}</Link>
          <Link href="/dashboard/notifications" onClick={close} className="hover:underline">{T.seeAll}</Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
