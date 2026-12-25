'use client';

// Essential kits, team side: shops to approve, orders with problems and refunds, payouts to
// shops, and the fees and catalogue. Same words as the app.
import { useState } from 'react';
import { Toggle, blackBtn } from '@/components/account/ui';
import { AdminShell, Tabs } from '@/components/admin/AdminShell';
import { Act, Body, Contact, Facts, Tag, askForm, black, card, field, red, soft, useLoad, useTx, type Tone } from '@/components/admin/kit';
import type { ArtName } from '@/components/brand/Art';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Loader } from '@/components/brand/Loader';
import { Chips } from '@/components/dashboard/DashPage';
import { done, failed } from '@/components/feedback/notify';
import { Plus } from '@/components/icons';
import { useCurrency } from '@/hooks/useCurrency';
import { useAppText } from '@/lib/app-text';
import { CATEGORIES, essAdminApi, essText, type ShopStatus } from '@/lib/essentials';
import { sized } from '@/lib/img';
import { cn } from '@/lib/utils';

type Tab = 'overview' | 'shops' | 'orders' | 'payouts' | 'catalogue';
type View = 'disputed' | 'late' | 'active' | 'done' | 'all';
type Go = (tab: Tab, sub?: string) => void;
const provider = (p?: string) => (p === 'mtn_momo' ? 'MTN MoMo' : p === 'orange_money' ? 'Orange Money' : p ?? '');

export default function AdminEssentialsPage() {
  const { t } = useAppText();
  const [tab, setTab] = useState<Tab>('overview');
  const [shops, setShops] = useState<ShopStatus>('pending');
  const [orders, setOrders] = useState<View>('disputed');
  const go: Go = (to, sub) => { if (to === 'shops' && sub) setShops(sub as ShopStatus); if (to === 'orders' && sub) setOrders(sub as View); setTab(to); window.scrollTo(0, 0); };
  return (
    <AdminShell title={t('admin_ess.title')} sub={t('admin_ess.desc')} area="essentials">
      <Tabs value={tab} onChange={setTab} items={(['overview', 'shops', 'orders', 'payouts', 'catalogue'] as Tab[]).map((key) => ({ key, label: t(`admin_ess.${key}`) }))} />
      {tab === 'overview' && <Overview go={go} />}
      {tab === 'shops' && <Shops status={shops} setStatus={setShops} />}
      {tab === 'orders' && <Orders view={orders} setView={setOrders} />}
      {tab === 'payouts' && <Payouts />}
      {tab === 'catalogue' && <Catalogue />}
    </AdminShell>
  );
}

function Overview({ go }: { go: Go }) {
  const { t } = useAppText();
  const o = useLoad(() => essAdminApi.overview());
  const d = o.data;
  const tiles: [ArtName, string, number, Tab, string?][] = d ? [
    ['shop', t('admin_ess.to_review'), d.pendingShops, 'shops', 'pending'], ['clipboard', t('admin_ess.problems'), d.openDisputes, 'orders', 'disputed'], ['clock', t('admin_ess.late'), d.lateOrders, 'orders', 'late'],
    ['coins', t('admin_ess.to_pay'), d.readyPayouts, 'payouts'], ['bell', t('admin_ess.failed_refunds'), d.failedRefunds, 'orders', 'all'], ['laurel', t('admin_ess.live_shops'), d.approvedShops, 'shops', 'approved'],
  ] : [];
  return (
    <Body of={o} rows={3} height={96}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map(([art, k, v, tab, sub]) => (
          <button key={k} type="button" onClick={() => go(tab, sub)} className={cn(card, 'flex items-center gap-4 text-left transition-colors hover:bg-surface-alt')}>
            <ArtIcon name={art} size={48} /><span className="min-w-0"><span className="block text-[24px] font-bold leading-8 tracking-[-0.02em]">{v}</span><span className="block text-[14px] text-ink-muted">{k}</span></span>
          </button>
        ))}
      </div>
    </Body>
  );
}

function Shops({ status, setStatus }: { status: ShopStatus; setStatus: (s: ShopStatus) => void }) {
  const { tx } = useTx();
  const { t } = useAppText();
  const shops = useLoad(() => essAdminApi.shops(status), status);
  const [code, setCode] = useState<string | null>(null);
  const act = (id: string, action: 'approve' | 'reinstate') => async () => { await essAdminApi.shopAction(id, action); done('Shop is live', 'Boutique en ligne'); shops.reload(); };
  const stop = (id: string, name: string, action: 'reject' | 'suspend') => askForm({
    title: `${t(`admin_ess.${action}`)} ${name}`, body: t('admin_ess.reason_sub'), yes: t(`admin_ess.${action}`), danger: true,
    fields: [{ key: 'reason', label: tx('Reason', 'Motif'), kind: 'area', required: true, min: 3, max: 300 }],
    run: async (v) => { await essAdminApi.shopAction(id, action, v.reason); done('Done. The shop was told.', 'C’est fait. La boutique est prévenue.'); shops.reload(); },
  });
  const invite = () => askForm({
    title: t('admin_ess.invite'), yes: t('admin_ess.create_code'),
    fields: [{ key: 'name', label: tx('Name of the shop', 'Nom de la boutique'), required: true, min: 2, max: 80 }, { key: 'city', label: tx('City', 'Ville'), required: true, min: 2, max: 60 }, { key: 'phone', label: tx('Phone (optional)', 'Téléphone (facultatif)'), max: 20 }],
    run: async (v) => { const r = await essAdminApi.invite({ name: v.name, city: v.city, phone: v.phone || undefined }); setCode(r.inviteCode); setStatus('invited'); shops.reload(); },
  });
  return (
    <>
      {code && <div className="mb-6 rounded-[24px] bg-surface-alt p-5"><p className="text-[14px] text-ink-muted">{t('admin_ess.code')}</p><p className="my-1 select-all text-[26px] font-bold tracking-[0.08em]">{code}</p><p className="max-w-[640px] text-[14px] leading-5 text-ink-muted">{t('admin_ess.code_sub')}</p></div>}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Chips<ShopStatus> value={status} onChange={setStatus} items={(['pending', 'approved', 'suspended', 'rejected', 'invited'] as ShopStatus[]).map((key) => ({ key, label: t(`admin_ess.f_${key}`) }))} />
        <button type="button" onClick={invite} className={cn(black, 'h-11')}><Plus className="h-4 w-4" />{t('admin_ess.invite')}</button>
      </div>
      <Body of={shops} none={!shops.data?.length} art="shop" empty={t('admin_ess.no_shops')} height={180}>
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
          {shops.data?.map((s) => (
            <article key={s._id} className={card}>
              <h2 className="text-[17px] font-bold">{s.name}</h2><p className="text-[14px] text-ink-muted">{[s.address, s.city].filter(Boolean).join(' · ')}</p>
              <Facts className="mt-4" items={[
                [tx('Owner', 'Propriétaire'), <Contact key="o" of={{ name: s.owner?.name, phoneNumber: s.owner?.phone ?? s.phone, email: s.owner?.email }} />],
                [tx('Paid on', 'Payée sur'), s.payoutMethod ? `${provider(s.payoutMethod.provider)} ${s.payoutMethod.number} · ${s.payoutMethod.name}` : t('admin_ess.no_payout_number')], [tx('Reason', 'Motif'), s.statusReason], [t('admin_ess.code'), s.inviteCode],
              ]} />
              {!!s.documents?.length && <div className="mt-4 flex flex-wrap gap-2">{s.documents.map((d, i) => <a key={i} href={d.url} target="_blank" rel="noopener noreferrer" className={soft}>{t(`admin_ess.doc_${d.kind}`)}</a>)}</div>}
              {(s.status === 'pending' || s.status === 'approved' || s.status === 'suspended') && (
                <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                  {s.status === 'pending' && <><Act run={act(s._id, 'approve')} className={black}>{t('admin_ess.approve')}</Act><button type="button" onClick={() => stop(s._id, s.name, 'reject')} className={red}>{t('admin_ess.reject')}</button></>}
                  {s.status === 'approved' && <button type="button" onClick={() => stop(s._id, s.name, 'suspend')} className={red}>{t('admin_ess.suspend')}</button>}
                  {s.status === 'suspended' && <Act run={act(s._id, 'reinstate')} className={black}>{t('admin_ess.reinstate')}</Act>}
                </div>
              )}
            </article>
          ))}
        </div>
      </Body>
    </>
  );
}

const PART: Record<string, Tone> = { disputed: 'bad', delivered: 'good', placed: 'wait' };

function Orders({ view, setView }: { view: View; setView: (v: View) => void }) {
  const { tx, day, time, lang } = useTx();
  const { t } = useAppText();
  const T = essText(lang);
  const { formatMoney } = useCurrency();
  const orders = useLoad<any[]>(() => essAdminApi.orders(view), view);
  const lineName = (l: any) => (typeof l.name === 'string' ? l.name : l.name?.[lang === 'fr' ? 'fr' : 'en'] ?? l.name?.en ?? '');
  const slot = (s?: string) => (s && s in T.slots ? T.slots[s as 'morning'] : s);
  const paid: Record<string, string> = { held: tx('on hold', 'en attente'), ready: tx('ready', 'prêt'), paid: tx('sent', 'envoyé') };
  const decide = (p: any) => {
    const max = (p.subtotal ?? 0) + (p.deliveryFee ?? 0);
    askForm({
      title: t('admin_ess.decide'), body: t('admin_ess.decide_sub'), yes: t('admin_ess.confirm'),
      fields: [
        { key: 'decision', label: tx('Your decision', 'Votre décision'), kind: 'choice', options: [{ value: 'refund_full', label: t('admin_ess.refund_full', { amount: formatMoney(max) }) }, { value: 'refund_partial', label: t('admin_ess.refund_partial') }, { value: 'no_refund', label: t('admin_ess.no_refund') }] },
        { key: 'amount', label: tx('Amount to refund (FCFA)', 'Montant à rembourser (FCFA)'), kind: 'amount', required: true, min: 1, max, show: (v) => v.decision === 'refund_partial' },
        { key: 'note', label: t('admin_ess.note_ph'), kind: 'area', max: 500 },
      ],
      run: async (v) => { await essAdminApi.resolve(p._id, { decision: v.decision as 'refund_full', amount: v.decision === 'refund_partial' ? Number(v.amount) : undefined, note: v.note || undefined }); done('Decision sent', 'Décision envoyée'); orders.reload(); },
    });
  };
  const byHand = (p: any) => askForm({
    title: t('admin_ess.refund_done'), yes: t('admin_ess.confirm'), fields: [], body: tx(`Use this once you have sent ${formatMoney(p.refund.amount)} yourself. Nothing is sent from here.`, `À utiliser une fois ${formatMoney(p.refund.amount)} envoyés par vous-même. Rien ne part d’ici.`),
    run: async () => { await essAdminApi.refundDone(p._id); done('Refund closed', 'Remboursement clos'); orders.reload(); },
  });
  return (
    <>
      <div className="mb-5"><Chips<View> value={view} onChange={setView} items={[...(['disputed', 'late', 'active', 'done'] as View[]).map((key) => ({ key, label: t(`admin_ess.v_${key}`) })), { key: 'all' as View, label: tx('All', 'Toutes') }]} /></div>
      <Body of={orders} none={!orders.data?.length} art="box" empty={t('admin_ess.no_orders')} height={220}>
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
          {orders.data?.map((o) => (
            <article key={o._id} className={card}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3"><h2 className="text-[17px] font-bold">{o.number} · {formatMoney(o.total)}</h2><p className="text-[13px] text-ink-muted">{time(o.createdAt)}</p></div>
              <Facts className="mt-3" items={[[T.recipient, <Contact key="r" of={{ name: o.recipient?.name, phoneNumber: o.recipient?.phone }} />], [T.delivery, [o.delivery?.city, o.delivery?.date && day(o.delivery.date), slot(o.delivery?.slot)].filter(Boolean).join(' · ')]]} />
              {(o.parts ?? []).map((p: any) => (
                <div key={p._id} className="mt-4 border-t border-line pt-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 text-[15px] font-semibold">{p.shopName} · {formatMoney((p.subtotal ?? 0) + (p.deliveryFee ?? 0))}</p>
                    <Tag tone={PART[p.status]}>{T.part[p.status as 'placed'] ?? p.status}</Tag>
                  </div>
                  <p className="mt-0.5 text-[14px] leading-5 text-ink-muted">{(p.lines ?? []).map((l: any) => `${l.qty} × ${lineName(l)}`).join(', ')}{paid[p.payout?.status] ? ` · ${t('admin_ess.payout')} ${paid[p.payout.status]}` : ''}</p>
                  {p.dispute && (
                    <div className="mt-3 rounded-[20px] bg-surface-alt p-4 text-[15px]">
                      <p className="font-bold">{T.reasons[p.dispute.reason as 'missing'] ?? p.dispute.reason}</p>
                      {p.dispute.text && <p className="mt-1 whitespace-pre-line break-words leading-6">{p.dispute.text}</p>}
                      {!!p.dispute.photos?.length && <div className="mt-3 flex flex-wrap gap-2">{p.dispute.photos.map((u: string) => <a key={u} href={u} target="_blank" rel="noopener noreferrer"><img src={sized(u, 200)} alt="" className="h-20 w-20 rounded-2xl object-cover" /></a>)}</div>}
                      {p.dispute.status === 'open' ? <button type="button" onClick={() => decide(p)} className={cn(black, 'mt-4')}>{t('admin_ess.decide')}</button>
                        : <p className="mt-2 text-[14px] text-ink-muted">{t('admin_ess.decided')}: {({ refund_full: tx('full refund', 'remboursement total'), refund_partial: tx('partial refund', 'remboursement partiel'), no_refund: tx('no refund', 'pas de remboursement') } as Record<string, string>)[p.dispute.decision] ?? ''}{p.dispute.note ? ` · ${p.dispute.note}` : ''}</p>}
                    </div>
                  )}
                  {p.refund && (p.refund.status === 'failed' ? (
                    <div className="mt-3 rounded-[20px] bg-[#FDF0EE] p-4">
                      <p className="text-[15px] font-bold text-destructive">{t('admin_ess.refund_failed')} · {formatMoney(p.refund.amount)}</p><p className="mt-0.5 text-[14px] leading-5">{t('admin_ess.refund_failed_sub')}{p.refund.error ? ` (${p.refund.error})` : ''}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Act className={black} run={async () => { const r: any = await essAdminApi.retryRefund(p._id); if (r?.ok === false) failed(undefined, 'The refund failed again.', 'Le remboursement a encore échoué.'); else done('Refund sent', 'Remboursement envoyé'); orders.reload(); }}>{t('admin_ess.refund_retry')}</Act>
                        <button type="button" onClick={() => byHand(p)} className={cn(soft, 'bg-white')}>{t('admin_ess.refund_done')}</button>
                      </div>
                    </div>
                  ) : <p className="mt-2 text-[14px] font-semibold">{T.refund(formatMoney(p.refund.amount), T.refundStatus[p.refund.status] ?? p.refund.status)}</p>)}
                </div>
              ))}
            </article>
          ))}
        </div>
      </Body>
    </>
  );
}

function Payouts() {
  const { tx, day } = useTx();
  const { t } = useAppText();
  const { formatMoney } = useCurrency();
  const [tab, setTab] = useState<'ready' | 'history'>('ready');
  const d = useLoad(() => essAdminApi.payouts());
  const record = (p: NonNullable<typeof d.data>['ready'][number]) => askForm({
    title: `${p.shopName} · ${formatMoney(p.net)}`, body: tx('Send the money by Mobile Money first. Nothing is sent from here.', 'Envoyez d’abord l’argent par Mobile Money. Rien ne part d’ici.'), yes: t('admin_ess.record'),
    fields: [{ key: 'ref', label: tx('Transaction reference', 'Référence de la transaction'), required: true, min: 3, max: 80, hint: t('admin_ess.ref_sub') }],
    run: async (v) => { await essAdminApi.sendPayout(p.shopId, v.ref); done('Payout recorded', 'Versement enregistré'); d.reload(); },
  });
  const n = tab === 'ready' ? d.data?.ready.length : d.data?.history?.length;
  return (
    <>
      <p className="mb-5 max-w-[720px] text-[15px] leading-6 text-ink-muted">{t('admin_ess.payouts_sub')}</p>
      <div className="mb-5"><Chips value={tab} onChange={setTab} items={[{ key: 'ready', label: tx('To pay', 'À payer'), count: d.data?.ready.length || undefined }, { key: 'history', label: t('admin_ess.history') }]} /></div>
      <Body of={d} none={!n} art="coins" empty={tab === 'ready' ? t('admin_ess.none_ready') : tx('Nothing sent yet', 'Rien d’envoyé pour l’instant')} height={150}>
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
          {tab === 'ready' ? d.data?.ready.map((p) => (
            <article key={p.shopId} className={card}>
              <p className="text-[20px] font-bold tracking-[-0.02em]">{formatMoney(p.net)}</p><h2 className="text-[15px] font-semibold">{p.shopName}</h2>
              <p className="mt-2 text-[14px] leading-6 text-ink-muted">{p.count} {tx(p.count === 1 ? 'order' : 'orders', p.count > 1 ? 'commandes' : 'commande')} · {formatMoney(p.gross)} − {formatMoney(p.commission)} {t('admin_ess.commission')}<br />{p.payoutMethod ? `${provider(p.payoutMethod.provider)} ${p.payoutMethod.number} · ${p.payoutMethod.name}` : t('admin_ess.no_payout_number')}</p>
              <button type="button" disabled={!p.payoutMethod} onClick={() => record(p)} className={cn(black, 'mt-4')}>{t('admin_ess.mark_paid')}</button>
            </article>
          )) : d.data?.history.map((h) => (
            <article key={h._id} className={card}>
              <div className="flex items-baseline justify-between gap-3"><p className="text-[18px] font-bold">{formatMoney(h.net)}</p><p className="text-[14px] text-ink-muted">{day(h.sentAt)}</p></div>
              <p className="text-[15px] font-semibold">{h.shopName}</p><p className="mt-1 break-words text-[14px] text-ink-muted">{[h.to && `${provider(h.to.provider)} ${h.to.number}`, h.reference].filter(Boolean).join(' · ')}</p>
            </article>
          ))}
        </div>
      </Body>
    </>
  );
}

const FEES = [['commissionPct', 'commission_pct', 0, 50], ['serviceFee', 'service_fee', 0, 100_000], ['acceptHours', 'accept_hours', 1, 48], ['holdHours', 'hold_hours', 0, 336]] as const;

function Catalogue() {
  const { tx, lang, locale } = useTx();
  const { t } = useAppText();
  const T = essText(lang);
  const d = useLoad(() => essAdminApi.catalogue());
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const nm = (n: any) => (typeof n === 'string' ? n : (lang === 'fr' ? n?.fr : n?.en) ?? n?.en ?? '');
  const fee = (k: string) => typed[k] ?? String(d.data?.market?.[k] ?? '');
  const wrong = (k: string, min: number, max: number) => { const s = fee(k).replace(',', '.').trim(); const n = Number(s); return !s || !Number.isFinite(n) || n < min || n > max || (k !== 'commissionPct' && !Number.isInteger(n)); };
  const save = async () => {
    setBusy(true);
    try {
      const body = Object.fromEntries(FEES.map(([k]) => [k, Number(fee(k).replace(',', '.'))]));
      await essAdminApi.market(body);
      d.setData((old) => old && { ...old, market: { ...old.market, ...body } }); setTyped({});
      done('Fees saved', 'Frais enregistrés');
    } catch (e) { failed(e); } finally { setBusy(false); }
  };
  const show = async (id: string, on: boolean) => {
    const put = (v: boolean) => d.setData((old) => old && { ...old, templates: old.templates.map((x) => (x._id === id ? { ...x, isActive: v } : x)) });
    put(on);
    try { await essAdminApi.template(id, { isActive: on }); done(on ? 'Kit shown' : 'Kit hidden', on ? 'Kit affiché' : 'Kit masqué'); } catch (e) { put(!on); failed(e); }
  };
  const addType = () => askForm({
    title: t('admin_ess.new_type'), yes: t('admin_ess.add'),
    fields: [
      { key: 'en', label: tx('Name in English', 'Nom en anglais'), required: true, min: 2, max: 60 }, { key: 'fr', label: tx('Name in French', 'Nom en français'), required: true, min: 2, max: 60 },
      { key: 'icon', label: tx('Emoji', 'Emoji'), value: '📦', required: true, max: 8 }, { key: 'category', label: tx('Category', 'Catégorie'), kind: 'choice', options: CATEGORIES.map((c) => ({ value: c, label: T.cat[c] })) },
    ],
    run: async (v) => {
      const key = v.en.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40);
      if (key.length < 2) { failed(undefined, 'Write the English name with letters.', 'Écrivez le nom anglais avec des lettres.'); return false; }
      await essAdminApi.itemType(null, { key, name: { en: v.en, fr: v.fr }, icon: v.icon, category: v.category as 'kitchen' }); done('Item type added', 'Type d’article ajouté'); d.reload();
    },
  });
  const bad = FEES.some(([k, , min, max]) => wrong(k, min, max));
  return (
    <Body of={d} rows={3} height={200}>
      <div className="space-y-5">
        <section className={cn(card, 'sm:p-6')}>
          <h2 className="mb-4 text-[18px] font-bold tracking-[-0.01em]">{t('admin_ess.fees')}</h2>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {FEES.map(([k, word, min, max]) => {
              const off = wrong(k, min, max);
              return (
                <div key={k}>
                  <label htmlFor={`f-${k}`} className="mb-1.5 block text-[14px] font-semibold">{t(`admin_ess.${word}`)}</label>
                  <input id={`f-${k}`} inputMode="decimal" value={fee(k)} aria-invalid={off} onChange={(e) => setTyped({ ...typed, [k]: e.target.value })} className={field} />
                  {off && <p className="mt-1.5 text-[13px] text-destructive">{tx(`Between ${min} and ${max.toLocaleString(locale)}.`, `Entre ${min} et ${max.toLocaleString(locale)}.`)}</p>}
                </div>
              );
            })}
          </div>
          <button type="button" disabled={busy || bad || !Object.keys(typed).length} onClick={() => void save()} className={cn(blackBtn, 'mt-5')}>{busy && <Loader className="text-current" />}{tx('Save', 'Enregistrer')}</button>
        </section>
        <section className={cn(card, 'sm:p-6')}>
          <h2 className="text-[18px] font-bold tracking-[-0.01em]">{t('admin_ess.kits')}</h2><p className="text-[14px] text-ink-muted">{tx('Switch off a kit to stop showing it to students.', 'Désactivez un kit pour ne plus le montrer aux étudiants.')}</p>
          <ul className="mt-2 divide-y divide-line">{d.data?.templates.map((k: any) => <li key={k._id} className="flex min-h-16 items-center justify-between gap-4"><span className="min-w-0 text-[15px] font-semibold">{k.icon} {nm(k.name)}</span><Toggle on={k.isActive !== false} onChange={(v) => void show(k._id, v)} label={nm(k.name)} /></li>)}</ul>
        </section>
        <section className={cn(card, 'sm:p-6')}>
          <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-[18px] font-bold tracking-[-0.01em]">{t('admin_ess.item_types')}</h2><button type="button" onClick={addType} className={soft}><Plus className="h-4 w-4" />{t('admin_ess.add')}</button></div>
          <div className="flex flex-wrap gap-2">{d.data?.itemTypes.map((k: any) => <span key={k.key} className="inline-flex h-9 items-center rounded-full bg-surface-hover px-3.5 text-[14px]">{k.icon} {nm(k.name)}</span>)}</div>
        </section>
      </div>
    </Body>
  );
}
