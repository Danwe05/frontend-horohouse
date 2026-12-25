'use client';

// The people an agent or a landlord is helping find a home, like the app's Leads.
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Flag, Plus, Search } from '@/components/icons';
import { blackBtn, Empty, LoginFirst, Skeleton, useSignedIn } from '@/components/account/ui';
import { Chips, DashPage } from '@/components/dashboard/DashPage';
import { Face } from '@/components/dashboard/home/parts';
import { warn } from '@/components/feedback/notify';
import { LeadForm } from '@/components/leads/LeadForm';
import { LeadSheet } from '@/components/leads/LeadSheet';
import { LEAD_COLOR, LEAD_STATUSES, LEAD_TEXT, type Lead, type LeadStatus } from '@/components/leads/words';
import { useCurrency } from '@/hooks/useCurrency';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { cn } from '@/lib/utils';

type Tab = 'all' | LeadStatus;
const plain = (s?: string | null) => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function LeadsPage() {
  const { ready, user } = useSignedIn();
  const { t, lang, locale } = useAppText();
  const T = LEAD_TEXT[lang];
  const { formatMoney } = useCurrency();
  const asked = useSearchParams().get('lead');
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [bad, setBad] = useState(false);
  const [tab, setTab] = useState<Tab>('all');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [form, setForm] = useState<{ lead: Lead | null; n: number } | null>(null);
  const uid = String(user?.id ?? user?._id ?? '');

  const load = useCallback(async () => {
    setBad(false);
    try {
      const r: any = await apiClient.getLeads();
      const list: Lead[] = (Array.isArray(r) ? r : r?.data ?? r?.leads ?? []).filter((x: any) => x?._id);
      setLeads(list);
      return list;
    } catch { setBad(true); return null; }
  }, []);
  useEffect(() => {
    if (!uid) return;
    // A link to one lead opens it
    void load().then((list) => { if (!asked || !list) return; if (list.some((x) => x._id === asked)) setOpenId(asked); else warn(LEAD_TEXT.en.gone, LEAD_TEXT.fr.gone); });
  }, [uid, load, asked]);

  const put = (l: Lead) => setLeads((all) => (all?.some((x) => x._id === l._id) ? all.map((x) => (x._id === l._id ? l : x)) : [l, ...(all ?? [])]));
  const day = (d: string) => new Date(d).toLocaleDateString(locale, { day: 'numeric', month: 'short' });
  const words = plain(q).split(/\s+/).filter(Boolean);
  const shown = (leads ?? []).filter((l) => (tab === 'all' || l.status === tab) && words.every((w) => plain([l.name, l.phone, l.email, l.location, l.interest].join(' ')).includes(w)));
  const current = leads?.find((l) => l._id === openId);
  const add = () => setForm((f) => ({ lead: null, n: (f?.n ?? 0) + 1 }));

  return (
    <DashPage title={t('leads.title')} sub={t('leads.sub')} actions={leads?.length ? <button type="button" onClick={add} className={blackBtn}><Plus className="h-4 w-4" />{t('leads.add')}</button> : undefined}>
      {ready && !user ? <LoginFirst art="people" title={t('leads.title')} sub={t('leads.sub')} />
        : bad && !leads ? <Empty art="wifi" title={t('leads.load_failed')} action={t('leads.retry')} onClick={() => void load()} />
          : !leads ? <Skeleton rows={5} height={112} />
            : !leads.length ? <Empty art="people" title={t('leads.empty')} sub={t('leads.empty_sub')} action={t('leads.add_title')} onClick={add} /> : (
              <>
                <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <Chips<Tab> value={tab} onChange={setTab} items={(['all', ...LEAD_STATUSES] as Tab[]).map((k) => ({ key: k, label: t(`leads.status_${k}`), count: k === 'all' ? leads.length : leads.filter((l) => l.status === k).length }))} />
                  <label className="flex h-11 items-center gap-2.5 rounded-full bg-surface-hover px-4 focus-within:bg-white focus-within:ring-1 focus-within:ring-ink lg:w-[310px]">
                    <Search className="h-4 w-4 shrink-0" /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('leads.search')} aria-label={t('leads.search')} className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink-muted" />
                  </label>
                </div>
                {!shown.length ? <Empty art="search" title={t('leads.no_match')} sub={T.noMatchSub} action={T.reset} onClick={() => { setTab('all'); setQ(''); }} /> : (
                  <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {shown.map((l) => (
                      <li key={l._id}>
                        <button type="button" onClick={() => setOpenId(l._id)} aria-label={T.open.replace('{name}', l.name)} className="flex h-full w-full items-start gap-4 rounded-[24px] border border-line p-5 text-left transition-shadow hover:shadow-card">
                          <Face name={l.name} />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2"><span className="truncate text-[17px] font-bold tracking-[-0.01em]">{l.name}</span>{l.priority === 'high' && <Flag aria-label={T.high} className="h-4 w-4 shrink-0 text-destructive" />}</span>
                            <span className="block truncate text-[14px] text-ink-muted">{[l.interest, l.location].filter(Boolean).join(' · ') || l.phone || l.email}</span>
                            {!!l.budget && <span className="mt-0.5 block text-[14px] font-medium">{formatMoney(Number(l.budget))}</span>}
                            <span className={cn('mt-2 block text-[14px] font-semibold', LEAD_COLOR[l.status])}>{t(`leads.status_${l.status}`)}</span>
                            <span className="mt-0.5 block text-[13px] text-ink-muted">{l.lastContactedAt ? t('leads.last_contact', { date: day(l.lastContactedAt) }) : t('leads.added', { date: day(l.createdAt) })}{l.notes?.length ? ` · ${t('leads.notes_count', { count: l.notes.length })}` : ''}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
      {current && !form && <LeadSheet lead={current} onClose={() => setOpenId(null)} onChange={put} onEdit={() => setForm({ lead: current, n: 1 })} onDeleted={() => { setOpenId(null); setLeads((all) => all?.filter((x) => x._id !== current._id) ?? null); }} />}
      {form && <LeadForm key={`${form.lead?._id ?? 'new'}-${form.n}`} open lead={form.lead} onClose={() => setForm(null)} onSaved={(l) => { put(l); setForm(null); }} />}
    </DashPage>
  );
}
