// The event hall form: what it holds, its steps, what is missing, and what the server gets.
// Same questions as the app's hall wizard; the server checks them again (api/src/properties/event-hall.ts).
import { inCameroon } from '@/lib/geocode';
import { HALL_SLOTS, type HallSlot } from '@/lib/halls';
import { listingToForm, MIN_PHOTOS, type Photo } from '@/lib/listing-form';

export const HALL_KINDS = ['party_hall', 'reception_hall', 'outdoor', 'conference'] as const;
export interface HallForm {
  title: string; description: string; address: string; city: string; neighborhood: string; lat: number | null; lng: number | null; photos: Photo[]; phone: string; whatsapp: string;
  kind: string; seated: number; standing: number; area: number; chairs: number; tables: number; parkingSpots: number; setting: 'indoor' | 'outdoor' | 'both';
  eventTypes: string[]; /** With "other": the owner's own words */ otherEvents: string; equipment: string[];
  slots: Record<HallSlot, { enabled: boolean; price: number; start: string; end: string }>; weekendExtraPercent: number;
  caution: number; extras: { name: string; price: number }[];
  musicAllowed: boolean; alcoholAllowed: boolean; outsideCateringAllowed: boolean; /** '' = no limit */ endTime: string; setupHours: number; minNoticeDays: number;
}
export type HallStep = 'kind' | 'place' | 'capacity' | 'events' | 'has' | 'photos' | 'text' | 'price' | 'extras' | 'rules' | 'contact' | 'review';

export const blankHall = (): HallForm => ({
  title: '', description: '', address: '', city: '', neighborhood: '', lat: null, lng: null, photos: [], phone: '', whatsapp: '',
  kind: '', seated: 0, standing: 0, area: 0, chairs: 0, tables: 0, parkingSpots: 0, setting: 'indoor', eventTypes: [], otherEvents: '', equipment: [],
  slots: { full_day: { enabled: true, price: 0, start: '08:00', end: '02:00' }, day: { enabled: false, price: 0, start: '08:00', end: '17:00' }, evening: { enabled: false, price: 0, start: '18:00', end: '02:00' } },
  weekendExtraPercent: 0, caution: 0, extras: [], musicAllowed: true, alcoholAllowed: true, outsideCateringAllowed: true, endTime: '02:00', setupHours: 2, minNoticeDays: 3,
});

/** An account made with Google holds "google_…" until a number is given */
export const realPhone = (v: unknown) => (/^\+?[\d\s().-]{8,}$/.test(String(v ?? '')) ? String(v) : '');

export function hallToForm(p: any): HallForm {
  const b = blankHall(); const h = p?.eventHall ?? {}; const n = (v: any) => Number(v) || 0;
  const { title, description, address, city, neighborhood, lat, lng, photos } = listingToForm(p);
  const slot = (s: HallSlot) => ({ ...b.slots[s], ...(h.slots?.[s] ?? {}), enabled: !!h.slots?.[s]?.enabled, price: n(h.slots?.[s]?.price) });
  return {
    ...b, title, description, address, city, neighborhood, lat, lng, photos, phone: p?.contactPhone ?? '', whatsapp: p?.contactWhatsApp ?? '',
    kind: h.kind ?? '', seated: n(h.seated), standing: n(h.standing), area: n(h.area) || n(p?.area), chairs: n(h.chairs), tables: n(h.tables), parkingSpots: n(h.parkingSpots), setting: h.setting ?? 'indoor',
    eventTypes: h.eventTypes ?? [], otherEvents: h.otherEvents ?? '', equipment: h.equipment ?? [], slots: { full_day: slot('full_day'), day: slot('day'), evening: slot('evening') },
    weekendExtraPercent: n(h.weekendExtraPercent), caution: n(h.caution), extras: (h.extras ?? []).map((e: any) => ({ name: e.name, price: n(e.price) })),
    musicAllowed: h.musicAllowed !== false, alcoholAllowed: h.alcoholAllowed !== false, outsideCateringAllowed: h.outsideCateringAllowed !== false,
    endTime: h.endTime ?? '', setupHours: n(h.setupHours), minNoticeDays: n(h.minNoticeDays),
  };
}

/** The lowest slot price: what cards show, "from …" */
export const hallFrom = (f: HallForm) => { const l = HALL_SLOTS.filter((s) => f.slots[s].enabled && f.slots[s].price > 0).map((s) => f.slots[s].price); return l.length ? Math.min(...l) : 0; };

export type HallMissing = 'kind' | 'address' | 'city' | 'pin' | 'cameroon' | 'seated' | 'events' | 'other' | 'photos' | 'title' | 'slot' | 'price' | 'extra' | 'phone';
export function hallMissing(step: HallStep, f: HallForm, photosNeeded = MIN_PHOTOS): HallMissing | null {
  switch (step) {
    case 'kind': return f.kind ? null : 'kind';
    case 'place': return !f.address.trim() ? 'address' : !f.city.trim() ? 'city' : f.lat === null || f.lng === null ? 'pin' : !inCameroon(f.lat, f.lng) ? 'cameroon' : null;
    case 'capacity': return f.seated > 0 ? null : 'seated';
    case 'events': return !f.eventTypes.length ? 'events' : f.eventTypes.includes('other') && f.otherEvents.trim().length < 3 ? 'other' : null;
    case 'photos': return f.photos.length < photosNeeded ? 'photos' : null;
    case 'text': return f.title.trim() ? null : 'title';
    // The server quietly drops a slot without a price: better said here
    case 'price': return !HALL_SLOTS.some((s) => f.slots[s].enabled) ? 'slot' : HALL_SLOTS.some((s) => f.slots[s].enabled && f.slots[s].price <= 0) ? 'price' : null;
    case 'extras': return f.extras.some((e) => !!e.name.trim() !== e.price > 0) ? 'extra' : null;
    case 'contact': return realPhone(f.phone) ? null : 'phone';
    default: return null;
  }
}

export function hallToDto(f: HallForm): Record<string, any> {
  const { title, description, address, city, neighborhood, lat, lng, photos: _photos, phone, whatsapp, ...hall } = f;
  return {
    title: title.trim(), description: description.trim() || title.trim(), price: hallFrom(f), currency: 'XAF', type: 'event_hall', listingType: 'event_hall', pricingUnit: 'daily',
    address: address.trim(), city: city.trim(), neighborhood: neighborhood.trim(), country: 'Cameroon', latitude: lat, longitude: lng,
    contactPhone: phone.trim(), contactWhatsApp: whatsapp.trim(), ...(f.area > 0 && { area: f.area }), isInstantBookable: false,
    eventHall: {
      ...hall, endTime: f.endTime || undefined, otherEvents: f.eventTypes.includes('other') ? f.otherEvents.trim() : undefined,
      extras: f.extras.filter((e) => e.name.trim() && e.price > 0).map((e) => ({ name: e.name.trim(), price: e.price })),
    },
  };
}
