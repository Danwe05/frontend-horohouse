'use client';

// What people did on HoroHouse, newest first, by kind, city and dates.
import Link from 'next/link';
import { useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { Body, More, SearchBox, field, soft, usePages, useSlow, useTx } from '@/components/admin/kit';
import { Face } from '@/components/dashboard/home/parts';
import { DateInput, Select } from '@/components/ui/controls';
import { apiClient } from '@/lib/api';
import { cn } from '@/lib/utils';

const KINDS: Record<string, [string, string]> = {
  property_view: ['Opened a listing', 'A ouvert une annonce'], search: ['Searched', 'A fait une recherche'], property_search: ['Searched for a home', 'A cherché un logement'], favorite_add: ['Saved a listing', 'A enregistré une annonce'],
  property_favorite: ['Liked a listing', 'A aimé une annonce'], favorite_remove: ['Unsaved a listing', 'A retiré une annonce enregistrée'], property_inquiry: ['Asked about a listing', 'A posé une question sur une annonce'], property_share: ['Shared a listing', 'A partagé une annonce'],
  agent_contact: ['Contacted a host or agent', 'A contacté un hôte ou un agent'], profile_update: ['Changed their profile', 'A modifié son profil'], login: ['Signed in', 'S’est connecté'], logout: ['Signed out', 'S’est déconnecté'],
};

export default function AdminLogsPage() {
  const { tx, day, time, lang } = useTx();
  const [kind, setKind] = useState('');
  const [city, setCity] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const slow = useSlow(city.trim());
  const list = usePages<any>(async (page) => {
    const r: any = await apiClient.getAllActivities({
      page, limit: 30, ...(kind ? { activityType: kind } : {}), ...(slow ? { city: slow } : {}),
      ...(from ? { startDate: new Date(`${from}T00:00:00`).toISOString() } : {}), ...(to ? { endDate: new Date(`${to}T23:59:59.999`).toISOString() } : {}),
    });
    return { items: r?.data ?? [], total: r?.total, pages: Math.ceil((r?.total ?? 0) / 30) };
  }, [kind, slow, from, to].join('|'));
  const label = 'mb-1.5 block text-[14px] font-semibold';
  const device = (p?: string) => (p && !/unknown/i.test(p) ? p : '');

  return (
    <AdminShell title={tx('Activity log', 'Journal d’activité')} sub={list.ready ? tx(`${list.total.toLocaleString('en-GB')} actions`, `${list.total.toLocaleString('fr-FR')} actions`) : undefined} ownerOnly>
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div><label htmlFor="log-kind" className={label}>{tx('Action', 'Action')}</label><Select id="log-kind" value={kind} onChange={(e) => setKind(e.target.value)} className={field}><option value="">{tx('Every action', 'Toutes les actions')}</option>{Object.entries(KINDS).map(([k, w]) => <option key={k} value={k}>{tx(...w)}</option>)}</Select></div>
        <div><p className={label}>{tx('City', 'Ville')}</p><SearchBox value={city} onChange={setCity} placeholder={tx('Any city', 'Toutes les villes')} className="md:max-w-none" /></div>
        <div><label htmlFor="log-from" className={label}>{tx('From', 'Du')}</label><DateInput id="log-from" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={field} /></div>
        <div><label htmlFor="log-to" className={label}>{tx('To', 'Au')}</label><DateInput id="log-to" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={field} /></div>
      </div>
      {(kind || city || from || to) && <button type="button" onClick={() => { setKind(''); setCity(''); setFrom(''); setTo(''); }} className={cn(soft, 'mb-5')}>{tx('Clear the filters', 'Effacer les filtres')}</button>}
      <Body of={list} none={!list.items?.length} art="clock" empty={tx('Nothing matches', 'Rien ne correspond')} rows={6} height={76}>
        <ul className="divide-y divide-line rounded-[24px] border border-line">
          {list.items?.map((a, i) => {
            const who = a.userId?.name ?? tx('Someone not signed in', 'Une personne non connectée');
            return (
              <li key={a._id} className="flex items-start gap-4 px-4 py-4 sm:px-5">
                <Face name={a.userId?.name ?? '?'} size={40} />
                <div className="min-w-0 flex-1 text-[15px] leading-6">
                  <p>{a.userId?._id ? <Link href={`/${lang}/dashboard/admin/users/${a.userId._id}`} className="font-semibold underline-offset-2 hover:underline">{who}</Link> : <span className="font-semibold">{who}</span>} · {KINDS[a.activityType] ? tx(...KINDS[a.activityType]) : a.activityType}</p>
                  {a.propertyId?._id && <Link href={`/${lang}/properties/${a.propertyId._id}`} className="block truncate underline underline-offset-2">{a.propertyId.title}</Link>}
                  <p className="text-[13px] leading-5 text-ink-muted">{[a.city ?? a.propertyId?.city, [device(a.deviceInfo?.browser), device(a.deviceInfo?.platform)].filter(Boolean).join(' '), a.ipAddress].filter(Boolean).join(' · ')}</p>
                </div>
                <time dateTime={a.createdAt} title={day(a.createdAt)} className="shrink-0 pt-0.5 text-right text-[13px] text-ink-muted">{time(a.createdAt)}</time>
              </li>
            );
          })}
        </ul>
        <More list={list} />
      </Body>
    </AdminShell>
  );
}
