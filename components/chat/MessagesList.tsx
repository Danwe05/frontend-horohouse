'use client';

// The inbox, as in the app: search, All / Unread / Archived, newest first.
import { useMemo, useState } from 'react';
import { Search, X } from '@/components/icons';
import { Empty, Skeleton } from '@/components/account/ui';
import { Person } from '@/components/property/listing/parts';
import { senderOf, useChatContext } from '@/contexts/ChatContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAppText } from '@/lib/app-text';
import { cn } from '@/lib/utils';
import { CHAT, otherOf } from './text';

type Filter = 'all' | 'unread' | 'archived';

export function MessagesList({ me, onOpen }: { me: string; onOpen: () => void }) {
  const { t, lang, locale } = useAppText();
  const { language } = useLanguage();
  const C = CHAT[lang];
  const { conversations, listState, activeConversation, setActiveConversation, onlineUsers, loadConversations } = useChatContext();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const archived = (c: any) => !!c.archivedBy?.map(String).includes(me);
  const hasArchived = conversations.some(archived);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return conversations.filter((c) => {
      if (archived(c) !== (filter === 'archived')) return false;
      if (filter === 'unread' && !c.unreadCount) return false;
      return !s || [otherOf(c, me)?.name, c.lastMessage?.content, c.propertyId?.title].some((x) => x?.toLowerCase().includes(s));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversations, q, filter, me]);

  const when = (iso: string) => {
    const d = new Date(iso);
    const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86_400_000);
    if (days <= 0) return d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
    if (days === 1) return t('messages.yesterday');
    return d.toLocaleDateString(locale, days < 7 ? { weekday: 'short' } : { day: 'numeric', month: 'short' });
  };
  const lineOf = (c: any) => {
    const m = c.lastMessage;
    if (!m) return t('messages.no_messages_yet');
    const text = m.content?.startsWith('VOICE_MESSAGE:') || m.type === 'audio' ? C.voice : m.content || (m.type === 'image' ? t('messages.sent_photo') : m.type && m.type !== 'text' ? C.document : t('messages.no_messages_yet'));
    return m.senderId && senderOf(m) === me ? t('messages.you_prefix', { message: text }) : text;
  };

  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0 px-5 pb-3 pt-6">
        <h1 className="text-[30px] font-bold tracking-[-0.03em]">{t('messages.title')}</h1>
        <div className="mt-4 flex h-12 items-center gap-3 rounded-full bg-surface-hover px-4 focus-within:ring-1 focus-within:ring-ink">
          <Search className="h-[18px] w-[18px] shrink-0" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('messages.search_placeholder')} aria-label={t('messages.search_messages')} className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-muted" />
          {q && <button type="button" onClick={() => setQ('')} aria-label={t('messages.clear_search')}><X className="h-4 w-4" /></button>}
        </div>
        <div className="mt-3 flex gap-2" role="tablist">
          {([['all', t('messages.filter_all')], ['unread', t('messages.filter_unread')], ...(hasArchived ? [['archived', C.archived]] : [])] as [Filter, string][]).map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={filter === k} onClick={() => setFilter(k)} className={cn('h-9 rounded-full px-4 text-[14px] font-semibold', filter === k ? 'bg-ink text-white' : 'bg-surface-hover hover:bg-line')}>{label}</button>
          ))}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-28 md:pb-4">
        {listState === 'loading' ? <div className="px-2 pt-2"><Skeleton rows={5} height={76} /></div>
          : listState === 'failed' ? <Empty art="wifi" title={t('messages.error_title')} sub={t('messages.error_body')} action={t('messages.retry')} onClick={() => void loadConversations()} />
            : !shown.length ? (
              q ? <Empty art="search" title={t('messages.no_results')} sub={t('messages.try_different')} />
                : filter === 'unread' ? <Empty art="chat" title={t('messages.all_caught_up')} />
                  : <Empty art="chat" title={t('messages.empty_title')} sub={t('messages.empty_body')} action={t('messages.empty_cta')} href={`/${language}/properties`} />
            ) : shown.map((c) => {
              const u = otherOf(c, me);
              const unread = !!c.unreadCount;
              return (
                <button key={c._id} type="button" onClick={() => { setActiveConversation(c); onOpen(); }} aria-current={activeConversation?._id === c._id} className={cn('flex w-full items-center gap-3.5 rounded-[20px] px-3 py-3 text-left transition-colors', activeConversation?._id === c._id ? 'bg-surface-hover' : 'hover:bg-surface-alt')}>
                  <span className="relative"><Person name={u?.name ?? ''} photo={u?.profilePicture} size={54} />{onlineUsers.has(String(u?._id)) && <span className="absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-[#008A05]" title={C.online} />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3"><span className={cn('truncate text-[16px]', unread ? 'font-bold' : 'font-semibold')}>{u?.name ?? t('messages.unknown')}</span>{c.lastMessage?.createdAt && <span className="shrink-0 text-[12px] text-ink-muted">{when(c.lastMessage.createdAt)}</span>}</span>
                    <span className="flex items-center gap-2"><span className={cn('min-w-0 flex-1 truncate text-[14px]', unread ? 'font-semibold' : 'text-ink-muted')}>{lineOf(c)}</span>{unread && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1.5 text-[11px] font-bold text-white" aria-label={t('messages.unread_count', { count: c.unreadCount! })}>{c.unreadCount! > 99 ? '99+' : c.unreadCount}</span>}</span>
                    {c.propertyId?.title && <span className="block truncate text-[13px] text-ink-faint">{c.propertyId.title}</span>}
                  </span>
                </button>
              );
            })}
      </div>
    </div>
  );
}
