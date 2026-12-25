// Event halls (salles de fête), the same as the app: ask for a date and a slot, the owner
// accepts or declines, then the deposit (30 %), the balance and the caution are paid through
// /checkout. The server sets the price; quoteHall gives the same numbers before asking.
import apiClient from '@/lib/api';

export const HALL_SLOTS = ['full_day', 'day', 'evening'] as const;
export type HallSlot = (typeof HALL_SLOTS)[number];
export type HallPayPart = 'deposit' | 'balance' | 'caution';
export type HallStatus = 'requested' | 'accepted' | 'declined' | 'cancelled' | 'completed';

export interface EventHall {
  seated?: number;
  standing?: number;
  eventTypes?: string[];
  otherEvents?: string;
  slots: Record<HallSlot, { enabled: boolean; price: number; start: string; end: string }>;
  weekendExtraPercent?: number;
  caution?: number;
  extras?: { name: string; price: number }[];
  minNoticeDays?: number;
}

export interface HallPrice { slot: number; weekendExtra: number; extrasTotal: number; total: number; deposit: number; balance: number; caution: number }

export interface HallBooking {
  _id: string;
  propertyId: any;
  guestId: any;
  hostId: any;
  date: string;
  slot: HallSlot;
  guests: number;
  eventType: string;
  extras: { name: string; price: number }[];
  message?: string;
  price: HallPrice;
  status: HallStatus;
  declineReason?: string;
  cancelReason?: string;
  payments?: Partial<Record<HallPayPart, { amount: number; paidAt: string }>>;
  createdAt?: string;
}

/** Part of the total paid when the owner accepts (same as the server) */
export const DEPOSIT_SHARE = 0.3;

export const EVENT_NAMES: Record<string, { en: string; fr: string }> = {
  wedding: { en: 'Wedding', fr: 'Mariage' },
  dowry: { en: 'Dowry', fr: 'Dot' },
  birthday: { en: 'Birthday', fr: 'Anniversaire' },
  baptism: { en: 'Baptism', fr: 'Baptême' },
  meeting: { en: 'Meeting or seminar', fr: 'Réunion ou séminaire' },
  wake: { en: 'Wake', fr: 'Veillée' },
  concert: { en: 'Concert', fr: 'Concert' },
  party: { en: 'Party', fr: 'Soirée' },
  other: { en: 'Other', fr: 'Autre' },
};
export const SLOT_NAMES: Record<HallSlot, { en: string; fr: string }> = {
  full_day: { en: 'Whole day', fr: 'Journée complète' },
  day: { en: 'Day', fr: 'Journée' },
  evening: { en: 'Evening', fr: 'Soirée' },
};
export const eventName = (k: string, lang: string) => EVENT_NAMES[k]?.[lang === 'fr' ? 'fr' : 'en'] ?? k;
export const slotName = (k: HallSlot, lang: string) => SLOT_NAMES[k]?.[lang === 'fr' ? 'fr' : 'en'] ?? k;

/** "YYYY-MM-DD" → Friday to Sunday? */
export function isWeekendDate(date: string): boolean {
  const [y, m, d] = date.split('-').map(Number);
  return [5, 6, 0].includes(new Date(Date.UTC(y, m - 1, d)).getUTCDay());
}
/** A whole day clashes with everything; day and evening don't clash */
export const slotsClash = (a: HallSlot, b: HallSlot) => a === 'full_day' || b === 'full_day' || a === b;

export function quoteHall(hall: EventHall, date: string, slot: HallSlot, extraNames: string[]): HallPrice {
  const base = hall.slots?.[slot]?.price ?? 0;
  const weekendExtra = date && isWeekendDate(date) ? Math.round((base * (hall.weekendExtraPercent || 0)) / 100) : 0;
  const extrasTotal = (hall.extras ?? []).filter((e) => extraNames.includes(e.name)).reduce((s, e) => s + e.price, 0);
  const total = base + weekendExtra + extrasTotal;
  const deposit = Math.round(total * DEPOSIT_SHARE);
  return { slot: base, weekendExtra, extrasTotal, total, deposit, balance: total - deposit, caution: hall.caution || 0 };
}

export function freeSlots(hall: EventHall, date: string, taken: { date: string; slot: HallSlot }[]): HallSlot[] {
  const held = taken.filter((x) => x.date === date).map((x) => x.slot);
  return HALL_SLOTS.filter((s) => hall.slots?.[s]?.enabled && hall.slots[s].price > 0 && !held.some((h) => slotsClash(h, s)));
}

/** "Saturday 14 June 2027", read as a calendar day */
export const hallDate = (date: string, lang: string) => {
  const [y, m, d] = String(date).slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
};

const unwrap = (r: any) => (r && r.data !== undefined && !Array.isArray(r) && !r._id ? r.data : r);
const list = (r: any): HallBooking[] => { const x = unwrap(r); return Array.isArray(x) ? x : []; };
const call = async (method: string, url: string, data?: any) => unwrap(await apiClient.request({ method, url, ...(data ? { data } : {}) }));

export const hallsApi = {
  taken: async (propertyId: string): Promise<{ date: string; slot: HallSlot }[]> => {
    const r = await call('GET', `/hall-bookings/taken/${propertyId}?days=365`);
    return Array.isArray(r) ? r : [];
  },
  request: (input: { propertyId: string; date: string; slot: HallSlot; guests: number; eventType?: string; extras?: string[]; message?: string }): Promise<HallBooking> =>
    call('POST', '/hall-bookings', input),
  mine: async () => list(await apiClient.request({ method: 'GET', url: '/hall-bookings/mine' })),
  hosting: async () => list(await apiClient.request({ method: 'GET', url: '/hall-bookings/hosting' })),
  get: (id: string): Promise<HallBooking> => call('GET', `/hall-bookings/${id}`),
  accept: (id: string): Promise<HallBooking> => call('PATCH', `/hall-bookings/${id}/accept`, {}),
  decline: (id: string, reason?: string): Promise<HallBooking> => call('PATCH', `/hall-bookings/${id}/decline`, reason ? { reason } : {}),
  cancel: (id: string, reason?: string): Promise<HallBooking> => call('PATCH', `/hall-bookings/${id}/cancel`, reason ? { reason } : {}),
};
