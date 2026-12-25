'use client';

// Back from the payment partner after a plan, a boost or a listing fee.
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSignedIn } from '@/components/account/ui';
import { PaymentState } from '@/components/payment/PaymentState';
import { useAppText } from '@/lib/app-text';
import { paiementApi } from '@/lib/paiementApi';
import { TransactionStatus, TransactionType } from '@/types/paiement';

type State = 'checking' | 'success' | 'failed' | 'cancelled' | 'pending' | 'unknown';
const TEXT = {
  en: { checking: 'Checking your payment…', keep: 'Keep this page open.', success: 'Payment confirmed', plan: 'Your plan is active.', boost: 'Your boost is active.', failed: 'Payment didn’t go through', failedSub: 'You can try again.', cancelled: 'Payment cancelled', cancelledSub: 'You can try again when you’re ready.', pending: 'Still being confirmed', pendingSub: 'It can take a few minutes. We’ll tell you once it’s done.', unknown: 'We couldn’t check this payment', unknownSub: 'Don’t pay again. Look at your payments, or write to us with this reference:', again: 'Check again', pays: 'See my payments', help: 'Get help', plans: 'See my plan', boosts: 'See my boosts', homes: 'See my listings', login: 'Log in to see your payment', loginGo: 'Log in' },
  fr: { checking: 'Vérification du paiement…', keep: 'Gardez cette page ouverte.', success: 'Paiement confirmé', plan: 'Votre formule est active.', boost: 'Votre mise en avant est active.', failed: 'Le paiement n’a pas abouti', failedSub: 'Vous pouvez réessayer.', cancelled: 'Paiement annulé', cancelledSub: 'Vous pourrez réessayer quand vous voudrez.', pending: 'Confirmation toujours en cours', pendingSub: 'Cela peut prendre quelques minutes. Nous vous préviendrons.', unknown: 'Impossible de vérifier ce paiement', unknownSub: 'Ne payez pas une deuxième fois. Regardez vos paiements, ou écrivez-nous avec cette référence :', again: 'Vérifier encore', pays: 'Voir mes paiements', help: 'Obtenir de l’aide', plans: 'Voir ma formule', boosts: 'Voir mes mises en avant', homes: 'Voir mes annonces', login: 'Connectez-vous pour voir votre paiement', loginGo: 'Se connecter' },
};

function Callback() {
  const q = useSearchParams();
  const { lang } = useAppText();
  const T = TEXT[lang];
  const { ready, user } = useSignedIn();
  const uid = user?.id ?? user?._id;
  const ref = q.get('tx_ref');
  const partnerId = q.get('transaction_id');
  const said = q.get('status');
  const [state, setState] = useState<State>('checking');
  const [type, setType] = useState<string>();

  const check = useCallback(async () => {
    setState('checking');
    if (said === 'cancelled') { setState('cancelled'); return; }
    if (!ref) { setState('unknown'); return; }
    try {
      let tx: any = await paiementApi.getTransactionByReference(ref);
      if (tx.status !== TransactionStatus.SUCCESS) {
        tx = await paiementApi.verifyPayment({ transactionId: tx._id, flutterwaveReference: partnerId || undefined });
        if (tx.status === TransactionStatus.SUCCESS && tx.type === TransactionType.SUBSCRIPTION) await paiementApi.activateSubscription(tx._id).catch(() => undefined);
      }
      setType(tx.type);
      setState(tx.status === TransactionStatus.SUCCESS ? 'success' : tx.status === TransactionStatus.FAILED ? 'failed' : tx.status === TransactionStatus.CANCELLED ? 'cancelled' : tx.status === TransactionStatus.PENDING ? 'pending' : 'unknown');
    } catch { setState('unknown'); }
  }, [ref, partnerId, said]);
  useEffect(() => { if (uid) void check(); }, [uid, check]);

  const pays = { label: T.pays, href: `/${lang}/account/payments` };
  const again = { label: T.again, onClick: () => void check() };
  if (ready && !uid) return <PaymentState art="lock" title={T.login} main={{ label: T.loginGo, href: `/${lang}/auth/login?redirect=${encodeURIComponent(`/${lang}/payment/callback?${q}`)}` }} />;
  if (state === 'success') {
    const [sub, main] = type === TransactionType.SUBSCRIPTION ? [T.plan, { label: T.plans, href: `/${lang}/dashboard/subscriptions` }]
      : type === TransactionType.BOOST ? [T.boost, { label: T.boosts, href: `/${lang}/dashboard/boosts` }]
        : type === TransactionType.LISTING_FEE ? [undefined, { label: T.homes, href: `/${lang}/dashboard/property` }] : [undefined, undefined];
    return <PaymentState art="tag" title={T.success} sub={sub} main={main ?? pays} other={main ? pays : undefined} />;
  }
  if (state === 'failed') return <PaymentState art="coins" title={T.failed} sub={T.failedSub} main={pays} />;
  if (state === 'cancelled') return <PaymentState art="coins" title={T.cancelled} sub={T.cancelledSub} main={pays} />;
  if (state === 'pending') return <PaymentState art="clock" title={T.pending} sub={T.pendingSub} main={again} other={pays} />;
  if (state === 'unknown') return <PaymentState art="headset" title={T.unknown} sub={<>{T.unknownSub}{ref && <span className="mt-1 block break-all font-semibold text-ink">{ref}</span>}</>} main={pays} other={{ label: T.help, href: `/${lang}/support` }} />;
  return <PaymentState wait title={T.checking} sub={T.keep} />;
}

export default function PaymentCallbackPage() {
  return <Suspense fallback={<PaymentState wait title="" />}><Callback /></Suspense>;
}
