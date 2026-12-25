'use client';

// Event halls: at a glance, events welcome, what's included, prices and rules (the app's HallDetails).
import { Info, Moon, Sun, CalendarDays } from '@/components/icons';
import { useCurrency } from '@/hooks/useCurrency';
import { useAppText, type AppText } from '@/lib/app-text';
import { HALL_SLOTS, eventName } from '@/lib/halls';
import { HALL_EQUIPMENT_ICONS, HALL_EVENT_ICONS, HALL_RULE_ICONS, type Line } from '@/lib/listing-details';
import { Feature, LineList, Section } from './parts';

const num = (v: unknown) => Number(v) || 0;

export function hallSpecs(h: any, t: AppText): string {
  return [
    num(h?.seated) ? t('hall_wizard.capacity_line', { n: num(h.seated) }) : '',
    h?.kind ? t(`hall_wizard.kind_${h.kind}`) : '',
    num(h?.area) ? `${num(h.area)} m²` : '',
  ].filter(Boolean).join(' · ');
}

export function HallHighlights({ hall: h }: { hall: any }) {
  const { t } = useAppText();
  const { formatMoney } = useCurrency();
  const more = [num(h.standing) && t('hall_page.standing', { n: num(h.standing) }), num(h.chairs) && t('hall_page.chairs', { n: num(h.chairs) }), num(h.tables) && t('hall_page.tables', { n: num(h.tables) })].filter(Boolean).join(' · ');
  return (
    <>
      {num(h.seated) > 0 && <Feature art="people" title={t('hall_wizard.capacity_line', { n: num(h.seated) })} sub={more || undefined} />}
      {h.setting && <Feature art={h.setting === 'outdoor' ? 'palm' : 'house'} title={t(`hall_wizard.setting_${h.setting}`)} sub={num(h.parkingSpots) ? t('hall_page.parking', { n: num(h.parkingSpots) }) : undefined} />}
      {num(h.caution) > 0 && <Feature art="shield" title={t('hall_page.caution', { amount: formatMoney(num(h.caution)) })} sub={t('hall_wizard.caution_sub')} />}
    </>
  );
}

export default function HallSections({ hall: h }: { hall: any }) {
  const { t, lang } = useAppText();
  const { formatMoney } = useCurrency();
  const events: Line[] = Object.keys(HALL_EVENT_ICONS).filter((e) => h.eventTypes?.includes(e))
    .map((e) => ({ icon: HALL_EVENT_ICONS[e], text: e === 'other' && String(h.otherEvents ?? '').trim() ? String(h.otherEvents).trim() : eventName(e, lang) }));
  const equipment: Line[] = Object.keys(HALL_EQUIPMENT_ICONS).filter((e) => h.equipment?.includes(e)).map((e) => ({ icon: HALL_EQUIPMENT_ICONS[e], text: t(`hall_wizard.eq_${e}`) }));
  const slots = HALL_SLOTS.filter((s) => h.slots?.[s]?.enabled && num(h.slots[s].price) > 0);
  const allowed = (v: unknown, icon: Line['icon'], key: string): Line => (v === false ? { icon, off: true, text: t('hall_page.not_allowed', { what: t(key) }) } : { icon, text: t(key) });
  const rules: Line[] = [
    allowed(h.musicAllowed, HALL_RULE_ICONS.music, 'hall_wizard.music'),
    allowed(h.alcoholAllowed, HALL_RULE_ICONS.alcohol, 'hall_wizard.alcohol'),
    allowed(h.outsideCateringAllowed, HALL_RULE_ICONS.catering, 'hall_wizard.catering'),
    ...(h.endTime ? [{ icon: HALL_RULE_ICONS.end, text: t('hall_page.end_time', { time: h.endTime }) }] : []),
    ...(num(h.setupHours) ? [{ icon: HALL_RULE_ICONS.setup, text: t('hall_page.setup', { n: num(h.setupHours) }) }] : []),
    ...(num(h.minNoticeDays) ? [{ icon: HALL_RULE_ICONS.notice, text: t('hall_page.notice', { n: num(h.minNoticeDays) }) }] : []),
  ];
  return (
    <>
      {events.length > 0 && <Section title={t('hall_page.events')}><LineList lines={events} title={t('hall_page.events')} more={t('hall_page.show_all_events', { count: events.length })} /></Section>}
      {equipment.length > 0 && <Section title={t('hall_wizard.equipment_title')}><LineList lines={equipment} title={t('hall_wizard.equipment_title')} more={t('hall_page.show_all_equipment', { count: equipment.length })} /></Section>}
      {slots.length > 0 && (
        <Section title={t('hall_page.prices_title')}>
          <div className="space-y-2.5">
            {slots.map((s) => {
              const Icon = s === 'evening' ? Moon : s === 'day' ? Sun : CalendarDays;
              return (
                <div key={s} className="flex items-center gap-4 rounded-[20px] bg-surface-alt px-5 py-4">
                  <Icon className="h-6 w-6 text-ink" strokeWidth={1.6} aria-hidden />
                  <div className="flex-1">
                    <p className="text-[16px] font-semibold text-ink">{t(`hall_wizard.slot_${s}`)}</p>
                    <p className="text-[14px] text-ink-muted">{t(`hall_wizard.slot_${s}_sub`, { start: h.slots[s].start, end: h.slots[s].end })}</p>
                  </div>
                  <p className="text-[16px] font-bold text-ink">{formatMoney(h.slots[s].price)}</p>
                </div>
              );
            })}
          </div>
          {num(h.weekendExtraPercent) > 0 && <p className="mt-3 flex items-center gap-2 text-[14px] text-ink-muted"><Info className="h-4 w-4" />{t('hall_page.weekend', { n: num(h.weekendExtraPercent) })}</p>}
          {!!h.extras?.length && (
            <div className="mt-6">
              <h3 className="mb-3 text-[17px] font-bold text-ink">{t('hall_wizard.extras')}</h3>
              <div className="divide-y divide-line rounded-[20px] border border-line px-5">
                {h.extras.map((e: any, i: number) => <p key={i} className="flex justify-between gap-4 py-3.5 text-[15px] text-ink"><span>{e.name}</span><span className="font-semibold">+ {formatMoney(e.price)}</span></p>)}
              </div>
            </div>
          )}
        </Section>
      )}
      <Section title={t('hall_page.rules_title')}><LineList lines={rules} title={t('hall_page.rules_title')} more={t('hall_page.show_all_rules', { count: rules.length })} /></Section>
    </>
  );
}
