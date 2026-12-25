'use client';

// Back from the card partner's page (or a reload while waiting): follows the payment until
// the server confirms it, then points to what was bought. Same states as the app's
// waiting screen.
import { Loader } from '@/components/brand/Loader';
import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { AlertCircle, CheckCircle2 } from '@/components/icons';
import { useAuth } from '@/contexts/AuthContext';
import { useCurrency } from '@/hooks/useCurrency';
import { checkoutApi, failureText, type CheckoutPayment } from '@/lib/checkout';

const POLL_MS = 3000;
// Stop asking after 5 minutes; the person can still check again
const MAX_WAIT_MS = 5 * 60 * 1000;

const TEXT = {
  en: {
    checking: 'Confirming your payment…', checkingSub: 'We’re waiting for your bank or operator to confirm. This usually takes a few seconds.',
    paid: 'Payment confirmed', paidSub: (a: string) => `${a} received.`,
    plan: 'Your plan is active', boost: 'Your listing is boosted',
    failed: 'Payment failed', expired: 'The request expired', expiredSub: 'We didn’t get a confirmation in time. No money was taken.',
    slow: 'We’re still checking your payment', slowSub: 'If money was taken, it will show here once confirmed. You can check again.',
    checkAgain: 'Check again', openBooking: 'See your booking', openPlans: 'See your plan', openBoosts: 'See your boosts',
    home: 'Back to HoroHouse', missing: 'This payment link is incomplete.', signIn: 'Sign in to see this payment.',
  },
  fr: {
    checking: 'Confirmation de votre paiement…', checkingSub: 'Nous attendons la confirmation de votre banque ou de votre opérateur. Cela prend généralement quelques secondes.',
    paid: 'Paiement confirmé', paidSub: (a: string) => `${a} reçus.`,
    plan: 'Votre formule est active', boost: 'Votre annonce est boostée',
    failed: 'Échec du paiement', expired: 'La demande a expiré', expiredSub: 'Nous n’avons pas reçu de confirmation à temps. Aucun montant n’a été débité.',
    slow: 'Nous vérifions encore votre paiement', slowSub: 'Si un montant a été débité, il apparaîtra ici une fois confirmé. Vous pouvez vérifier à nouveau.',
    checkAgain: 'Vérifier à nouveau', openBooking: 'Voir votre réservation', openPlans: 'Voir votre formule', openBoosts: 'Voir vos boosts',
    home: 'Retour à HoroHouse', missing: 'Ce lien de paiement est incomplet.', signIn: 'Connectez-vous pour voir ce paiement.',
  },
};

function CheckoutReturn() {
  const { locale } = useParams<{ locale: string }>();
  const params = useSearchParams();
  const paymentId = params.get('paymentId') ?? '';
  const { isAuthenticated, isLoading } = useAuth() as any;
  const { formatMoney } = useCurrency();
  const T = locale === 'fr' ? TEXT.fr : TEXT.en;

  const [payment, setPayment] = useState<CheckoutPayment | null>(null);
  const [slow, setSlow] = useState(false);
  const started = useRef(Date.now());
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = () => { if (timer.current) clearInterval(timer.current); timer.current = null; };

  const check = useCallback(async () => {
    if (!paymentId) return;
    try {
      const p = await checkoutApi.get(paymentId);
      setPayment(p);
      if (p.status !== 'pending') stop();
    } catch { /* keep trying */ }
    if (Date.now() - started.current > MAX_WAIT_MS) { setSlow(true); stop(); }
  }, [paymentId]);

  useEffect(() => {
    if (!paymentId || isLoading || !isAuthenticated) return;
    started.current = Date.now();
    setSlow(false);
    void check();
    timer.current = setInterval(() => void check(), POLL_MS);
    return stop;
  }, [paymentId, isLoading, isAuthenticated, check]);

  const again = () => {
    setSlow(false);
    started.current = Date.now();
    stop();
    void check();
    timer.current = setInterval(() => void check(), POLL_MS);
  };

  const base = `/${locale}`;
  const next = (() => {
    if (!payment) return null;
    if (payment.bookingId) return { href: `${base}/trips/${payment.bookingId}`, label: T.openBooking };
    if (payment.purpose === 'subscription') return { href: `${base}/dashboard/subscriptions`, label: T.openPlans };
    if (payment.purpose === 'boost') return { href: `${base}/dashboard/boosts`, label: T.openBoosts };
    return null;
  })();

  let icon: React.ReactNode = <Loader size="large" />;
  let title = T.checking;
  let sub: string = T.checkingSub;
  if (!paymentId) { icon = <AlertCircle className="w-12 h-12 text-[#C2410C]" />; title = T.missing; sub = ''; }
  else if (!isLoading && !isAuthenticated) { icon = <AlertCircle className="w-12 h-12 text-[#C2410C]" />; title = T.signIn; sub = ''; }
  else if (payment?.status === 'paid') {
    icon = <CheckCircle2 className="w-12 h-12 text-[#008A05]" />;
    title = payment.purpose === 'subscription' ? T.plan : payment.purpose === 'boost' ? T.boost : T.paid;
    sub = T.paidSub(formatMoney(payment.amount));
  } else if (payment?.status === 'failed') {
    icon = <AlertCircle className="w-12 h-12 text-[#C2410C]" />; title = T.failed; sub = failureText(payment.failureReason, locale);
  } else if (payment?.status === 'expired') {
    icon = <AlertCircle className="w-12 h-12 text-[#C2410C]" />; title = T.expired; sub = T.expiredSub;
  } else if (slow) {
    icon = <AlertCircle className="w-12 h-12 text-ink-muted" />; title = T.slow; sub = T.slowSub;
  }

  return (
    <main className="min-h-[70vh] flex items-center justify-center px-6 py-16">
      <div className="max-w-[440px] w-full text-center" role="status" aria-live="polite">
        <div className="flex justify-center mb-5">{icon}</div>
        <h1 className="text-[24px] font-semibold text-ink">{title}</h1>
        {sub && <p className="text-[16px] text-ink-muted mt-3">{sub}</p>}
        <div className="flex flex-col gap-3 mt-8">
          {slow && payment?.status === 'pending' && (
            <button onClick={again} className="h-12 rounded-2xl border border-ink font-semibold text-ink hover:bg-surface-alt">{T.checkAgain}</button>
          )}
          {next && payment && payment.status !== 'pending' && (
            <Link href={next.href} className="h-12 rounded-2xl bg-ink hover:bg-black text-white font-semibold flex items-center justify-center">{next.label}</Link>
          )}
          <Link href={base} className="h-11 flex items-center justify-center text-[15px] font-semibold text-ink-muted hover:text-ink">{T.home}</Link>
        </div>
      </div>
    </main>
  );
}

export default function CheckoutReturnPage() {
  return (
    <Suspense fallback={null}>
      <CheckoutReturn />
    </Suspense>
  );
}
