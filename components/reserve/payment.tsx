'use client';

// How to pay (Mobile Money or card), chosen in a sheet like the app, and the wait for the
// person's approval on their phone.
import { Loader } from '@/components/brand/Loader';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, ChevronRight } from '@/components/icons';
import apiClient from '@/lib/api';
import { Art } from '@/components/brand/Art';
import { Sheet } from '@/components/brand/Sheet';
import { useAuth } from '@/contexts/AuthContext';
import { useCurrency } from '@/hooks/useCurrency';
import { useAppText } from '@/lib/app-text';
import { checkoutApi, detectOperator, failureText, formatCmPhone, localDigits, type CheckoutPayment, type MomoOperator } from '@/lib/checkout';
import { cn } from '@/lib/utils';
import { primaryBtn, softBtn } from './StayPickers';

export interface PayChoice { method: 'mobile_money' | 'card'; phone: string; operator: MomoOperator | null }
export const payReady = (c: PayChoice) => c.method === 'card' || (/^6\d{8}$/.test(c.phone) && !!c.operator && (!detectOperator(c.phone) || detectOperator(c.phone) === c.operator));

const NAMES: Record<MomoOperator, string> = { mtn_momo: 'MTN Mobile Money', orange_money: 'Orange Money' };
const LOGOS: Record<MomoOperator, string> = { mtn_momo: '/payments/mtn.png', orange_money: '/payments/orange-money.png' };
const Logo = ({ src, className }: { src: string; className?: string }) => <img src={src} alt="" className={cn('h-8 w-11 shrink-0 rounded-lg border border-line bg-white object-contain p-0.5', className)} />;

const TEXT = {
  en: { card: 'Credit or debit card', cardSub: 'You’ll enter your card on our partner’s secure page.', number: 'Mobile Money number', operator: 'Operator', other: 'Another number', wrong: 'Enter a 9-digit Cameroon number starting with 6.', mismatch: 'This number belongs to the other operator.', confirm: 'Confirm on your phone', sent: (a: string, o: string, p: string) => `A request for ${a} was sent via ${o} to +237 ${p}. Approve it with your PIN.`, waiting: 'Waiting for your approval…', check: 'I’ve paid, check now', cancel: 'Cancel the payment', paid: 'Payment confirmed', paidSub: 'Your stay is booked.', see: 'See my booking', expired: 'We didn’t get a confirmation in time. No money was taken.' },
  fr: { card: 'Carte de crédit ou de débit', cardSub: 'Vous saisirez votre carte sur la page sécurisée de notre partenaire.', number: 'Numéro Mobile Money', operator: 'Opérateur', other: 'Un autre numéro', wrong: 'Entrez un numéro camerounais de 9 chiffres commençant par 6.', mismatch: 'Ce numéro appartient à l’autre opérateur.', confirm: 'Confirmez sur votre téléphone', sent: (a: string, o: string, p: string) => `Une demande de ${a} a été envoyée via ${o} au +237 ${p}. Validez-la avec votre code PIN.`, waiting: 'En attente de votre validation…', check: 'J’ai payé, vérifier', cancel: 'Annuler le paiement', paid: 'Paiement confirmé', paidSub: 'Votre séjour est réservé.', see: 'Voir ma réservation', expired: 'Nous n’avons pas reçu de confirmation à temps. Aucun montant n’a été débité.' },
};

interface Saved { phone: string; operator: MomoOperator; isDefault: boolean }
export function usePayChoice(on: boolean) {
  const { user, isAuthenticated } = useAuth() as any;
  const [choice, setChoice] = useState<PayChoice>({ method: 'mobile_money', phone: '', operator: null });
  const [saved, setSaved] = useState<Saved[]>([]);
  useEffect(() => {
    if (!on || !isAuthenticated) return;
    let active = true;
    // The profile's number to start with; the default saved number wins
    const own = localDigits(String(user?.phoneNumber ?? ''));
    const first = (p: string, o: MomoOperator | null) => { if (active) setChoice((c) => (c.phone && c.phone !== own ? c : { ...c, phone: p, operator: o })); };
    if (/^6\d{8}$/.test(own)) first(own, detectOperator(own));
    apiClient.request({ method: 'GET', url: '/users/me/payment-numbers' }).then((r: any) => {
      const list: Saved[] = (Array.isArray(r) ? r : r?.data ?? []).map((x: any) => ({ phone: localDigits(String(x?.phone ?? '')), operator: x?.provider === 'ORANGE' ? 'orange_money' : 'mtn_momo', isDefault: !!x?.isDefault })).filter((x: Saved) => /^6\d{8}$/.test(x.phone));
      if (!active) return;
      setSaved(list);
      const d = list.find((x) => x.isDefault) ?? list[0];
      if (d) first(d.phone, d.operator);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [on, isAuthenticated, user?.phoneNumber]);
  return { choice, setChoice, saved };
}

export function PaymentRow({ choice, onOpen }: { choice: PayChoice; onOpen: () => void }) {
  const { t, lang } = useAppText();
  const T = TEXT[lang];
  const momo = choice.method === 'mobile_money';
  const ok = payReady(choice);
  return (
    <>
      <button type="button" onClick={onOpen} className="mt-4 flex min-h-[72px] w-full items-center gap-4 rounded-[20px] border border-line-strong px-5 py-3 text-left transition-colors hover:border-ink">
        <Logo src={!momo ? '/payments/visa.png' : choice.operator ? LOGOS[choice.operator] : '/payments/mtn.png'} />
        <span className="flex-1 text-[16px] font-semibold">{!momo ? T.card : ok ? NAMES[choice.operator!] : t('reserve.add_momo')}{momo && ok && <span className="block text-[14px] font-normal text-ink-muted">+237 {formatCmPhone(choice.phone)}</span>}</span>
        <ChevronRight className="h-5 w-5" />
      </button>
      <div className="mt-3 flex gap-2" aria-hidden>{['orange-money', 'mtn', 'visa', 'mastercard'].map((l) => <Logo key={l} src={`/payments/${l}.png`} className="h-6 w-9" />)}</div>
    </>
  );
}

export function PaymentSheet({ open, onClose, choice, onSave, saved }: { open: boolean; onClose: () => void; choice: PayChoice; onSave: (c: PayChoice) => void; saved: Saved[] }) {
  const { t, lang } = useAppText();
  const T = TEXT[lang];
  const [d, setD] = useState(choice);
  const [other, setOther] = useState(false);
  useEffect(() => { if (open) { setD(choice); setOther(!saved.some((s) => s.phone === choice.phone)); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const momo = d.method === 'mobile_money';
  const detected = detectOperator(d.phone);
  const wrong = (d.phone.length > 0 && d.phone[0] !== '6') ? T.wrong : detected && d.operator && detected !== d.operator ? T.mismatch : null;
  const option = (key: string, on: boolean, logo: string, title: string, sub: string, pick: () => void) => (
    <button key={key} type="button" role="radio" aria-checked={on} onClick={pick} className={cn('flex w-full items-center gap-4 rounded-[20px] border px-4 py-3.5 text-left', on ? 'border-ink ring-1 ring-ink' : 'border-line-strong hover:border-field')}>
      <Logo src={logo} /><span className="flex-1"><span className="block text-[16px] font-semibold text-ink">{title}</span>{sub && <span className="block text-[14px] text-ink-muted">{sub}</span>}</span>
      <span className={cn('flex h-6 w-6 items-center justify-center rounded-full border-2', on ? 'border-ink bg-ink' : 'border-field')}>{on && <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />}</span>
    </button>
  );
  return (
    <Sheet open={open} onClose={onClose} title={t('reserve.payment_method')} footer={<button type="button" disabled={!payReady(d)} onClick={() => { onSave(d); onClose(); }} className={primaryBtn}>{t('reserve.save')}</button>}>
      <div role="radiogroup" className="space-y-3 pt-1">
        {saved.map((s) => option(s.phone, momo && !other && d.phone === s.phone, LOGOS[s.operator], NAMES[s.operator], `+237 ${formatCmPhone(s.phone)}`, () => { setOther(false); setD({ method: 'mobile_money', phone: s.phone, operator: s.operator }); }))}
        {option('momo', momo && other, LOGOS[d.operator ?? 'orange_money'], saved.length ? T.other : 'Mobile Money', 'MTN, Orange', () => { setOther(true); setD((c) => ({ method: 'mobile_money', phone: saved.some((s) => s.phone === c.phone) ? '' : c.phone, operator: saved.some((s) => s.phone === c.phone) ? null : c.operator })); })}
        {momo && other && (
          <div className="rounded-[20px] bg-surface-alt p-4">
            <label className="text-[14px] font-semibold text-ink">{T.number}
              <span className="mt-2 flex h-[52px] items-center rounded-2xl border border-field bg-white focus-within:border-ink focus-within:ring-1 focus-within:ring-ink"><span className="border-r border-line px-4 text-[16px] font-normal text-ink-muted">+237</span>
                <input inputMode="numeric" autoComplete="tel-national" value={formatCmPhone(d.phone)} placeholder="6 XX XX XX XX" className="h-full min-w-0 flex-1 rounded-r-2xl bg-transparent px-4 text-[16px] font-normal outline-none"
                  onChange={(e) => { const p = localDigits(e.target.value); setD((c) => ({ ...c, phone: p, operator: detectOperator(p) ?? (p ? c.operator : null) })); }} /></span>
            </label>
            <div className="mt-3 flex gap-2" role="group" aria-label={T.operator}>
              {(['orange_money', 'mtn_momo'] as MomoOperator[]).map((o) => <button key={o} type="button" aria-pressed={d.operator === o} onClick={() => setD((c) => ({ ...c, operator: o }))} className={cn('flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl border bg-white text-[14px] font-semibold text-ink', d.operator === o ? 'border-ink ring-1 ring-ink' : 'border-line-strong')}><Logo src={LOGOS[o]} className="h-6 w-8 border-0" />{o === 'mtn_momo' ? 'MTN' : 'Orange'}</button>)}
            </div>
            {wrong && <p role="alert" className="mt-2 text-[14px] text-destructive">{wrong}</p>}
          </div>
        )}
        {option('card', !momo, '/payments/visa.png', T.card, T.cardSub, () => setD((c) => ({ ...c, method: 'card' })))}
      </div>
    </Sheet>
  );
}

/** Follows a Mobile Money request until it's paid, refused or too late */
export function PaymentWait({ payment, phone, onDone, onFailed }: { payment: CheckoutPayment | null; phone: string; onDone: () => void; onFailed: (why: string | null) => void }) {
  const { lang } = useAppText();
  const T = TEXT[lang];
  const { formatMoney } = useCurrency();
  const [paid, setPaid] = useState(false);
  const failed = useRef(onFailed);
  failed.current = onFailed;
  const id = payment?.id;
  const settle = useCallback((p: CheckoutPayment) => {
    if (p.status === 'paid') setPaid(true);
    else if (p.status === 'failed') failed.current(failureText(p.failureReason, lang));
    else if (p.status === 'expired') failed.current(T.expired);
  }, [lang, T.expired]);
  const check = useCallback(() => { if (id) checkoutApi.get(id).then(settle).catch(() => undefined); }, [id, settle]);
  useEffect(() => {
    if (!payment || paid) return;
    if (payment.status !== 'pending') { settle(payment); return; }
    const timer = setInterval(check, 3000);
    return () => clearInterval(timer);
  }, [payment, paid, check, settle]);
  const stop = () => { if (paid) { onDone(); return; } if (id) checkoutApi.cancel(id).catch(() => undefined); onFailed(null); };
  return (
    <Sheet open={!!payment} onClose={stop} title={paid ? T.paid : T.confirm}
      footer={paid ? <button type="button" onClick={onDone} className={primaryBtn}>{T.see}</button> : <div className="flex flex-col gap-2"><button type="button" onClick={check} className={softBtn}>{T.check}</button><button type="button" onClick={stop} className="h-10 text-[15px] font-semibold text-ink-muted hover:text-ink">{T.cancel}</button></div>}>
      <div className="flex flex-col items-center py-4 text-center" aria-live="polite">
        <Art name={paid ? 'key' : 'phone'} size={104} />
        <p className="mt-5 text-[16px] leading-6 text-ink">{paid ? T.paidSub : T.sent(formatMoney(payment?.amount ?? 0), payment?.operator ? NAMES[payment.operator] : 'Mobile Money', formatCmPhone(phone))}</p>
        {!paid && <p className="mt-4 flex items-center gap-2 text-[14px] text-ink-muted"><Loader className="text-current" />{T.waiting}</p>}
      </div>
    </Sheet>
  );
}
