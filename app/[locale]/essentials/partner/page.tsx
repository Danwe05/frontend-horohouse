'use client';

// Partner shops, as in the app: apply (or edit the shop), then orders to handle, items,
// kit prices and money.
import { Toggle } from '@/components/account/ui';
import { CheckBox, Select } from '@/components/ui/controls';
import { confirmAction } from '@/components/feedback/confirm';
import { Loader } from '@/components/brand/Loader';
import React, { useCallback, useEffect, useState } from 'react';
import { ImagePlus, Plus, Trash2, X } from '@/components/icons';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { field } from '@/components/account/ui';
import { EssShell, Failed, Photo, Spinner, useEss } from '@/components/essentials/EssUI';
import {
  partnerApi, pick, type ItemType, type MyItem, type MyShop, type PartnerMoney, type PartnerPart, type PartnerTemplate, type ShopFields, type Zone,
} from '@/lib/essentials';
import { errorMessage } from '@/lib/stay';
import { cn, dayZone } from '@/lib/utils';

type Tab = 'orders' | 'items' | 'kits' | 'money' | 'shop';
const input = field;
const num = (v: string) => Math.max(0, Number(v.replace(/\D/g, '')) || 0);

const TXT = {
  en: {
    title: 'My shop', tabs: { orders: 'Orders', items: 'Items', kits: 'Kits', money: 'Money', shop: 'Shop' } as Record<Tab, string>,
    applyTitle: 'Sell on HoroHouse Essentials', applySub: 'Students order kits and items; you prepare and deliver them. We pay you after delivery.',
    status: { invited: 'Invited', pending: 'Under review', approved: 'Live', rejected: 'Not approved', suspended: 'Suspended' } as Record<string, string>,
    pendingNote: 'We are checking your shop. You can already add items and kit prices.',
    name: 'Shop name', city: 'City', address: 'Address', phone: 'Phone', whatsapp: 'WhatsApp (optional)', about: 'About the shop', hours: 'Opening hours',
    minOrder: 'Minimum order (XAF)', zones: 'Delivery zones', zoneCity: 'City', zoneFee: 'Fee (XAF)', zoneMin: 'Minutes', addZone: 'Add a zone',
    payout: 'Payouts', provider: 'Provider', payNumber: 'Mobile Money number', payName: 'Name on the account', invite: 'Invite code (optional)',
    logo: 'Logo', photos: 'Shop photos', docs: 'Documents (registration, ID)', upload: 'Upload', saveDraft: 'Save draft', submit: 'Send for review', save: 'Save',
    paused: 'Pause the shop (no new orders)', saved: 'Saved', sent: 'Sent for review',
    ordersTabs: { new: 'New', active: 'In progress', done: 'Done' } as Record<string, string>, noOrders: 'No orders here.',
    accept: 'Accept', decline: 'Decline', declineReason: 'Why? (sent to the student)', packed: 'Mark packed', out: 'Out for delivery', delivered: 'Delivered',
    codePh: 'Student’s 4-digit code', codeLocked: 'Too many wrong codes. Contact support.', net: 'You receive',
    newItem: 'Add an item', editItem: 'Edit item', type: 'Type', titleF: 'Title', brand: 'Brand', desc: 'Description', price: 'Price (XAF)', stock: 'Stock',
    warranty: 'Warranty (days)', assembly: 'Assembly included', active: 'On sale', remove: 'Delete', cancel: 'Cancel', noItems: 'No items yet.',
    kitPrice: 'Your price (XAF)', prep: 'Preparation (hours)', available: 'Available', optionExtra: 'Extra for this choice', removeDiscount: 'Less when taken out',
    notSelling: 'Not selling this kit', stop: 'Stop selling',
    held: 'On hold', ready: 'Ready to pay', paidOut: 'Paid', history: 'Payouts', orders: (n: number) => `${n} order${n === 1 ? '' : 's'}`,
    signIn: 'Sign in to open your shop',
  },
  fr: {
    title: 'Ma boutique', tabs: { orders: 'Commandes', items: 'Articles', kits: 'Kits', money: 'Argent', shop: 'Boutique' },
    applyTitle: 'Vendre sur HoroHouse Essentiels', applySub: 'Les étudiants commandent des kits et des articles ; vous les préparez et les livrez. Nous vous payons après la livraison.',
    status: { invited: 'Invitée', pending: 'En vérification', approved: 'En ligne', rejected: 'Refusée', suspended: 'Suspendue' },
    pendingNote: 'Nous vérifions votre boutique. Vous pouvez déjà ajouter des articles et des prix de kits.',
    name: 'Nom de la boutique', city: 'Ville', address: 'Adresse', phone: 'Téléphone', whatsapp: 'WhatsApp (facultatif)', about: 'À propos', hours: 'Horaires',
    minOrder: 'Commande minimum (XAF)', zones: 'Zones de livraison', zoneCity: 'Ville', zoneFee: 'Frais (XAF)', zoneMin: 'Minutes', addZone: 'Ajouter une zone',
    payout: 'Paiements', provider: 'Opérateur', payNumber: 'Numéro Mobile Money', payName: 'Nom du titulaire', invite: 'Code d’invitation (facultatif)',
    logo: 'Logo', photos: 'Photos de la boutique', docs: 'Documents (registre, pièce d’identité)', upload: 'Envoyer', saveDraft: 'Enregistrer le brouillon', submit: 'Envoyer pour vérification', save: 'Enregistrer',
    paused: 'Mettre en pause (pas de nouvelles commandes)', saved: 'Enregistré', sent: 'Envoyée pour vérification',
    ordersTabs: { new: 'Nouvelles', active: 'En cours', done: 'Terminées' }, noOrders: 'Aucune commande ici.',
    accept: 'Accepter', decline: 'Refuser', declineReason: 'Pourquoi ? (envoyé à l’étudiant)', packed: 'Marquer préparée', out: 'En livraison', delivered: 'Livrée',
    codePh: 'Code à 4 chiffres de l’étudiant', codeLocked: 'Trop de codes erronés. Contactez le support.', net: 'Vous recevez',
    newItem: 'Ajouter un article', editItem: 'Modifier l’article', type: 'Type', titleF: 'Titre', brand: 'Marque', desc: 'Description', price: 'Prix (XAF)', stock: 'Stock',
    warranty: 'Garantie (jours)', assembly: 'Montage compris', active: 'En vente', remove: 'Supprimer', cancel: 'Annuler', noItems: 'Aucun article pour l’instant.',
    kitPrice: 'Votre prix (XAF)', prep: 'Préparation (heures)', available: 'Disponible', optionExtra: 'Supplément pour ce choix', removeDiscount: 'En moins si retiré',
    notSelling: 'Vous ne vendez pas ce kit', stop: 'Arrêter la vente',
    held: 'En attente', ready: 'Prêt à payer', paidOut: 'Payé', history: 'Versements', orders: (n: number) => `${n} commande${n === 1 ? '' : 's'}`,
    signIn: 'Connectez-vous pour ouvrir votre boutique',
  },
};
type PT = typeof TXT.en;

export default function PartnerPage() {
  const { locale, base } = useEss();
  const P: PT = locale === 'fr' ? (TXT.fr as PT) : TXT.en;
  const { isAuthenticated, isLoading } = useAuth() as any;
  const [shop, setShop] = useState<MyShop | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<Tab>('orders');

  const load = useCallback(() => {
    setFailed(false);
    partnerApi.myShop().then((r) => setShop(r?.shop ?? null)).catch(() => setFailed(true));
  }, []);
  useEffect(() => { if (isAuthenticated) load(); }, [isAuthenticated, load]);

  if (!isLoading && !isAuthenticated) return <EssShell title={P.title} back={base}><p className="py-16 text-center text-ink-muted">{P.signIn}</p></EssShell>;
  if (failed) return <EssShell title={P.title} back={base}><Failed onRetry={load} /></EssShell>;
  if (shop === undefined) return <EssShell title={P.title} back={base}><Spinner /></EssShell>;

  const applying = !shop || shop.status === 'invited' || shop.status === 'rejected';
  if (applying) {
    return (
      <EssShell title={P.applyTitle} back={base}>
        <p className="text-[15px] text-ink-muted -mt-3 mb-6 max-w-2xl">{P.applySub}</p>
        {shop?.statusReason && <p className="text-[14px] text-destructive mb-4">{shop.statusReason}</p>}
        <ShopForm P={P} shop={shop} applying onSaved={setShop} />
      </EssShell>
    );
  }

  return (
    <EssShell title={shop.name} back={base} right={<span className={cn('h-8 px-3 rounded-full text-[13px] font-semibold flex items-center', shop.status === 'approved' ? 'bg-surface-hover text-ink' : 'bg-surface-hover text-ink')}>{P.status[shop.status]}</span>}>
      {shop.status === 'pending' && <p className="text-[14px] text-ink-muted -mt-3 mb-4">{P.pendingNote}</p>}
      {shop.statusReason && shop.status === 'suspended' && <p className="text-[14px] text-destructive mb-4">{shop.statusReason}</p>}
      <div className="flex gap-6 border-b border-line mb-6 overflow-x-auto">
        {(Object.keys(P.tabs) as Tab[]).map((k) => (
          <button key={k} onClick={() => setTab(k)} className={cn('pb-3 text-[15px] font-semibold -mb-px border-b-2 whitespace-nowrap', tab === k ? 'border-ink' : 'border-transparent text-ink-muted')}>{P.tabs[k]}</button>
        ))}
      </div>
      {tab === 'orders' && <Orders P={P} />}
      {tab === 'items' && <Items P={P} />}
      {tab === 'kits' && <Kits P={P} />}
      {tab === 'money' && <Money P={P} />}
      {tab === 'shop' && <ShopForm P={P} shop={shop} onSaved={setShop} />}
    </EssShell>
  );
}

// ── Shop details / application ──────────────────────────────────────────────
function Uploader({ label, onUrl, kind = 'photo', disabled }: { label: string; onUrl: (u: string) => void; kind?: 'photo' | 'document'; disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  return (
    <label className={cn('h-10 px-4 rounded-full border border-ink text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer', (busy || disabled) && 'opacity-40 pointer-events-none')}>
      {busy ? <Loader className="text-current" /> : <ImagePlus className="w-4 h-4" />}{label}
      <input type="file" accept={kind === 'document' ? 'image/*,application/pdf' : 'image/*'} className="hidden" onChange={async (e) => {
        const f = e.target.files?.[0]; e.target.value = '';
        if (!f) return;
        setBusy(true);
        try { onUrl((await partnerApi.upload(f, kind)).url); } catch (err) { toast.error(errorMessage(err, 'Upload failed')); } finally { setBusy(false); }
      }} />
    </label>
  );
}

function ShopForm({ P, shop, applying, onSaved }: { P: PT; shop: MyShop | null; applying?: boolean; onSaved: (s: MyShop) => void }) {
  const [f, setF] = useState<ShopFields & { paused?: boolean }>(() => ({
    name: shop?.name ?? '', city: shop?.city ?? '', address: shop?.address ?? '', phone: shop?.phone ?? '', whatsapp: shop?.whatsapp ?? '',
    about: shop?.about ?? '', openingHours: shop?.openingHours ?? '', minOrder: shop?.minOrder ?? 0, logo: shop?.logo, photos: shop?.photos ?? [],
    documents: shop?.documents ?? [], zones: shop?.zones?.length ? shop.zones : [], payoutMethod: shop?.payoutMethod ?? { provider: 'mtn_momo', number: '', name: '' },
    paused: shop?.paused ?? false,
  }));
  const [invite, setInvite] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((cur) => ({ ...cur, [k]: v }));
  const zones = f.zones ?? [];
  const setZone = (i: number, patch: Partial<Zone>) => set('zones', zones.map((z, j) => (j === i ? { ...z, ...patch } : z)));

  const send = async (mode: 'draft' | 'submit' | 'save') => {
    setBusy(mode);
    try {
      const body: any = { ...f, whatsapp: f.whatsapp || undefined, about: f.about || undefined, openingHours: f.openingHours || undefined,
        zones: zones.filter((z) => z.city.trim()).map((z) => ({ ...z, minutes: Math.max(15, z.minutes) })),
        payoutMethod: f.payoutMethod?.number ? f.payoutMethod : undefined };
      if (applying) { delete body.paused; }
      const r = applying
        ? await partnerApi.apply({ ...body, inviteCode: invite.trim() || undefined, submit: mode === 'submit' })
        : await partnerApi.updateShop(body);
      onSaved(r.shop);
      toast.success(mode === 'submit' ? P.sent : P.saved);
    } catch (e) { toast.error(errorMessage(e, 'Error')); } finally { setBusy(null); }
  };

  const field = (k: 'name' | 'city' | 'address' | 'phone' | 'whatsapp' | 'openingHours', label: string, max: number) => (
    <label><span className="text-[14px] font-medium">{label}</span>
      <input value={(f[k] as string) ?? ''} maxLength={max} onChange={(e) => set(k, e.target.value)} className={cn(input, 'mt-1')} /></label>
  );

  return (
    <div className="max-w-3xl space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {field('name', P.name, 80)}{field('city', P.city, 60)}
        <div className="sm:col-span-2">{field('address', P.address, 200)}</div>
        {field('phone', P.phone, 16)}{field('whatsapp', P.whatsapp, 16)}
        {field('openingHours', P.hours, 120)}
        <label><span className="text-[14px] font-medium">{P.minOrder}</span><input inputMode="numeric" value={f.minOrder || ''} onChange={(e) => set('minOrder', num(e.target.value))} className={cn(input, 'mt-1')} /></label>
        <label className="sm:col-span-2"><span className="text-[14px] font-medium">{P.about}</span>
          <textarea value={f.about ?? ''} maxLength={600} rows={3} onChange={(e) => set('about', e.target.value)} className="mt-1 w-full rounded-2xl border border-field p-3 text-[15px]" /></label>
        {applying && <label><span className="text-[14px] font-medium">{P.invite}</span><input value={invite} maxLength={12} onChange={(e) => setInvite(e.target.value)} className={cn(input, 'mt-1')} /></label>}
      </div>

      <section>
        <h3 className="text-[17px] font-semibold mb-2">{P.zones}</h3>
        <div className="space-y-2">
          {zones.map((z, i) => (
            <div key={i} className="grid grid-cols-[1fr_120px_100px_44px] gap-2">
              <input placeholder={P.zoneCity} value={z.city} maxLength={60} onChange={(e) => setZone(i, { city: e.target.value })} className={input} />
              <input placeholder={P.zoneFee} inputMode="numeric" value={z.fee || ''} onChange={(e) => setZone(i, { fee: num(e.target.value) })} className={input} />
              <input placeholder={P.zoneMin} inputMode="numeric" value={z.minutes || ''} onChange={(e) => setZone(i, { minutes: num(e.target.value) })} className={input} />
              <button aria-label="Remove" onClick={() => set('zones', zones.filter((_, j) => j !== i))} className="w-11 h-11 rounded-2xl border border-line flex items-center justify-center"><Trash2 className="w-4 h-4" /></button>
            </div>
          ))}
        </div>
        <button onClick={() => set('zones', [...zones, { city: f.city ?? '', fee: 1000, minutes: 120 }])} className="mt-2 h-10 px-4 rounded-full border border-ink text-[14px] font-semibold inline-flex items-center gap-2"><Plus className="w-4 h-4" />{P.addZone}</button>
      </section>

      <section>
        <h3 className="text-[17px] font-semibold mb-2">{P.payout}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Select value={f.payoutMethod?.provider ?? 'mtn_momo'} onChange={(e) => set('payoutMethod', { ...(f.payoutMethod ?? { number: '', name: '' }), provider: e.target.value as any })} className={input}>
            <option value="mtn_momo">MTN MoMo</option><option value="orange_money">Orange Money</option>
          </Select>
          <input placeholder={P.payNumber} value={f.payoutMethod?.number ?? ''} maxLength={16} onChange={(e) => set('payoutMethod', { ...(f.payoutMethod as any), number: e.target.value })} className={input} />
          <input placeholder={P.payName} value={f.payoutMethod?.name ?? ''} maxLength={80} onChange={(e) => set('payoutMethod', { ...(f.payoutMethod as any), name: e.target.value })} className={input} />
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-[17px] font-semibold">{P.logo}</h3>
        <div className="flex items-center gap-3">{f.logo && <Photo src={f.logo} alt="" className="w-16 h-16 rounded-full" />}<Uploader label={P.upload} onUrl={(u) => set('logo', u)} /></div>
        <h3 className="text-[17px] font-semibold pt-3">{P.photos}</h3>
        <div className="flex flex-wrap gap-3 items-center">
          {(f.photos ?? []).map((u) => (
            <div key={u} className="relative"><Photo src={u} alt="" className="w-24 h-20 rounded-2xl" />
              <button aria-label="Remove" onClick={() => set('photos', (f.photos ?? []).filter((x) => x !== u))} className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-white shadow flex items-center justify-center"><X className="w-3 h-3" /></button></div>
          ))}
          <Uploader label={P.upload} disabled={(f.photos?.length ?? 0) >= 8} onUrl={(u) => set('photos', [...(f.photos ?? []), u])} />
        </div>
        <h3 className="text-[17px] font-semibold pt-3">{P.docs}</h3>
        <ul className="text-[14px] space-y-1">
          {(f.documents ?? []).map((d, i) => (
            <li key={d.url} className="flex items-center gap-2"><a href={d.url} target="_blank" rel="noopener noreferrer" className="underline">{d.kind} {i + 1}</a>
              <button aria-label="Remove" onClick={() => set('documents', (f.documents ?? []).filter((x) => x.url !== d.url))}><X className="w-3 h-3" /></button></li>
          ))}
        </ul>
        <div className="flex gap-2">
          <Uploader label="ID" kind="document" disabled={(f.documents?.length ?? 0) >= 6} onUrl={(u) => set('documents', [...(f.documents ?? []), { kind: 'id', url: u }])} />
          <Uploader label="RCCM" kind="document" disabled={(f.documents?.length ?? 0) >= 6} onUrl={(u) => set('documents', [...(f.documents ?? []), { kind: 'registration', url: u }])} />
        </div>
      </section>

      {!applying && (
        <div className="flex items-center justify-between gap-4"><span className="text-[15px]">{P.paused}</span><Toggle on={!!f.paused} onChange={(v) => set('paused', v)} label={P.paused} /></div>
      )}

      <div className="flex flex-wrap gap-3">
        {applying ? (
          <>
            <button disabled={!!busy} onClick={() => send('draft')} className="h-12 px-6 rounded-full border border-ink font-semibold disabled:opacity-40">{P.saveDraft}</button>
            <button disabled={!!busy} onClick={() => send('submit')} className="h-12 px-6 rounded-full bg-ink text-white font-semibold disabled:opacity-40 flex items-center gap-2">{busy === 'submit' && <Loader className="text-current" />}{P.submit}</button>
          </>
        ) : (
          <button disabled={!!busy} onClick={() => send('save')} className="h-12 px-6 rounded-full bg-ink text-white font-semibold disabled:opacity-40 flex items-center gap-2">{busy && <Loader className="text-current" />}{P.save}</button>
        )}
      </div>
    </div>
  );
}

// ── Orders ──────────────────────────────────────────────────────────────────
function Orders({ P }: { P: PT }) {
  const { locale, T, money } = useEss();
  const [view, setView] = useState<'new' | 'active' | 'done'>('new');
  const [data, setData] = useState<{ counts: { new: number; active: number }; orders: PartnerPart[] } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [codes, setCodes] = useState<Record<string, string>>({});

  const load = useCallback(() => { partnerApi.orders(view).then(setData).catch(() => setData({ counts: { new: 0, active: 0 }, orders: [] })); }, [view]);
  useEffect(() => { setData(null); load(); }, [load]);

  const act = async (p: PartnerPart, action: 'accept' | 'decline' | 'packed' | 'out' | 'delivered') => {
    const body: { reason?: string; code?: string } = {};
    if (action === 'decline') { const r = window.prompt(P.declineReason); if (r === null) return; body.reason = r.trim() || undefined; }
    if (action === 'delivered') body.code = (codes[p.partId] ?? '').trim();
    setBusy(p.partId + action);
    try { await partnerApi.act(p.partId, action, body); load(); } catch (e) { toast.error(errorMessage(e, 'Error')); } finally { setBusy(null); }
  };
  const fmt = (d: string) => new Date(d).toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...dayZone(d) });

  return (
    <div>
      <div className="flex gap-2 mb-5">
        {(['new', 'active', 'done'] as const).map((k) => (
          <button key={k} onClick={() => setView(k)} className={cn('h-9 px-4 rounded-full border text-[14px] font-medium', view === k ? 'bg-ink text-white border-ink' : 'border-line')}>
            {P.ordersTabs[k]}{k !== 'done' && data?.counts?.[k] ? ` · ${data.counts[k]}` : ''}
          </button>
        ))}
      </div>
      {!data ? <Spinner /> : !data.orders.length ? <p className="text-ink-muted py-10">{P.noOrders}</p> : (
        <div className="space-y-4">
          {data.orders.map((p) => (
            <div key={p.partId} className="rounded-[24px] border border-line p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[16px] font-semibold">#{p.number} · {T.part[p.status]}</p>
                <p className="text-[14px]">{P.net}: <span className="font-semibold">{money(p.net)}</span></p>
              </div>
              <p className="text-[14px] text-ink-muted mt-1">{fmt(p.delivery.date)} · {p.delivery.slot} · {p.delivery.city}{p.delivery.district ? `, ${p.delivery.district}` : ''}{p.delivery.address ? ` · ${p.delivery.address}` : ''}</p>
              <p className="text-[14px] text-ink-muted">{p.recipient.name}{p.recipient.phone ? ` · ${p.recipient.phone}` : ''}</p>
              {p.delivery.note && <p className="text-[14px] italic text-ink-muted">“{p.delivery.note}”</p>}
              <ul className="mt-3 text-[15px] space-y-1">
                {p.lines.map((l, i) => (
                  <li key={i}>{pick(l.name, locale)} ×{l.qty}{l.choices?.length ? ` (${l.choices.map((c) => pick(c, locale)).join(', ')})` : ''}{l.removed?.length ? ` − ${l.removed.map((c) => pick(c, locale)).join(', ')}` : ''}</li>
                ))}
              </ul>
              {p.dispute && <p className="text-[14px] text-destructive mt-2">{T.reasons[p.dispute.reason]}{p.dispute.text ? `: ${p.dispute.text}` : ''}</p>}
              <div className="flex flex-wrap items-center gap-2 mt-4">
                {p.status === 'placed' && <>
                  <button disabled={!!busy} onClick={() => act(p, 'accept')} className="h-10 px-4 rounded-full bg-ink text-white text-[14px] font-semibold disabled:opacity-40">{P.accept}</button>
                  <button disabled={!!busy} onClick={() => act(p, 'decline')} className="h-10 px-4 rounded-full border border-line text-[14px] font-semibold disabled:opacity-40">{P.decline}</button>
                </>}
                {p.status === 'accepted' && <button disabled={!!busy} onClick={() => act(p, 'packed')} className="h-10 px-4 rounded-full bg-ink text-white text-[14px] font-semibold disabled:opacity-40">{P.packed}</button>}
                {p.status === 'packed' && <button disabled={!!busy} onClick={() => act(p, 'out')} className="h-10 px-4 rounded-full bg-ink text-white text-[14px] font-semibold disabled:opacity-40">{P.out}</button>}
                {p.status === 'out' && (p.codeLocked ? <p className="text-[14px] text-destructive">{P.codeLocked}</p> : <>
                  <input value={codes[p.partId] ?? ''} maxLength={4} inputMode="numeric" placeholder={P.codePh} onChange={(e) => setCodes({ ...codes, [p.partId]: e.target.value.replace(/\D/g, '') })} className={cn(input, 'w-56')} />
                  <button disabled={!!busy || (codes[p.partId] ?? '').length !== 4} onClick={() => act(p, 'delivered')} className="h-11 px-4 rounded-full bg-ink text-white text-[14px] font-semibold disabled:opacity-40">{P.delivered}</button>
                </>)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Items ───────────────────────────────────────────────────────────────────
type Draft = { _id?: string; itemTypeKey: string; title: string; brand: string; description: string; price: number; stock: number; warrantyDays: number; assembly: boolean; isActive: boolean; photos: string[]; options: MyItem['options'] };
const emptyDraft = (key = ''): Draft => ({ itemTypeKey: key, title: '', brand: '', description: '', price: 0, stock: 1, warrantyDays: 0, assembly: false, isActive: true, photos: [], options: [] });

function Items({ P }: { P: PT }) {
  const { locale, money } = useEss();
  const [items, setItems] = useState<MyItem[] | null>(null);
  const [types, setTypes] = useState<ItemType[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    partnerApi.items().then(setItems).catch(() => setItems([]));
    partnerApi.itemTypes().then(setTypes).catch(() => undefined);
  }, []);

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    try {
      const { _id, ...body } = draft;
      const payload: any = { ...body, brand: body.brand || undefined, description: body.description || undefined, warrantyDays: body.warrantyDays || undefined };
      setItems(_id ? await partnerApi.updateItem(_id, payload) : await partnerApi.createItem(payload));
      setDraft(null);
    } catch (e) { toast.error(errorMessage(e, 'Error')); } finally { setBusy(false); }
  };
  const del = async (id: string) => {
    if (!(await confirmAction({ title: P.remove + '?', danger: true }))) return;
    try { setItems(await partnerApi.deleteItem(id)); setDraft(null); } catch (e) { toast.error(errorMessage(e, 'Error')); }
  };

  if (!items) return <Spinner />;
  if (draft) {
    const d = draft; const up = (patch: Partial<Draft>) => setDraft({ ...d, ...patch });
    return (
      <div className="max-w-2xl space-y-4">
        <h3 className="text-[20px] font-semibold">{d._id ? P.editItem : P.newItem}</h3>
        <label className="block"><span className="text-[14px] font-medium">{P.type}</span>
          <Select value={d.itemTypeKey} disabled={!!d._id} onChange={(e) => up({ itemTypeKey: e.target.value })} className={cn(input, 'mt-1')}>
            <option value="" disabled>—</option>
            {types.map((t) => <option key={t.key} value={t.key}>{pick(t.name, locale)}</option>)}
          </Select></label>
        <label className="block"><span className="text-[14px] font-medium">{P.titleF}</span><input value={d.title} maxLength={100} onChange={(e) => up({ title: e.target.value })} className={cn(input, 'mt-1')} /></label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label><span className="text-[14px] font-medium">{P.brand}</span><input value={d.brand} maxLength={60} onChange={(e) => up({ brand: e.target.value })} className={cn(input, 'mt-1')} /></label>
          <label><span className="text-[14px] font-medium">{P.price}</span><input inputMode="numeric" value={d.price || ''} onChange={(e) => up({ price: num(e.target.value) })} className={cn(input, 'mt-1')} /></label>
          <label><span className="text-[14px] font-medium">{P.stock}</span><input inputMode="numeric" value={d.stock} onChange={(e) => up({ stock: num(e.target.value) })} className={cn(input, 'mt-1')} /></label>
          <label><span className="text-[14px] font-medium">{P.warranty}</span><input inputMode="numeric" value={d.warrantyDays || ''} onChange={(e) => up({ warrantyDays: Math.min(3650, num(e.target.value)) })} className={cn(input, 'mt-1')} /></label>
        </div>
        <label className="block"><span className="text-[14px] font-medium">{P.desc}</span>
          <textarea value={d.description} maxLength={800} rows={3} onChange={(e) => up({ description: e.target.value })} className="mt-1 w-full rounded-2xl border border-field p-3 text-[15px]" /></label>
        <div className="flex flex-wrap gap-3 items-center">
          {d.photos.map((u) => (
            <div key={u} className="relative"><Photo src={u} alt="" className="w-24 h-24 rounded-2xl" />
              <button aria-label="Remove" onClick={() => up({ photos: d.photos.filter((x) => x !== u) })} className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-white shadow flex items-center justify-center"><X className="w-3 h-3" /></button></div>
          ))}
          <Uploader label={P.upload} disabled={d.photos.length >= 8} onUrl={(u) => setDraft((cur) => (cur ? { ...cur, photos: [...cur.photos, u] } : cur))} />
        </div>
        <label className="flex items-center gap-3"><CheckBox checked={d.assembly} onChange={(e) => up({ assembly: e.target.checked })} />{P.assembly}</label>
        <div className="flex items-center justify-between gap-4"><span>{P.active}</span><Toggle on={d.isActive} onChange={(v) => up({ isActive: v })} label={P.active} /></div>
        <div className="flex gap-3">
          <button disabled={busy || !d.itemTypeKey || !d.title.trim() || !d.price} onClick={save} className="h-11 px-6 rounded-full bg-ink text-white font-semibold disabled:opacity-40 flex items-center gap-2">{busy && <Loader className="text-current" />}{P.save}</button>
          <button onClick={() => setDraft(null)} className="h-11 px-6 rounded-full border border-line font-semibold">{P.cancel}</button>
          {d._id && <button onClick={() => del(d._id!)} className="h-11 px-4 rounded-full text-destructive font-semibold">{P.remove}</button>}
        </div>
      </div>
    );
  }
  return (
    <div>
      <button onClick={() => setDraft(emptyDraft(types[0]?.key))} className="h-11 px-5 rounded-full bg-ink text-white font-semibold inline-flex items-center gap-2 mb-5"><Plus className="w-4 h-4" />{P.newItem}</button>
      {!items.length ? <p className="text-ink-muted">{P.noItems}</p> : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
          {items.map((i) => (
            <button key={i._id} onClick={() => setDraft({ _id: i._id, itemTypeKey: i.itemTypeKey, title: i.title, brand: i.brand ?? '', description: i.description ?? '', price: i.price, stock: i.stock, warrantyDays: i.warrantyDays ?? 0, assembly: i.assembly, isActive: i.isActive, photos: i.photos, options: i.options })}
              className={cn('text-left', !i.isActive && 'opacity-50')}>
              <Photo src={i.photos[0]} alt={i.title} className="w-full aspect-square rounded-2xl" />
              <p className="text-[13px] text-ink-muted mt-2">{pick(i.type?.name, locale)}</p>
              <p className="text-[15px] font-semibold line-clamp-1">{i.title}</p>
              <p className="text-[14px]">{money(i.price)} · {P.stock} {i.stock}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Kit prices ──────────────────────────────────────────────────────────────
function Kits({ P }: { P: PT }) {
  const { locale } = useEss();
  const [list, setList] = useState<PartnerTemplate[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { partnerApi.templates().then(setList).catch(() => setList([])); }, []);
  if (!list) return <Spinner />;
  return (
    <div className="space-y-3 max-w-3xl">
      {list.map((t) => (
        <div key={t._id} className="rounded-[24px] border border-line p-5">
          <button onClick={() => setOpen(open === t._id ? null : t._id)} className="w-full flex items-center justify-between gap-3 text-left">
            <span className="text-[17px] font-semibold">{pick(t.name, locale)}</span>
            <span className="text-[14px] text-ink-muted">{t.offer ? `${t.offer.price.toLocaleString()} XAF${t.offer.available ? '' : ' · ⏸'}` : P.notSelling}</span>
          </button>
          {open === t._id && <KitEditor P={P} t={t} onSaved={(l) => { setList(l); setOpen(null); }} />}
        </div>
      ))}
    </div>
  );
}

function KitEditor({ P, t, onSaved }: { P: PT; t: PartnerTemplate; onSaved: (l: PartnerTemplate[]) => void }) {
  const { locale } = useEss();
  const [price, setPrice] = useState(t.offer?.price ?? 0);
  const [prep, setPrep] = useState(t.offer?.prepHours ?? 24);
  const [available, setAvailable] = useState(t.offer?.available ?? true);
  const [optionPrices, setOptionPrices] = useState<Record<string, number>>(t.offer?.optionPrices ?? {});
  const [removeDiscounts, setRemoveDiscounts] = useState<Record<string, number>>(t.offer?.removeDiscounts ?? {});
  const [photos, setPhotos] = useState<string[]>(t.offer?.photos ?? []);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { onSaved(await partnerApi.putKitOffer(t._id, { price, prepHours: prep, available, optionPrices, removeDiscounts, photos })); }
    catch (e) { toast.error(errorMessage(e, 'Error')); } finally { setBusy(false); }
  };
  const stop = async () => {
    setBusy(true);
    try { onSaved(await partnerApi.removeKitOffer(t._id)); } catch (e) { toast.error(errorMessage(e, 'Error')); } finally { setBusy(false); }
  };
  return (
    <div className="mt-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label><span className="text-[14px] font-medium">{P.kitPrice}</span><input inputMode="numeric" value={price || ''} onChange={(e) => setPrice(num(e.target.value))} className={cn(input, 'mt-1')} /></label>
        <label><span className="text-[14px] font-medium">{P.prep}</span><input inputMode="numeric" value={prep} onChange={(e) => setPrep(Math.min(240, num(e.target.value)))} className={cn(input, 'mt-1')} /></label>
      </div>
      {t.options.map((o) => (
        <div key={o.key}>
          <p className="text-[14px] font-medium">{pick(o.label, locale)} · {P.optionExtra}</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-1">
            {o.values.map((v) => {
              const k = `${o.key}:${v.key}`;
              return <label key={k} className="text-[13px]">{pick(v.label, locale)}<input inputMode="numeric" value={optionPrices[k] || ''} onChange={(e) => setOptionPrices({ ...optionPrices, [k]: num(e.target.value) })} className={cn(input, 'mt-1')} /></label>;
            })}
          </div>
        </div>
      ))}
      {t.lines.some((l) => l.removable) && (
        <div>
          <p className="text-[14px] font-medium">{P.removeDiscount}</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-1">
            {t.lines.filter((l) => l.removable).map((l) => (
              <label key={l.itemTypeKey} className="text-[13px]">{pick(l.name, locale) || l.itemTypeKey}<input inputMode="numeric" value={removeDiscounts[l.itemTypeKey] || ''} onChange={(e) => setRemoveDiscounts({ ...removeDiscounts, [l.itemTypeKey]: num(e.target.value) })} className={cn(input, 'mt-1')} /></label>
            ))}
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-3 items-center">
        {photos.map((u) => (
          <div key={u} className="relative"><Photo src={u} alt="" className="w-24 h-20 rounded-2xl" />
            <button aria-label="Remove" onClick={() => setPhotos(photos.filter((x) => x !== u))} className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-white shadow flex items-center justify-center"><X className="w-3 h-3" /></button></div>
        ))}
        <Uploader label={P.upload} disabled={photos.length >= 8} onUrl={(u) => setPhotos((cur) => [...cur, u])} />
      </div>
      <div className="flex items-center justify-between gap-4"><span>{P.available}</span><Toggle on={available} onChange={setAvailable} label={P.available} /></div>
      <div className="flex gap-3">
        <button disabled={busy || !price} onClick={save} className="h-11 px-6 rounded-full bg-ink text-white font-semibold disabled:opacity-40">{P.save}</button>
        {t.offer && <button disabled={busy} onClick={stop} className="h-11 px-4 rounded-full text-destructive font-semibold">{P.stop}</button>}
      </div>
    </div>
  );
}

// ── Money ───────────────────────────────────────────────────────────────────
function Money({ P }: { P: PT }) {
  const { locale, money } = useEss();
  const [m, setM] = useState<PartnerMoney | null>(null);
  useEffect(() => { partnerApi.money().then(setM).catch(() => setM(null)); }, []);
  if (!m) return <Spinner />;
  const fmt = (d: string) => new Date(d).toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', ...dayZone(d) });
  return (
    <div className="max-w-3xl">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {([['held', m.held], ['ready', m.ready], ['paidOut', m.paid]] as const).map(([k, v]) => (
          <div key={k} className="rounded-[24px] border border-line p-5">
            <p className="text-[13px] text-ink-muted">{P[k]}</p>
            <p className="text-[22px] font-bold tracking-[-0.02em]">{money(v.net)}</p>
            <p className="text-[13px] text-ink-muted">{P.orders(v.count)}</p>
          </div>
        ))}
      </div>
      {m.payoutMethod && <p className="text-[14px] text-ink-muted mt-4">{m.payoutMethod.provider === 'mtn_momo' ? 'MTN MoMo' : 'Orange Money'} · {m.payoutMethod.number} · {m.payoutMethod.name}</p>}
      {m.payouts?.length > 0 && (
        <>
          <h3 className="text-[18px] font-semibold mt-8 mb-3">{P.history}</h3>
          <ul className="divide-y divide-[#EBEBEB]">
            {m.payouts.map((p) => (
              <li key={p._id} className="py-3 flex justify-between text-[15px]"><span>{fmt(p.sentAt)} · {P.orders(p.orders)} · {p.reference}</span><span className="font-semibold">{money(p.net)}</span></li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
