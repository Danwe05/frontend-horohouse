'use client';

// How fees work, with a calculator: the app's page (app/legal/fees.tsx).
import { useState } from 'react';
import { Check, ChevronDown } from '@/components/icons';
import { field, Item, List, Page } from '@/components/account/ui';
import { Art } from '@/components/brand/Art';
import { Chips } from '@/components/dashboard/DashPage';
import { OtherPages } from '@/components/info/TextPage';
import { useAppText } from '@/lib/app-text';
import { cn } from '@/lib/utils';

const AMOUNTS = [25_000, 50_000, 100_000, 200_000];

export default function FeesPage() {
  const { t, lang, locale } = useAppText();
  const [amount, setAmount] = useState(100_000);
  const [open, setOpen] = useState<string | null>(null);
  // Bookings are paid in FCFA, whatever currency the site shows prices in
  const money = (n: number) => (lang === 'fr' ? `${n.toLocaleString(locale)} FCFA` : `FCFA ${n.toLocaleString(locale)}`);
  const fee = Math.round(amount * 0.1);
  const h2 = 'text-[22px] font-bold tracking-[-0.02em]';
  const good = [t('legal.fees_feat_free'), t('legal.fees_feat_guest'), t('legal.fees_feat_wallet'), t('legal.fees_feat_auto'), t('legal.fees_feat_refund')];
  const faq = [[t('legal.fees_q_why'), t('legal.fees_a_why')], [t('legal.fees_q_when'), t('legal.fees_a_when')], [t('legal.fees_q_refund'), t('legal.fees_a_refund')], [t('legal.fees_q_withdraw'), t('legal.fees_a_withdraw')]];
  return (
    <Page>
      <h1 className="text-[32px] font-bold leading-tight tracking-[-0.03em] md:text-[42px]">{t('legal.fees_page_title')}</h1>
      <p className="mt-3 max-w-[640px] text-[17px] leading-7 text-ink-muted">{t('legal.fees_page_sub')}</p>

      <div className="mt-9 grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <section className="rounded-[28px] bg-surface-alt p-6 md:p-8">
          <div className="flex items-start justify-between gap-4">
            <div><p className="text-[64px] font-bold leading-none tracking-[-0.04em]">{lang === 'fr' ? '10 %' : '10%'}</p><p className="mt-3 text-[16px] leading-6 text-ink-muted">{t('legal.host_fee_desc2')}</p></div>
            <Art name="coins" size={88} priority />
          </div>
          <ul className="mt-6 space-y-3.5">{good.map((g) => <li key={g} className="flex gap-3 text-[15px] leading-6"><Check className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={2} />{g}</li>)}</ul>
        </section>

        <section className="rounded-[28px] border border-line p-6 md:p-8">
          <h2 className={h2}>{t('legal.calculator_title')}</h2>
          <p className="mb-5 mt-1 text-[15px] text-ink-muted">{t('legal.calculator_desc2')}</p>
          <Chips value={String(amount)} onChange={(v) => setAmount(Number(v))} items={AMOUNTS.map((a) => ({ key: String(a), label: a.toLocaleString(locale) }))} />
          <label className="mt-5 block text-[14px] font-semibold">{t('legal.booking_amount')} (FCFA)
            <input inputMode="numeric" value={amount ? amount.toLocaleString(locale) : ''} onChange={(e) => setAmount(Math.min(99_999_999, Number(e.target.value.replace(/\D/g, '')) || 0))} className={cn(field, 'mt-2 font-normal')} />
          </label>
          <dl className="mt-5 divide-y divide-line text-[16px]">
            <div className="flex justify-between gap-4 py-3.5"><dt className="text-ink-muted">{t('legal.fees_guest_pays')}</dt><dd className="font-semibold">{money(amount)}</dd></div>
            <div className="flex justify-between gap-4 py-3.5"><dt className="text-ink-muted">{t('legal.platform_fee')}</dt><dd className="font-semibold">−{money(fee)}</dd></div>
            <div className="flex items-start justify-between gap-4 pt-4"><dt><span className="font-bold">{t('legal.host_earns')}</span><span className="mt-0.5 block text-[14px] text-ink-muted">{t('legal.fees_net_hint')}</span></dt><dd className="whitespace-nowrap text-[20px] font-bold">{money(amount - fee)}</dd></div>
          </dl>
        </section>
      </div>

      <div className="mt-12 grid grid-cols-1 items-start gap-10 lg:grid-cols-[1fr_1.5fr]">
        <section>
          <h2 className={h2}>{t('legal.fees_methods_title')}</h2>
          <p className="mb-5 mt-1 text-[15px] leading-6 text-ink-muted">{t('legal.fees_methods_sub')}</p>
          <List>{['MTN Mobile Money', 'Orange Money'].map((m) => <Item key={m} art="phone" title={m} sub={t('legal.fees_method_note')} />)}</List>
        </section>
        <section>
          <h2 className={cn(h2, 'mb-5')}>{t('legal.fees_faq')}</h2>
          <div className="divide-y divide-line rounded-[24px] border border-line">
            {faq.map(([q, a]) => (
              <div key={q}>
                <button type="button" aria-expanded={open === q} onClick={() => setOpen(open === q ? null : q)} className="flex w-full items-center gap-4 px-5 py-[18px] text-left text-[16px] font-semibold"><span className="flex-1">{q}</span><ChevronDown className={cn('h-5 w-5 shrink-0 text-ink-muted transition-transform', open === q && 'rotate-180')} /></button>
                {open === q && <p className="px-5 pb-5 text-[15px] leading-6 text-ink-muted">{a}</p>}
              </div>
            ))}
          </div>
        </section>
      </div>
      <div className="mt-10"><OtherPages not="fees" /></div>
    </Page>
  );
}
