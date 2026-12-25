'use client';

// Set a listing up for a host: find or create their account, fill the listing for them (it stays
// hidden), and they get a notification and an email to check it and publish it.
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { blackBtn, quietBtn } from '@/components/account/ui';
import { AdminShell } from '@/components/admin/AdminShell';
import { Act, Body, Contact, card, field, useLoad, useTx } from '@/components/admin/kit';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Loader } from '@/components/brand/Loader';
import { Chips } from '@/components/dashboard/DashPage';
import { done, failed } from '@/components/feedback/notify';
import { adminExtra } from '@/lib/adminExtra';
import { sized } from '@/lib/img';
import { toCard } from '@/lib/listing-card';
import { cn } from '@/lib/utils';

const label = 'mb-1.5 block text-[14px] font-semibold';

export default function PublishForHostPage() {
  const { tx, day, lang } = useTx();
  const router = useRouter();
  const [f, setF] = useState({ phone: '', name: '', email: '' });
  const [kind, setKind] = useState<'host' | 'landlord'>('host');
  const [host, setHost] = useState<Awaited<ReturnType<typeof adminExtra.findOrCreateHost>> | null>(null);
  const [finding, setFinding] = useState(false);
  const waiting = useLoad(() => adminExtra.awaiting());

  const find = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.phone.trim() || finding) return;
    setFinding(true);
    try {
      setHost(await adminExtra.findOrCreateHost({ phoneNumber: f.phone.trim(), role: kind, ...(f.name.trim() ? { name: f.name.trim() } : {}), ...(f.email.trim() ? { email: f.email.trim() } : {}) }));
    } catch (x) { failed(x, 'Couldn’t find or create the account.', 'Impossible de trouver ou créer le compte.'); } finally { setFinding(false); }
  };
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  return (
    <AdminShell title={tx('Publish for a host', 'Publier pour un hôte')} sub={tx('You fill the listing in, the host checks it and puts it online.', 'Vous remplissez l’annonce, l’hôte la vérifie et la met en ligne.')} area="publish_for_host">
      <section className={cn(card, 'max-w-[720px] sm:p-6')}>
        {!host ? (
          <form onSubmit={(e) => void find(e)} className="space-y-5">
            <div><p className={label}>{tx('What do they offer?', 'Que propose cette personne ?')}</p><Chips value={kind} onChange={setKind} items={[{ key: 'host', label: tx('Short stays', 'Courts séjours') }, { key: 'landlord', label: tx('Homes to rent', 'Logements à louer') }]} /></div>
            <div><label htmlFor="h-phone" className={label}>{tx('Phone number', 'Numéro de téléphone')}</label><input id="h-phone" type="tel" value={f.phone} onChange={set('phone')} placeholder="+237 6…" className={field} /></div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div><label htmlFor="h-name" className={label}>{tx('Name, for a new account', 'Nom, pour un nouveau compte')}</label><input id="h-name" value={f.name} onChange={set('name')} className={field} /></div>
              <div><label htmlFor="h-mail" className={label}>{tx('Email (optional)', 'E-mail (facultatif)')}</label><input id="h-mail" type="email" value={f.email} onChange={set('email')} className={field} /></div>
            </div>
            <button type="submit" disabled={finding || !f.phone.trim()} className={cn(blackBtn, 'max-sm:w-full')}>{finding && <Loader className="text-current" />}{tx('Find or create the account', 'Trouver ou créer le compte')}</button>
          </form>
        ) : (
          <div>
            <p className="text-[20px] font-bold tracking-[-0.02em]">{host.name}</p>
            <p className="text-[15px] text-ink-muted">{host.phoneNumber} · {host.created ? tx('a new account was made', 'un nouveau compte a été créé') : host.upgraded ? tx('now a host account', 'devenu un compte hôte') : tx('already has an account', 'a déjà un compte')}</p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <button type="button" onClick={() => router.push(`/${lang}/dashboard/propertyForm?forHost=${encodeURIComponent(host.id)}&forHostName=${encodeURIComponent(host.name)}`)} className={blackBtn}>{tx('Fill in the listing', 'Remplir l’annonce')}</button>
              <button type="button" onClick={() => { setHost(null); setF({ phone: '', name: '', email: '' }); }} className={quietBtn}>{tx('Someone else', 'Quelqu’un d’autre')}</button>
            </div>
          </div>
        )}
      </section>

      <h2 className="mb-4 mt-10 text-[20px] font-bold tracking-[-0.02em]">{tx('Waiting for the host', 'En attente de l’hôte')}</h2>
      <Body of={waiting} none={!waiting.data?.length} art="house" empty={tx('Every listing you set up is online', 'Toutes les annonces préparées sont en ligne')} rows={2} height={96}>
        <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          {waiting.data?.map((l) => {
            const photo = toCard(l).images[0];
            return (
              <li key={l._id} className={cn(card, 'flex flex-wrap items-center gap-4')}>
                {photo ? <img src={sized(photo, 160)} alt="" className="h-16 w-16 shrink-0 rounded-2xl object-cover" /> : <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-surface-alt"><ArtIcon name="house" size={40} className="text-ink-faint" /></span>}
                <div className="min-w-[150px] flex-1">
                  <p className="truncate text-[16px] font-semibold">{l.title}</p>
                  <p className="text-[14px] leading-5 text-ink-muted"><Contact of={typeof l.ownerId === 'object' ? l.ownerId : null} /><br />{tx('Prepared on', 'Préparée le')} {day(l.createdAt)}</p>
                </div>
                <Act run={async () => { await adminExtra.sendToHost(l._id); done('The host was told again', 'L’hôte a été prévenu à nouveau'); }}>{tx('Remind', 'Relancer')}</Act>
              </li>
            );
          })}
        </ul>
      </Body>
    </AdminShell>
  );
}
