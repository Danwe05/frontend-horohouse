'use client';

// Prices, stay rules and links with other calendars: the app's settings sheet.
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Copy, Link2, Minus, Plus, RefreshCw, Trash2 } from '@/components/icons';
import { blackBtn, field, quietBtn } from '@/components/account/ui';
import { Loader } from '@/components/brand/Loader';
import { Sheet } from '@/components/brand/Sheet';
import { confirmAction } from '@/components/feedback/confirm';
import { done, failed, warn } from '@/components/feedback/notify';
import { useCurrency } from '@/hooks/useCurrency';
import { useAppText } from '@/lib/app-text';
import { calendarApi, type CalendarSettings as Settings, type PriceHint } from '@/lib/host-calendar';
import { cn } from '@/lib/utils';

type Tab = 'pricing' | 'rules' | 'sync';
const digits = (s: string) => s.replace(/\D/g, '').slice(0, 9);
const COPY = { en: 'Copy the link', fr: 'Copier le lien' };

export function MoneyField({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="block text-[14px] font-semibold">{label}
      <span className="mt-1.5 flex h-[52px] items-center gap-2 rounded-2xl border border-field bg-white px-4 focus-within:border-ink focus-within:ring-1 focus-within:ring-ink">
        <input inputMode="numeric" value={value ? Number(value).toLocaleString('fr-FR') : ''} onChange={(e) => onChange(digits(e.target.value))} placeholder={placeholder} className="h-full min-w-0 flex-1 bg-transparent text-[16px] font-normal outline-none placeholder:text-ink-faint" />
        <span className="font-normal text-ink-muted">FCFA</span>
      </span>
    </label>
  );
}

export function CalendarSettings({ open, onClose, listingId, settings, onChanged }: { open: boolean; onClose: () => void; listingId: string; settings: Settings; onChanged: () => Promise<unknown> }) {
  const { t, lang, locale } = useAppText();
  const { formatMoney } = useCurrency();
  const c = (k: string, v?: Record<string, string | number>) => t(`host_calendar.${k}`, v);
  const [tab, setTab] = useState<Tab>('pricing');
  const [base, setBase] = useState('');
  const [weekend, setWeekend] = useState('');
  const [min, setMin] = useState(1);
  const [max, setMax] = useState(0);
  const [notice, setNotice] = useState(0);
  const [ahead, setAhead] = useState<number | null>(12);
  const [hint, setHint] = useState<PriceHint | null>(null);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState('');

  // Filled when it opens, so a refresh behind it never wipes what is being typed
  useEffect(() => {
    if (!open) return;
    setBase(settings.basePrice ? String(settings.basePrice) : ''); setWeekend(settings.weekendPrice ? String(settings.weekendPrice) : '');
    setMin(settings.minNights); setMax(settings.maxNights ?? 0); setNotice(settings.noticeDays); setAhead(settings.windowMonths);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    let on = true;
    setHint(null);
    calendarApi.hint(listingId).then((h) => { if (on) setHint(h); }).catch(() => undefined);
    return () => { on = false; };
  }, [open, listingId]);

  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    try { await fn(); } catch (e) { failed(e); } finally { setBusy(''); }
  };
  const save = () => {
    if (max > 0 && max < min) { warn('Maximum stay can’t be shorter than the minimum.', 'Le séjour maximal ne peut pas être inférieur au minimum.'); return; }
    void run('save', async () => {
      await calendarApi.save(listingId, { basePrice: Number(base) || 0, weekendPrice: Number(weekend) || null, minNights: min, maxNights: max > 0 ? max : null, noticeDays: notice, windowMonths: ahead });
      done('Settings saved', 'Réglages enregistrés');
      onClose();
      await onChanged();
    });
  };
  const add = () => {
    if (!/^(https|webcals?):\/\//i.test(url.trim())) { warn('Paste the calendar link starting with https://', 'Collez le lien du calendrier commençant par https://'); return; }
    void run('add', async () => {
      const r = await calendarApi.addCalendar(listingId, name.trim() || c('sync_default_name'), url.trim());
      setName(''); setUrl('');
      if (r?.lastSyncError) warn(`Calendar added, but not imported: ${r.lastSyncError}`, `Calendrier ajouté, mais non importé : ${r.lastSyncError}`);
      else done('Calendar added', 'Calendrier ajouté');
      await onChanged();
    });
  };
  const sync = (id: string) => run(`sync${id}`, async () => {
    const r = await calendarApi.syncCalendar(listingId, id);
    if (r?.lastSyncError) warn(`Could not import this calendar: ${r.lastSyncError}`, `Import impossible : ${r.lastSyncError}`); else done('Calendar up to date', 'Calendrier à jour');
    await onChanged();
  });
  const remove = async (id: string) => {
    if (!(await confirmAction({ title: c('sync_remove_title'), body: c('sync_remove_msg'), yes: c('remove'), danger: true }))) return;
    await run(`rm${id}`, async () => { await calendarApi.removeCalendar(listingId, id); done('Calendar removed', 'Calendrier supprimé'); await onChanged(); });
  };
  const copy = async () => { try { await navigator.clipboard.writeText(settings.exportUrl ?? ''); done('Link copied', 'Lien copié'); } catch (e) { failed(e); } };

  const NOTICE = [[0, 'notice_same_day'], [1, 'notice_1'], [2, 'notice_2'], [3, 'notice_3'], [7, 'notice_7']] as [number, string][];
  const AHEAD = [[3, 'window_3'], [6, 'window_6'], [12, 'window_12'], [null, 'window_any']] as [number | null, string][];

  return (
    <Sheet open={open} onClose={() => { if (!busy) onClose(); }} title={c('settings')} footer={tab === 'sync' ? undefined : <button type="button" disabled={!!busy || !Number(base)} onClick={save} className={cn(blackBtn, 'w-full')}>{busy === 'save' && <Loader className="text-white" />}{c('save')}</button>}>
      <div className="mb-6 flex rounded-full bg-surface-hover p-1" role="tablist">
        {(['pricing', 'rules', 'sync'] as Tab[]).map((k) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn('h-10 flex-1 rounded-full text-[14px] font-semibold', tab === k ? 'bg-white shadow-soft' : 'text-ink-muted hover:text-ink')}>{c(`tab_${k}`)}</button>)}
      </div>

      {tab === 'pricing' && (
        <div className="space-y-4">
          {hint?.available && (
            <div className="rounded-[20px] bg-surface-alt p-5 text-[14px] leading-5">
              <p className="text-[16px] font-bold">{c('suggest_title', { price: formatMoney(hint.suggestedPrice) })}</p>
              <p className="mt-1 text-ink-muted">{c(hint.scope === 'similar' ? 'suggest_similar' : 'suggest_city', { count: hint.comparableCount, city: hint.city, low: formatMoney(hint.low), high: formatMoney(hint.high) })}</p>
              {!!hint.suggestedWeekendPrice && <p className="mt-1 text-ink-muted">{c('suggest_weekend', { price: formatMoney(hint.suggestedWeekendPrice) })}</p>}
              <button type="button" onClick={() => { setBase(String(hint.suggestedPrice)); if (hint.suggestedWeekendPrice) setWeekend(String(hint.suggestedWeekendPrice)); }} className="mt-2 font-semibold underline underline-offset-2">{c('suggest_use')}</button>
            </div>
          )}
          {hint && !hint.available && hint.reason === 'plan' && (
            <Link href="/dashboard/subscriptions" className="block rounded-[20px] bg-surface-alt p-5 text-[14px] leading-5 hover:bg-surface-hover">
              <span className="block text-[16px] font-bold">{c('suggest_locked_title')}</span><span className="mt-1 block text-ink-muted">{hint.limit ? c('suggest_locked_count', { n: hint.limit }) : c('suggest_locked_body')}</span><span className="mt-2 block font-semibold underline underline-offset-2">{c('suggest_locked_link')}</span>
            </Link>
          )}
          {hint && !hint.available && hint.reason === 'not_enough_data' && <p className="text-[14px] text-ink-muted">{c('suggest_no_data')}</p>}
          <MoneyField label={c('base_price')} value={base} onChange={setBase} placeholder="0" />
          <MoneyField label={c('weekend_price')} value={weekend} onChange={setWeekend} placeholder={c('same_as_base')} />
          <p className="text-[14px] leading-5 text-ink-muted">{c('price_helper')}</p>
        </div>
      )}

      {tab === 'rules' && (
        <div>
          <Stepper label={c('min_stay')} value={min} min={1} max={30} onChange={setMin} text={c('nights_count', { count: min })} />
          <Stepper label={c('max_stay')} value={max} min={0} max={365} onChange={setMax} text={max ? c('nights_count', { count: max }) : c('no_limit')} />
          <Choices title={c('advance_notice')}>{NOTICE.map(([v, k]) => <Choice key={k} on={notice === v} onClick={() => setNotice(v)}>{c(k)}</Choice>)}</Choices>
          <Choices title={c('booking_window')}>{AHEAD.map(([v, k]) => <Choice key={k} on={ahead === v} onClick={() => setAhead(v)}>{c(k)}</Choice>)}</Choices>
        </div>
      )}

      {tab === 'sync' && (
        <div>
          <h3 className="text-[17px] font-bold">{c('export_title')}</h3>
          <p className="mt-1 text-[14px] leading-5 text-ink-muted">{c('export_helper')}</p>
          {settings.exportUrl ? (
            <button type="button" onClick={() => void copy()} aria-label={COPY[lang]} className="mt-3 flex w-full items-center gap-3 rounded-2xl bg-surface-hover px-4 py-3.5 text-left text-[14px] hover:bg-line"><span className="min-w-0 flex-1 truncate">{settings.exportUrl}</span><Copy className="h-[18px] w-[18px] shrink-0" /></button>
          ) : <p className="mt-3 text-[14px] font-semibold">{c('export_unavailable')}</p>}

          <h3 className="mt-8 text-[17px] font-bold">{c('import_title')}</h3>
          <p className="mt-1 text-[14px] leading-5 text-ink-muted">{c('import_helper_hourly')}</p>
          {settings.externalCalendars.length > 0 && (
            <ul className="mt-3 divide-y divide-line">
              {settings.externalCalendars.map((x) => (
                <li key={x.id} className="flex items-center gap-3 py-3">
                  <Link2 className="h-5 w-5 shrink-0" />
                  <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold">{x.name}</span><span className={cn('block text-[13px] leading-5', x.lastSyncError ? 'text-[#B25E02]' : 'text-ink-muted')}>{x.lastSyncError ? c('sync_error', { error: x.lastSyncError }) : x.lastSyncedAt ? c('sync_ok', { count: x.lastSyncedCount ?? 0, when: new Date(x.lastSyncedAt).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }) : c('sync_never')}</span></span>
                  <button type="button" disabled={!!busy} onClick={() => void sync(x.id)} aria-label={`${c('sync_now')} : ${x.name}`} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-surface-hover">{busy === `sync${x.id}` ? <Loader className="text-current" /> : <RefreshCw className="h-[18px] w-[18px]" />}</button>
                  <button type="button" disabled={!!busy} onClick={() => void remove(x.id)} aria-label={`${c('remove')} : ${x.name}`} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-surface-hover">{busy === `rm${x.id}` ? <Loader className="text-current" /> : <Trash2 className="h-[18px] w-[18px]" />}</button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 space-y-3">
            <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder={c('sync_name')} aria-label={c('sync_name')} className={field} />
            <input value={url} type="url" onChange={(e) => setUrl(e.target.value)} placeholder={c('sync_url')} aria-label={c('sync_url')} className={field} />
            <button type="button" disabled={!!busy || !url.trim()} onClick={add} className={cn(quietBtn, 'w-full')}>{busy === 'add' && <Loader className="text-current" />}{c('sync_add')}</button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

function Stepper({ label, value, min, max, onChange, text }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void; text: string }) {
  const btn = 'flex h-10 w-10 items-center justify-center rounded-full bg-surface-hover hover:bg-line disabled:opacity-30';
  return (
    <div className="flex items-center gap-3 border-b border-line py-4 first:pt-0">
      <span className="flex-1 text-[16px] font-semibold">{label}</span>
      <button type="button" disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={`${label} −1`} className={btn}><Minus className="h-4 w-4" /></button>
      <span className="min-w-[92px] text-center text-[15px]" aria-live="polite">{text}</span>
      <button type="button" disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={`${label} +1`} className={btn}><Plus className="h-4 w-4" /></button>
    </div>
  );
}
function Choices({ title, children }: { title: string; children: ReactNode }) {
  return <div className="mt-6"><h3 className="mb-3 text-[16px] font-semibold">{title}</h3><div className="flex flex-wrap gap-2">{children}</div></div>;
}
function Choice({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" aria-pressed={on} onClick={onClick} className={cn('h-10 rounded-full px-4 text-[14px] font-semibold', on ? 'bg-ink text-white' : 'bg-surface-hover hover:bg-line')}>{children}</button>;
}
