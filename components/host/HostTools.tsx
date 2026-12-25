'use client';

// Host tools from the app, on one page: messages to guests, promo codes, co-hosts, the check-in guide and the
// price tip for each listing.
import { DateInput, Select } from '@/components/ui/controls';
import { confirmAction } from '@/components/feedback/confirm';
import { Loader } from '@/components/brand/Loader';
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Tag, Trash2, Users, BookOpen, TrendingUp, Check, X, ImagePlus, MessageCircle } from '@/components/icons';
import { toast } from 'sonner';
import apiClient from '@/lib/api';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCurrency } from '@/hooks/useCurrency';
import { errorMessage } from '@/lib/stay';
import { cn } from '@/lib/utils';
import { GuestMessages } from './GuestMessages';

type Tab = 'messages' | 'promo' | 'cohosts' | 'guide' | 'price';
type Listing = { _id: string; title?: string; city?: string; listingType?: string };
type Promo = {
  id: string; code: string; percentOff: number; propertyIds: string[]; minNights: number;
  startsAt: string | null; endsAt: string | null; maxUses: number | null; uses: number; isActive: boolean;
};
type CoHost = { _id: string; status: 'pending' | 'active'; contact: string; name?: string };
type MyCoHosting = { _id: string; status: 'pending' | 'active'; property: { _id: string; title?: string; city?: string } };
type Suggestion =
  | { available: false; reason: 'plan' | 'rooms' | 'not_enough_data'; limit?: number }
  | { available: true; scope: 'similar' | 'city'; city: string; comparableCount: number; currentPrice: number; suggestedPrice: number; low: number; high: number; suggestedWeekendPrice: number | null };
type Guide = { wifiName?: string; wifiPassword?: string; directions?: string; accessInstructions?: string; parking?: string; houseManual?: string; emergencyPhone?: string; photos?: { url: string; publicId: string; caption?: string }[] };
const MAX_GUIDE_PHOTOS = 8;

const unwrap = (r: any) => (r && !Array.isArray(r) && typeof r === 'object' && r.data !== undefined ? r.data : r);
const call = async (method: string, url: string, data?: any) => unwrap(await apiClient.request({ method, url, ...(data !== undefined ? { data } : {}) }));

const EN = {
  title: 'Host tools', tabs: { messages: 'Messages to guests', promo: 'Promo codes', cohosts: 'Co-hosts', guide: 'Check-in guide', price: 'Price tips' } as Record<Tab, string>,
  listing: 'Listing', pick: 'Choose a listing', none: 'You have no listings yet.', error: 'Something went wrong', saved: 'Saved',
  // promo
  promoIntro: 'Give guests a percentage off their nights. They type the code when they book.',
  promoLocked: 'Promo codes come with the Starter plan and above.', seePlans: 'See plans',
  newCode: 'New code', code: 'Code', codeHint: '4 to 16 letters or numbers', percent: '% off', minNights: 'Minimum nights',
  endsAt: 'Ends on (optional)', maxUses: 'Uses allowed (optional)', forListings: 'For', allListings: 'All my listings',
  create: 'Create', cancel: 'Cancel', noCodes: 'No promo code yet.', used: (u: number, m: number | null) => (m ? `${u} of ${m} used` : `${u} used`),
  active: 'Active', paused: 'Paused', del: 'Delete', delConfirm: (c: string) => `Delete the code ${c}?`, until: (d: string) => `until ${d}`,
  off: (p: number) => `${p}% off`, minN: (n: number) => (n > 1 ? `from ${n} nights` : ''),
  // co-hosts
  coIntro: 'A co-host helps you run a listing: messages, bookings and the calendar. Payouts stay yours.',
  invite: 'Invite', contact: 'Their email or phone number', contactPh: 'name@example.com or 6XXXXXXXX', pending: 'Invited', remove: 'Remove',
  removeConfirm: 'Remove this co-host?', noCo: 'No co-host on this listing.', invited: 'Invitation sent',
  myInvites: 'Listings you co-host', accept: 'Accept', decline: 'Decline',
  // guide
  guideIntro: 'Guests see this guide once their booking is confirmed, shortly before they arrive.',
  wifiName: 'Wi-Fi network', wifiPassword: 'Wi-Fi password', directions: 'Directions', access: 'How to get in', parking: 'Parking',
  manual: 'House manual', emergency: 'Emergency contact', save: 'Save', photosNote: 'Photos of the entrance, the key box or the building help guests find their way. Up to 8.', addPhoto: 'Add a photo', caption: 'Caption (optional)', photoTooBig: 'The photo is too large (10 MB maximum)',
  // price
  priceIntro: 'A suggested nightly price from similar listings near yours.', current: 'Your price', suggested: 'Suggested', weekends: 'Weekends',
  similar: (n: number, c: string, lo: string, hi: string) => `Based on ${n} similar listings in ${c}, most asking ${lo} to ${hi}. These are asking prices, not what guests paid.`,
  cityBased: (n: number, c: string, lo: string, hi: string) => `Based on ${n} listings of a similar size in ${c}, most asking ${lo} to ${hi}. These are asking prices, not what guests paid.`,
  apply: 'Use this price', applied: 'Price updated', planLock: 'Your plan doesn’t include smart pricing on this listing.',
  roomsNo: 'Hotels set a price per room type, so there’s no single tip here.', notEnough: 'Not enough similar listings nearby yet to suggest a price.',
  shortOnly: 'Price tips are for nightly stays.',
};
const FR: typeof EN = {
  title: 'Outils hôte', tabs: { messages: 'Messages aux voyageurs', promo: 'Codes promo', cohosts: 'Co-hôtes', guide: 'Guide d’arrivée', price: 'Conseils de prix' },
  listing: 'Annonce', pick: 'Choisissez une annonce', none: 'Vous n’avez pas encore d’annonce.', error: 'Une erreur est survenue', saved: 'Enregistré',
  promoIntro: 'Offrez aux voyageurs un pourcentage sur leurs nuits. Ils saisissent le code en réservant.',
  promoLocked: 'Les codes promo sont inclus à partir de la formule Starter.', seePlans: 'Voir les formules',
  newCode: 'Nouveau code', code: 'Code', codeHint: '4 à 16 lettres ou chiffres', percent: '% de réduction', minNights: 'Nuits minimum',
  endsAt: 'Se termine le (facultatif)', maxUses: 'Utilisations permises (facultatif)', forListings: 'Pour', allListings: 'Toutes mes annonces',
  create: 'Créer', cancel: 'Annuler', noCodes: 'Aucun code promo pour l’instant.', used: (u, m) => (m ? `${u} sur ${m} utilisés` : `${u} utilisé(s)`),
  active: 'Actif', paused: 'En pause', del: 'Supprimer', delConfirm: (c) => `Supprimer le code ${c} ?`, until: (d) => `jusqu’au ${d}`,
  off: (p) => `-${p} %`, minN: (n) => (n > 1 ? `dès ${n} nuits` : ''),
  coIntro: 'Un co-hôte vous aide à gérer une annonce : messages, réservations et calendrier. Les paiements restent les vôtres.',
  invite: 'Inviter', contact: 'Son e-mail ou numéro de téléphone', contactPh: 'nom@exemple.com ou 6XXXXXXXX', pending: 'Invité', remove: 'Retirer',
  removeConfirm: 'Retirer ce co-hôte ?', noCo: 'Aucun co-hôte sur cette annonce.', invited: 'Invitation envoyée',
  myInvites: 'Annonces que vous co-gérez', accept: 'Accepter', decline: 'Refuser',
  guideIntro: 'Les voyageurs voient ce guide une fois leur réservation confirmée, peu avant leur arrivée.',
  wifiName: 'Réseau Wi-Fi', wifiPassword: 'Mot de passe Wi-Fi', directions: 'Itinéraire', access: 'Accès au logement', parking: 'Stationnement',
  manual: 'Règlement du logement', emergency: 'Contact d’urgence', save: 'Enregistrer', photosNote: 'Des photos de l’entrée, de la boîte à clés ou de l’immeuble aident les voyageurs à trouver. Jusqu’à 8.', addPhoto: 'Ajouter une photo', caption: 'Légende (facultatif)', photoTooBig: 'La photo est trop lourde (10 Mo maximum)',
  priceIntro: 'Un prix par nuit suggéré d’après des annonces similaires proches de la vôtre.', current: 'Votre prix', suggested: 'Suggéré', weekends: 'Week-ends',
  similar: (n, c, lo, hi) => `D’après ${n} annonces similaires à ${c}, la plupart entre ${lo} et ${hi}. Ce sont des prix affichés, pas des prix payés.`,
  cityBased: (n, c, lo, hi) => `D’après ${n} annonces de taille similaire à ${c}, la plupart entre ${lo} et ${hi}. Ce sont des prix affichés, pas des prix payés.`,
  apply: 'Utiliser ce prix', applied: 'Prix mis à jour', planLock: 'Votre formule n’inclut pas les prix intelligents sur cette annonce.',
  roomsNo: 'Les hôtels fixent un prix par type de chambre : pas de conseil unique ici.', notEnough: 'Pas encore assez d’annonces similaires à proximité pour suggérer un prix.',
  shortOnly: 'Les conseils de prix concernent les séjours à la nuit.',
};

const input = 'w-full h-11 px-3 rounded-2xl border border-field text-[15px] focus:outline-none focus:ring-2 focus:ring-ink';

export default function HostTools({ initialTab = 'promo' }: { initialTab?: Tab }) {
  const { language } = useLanguage();
  const T = language === 'fr' ? FR : EN;
  const { formatMoney } = useCurrency();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [listings, setListings] = useState<Listing[] | null>(null);
  const [pid, setPid] = useState('');

  useEffect(() => {
    call('GET', '/properties/my/properties?limit=100')
      .then((d: any) => {
        const arr: Listing[] = Array.isArray(d) ? d : d?.properties ?? [];
        setListings(arr);
        if (arr[0]) setPid(String(arr[0]._id));
      })
      .catch(() => setListings([]));
  }, []);

  const fail = (e: any) => toast.error(errorMessage(e, T.error));
  const dateFmt = (d: string) => new Date(d).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' });

  const picker = (
    <label className="block mb-5">
      <span className="text-[14px] font-medium text-ink">{T.listing}</span>
      <Select value={pid} onChange={(e) => setPid(e.target.value)} className={cn(input, 'mt-1 bg-white')}>
        {(listings ?? []).map((l) => <option key={l._id} value={String(l._id)}>{l.title || l._id}{l.city ? ` · ${l.city}` : ''}</option>)}
      </Select>
    </label>
  );

  return (
    <div className="max-w-[900px] mx-auto px-4 sm:px-8 py-10">
      <h1 className="text-ink text-[28px] font-bold leading-tight tracking-[-0.03em] md:text-[34px]">{T.title}</h1>
      <div className="flex flex-wrap gap-2 mt-6 mb-8" role="tablist">
        {(['messages', 'promo', 'cohosts', 'guide', 'price'] as Tab[]).map((k) => {
          const Icon = { messages: MessageCircle, promo: Tag, cohosts: Users, guide: BookOpen, price: TrendingUp }[k];
          return (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={cn('h-10 px-4 rounded-full text-[14px] font-semibold flex items-center gap-2', tab === k ? 'bg-ink text-white' : 'border border-line-strong hover:border-ink')}>
              <Icon className="w-4 h-4" />{T.tabs[k]}
            </button>
          );
        })}
      </div>

      {listings === null ? (
        <div className="flex justify-center py-20"><Loader size="large" /></div>
      ) : tab === 'messages' ? (
        <GuestMessages listings={listings} />
      ) : tab === 'promo' ? (
        <PromoCodes T={T} listings={listings} fail={fail} dateFmt={dateFmt} language={language} />
      ) : listings.length === 0 && tab !== 'cohosts' ? (
        <p className="text-[16px] text-ink-muted">{T.none}</p>
      ) : tab === 'cohosts' ? (
        <CoHosts T={T} picker={listings.length ? picker : null} pid={pid} fail={fail} />
      ) : tab === 'guide' ? (
        <GuideEditor T={T} picker={picker} pid={pid} fail={fail} />
      ) : (
        <PriceTip T={T} picker={picker} pid={pid} listing={listings.find((l) => String(l._id) === pid)} fail={fail} formatMoney={formatMoney} />
      )}
    </div>
  );
}

type Common = { T: typeof EN; fail: (e: any) => void };

function PromoCodes({ T, listings, fail, dateFmt, language }: Common & { listings: Listing[]; dateFmt: (d: string) => string; language: string }) {
  const [data, setData] = useState<{ canCreate: boolean; codes: Promo[] } | null>(null);
  const [form, setForm] = useState<null | { code: string; percentOff: string; minNights: string; endsAt: string; maxUses: string; propertyIds: string[] }>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => { call('GET', '/promo-codes').then(setData).catch(() => setData({ canCreate: false, codes: [] })); }, []);
  useEffect(() => { load(); }, [load]);

  const create = async () => {
    if (!form) return;
    setBusy(true);
    try {
      await call('POST', '/promo-codes', {
        code: form.code, percentOff: Number(form.percentOff), minNights: Number(form.minNights) || 1, propertyIds: form.propertyIds,
        ...(form.endsAt ? { endsAt: new Date(`${form.endsAt}T23:59:59`).toISOString() } : {}),
        ...(form.maxUses ? { maxUses: Number(form.maxUses) } : {}),
      });
      setForm(null);
      load();
    } catch (e) { fail(e); } finally { setBusy(false); }
  };

  const patch = async (id: string, body: Partial<Promo>) => {
    try { await call('PATCH', `/promo-codes/${id}`, body); load(); } catch (e) { fail(e); }
  };

  if (!data) return <div className="flex justify-center py-20"><Loader size="large" /></div>;
  const valid = !!form && /^[A-Z0-9]{4,16}$/.test(form.code) && Number(form.percentOff) >= 5 && Number(form.percentOff) <= 50;

  return (
    <div>
      <p className="text-[15px] text-ink-muted mb-5">{T.promoIntro}</p>
      {!data.canCreate && (
        <div className="rounded-2xl bg-[#FFF5E6] p-4 mb-5 flex items-center justify-between gap-4">
          <span className="text-[15px] text-[#B25E02]">{T.promoLocked}</span>
          <Link href={`/${language}/dashboard/subscriptions`} className="text-[15px] font-semibold underline whitespace-nowrap">{T.seePlans}</Link>
        </div>
      )}
      {data.canCreate && !form && (
        <button onClick={() => setForm({ code: '', percentOff: '10', minNights: '1', endsAt: '', maxUses: '', propertyIds: [] })}
          className="h-11 px-5 rounded-full bg-ink text-white font-semibold flex items-center gap-2 mb-6"><Plus className="w-4 h-4" />{T.newCode}</button>
      )}
      {form && (
        <div className="rounded-[24px] border border-line p-5 mb-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label><span className="text-[14px] font-medium">{T.code}</span>
            <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16) })} className={cn(input, 'mt-1')} placeholder="SUMMER10" />
            <span className="text-[12px] text-ink-muted">{T.codeHint}</span></label>
          <label><span className="text-[14px] font-medium">{T.percent}</span>
            <input type="number" min={5} max={50} value={form.percentOff} onChange={(e) => setForm({ ...form, percentOff: e.target.value })} className={cn(input, 'mt-1')} /></label>
          <label><span className="text-[14px] font-medium">{T.minNights}</span>
            <input type="number" min={1} max={90} value={form.minNights} onChange={(e) => setForm({ ...form, minNights: e.target.value })} className={cn(input, 'mt-1')} /></label>
          <label><span className="text-[14px] font-medium">{T.endsAt}</span>
            <DateInput value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} className={cn(input, 'mt-1')} /></label>
          <label><span className="text-[14px] font-medium">{T.maxUses}</span>
            <input type="number" min={1} value={form.maxUses} onChange={(e) => setForm({ ...form, maxUses: e.target.value })} className={cn(input, 'mt-1')} /></label>
          <div className="sm:col-span-2">
            <span className="text-[14px] font-medium">{T.forListings}</span>
            <div className="flex flex-wrap gap-2 mt-2">
              <button type="button" onClick={() => setForm({ ...form, propertyIds: [] })}
                className={cn('h-9 px-3 rounded-full border text-[14px]', !form.propertyIds.length ? 'bg-ink text-white border-ink' : 'border-line-strong')}>{T.allListings}</button>
              {listings.map((l) => {
                const on = form.propertyIds.includes(String(l._id));
                return (
                  <button key={l._id} type="button"
                    onClick={() => setForm({ ...form, propertyIds: on ? form.propertyIds.filter((x) => x !== String(l._id)) : [...form.propertyIds, String(l._id)] })}
                    className={cn('h-9 px-3 rounded-full border text-[14px] max-w-[240px] truncate', on ? 'bg-ink text-white border-ink' : 'border-line-strong')}>{l.title}</button>
                );
              })}
            </div>
          </div>
          <div className="sm:col-span-2 flex justify-end gap-3">
            <button onClick={() => setForm(null)} className="h-11 px-4 font-semibold underline">{T.cancel}</button>
            <button disabled={!valid || busy} onClick={create} className="h-11 px-6 rounded-full bg-ink text-white font-semibold disabled:opacity-40">{T.create}</button>
          </div>
        </div>
      )}
      {data.codes.length === 0 ? <p className="text-[15px] text-ink-muted">{T.noCodes}</p> : (
        <ul className="divide-y divide-line border-y border-line">
          {data.codes.map((c) => (
            <li key={c.id} className="flex items-center gap-4 py-4">
              <div className="flex-1 min-w-0">
                <p className="text-[16px] font-semibold">{c.code}</p>
                <p className="text-[14px] text-ink-muted">
                  {[T.off(c.percentOff), T.minN(c.minNights), c.endsAt && T.until(dateFmt(c.endsAt)), T.used(c.uses, c.maxUses),
                    c.propertyIds.length ? `${c.propertyIds.length} ${language === 'fr' ? 'annonce(s)' : 'listing(s)'}` : T.allListings].filter(Boolean).join(' · ')}
                </p>
              </div>
              <button onClick={() => patch(c.id, { isActive: !c.isActive })}
                className={cn('h-8 px-3 rounded-full text-[13px] font-semibold', c.isActive ? 'bg-[#E8F5EC] text-[#0B7A37]' : 'bg-surface-alt text-ink-muted')}>
                {c.isActive ? T.active : T.paused}
              </button>
              <button aria-label={T.del} onClick={async () => { if (!(await confirmAction({ title: T.delConfirm(c.code), danger: true }))) return; try { await call('DELETE', `/promo-codes/${c.id}`); load(); } catch (e) { fail(e); } }}
                className="w-9 h-9 rounded-full hover:bg-surface-alt flex items-center justify-center"><Trash2 className="w-4 h-4" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CoHosts({ T, picker, pid, fail }: Common & { picker: React.ReactNode; pid: string }) {
  const [rows, setRows] = useState<CoHost[] | null>(null);
  const [mine, setMine] = useState<MyCoHosting[]>([]);
  const [contact, setContact] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (pid) call('GET', `/co-hosts/property/${pid}`).then((r) => setRows(Array.isArray(r) ? r : [])).catch(() => setRows([]));
    call('GET', '/co-hosts/mine').then((r) => setMine(Array.isArray(r) ? r : [])).catch(() => setMine([]));
  }, [pid]);
  useEffect(() => { setRows(null); load(); }, [load]);

  const act = async (fn: () => Promise<any>, ok?: string) => {
    setBusy(true);
    try { await fn(); if (ok) toast.success(ok); load(); } catch (e) { fail(e); } finally { setBusy(false); }
  };

  return (
    <div>
      <p className="text-[15px] text-ink-muted mb-5">{T.coIntro}</p>
      {picker && (
        <>
          {picker}
          <div className="flex gap-2 mb-5">
            <input value={contact} onChange={(e) => setContact(e.target.value)} placeholder={T.contactPh} aria-label={T.contact} className={input} />
            <button disabled={contact.trim().length < 5 || busy} onClick={() => act(async () => { await call('POST', '/co-hosts', { propertyId: pid, contact: contact.trim() }); setContact(''); }, T.invited)}
              className="h-11 px-5 rounded-full bg-ink text-white font-semibold disabled:opacity-40">{T.invite}</button>
          </div>
          {rows === null ? <Loader size="large" /> : rows.length === 0 ? <p className="text-[15px] text-ink-muted">{T.noCo}</p> : (
            <ul className="divide-y divide-line border-y border-line">
              {rows.map((c) => (
                <li key={c._id} className="flex items-center justify-between gap-4 py-3">
                  <span className="text-[15px]">{c.name || c.contact}{c.status === 'pending' && <span className="ml-2 text-[13px] text-[#B25E02]">{T.pending}</span>}</span>
                  <button disabled={busy} onClick={async () => { if (await confirmAction({ title: T.removeConfirm, danger: true })) void act(() => call('DELETE', `/co-hosts/${c._id}`)); }} className="text-[14px] font-semibold underline">{T.remove}</button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {mine.length > 0 && (
        <section className="mt-10">
          <h2 className="text-[18px] font-semibold mb-3">{T.myInvites}</h2>
          <ul className="divide-y divide-line border-y border-line">
            {mine.map((m) => (
              <li key={m._id} className="flex items-center justify-between gap-4 py-3">
                <span className="text-[15px]">{m.property?.title}{m.property?.city ? ` · ${m.property.city}` : ''}</span>
                {m.status === 'pending' ? (
                  <span className="flex gap-2">
                    <button disabled={busy} onClick={() => act(() => call('POST', `/co-hosts/${m._id}/accept`, {}))} className="h-9 px-3 rounded-full bg-ink text-white text-[14px] font-semibold flex items-center gap-1"><Check className="w-4 h-4" />{T.accept}</button>
                    <button disabled={busy} onClick={() => act(() => call('POST', `/co-hosts/${m._id}/decline`, {}))} className="h-9 px-3 rounded-full border border-line-strong text-[14px] font-semibold flex items-center gap-1"><X className="w-4 h-4" />{T.decline}</button>
                  </span>
                ) : (
                  <button disabled={busy} onClick={async () => { if (await confirmAction({ title: T.removeConfirm, danger: true })) void act(() => call('DELETE', `/co-hosts/${m._id}`)); }} className="text-[14px] font-semibold underline">{T.remove}</button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function GuideEditor({ T, picker, pid, fail }: Common & { picker: React.ReactNode; pid: string }) {
  const [g, setG] = useState<Guide | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [caption, setCaption] = useState('');
  useEffect(() => {
    setG(null);
    if (!pid) return;
    call('GET', `/host-messages/check-in-guide/${pid}`).then((r) => setG(r ?? {})).catch(() => setG({}));
  }, [pid]);

  const save = async () => {
    if (!g) return;
    setBusy(true);
    try {
      const { wifiName, wifiPassword, directions, accessInstructions, parking, houseManual, emergencyPhone } = g;
      await call('PUT', `/host-messages/check-in-guide/${pid}`, { wifiName, wifiPassword, directions, accessInstructions, parking, houseManual, emergencyPhone });
      toast.success(T.saved);
    } catch (e) { fail(e); } finally { setBusy(false); }
  };

  // Photos are saved at once, apart from the text, as in the app.
  const addPhoto = async (file: File) => {
    if (file.size > 10 * 1024 * 1024) { toast.error(T.photoTooBig); return; }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const r = unwrap(await apiClient.request({
        method: 'POST', url: `/host-messages/check-in-guide/${pid}/photos`, data: fd,
        params: caption.trim() ? { caption: caption.trim() } : undefined,
      }));
      setG((cur) => ({ ...(cur ?? {}), photos: r?.photos ?? cur?.photos ?? [] }));
      setCaption('');
    } catch (e) { fail(e); } finally { setUploading(false); }
  };
  const removePhoto = async (publicId: string) => {
    try {
      const r = await call('DELETE', `/host-messages/check-in-guide/${pid}/photos/${encodeURIComponent(publicId)}`);
      setG((cur) => ({ ...(cur ?? {}), photos: r?.photos ?? (cur?.photos ?? []).filter((x) => x.publicId !== publicId) }));
    } catch (e) { fail(e); }
  };

  const field = (k: Exclude<keyof Guide, 'photos'>, label: string, max: number, rows = 0) => (
    <label key={k} className={cn('block', rows ? 'sm:col-span-2' : '')}>
      <span className="text-[14px] font-medium">{label}</span>
      {rows ? (
        <textarea rows={rows} maxLength={max} value={g?.[k] ?? ''} onChange={(e) => setG({ ...g, [k]: e.target.value })}
          className="mt-1 w-full rounded-2xl border border-field p-3 text-[15px] focus:outline-none focus:ring-2 focus:ring-ink" />
      ) : (
        <input maxLength={max} value={g?.[k] ?? ''} onChange={(e) => setG({ ...g, [k]: e.target.value })} className={cn(input, 'mt-1')} />
      )}
    </label>
  );

  return (
    <div>
      <p className="text-[15px] text-ink-muted mb-5">{T.guideIntro}</p>
      {picker}
      {!g ? <Loader size="large" /> : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {field('wifiName', T.wifiName, 64)}
          {field('wifiPassword', T.wifiPassword, 64)}
          {field('directions', T.directions, 1500, 3)}
          {field('accessInstructions', T.access, 1000, 3)}
          {field('parking', T.parking, 500, 2)}
          {field('houseManual', T.manual, 2000, 4)}
          {field('emergencyPhone', T.emergency, 30)}
          <div className="sm:col-span-2">
            <p className="text-[14px] font-medium">Photos</p>
            <p className="text-[13px] text-ink-muted mb-3">{T.photosNote}</p>
            <div className="flex flex-wrap gap-3">
              {(g.photos ?? []).map((ph) => (
                <figure key={ph.publicId} className="relative w-28">
                  <img src={ph.url} alt={ph.caption || ''} className="w-28 h-28 rounded-2xl object-cover" />
                  {ph.caption && <figcaption className="text-[12px] text-ink-muted mt-1 line-clamp-2">{ph.caption}</figcaption>}
                  <button type="button" aria-label="Remove" onClick={() => removePhoto(ph.publicId)} className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-white shadow flex items-center justify-center"><X className="w-4 h-4" /></button>
                </figure>
              ))}
            </div>
            {(g.photos?.length ?? 0) < MAX_GUIDE_PHOTOS && (
              <div className="flex flex-wrap items-center gap-2 mt-3">
                <input value={caption} maxLength={120} onChange={(e) => setCaption(e.target.value)} placeholder={T.caption} className={cn(input, 'max-w-xs')} />
                <label className={cn('h-11 px-4 rounded-2xl border border-ink font-semibold flex items-center gap-2 text-[14px] cursor-pointer', uploading && 'opacity-40 pointer-events-none')}>
                  {uploading ? <Loader className="text-current" /> : <ImagePlus className="w-4 h-4" />}{T.addPhoto}
                  <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" className="hidden"
                    onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) addPhoto(f); }} />
                </label>
              </div>
            )}
          </div>
          <div className="sm:col-span-2">
            <button disabled={busy} onClick={save} className="h-11 px-6 rounded-full bg-ink text-white font-semibold disabled:opacity-40 flex items-center gap-2">
              {busy && <Loader className="text-current" />}{T.save}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function PriceTip({ T, picker, pid, listing, fail, formatMoney }: Common & { picker: React.ReactNode; pid: string; listing?: Listing; formatMoney: (n: number) => string }) {
  const [s, setS] = useState<Suggestion | null>(null);
  const [busy, setBusy] = useState(false);
  const nightly = listing?.listingType === 'short_term';
  useEffect(() => {
    setS(null);
    if (!pid || !nightly) return;
    call('GET', `/price-suggestions/${pid}`).then(setS).catch(() => setS({ available: false, reason: 'not_enough_data' }));
  }, [pid, nightly]);

  const apply = async () => {
    if (!s?.available) return;
    setBusy(true);
    try {
      await call('PUT', `/properties/${pid}/calendar/settings`, {
        basePrice: s.suggestedPrice, ...(s.suggestedWeekendPrice ? { weekendPrice: s.suggestedWeekendPrice } : {}),
      });
      toast.success(T.applied);
      setS({ ...s, currentPrice: s.suggestedPrice });
    } catch (e) { fail(e); } finally { setBusy(false); }
  };

  return (
    <div>
      <p className="text-[15px] text-ink-muted mb-5">{T.priceIntro}</p>
      {picker}
      {!nightly ? <p className="text-[15px] text-ink-muted">{T.shortOnly}</p> : !s ? <Loader size="large" /> : !s.available ? (
        <p className="text-[15px] text-ink-muted">{s.reason === 'plan' ? T.planLock : s.reason === 'rooms' ? T.roomsNo : T.notEnough}</p>
      ) : (
        <div className="rounded-[24px] border border-line p-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div><p className="text-[13px] text-ink-muted">{T.current}</p><p className="text-[20px] font-semibold">{formatMoney(s.currentPrice)}</p></div>
            <div><p className="text-[13px] text-ink-muted">{T.suggested}</p><p className="text-[20px] font-semibold text-[#0B7A37]">{formatMoney(s.suggestedPrice)}</p></div>
            {s.suggestedWeekendPrice && <div><p className="text-[13px] text-ink-muted">{T.weekends}</p><p className="text-[20px] font-semibold">{formatMoney(s.suggestedWeekendPrice)}</p></div>}
          </div>
          <p className="text-[14px] text-ink-muted mt-4">
            {(s.scope === 'similar' ? T.similar : T.cityBased)(s.comparableCount, s.city, formatMoney(s.low), formatMoney(s.high))}
          </p>
          {s.currentPrice !== s.suggestedPrice && (
            <button disabled={busy} onClick={apply} className="mt-4 h-11 px-6 rounded-full bg-ink text-white font-semibold disabled:opacity-40">{T.apply}</button>
          )}
        </div>
      )}
    </div>
  );
}
