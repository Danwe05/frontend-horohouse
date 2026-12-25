'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Empty, quietBtn } from '@/components/account/ui';
import { senderOf, useChatContext } from '@/contexts/ChatContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCurrency } from '@/hooks/useCurrency';
import { useVideoCall } from '@/hooks/useVideoCall';
import { useAppText } from '@/lib/app-text';
import { sized } from '@/lib/img';
import { listingHref, photoOf } from '@/lib/wishlists';
import { cn } from '@/lib/utils';
import { ChatInputArea } from './ChatInputArea';
import { ChatMessageList } from './ChatMessageList';
import { ChatThreadHeader } from './ChatThreadHeader';
import { IncomingCallDialog } from './IncomingCallDialog';
import { CHAT, otherOf } from './text';
import { VideoCallOverlay } from './VideoCallOverlay';

export function ChatThread({ me, isHost, onBack }: { me: string; isHost: boolean; onBack: () => void }) {
  const { t, lang } = useAppText();
  const C = CHAT[lang];
  const { socket, activeConversation, messages, sendMessage, markAsRead, typingUsers, onlineUsers } = useChatContext();
  const [text, setText] = useState('');
  const [incoming, setIncoming] = useState<any>(null);
  const id = activeConversation?._id;
  const other = otherOf(activeConversation, me);
  const online = onlineUsers.has(String(other?._id));
  const typing = [...typingUsers].some((u) => u !== me);

  const call = useVideoCall({ socket, userId: me, otherUser: other, onIncomingCall: setIncoming });
  const { callStatus } = call;
  const inCall = ['calling', 'connecting', 'connected'].includes(callStatus);
  useEffect(() => { if (callStatus !== 'ringing') setIncoming(null); }, [callStatus]);
  useEffect(() => { setText(''); }, [id]);
  useEffect(() => {
    if (!id) return;
    const unread = messages.filter((m) => String(m.conversationId) === id && senderOf(m) !== me && m.status !== 'read').map((m) => m._id);
    if (unread.length) markAsRead(id, unread);
  }, [messages, id, me, markAsRead]);

  const send = (s: string, retryId?: string) => { sendMessage(id!, s, retryId).catch((e: any) => toast.error(e?.response?.data?.message ?? C.sendFailed)); };
  const start = async () => { try { await call.startCall(id!, 'video'); } catch { toast.error(C.callFailed); } };
  const answer = async () => { try { await call.answerCall(incoming); } catch { toast.error(C.callFailed); setIncoming(null); } };

  return (
    <>
      {inCall && <VideoCallOverlay callStatus={callStatus} remoteUser={call.remoteUser || other} localVideoRef={call.localVideoRef} remoteVideoRef={call.remoteVideoRef} remoteStreamRef={call.remoteStreamRef} toggleMicrophone={call.toggleMicrophone} toggleCamera={call.toggleCamera} endCall={call.endCall} />}
      {incoming && callStatus === 'ringing' && <IncomingCallDialog caller={{ name: incoming.initiator?.name || t('messages.unknown'), profilePicture: incoming.initiator?.profilePicture }} callType={incoming.call?.type || 'video'} onAnswer={answer} onDecline={() => { call.declineCall(incoming.call._id); setIncoming(null); }} />}
      {!activeConversation ? <div className="flex h-full items-center justify-center"><Empty art="chat" title={C.choose} sub={C.chooseSub} /></div> : (
        <div className="flex h-full min-w-0">
          <section className="flex h-full min-w-0 flex-1 flex-col">
            <ChatThreadHeader other={other} online={online} typing={typing} canCall={online && callStatus === 'idle'} onBack={onBack} onCall={() => void start()} />
            <ChatMessageList me={me} other={other} typing={typing} isHost={isHost} onSuggest={send} onRetry={(m) => send(m.content ?? '', m._id)} />
            <ChatInputArea key={id} conversationId={id!} text={text} setText={setText} onSend={send} quick={isHost ? { guestId: other?._id ? String(other._id) : undefined, propertyId: activeConversation.propertyId?._id ? String(activeConversation.propertyId._id) : undefined } : undefined} />
          </section>
          {activeConversation.propertyId?._id && <Place place={activeConversation.propertyId} title={C.about} />}
        </div>
      )}
    </>
  );
}

/** The listing the conversation is about, on wide screens */
function Place({ place, title }: { place: any; title: string }) {
  const { t } = useAppText();
  const { language } = useLanguage();
  const { formatMoney } = useCurrency();
  const photo = photoOf(place);
  return (
    <aside className="hidden w-[320px] shrink-0 overflow-y-auto border-l border-line p-6 xl:block">
      <h3 className="mb-4 text-[18px] font-bold">{title}</h3>
      <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-[22px] bg-surface-alt">{photo ? <img src={sized(photo, 600)} alt="" className="h-full w-full object-cover" /> : <ArtIcon name="house" size={100} className="text-ink-faint" />}</div>
      <p className="mt-4 text-[17px] font-semibold leading-snug">{place.title}</p>
      {place.city && <p className="mt-0.5 text-[14px] text-ink-muted">{place.city}</p>}
      {place.price > 0 && <p className="mt-1 text-[16px] font-bold">{formatMoney(place.price)}</p>}
      <Link href={listingHref(language, place)} className={cn(quietBtn, 'mt-5 w-full')}>{t('chat.view_listing')}</Link>
    </aside>
  );
}
