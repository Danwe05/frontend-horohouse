'use client';

// Mobile Money numbers saved on the account (up to 5), as in the app. The checkout window
// starts from the default one.
import { Loader } from '@/components/brand/Loader';
import { useCallback, useEffect, useState } from 'react';
import { Trash2 } from '@/components/icons';
import { Sheet } from '@/components/brand/Sheet';
import { useAppText } from '@/lib/app-text';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import apiClient from '@/lib/api';
import { useLanguage } from '@/contexts/LanguageContext';
import { detectOperator, formatCmPhone, localDigits } from '@/lib/checkout';
import { errorMessage } from '@/lib/stay';
import { cn } from '@/lib/utils';
import { isEarner } from './me';
import { blackBtn, Confirm, field, Item, LinkItem, List, quietBtn, Skeleton, smallBtn } from './ui';

type Provider = 'MTN' | 'ORANGE';
interface PaymentNumber { _id: string; phone: string; provider: Provider; label?: string; isDefault: boolean }
const MAX = 5;

const TEXT = {
  en: {
    title: 'Payment numbers', sub: 'Save your Mobile Money numbers to pay faster. The default one is filled in for you.',
    add: 'Add a number', phone: 'Mobile Money number', label: 'Name (optional)', labelPh: 'Mine, work…', operator: 'Operator',
    bad: 'Enter a 9-digit Cameroon number starting with 6.', mismatch: 'This number belongs to the other operator.',
    save: 'Save', cancel: 'Cancel', none: 'No number saved yet.', def: 'Default', makeDefault: 'Make default', remove: 'Remove',
    removeConfirm: 'Remove this number?', max: `You can save up to ${MAX} numbers.`, error: 'Something went wrong', wallet: 'Earnings and payouts', walletSub: 'Your balance, money on hold and withdrawals', history: 'Payment history', more: 'Show more', retry: 'Retry',
    types: { booking: 'Booking', subscription: 'Plan', listing_fee: 'Listing fee', boost_listing: 'Boost', commission: 'Commission', refund: 'Refund', payout: 'Payout', digital_service: 'Service' } as Record<string, string>,
  },
  fr: {
    title: 'Numéros de paiement', sub: 'Enregistrez vos numéros Mobile Money pour payer plus vite. Le numéro par défaut est pré-rempli.',
    add: 'Ajouter un numéro', phone: 'Numéro Mobile Money', label: 'Nom (facultatif)', labelPh: 'Le mien, travail…', operator: 'Opérateur',
    bad: 'Entrez un numéro camerounais de 9 chiffres commençant par 6.', mismatch: 'Ce numéro appartient à l’autre opérateur.',
    save: 'Enregistrer', cancel: 'Annuler', none: 'Aucun numéro enregistré.', def: 'Par défaut', makeDefault: 'Définir par défaut', remove: 'Retirer',
    removeConfirm: 'Retirer ce numéro ?', max: `Vous pouvez enregistrer jusqu’à ${MAX} numéros.`, error: 'Une erreur est survenue', wallet: 'Revenus et virements', walletSub: 'Votre solde, l’argent en attente et les retraits', history: 'Historique des paiements', more: 'Voir plus', retry: 'Réessayer',
    types: { booking: 'Réservation', subscription: 'Formule', listing_fee: 'Frais d’annonce', boost_listing: 'Boost', commission: 'Commission', refund: 'Remboursement', payout: 'Virement', digital_service: 'Service' } as Record<string, string>,
  },
};

const unwrap = (r: any) => (r && !Array.isArray(r) && r.data !== undefined ? r.data : r);

export default function Payments() {
  const { user } = useAuth() as any;
  const [removing, setRemoving] = useState<PaymentNumber | null>(null);
  const { language } = useLanguage();
  const T = language === 'fr' ? TEXT.fr : TEXT.en;
  const [rows, setRows] = useState<PaymentNumber[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [phone, setPhone] = useState('');
  const [provider, setProvider] = useState<Provider | null>(null);
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (r: any) => { const x = unwrap(r); setRows(Array.isArray(x) ? x : []); };
  const load = useCallback(() => {
    apiClient.request({ method: 'GET', url: '/users/me/payment-numbers' }).then(set).catch(() => setRows([]));
  }, []);
  useEffect(() => { load(); }, [load]);

  const act = async (fn: () => Promise<any>) => {
    setBusy(true);
    try { set(await fn()); } catch (e) { toast.error(errorMessage(e, T.error)); } finally { setBusy(false); }
  };

  const detected = detectOperator(phone);
  const detectedProvider: Provider | null = detected === 'mtn_momo' ? 'MTN' : detected === 'orange_money' ? 'ORANGE' : null;
  const ok = phone.length === 9 && phone[0] === '6';
  const mismatch = !!detectedProvider && !!provider && detectedProvider !== provider;

  const save = () => act(async () => {
    const r = await apiClient.request({
      method: 'POST', url: '/users/me/payment-numbers',
      data: { phone, provider, ...(label.trim() ? { label: label.trim() } : {}), ...(rows?.length ? {} : { makeDefault: true }) },
    });
    setAdding(false); setPhone(''); setLabel(''); setProvider(null);
    return r;
  });

  return (
    <>
      {isEarner(user?.role) && <List><LinkItem art="coins" title={T.wallet} sub={T.walletSub} href={`/${language}/dashboard/earnings`} /></List>}
      <List title={T.title}>
        {rows === null ? <div className="p-5"><Skeleton rows={1} height={48} /></div>
          : rows.length === 0 ? <Item art="phone" title={T.none} sub={T.sub} />
            : rows.map((n) => (
              <Item key={n._id} title={`+237 ${formatCmPhone(n.phone)}`} sub={[n.provider === 'MTN' ? 'MTN Mobile Money' : 'Orange Money', n.label].filter(Boolean).join(' · ')}>
                {n.isDefault
                  ? <span className="rounded-full bg-ink px-3 py-1 text-[12px] font-semibold text-white">{T.def}</span>
                  : <button type="button" disabled={busy} onClick={() => void act(() => apiClient.request({ method: 'PATCH', url: `/users/me/payment-numbers/${n._id}/default`, data: {} }))} className={smallBtn}>{T.makeDefault}</button>}
                <button type="button" disabled={busy} aria-label={T.remove} onClick={() => setRemoving(n)} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-surface-hover"><Trash2 className="h-[18px] w-[18px]" /></button>
              </Item>
            ))}
      </List>
      {rows && (rows.length >= MAX
        ? <p className="mt-4 text-[14px] text-ink-muted">{T.max}</p>
        : <button type="button" onClick={() => setAdding(true)} className={cn(quietBtn, 'mt-4')}>{T.add}</button>)}

      <History T={T} />

      <Confirm open={!!removing} onClose={() => setRemoving(null)} title={T.removeConfirm} body={removing ? `+237 ${formatCmPhone(removing.phone)}` : ''} yes={T.remove} no={T.cancel} danger
        onYes={async () => { const n = removing; if (n) await act(() => apiClient.request({ method: 'DELETE', url: `/users/me/payment-numbers/${n._id}` })); setRemoving(null); }} />

      <Sheet open={adding} onClose={() => { if (!busy) setAdding(false); }} title={T.add}>
        <form onSubmit={(e) => { e.preventDefault(); if (ok && provider && !mismatch) void save(); }} className="space-y-5">
          <div>
            <label htmlFor="momo" className="mb-2 block text-[14px] font-semibold">{T.phone}</label>
            <div className="flex h-[52px] items-center rounded-2xl border border-field px-4 focus-within:border-ink focus-within:ring-1 focus-within:ring-ink">
              <span className="text-[16px] text-ink-muted">+237</span>
              <input id="momo" inputMode="numeric" autoComplete="tel-national" value={formatCmPhone(phone)} placeholder="6 XX XX XX XX"
                onChange={(e) => { const d = localDigits(e.target.value).slice(0, 9); setPhone(d); const op = detectOperator(d); if (op) setProvider(op === 'mtn_momo' ? 'MTN' : 'ORANGE'); }}
                className="h-full flex-1 bg-transparent px-2 text-[16px] outline-none placeholder:text-ink-faint" />
            </div>
            {phone.length > 0 && !ok && <p className="mt-1.5 text-[13px] text-destructive">{T.bad}</p>}
          </div>
          <div>
            <p className="mb-2 text-[14px] font-semibold">{T.operator}</p>
            <div className="flex gap-2">
              {(['MTN', 'ORANGE'] as Provider[]).map((p) => <button key={p} type="button" aria-pressed={provider === p} onClick={() => setProvider(p)} className={cn('h-11 flex-1 rounded-full border text-[14px] font-semibold', provider === p ? 'border-ink bg-ink text-white' : 'border-line-strong')}>{p === 'MTN' ? 'MTN MoMo' : 'Orange Money'}</button>)}
            </div>
            {mismatch && <p className="mt-1.5 text-[13px] text-destructive">{T.mismatch}</p>}
          </div>
          <div>
            <label htmlFor="momo-label" className="mb-2 block text-[14px] font-semibold">{T.label}</label>
            <input id="momo-label" value={label} maxLength={30} onChange={(e) => setLabel(e.target.value)} placeholder={T.labelPh} className={field} />
          </div>
          <button disabled={!ok || !provider || mismatch || busy} className={cn(blackBtn, 'w-full')}>{busy && <Loader className="text-current" />}{T.save}</button>
        </form>
      </Sheet>
    </>
  );
}

const STATUS_KEYS: Record<string, string> = { success: 'paid', failed: 'failed', cancelled: 'cancelled', refunded: 'refunded', processing: 'processing' };

/** What was paid and refunded, newest first */
function History({ T }: { T: (typeof TEXT)['en'] }) {
  const { t, locale } = useAppText();
  const [items, setItems] = useState<any[] | null>(null);
  const [page, setPage] = useState({ now: 1, all: 1 });
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const get = useCallback(async (n: number) => {
    setBusy(true); setFailed(false);
    try {
      const r: any = await apiClient.getUserTransactions({ page: n, limit: 15 });
      const l = r?.transactions ?? [];
      setItems((p) => (n === 1 ? l : [...(p ?? []), ...l]));
      setPage({ now: n, all: r?.totalPages ?? 1 });
    } catch { setFailed(true); } finally { setBusy(false); }
  }, []);
  useEffect(() => { void get(1); }, [get]);
  const status = (s: string) => {
    const label: Record<string, string> = { paid: t('payments.status_paid'), failed: t('payments.status_failed'), cancelled: t('payments.status_cancelled'), refunded: t('payments.status_refunded'), processing: t('payments.status_processing') };
    return label[STATUS_KEYS[s] ?? ''] ?? t('payments.status_pending');
  };
  return (
    <>
      <List title={T.history}>
        {failed && !items ? <Item art="wifi" title={T.error}><button type="button" onClick={() => void get(1)} className={smallBtn}>{T.retry}</button></Item>
          : !items ? <div className="p-5"><Skeleton rows={3} height={48} /></div>
            : items.length === 0 ? <Item art="clipboard" title={t('payments.no_payments')} />
              : items.map((x) => (
                <Item key={x._id} title={T.types[x.type] ?? x.description ?? T.types.digital_service} sub={`${new Date(x.completedAt ?? x.createdAt).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })} · ${status(x.status)}`} bad={x.status === 'failed'}>
                  {/* The amount as it was charged, whatever currency the site shows */}
                  <span className={cn('text-[16px] font-semibold', ['failed', 'cancelled'].includes(x.status) && 'text-ink-faint line-through')}>{Math.round(x.amount || 0).toLocaleString(locale)} {x.currency === 'XAF' || !x.currency ? 'FCFA' : x.currency}</span>
                </Item>
              ))}
      </List>
      {items && page.now < page.all && <button type="button" disabled={busy} onClick={() => void get(page.now + 1)} className={cn(quietBtn, 'mt-4')}>{busy && <Loader className="text-current" />}{T.more}</button>}
    </>
  );
}
