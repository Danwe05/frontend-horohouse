'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Ban, Home, MoreHorizontal, Trash2, Video } from '@/components/icons';
import { toast } from 'sonner';
import { Confirm } from '@/components/account/ui';
import { Person } from '@/components/property/listing/parts';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useChatContext } from '@/contexts/ChatContext';
import { useLanguage } from '@/contexts/LanguageContext';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { listingHref } from '@/lib/wishlists';
import { CHAT } from './text';

const round = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-hover hover:bg-line disabled:opacity-40';

export function ChatThreadHeader({ other, online, typing, canCall, onBack, onCall }: { other: any; online: boolean; typing: boolean; canCall: boolean; onBack: () => void; onCall: () => void }) {
  const { t, lang } = useAppText();
  const { language } = useLanguage();
  const C = CHAT[lang];
  const { activeConversation, deleteConversation } = useChatContext();
  const [ask, setAsk] = useState<'block' | 'delete' | null>(null);
  const place = activeConversation?.propertyId;
  const name = other?.name ?? t('chat.user');

  const block = async () => {
    try { await apiClient.request({ method: 'POST', url: `/chat/blocks/${other._id}`, data: {} }); toast.success(C.blocked); setAsk(null); }
    catch (e: any) { toast.error(e?.response?.data?.message ?? C.blockFailed); }
  };
  const remove = async () => {
    try { await deleteConversation(activeConversation!._id); toast.success(t('chat.conv_deleted')); setAsk(null); onBack(); }
    catch { toast.error(t('chat.delete_conv_failed')); }
  };

  return (
    <header className="flex shrink-0 items-center gap-3 border-b border-line bg-white px-4 py-3 md:px-6">
      <button type="button" onClick={onBack} aria-label={t('chat.go_back')} className={`${round} md:hidden`}><ArrowLeft className="h-5 w-5" /></button>
      <Person name={name} photo={other?.profilePicture} size={44} />
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-[17px] font-bold leading-tight">{name}</h2>
        <p className="truncate text-[13px] text-ink-muted">{typing ? t('chat.typing') : online ? C.online : place?.title ?? ''}</p>
      </div>
      <button type="button" onClick={onCall} disabled={!canCall} title={online ? C.call : C.callOff} aria-label={C.call} className={round}><Video className="h-5 w-5" /></button>
      <DropdownMenu>
        <DropdownMenuTrigger aria-label={t('chat.more')} className={round}><MoreHorizontal className="h-5 w-5" /></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="z-[80]">
          {place?._id && <DropdownMenuItem asChild><Link href={listingHref(language, place)}><Home className="mr-2 h-4 w-4" />{t('chat.view_listing')}</Link></DropdownMenuItem>}
          {other?._id && <DropdownMenuItem onClick={() => setAsk('block')}><Ban className="mr-2 h-4 w-4" />{C.block}</DropdownMenuItem>}
          <DropdownMenuItem onClick={() => setAsk('delete')} className="text-destructive"><Trash2 className="mr-2 h-4 w-4" />{t('chat.delete_conv')}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Confirm open={ask === 'block'} onClose={() => setAsk(null)} title={C.blockTitle(name)} body={C.blockBody} yes={C.block} danger onYes={block} />
      <Confirm open={ask === 'delete'} onClose={() => setAsk(null)} title={t('chat.delete_conv_title')} body={t('chat.delete_conv_body')} yes={t('chat.delete')} danger onYes={remove} />
    </header>
  );
}
