'use client';

// ⚡ next to the message box: a host's saved answers, already filled in for this guest.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Zap } from '@/components/icons';
import { Loader } from '@/components/brand/Loader';
import { Sheet } from '@/components/brand/Sheet';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';

type Reply = { id: string; title: string; text: string };

export function QuickReplies({ guestId, propertyId, className, onPick }: { guestId?: string; propertyId?: string; className: string; onPick: (text: string) => void }) {
  const { t, lang } = useAppText();
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<Reply[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!open) return;
    let on = true;
    setFailed(false);
    apiClient.request({ method: 'GET', url: '/host-messages/quick-replies', params: { ...(guestId && { guestId }), ...(propertyId && { propertyId }) } })
      .then((r: any) => { const l = r?.data ?? r; if (on) setList(Array.isArray(l) ? l : []); })
      .catch(() => { if (on) setFailed(true); });
    return () => { on = false; };
  }, [open, guestId, propertyId]);
  const title = t('host_messages.tab_quick');
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={title} title={title} className={className}><Zap className="h-5 w-5" /></button>
      <Sheet open={open} onClose={() => setOpen(false)} title={title} footer={<Link href={`/${lang}/dashboard/host-tools?tab=messages&kind=quick_reply`} className="text-[15px] font-semibold underline underline-offset-4">{t('host_messages.new')}</Link>}>
        {failed ? <p className="py-6 text-[15px] text-ink-muted">{t('host_messages.load_error')}</p>
          : !list ? <div className="flex justify-center py-10"><Loader /></div>
            : !list.length ? <p className="py-6 text-[15px] text-ink-muted">{t('host_messages.empty_quick')}</p>
              : (
                <ul className="-mx-3">
                  {list.map((r) => <li key={r.id}><button type="button" onClick={() => { onPick(r.text); setOpen(false); }} className="w-full rounded-2xl px-3 py-3 text-left hover:bg-surface-alt"><span className="block text-[16px] font-semibold">{r.title}</span><span className="mt-0.5 line-clamp-2 text-[14px] leading-5 text-ink-muted">{r.text}</span></button></li>)}
                </ul>
              )}
      </Sheet>
    </>
  );
}
