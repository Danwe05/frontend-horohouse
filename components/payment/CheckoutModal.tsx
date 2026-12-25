'use client';

// Pay for a booking, a plan, a boost… with Mobile Money or a card, like the app's payment
// screens. Mobile Money: the person approves the request on their phone while this window
// waits. Card: the partner's secure page opens, then /payment/checkout takes over.
import { Loader } from '@/components/brand/Loader';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, CreditCard, Gift, ShieldCheck, Smartphone } from '@/components/icons';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCurrency } from '@/hooks/useCurrency';
import {
  checkoutApi, checkoutError, checkoutReturnUrl, detectOperator, failureText, formatCmPhone, localDigits,
  type CheckoutPayment, type CheckoutQuote, type MomoOperator, type PurchaseTarget,
} from '@/lib/checkout';
import { cn } from '@/lib/utils';
import apiClient from '@/lib/api';

const POLL_MS = 3000;

const OPERATORS: { id: MomoOperator; name: string }[] = [
  { id: 'mtn_momo', name: 'MTN Mobile Money' },
  { id: 'orange_money', name: 'Orange Money' },
];

const TEXT = {
  en: {
    title: 'Payment', total: 'Total', credit: 'Use a free boost from my plan', creditSub: (n: number) => (n === -1 ? 'Unlimited on your plan' : `${n} left this month`), useCredit: 'Use my free boost', creditDone: 'Your boost is on', momo: 'Mobile Money', momoSub: 'MTN or Orange, approved on your phone',
    card: 'Credit or debit card', cardSub: 'Visa, Mastercard',
    phone: 'Mobile Money number', operator: 'Operator', badPhone: 'Enter a 9-digit Cameroon number starting with 6.',
    mismatch: 'This number belongs to the other operator.',
    cardNote: 'You’ll enter your card on our partner’s secure page. HoroHouse never sees your card number. Your bank may ask you to confirm.',
    pay: (a: string) => `Pay ${a}`, starting: 'Starting the payment…',
    confirmTitle: 'Confirm on your phone',
    confirmBody: (a: string, op: string, p: string) => `A request for ${a} was sent via ${op} to +237 ${p}. Approve it with your PIN.`,
    waiting: 'Waiting for your approval…', checkNow: 'I’ve paid — check now', cancel: 'Cancel',
    paidTitle: 'Payment confirmed', paidBody: (a: string) => `${a} received.`, done: 'Continue',
    failedTitle: 'Payment failed', failedBody: 'The payment was declined. Check your balance or PIN, then try again.',
    expiredTitle: 'The request expired', expiredBody: 'We didn’t get a confirmation in time. No money was taken.',
    tryAgain: 'Try again', startFailed: 'The payment could not start. Try again.', secure: 'Secure payment by CamerPay',
  },
  fr: {
    title: 'Paiement', total: 'Total', credit: 'Utiliser un boost offert par ma formule', creditSub: (n: number) => (n === -1 ? 'Illimités avec votre formule' : `${n} restant(s) ce mois-ci`), useCredit: 'Utiliser mon boost offert', creditDone: 'Votre boost est actif', momo: 'Mobile Money', momoSub: 'MTN ou Orange, validé sur votre téléphone',
    card: 'Carte de crédit ou de débit', cardSub: 'Visa, Mastercard',
    phone: 'Numéro Mobile Money', operator: 'Opérateur', badPhone: 'Entrez un numéro camerounais de 9 chiffres commençant par 6.',
    mismatch: 'Ce numéro appartient à l’autre opérateur.',
    cardNote: 'Vous saisirez votre carte sur la page sécurisée de notre partenaire. HoroHouse ne voit jamais votre numéro de carte. Votre banque peut demander une confirmation.',
    pay: (a: string) => `Payer ${a}`, starting: 'Démarrage du paiement…',
    confirmTitle: 'Confirmez sur votre téléphone',
    confirmBody: (a: string, op: string, p: string) => `Une demande de ${a} a été envoyée via ${op} au +237 ${p}. Validez-la avec votre code PIN.`,
    waiting: 'En attente de votre validation…', checkNow: 'J’ai payé — vérifier', cancel: 'Annuler',
    paidTitle: 'Paiement confirmé', paidBody: (a: string) => `${a} reçus.`, done: 'Continuer',
    failedTitle: 'Échec du paiement', failedBody: 'Le paiement a été refusé. Vérifiez votre solde ou votre code PIN, puis réessayez.',
    expiredTitle: 'La demande a expiré', expiredBody: 'Nous n’avons pas reçu de confirmation à temps. Aucun montant n’a été débité.',
    tryAgain: 'Réessayer', startFailed: 'Le paiement n’a pas pu démarrer. Réessayez.', secure: 'Paiement sécurisé par CamerPay',
  },
};

type Step = 'choose' | 'starting' | 'waiting' | 'paid' | 'failed' | 'expired';

export interface CheckoutModalProps {
  open: boolean;
  onClose: () => void;
  /** Amount shown before paying (the server charges its own price) */
  amount: number;
  /** "2 nights in Kribi", "Pro plan · monthly"… */
  label?: string;
  /** A booking, or something else to buy */
  target: { bookingId: string } | PurchaseTarget;
  onPaid?: (payment: CheckoutPayment) => void;
}

export default function CheckoutModal({ open, onClose, amount, label, target, onPaid }: CheckoutModalProps) {
  const { user } = useAuth() as any;
  const { language } = useLanguage();
  const { formatMoney } = useCurrency();
  const T = language === 'fr' ? TEXT.fr : TEXT.en;

  const [method, setMethod] = useState<'mobile_money' | 'card' | 'plan_credit'>('mobile_money');
  // Purchases: the server's price, and whether a free plan boost can pay it
  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const targetKey = JSON.stringify(target);
  const [phone, setPhone] = useState('');
  const [operator, setOperator] = useState<MomoOperator | null>(null);
  const [step, setStep] = useState<Step>('choose');
  const [error, setError] = useState<string | null>(null);
  const [payment, setPayment] = useState<CheckoutPayment | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };

  // Fresh each time it opens; the profile's number as a start
  useEffect(() => {
    if (!open) { stopPolling(); return; }
    setStep('choose');
    setError(null);
    setPayment(null);
    setQuote(null);
    setMethod('mobile_money');
    if ('purpose' in target) {
      checkoutApi.quote(target).then((q) => {
        setQuote(q);
        if (q.canUsePlanCredit) setMethod('plan_credit');
      }).catch(() => undefined);
    }
    const p = localDigits(String(user?.phoneNumber ?? user?.phone ?? ''));
    setPhone(p.length === 9 && p[0] === '6' ? p : '');
    setOperator(p.length === 9 ? detectOperator(p) : null);
    // The default saved Mobile Money number wins over the profile's
    apiClient.request({ method: 'GET', url: '/users/me/payment-numbers' }).then((r: any) => {
      const rows = Array.isArray(r) ? r : Array.isArray(r?.data) ? r.data : [];
      const def = rows.find((x: any) => x?.isDefault) ?? rows[0];
      const d = localDigits(String(def?.phone ?? ''));
      if (d.length === 9) {
        setPhone(d);
        setOperator(def.provider === 'ORANGE' ? 'orange_money' : def.provider === 'MTN' ? 'mtn_momo' : detectOperator(d));
      }
    }).catch(() => undefined);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user?.phoneNumber, user?.phone, targetKey]);

  useEffect(() => stopPolling, []);

  const settle = useCallback((p: CheckoutPayment) => {
    setPayment(p);
    if (p.status === 'paid') {
      stopPolling();
      setStep('paid');
      onPaid?.(p);
    } else if (p.status === 'failed') {
      stopPolling();
      setStep('failed');
    } else if (p.status === 'expired') {
      stopPolling();
      setStep('expired');
    }
  }, [onPaid]);

  const check = useCallback(async (id: string) => {
    try { settle(await checkoutApi.get(id)); } catch { /* keep waiting */ }
  }, [settle]);

  const detected = detectOperator(phone);
  const phoneOk = phone.length === 9 && phone[0] === '6';
  const mismatch = !!detected && !!operator && detected !== operator;
  const ready = method === 'card' || method === 'plan_credit' || (phoneOk && !!operator && !mismatch);

  const start = async () => {
    if (!ready) return;
    setStep('starting');
    setError(null);
    try {
      const p = await checkoutApi.create({
        ...target,
        method,
        ...(method === 'mobile_money' ? { operator: operator!, phone } : {}),
        returnUrl: checkoutReturnUrl(language),
      });
      setPayment(p);
      if (p.status !== 'pending') { settle(p); return; }
      if (p.payUrl) { window.location.href = p.payUrl; return; }
      setStep('waiting');
      stopPolling();
      timer.current = setInterval(() => void check(p.id), POLL_MS);
    } catch (e) {
      setError(checkoutError(e, T.startFailed));
      setStep('choose');
    }
  };

  const close = async () => {
    stopPolling();
    // Stop a Mobile Money request nobody will approve now
    if (step === 'waiting' && payment?.status === 'pending') {
      checkoutApi.cancel(payment.id).catch(() => undefined);
    }
    onClose();
  };

  const opName = (id?: MomoOperator | null) => OPERATORS.find((o) => o.id === id)?.name ?? 'Mobile Money';
  const shown = quote?.amount ?? amount;
  const money = formatMoney(payment?.amount ?? shown);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) void close(); }}>
      <DialogContent className="sm:max-w-[460px] p-0 rounded-2xl overflow-hidden">
        <div className="p-6 sm:p-8">
          <DialogTitle className="text-[22px] font-semibold text-ink mb-1">{T.title}</DialogTitle>
          <div className="flex items-baseline justify-between gap-4 pb-5 mb-5 border-b border-line">
            <span className="text-[15px] text-ink-muted truncate">{label ?? T.total}</span>
            <span className="text-[20px] font-semibold text-ink whitespace-nowrap">{method === 'plan_credit' ? formatMoney(0) : formatMoney(shown)}</span>
          </div>

          {(step === 'choose' || step === 'starting') && (
            <>
              <div className="space-y-3 mb-5" role="radiogroup">
                {([
                  ...(quote?.canUsePlanCredit ? [{ id: 'plan_credit', icon: Gift, title: T.credit, sub: T.creditSub(quote.planBoostsLeft) }] : []),
                  { id: 'mobile_money', icon: Smartphone, title: T.momo, sub: T.momoSub },
                  { id: 'card', icon: CreditCard, title: T.card, sub: T.cardSub },
                ] as { id: 'mobile_money' | 'card' | 'plan_credit'; icon: typeof Gift; title: string; sub: string }[]).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={method === m.id}
                    onClick={() => setMethod(m.id)}
                    className={cn(
                      'w-full flex items-center gap-4 p-4 rounded-2xl border text-left transition-colors',
                      method === m.id ? 'border-ink ring-1 ring-ink' : 'border-line hover:border-ink',
                    )}
                  >
                    <m.icon className="w-6 h-6 stroke-[1.5] text-ink" />
                    <span className="flex-1">
                      <span className="block text-[16px] font-medium text-ink">{m.title}</span>
                      <span className="block text-[14px] text-ink-muted">{m.sub}</span>
                    </span>
                  </button>
                ))}
              </div>

              {method === 'mobile_money' && (
                <div className="space-y-4 mb-5">
                  <label className="block">
                    <span className="text-[14px] font-medium text-ink">{T.phone}</span>
                    <div className="mt-1 flex items-center h-12 border border-field rounded-2xl focus-within:ring-2 focus-within:ring-ink overflow-hidden">
                      <span className="px-3 text-[16px] text-ink-muted border-r border-line h-full flex items-center">+237</span>
                      <input
                        inputMode="numeric"
                        autoComplete="tel-national"
                        value={formatCmPhone(phone)}
                        onChange={(e) => {
                          const d = localDigits(e.target.value);
                          setPhone(d);
                          const op = detectOperator(d);
                          if (op) setOperator(op);
                          else if (!d) setOperator(null);
                        }}
                        placeholder="6 XX XX XX XX"
                        className="flex-1 h-full px-3 text-[16px] text-ink outline-none"
                      />
                    </div>
                  </label>
                  {phone.length > 0 && (phone[0] !== '6' || (phone.length === 9 && !phoneOk)) && (
                    <p className="text-[14px] text-[#C2410C]">{T.badPhone}</p>
                  )}
                  <div>
                    <span className="text-[14px] font-medium text-ink">{T.operator}</span>
                    <div className="mt-1 grid grid-cols-2 gap-2">
                      {OPERATORS.map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => setOperator(o.id)}
                          aria-pressed={operator === o.id}
                          className={cn(
                            'h-11 rounded-2xl border text-[14px] font-medium',
                            operator === o.id ? 'border-ink ring-1 ring-ink text-ink' : 'border-line text-ink-muted',
                          )}
                        >
                          {o.name}
                        </button>
                      ))}
                    </div>
                    {mismatch && <p className="text-[14px] text-[#C2410C] mt-2">{T.mismatch}</p>}
                  </div>
                </div>
              )}

              {method === 'card' && <p className="text-[14px] text-ink-muted mb-5">{T.cardNote}</p>}

              {error && (
                <p className="flex items-start gap-2 text-[14px] text-[#C2410C] mb-4" role="alert">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />{error}
                </p>
              )}

              <button
                type="button"
                onClick={start}
                disabled={!ready || step === 'starting'}
                className="w-full h-12 rounded-2xl bg-ink hover:bg-black text-white font-semibold text-[16px] disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {step === 'starting' ? <><Loader className="text-current" />{T.starting}</> : (method === 'plan_credit' ? T.useCredit : T.pay(formatMoney(shown)))}
              </button>
              <p className="flex items-center justify-center gap-1.5 text-[13px] text-ink-muted mt-3">
                <ShieldCheck className="w-4 h-4" />{T.secure}
              </p>
            </>
          )}

          {step === 'waiting' && payment && (
            <div className="text-center py-2">
              <Smartphone className="w-10 h-10 mx-auto text-ink mb-3" />
              <h3 className="text-[18px] font-semibold text-ink">{T.confirmTitle}</h3>
              <p className="text-[15px] text-ink-muted mt-2">
                {T.confirmBody(money, opName(payment.operator ?? operator), formatCmPhone(phone))}
              </p>
              <p className="flex items-center justify-center gap-2 text-[14px] text-ink-muted mt-5">
                <Loader className="text-current" />{T.waiting}
              </p>
              <div className="flex flex-col gap-2 mt-6">
                <button onClick={() => check(payment.id)} className="h-11 rounded-2xl border border-ink font-semibold text-[15px] text-ink hover:bg-surface-alt">{T.checkNow}</button>
                <button onClick={() => void close()} className="h-10 text-[15px] font-semibold text-ink-muted hover:text-ink">{T.cancel}</button>
              </div>
            </div>
          )}

          {step === 'paid' && (
            <div className="text-center py-2" role="status">
              <CheckCircle2 className="w-12 h-12 mx-auto text-[#008A05] mb-3" />
              <h3 className="text-[18px] font-semibold text-ink">{payment?.method === 'plan_credit' ? T.creditDone : T.paidTitle}</h3>
              {payment?.method !== 'plan_credit' && <p className="text-[15px] text-ink-muted mt-2">{T.paidBody(money)}</p>}
              <button onClick={onClose} className="mt-6 w-full h-12 rounded-2xl bg-ink hover:bg-black text-white font-semibold">{T.done}</button>
            </div>
          )}

          {(step === 'failed' || step === 'expired') && (
            <div className="text-center py-2" role="alert">
              <AlertCircle className="w-12 h-12 mx-auto text-[#C2410C] mb-3" />
              <h3 className="text-[18px] font-semibold text-ink">{step === 'failed' ? T.failedTitle : T.expiredTitle}</h3>
              <p className="text-[15px] text-ink-muted mt-2">
                {step === 'failed' ? failureText(payment?.failureReason, language) : T.expiredBody}
              </p>
              <button onClick={() => setStep('choose')} className="mt-6 w-full h-12 rounded-2xl bg-ink hover:bg-black text-white font-semibold">{T.tryAgain}</button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
