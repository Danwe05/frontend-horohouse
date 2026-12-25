'use client';

// The support inbox: conversations with HoroHouse support, and replying as support. Phones show
// the list or one conversation; computers show both.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { Body, Contact, useLoad, useTx } from '@/components/admin/kit';
import { Art } from '@/components/brand/Art';
import { Loader } from '@/components/brand/Loader';
import { Face } from '@/components/dashboard/home/parts';
import { failed } from '@/components/feedback/notify';
import { ArrowUp, ChevronLeft } from '@/components/icons';
import { adminExtra } from '@/lib/adminExtra';
import { sized } from '@/lib/img';
import { cn } from '@/lib/utils';

const senderOf = (m: any) => String(m?.senderId?._id ?? m?.senderId ?? '');
const box = 'rounded-[24px] border border-line bg-white';

export default function AdminSupportPage() {
  const { tx, locale } = useTx();
  const chats = useLoad(async () => (await adminExtra.supportChats(1))?.conversations ?? []);
  const [open, setOpen] = useState<any | null>(null);
  const [msgs, setMsgs] = useState<{ supportId: string; messages: any[] } | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const room = useRef<HTMLDivElement>(null);
  const id: string | undefined = open?._id;
  const now = useRef(id);
  now.current = id;

  const refresh = chats.reload;
  useEffect(() => { const h = setInterval(() => { if (!document.hidden) refresh(); }, 15_000); return () => clearInterval(h); }, [refresh]);
  const read = useCallback((which: string) => adminExtra.supportMessages(which).then((r) => {
    if (now.current === which) setMsgs({ supportId: String(r?.supportId ?? ''), messages: r?.messages ?? [] });
  }).catch(() => undefined), []);
  useEffect(() => {
    if (!id) return;
    setMsgs(null); setText('');
    void read(id);
    const h = setInterval(() => { if (!document.hidden) void read(id); }, 10_000);
    return () => clearInterval(h);
  }, [id, read]);
  useEffect(() => { if (room.current) room.current.scrollTop = room.current.scrollHeight; }, [msgs?.messages.length, id]);

  const send = async () => {
    if (!id || !text.trim() || sending) return;
    setSending(true);
    try { await adminExtra.supportReply(id, text.trim()); setText(''); await read(id); refresh(); } catch (e) { failed(e); } finally { setSending(false); }
  };
  const when = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    return d.toLocaleString(locale, new Date().toDateString() === d.toDateString() ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' });
  };
  // Oldest first, whatever order the server sends
  const ordered = [...(msgs?.messages ?? [])].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  const name = (c: any) => c?.otherUser?.name || tx('Someone', 'Quelqu’un');

  return (
    <AdminShell title={tx('Support', 'Support')} sub={tx('People writing to HoroHouse. Your answers are sent as HoroHouse support.', 'Les personnes qui écrivent à HoroHouse. Vos réponses partent au nom du support HoroHouse.')} area="support">
      <Body of={chats} none={!chats.data?.length} art="headset" empty={tx('No conversation yet', 'Aucune conversation')} height={76}>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
          <ul className={cn(box, 'overflow-y-auto p-2 lg:h-[max(420px,calc(100dvh-280px))]', open && 'max-lg:hidden')}>
            {chats.data?.map((c) => {
              const unread = Number(c.unreadCount) || 0;
              return (
                <li key={c._id}>
                  <button type="button" onClick={() => setOpen(c)} aria-current={id === c._id} className={cn('flex w-full items-center gap-3 rounded-[18px] p-3 text-left transition-colors hover:bg-surface-alt', id === c._id && 'bg-surface-hover')}>
                    <Face name={name(c)} photo={c.otherUser?.profilePicture} size={44} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2"><span className={cn('truncate text-[15px]', unread ? 'font-bold' : 'font-semibold')}>{name(c)}</span><span className="shrink-0 text-[12px] text-ink-muted">{when(c.lastMessage?.createdAt ?? c.updatedAt)}</span></span>
                      <span className={cn('block truncate text-[14px]', unread ? 'font-semibold' : 'text-ink-muted')}>{c.lastMessage?.content || tx('No message yet', 'Pas encore de message')}</span>
                    </span>
                    {unread > 0 && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-ink" />}
                  </button>
                </li>
              );
            })}
          </ul>

          <section className={cn(box, 'flex h-[max(380px,calc(100dvh-350px))] flex-col lg:h-[max(420px,calc(100dvh-280px))] overflow-hidden', !open && 'max-lg:hidden')}>
            {!open ? (
              <div className="flex flex-1 flex-col items-center justify-center p-6 text-center"><Art name="chat" size={96} /><p className="mt-4 text-[16px] font-semibold">{tx('Choose a conversation', 'Choisissez une conversation')}</p></div>
            ) : (
              <>
                <div className="flex items-center gap-3 border-b border-line px-4 py-3">
                  <button type="button" onClick={() => setOpen(null)} aria-label={tx('Back', 'Retour')} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-hover lg:hidden"><ChevronLeft className="h-5 w-5" /></button>
                  <Face name={name(open)} photo={open.otherUser?.profilePicture} size={40} />
                  <div className="min-w-0"><p className="truncate text-[16px] font-bold">{name(open)}</p><p className="truncate text-[13px] text-ink-muted"><Contact of={{ phoneNumber: open.otherUser?.phoneNumber, email: open.otherUser?.email }} /></p></div>
                </div>
                <div ref={room} className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4 sm:p-5">
                  {!msgs ? <div className="flex h-full items-center justify-center"><Loader size="large" /></div> : ordered.map((m) => {
                    const mine = !!msgs.supportId && senderOf(m) === msgs.supportId;
                    const url = m.attachments?.[0]?.url;
                    const photo = m.type === 'image' || /^image/.test(m.attachments?.[0]?.type ?? '');
                    return (
                      <div key={m._id} className={cn('w-fit max-w-[82%] rounded-[20px] px-4 py-2.5', mine ? 'ml-auto rounded-br-md bg-ink text-white' : 'rounded-bl-md bg-surface-hover')}>
                        {url && (photo ? <a href={url} target="_blank" rel="noopener noreferrer"><img src={sized(url, 500)} alt="" className="mb-1 max-h-60 rounded-2xl" /></a> : <a href={url} target="_blank" rel="noopener noreferrer" className="text-[15px] font-semibold underline underline-offset-2">{tx('Open the file', 'Ouvrir le fichier')}</a>)}
                        {m.content && <p className="whitespace-pre-line break-words text-[15px] leading-6">{m.content}</p>}
                        <p className={cn('mt-0.5 text-[12px]', mine ? 'text-white/70' : 'text-ink-muted')}>{when(m.createdAt)}</p>
                      </div>
                    );
                  })}
                </div>
                <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="flex items-end gap-2 border-t border-line p-3">
                  <textarea value={text} rows={1} maxLength={2000} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }}
                    placeholder={tx('Write an answer', 'Écrire une réponse')} aria-label={tx('Write an answer', 'Écrire une réponse')} className="field-sizing-content max-h-36 min-h-12 w-full resize-none rounded-[24px] bg-surface-hover px-5 py-3 text-[16px] leading-6 outline-none placeholder:text-ink-muted" />
                  <button type="submit" disabled={sending || !text.trim()} aria-label={tx('Send', 'Envoyer')} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-colors hover:bg-black disabled:opacity-40">{sending ? <Loader className="text-current" /> : <ArrowUp className="h-5 w-5" />}</button>
                </form>
              </>
            )}
          </section>
        </div>
      </Body>
    </AdminShell>
  );
}
