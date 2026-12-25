'use client';

// Everyone with an account: search, filter by role, open one to see or change it.
import Link from 'next/link';
import { useState } from 'react';
import { AdminShell, Tabs } from '@/components/admin/AdminShell';
import { Body, More, SearchBox, Tag, useLoad, usePages, useSlow, useTx } from '@/components/admin/kit';
import { ROLES, roleName, rolesName } from '@/components/admin/words';
import { Face, Tile } from '@/components/dashboard/home/parts';
import { ChevronRight } from '@/components/icons';
import { apiClient } from '@/lib/api';

type State = 'all' | 'on' | 'off';

export default function AdminUsersPage() {
  const { tx, day, lang, locale } = useTx();
  const [role, setRole] = useState<string>('all');
  const [state, setState] = useState<State>('all');
  const [q, setQ] = useState('');
  const search = useSlow(q.trim());
  const stats = useLoad<any>(() => apiClient.getUserStats());
  const list = usePages<any>(async (page) => {
    const r: any = await apiClient.getAllUsers({ page, limit: 30, search: search || undefined, role: role === 'all' ? undefined : role, isActive: state === 'all' ? undefined : state === 'on' });
    return { items: r?.users ?? [], total: r?.total, pages: r?.totalPages };
  }, `${role}|${state}|${search}`);
  const num = (n?: number) => (n == null ? '–' : n.toLocaleString(locale));
  const s = stats.data;

  return (
    <AdminShell title={tx('Users', 'Utilisateurs')} sub={tx('Everyone with a HoroHouse account.', 'Toutes les personnes qui ont un compte HoroHouse.')} area="users">
      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Tile art="people" label={tx('Accounts', 'Comptes')} value={num(s?.total)} />
        <Tile art="balloons" label={tx('New in 30 days', 'Nouveaux en 30 jours')} value={num(s?.recent)} />
        <Tile art="shield" label={tx('Active', 'Actifs')} value={num(s?.active)} />
        <Tile art="key" label={tx('Hosts, landlords and agents', 'Hôtes, propriétaires et agents')} value={num(s && (s.hosts ?? 0) + (s.landlords ?? 0) + (s.agents ?? 0))} />
      </div>
      <SearchBox value={q} onChange={setQ} placeholder={tx('Name, email or phone', 'Nom, e-mail ou téléphone')} className="mb-4" />
      <Tabs value={role} onChange={setRole} items={[{ key: 'all', label: tx('Everyone', 'Tout le monde') }, ...ROLES.map((r) => ({ key: r as string, label: rolesName(r, tx) }))]} />
      <div className="-mt-3 mb-5 flex flex-wrap items-center justify-between gap-3 text-[14px]">
        <p className="text-ink-muted" aria-live="polite">{list.ready ? tx(`${num(list.total)} ${list.total === 1 ? 'person' : 'people'}`, `${num(list.total)} personne${list.total > 1 ? 's' : ''}`) : ' '}</p>
        <div className="flex gap-4 font-semibold">
          {([['all', tx('All', 'Tous')], ['on', tx('Active', 'Actifs')], ['off', tx('Suspended', 'Suspendus')]] as [State, string][]).map(([k, l]) => (
            <button key={k} type="button" aria-pressed={state === k} onClick={() => setState(k)} className={state === k ? 'underline underline-offset-4' : 'text-ink-muted hover:text-ink'}>{l}</button>
          ))}
        </div>
      </div>
      <Body of={list} none={!list.items?.length} art="people" empty={tx('Nobody matches', 'Personne ne correspond')} rows={6} height={76}>
        <div className="divide-y divide-line overflow-hidden rounded-[24px] border border-line">
          {list.items?.map((u) => {
            const id = u.id ?? u._id;
            return (
              <Link key={id} href={`/${lang}/dashboard/admin/users/${id}`} className="flex items-center gap-4 px-4 py-4 transition-colors hover:bg-surface-alt sm:px-5">
                <Face name={u.name ?? '?'} photo={u.profilePicture} size={44} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-semibold">{u.name || tx('No name', 'Sans nom')}</span>
                  <span className="block truncate text-[14px] text-ink-muted">{u.email || u.phoneNumber || '–'}</span>
                </span>
                <span className="hidden w-[130px] shrink-0 text-[14px] text-ink-muted lg:block">{day(u.createdAt)}</span>
                <span className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2">
                  {u.isActive === false && <Tag tone="bad">{tx('Suspended', 'Suspendu')}</Tag>}
                  <Tag>{roleName(u.role, tx)}</Tag>
                </span>
                <ChevronRight className="hidden h-5 w-5 shrink-0 text-ink-faint sm:block" />
              </Link>
            );
          })}
        </div>
        <More list={list} />
      </Body>
    </AdminShell>
  );
}
