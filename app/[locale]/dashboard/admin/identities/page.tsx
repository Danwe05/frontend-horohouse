'use client';

// Identity cards waiting for a check, oldest first: the ones people send from their account, and
// the ones hosts send for their host profile. The photo must be opened before deciding.
import { useState } from 'react';
import { blackBtn, quietBtn } from '@/components/account/ui';
import { AdminShell } from '@/components/admin/AdminShell';
import { Act, Body, Facts, Tag, askForm, soft, useLoad, useTx } from '@/components/admin/kit';
import { roleName } from '@/components/admin/words';
import { Loader } from '@/components/brand/Loader';
import { Sheet } from '@/components/brand/Sheet';
import { Face } from '@/components/dashboard/home/parts';
import { done } from '@/components/feedback/notify';
import { adminExtra, type IdToCheck } from '@/lib/adminExtra';
import { cn } from '@/lib/utils';

const DOCS: Record<string, [string, string]> = {
  national_id: ['National ID card', 'Carte nationale d’identité'], passport: ['Passport', 'Passeport'],
  residence_permit: ['Residence permit', 'Carte de séjour'], driving_licence: ['Driving licence', 'Permis de conduire'],
};

export default function AdminIdentitiesPage() {
  const { tx, day } = useTx();
  const list = useLoad(() => adminExtra.idsToCheck());
  const [open, setOpen] = useState<IdToCheck | null>(null);
  const [show, setShow] = useState(false);
  const [photo, setPhoto] = useState<{ url?: string; bad?: boolean; seen?: boolean }>({});
  const what = (x: IdToCheck) => (x.kind === 'host' ? tx('Host identity card', 'Pièce d’identité d’hôte') : tx(...(DOCS[x.document ?? ''] ?? DOCS.national_id)));

  const look = (x: IdToCheck) => {
    setOpen(x); setShow(true); setPhoto({});
    adminExtra.idPhoto(x).then((url) => setPhoto(url ? { url } : { bad: true })).catch(() => setPhoto({ bad: true }));
  };
  const gone = (x: IdToCheck) => { list.setData((l) => l && l.filter((y) => !(y.id === x.id && y.kind === x.kind))); setShow(false); };
  const approve = async (x: IdToCheck) => { await adminExtra.decideId(x, true); done('Identity confirmed', 'Identité confirmée'); gone(x); };
  const refuse = (x: IdToCheck) => {
    setShow(false);
    askForm({
      title: tx('Refuse this card', 'Refuser cette pièce'), yes: tx('Refuse', 'Refuser'), danger: true,
      fields: [{ key: 'reason', label: tx('Reason (shown in their account)', 'Motif (affiché dans leur compte)'), kind: 'area', required: true, min: 3, max: 300, placeholder: tx('For example: the photo is blurry', 'Par exemple : la photo est floue') }],
      run: async (v) => { await adminExtra.decideId(x, false, v.reason); done('Card refused', 'Pièce refusée'); gone(x); },
    });
  };

  return (
    <AdminShell title={tx('Identity checks', 'Identités à vérifier')} sub={tx('Compare the name on the card with the account, then decide.', 'Comparez le nom sur la pièce avec le compte, puis décidez.')} area="verification">
      <Body of={list} none={!list.data?.length} art="idcard" empty={tx('No identity to check', 'Aucune identité à vérifier')} height={88}>
        <div className="divide-y divide-line overflow-hidden rounded-[24px] border border-line">
          {list.data?.map((x) => (
            <div key={`${x.kind}-${x.id}`} className="flex flex-wrap items-center gap-4 px-5 py-4">
              <Face name={x.name ?? '?'} photo={x.photo} />
              <div className="min-w-[180px] flex-1">
                <p className="text-[16px] font-semibold">{x.name ?? '–'}</p>
                <p className="text-[14px] text-ink-muted">{what(x)} · {tx('sent', 'envoyée le')} {day(x.sentAt)}</p>
              </div>
              <button type="button" onClick={() => look(x)} className={cn(soft, 'max-sm:w-full')}>{tx('Check', 'Vérifier')}</button>
            </div>
          ))}
        </div>
      </Body>
      <Sheet wide open={show} onClose={() => setShow(false)} title={open?.name ?? ''} footer={open && (
        <div className="flex gap-3">
          <button type="button" disabled={!photo.url && !photo.bad} onClick={() => refuse(open)} className={cn(quietBtn, 'flex-1 px-4')}>{tx('Refuse', 'Refuser')}</button>
          <Act disabled={!photo.seen} run={() => approve(open)} className={cn(blackBtn, 'flex-1 px-4')}>{tx('Confirm identity', 'Confirmer l’identité')}</Act>
        </div>
      )}>
        {open && (
          <>
            <div className="flex min-h-[260px] items-center justify-center overflow-hidden rounded-[20px] bg-surface-alt">
              {photo.url ? <a href={photo.url} target="_blank" rel="noopener noreferrer"><img src={photo.url} alt={what(open)} onLoad={() => setPhoto((p) => ({ ...p, seen: true }))} onError={() => setPhoto({ bad: true })} className="max-h-[56vh] w-auto max-w-full object-contain" /></a>
                : photo.bad ? <span className="flex flex-col items-center gap-3 p-8 text-center text-[15px] text-ink-muted">{tx('The photo didn’t open.', 'La photo ne s’est pas ouverte.')}<button type="button" onClick={() => look(open)} className={soft}>{tx('Try again', 'Réessayer')}</button></span> : <Loader size="large" />}
            </div>
            <Facts className="mt-5" items={[
              [tx('Document', 'Document'), what(open)], [tx('Role', 'Rôle'), <Tag key="r">{roleName(open.role, tx)}</Tag>],
              [tx('Email', 'E-mail'), open.email], [tx('Phone', 'Téléphone'), open.phone], [tx('Sent', 'Envoyée le'), day(open.sentAt)], [tx('Account opened', 'Compte ouvert le'), day(open.joinedAt)],
            ]} />
          </>
        )}
      </Sheet>
    </AdminShell>
  );
}
