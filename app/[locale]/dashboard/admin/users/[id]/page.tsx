'use client';

// One account: who they are, their checks, their listings; an admin can change or suspend it.
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { List, LinkItem } from '@/components/account/ui';
import { AdminShell, useTeamAccess } from '@/components/admin/AdminShell';
import { Act, Body, Facts, Tag, askForm, black, card, red, soft, useLoad, useTx } from '@/components/admin/kit';
import { ROLES, roleName } from '@/components/admin/words';
import { Face, MessageButton, phoneOf } from '@/components/dashboard/home/parts';
import { confirmAction } from '@/components/feedback/confirm';
import { done } from '@/components/feedback/notify';
import { ArrowLeft } from '@/components/icons';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient } from '@/lib/api';
import { cn } from '@/lib/utils';

export default function AdminUserPage() {
  const { id } = useParams<{ id: string }>();
  const { tx, day, lang } = useTx();
  const { user: me } = useAuth() as any;
  const { isOwner, can } = useTeamAccess();
  const one = useLoad<any>(() => apiClient.getUserById(id), id);
  const homes = useLoad<any>(() => (can('listings') ? apiClient.adminGetAllProperties({ ownerId: id, limit: 12 }) : Promise.resolve({ properties: [] })), `${id}|${can('listings')}`);
  const u = one.data;
  const self = String(me?.id ?? me?._id ?? '') === id;
  const phone = phoneOf(u?.phoneNumber);

  const edit = () => askForm({
    title: tx('Edit the account', 'Modifier le compte'), yes: tx('Save', 'Enregistrer'),
    fields: [
      { key: 'name', label: tx('Name', 'Nom'), value: u.name ?? '', required: true, min: 2, max: 100 },
      { key: 'email', label: tx('Email', 'E-mail'), value: u.email ?? '', max: 200 },
      ...(self ? [] : [{ key: 'role', label: tx('Role', 'Rôle'), kind: 'choice' as const, value: u.role, options: ROLES.map((r) => ({ value: r as string, label: roleName(r, tx) })), hint: tx('An admin can do everything on HoroHouse, including refunds.', 'Un admin peut tout faire sur HoroHouse, y compris rembourser.') }]),
    ],
    run: async (v) => {
      // Only what changed is sent
      const body: Record<string, unknown> = {};
      if (v.name !== (u.name ?? '')) body.name = v.name;
      if (v.email && v.email !== (u.email ?? '')) body.email = v.email;
      if (v.role && v.role !== u.role) {
        if (v.role === 'admin' && !(await confirmAction({ title: tx('Make this person an admin?', 'Nommer cette personne admin ?'), body: tx('They will be able to see and change everything, including money.', 'Elle pourra tout voir et tout modifier, y compris l’argent.'), yes: tx('Make admin', 'Nommer admin'), danger: true }))) return false;
        body.role = v.role;
      }
      if (!Object.keys(body).length) return;
      await apiClient.updateUser(id, body);
      done('Account updated', 'Compte mis à jour');
      one.reload();
    },
  });
  const active = async (on: boolean) => {
    if (!on && !(await confirmAction({ title: tx('Suspend this account?', 'Suspendre ce compte ?'), body: tx('They can’t sign in any more. Their listings stay as they are: refuse them from Listings if they must go. You can reopen the account here.', 'La personne ne peut plus se connecter. Ses annonces restent telles quelles : refusez-les depuis Annonces si besoin. Vous pouvez rouvrir le compte ici.'), yes: tx('Suspend', 'Suspendre'), danger: true }))) return;
    await apiClient.updateUser(id, { isActive: on });
    if (on) done('Account reopened', 'Compte rouvert'); else done('Account suspended', 'Compte suspendu');
    one.reload();
  };
  const check = (ok: boolean, yes: string, no: string) => <Tag tone={ok ? 'good' : 'plain'}>{ok ? yes : no}</Tag>;
  const status = (s?: string) => ({ verified: tx('Checked', 'Vérifiée'), pending: tx('Waiting for a check', 'À vérifier'), rejected: tx('Refused', 'Refusée') } as Record<string, string>)[String(s).toLowerCase()] ?? tx('Not sent', 'Non envoyée');
  const idStatus = u?.identityVerification?.status;

  return (
    <AdminShell title={tx('Account', 'Compte')} area="users" actions={<Link href={`/${lang}/dashboard/admin/users`} className={soft}><ArrowLeft className="h-4 w-4" />{tx('All users', 'Tous les utilisateurs')}</Link>}>
      <Body of={one} rows={2} height={220}>
        {u && (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_360px]">
            <section className={cn(card, 'md:p-7')}>
              <div className="flex flex-wrap items-center gap-4">
                <Face name={u.name ?? '?'} photo={u.profilePicture} size={72} />
                <div className="min-w-0 flex-1">
                  <h2 className="break-words text-[22px] font-bold tracking-[-0.02em]">{u.name || tx('No name', 'Sans nom')}</h2>
                  <p className="mt-1.5 flex flex-wrap gap-2"><Tag>{roleName(u.role, tx)}</Tag>{u.isActive === false ? <Tag tone="bad">{tx('Suspended', 'Suspendu')}</Tag> : <Tag tone="good">{tx('Active', 'Actif')}</Tag>}</p>
                </div>
              </div>
              <Facts className="mt-7" items={[
                [tx('Email', 'E-mail'), u.email && <a href={`mailto:${u.email}`} className="break-all underline underline-offset-2">{u.email}</a>],
                [tx('Phone', 'Téléphone'), phone && <a href={`tel:${phone}`} className="underline underline-offset-2">{phone}</a>],
                [tx('Place', 'Lieu'), [u.city, u.country].filter(Boolean).join(', ')],
                [tx('Joined', 'Inscription'), day(u.createdAt)],
                [tx('Agency', 'Agence'), u.agency],
                [tx('Licence', 'Licence'), u.licenseNumber],
              ]} />
              <div className="mt-7 flex flex-wrap gap-2 border-t border-line pt-5">
                {!self && <MessageButton to={id} className={soft}>{tx('Message', 'Message')}</MessageButton>}
                {isOwner && <button type="button" onClick={edit} className={black}>{tx('Edit', 'Modifier')}</button>}
                {isOwner && !self && (u.isActive === false
                  ? <Act run={() => active(true)}>{tx('Reopen the account', 'Rouvrir le compte')}</Act>
                  : <Act run={() => active(false)} className={red}>{tx('Suspend', 'Suspendre')}</Act>)}
              </div>
            </section>
            <section className={card}>
              <h2 className="mb-4 text-[18px] font-bold">{tx('Checks', 'Vérifications')}</h2>
              <ul className="space-y-3 text-[15px]">
                <li className="flex items-center justify-between gap-3">{tx('Email', 'E-mail')}{check(!!u.emailVerified, tx('Confirmed', 'Confirmé'), tx('Not confirmed', 'Non confirmé'))}</li>
                <li className="flex items-center justify-between gap-3">{tx('Phone', 'Téléphone')}{check(!!u.phoneVerified, tx('Confirmed', 'Confirmé'), tx('Not confirmed', 'Non confirmé'))}</li>
                {idStatus !== undefined && <li className="flex items-center justify-between gap-3">{tx('Identity card', 'Pièce d’identité')}{check(idStatus === 'verified', status(idStatus), status(idStatus))}</li>}
                {u.role === 'host' && u.hostProfile && <li className="flex items-center justify-between gap-3">{tx('Host card', 'Pièce d’hôte')}{check(String(u.hostProfile.verificationStatus).toLowerCase() === 'verified', status(u.hostProfile.verificationStatus), status(u.hostProfile.verificationStatus))}</li>}
              </ul>
              {can('verification') && <Link href={`/${lang}/dashboard/admin/identities`} className={cn(soft, 'mt-5 w-full')}>{tx('See identity checks', 'Voir les identités à vérifier')}</Link>}
            </section>
            {!!homes.data?.properties?.length && (
              <List title={tx(`Listings (${homes.data.total})`, `Annonces (${homes.data.total})`)} className="mt-0 lg:col-span-2">
                {homes.data.properties.map((p: any) => <LinkItem key={p._id} title={p.title} sub={[p.city, { pending: tx('Waiting for review', 'À examiner'), approved: tx('Online', 'En ligne'), rejected: tx('Refused', 'Refusée') }[p.approvalStatus as string]].filter(Boolean).join(' · ')} href={`/${lang}/properties/${p._id}`} />)}
              </List>
            )}
          </div>
        )}
      </Body>
    </AdminShell>
  );
}
