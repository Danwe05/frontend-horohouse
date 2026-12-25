'use client';

// Moving, cancelling and noting a viewing.
import { DateTimeInput, Select } from '@/components/ui/controls';
import { Loader } from '@/components/brand/Loader';
import { useEffect, useState } from 'react';

import { toast } from 'sonner';
import { blackBtn, field } from '@/components/account/ui';
import { Sheet } from '@/components/brand/Sheet';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { errorMessage } from '@/lib/stay';
import { cn } from '@/lib/utils';
import { idOf, viewingsApi, viewingWhen } from '@/lib/viewings';

const TEXT = {
  en: { add: 'Note a viewing', addSub: 'For a visit agreed by phone or in person.', listing: 'Listing', choose: 'Choose a listing', name: 'Client’s name', phone: 'Client’s phone (optional)', when: 'Date and time', save: 'Save the viewing', saved: 'Viewing saved' },
  fr: { add: 'Noter une visite', addSub: 'Pour une visite convenue par téléphone ou de vive voix.', listing: 'Annonce', choose: 'Choisir une annonce', name: 'Nom du client', phone: 'Téléphone du client (facultatif)', when: 'Date et heure', save: 'Enregistrer la visite', saved: 'Visite enregistrée' },
};
const label = 'mb-2 block text-[14px] font-semibold';
/** Value of a date-and-time field, in local time */
const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

function Cta({ busy, off, onClick, children, danger }: { busy: boolean; off?: boolean; onClick: () => void; children: React.ReactNode; danger?: boolean }) {
  return <button type="button" disabled={busy || off} onClick={onClick} className={cn(blackBtn, 'w-full', danger && 'bg-destructive hover:bg-[#a32c11]')}>{busy && <Loader className="text-current" />}{children}</button>;
}

export function MoveSheet({ viewing, onClose, onDone }: { viewing: any; onClose: () => void; onDone: () => void }) {
  const { t, locale } = useAppText();
  const [at, setAt] = useState('');
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const ok = !!at && Date.parse(at) > Date.now();
  const go = async () => {
    setBusy(true);
    try { await viewingsApi.reschedule(viewing._id, new Date(at).toISOString(), why.trim()); onDone(); onClose(); }
    catch (e) { toast.error(errorMessage(e, t('viewings.action_failed'))); setBusy(false); }
  };
  return (
    <Sheet open onClose={() => { if (!busy) onClose(); }} title={t('viewings.move_title')} footer={<Cta busy={busy} off={!ok} onClick={() => void go()}>{t('viewings.move_cta')}</Cta>}>
      <p className="mb-5 text-[15px] text-ink-muted">{viewingWhen(viewing.date, locale)}</p>
      <label htmlFor="mv" className={label}>{t('viewings.pick_day')} · {t('viewings.pick_time')}</label>
      <DateTimeInput id="mv" min={local(new Date())} value={at} onChange={(e) => setAt(e.target.value)} className={field} />
      <input value={why} maxLength={300} onChange={(e) => setWhy(e.target.value)} placeholder={t('viewings.move_reason')} aria-label={t('viewings.move_reason')} className={cn(field, 'mt-4')} />
    </Sheet>
  );
}

export function CancelSheet({ viewing, onClose, onDone }: { viewing: any; onClose: () => void; onDone: () => void }) {
  const { t } = useAppText();
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { await viewingsApi.cancel(viewing._id, why.trim()); onDone(); onClose(); }
    catch (e) { toast.error(errorMessage(e, t('viewings.action_failed'))); setBusy(false); }
  };
  return (
    <Sheet open onClose={() => { if (!busy) onClose(); }} title={t('viewings.cancel_title')} footer={<Cta busy={busy} danger onClick={() => void go()}>{t('viewings.cancel_cta')}</Cta>}>
      <p className="mb-4 text-[15px] leading-6 text-ink-muted">{t('viewings.cancel_sub')}</p>
      <input value={why} maxLength={300} onChange={(e) => setWhy(e.target.value)} placeholder={t('viewings.cancel_reason')} aria-label={t('viewings.cancel_reason')} className={field} />
    </Sheet>
  );
}

export function AddSheet({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { t, lang } = useAppText();
  const T = TEXT[lang];
  const [listings, setListings] = useState<any[]>([]);
  const [f, setF] = useState({ listing: '', name: '', phone: '', at: '', type: 'in-person' });
  const [busy, setBusy] = useState(false);
  useEffect(() => { apiClient.getMyProperties({ limit: 100 }).then((r: any) => setListings(r?.properties ?? [])).catch(() => undefined); }, []);
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  const place = listings.find((x) => idOf(x) === f.listing);
  const ok = !!place && !!f.name.trim() && Date.parse(f.at) > Date.now();
  const go = async () => {
    setBusy(true);
    try {
      await apiClient.createAppointment({ title: place.title, propertyId: f.listing, clientName: f.name.trim(), ...(f.phone.trim() ? { clientPhone: f.phone.trim() } : {}), type: f.type, date: new Date(f.at).toISOString(), duration: 60 } as any);
      toast.success(T.saved); onDone(); onClose();
    } catch (e) { toast.error(errorMessage(e, t('viewings.action_failed'))); setBusy(false); }
  };
  const ways = [['in-person', t('viewings.type_in_person')], ['virtual', t('viewings.type_virtual')], ['phone-call', t('viewings.type_phone_call')]];
  return (
    <Sheet open onClose={() => { if (!busy) onClose(); }} title={T.add} footer={<Cta busy={busy} off={!ok} onClick={() => void go()}>{T.save}</Cta>}>
      <p className="mb-5 text-[15px] text-ink-muted">{T.addSub}</p>
      <div className="space-y-4">
        <div><label htmlFor="v-l" className={label}>{T.listing}</label><Select id="v-l" value={f.listing} onChange={(e) => set('listing', e.target.value)} className={field}><option value="">{T.choose}</option>{listings.map((x) => <option key={idOf(x)} value={idOf(x)}>{x.title}</option>)}</Select></div>
        <div><label htmlFor="v-n" className={label}>{T.name}</label><input id="v-n" value={f.name} onChange={(e) => set('name', e.target.value)} className={field} /></div>
        <div><label htmlFor="v-p" className={label}>{T.phone}</label><input id="v-p" type="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} className={field} /></div>
        <div><label htmlFor="v-d" className={label}>{T.when}</label><DateTimeInput id="v-d" min={local(new Date())} value={f.at} onChange={(e) => set('at', e.target.value)} className={field} /></div>
        <div className="flex gap-2">{ways.map(([k, text]) => <button key={k} type="button" aria-pressed={f.type === k} onClick={() => set('type', k)} className={cn('h-11 flex-1 rounded-full border text-[14px] font-semibold', f.type === k ? 'border-ink bg-ink text-white' : 'border-line-strong hover:border-ink')}>{text}</button>)}</div>
      </div>
    </Sheet>
  );
}
