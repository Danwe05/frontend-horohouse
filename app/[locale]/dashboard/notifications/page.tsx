'use client';

import { Loader } from '@/components/brand/Loader';
import { useState } from 'react';

import { Empty, quietBtn, Skeleton, smallBtn } from '@/components/account/ui';
import { Chips, DashPage } from '@/components/dashboard/DashPage';
import { NOTIF_TEXT, NotificationRows } from '@/components/notifications/NotificationRows';
import { useNotifications } from '@/hooks/useNotifications';
import { useAppText } from '@/lib/app-text';

export default function NotificationsPage() {
  const { lang } = useAppText();
  const T = NOTIF_TEXT[lang];
  const [tab, setTab] = useState<'all' | 'unread'>('all');
  const n = useNotifications();
  const shown = tab === 'unread' ? n.notifications.filter((x) => !x.read) : n.notifications;
  return (
    <DashPage
      narrow title={T.title}
      actions={(
        <>
          {n.unreadCount > 0 && <button type="button" onClick={() => void n.markAllAsRead()} className={smallBtn}>{T.markAll}</button>}
          {n.notifications.some((x) => x.read) && <button type="button" onClick={() => void n.deleteAllRead()} className={smallBtn}>{T.clearRead}</button>}
        </>
      )}
    >
      <Chips value={tab} onChange={setTab} items={[{ key: 'all', label: T.all }, { key: 'unread', label: T.unread, count: n.unreadCount }]} />
      <div className="mt-5">
        {n.error && !n.notifications.length ? <Empty art="wifi" title={T.failed} action={T.retry} onClick={() => void n.loadNotifications()} />
          : n.isLoading && !n.notifications.length ? <Skeleton rows={5} height={76} />
            : !shown.length ? <Empty art="bell" title={tab === 'unread' ? T.noUnread : T.empty} sub={T.emptySub} />
              : <div className="-mx-4"><NotificationRows items={shown} onRead={n.markAsRead} onRemove={n.deleteNotification} /></div>}
      </div>
      {n.hasMore && !!n.notifications.length && (
        <div className="mt-8 text-center">
          <button type="button" disabled={n.isLoadingMore} onClick={() => void n.loadMoreNotifications()} className={quietBtn}>{n.isLoadingMore && <Loader className="text-current" />}{T.more}</button>
        </div>
      )}
    </DashPage>
  );
}
