'use client';

// Help: the app's questions and answers, and the real ways to reach the team.
import { Loader } from '@/components/brand/Loader';
import { useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronDown, Search } from '@/components/icons';
import { toast } from 'sonner';
import { Art, type ArtName } from '@/components/brand/Art';
import { useAuth } from '@/contexts/AuthContext';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { errorMessage } from '@/lib/stay';
import { SUPPORT_EMAIL, SUPPORT_PHONE, useAvailability } from '@/lib/support';
import { cn } from '@/lib/utils';

type Topic = 'booking' | 'hosting' | 'account' | 'payments';
const FAQS: [string, Topic][] = [
  ['book', 'booking'], ['cancel', 'booking'], ['change_dates', 'booking'], ['contact_host', 'booking'], ['problem', 'booking'], ['list', 'hosting'], ['fees', 'hosting'],
  ['payout', 'hosting'], ['cohost', 'hosting'], ['verify', 'account'], ['language', 'account'], ['delete', 'account'], ['pay_methods', 'payments'], ['refund_time', 'payments'],
];
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function HelpCenter() {
  const { t } = useAppText();
  const { user } = useAuth() as any;
  const router = useRouter();
  const path = usePathname() ?? '/';
  const hours = useAvailability();
  const [q, setQ] = useState('');
  const [topic, setTopic] = useState<Topic | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const topics: { id: Topic; title: string; art: ArtName }[] = [
    { id: 'booking', title: t('support.cat_booking'), art: 'suitcase' }, { id: 'hosting', title: t('support.cat_hosting'), art: 'house' },
    { id: 'account', title: t('support.cat_account'), art: 'idcard' }, { id: 'payments', title: t('support.cat_payments'), art: 'coins' },
  ];
  const items = useMemo(() => {
    const words = plain(q.trim()).split(/\s+/).filter(Boolean);
    return FAQS.map(([id, of]) => ({ id, of, q: t(`help_faq.${id}_q`), a: t(`help_faq.${id}_a`) })).filter((f) => (!topic || f.of === topic) && words.every((w) => plain(`${f.q} ${f.a}`).includes(w)));
  }, [q, topic, t]);

  const chat = async () => {
    const lang = path.split('/')[1] || 'en';
    if (!user) { router.push(`/${lang}/auth/login?redirect=${encodeURIComponent(path)}`); return; }
    setBusy(true);
    try {
      const r: any = await apiClient.request({ method: 'POST', url: '/chat/conversations/support', data: {} });
      const id = r?._id ?? r?.data?._id;
      if (!id) throw new Error();
      router.push(`/${lang}/dashboard/message?conversation=${id}`);
    } catch (e) { toast.error(errorMessage(e, t('support.chat_failed'))); setBusy(false); }
  };
  const ways: { art: ArtName; title: string; sub: string; href?: string; onClick?: () => void }[] = [
    { art: 'chat', title: t('support.live_chat'), sub: hours?.chatOpen === false ? t('support.live_chat_sub_closed') : t('support.hours_chat'), onClick: () => void chat() },
    { art: 'phone', title: t('support.whatsapp_title'), sub: t('support.whatsapp_sub'), href: `https://wa.me/${SUPPORT_PHONE.slice(1)}?text=${encodeURIComponent(t('support.whatsapp_prefill'))}` },
    { art: 'mail', title: t('support.email_title'), sub: SUPPORT_EMAIL, href: `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(t('support.email_subject'))}` },
    { art: 'headset', title: t('support.call_title'), sub: t('support.call_sub'), href: `tel:${SUPPORT_PHONE}` },
  ];

  return (
    <>
      <section className="flex flex-col items-center gap-6 rounded-[28px] bg-surface-alt px-6 py-9 md:flex-row md:justify-between md:px-10">
        <div className="w-full max-w-[560px]">
          <h1 className="text-[28px] font-bold leading-tight tracking-[-0.03em] md:text-[38px]">{t('support.help_hero')}</h1>
          <label className="mt-5 flex h-14 items-center gap-3 rounded-full border border-line bg-white px-5 shadow-soft focus-within:border-ink">
            <Search className="h-5 w-5 shrink-0" />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('support.help_search_placeholder')} aria-label={t('support.help_search_placeholder')} className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink-muted" />
          </label>
        </div>
        <Art name="headset" size={150} priority className="max-md:hidden" />
      </section>

      <div className="mt-6 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {topics.map((x) => (
          <button key={x.id} type="button" aria-pressed={topic === x.id} onClick={() => setTopic(topic === x.id ? null : x.id)} className={cn('rounded-[22px] border p-5 text-left transition-shadow hover:shadow-card', topic === x.id ? 'border-ink ring-1 ring-ink' : 'border-line')}>
            <Art name={x.art} size={48} /><span className="mt-3 block text-[16px] font-semibold leading-5">{x.title}</span>
          </button>
        ))}
      </div>

      <div className="mt-10 grid grid-cols-1 items-start gap-10 lg:grid-cols-[1.5fr_1fr]">
        <section>
          <h2 className="mb-4 text-[21px] font-bold tracking-[-0.02em]">{q.trim() ? t('support.help_results') : topics.find((x) => x.id === topic)?.title ?? t('support.common_questions')}</h2>
          {!items.length ? <p className="rounded-[24px] border border-line p-6 text-[15px] leading-6 text-ink-muted">{t('support.help_no_results')}</p> : (
            <div className="divide-y divide-line rounded-[24px] border border-line">
              {items.map((f) => (
                <div key={f.id}>
                  <button type="button" aria-expanded={open === f.id} onClick={() => setOpen(open === f.id ? null : f.id)} className="flex w-full items-center gap-4 px-5 py-[18px] text-left text-[16px] font-semibold">
                    <span className="flex-1">{f.q}</span><ChevronDown className={cn('h-5 w-5 shrink-0 text-ink-muted transition-transform', open === f.id && 'rotate-180')} />
                  </button>
                  {open === f.id && <p className="whitespace-pre-line px-5 pb-5 text-[15px] leading-6 text-ink-muted">{f.a}</p>}
                </div>
              ))}
            </div>
          )}
        </section>
        <section id="contact" className="scroll-mt-28">
          <h2 className="text-[21px] font-bold tracking-[-0.02em]">{t('support.help_still_need')}</h2>
          <p className="mb-4 mt-1 flex items-center gap-2 text-[14px] text-ink-muted">{hours && <><span className={cn('h-2 w-2 rounded-full', hours.chatOpen ? 'bg-[#008A05]' : 'bg-line-strong')} />{hours.chatOpen ? t('support.status_open') : t('support.status_closed')}</>}</p>
          <div className="divide-y divide-line overflow-hidden rounded-[24px] border border-line">
            {ways.map((w) => {
              const inside = <><Art name={w.art} size={44} /><span className="min-w-0 flex-1"><span className="block text-[16px] font-semibold">{w.title}</span><span className="mt-0.5 block text-[14px] leading-5 text-ink-muted">{w.sub}</span></span>{w.onClick && busy && <Loader className="text-current" />}</>;
              const cls = 'flex w-full items-center gap-4 p-4 text-left transition-colors hover:bg-surface-alt';
              return w.href ? <a key={w.title} href={w.href} target={w.href.startsWith('https') ? '_blank' : undefined} rel="noreferrer" className={cls}>{inside}</a> : <button key={w.title} type="button" disabled={busy} onClick={w.onClick} className={cls}>{inside}</button>;
            })}
          </div>
        </section>
      </div>
    </>
  );
}
