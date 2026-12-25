'use client';

// Withdrawing earnings and choosing where they go, with the app's rules
// (app/app/host/withdraw.tsx): money only goes to the saved payout method, and a method that
// just changed waits 24 hours.
import { Loader } from '@/components/brand/Loader';
import { useState } from 'react';

import { toast } from 'sonner';
import { blackBtn, field } from '@/components/account/ui';
import { Sheet } from '@/components/brand/Sheet';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { detectOperator, formatCmPhone, localDigits } from '@/lib/checkout';
import { errorMessage } from '@/lib/stay';
import { cn } from '@/lib/utils';

export const MIN_WITHDRAWAL = 5000;
export const xaf = (n: number, locale: string) => `${Math.round(n || 0).toLocaleString(locale)} FCFA`;
/** google_… placeholders aren't numbers */
export const savedPhone = (p?: string | null) => (/^\+?\d{8,15}$/.test(p ?? '') ? localDigits(String(p)).slice(0, 9) : '');
export const operatorOf = (w: any): 'mtn_momo' | 'orange_money' | null =>
  w?.mobileMoneyProvider === 'ORANGE' ? 'orange_money' : w?.mobileMoneyProvider === 'MTN' ? 'mtn_momo' : detectOperator(savedPhone(w?.mobileMoneyNumber));
export const opensAt = (w: any) => (w?.payoutMethodChangedAt ? Date.parse(w.payoutMethodChangedAt) + 24 * 3_600_000 : 0);

const TEXT = {
  en: { momo: 'Mobile Money', bank: 'Bank account', phone: 'Mobile Money number', bad: 'Enter a 9-digit Cameroon number starting with 6.', other: 'This number belongs to the other operator.', holder: 'Account holder', number: 'Account number', bankName: 'Bank', code: 'Bank code', save: 'Save', saved: 'Payout method saved', method: 'Where your money goes', wait: 'For your safety, withdrawals to a new method open 24 hours after you save it.', error: 'Something went wrong' },
  fr: { momo: 'Mobile Money', bank: 'Compte bancaire', phone: 'Numéro Mobile Money', bad: 'Entrez un numéro camerounais de 9 chiffres commençant par 6.', other: 'Ce numéro appartient à l’autre opérateur.', holder: 'Titulaire du compte', number: 'Numéro de compte', bankName: 'Banque', code: 'Code banque', save: 'Enregistrer', saved: 'Moyen de versement enregistré', method: 'Où va votre argent', wait: 'Pour votre sécurité, les retraits vers un nouveau moyen s’ouvrent 24 heures après son enregistrement.', error: 'Une erreur est survenue' },
};
const pick = (on: boolean) => cn('flex h-12 flex-1 items-center justify-center gap-2 rounded-full border text-[15px] font-semibold transition-colors', on ? 'border-ink bg-ink text-white' : 'border-line-strong hover:border-ink');
export const LOGO = { mtn_momo: '/payments/mtn.png', orange_money: '/payments/orange-money.png' } as const;
export const OP_NAME = { mtn_momo: 'MTN MoMo', orange_money: 'Orange Money' } as const;

export function WithdrawSheet({ wallet, open, onClose, onDone }: { wallet: any; open: boolean; onClose: () => void; onDone: () => void }) {
  const { t, lang, locale } = useAppText();
  const T = TEXT[lang];
  const phone = savedPhone(wallet.mobileMoneyNumber);
  const op = operatorOf(wallet);
  const hasMobile = !!phone && !!op;
  const hasBank = !!wallet.bankAccountNumber;
  const [amount, setAmount] = useState('');
  const [to, setTo] = useState<'mobile' | 'bank'>(hasMobile ? 'mobile' : 'bank');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const available = wallet.availableBalance ?? 0;
  const n = Number(amount) || 0;
  const bad = n > available ? t('withdraw.too_much', { amount: xaf(available, locale) }) : n > 0 && n < MIN_WITHDRAWAL ? t('withdraw.too_little', { amount: xaf(MIN_WITHDRAWAL, locale) }) : '';
  const ok = n > 0 && !bad && (to === 'mobile' ? hasMobile : hasBank);

  const send = async () => {
    setBusy(true); setError('');
    try {
      await apiClient.withdrawFunds(to === 'bank'
        ? { amount: n, withdrawalMethod: 'bank_transfer', accountNumber: wallet.bankAccountNumber, accountName: wallet.bankAccountName ?? '', bankCode: wallet.bankCode ?? '' }
        : { amount: n, withdrawalMethod: op!, accountNumber: phone });
      toast.success(t('withdraw.requested'), { description: t('withdraw.requested_body', { amount: xaf(n, locale) }) });
      setAmount(''); onDone(); onClose();
    } catch (e) { setError(errorMessage(e, t('withdraw.failed'))); } finally { setBusy(false); }
  };

  return (
    <Sheet open={open} onClose={() => { if (!busy) onClose(); }} title={t('withdraw.title')} footer={(
      <button type="button" disabled={!ok || busy} onClick={() => void send()} className={cn(blackBtn, 'w-full')}>{busy && <Loader className="text-current" />}{n > 0 ? t('withdraw.withdraw_amount', { amount: xaf(n, locale) }) : t('withdraw.withdraw')}</button>
    )}>
      <label htmlFor="wd" className="text-[18px] font-bold">{t('withdraw.how_much')}</label>
      <div className={cn('mt-3 flex h-16 items-center rounded-2xl border px-5 focus-within:ring-1', bad ? 'border-destructive ring-destructive' : 'border-field focus-within:border-ink focus-within:ring-ink')}>
        <input id="wd" inputMode="numeric" value={n ? n.toLocaleString(locale) : ''} placeholder="0" onChange={(e) => { setAmount(e.target.value.replace(/\D/g, '')); setError(''); }} className="h-full min-w-0 flex-1 bg-transparent text-[26px] font-bold outline-none placeholder:text-ink-faint" />
        <span className="text-[15px] font-semibold text-ink-muted">FCFA</span>
      </div>
      <p className={cn('mt-2 text-[14px]', bad ? 'text-destructive' : 'text-ink-muted')}>{bad || `${t('withdraw.available')}: ${xaf(available, locale)}`}</p>
      <div className="mt-3 flex gap-2">
        {[25, 50, 100].map((p) => <button key={p} type="button" onClick={() => setAmount(String(Math.floor((available * p) / 100)))} className="h-10 rounded-full bg-surface-hover px-4 text-[14px] font-semibold hover:bg-line">{p === 100 ? t('withdraw.max') : `${p}%`}</button>)}
      </div>
      <p className="mb-3 mt-7 text-[18px] font-bold">{t('withdraw.send_to')}</p>
      <div className="divide-y divide-line rounded-[24px] border border-line" role="radiogroup">
        {hasMobile && <Way on={to === 'mobile'} onPick={() => setTo('mobile')} logo={LOGO[op]} title={`+237 ${formatCmPhone(phone)}`} sub={OP_NAME[op]} />}
        {hasBank && <Way on={to === 'bank'} onPick={() => setTo('bank')} title={wallet.bankName || T.bank} sub={`•••• ${String(wallet.bankAccountNumber).slice(-4)}`} />}
      </div>
      <p className="mt-3 text-[14px] text-ink-muted">{t('withdraw.footer')}</p>
      {error && <p role="alert" className="mt-4 rounded-2xl bg-[#FDF0EE] p-4 text-[14px] text-destructive">{error}</p>}
    </Sheet>
  );
}
function Way({ on, onPick, logo, title, sub }: { on: boolean; onPick: () => void; logo?: string; title: string; sub: string }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onPick} className="flex w-full items-center gap-4 p-4 text-left">
      {logo && <img src={logo} alt="" className="h-10 w-10 rounded-xl object-contain" />}
      <span className="min-w-0 flex-1"><span className="block text-[16px] font-semibold">{title}</span><span className="block text-[14px] text-ink-muted">{sub}</span></span>
      <span className={cn('h-6 w-6 rounded-full border-2', on ? 'border-[7px] border-ink' : 'border-line-strong')} />
    </button>
  );
}

export function MethodSheet({ wallet, open, onClose, onDone }: { wallet: any; open: boolean; onClose: () => void; onDone: () => void }) {
  const { lang } = useAppText();
  const T = TEXT[lang];
  const [tab, setTab] = useState<'momo' | 'bank'>(savedPhone(wallet.mobileMoneyNumber) || !wallet.bankAccountNumber ? 'momo' : 'bank');
  const [phone, setPhone] = useState(savedPhone(wallet.mobileMoneyNumber));
  const [op, setOp] = useState(operatorOf(wallet));
  const [bank, setBank] = useState({ accountName: wallet.bankAccountName ?? '', accountNumber: wallet.bankAccountNumber ?? '', bankName: wallet.bankName ?? '', bankCode: wallet.bankCode ?? '' });
  const [busy, setBusy] = useState(false);
  const found = detectOperator(phone);
  const whole = phone.length === 9 && phone[0] === '6';
  const clash = !!found && !!op && found !== op;
  const ok = tab === 'momo' ? whole && !!op && !clash : Object.values(bank).every((x) => x.trim());
  const save = async () => {
    setBusy(true);
    try {
      if (tab === 'momo') await apiClient.updateWalletMobileMoney({ phoneNumber: phone, provider: op === 'mtn_momo' ? 'MTN' : 'ORANGE' });
      else await apiClient.updateWalletBankAccount({ accountName: bank.accountName.trim(), accountNumber: bank.accountNumber.trim(), bankName: bank.bankName.trim(), bankCode: bank.bankCode.trim() });
      toast.success(T.saved); onDone(); onClose();
    } catch (e) { toast.error(errorMessage(e, T.error)); } finally { setBusy(false); }
  };
  const input = (k: keyof typeof bank, label: string) => (
    <div><label htmlFor={`b-${k}`} className="mb-2 block text-[14px] font-semibold">{label}</label><input id={`b-${k}`} value={bank[k]} onChange={(e) => setBank({ ...bank, [k]: e.target.value })} className={field} /></div>
  );
  return (
    <Sheet open={open} onClose={() => { if (!busy) onClose(); }} title={T.method} footer={<button type="button" disabled={!ok || busy} onClick={() => void save()} className={cn(blackBtn, 'w-full')}>{busy && <Loader className="text-current" />}{T.save}</button>}>
      <div className="mb-6 flex gap-2">
        <button type="button" aria-pressed={tab === 'momo'} onClick={() => setTab('momo')} className={pick(tab === 'momo')}>{T.momo}</button>
        <button type="button" aria-pressed={tab === 'bank'} onClick={() => setTab('bank')} className={pick(tab === 'bank')}>{T.bank}</button>
      </div>
      {tab === 'momo' ? (
        <>
          <label htmlFor="mm" className="mb-2 block text-[14px] font-semibold">{T.phone}</label>
          <div className="flex h-[52px] items-center rounded-2xl border border-field px-4 focus-within:border-ink focus-within:ring-1 focus-within:ring-ink">
            <span className="text-ink-muted">+237</span>
            <input id="mm" inputMode="numeric" value={formatCmPhone(phone)} placeholder="6 XX XX XX XX" onChange={(e) => { const d = localDigits(e.target.value).slice(0, 9); setPhone(d); const o = detectOperator(d); if (o) setOp(o); }} className="h-full flex-1 bg-transparent px-2 text-[16px] outline-none placeholder:text-ink-faint" />
          </div>
          {(clash || (!!phone && !whole)) && <p className="mt-2 text-[13px] text-destructive">{clash ? T.other : T.bad}</p>}
          <div className="mt-4 flex gap-2">
            {(['mtn_momo', 'orange_money'] as const).map((o) => <button key={o} type="button" aria-pressed={op === o} onClick={() => setOp(o)} className={cn('flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl border text-[15px] font-semibold', op === o ? 'border-ink ring-1 ring-ink' : 'border-line-strong hover:border-ink')}><img src={LOGO[o]} alt="" className="h-7 w-7 rounded-lg object-contain" />{OP_NAME[o]}</button>)}
          </div>
        </>
      ) : <div className="space-y-4">{input('accountName', T.holder)}{input('accountNumber', T.number)}{input('bankName', T.bankName)}{input('bankCode', T.code)}</div>}
      <p className="mt-5 text-[14px] leading-5 text-ink-muted">{T.wait}</p>
    </Sheet>
  );
}
