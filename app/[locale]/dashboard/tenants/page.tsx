'use client';

// The tenants a landlord follows: who, where, until when, for how much.
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Pencil, Phone, Plus, Search, Trash2 } from '@/components/icons';
import { blackBtn, Empty, LoginFirst, Skeleton, smallBtn, useSignedIn } from '@/components/account/ui';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Chips, DashPage } from '@/components/dashboard/DashPage';
import { Face, Tile, useNow } from '@/components/dashboard/home/parts';
import { confirmAction } from '@/components/feedback/confirm';
import { done, failed } from '@/components/feedback/notify';
import { TenantForm } from '@/components/leases/TenantForm';
import { TENANT_TEXT, type Tenant } from '@/components/leases/tenants';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { dayOf, xaf } from '@/lib/leases';
import { idOf } from '@/lib/viewings';
import { cn } from '@/lib/utils';

type Tab = 'all' | Tenant['status'];
const DAY = 86_400_000;
const plain = (s?: string | null) => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function TenantsPage() {
  const { ready, user } = useSignedIn();
  const { t, lang, locale } = useAppText();
  const T = TENANT_TEXT[lang];
  const now = useNow();
  const uid = String(user?.id ?? user?._id ?? '');
  const [rows, setRows] = useState<Tenant[] | null>(null);
  const [homes, setHomes] = useState<any[]>([]);
  const [bad, setBad] = useState(false);
  const [tab, setTab] = useState<Tab>('all');
  const [q, setQ] = useState('');
  const [form, setForm] = useState<{ tenant: Tenant | null } | null>(null);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    setBad(false);
    try {
      const [r, h]: any[] = await Promise.all([apiClient.getMyTenants(), apiClient.getMyProperties({ limit: 100 })]);
      setRows((r?.tenants ?? (Array.isArray(r) ? r : [])).filter((x: any) => x?._id));
      setHomes((h?.properties ?? (Array.isArray(h) ? h : [])).filter((x: any) => x?._id && x.isActive !== false));
    } catch { setBad(true); }
  }, []);
  useEffect(() => { if (uid) void load(); }, [uid, load]);

  const homeOf = (x: Tenant) => homes.find((h) => String(h._id) === idOf(x.propertyId));
  const left = (x: Tenant) => Math.ceil((new Date(x.leaseEnd).getTime() - (now ?? 0)) / DAY);
  const words = plain(q).split(/\s+/).filter(Boolean);
  const shown = (rows ?? []).filter((x) => (tab === 'all' || x.status === tab) && words.every((w) => plain([x.tenantName, x.tenantPhone, x.tenantEmail, homeOf(x)?.title].join(' ')).includes(w)));
  const living = (rows ?? []).filter((x) => x.status === 'active');

  const remove = async (x: Tenant) => {
    if (!(await confirmAction({ title: T.removeAsk.replace('{name}', x.tenantName), body: T.removeBody, yes: T.remove, danger: true }))) return;
    setBusy(x._id);
    try { await apiClient.removeTenant(x._id); setRows((all) => all?.filter((y) => y._id !== x._id) ?? null); done('Tenant removed', 'Locataire retiré'); } catch (e) { failed(e); } finally { setBusy(''); }
  };

  return (
    <DashPage title={T.title} sub={T.sub} actions={rows?.length ? <button type="button" onClick={() => setForm({ tenant: null })} className={blackBtn}><Plus className="h-4 w-4" />{T.add}</button> : undefined}>
      {ready && !user ? <LoginFirst art="key" title={T.title} sub={T.sub} />
        : bad && !rows ? <Empty art="wifi" title={T.failed} action={t('common.retry')} onClick={() => void load()} />
          : !rows || !now ? <Skeleton rows={4} height={130} />
            : !rows.length ? (homes.length ? <Empty art="key" title={T.none} sub={T.noneSub} action={T.add} onClick={() => setForm({ tenant: null })} /> : <Empty art="house" title={T.noHomes} sub={T.noHomesSub} action={T.addHome} href="/dashboard/propertyForm" />) : (
              <>
                <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
                  <Tile art="coins" label={T.income} value={xaf(living.reduce((s, x) => s + (x.monthlyRent || 0), 0), locale)} />
                  <Tile art="people" label={T.living} value={String(living.length)} />
                  <Tile art="calendar" label={T.ending} value={String(living.filter((x) => left(x) <= 60).length)} />
                </div>
                <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <Chips<Tab> value={tab} onChange={setTab} items={(['all', 'active', 'pending', 'ended'] as Tab[]).map((k) => ({ key: k, label: k === 'all' ? T.all : T.status[k], count: k === 'all' ? rows.length : rows.filter((x) => x.status === k).length }))} />
                  <label className="flex h-11 items-center gap-2.5 rounded-full bg-surface-hover px-4 focus-within:bg-white focus-within:ring-1 focus-within:ring-ink lg:w-[340px]">
                    <Search className="h-4 w-4 shrink-0" /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={T.find} aria-label={T.find} className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink-muted" />
                  </label>
                </div>
                {!shown.length ? <Empty art="search" title={T.nothing} action={T.reset} onClick={() => { setTab('all'); setQ(''); }} /> : (
                  <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {shown.map((x) => {
                      const n = left(x);
                      const soon = x.status === 'active' && n <= 60;
                      return (
                        <li key={x._id} className="rounded-[24px] border border-line p-5">
                          <div className="flex items-start gap-4">
                            <Face name={x.tenantName} />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[18px] font-bold tracking-[-0.01em]">{x.tenantName}</p>
                              <p className="truncate text-[14px] text-ink-muted">{homeOf(x)?.title ?? T.homeGone}</p>
                              <p className="mt-1.5 text-[15px] font-semibold">{xaf(x.monthlyRent, locale)} <span className="font-normal text-ink-muted">/ {T.month}</span></p>
                              <p className={cn('mt-0.5 text-[14px]', soon ? 'font-semibold text-[#B25E02]' : 'text-ink-muted')}>{soon ? `${n < 0 ? T.late : n === 0 ? T.endsToday : T.endsIn.replace('{n}', String(n))} · ` : ''}{T.until.replace('{date}', dayOf(x.leaseEnd, locale))}</p>
                              {x.notes && <p className="mt-2 line-clamp-2 text-[14px] leading-5 text-ink-muted">{x.notes}</p>}
                            </div>
                            <span className={cn('shrink-0 text-[14px] font-semibold', x.status === 'active' ? 'text-[#0B7A37]' : x.status === 'pending' ? 'text-[#B25E02]' : 'text-ink-muted')}>{T.status[x.status]}</span>
                          </div>
                          <div className="mt-4 flex flex-wrap gap-2">
                            {x.tenantPhone && <a href={`tel:${x.tenantPhone.replace(/[^\d+]/g, '')}`} className={smallBtn}><Phone className="h-4 w-4" />{T.call}</a>}
                            <button type="button" onClick={() => setForm({ tenant: x })} className={smallBtn}><Pencil className="h-4 w-4" />{T.edit}</button>
                            <button type="button" disabled={busy === x._id} onClick={() => void remove(x)} className={cn(smallBtn, 'text-destructive')}><Trash2 className="h-4 w-4" />{T.remove}</button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <div className="mt-8 flex flex-wrap items-center gap-4 rounded-[24px] bg-surface-alt p-5"><ArtIcon name="clipboard" size={52} /><p className="min-w-[180px] flex-1 text-[16px] font-semibold">{T.lease}</p><Link href="/dashboard/leases/new" className={blackBtn}>{T.leaseBtn}</Link></div>
              </>
            )}
      {form && <TenantForm key={form.tenant?._id ?? 'new'} tenant={form.tenant} homes={homes} onClose={() => setForm(null)} onSaved={() => { setForm(null); void load(); }} />}
    </DashPage>
  );
}
