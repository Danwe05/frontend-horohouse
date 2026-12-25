'use client';

import { Fragment, useEffect, useRef } from 'react';
import { FileText } from '@/components/icons';
import { Art } from '@/components/brand/Art';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Empty, Skeleton } from '@/components/account/ui';
import { Person } from '@/components/property/listing/parts';
import { senderOf, useChatContext, type Message } from '@/contexts/ChatContext';
import { useAppText } from '@/lib/app-text';
import { sized } from '@/lib/img';
import { cn } from '@/lib/utils';
import { CHAT } from './text';

/** Photos, videos, sound and files sent with a message */
function Attached({ m }: { m: Message }) {
  const { t, lang } = useAppText();
  return (
    <>
      {m.attachments!.map((a) => {
        const kind = a.mimeType?.split('/')[0];
        if (kind === 'image' || (!kind && m.type === 'image')) return <a key={a.url} href={a.url} target="_blank" rel="noreferrer" aria-label={t('chat.open_photo')} className="block overflow-hidden rounded-[20px] bg-surface-alt"><img src={sized(a.url, 600)} alt="" className="max-h-[340px] w-full object-cover" /></a>;
        if (kind === 'video') return <video key={a.url} src={a.url} controls preload="metadata" className="max-h-[340px] w-full rounded-[20px] bg-black" />;
        if (kind === 'audio' || m.type === 'audio') return <audio key={a.url} src={a.url} controls preload="metadata" className="w-[260px] max-w-full" />;
        return <a key={a.url} href={a.url} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-[20px] border border-line px-4 py-3 text-[14px] font-semibold hover:bg-surface-alt"><FileText className="h-5 w-5 shrink-0" /><span className="truncate">{a.filename || CHAT[lang].document}</span></a>;
      })}
    </>
  );
}

export function ChatMessageList({ me, other, typing, isHost, onSuggest, onRetry }: { me: string; other: any; typing: boolean; isHost: boolean; onSuggest: (s: string) => void; onRetry: (m: Message) => void }) {
  const { t, lang, locale } = useAppText();
  const C = CHAT[lang];
  const { messages, messagesState, activeConversation, loadMessages } = useChatContext();
  const end = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => { first.current = true; }, [activeConversation?._id]);
  useEffect(() => {
    if (!messages.length && !typing) return;
    // Straight to the newest when it opens, then gently
    end.current?.scrollIntoView({ behavior: first.current ? 'auto' : 'smooth', block: 'end' });
    first.current = false;
  }, [messages.length, typing]);

  const day = (iso: string) => {
    const d = new Date(iso);
    const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86_400_000);
    return days <= 0 ? t('chat.today') : days === 1 ? t('chat.yesterday') : d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
  };
  const suggest = [t('chat.suggest_available'), t('chat.suggest_visit'), t('chat.suggest_price'), t('chat.suggest_photos')];
  const lastMine = [...messages].reverse().find((m) => senderOf(m) === me)?._id;

  if (messagesState === 'failed') return <div className="flex-1 overflow-y-auto"><Empty art="wifi" title={t('chat.load_failed')} action={t('messages.retry')} onClick={() => void loadMessages(activeConversation!._id)} /></div>;
  if (messagesState === 'loading' && !messages.length) return <div className="flex-1 p-6"><Skeleton rows={4} height={52} /></div>;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 md:px-6">
      <div className="mx-auto mb-6 flex max-w-[520px] items-start gap-3 rounded-[20px] bg-surface-alt p-4">
        <ArtIcon name="shield" size={40} />
        <div><p className="text-[14px] font-semibold">{t('chat.safety_title')}</p><p className="mt-0.5 text-[13px] leading-5 text-ink-muted">{t('chat.safety_body')}</p></div>
      </div>
      {!messages.length && (
        <div className="mx-auto flex max-w-[440px] flex-col items-center py-6 text-center">
          <Art name="chat" size={110} />
          <p className="mt-4 text-[20px] font-bold">{t('chat.start_title')}</p>
          <p className="mt-1.5 text-[15px] leading-6 text-ink-muted">{isHost ? t('chat.start_body_host') : t('chat.start_body', { name: other?.name ?? t('chat.the_host') })}</p>
          {!isHost && activeConversation?.propertyId && <div className="mt-5 flex flex-wrap justify-center gap-2">{suggest.map((s) => <button key={s} type="button" onClick={() => onSuggest(s)} className="rounded-full border border-line-strong px-4 py-2.5 text-[14px] font-medium hover:border-ink">{s}</button>)}</div>}
        </div>
      )}
      <div className="space-y-1.5">
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const next = messages[i + 1];
          const mine = senderOf(m) === me;
          const newDay = !prev || new Date(prev.createdAt).toDateString() !== new Date(m.createdAt).toDateString();
          // The time and the face once per group of messages close together
          const last = !next || senderOf(next) !== senderOf(m) || Date.parse(next.createdAt) - Date.parse(m.createdAt) > 300_000;
          const oldVoice = m.content?.startsWith('VOICE_MESSAGE:');
          const failed = m.status === 'failed';
          return (
            <Fragment key={m._id}>
              {newDay && <p className="pb-3 pt-5 text-center text-[12px] font-semibold text-ink-muted first-letter:uppercase">{day(m.createdAt)}</p>}
              <div className={cn('flex items-end gap-2', mine && 'justify-end', last && 'pb-3')}>
                {!mine && <span className="w-8 shrink-0">{last && <Person name={other?.name ?? ''} photo={other?.profilePicture} size={32} />}</span>}
                <div className={cn('flex max-w-[78%] flex-col gap-1.5 md:max-w-[66%]', mine ? 'items-end' : 'items-start', m.status === 'sending' && 'opacity-60')}>
                  {!!m.attachments?.length && <Attached m={m} />}
                  {(oldVoice || m.content) && <p className={cn('whitespace-pre-wrap break-words rounded-[22px] px-4 py-2.5 text-[15px] leading-[1.45] [overflow-wrap:anywhere]', mine ? 'bg-ink text-white' : 'bg-surface-hover', last && (mine ? 'rounded-br-md' : 'rounded-bl-md'), oldVoice && 'italic opacity-70')}>{oldVoice ? C.voiceGone : m.content}</p>}
                  {failed ? <button type="button" onClick={() => onRetry(m)} className="text-[12px] font-semibold text-destructive">{t('chat.not_delivered')}</button>
                    : last && <span className="text-[11px] text-ink-muted">{m.status === 'sending' ? t('chat.sending') : new Date(m.createdAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}{m.isEdited && ` · ${t('chat.edited')}`}{mine && m._id === lastMine && m.status === 'read' && ` · ${t('chat.seen')}`}</span>}
                </div>
              </div>
            </Fragment>
          );
        })}
        {typing && <div className="flex items-end gap-2"><Person name={other?.name ?? ''} photo={other?.profilePicture} size={32} /><span className="flex h-10 items-center gap-1.5 rounded-[22px] bg-surface-hover px-4" aria-label={t('chat.typing')}>{[0, 0.15, 0.3].map((d) => <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-muted" style={{ animationDelay: `${d}s` }} />)}</span></div>}
      </div>
      <div ref={end} />
    </div>
  );
}
