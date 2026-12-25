'use client';

// Earnings: what can be withdrawn, what is on its way, income month by month, every movement.
import { useCallback, useEffect, useState } from 'react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { blackBtn, Empty, Item, List, LoginFirst, quietBtn, Skeleton, smallBtn, useSignedIn } from '@/components/account/ui';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { DashPage } from '@/components/dashboard/DashPage';
import { Section, Tile } from '@/components/dashboard/home/parts';
import { LOGO, MethodSheet, operatorOf, OP_NAME, opensAt, savedPhone, WithdrawSheet, xaf } from '@/components/dashboard/money/Withdraw';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { formatCmPhone } from '@/lib/checkout';
import { cn } from '@/lib/utils';

const TEXT = {
  en: { title: 'Earnings', sub: 'What you earned with HoroHouse, and where it goes.', month: 'This month', total: 'Earned in all', out: 'Withdrawn', chart: 'Last 6 months', moves: 'Money in and out', none: 'No movement yet. Your first booking will show up here.', method: 'Payout method', change: 'Change', more: 'Show more' },
  fr: { title: 'Revenus', sub: 'Ce que vous avez gagné avec HoroHouse, et où va cet argent.', month: 'Ce mois-ci', total: 'Gagné en tout', out: 'Retiré', chart: '6 derniers mois', moves: 'Entrées et sorties', none: 'Aucun mouvement. Votre première réservation apparaîtra ici.', method: 'Moyen de versement', change: 'Modifier', more: 'Voir plus' },
};
const arr = (r: any): any[] => (Array.isArray(r) ? r : Array.isArray(r?.data) ? r.data : []);
/** A withdrawal that came back or a refund is not income */
const isIncome = (x: any) => x.type === 'credit' && !/^(Remboursement|Withdrawal (failed|not sent))/i.test(x.description ?? '') && !/REFUND|^HALL-CAUTION/i.test(x.reference ?? '');

export default function EarningsPage() {
  const { ready, user } = useSignedIn();
  const { t, lang, locale } = useAppText();
  const T = TEXT[lang];
  const uid = user?.id ?? user?._id;
  const [wallet, setWallet] = useState<any>(null);
  const [failed, setFailed] = useState(false);
  const [held, setHeld] = useState<any[]>([]);
  const [moves, setMoves] = useState<any[] | null>(null);
  const [months, setMonths] = useState<{ name: string; value: number }[] | null>(null);
  const [shown, setShown] = useState(10);
  const [sheet, setSheet] = useState<'withdraw' | 'method' | null>(null);

  const load = useCallback(() => {
    setFailed(false);
    const get = (url: string, params?: any) => apiClient.request({ method: 'GET', url, params }) as Promise<any>;
    get('/wallet/stats').then((r) => setWallet(r?.data ?? r)).catch(() => setFailed(true));
    get('/wallet/held-payouts').then((r) => setHeld(arr(r))).catch(() => undefined);
    get('/wallet/transactions', { limit: 100 }).then((r) => setMoves(arr(r))).catch(() => setMoves([]));
    // One call per month: the server gives at most 200 movements at a time
    const now = new Date();
    const starts = Array.from({ length: 7 }, (_, k) => new Date(now.getFullYear(), now.getMonth() - 5 + k, 1));
    Promise.all(starts.slice(0, 6).map((from, k) => get('/wallet/transactions', { limit: 200, from: from.toISOString(), to: starts[k + 1].toISOString() }).then((r) => ({
      name: from.toLocaleDateString(locale, { month: 'short' }), value: arr(r).filter(isIncome).reduce((s, x) => s + (x.amount || 0), 0),
    })))).then(setMonths).catch(() => setMonths(null));
  }, [locale]);
  useEffect(() => { if (uid) load(); }, [uid, load]);

  const money = (n: number) => xaf(n, locale);
  const phone = savedPhone(wallet?.mobileMoneyNumber);
  const op = operatorOf(wallet);
  const hasMobile = !!phone && !!op;
  const hasMethod = hasMobile || !!wallet?.bankAccountNumber;
  const opens = opensAt(wallet);
  const waiting = opens > Date.now();
  const heldTotal = held.reduce((s, x) => s + (x.amount || 0), 0);

  return (
    <DashPage title={T.title} sub={T.sub}>
      {!ready ? <Skeleton rows={3} height={160} /> : !user ? <LoginFirst art="coins" title={T.title} sub={T.sub} />
        : failed ? <Empty art="wifi" title={t('withdraw.load_failed')} action={t('common.retry')} onClick={load} />
          : !wallet ? <Skeleton rows={3} height={160} /> : (
            <>
              <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-[1.35fr_1fr]">
                <section className="flex flex-col justify-between rounded-[28px] bg-surface-alt p-6 md:p-8">
                  <div className="flex items-center gap-5">
                    <ArtIcon name="coins" size={84} />
                    <div className="min-w-0">
                      <p className="text-[15px] text-ink-muted">{t('withdraw.available')}</p>
                      <p className="mt-1 text-[30px] font-bold leading-tight tracking-[-0.03em] md:text-[40px]">{money(wallet.availableBalance ?? wallet.balance)}</p>
                    </div>
                  </div>
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    {hasMethod
                      ? <button type="button" disabled={waiting || !((wallet.availableBalance ?? 0) > 0)} onClick={() => setSheet('withdraw')} className={blackBtn}>{t('withdraw.withdraw')}</button>
                      : <button type="button" onClick={() => setSheet('method')} className={blackBtn}>{t('withdraw.add_method')}</button>}
                    <p className="min-w-[200px] flex-1 text-[14px] leading-5 text-ink-muted">
                      {waiting ? t('withdraw.method_wait', { time: new Date(opens).toLocaleString(locale, { weekday: 'short', hour: '2-digit', minute: '2-digit' }) }) : hasMethod ? t('withdraw.footer') : t('withdraw.no_method')}
                    </p>
                  </div>
                </section>
                <section className="rounded-[28px] border border-line p-6 md:p-7">
                  <h2 className="text-[18px] font-bold">{T.method}</h2>
                  {hasMethod ? (
                    <div className="mt-5 space-y-4">
                      {hasMobile && <div className="flex items-center gap-4"><img src={LOGO[op]} alt="" className="h-11 w-11 rounded-xl object-contain" /><div><p className="font-semibold">+237 {formatCmPhone(phone)}</p><p className="text-[14px] text-ink-muted">{OP_NAME[op]}</p></div></div>}
                      {wallet.bankAccountNumber && <div className="flex items-center gap-4"><ArtIcon name="building" size={44} /><div className="min-w-0"><p className="truncate font-semibold">{wallet.bankName || t('withdraw.bank_title')}</p><p className="truncate text-[14px] text-ink-muted">•••• {String(wallet.bankAccountNumber).slice(-4)}{wallet.bankAccountName && ` · ${wallet.bankAccountName}`}</p></div></div>}
                      <button type="button" onClick={() => setSheet('method')} className={smallBtn}>{T.change}</button>
                    </div>
                  ) : <p className="mt-3 text-[15px] leading-6 text-ink-muted">{t('withdraw.no_method')}</p>}
                </section>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
                <Tile art="calendar" label={T.month} value={money(wallet.thisMonthEarnings)} />
                <Tile art="clock" label={t('booking_issues.held_title')} value={money(heldTotal)} />
                <Tile art="chart" label={T.total} value={money(wallet.totalEarned)} />
                <Tile art="phone" label={T.out} value={money(wallet.totalWithdrawn)} />
              </div>

              {!!held.length && (
                <List title={t('booking_issues.held_title')} className="mt-10">
                  {held.map((x) => (
                    <Item key={x.bookingId} title={x.propertyTitle} bad={x.status === 'frozen'} sub={x.status === 'frozen' ? t('booking_issues.held_frozen') : t('booking_issues.held_available', { date: new Date(x.releaseAt).toLocaleDateString(locale, { day: 'numeric', month: 'short' }) })}>
                      <span className="text-[16px] font-semibold">{money(x.amount)}</span>
                    </Item>
                  ))}
                </List>
              )}

              {months?.some((m) => m.value > 0) && (
                <Section title={T.chart}>
                  <div className="h-[240px] rounded-[24px] border border-line p-5">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={months} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#6A6A6A', fontSize: 13 }} />
                        <Tooltip cursor={{ fill: '#F7F7F7' }} content={({ active, payload }) => (active && payload?.length ? <div className="rounded-2xl bg-ink px-3 py-2 text-[13px] font-semibold text-white">{money(Number(payload[0].value))}</div> : null)} />
                        <Bar dataKey="value" fill="#222222" radius={[8, 8, 8, 8]} maxBarSize={44} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Section>
              )}

              <List title={T.moves} className="mt-10">
                {!moves ? <div className="p-5"><Skeleton rows={3} height={48} /></div> : !moves.length ? <Item art="coins" title={T.none} />
                  : moves.slice(0, shown).map((x, k) => (
                    <Item key={x._id ?? k} title={x.description} sub={new Date(x.createdAt).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })}>
                      <span className={cn('whitespace-nowrap text-[16px] font-semibold', x.type === 'credit' && 'text-[#0B7A37]')}>{x.type === 'credit' ? '+' : '−'} {money(x.amount)}</span>
                    </Item>
                  ))}
              </List>
              {moves && moves.length > shown && <button type="button" onClick={() => setShown(shown + 20)} className={cn(quietBtn, 'mt-4')}>{T.more}</button>}

              {sheet === 'withdraw' && <WithdrawSheet wallet={wallet} open onClose={() => setSheet(null)} onDone={load} />}
              {sheet === 'method' && <MethodSheet wallet={wallet} open onClose={() => setSheet(null)} onDone={load} />}
            </>
          )}
    </DashPage>
  );
}
