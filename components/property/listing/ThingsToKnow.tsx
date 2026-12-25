'use client';

import { useState } from 'react';
import { ChevronRight } from '@/components/icons';
import type { ArtName } from '@/components/brand/Art';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Sheet } from '@/components/brand/Sheet';
import { useAppText } from '@/lib/app-text';
import { useCurrency } from '@/hooks/useCurrency';
import { houseRules, ruleLines, safetyLines, taskLines } from '@/lib/listing-details';
import { policyText } from '@/lib/stay-booking';
import { PlainLines, Section } from './parts';

type Kind = 'cancel' | 'rules' | 'safety';

export default function ThingsToKnow({ property }: { property: any }) {
  const { t } = useAppText();
  const { formatMoney } = useCurrency();
  const [open, setOpen] = useState<Kind | null>(null);
  const [last, setLast] = useState<Kind>('cancel');
  const rules = ruleLines(property, t, formatMoney);
  const safety = safetyLines(property, t);
  const tasks = taskLines(property, t);
  const extra = houseRules(property).extra;
  const cancel = policyText(property, t);
  const refundable = String(property?.cancellationPolicy ?? '') !== 'no_refund';

  const rows: { k: Kind; art: ArtName; title: string; lines: string[] }[] = [
    { k: 'cancel', art: 'calendar', title: t('things_to_know.cancellation'), lines: [cancel] },
    { k: 'rules', art: 'clipboard', title: t('things_to_know.house_rules'), lines: rules.slice(0, 3).map((r) => r.text) },
    { k: 'safety', art: 'shield', title: t('things_to_know.safety'), lines: safety.slice(0, 3).map((r) => r.text) },
  ];
  const group = 'pb-1 pt-6 text-[18px] font-bold text-ink';

  return (
    <Section title={t('things_to_know.title')}>
      <div className="grid grid-cols-1 gap-x-8 md:grid-cols-3">
        {rows.map((r) => (
          <button key={r.k} type="button" onClick={() => { setLast(r.k); setOpen(r.k); }}
            className="group flex items-start gap-4 border-t border-line py-5 text-left first:border-0 md:flex-col md:gap-3 md:rounded-3xl md:border-0 md:bg-surface-alt md:p-6 md:transition-colors md:hover:bg-surface-hover">
            <ArtIcon name={r.art} size={46} />
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-semibold text-ink">{r.title}</span>
              {r.lines.map((l) => <span key={l} className="mt-1 block text-[14px] leading-5 text-ink-muted">{l}</span>)}
            </span>
            <span className="flex items-center gap-1 self-center text-[14px] font-semibold text-ink md:mt-auto md:self-start md:underline md:underline-offset-4">
              <span className="hidden md:inline">{t('property_details.show_more')}</span><ChevronRight className="h-5 w-5 md:h-4 md:w-4" />
            </span>
          </button>
        ))}
      </div>
      <Sheet open={!!open} onClose={() => setOpen(null)} title={rows.find((r) => r.k === last)!.title}>
        {last === 'cancel' && (
          <div className="divide-y divide-line text-[16px] leading-6 text-ink">
            <p className="pb-4 font-semibold">{cancel}</p>
            <p className="py-4">{t('things_to_know.cancel_host')}</p>
            {refundable && <p className="py-4">{t('things_to_know.cancel_fee')}</p>}
          </div>
        )}
        {last === 'rules' && (
          <>
            <p className="text-[15px] leading-6 text-ink-muted">{t('things_to_know.rules_intro')}</p>
            <h3 className={group}>{t('things_to_know.during_stay')}</h3>
            <PlainLines lines={rules} />
            {tasks.length > 0 && <><h3 className={group}>{t('things_to_know.before_leave')}</h3><PlainLines lines={tasks} /></>}
            {extra && <><h3 className={group}>{t('things_to_know.additional')}</h3><p className="whitespace-pre-line pt-2 text-[16px] leading-6 text-ink">{extra}</p></>}
          </>
        )}
        {last === 'safety' && (
          <>
            <p className="mb-2 text-[15px] leading-6 text-ink-muted">{t('things_to_know.safety_intro')}</p>
            <PlainLines lines={safety} />
          </>
        )}
      </Sheet>
    </Section>
  );
}
