'use client';

// Account: clear history, pause (deactivate) or delete the account.
// Same rules as the app (Profile → Login & security): deleting goes through
// GET/POST /account/deletion, which says what has to be settled first.
import { Loader } from '@/components/brand/Loader';
import { useCallback, useState } from 'react';

import { toast } from 'sonner';
import { PillInput } from '@/components/auth/AuthShell';
import { Sheet } from '@/components/brand/Sheet';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCurrency } from '@/hooks/useCurrency';
import apiClient from '@/lib/api';
import { cn } from '@/lib/utils';
import { blackBtn, Confirm, Item, List, quietBtn, smallBtn } from './ui';

type Blocker = { code: string; count?: number; amount?: number };
type DeletionCheck = { blockers: Blocker[]; needsPassword: boolean; forfeits: number; hasPlan: boolean };

const TEXT = {
  en: {
    title: 'Account',
    sub: 'Your history, pausing or deleting your account.',
    history: 'Clear viewing history',
    historySub: 'Forget the homes you looked at. Your saved homes stay.',
    clear: 'Clear',
    cleared: 'Your viewing history is cleared',
    failed: 'That didn’t work. Check your connection and try again.',
    pause: 'Deactivate your account',
    pauseSub: 'Your listings are hidden and you’re signed out everywhere. Sign in again to come back.',
    pauseBtn: 'Deactivate',
    pauseTitle: 'Deactivate your account?',
    pauseBody: 'Your listings are hidden and you’re signed out on every device. Signing in again reactivates it.',
    cancel: 'Cancel',
    del: 'Delete your account',
    delSub: 'Your account and personal data are removed for good.',
    delBtn: 'Delete',
    delTitle: 'Delete your account?',
    delIntro: 'This deletes your account for good. It can’t be undone.',
    goes: 'What is deleted',
    goesBody: 'Your name, email, phone, photo and ID documents, saved homes, searches, history, notifications and payment numbers. Your listings come off HoroHouse.',
    stays: 'What is kept, without your details',
    staysBody: 'Past bookings, payments, leases, reviews and messages stay for the other person or because the law asks for it.',
    first: 'Settle these first',
    checkAgain: 'Check again',
    plan: 'Your hosting plan ends now and isn’t refunded.',
    forfeits: (a: string) => `You lose the ${a} in your wallet: it’s less than the smallest withdrawal.`,
    password: 'Your password',
    passwordNeeded: 'Enter your password to confirm.',
    wrongPassword: 'That password is not right.',
    delFailed: 'Your account could not be deleted. Check your connection and try again.',
    confirmDel: 'Delete account',
    loading: 'Checking your account…',
    b: {
      trips: (n: number) => `Trips to come: ${n}. Cancel them or wait until they’re over.`,
      guests: (n: number) => `Guests booked with you: ${n}. Host them or cancel first.`,
      held_money: (a: string) => `${a} is still on hold for you. Wait until it’s released, then withdraw it.`,
      balance: (a: string) => `You have ${a} in your wallet. Withdraw it first.`,
      withdrawal: () => 'A withdrawal is on its way. Wait until you’ve received it.',
      leases: (n: number) => `Running leases with your tenants: ${n}. End them first.`,
      orders: (n: number) => `Essentials orders not delivered yet: ${n}.`,
      shop_orders: (n: number) => `Your shop still has orders or payouts to finish: ${n}.`,
      admin: () => 'Admin accounts can’t be deleted here. Ask another admin to change your role first.',
    },
  },
  fr: {
    title: 'Compte',
    sub: 'Votre historique, mettre en pause ou supprimer votre compte.',
    history: 'Effacer l’historique de consultation',
    historySub: 'Oublier les logements que vous avez consultés. Vos favoris restent.',
    clear: 'Effacer',
    cleared: 'Votre historique est effacé',
    failed: 'Cela n’a pas fonctionné. Vérifiez votre connexion et réessayez.',
    pause: 'Désactiver votre compte',
    pauseSub: 'Vos annonces sont masquées et vous êtes déconnecté partout. Reconnectez-vous pour revenir.',
    pauseBtn: 'Désactiver',
    pauseTitle: 'Désactiver votre compte ?',
    pauseBody: 'Vos annonces sont masquées et vous êtes déconnecté sur tous vos appareils. Vous reconnecter le réactive.',
    cancel: 'Annuler',
    del: 'Supprimer votre compte',
    delSub: 'Votre compte et vos données personnelles sont supprimés définitivement.',
    delBtn: 'Supprimer',
    delTitle: 'Supprimer votre compte ?',
    delIntro: 'Votre compte est supprimé définitivement. C’est irréversible.',
    goes: 'Ce qui est supprimé',
    goesBody: 'Votre nom, e-mail, téléphone, photo et pièces d’identité, favoris, recherches, historique, notifications et numéros de paiement. Vos annonces sont retirées de HoroHouse.',
    stays: 'Ce qui est conservé, sans vos informations',
    staysBody: 'Les réservations, paiements, baux, avis et messages passés restent pour l’autre personne ou parce que la loi l’exige.',
    first: 'À régler d’abord',
    checkAgain: 'Vérifier à nouveau',
    plan: 'Votre formule hôte s’arrête maintenant et n’est pas remboursé.',
    forfeits: (a: string) => `Vous perdez les ${a} de votre portefeuille : c’est moins que le plus petit retrait.`,
    password: 'Votre mot de passe',
    passwordNeeded: 'Entrez votre mot de passe pour confirmer.',
    wrongPassword: 'Ce mot de passe n’est pas correct.',
    delFailed: 'Votre compte n’a pas pu être supprimé. Vérifiez votre connexion et réessayez.',
    confirmDel: 'Supprimer le compte',
    loading: 'Vérification de votre compte…',
    b: {
      trips: (n: number) => `Voyages à venir : ${n}. Annulez-les ou attendez qu’ils soient terminés.`,
      guests: (n: number) => `Voyageurs ayant réservé chez vous : ${n}. Accueillez-les ou annulez d’abord.`,
      held_money: (a: string) => `${a} sont encore retenus pour vous. Attendez leur libération, puis retirez-les.`,
      balance: (a: string) => `Vous avez ${a} dans votre portefeuille. Retirez-les d’abord.`,
      withdrawal: () => 'Un retrait est en cours. Attendez de l’avoir reçu.',
      leases: (n: number) => `Baux en cours avec vos locataires : ${n}. Terminez-les d’abord.`,
      orders: (n: number) => `Commandes Essentiels pas encore livrées : ${n}.`,
      shop_orders: (n: number) => `Votre boutique a encore des commandes ou paiements à terminer : ${n}.`,
      admin: () => 'Un compte admin ne peut pas être supprimé ici. Demandez à un autre admin de changer votre rôle.',
    },
  },
};

export default function CloseAccount() {
  const { logout } = useAuth();
  const { language } = useLanguage();
  const { formatMoney } = useCurrency();
  const T = language === 'fr' ? TEXT.fr : TEXT.en;

  const [busy, setBusy] = useState<null | 'history' | 'pause' | 'delete' | 'check'>(null);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [check, setCheck] = useState<DeletionCheck | null>(null);
  const [password, setPassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const flash = (ok: boolean, text: string) => (ok ? toast.success(text) : toast.error(text));

  const clearHistory = async () => {
    setBusy('history');
    try {
      await Promise.all([
        apiClient.request({ method: 'DELETE', url: '/users/me/recently-viewed' }),
        apiClient.request({ method: 'DELETE', url: '/users/me/viewed-properties' }),
      ]);
      flash(true, T.cleared);
    } catch {
      flash(false, T.failed);
    } finally {
      setBusy(null);
    }
  };

  const deactivate = async () => {
    setBusy('pause');
    try {
      await apiClient.request({ method: 'POST', url: '/auth/deactivate-account' });
      await logout();
    } catch {
      flash(false, T.failed);
      setBusy(null);
    }
  };

  const loadCheck = useCallback(async () => {
    setBusy('check');
    setDeleteError(null);
    try {
      setCheck(await apiClient.request({ method: 'GET', url: '/account/deletion' }));
    } catch {
      setDeleteError(T.failed);
    } finally {
      setBusy(null);
    }
  }, [T.failed]);

  const openDelete = () => {
    setDeleteOpen(true);
    setPassword('');
    void loadCheck();
  };

  const remove = async () => {
    if (!check) return;
    if (check.needsPassword && !password) {
      setDeleteError(T.passwordNeeded);
      return;
    }
    setBusy('delete');
    setDeleteError(null);
    try {
      await apiClient.request({
        method: 'POST',
        url: '/account/deletion',
        data: check.needsPassword ? { password } : { confirm: true },
      });
      await logout();
      window.location.href = '/';
    } catch (e: any) {
      const status = e?.response?.status;
      if (e?.response?.data?.code === 'WRONG_PASSWORD' || status === 401) setDeleteError(T.wrongPassword);
      else if (status === 409) { setDeleteError(null); void loadCheck(); }
      else setDeleteError(e?.response?.data?.message && typeof e.response.data.message === 'string' ? e.response.data.message : T.delFailed);
      setBusy(null);
    }
  };

  const blockerText = (b: Blocker) => {
    const n = b.count ?? 0;
    const a = formatMoney(b.amount ?? 0);
    switch (b.code) {
      case 'trips': return T.b.trips(n);
      case 'guests': return T.b.guests(n);
      case 'held_money': return T.b.held_money(a);
      case 'balance': return T.b.balance(a);
      case 'withdrawal': return T.b.withdrawal();
      case 'leases': return T.b.leases(n);
      case 'orders': return T.b.orders(n);
      case 'shop_orders': return T.b.shop_orders(n);
      default: return T.b.admin();
    }
  };

  const blocked = (check?.blockers.length ?? 0) > 0;

  return (
    <>
      <List>
        <Item art="clock" title={T.history} sub={T.historySub}><button type="button" onClick={() => void clearHistory()} disabled={busy === 'history'} className={smallBtn}>{busy === 'history' && <Loader className="text-current" />}{T.clear}</button></Item>
        <Item art="moon" title={T.pause} sub={T.pauseSub}><button type="button" onClick={() => setPauseOpen(true)} className={smallBtn}>{T.pauseBtn}</button></Item>
        <Item art="box" title={T.del} sub={T.delSub}><button type="button" onClick={openDelete} className={cn(smallBtn, 'text-destructive')}>{T.delBtn}</button></Item>
      </List>

      <Confirm open={pauseOpen} onClose={() => setPauseOpen(false)} title={T.pauseTitle} body={T.pauseBody} yes={T.pauseBtn} no={T.cancel} danger onYes={deactivate} />

      <Sheet
        open={deleteOpen} onClose={() => { if (busy !== 'delete') setDeleteOpen(false); }} title={T.delTitle}
        footer={(
          <div className="flex gap-3">
            <button type="button" onClick={() => setDeleteOpen(false)} disabled={busy === 'delete'} className={cn(quietBtn, 'flex-1')}>{T.cancel}</button>
            {check && !blocked && <button type="button" onClick={() => void remove()} disabled={busy === 'delete'} className={cn(blackBtn, 'flex-1 bg-destructive hover:bg-[#a32c11]')}>{busy === 'delete' && <Loader className="text-current" />}{T.confirmDel}</button>}
          </div>
        )}
      >
        <p className="text-[15px] leading-6 text-ink-muted">{T.delIntro}</p>
        {busy === 'check' && !check && <p className="mt-4 text-[15px]">{T.loading}</p>}
        {check && blocked && (
          <div className="mt-5 rounded-[20px] bg-surface-alt p-5">
            <p className="text-[16px] font-semibold">{T.first}</p>
            <ul className="mt-2 list-disc space-y-2 pl-5 text-[14px] leading-5">{check.blockers.map((b) => <li key={b.code}>{blockerText(b)}</li>)}</ul>
            <button type="button" onClick={() => void loadCheck()} className="mt-4 text-[14px] font-semibold underline underline-offset-2">{T.checkAgain}</button>
          </div>
        )}
        {check && !blocked && (
          <div className="mt-5 space-y-4 text-[14px] leading-6 text-ink-soft">
            <div><p className="font-semibold text-ink">{T.goes}</p><p>{T.goesBody}</p></div>
            <div><p className="font-semibold text-ink">{T.stays}</p><p>{T.staysBody}</p></div>
            {check.hasPlan && <p className="text-destructive">{T.plan}</p>}
            {check.forfeits > 0 && <p className="text-destructive">{T.forfeits(formatMoney(check.forfeits))}</p>}
            {check.needsPassword && <PillInput id="delete-password" secret showLabel label={T.password} placeholder="••••••••" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
          </div>
        )}
        {deleteError && <p role="alert" className="mt-4 text-[14px] text-destructive">{deleteError}</p>}
      </Sheet>
    </>
  );
}
