'use client';

// One person's rent for one month: what is due, what is paid, and the button that fits.
import type { ReactNode } from 'react';
import { useAppText } from '@/lib/app-text';
import { dayOf, leftOf, xaf, type RentShare } from '@/lib/leases';
import { cn } from '@/lib/utils';
import { LEASE_TEXT, SHARE_COLOR } from './words';

export function RentRow({ share, title, children }: { share: RentShare; title: string; children?: ReactNode }) {
  const { t, lang, locale } = useAppText();
  const left = leftOf(share);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
      <div className="min-w-[190px] flex-1">
        <p className="text-[16px] font-semibold">{title}</p>
        <p className="mt-0.5 text-[14px] text-ink-muted">{xaf(share.amountDue, locale)} · {share.status === 'paid' && share.paidAt ? t('leases.paid_on', { date: dayOf(share.paidAt, locale) }) : t('leases.due_on', { date: dayOf(share.dueDate, locale) })}</p>
        <p className={cn('mt-0.5 text-[14px] font-semibold', SHARE_COLOR[share.status])}>{t(`leases.share_${share.status}`)}{left > 0 && share.amountPaid > 0 ? ` · ${LEASE_TEXT[lang].left.replace('{x}', xaf(left, locale))}` : ''}</p>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
