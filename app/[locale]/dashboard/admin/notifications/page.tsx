'use client';

// Send a push and/or email to everyone, a kind of account, or chosen people.
import { useEffect, useRef, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { SentMessages } from '@/components/admin/SentMessages';
import { SearchBox, area, askForm, card, field, useLoad, useSlow, useTx } from '@/components/admin/kit';
import { ROLES, rolesName } from '@/components/admin/words';
import { blackBtn } from '@/components/account/ui';
import { Face } from '@/components/dashboard/home/parts';
import { Chips } from '@/components/dashboard/DashPage';
import { done } from '@/components/feedback/notify';
import { Bell, X } from '@/components/icons';
import { Select } from '@/components/ui/controls';
import { adminExtra, type SentMessage } from '@/lib/adminExtra';
import { cn } from '@/lib/utils';

type Picked = { _id: string; name?: string; email?: string; phoneNumber?: string; profilePicture?: string };
type Target = 'all' | 'role' | 'users';
type Channel = 'push' | 'email' | 'both';
const label = 'mb-2 block text-[14px] font-semibold';

export default function AdminNotificationsPage() {
  const { tx, locale } = useTx();
  const [target, setTarget] = useState<Target>('all');
  const [role, setRole] = useState<string>('host');
  const [picked, setPicked] = useState<Picked[]>([]);
  const [q, setQ] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [link, setLink] = useState('');
  const [channel, setChannel] = useState<Channel>('push');
  const slow = useSlow(q.trim());
  const asking = target === 'users' && slow.length >= 2;
  const found = useLoad<Picked[]>(async () => {
    if (!asking) return [];
    const r: any = await adminExtra.searchUsers(slow);
    return Array.isArray(r) ? r : r?.users ?? r?.data ?? [];
  }, asking ? slow : '');
  const shown = asking ? (found.data ?? []).filter((f) => !picked.some((p) => p._id === f._id)) : [];

  // Who it would reach, before sending
  const to = { target, role: target === 'role' ? role : undefined, userIds: target === 'users' ? picked.map((p) => p._id) : undefined };
  const toKey = JSON.stringify(to);
  const reach = useLoad(async () => (target === 'users' && !picked.length ? { people: 0, phones: 0, emails: 0 } : adminExtra.audience(to)), toKey);
  const n = (x: number) => x.toLocaleString(locale);
  const phones = (x: number) => tx(`${n(x)} ${x === 1 ? 'phone' : 'phones'}`, `${n(x)} téléphone${x > 1 ? 's' : ''}`);
  const emails = (x: number) => tx(`${n(x)} ${x === 1 ? 'email address' : 'email addresses'}`, `${n(x)} adresse${x > 1 ? 's' : ''} e-mail`);
  const r = reach.data;
  const reached = !r ? '' : channel === 'push' ? phones(r.phones) : channel === 'email' ? emails(r.emails) : `${phones(r.phones)} ${tx('and', 'et')} ${emails(r.emails)}`;

  // The last messages, followed while one is going out
  const [sent, setSent] = useState<SentMessage[]>([]);
  const alive = useRef(true);
  const refresh = () => adminExtra.sentMessages().then((x) => { if (alive.current) setSent(x); }).catch(() => undefined);
  const moving = sent.some((m) => m.status === 'sending') ? 3000 : sent.some((m) => m.status === 'waiting') ? 30_000 : 0;
  useEffect(() => { alive.current = true; void refresh(); return () => { alive.current = false; }; }, []);
  useEffect(() => { if (!moving) return; const h = setInterval(() => void refresh(), moving); return () => clearInterval(h); }, [moving]);
  // One id per message: pressing Send again after a lost connection doesn't send it twice
  const once = useRef({ of: '', id: '' });

  const path = link.trim();
  const badLink = !!path && !/^\/(?!\/)\S*$/.test(path);
  const ready = title.trim().length >= 2 && message.trim().length >= 2 && !badLink && (target !== 'users' || picked.length > 0);
  const who = target === 'all' ? tx('everyone', 'tout le monde') : target === 'role' ? tx(`all ${rolesName(role, tx).toLowerCase()}`, `tous les ${rolesName(role, tx).toLowerCase()}`) : tx(`${picked.length} ${picked.length === 1 ? 'person' : 'people'}`, `${picked.length} personne${picked.length > 1 ? 's' : ''}`);
  const send = () => askForm({
    title: tx(`Send to ${who}?`, `Envoyer à ${who} ?`), yes: tx('Send', 'Envoyer'), fields: [],
    body: <><b className="text-ink">{title.trim()}</b><br />{message.trim()}<br /><br />{reached && <>{tx(`It will go to ${reached}.`, `Il partira vers ${reached}.`)} </>}{tx('It can’t be taken back once sent.', 'Impossible de l’annuler une fois envoyé.')}</>,
    run: async () => {
      const body = { ...to, title: title.trim(), message: message.trim(), link: path || undefined, channel };
      const of = JSON.stringify(body);
      if (once.current.of !== of) once.current = { of, id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}` };
      const m = await adminExtra.sendNotification({ ...body, requestId: once.current.id });
      once.current = { of: '', id: '' };
      if (m?.already) done('This message was already on its way: it wasn’t sent twice', 'Ce message était déjà parti : il n’a pas été envoyé deux fois');
      else done('It’s on its way', 'Le message part');
      if (m?.id) setSent((old) => [m, ...old.filter((x) => x.id !== m.id)]);
      setTitle(''); setMessage(''); setLink(''); setPicked([]);
    },
  });

  return (
    <AdminShell title={tx('Send a notification', 'Envoyer une notification')} sub={tx('A message on people’s phones, by email, or both.', 'Un message sur le téléphone des gens, par e-mail, ou les deux.')} area="notifications">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <form onSubmit={(e) => { e.preventDefault(); if (ready) send(); }} className={cn(card, 'space-y-6 sm:p-6')}>
          <div>
            <p className={label}>{tx('To', 'À')}</p>
            <Chips<Target> value={target} onChange={setTarget} items={[{ key: 'all', label: tx('Everyone', 'Tout le monde') }, { key: 'role', label: tx('A kind of account', 'Un type de compte') }, { key: 'users', label: tx('Chosen people', 'Des personnes choisies') }]} />
            {target === 'role' && <Select value={role} onChange={(e) => setRole(e.target.value)} aria-label={tx('Kind of account', 'Type de compte')} className={cn(field, 'mt-3')}>{ROLES.map((r) => <option key={r} value={r}>{rolesName(r, tx)}</option>)}</Select>}
            {target === 'users' && (
              <div className="mt-3">
                {picked.length > 0 && (
                  <ul className="mb-3 flex flex-wrap gap-2">
                    {picked.map((p) => <li key={p._id} className="flex h-10 items-center gap-1 rounded-full bg-surface-hover pl-4 pr-1 text-[14px] font-semibold">{p.name ?? p.email ?? p.phoneNumber}<button type="button" aria-label={tx(`Remove ${p.name ?? ''}`, `Retirer ${p.name ?? ''}`)} onClick={() => setPicked(picked.filter((x) => x._id !== p._id))} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-line"><X className="h-4 w-4" /></button></li>)}
                  </ul>
                )}
                <SearchBox value={q} onChange={setQ} placeholder={tx('Name, email or phone', 'Nom, e-mail ou téléphone')} className="md:max-w-none" />
                {asking && found.ready && !shown.length && <p className="mt-2 px-1 text-[14px] text-ink-muted">{tx('Nobody found', 'Personne trouvé')}</p>}
                {shown.length > 0 && (
                  <ul className="mt-2 max-h-[300px] overflow-y-auto rounded-[20px] border border-line p-1.5">
                    {shown.map((f) => (
                      <li key={f._id}><button type="button" onClick={() => { setPicked([...picked, f]); setQ(''); }} className="flex w-full items-center gap-3 rounded-[14px] px-3 py-2 text-left hover:bg-surface-hover">
                        <Face name={f.name ?? '?'} photo={f.profilePicture} size={36} />
                        <span className="min-w-0"><span className="block truncate text-[15px] font-semibold">{f.name ?? '–'}</span><span className="block truncate text-[13px] text-ink-muted">{[f.phoneNumber, f.email].filter(Boolean).join(' · ')}</span></span>
                      </button></li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
          <div><p className={label}>{tx('How', 'Comment')}</p><Chips<Channel> value={channel} onChange={setChannel} items={[{ key: 'push', label: tx('On their phone', 'Sur le téléphone') }, { key: 'email', label: tx('By email', 'Par e-mail') }, { key: 'both', label: tx('Both', 'Les deux') }]} />
            {r && (target !== 'users' || picked.length > 0) && (
              <div className="mt-3 rounded-[16px] bg-surface-hover px-4 py-3 text-[14px] leading-5" aria-live="polite">
                <p className="font-semibold">{tx(`Reaches ${reached}`, `Touche ${reached}`)}</p>
                {channel !== 'email' && r.phones < r.people && <p className="mt-1 text-ink-muted">{tx('A phone can only be reached if the person uses the app, is signed in and allowed notifications. Everyone also finds the message in their notifications.', 'Un téléphone n’est joignable que si la personne utilise l’app, est connectée et a autorisé les notifications. Chacun retrouve aussi le message dans ses notifications.')}</p>}
              </div>
            )}</div>
          <div><label htmlFor="n-title" className={label}>{tx('Title', 'Titre')}</label><input id="n-title" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} className={field} /></div>
          <div><label htmlFor="n-text" className={label}>{tx('Message', 'Message')}</label><textarea id="n-text" value={message} maxLength={1000} rows={5} onChange={(e) => setMessage(e.target.value)} className={area} /></div>
          <div>
            <label htmlFor="n-link" className={label}>{tx('Page it opens (optional)', 'Page à ouvrir (facultatif)')}</label>
            <input id="n-link" value={link} maxLength={300} placeholder="/essentials" onChange={(e) => setLink(e.target.value)} aria-invalid={badLink} className={field} />
            <p className={cn('mt-1.5 text-[13px]', badLink ? 'text-destructive' : 'text-ink-muted')}>{tx('A HoroHouse page starting with “/”, such as /essentials. It opens in the app and on the website.', 'Une page HoroHouse qui commence par « / », comme /essentials. Elle s’ouvre dans l’app et sur le site.')}</p>
          </div>
          <button type="submit" disabled={!ready} className={cn(blackBtn, 'max-sm:w-full')}>{tx('Review and send', 'Vérifier et envoyer')}</button>
        </form>
        <aside className="lg:sticky lg:top-24" aria-hidden>
          <p className="mb-3 text-[14px] font-semibold">{tx('Preview', 'Aperçu')}</p>
          <div className="rounded-[28px] bg-surface-hover p-5">
            <div className="flex gap-3 rounded-[20px] bg-white p-4 shadow-soft">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-ink text-white"><Bell className="h-5 w-5" /></span>
              <div className="min-w-0"><p className="break-words text-[14px] font-bold">{title.trim() || tx('Title', 'Titre')}</p><p className="line-clamp-4 break-words text-[14px] leading-5 text-ink-muted">{message.trim() || tx('Your message', 'Votre message')}</p></div>
            </div>
          </div>
        </aside>
      </div>
      <SentMessages items={sent} onStopped={(m) => setSent((old) => old.map((x) => (x.id === m.id ? m : x)))} />
    </AdminShell>
  );
}
