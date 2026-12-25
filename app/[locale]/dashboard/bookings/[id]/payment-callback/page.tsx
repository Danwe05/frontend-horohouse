'use client';

// Back from the payment partner: asks the server until the booking is marked as paid.
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { useSignedIn } from '@/components/account/ui';
import { PaymentState } from '@/components/payment/PaymentState';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';

type State = 'checking' | 'paid' | 'cancelled' | 'failed' | 'slow' | 'login';
const TRIES = 15;
const EVERY = 3000;
const TEXT = {
  en: { checking: 'Confirming your payment…', keep: 'Keep this page open.', paid: 'Payment confirmed', paidSub: 'Taking you to your booking…', cancelled: 'Payment cancelled', cancelledSub: 'Your booking is kept. You can pay from its page.', failed: 'Payment didn’t go through', failedSub: 'Your booking is kept. You can try again from its page.', slow: 'Still being confirmed', slowSub: 'It can take a few minutes. Don’t pay again: check your booking first.', see: 'See my booking', again: 'Check again', login: 'Log in to see your booking', loginSub: 'We’ll then check your payment.', loginGo: 'Log in' },
  fr: { checking: 'Confirmation du paiement…', keep: 'Gardez cette page ouverte.', paid: 'Paiement confirmé', paidSub: 'Ouverture de votre réservation…', cancelled: 'Paiement annulé', cancelledSub: 'Votre réservation est gardée. Vous pouvez payer depuis sa page.', failed: 'Le paiement n’a pas abouti', failedSub: 'Votre réservation est gardée. Vous pouvez réessayer depuis sa page.', slow: 'Confirmation toujours en cours', slowSub: 'Cela peut prendre quelques minutes. Ne payez pas une deuxième fois : regardez d’abord votre réservation.', see: 'Voir ma réservation', again: 'Vérifier encore', login: 'Connectez-vous pour voir votre réservation', loginSub: 'Nous vérifierons ensuite votre paiement.', loginGo: 'Se connecter' },
};

function Callback() {
  const { id } = useParams<{ id: string }>();
  const said = useSearchParams().get('status');
  const router = useRouter();
  const { lang } = useAppText();
  const T = TEXT[lang];
  const { ready, user } = useSignedIn();
  const uid = user?.id ?? user?._id;
  const [state, setState] = useState<State>(said === 'failed' || said === 'cancelled' ? said : 'checking');
  const trip = `/${lang}/trips/${id}`;

  useEffect(() => {
    if (state !== 'checking' || !uid) return;
    let off = false; let n = 0; let timer: ReturnType<typeof setTimeout>;
    const ask = async () => {
      try { if ((await apiClient.getBookingPaymentStatus(id))?.paymentStatus === 'paid') { if (!off) setState('paid'); return; } } catch { /* asked again below */ }
      if (off) return;
      if (++n >= TRIES) setState('slow'); else timer = setTimeout(ask, EVERY);
    };
    void ask();
    return () => { off = true; clearTimeout(timer); };
  }, [state, id, uid]);
  useEffect(() => {
    if (state !== 'paid') return;
    const timer = setTimeout(() => router.replace(trip), 1800);
    return () => clearTimeout(timer);
  }, [state, router, trip]);

  const see = { label: T.see, href: trip };
  const again = { label: T.again, onClick: () => setState('checking') };
  if (ready && !uid) return <PaymentState art="lock" title={T.login} sub={T.loginSub} main={{ label: T.loginGo, href: `/${lang}/auth/login?redirect=${encodeURIComponent(`/${lang}/dashboard/bookings/${id}/payment-callback`)}` }} />;
  if (state === 'paid') return <PaymentState art="tag" title={T.paid} sub={T.paidSub} main={see} />;
  if (state === 'cancelled') return <PaymentState art="coins" title={T.cancelled} sub={T.cancelledSub} main={see} />;
  if (state === 'failed') return <PaymentState art="coins" title={T.failed} sub={T.failedSub} main={see} other={again} />;
  if (state === 'slow') return <PaymentState art="clock" title={T.slow} sub={T.slowSub} main={see} other={again} />;
  return <PaymentState wait title={T.checking} sub={T.keep} />;
}

export default function PaymentCallbackPage() {
  return <Suspense fallback={<PaymentState wait title="" />}><Callback /></Suspense>;
}
