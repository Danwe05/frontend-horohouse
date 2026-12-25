'use client';

// Messages to guests, as in the app: some leave on their own around each stay, others are saved
// answers a host inserts in a conversation. {guest_name} and the like are filled in per guest.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Plus, Trash2 } from '@/components/icons';
import { toast } from 'sonner';
import { blackBtn, Confirm, Empty, field, quietBtn, Skeleton, Toggle } from '@/components/account/ui';
import { Loader } from '@/components/brand/Loader';
import { Sheet } from '@/components/brand/Sheet';
import { Chips } from '@/components/dashboard/DashPage';
import { Counter, Labeled } from '@/components/listing-form/parts';
import { Select } from '@/components/ui/controls';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { errorMessage } from '@/lib/stay';
import { cn } from '@/lib/utils';

type Kind = 'scheduled' | 'quick_reply';
type Trigger = 'booking_confirmed' | 'before_checkin' | 'checkin_day' | 'before_checkout' | 'after_checkout';
type Draft = { _id?: string; kind: Kind; title: string; body: string; trigger?: Trigger; daysOffset: number; sendTime: string; propertyIds: string[]; isActive: boolean };
type Saved = Draft & { _id: string };

const TIMES = ['07:00', '08:00', '09:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00'];
const TOKENS = ['guest_name', 'host_name', 'listing', 'check_in_date', 'check_out_date', 'check_in_time', 'check_out_time', 'nights', 'guests', 'address', 'wifi_name', 'wifi_password'];
const TRIGGERS: [Trigger, string][] = [['booking_confirmed', 'confirmed'], ['before_checkin', 'before_checkin'], ['checkin_day', 'checkin_day'], ['before_checkout', 'before_checkout'], ['after_checkout', 'after_checkout']];
// The app's ready-made ones, in its words: text key, then when they leave
const STARTERS: [string, Trigger | null, number, string][] = [
  ['welcome', 'booking_confirmed', 0, '10:00'], ['checkin', 'before_checkin', 1, '10:00'], ['checkout', 'before_checkout', 0, '08:00'],
  ['review', 'after_checkout', 1, '12:00'], ['wifi', null, 0, '10:00'], ['directions', null, 0, '10:00'],
];
const URL = '/host-messages/templates';
const send = async (method: string, url: string, data?: unknown): Promise<any> => {
  const r: any = await apiClient.request({ method, url, ...(data ? { data } : {}) });
  return r?.data ?? r;
};
/** Only what the API accepts: a saved message also carries its owner and dates */
const clean = (d: Draft) => ({
  kind: d.kind, title: d.title.trim(), body: d.body.trim(), isActive: d.isActive,
  ...(d.kind === 'scheduled' && { trigger: d.trigger, daysOffset: d.daysOffset, sendTime: d.sendTime, propertyIds: d.propertyIds }),
});

export function GuestMessages({ listings }: { listings: { _id: string; title?: string; listingType?: string }[] }) {
  const { t, lang } = useAppText();
  const params = useSearchParams();
  const [tab, setTab] = useState<Kind>(params?.get('kind') === 'quick_reply' ? 'quick_reply' : 'scheduled');
  const [items, setItems] = useState<Saved[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [removing, setRemoving] = useState<Saved | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const homes = listings.filter((l) => l.listingType === 'short_term');

  const load = useCallback(async () => {
    setFailed(false);
    try { const r = await send('GET', URL); setItems(Array.isArray(r) ? r : []); } catch { setFailed(true); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const when = (m: Draft) => {
    const n = m.daysOffset ?? 0; const time = m.sendTime;
    if (m.trigger === 'before_checkin') return t('host_messages.when_before_checkin', { count: Math.max(1, n), time });
    if (m.trigger === 'checkin_day') return t('host_messages.when_checkin_day', { time });
    if (m.trigger === 'before_checkout') return n ? t('host_messages.when_before_checkout', { count: n, time }) : t('host_messages.when_checkout_day', { time });
    if (m.trigger === 'after_checkout') return n ? t('host_messages.when_after_checkout', { count: n, time }) : t('host_messages.when_after_checkout_same', { time });
    return t('host_messages.when_confirmed');
  };
  const fail = (e: any) => toast.error(errorMessage(e, t('host_messages.save_error')));
  const write = () => setDraft({ kind: tab, title: '', body: '', daysOffset: 1, sendTime: '10:00', propertyIds: [], isActive: true, ...(tab === 'scheduled' && { trigger: 'before_checkin' as const }) });

  const addStarters = async () => {
    setSeeding(true);
    let made = 0;
    try {
      for (const [k, trigger, daysOffset, sendTime] of STARTERS) {
        try {
          await send('POST', URL, clean({ kind: trigger ? 'scheduled' : 'quick_reply', title: t(`host_messages.starter_${k}_title`), body: t(`host_messages.starter_${k}_body`), trigger: trigger ?? undefined, daysOffset, sendTime, propertyIds: [], isActive: true }));
          made++;
        } catch (e: any) {
          // As many as the plan allows: the rest are left out. With none at all, say why.
          if (e?.response?.data?.code !== 'PLAN_LIMIT' || !made) throw e;
        }
      }
      toast.success(t('host_messages.starters_added'), { description: t('host_messages.starters_added_sub') });
    } catch (e) { fail(e); } finally { setSeeding(false); void load(); }
  };
  const flip = async (m: Saved, isActive: boolean) => {
    setItems((l) => l && l.map((x) => (x._id === m._id ? { ...x, isActive } : x)));
    try { await send('PATCH', `${URL}/${m._id}`, { isActive }); } catch (e) { fail(e); void load(); }
  };
  const save = async () => {
    if (!draft || busy) return;
    if (!draft.title.trim() || !draft.body.trim()) { toast.error(t('host_messages.fill_in')); return; }
    setBusy(true);
    try {
      await send(draft._id ? 'PATCH' : 'POST', draft._id ? `${URL}/${draft._id}` : URL, clean(draft));
      setDraft(null);
      toast.success(lang === 'fr' ? 'Enregistré' : 'Saved');
      await load();
    } catch (e) { fail(e); } finally { setBusy(false); }
  };
  const insert = (token: string) => {
    const a = area.current; const word = `{${token}}`;
    setDraft((d) => {
      if (!d) return d;
      const at = a ? a.selectionStart : d.body.length; const end = a ? a.selectionEnd : at;
      return { ...d, body: `${d.body.slice(0, at)}${at && !/\s$/.test(d.body.slice(0, at)) ? ' ' : ''}${word}${d.body.slice(end)}`.slice(0, 2000) };
    });
    a?.focus();
  };

  const shown = (items ?? []).filter((m) => m.kind === tab);
  const pickTrigger = (trigger: Trigger) => setDraft((d) => d && ({ ...d, trigger, daysOffset: trigger === 'before_checkin' ? Math.max(1, d.daysOffset) : trigger === 'checkin_day' || trigger === 'booking_confirmed' ? 0 : d.daysOffset }));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Chips value={tab} onChange={setTab} items={[{ key: 'scheduled', label: t('host_messages.tab_scheduled') }, { key: 'quick_reply', label: t('host_messages.tab_quick') }]} />
        {shown.length > 0 && <button type="button" onClick={write} className={blackBtn}><Plus className="h-4 w-4" />{t('host_messages.new')}</button>}
      </div>
      <p className="mt-5 max-w-[640px] text-[15px] leading-6 text-ink-muted">{tab === 'scheduled' ? t('host_messages.intro_scheduled') : t('host_messages.intro_quick')}</p>

      <div className="mt-6">
        {failed ? <Empty art="chat" title={t('host_messages.load_error')} action={t('common.retry')} onClick={() => void load()} />
          : !items ? <Skeleton rows={3} height={96} />
            : !shown.length ? (
              <div>
                <Empty art={tab === 'scheduled' ? 'clock' : 'bolt'} title={tab === 'scheduled' ? t('host_messages.empty_scheduled') : t('host_messages.empty_quick')} action={t('host_messages.write_own')} onClick={write} />
                {!items.length && <div className="mt-3 text-center"><button type="button" onClick={() => void addStarters()} disabled={seeding} className={quietBtn}>{seeding && <Loader className="text-current" />}{t('host_messages.add_starters')}</button></div>}
              </div>
            ) : (
              <ul className="divide-y divide-line border-y border-line">
                {shown.map((m) => (
                  <li key={m._id} className="flex items-center gap-4 py-5">
                    <button type="button" onClick={() => setDraft({ ...m, propertyIds: (m.propertyIds ?? []).map(String) })} className="min-w-0 flex-1 text-left">
                      <span className="block text-[16px] font-semibold">{m.title}</span>
                      {m.kind === 'scheduled' && <span className="mt-0.5 block text-[14px] text-ink">{when(m)}{m.propertyIds?.length ? ` · ${t('host_messages.n_listings', { count: m.propertyIds.length })}` : ''}</span>}
                      <span className="mt-1 line-clamp-2 text-[14px] leading-5 text-ink-muted">{m.body}</span>
                    </button>
                    {m.kind === 'scheduled' && <Toggle on={m.isActive} onChange={(v) => void flip(m, v)} label={m.title} />}
                  </li>
                ))}
              </ul>
            )}
      </div>

      <Sheet
        open={!!draft} onClose={() => setDraft(null)} wide title={draft?.kind === 'quick_reply' ? t('host_messages.quick_one') : t('host_messages.scheduled_one')}
        footer={(
          <div className="flex items-center justify-between gap-3">
            {draft?._id ? <button type="button" onClick={() => { setRemoving(draft as Saved); setDraft(null); }} className="inline-flex items-center gap-2 text-[15px] font-semibold text-destructive"><Trash2 className="h-[18px] w-[18px]" />{t('host_messages.delete')}</button> : <span />}
            <button type="button" onClick={() => void save()} disabled={busy} className={blackBtn}>{busy && <Loader className="text-current" />}{t('host_messages.save')}</button>
          </div>
        )}
      >
        {draft && (
          <div className="space-y-6">
            <Labeled label={t('host_messages.name')}><input value={draft.title} maxLength={60} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder={t('host_messages.name_placeholder')} className={field} /></Labeled>
            <div>
              <Labeled label={t('host_messages.message')}><textarea ref={area} value={draft.body} maxLength={2000} rows={6} onChange={(e) => setDraft({ ...draft, body: e.target.value })} placeholder={t('host_messages.message_placeholder')} className={cn(field, 'h-auto resize-y py-3 leading-6')} /></Labeled>
              <p className="mt-3 text-[14px] text-ink-muted">{t('host_messages.tokens_hint')}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {TOKENS.map((k) => <button key={k} type="button" onClick={() => insert(k)} className="h-9 rounded-full bg-surface-hover px-3.5 text-[13px] font-semibold hover:bg-line">{t(`host_messages.token_${k}`)}</button>)}
              </div>
            </div>
            {draft.kind === 'scheduled' && (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Labeled label={t('host_messages.when')}>
                    <Select value={draft.trigger} onChange={(e) => pickTrigger(e.target.value as Trigger)} className={field}>
                      {TRIGGERS.map(([k, w]) => <option key={k} value={k}>{t(`host_messages.trigger_${w}`)}</option>)}
                    </Select>
                  </Labeled>
                  {draft.trigger !== 'booking_confirmed' && (
                    <Labeled label={t('host_messages.time')}>
                      <Select value={draft.sendTime} onChange={(e) => setDraft({ ...draft, sendTime: e.target.value })} className={field}>
                        {[...new Set([...TIMES, draft.sendTime])].sort().map((x) => <option key={x} value={x}>{x}</option>)}
                      </Select>
                    </Labeled>
                  )}
                </div>
                {(draft.trigger === 'before_checkin' || draft.trigger === 'before_checkout' || draft.trigger === 'after_checkout') && (
                  <Counter label={draft.trigger === 'after_checkout' ? t('host_messages.days_after') : t('host_messages.days_before')} value={draft.daysOffset} min={draft.trigger === 'before_checkin' ? 1 : 0} max={14} onChange={(n) => setDraft({ ...draft, daysOffset: n })} />
                )}
                <p className="rounded-2xl bg-surface-alt px-4 py-3 text-[14px] font-semibold">{when(draft)}</p>
                {homes.length > 1 && (
                  <div>
                    <p className="text-[15px] font-semibold">{t('host_messages.listings')}</p>
                    <p className="text-[14px] text-ink-muted">{t('host_messages.listings_sub')}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {homes.map((l) => {
                        const id = String(l._id); const on = draft.propertyIds.includes(id);
                        return <button key={id} type="button" aria-pressed={on} onClick={() => setDraft({ ...draft, propertyIds: on ? draft.propertyIds.filter((x) => x !== id) : [...draft.propertyIds, id] })} className={cn('h-10 max-w-[260px] truncate rounded-full px-4 text-[14px] font-semibold', on ? 'bg-ink text-white' : 'bg-surface-hover hover:bg-line')}>{l.title}</button>;
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </Sheet>
      <Confirm
        open={!!removing} onClose={() => setRemoving(null)} title={t('host_messages.delete_title')} body={removing?.title ?? ''} yes={t('host_messages.delete')} no={t('common.cancel')} danger
        onYes={async () => { const m = removing; if (!m) return; try { await send('DELETE', `${URL}/${m._id}`); setItems((l) => l && l.filter((x) => x._id !== m._id)); } catch (e) { fail(e); } setRemoving(null); }}
      />
    </div>
  );
}
