'use client';

// Messages: list at the left and conversation at the right; on phones one, then the other.
import { useContext, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { isEarner } from '@/components/account/me';
import { LoginFirst, Skeleton, useSignedIn } from '@/components/account/ui';
import { ChatThread } from '@/components/chat/ChatThread';
import { MessagesList } from '@/components/chat/MessagesList';
import Navbar from '@/components/layout/Navbar';
import { ChatContext } from '@/contexts/ChatContext';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { cn } from '@/lib/utils';

export default function MessagesPage() {
  const { t } = useAppText();
  const { ready, user } = useSignedIn();
  const chat = useContext(ChatContext);
  const wanted = useSearchParams().get('conversation');
  const [open, setOpen] = useState(false);
  const me = String(user?.id ?? user?._id ?? '');
  const choose = chat?.setActiveConversation;

  // ?conversation=<id>: from a reservation or a notification
  useEffect(() => {
    if (!wanted || !me || !choose) return;
    let on = true;
    apiClient.getConversation(wanted).then((r: any) => { const c = r?.conversation ?? r; if (on && c?._id) { choose(c); setOpen(true); } }).catch(() => undefined);
    return () => { on = false; };
  }, [wanted, me, choose]);
  // Gone from this page: new messages are announced again
  useEffect(() => () => choose?.(null), [choose]);

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-white text-ink">
      <Navbar showOnlyWhenAuthenticated />
      <main className="min-h-0 flex-1 pt-[80px]">
        {ready && !user ? <LoginFirst art="chat" title={t('messages.login_title')} sub={t('messages.login_body')} />
          : !ready || !chat ? <div className="mx-auto max-w-[1120px] p-6"><Skeleton rows={5} height={76} /></div>
            : (
              <div className="flex h-full">
                <div className="h-full w-full shrink-0 border-r border-line md:w-[340px] lg:w-[380px]"><MessagesList me={me} onOpen={() => setOpen(true)} /></div>
                <div className={cn('min-w-0 flex-1 bg-white max-md:fixed max-md:inset-0 max-md:z-[70]', !open && 'max-md:hidden')}><ChatThread me={me} isHost={isEarner(user?.role)} onBack={() => { setOpen(false); choose?.(null); }} /></div>
              </div>
            )}
      </main>
    </div>
  );
}
