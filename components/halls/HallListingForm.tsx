'use client';

// List or edit an event hall (salle de fête), with the same questions as the app's hall
// wizard: kind, capacity, events, equipment, slot prices, caution, paid options and rules.
// The server checks the same values (api/src/properties/event-hall.ts).
import { CheckBox, TimeInput } from '@/components/ui/controls';
import { field } from '@/components/account/ui';
import { Loader } from '@/components/brand/Loader';
import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ImagePlus, Plus, Trash2, X } from '@/components/icons';
import { toast } from 'sonner';
import apiClient from '@/lib/api';
import { useLanguage } from '@/contexts/LanguageContext';
import { HALL_SLOTS, eventName, slotName, type HallSlot } from '@/lib/halls';
import { errorMessage } from '@/lib/stay';
import { cn } from '@/lib/utils';

const KINDS = ['party_hall', 'reception_hall', 'outdoor', 'conference'] as const;
const EVENTS = ['wedding', 'dowry', 'birthday', 'baptism', 'meeting', 'wake', 'concert', 'party', 'other'];
const EQUIPMENT = ['sound', 'lighting', 'ac', 'generator', 'kitchen', 'stage', 'toilets', 'security', 'cleaning', 'decoration', 'projector', 'wifi', 'dressing_room', 'parking'];

interface Hall {
  kind: string; seated: number; standing: number; area: number; setting: 'indoor' | 'outdoor' | 'both'; parkingSpots: number;
  eventTypes: string[]; otherEvents: string; equipment: string[]; chairs: number; tables: number;
  slots: Record<HallSlot, { enabled: boolean; price: number; start: string; end: string }>;
  weekendExtraPercent: number; caution: number; extras: { name: string; price: number }[];
  musicAllowed: boolean; endTime: string; alcoholAllowed: boolean; outsideCateringAllowed: boolean; setupHours: number; minNoticeDays: number;
}

const DEFAULT_HALL: Hall = {
  kind: '', seated: 0, standing: 0, area: 0, setting: 'indoor', parkingSpots: 0,
  eventTypes: ['wedding', 'birthday', 'dowry'], otherEvents: '', equipment: ['toilets', 'generator', 'parking'], chairs: 0, tables: 0,
  slots: {
    full_day: { enabled: true, price: 0, start: '08:00', end: '02:00' },
    day: { enabled: false, price: 0, start: '08:00', end: '17:00' },
    evening: { enabled: false, price: 0, start: '18:00', end: '02:00' },
  },
  weekendExtraPercent: 0, caution: 0, extras: [],
  musicAllowed: true, endTime: '02:00', alcoholAllowed: true, outsideCateringAllowed: true, setupHours: 2, minNoticeDays: 3,
};

const fromListing = (h: any): Hall => {
  if (!h) return DEFAULT_HALL;
  const slot = (s: HallSlot) => ({ ...DEFAULT_HALL.slots[s], ...(h.slots?.[s] ?? {}), enabled: !!h.slots?.[s]?.enabled });
  return {
    ...DEFAULT_HALL, ...h,
    eventTypes: Array.isArray(h.eventTypes) ? h.eventTypes : [], equipment: Array.isArray(h.equipment) ? h.equipment : [],
    otherEvents: h.otherEvents ?? '', extras: Array.isArray(h.extras) ? h.extras : [],
    slots: { full_day: slot('full_day'), day: slot('day'), evening: slot('evening') },
  };
};

const EN = {
  newTitle: 'List your event hall', editTitle: 'Edit your event hall', name: 'Name of the hall', namePh: 'e.g. Salle Les Palmiers, Bonapriso',
  description: 'Description', descPh: 'The space, the setting, what makes it right for an event…',
  kind: 'What kind of space is it?',
  kinds: { party_hall: 'Party hall', reception_hall: 'Reception hall', outdoor: 'Outdoor space', conference: 'Meeting room' } as Record<string, string>,
  where: 'Where is it?', address: 'Address', city: 'City', neighborhood: 'Neighbourhood',
  capacity: 'How many guests?', seated: 'Seated guests', standing: 'Standing guests', area: 'Area (m²)', chairs: 'Chairs available', tables: 'Tables available', parking: 'Parking spaces',
  setting: 'Setting', settings: { indoor: 'Indoor', outdoor: 'Outdoor', both: 'Both' } as Record<string, string>,
  events: 'Which events do you host?', otherPh: 'Other events (e.g. graduations)', equipment: 'What’s included',
  eq: { sound: 'Sound system', lighting: 'Lighting', ac: 'Air conditioning', generator: 'Generator', kitchen: 'Kitchen', stage: 'Stage', toilets: 'Toilets', security: 'Security', cleaning: 'Cleaning', decoration: 'Decoration', projector: 'Projector', wifi: 'Wi-Fi', dressing_room: 'Dressing room', parking: 'Parking' } as Record<string, string>,
  prices: 'Prices per slot', from: 'From', to: 'To', price: 'Price (XAF)', weekend: 'Friday to Sunday, extra %', caution: 'Caution, refundable (XAF)',
  cautionSub: 'Paid before the event and given back after, if nothing is damaged.',
  extras: 'Paid options', extrasSub: 'Decoration, extra chairs, sound, cleaning… Guests can add them.', addExtra: 'Add an option', extraName: 'Option',
  rules: 'House rules', music: 'Music and DJ allowed', alcohol: 'Alcohol allowed', catering: 'Outside caterer allowed', endTime: 'Event ends at the latest',
  setup: 'Hours to set up before', notice: 'Book at least (days ahead)',
  contact: 'Contact', phone: 'Phone', whatsapp: 'WhatsApp (optional)',
  photos: 'Photos', addPhotos: 'Add photos', photosSub: 'At least one photo. The first one is the cover.',
  publish: 'Publish', save: 'Save changes', published: 'Your hall is listed', savedOk: 'Changes saved', failed: 'Could not save your hall',
  need: { name: 'Give your hall a name', where: 'Give the address and city', kind: 'Choose the kind of space', seated: 'Give how many guests the hall seats', price: 'Give a price for at least one slot', photo: 'Add at least one photo' },
};
const FR: typeof EN = {
  newTitle: 'Publier votre salle de fête', editTitle: 'Modifier votre salle de fête', name: 'Nom de la salle', namePh: 'ex : Salle Les Palmiers, Bonapriso',
  description: 'Description', descPh: 'L’espace, le cadre, ce qui en fait un bon lieu pour un événement…',
  kind: 'Quel type d’espace ?',
  kinds: { party_hall: 'Salle de fête', reception_hall: 'Salle de réception', outdoor: 'Espace en plein air', conference: 'Salle de réunion' },
  where: 'Où se trouve-t-elle ?', address: 'Adresse', city: 'Ville', neighborhood: 'Quartier',
  capacity: 'Combien d’invités ?', seated: 'Places assises', standing: 'Places debout', area: 'Surface (m²)', chairs: 'Chaises disponibles', tables: 'Tables disponibles', parking: 'Places de parking',
  setting: 'Cadre', settings: { indoor: 'Intérieur', outdoor: 'Extérieur', both: 'Les deux' },
  events: 'Quels événements accueillez-vous ?', otherPh: 'Autres événements (ex : remises de diplômes)', equipment: 'Ce qui est inclus',
  eq: { sound: 'Sono', lighting: 'Éclairage', ac: 'Climatisation', generator: 'Groupe électrogène', kitchen: 'Cuisine', stage: 'Scène', toilets: 'Toilettes', security: 'Sécurité', cleaning: 'Ménage', decoration: 'Décoration', projector: 'Vidéoprojecteur', wifi: 'Wi-Fi', dressing_room: 'Loge', parking: 'Parking' },
  prices: 'Prix par créneau', from: 'De', to: 'À', price: 'Prix (XAF)', weekend: 'Vendredi à dimanche, supplément %', caution: 'Caution remboursable (XAF)',
  cautionSub: 'Payée avant l’événement et rendue après, s’il n’y a pas de dégâts.',
  extras: 'Options payantes', extrasSub: 'Décoration, chaises en plus, sono, ménage… Les clients peuvent les ajouter.', addExtra: 'Ajouter une option', extraName: 'Option',
  rules: 'Règlement', music: 'Musique et DJ autorisés', alcohol: 'Alcool autorisé', catering: 'Traiteur extérieur autorisé', endTime: 'Fin de l’événement au plus tard',
  setup: 'Heures d’installation avant', notice: 'Réserver au moins (jours avant)',
  contact: 'Contact', phone: 'Téléphone', whatsapp: 'WhatsApp (facultatif)',
  photos: 'Photos', addPhotos: 'Ajouter des photos', photosSub: 'Au moins une photo. La première sert de couverture.',
  publish: 'Publier', save: 'Enregistrer', published: 'Votre salle est publiée', savedOk: 'Modifications enregistrées', failed: 'Impossible d’enregistrer votre salle',
  need: { name: 'Donnez un nom à votre salle', where: 'Indiquez l’adresse et la ville', kind: 'Choisissez le type d’espace', seated: 'Indiquez le nombre de places assises', price: 'Indiquez un prix pour au moins un créneau', photo: 'Ajoutez au moins une photo' },
};

const box = field;
const num = (v: string) => Math.max(0, Number(v.replace(/\D/g, '')) || 0);

function Section({ title: t, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
  <section className="py-8 border-b border-line">
    <h2 className="text-[20px] font-semibold text-ink">{t}</h2>
    {sub && <p className="text-[14px] text-ink-muted mt-1">{sub}</p>}
    <div className="mt-4">{children}</div>
  </section>
  );
}
function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
  <button type="button" onClick={onClick} aria-pressed={on}
    className={cn('h-10 px-4 rounded-full border text-[14px] font-medium', on ? 'bg-ink text-white border-ink' : 'border-line-strong hover:border-ink')}>{children}</button>
  );
}
function NumField({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
  <label className="block"><span className="text-[14px] font-medium">{label}</span>
    <input inputMode="numeric" value={value || ''} onChange={(e) => onChange(num(e.target.value))} className={cn(box, 'mt-1')} /></label>
  );
}
function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
  <label className="flex items-center justify-between gap-4 py-3 cursor-pointer">
    <span className="text-[15px]">{label}</span>
    <CheckBox checked={on} onChange={(e) => onChange(e.target.checked)} />
  </label>
  );
}

export default function HallListingForm({ editId }: { editId?: string }) {
  const { language } = useLanguage();
  const T = language === 'fr' ? FR : EN;
  const router = useRouter();
  const [loading, setLoading] = useState(!!editId);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [hall, setHall] = useState<Hall>(DEFAULT_HALL);
  const [files, setFiles] = useState<File[]>([]);
  const [existingPhotos, setExistingPhotos] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!editId) return;
    apiClient.getProperty(editId).then((p: any) => {
      const x = p?.data ?? p;
      setTitle(x.title ?? ''); setDescription(x.description ?? ''); setAddress(x.address ?? ''); setCity(x.city ?? '');
      setNeighborhood(x.neighborhood ?? ''); setPhone(x.contactPhone ?? ''); setWhatsapp(x.contactWhatsApp ?? '');
      setHall(fromListing(x.eventHall)); setExistingPhotos(Array.isArray(x.images) ? x.images.length : 0);
    }).catch(() => toast.error(T.failed)).finally(() => setLoading(false));
  }, [editId, T.failed]);

  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const set = <K extends keyof Hall>(k: K, v: Hall[K]) => setHall((h) => ({ ...h, [k]: v }));
  const toggle = (k: 'eventTypes' | 'equipment', id: string) =>
    setHall((h) => ({ ...h, [k]: h[k].includes(id) ? h[k].filter((x) => x !== id) : [...h[k], id] }));
  const setSlot = (s: HallSlot, patch: Partial<Hall['slots'][HallSlot]>) =>
    setHall((h) => ({ ...h, slots: { ...h.slots, [s]: { ...h.slots[s], ...patch } } }));

  const prices = HALL_SLOTS.filter((s) => hall.slots[s].enabled && hall.slots[s].price > 0).map((s) => hall.slots[s].price);
  const missing = !title.trim() ? T.need.name : !address.trim() || !city.trim() ? T.need.where : !hall.kind ? T.need.kind
    : hall.seated < 1 ? T.need.seated : !prices.length ? T.need.price : !editId && !files.length && !existingPhotos ? T.need.photo : null;

  const submit = async () => {
    if (missing) { toast.error(missing); return; }
    setBusy(true);
    try {
      const dto: any = {
        title: title.trim(), description: description.trim() || title.trim(), price: Math.min(...prices), currency: 'XAF',
        type: 'event_hall', listingType: 'event_hall', pricingUnit: 'daily',
        address: address.trim(), city: city.trim(), neighborhood: neighborhood.trim() || undefined, country: 'Cameroon',
        contactPhone: phone.trim() || undefined, contactWhatsApp: whatsapp.trim() || undefined,
        area: hall.area > 0 ? hall.area : undefined, isInstantBookable: false,
        eventHall: {
          ...hall,
          otherEvents: hall.eventTypes.includes('other') ? hall.otherEvents.trim() || undefined : undefined,
          extras: hall.extras.filter((e) => e.name.trim() && e.price > 0).map((e) => ({ name: e.name.trim(), price: e.price })),
        },
      };
      let id = editId;
      if (editId) await apiClient.updateProperty(editId, dto);
      else {
        const created: any = await apiClient.createProperty(dto);
        id = String(created?._id ?? created?.id ?? created?.data?._id ?? created?.property?._id ?? '');
      }
      if (id && files.length) await apiClient.uploadPropertyImages(id, files);
      toast.success(editId ? T.savedOk : T.published);
      router.push(`/${language}/properties/${id}`);
    } catch (e) {
      toast.error(errorMessage(e, T.failed));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="flex justify-center py-24"><Loader size="large" /></div>;

  return (
    <div className="max-w-[760px] mx-auto px-4 sm:px-8 py-10">
      <h1 className="text-ink text-[28px] font-bold leading-tight tracking-[-0.03em] md:text-[34px]">{editId ? T.editTitle : T.newTitle}</h1>

      <Section title={T.name}>
        <input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder={T.namePh} className={box} />
        <label className="block mt-4"><span className="text-[14px] font-medium">{T.description}</span>
          <textarea value={description} maxLength={5000} onChange={(e) => setDescription(e.target.value)} placeholder={T.descPh} rows={5}
            className="mt-1 w-full rounded-2xl border border-field p-3 text-[15px] focus:outline-none focus:ring-2 focus:ring-ink" /></label>
      </Section>

      <Section title={T.kind}>
        <div className="grid grid-cols-2 gap-3">
          {KINDS.map((k) => (
            <button key={k} type="button" onClick={() => set('kind', k)} aria-pressed={hall.kind === k}
              className={cn('p-4 rounded-2xl border text-left text-[15px] font-medium', hall.kind === k ? 'border-ink ring-1 ring-ink' : 'border-line-strong hover:border-field')}>{T.kinds[k]}</button>
          ))}
        </div>
      </Section>

      <Section title={T.where}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="sm:col-span-2"><span className="text-[14px] font-medium">{T.address}</span><input value={address} onChange={(e) => setAddress(e.target.value)} className={cn(box, 'mt-1')} /></label>
          <label><span className="text-[14px] font-medium">{T.city}</span><input value={city} onChange={(e) => setCity(e.target.value)} className={cn(box, 'mt-1')} /></label>
          <label><span className="text-[14px] font-medium">{T.neighborhood}</span><input value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} className={cn(box, 'mt-1')} /></label>
        </div>
      </Section>

      <Section title={T.capacity}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <NumField label={T.seated} value={hall.seated} onChange={(n) => set('seated', n)} />
          <NumField label={T.standing} value={hall.standing} onChange={(n) => set('standing', n)} />
          <NumField label={T.area} value={hall.area} onChange={(n) => set('area', n)} />
          <NumField label={T.chairs} value={hall.chairs} onChange={(n) => set('chairs', n)} />
          <NumField label={T.tables} value={hall.tables} onChange={(n) => set('tables', n)} />
          <NumField label={T.parking} value={hall.parkingSpots} onChange={(n) => set('parkingSpots', n)} />
        </div>
        <p className="text-[14px] font-medium mt-5 mb-2">{T.setting}</p>
        <div className="flex flex-wrap gap-2">
          {(['indoor', 'outdoor', 'both'] as const).map((s) => <Chip key={s} on={hall.setting === s} onClick={() => set('setting', s)}>{T.settings[s]}</Chip>)}
        </div>
      </Section>

      <Section title={T.events}>
        <div className="flex flex-wrap gap-2">
          {EVENTS.map((e) => <Chip key={e} on={hall.eventTypes.includes(e)} onClick={() => toggle('eventTypes', e)}>{eventName(e, language)}</Chip>)}
        </div>
        {hall.eventTypes.includes('other') && (
          <input value={hall.otherEvents} maxLength={200} onChange={(e) => set('otherEvents', e.target.value)} placeholder={T.otherPh} className={cn(box, 'mt-4')} />
        )}
      </Section>

      <Section title={T.equipment}>
        <div className="flex flex-wrap gap-2">
          {EQUIPMENT.map((e) => <Chip key={e} on={hall.equipment.includes(e)} onClick={() => toggle('equipment', e)}>{T.eq[e]}</Chip>)}
        </div>
      </Section>

      <Section title={T.prices}>
        <div className="space-y-3">
          {HALL_SLOTS.map((s) => {
            const sl = hall.slots[s];
            return (
              <div key={s} className={cn('rounded-2xl border p-4', sl.enabled ? 'border-ink' : 'border-line-strong')}>
                <label className="flex items-center gap-3 cursor-pointer">
                  <CheckBox checked={sl.enabled} onChange={(e) => setSlot(s, { enabled: e.target.checked })} />
                  <span className="text-[16px] font-semibold">{slotName(s, language)}</span>
                </label>
                {sl.enabled && (
                  <div className="grid grid-cols-3 gap-3 mt-3">
                    <label><span className="text-[13px] text-ink-muted">{T.price}</span><input inputMode="numeric" value={sl.price || ''} onChange={(e) => setSlot(s, { price: num(e.target.value) })} className={cn(box, 'mt-1')} /></label>
                    <label><span className="text-[13px] text-ink-muted">{T.from}</span><TimeInput value={sl.start} onChange={(e) => setSlot(s, { start: e.target.value })} className={cn(box, 'mt-1')} /></label>
                    <label><span className="text-[13px] text-ink-muted">{T.to}</span><TimeInput value={sl.end} onChange={(e) => setSlot(s, { end: e.target.value })} className={cn(box, 'mt-1')} /></label>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5">
          <NumField label={T.weekend} value={hall.weekendExtraPercent} onChange={(n) => set('weekendExtraPercent', Math.min(100, n))} />
          <div><NumField label={T.caution} value={hall.caution} onChange={(n) => set('caution', n)} /><p className="text-[12px] text-ink-muted mt-1">{T.cautionSub}</p></div>
        </div>
      </Section>

      <Section title={T.extras} sub={T.extrasSub}>
        <div className="space-y-2">
          {hall.extras.map((x, i) => (
            <div key={i} className="flex gap-2">
              <input value={x.name} maxLength={60} placeholder={T.extraName} onChange={(e) => set('extras', hall.extras.map((y, j) => (j === i ? { ...y, name: e.target.value } : y)))} className={box} />
              <input inputMode="numeric" value={x.price || ''} placeholder="XAF" onChange={(e) => set('extras', hall.extras.map((y, j) => (j === i ? { ...y, price: num(e.target.value) } : y)))} className={cn(box, 'w-36')} />
              <button type="button" aria-label="Remove" onClick={() => set('extras', hall.extras.filter((_, j) => j !== i))} className="w-11 h-11 rounded-full border border-line-strong flex items-center justify-center"><Trash2 className="w-4 h-4" /></button>
            </div>
          ))}
        </div>
        {hall.extras.length < 20 && (
          <button type="button" onClick={() => set('extras', [...hall.extras, { name: '', price: 0 }])} className="mt-3 h-10 px-4 rounded-full border border-ink font-semibold flex items-center gap-2 text-[14px]"><Plus className="w-4 h-4" />{T.addExtra}</button>
        )}
      </Section>

      <Section title={T.rules}>
        <div className="divide-y divide-line">
          <Switch label={T.music} on={hall.musicAllowed} onChange={(v) => set('musicAllowed', v)} />
          <Switch label={T.alcohol} on={hall.alcoholAllowed} onChange={(v) => set('alcoholAllowed', v)} />
          <Switch label={T.catering} on={hall.outsideCateringAllowed} onChange={(v) => set('outsideCateringAllowed', v)} />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
          <label><span className="text-[14px] font-medium">{T.endTime}</span><TimeInput value={hall.endTime} onChange={(e) => set('endTime', e.target.value)} className={cn(box, 'mt-1')} /></label>
          <NumField label={T.setup} value={hall.setupHours} onChange={(n) => set('setupHours', Math.min(48, n))} />
          <NumField label={T.notice} value={hall.minNoticeDays} onChange={(n) => set('minNoticeDays', Math.min(365, n))} />
        </div>
      </Section>

      <Section title={T.contact}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label><span className="text-[14px] font-medium">{T.phone}</span><input value={phone} onChange={(e) => setPhone(e.target.value)} className={cn(box, 'mt-1')} /></label>
          <label><span className="text-[14px] font-medium">{T.whatsapp}</span><input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className={cn(box, 'mt-1')} /></label>
        </div>
      </Section>

      <Section title={T.photos} sub={T.photosSub}>
        <div className="flex flex-wrap gap-3">
          {previews.map((u, i) => (
            <div key={u} className="relative w-28 h-28">
              <img src={u} alt="" className="w-28 h-28 rounded-2xl object-cover" />
              <button type="button" aria-label="Remove" onClick={() => setFiles((f) => f.filter((_, j) => j !== i))} className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-white shadow flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
          ))}
          <label className="w-28 h-28 rounded-2xl border border-dashed border-field flex flex-col items-center justify-center gap-1 cursor-pointer hover:bg-surface-alt text-[13px] text-ink-muted">
            <ImagePlus className="w-6 h-6" />{T.addPhotos}
            <input type="file" multiple accept="image/*" className="hidden" onChange={(e) => { const f = Array.from(e.target.files ?? []); setFiles((cur) => [...cur, ...f].slice(0, 30)); e.target.value = ''; }} />
          </label>
        </div>
      </Section>

      <div className="sticky bottom-0 bg-white py-4 border-t border-line flex items-center justify-between gap-4">
        <p className="text-[14px] text-ink-muted">{missing ?? ''}</p>
        <button disabled={busy} onClick={submit} className="h-12 px-8 rounded-full bg-ink hover:bg-black text-white font-semibold disabled:opacity-40 flex items-center gap-2">
          {busy && <Loader className="text-current" />}{editId ? T.save : T.publish}
        </button>
      </div>
    </div>
  );
}
