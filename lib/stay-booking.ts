// Dates, prices and cancellation of a stay: the same rules as the app (app/reserve/[id].tsx) and
// the server (BookingsService). Days are "YYYY-MM-DD" keys, so a time zone never moves them.
import type { AppText } from '@/lib/app-text';

export interface StayGuests { adults: number; children: number; infants: number; pets: number }
export const ONE_GUEST: StayGuests = { adults: 1, children: 0, infants: 0, pets: 0 };
export interface StayDates { start: string; end: string }
export const NO_DATES: StayDates = { start: '', end: '' };

const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const keyDate = (k: string) => new Date(`${k}T12:00:00`);
export const todayKey = () => dayKey(new Date());
export function addDays(k: string, n: number): string {
  const d = new Date(`${k}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const nightsBetween = (a: string, b: string) =>
  a && b ? Math.max(0, Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)) : 0;
export const isDayKey = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

export const shortDay = (k: string, locale: string) => keyDate(k).toLocaleDateString(locale, { day: 'numeric', month: 'short' });
export const longDay = (k: string, locale: string) => keyDate(k).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
export const rangeText = (d: StayDates, locale: string) => `${shortDay(d.start, locale)} – ${shortDay(d.end, locale)}`;

// ── Nights that can't be booked ──────────────────────────────────────────────

/** Nights of a stay: the check-out day stays free for the next guest */
export function nightsOf(checkIn: string, checkOut: string): string[] {
  const out: string[] = [];
  for (let k = checkIn, i = 0; k < checkOut && i < 800; i++, k = addDays(k, 1)) out.push(k);
  return out;
}

/** Nights a host's block covers, with the server's own overlap rule (assertDatesAvailable) */
export function blockedNights(from: string, to: string): string[] {
  const a = Date.parse(from);
  const b = Date.parse(to);
  if (Number.isNaN(a) || Number.isNaN(b) || b <= a) return [];
  const out: string[] = [];
  for (let k = new Date(a).toISOString().slice(0, 10), i = 0; i < 800; i++, k = addDays(k, 1)) {
    const start = Date.parse(`${k}T00:00:00Z`);
    if (start >= b) break;
    if (a < start + 86_400_000 && b > start) out.push(k);
  }
  return out;
}

export const hasBlockedNight = (d: StayDates, blocked: Set<string>) => nightsOf(d.start, d.end).some((k) => blocked.has(k));

/** First and last day a stay can start: the host's notice and booking window, as on the server */
export function bookingWindow(p: any): { first: string; last: string | null } {
  const notice = Math.max(Number(p?.noticeDays ?? 0) || 0, Number(p?.advanceNoticeDays ?? 0) || 0);
  const months = p?.windowMonths;
  const days = months === null ? null : typeof months === 'number' && months > 0 ? Math.round(months * 30.44) : Number(p?.bookingWindowDays ?? 365) || 365;
  return { first: addDays(todayKey(), notice), last: days === null ? null : addDays(todayKey(), days) };
}
export const minNightsOf = (p: any) => Math.max(1, Number(p?.shortTermAmenities?.minNights || p?.minNights || 1));
export const maxNightsOf = (p: any) => Number(p?.maxNights) || 365;

export type DatesProblem = 'invalid' | 'blocked' | 'min' | 'max' | null;
export function datesProblem(d: StayDates, p: any, blocked: Set<string>): DatesProblem {
  const w = bookingWindow(p);
  if (!d.start || !d.end || d.end <= d.start || d.start < w.first || (w.last && d.start > w.last)) return 'invalid';
  if (hasBlockedNight(d, blocked)) return 'blocked';
  const n = nightsBetween(d.start, d.end);
  if (n < minNightsOf(p)) return 'min';
  if (n > maxNightsOf(p)) return 'max';
  return null;
}

// ── Who can come ─────────────────────────────────────────────────────────────

const HOTELS = new Set(['hotel', 'motel', 'hostel']);
const MAY_HAVE_ROOMS = new Set(['hotel', 'motel', 'hostel', 'guesthouse', 'resort']);
export const isHotel = (p: any) => [p?.type, p?.propertyType].some((v) => HOTELS.has(String(v ?? '').toLowerCase()));
export const mayHaveRooms = (p: any) => [p?.type, p?.propertyType].some((v) => MAY_HAVE_ROOMS.has(String(v ?? '').toLowerCase()));

export function guestRules(p: any, room?: any) {
  const children = p?.houseRules?.childrenAllowed !== false;
  return {
    max: Math.max(1, Number(room?.maxGuests ?? p?.shortTermAmenities?.maxGuests ?? p?.maxGuests ?? 20) || 20),
    children,
    infants: children && p?.houseRules?.infantsAllowed !== false,
    pets: !!(p?.shortTermAmenities?.petsAllowed || p?.amenities?.petsAllowed),
  };
}
export type GuestRules = ReturnType<typeof guestRules>;

/** The group kept within what the place accepts */
export function fitGuests(g: StayGuests, r: GuestRules): StayGuests {
  let children = r.children ? g.children : 0;
  let adults = Math.max(1, g.adults);
  const over = adults + children - r.max;
  if (over > 0) {
    children = Math.max(0, children - over);
    adults = Math.max(1, Math.min(adults, r.max - children));
  }
  return { adults, children, infants: r.infants ? g.infants : 0, pets: r.pets ? g.pets : 0 };
}

export function guestsText(g: StayGuests, t: AppText): string {
  const many = (n: number, key: string) => t(key, { count: n });
  return [many(g.adults + g.children, 'reserve.guest'), g.infants ? many(g.infants, 'reserve.infant') : '', g.pets ? many(g.pets, 'reserve.pet') : ''].filter(Boolean).join(', ');
}

// ── Price ────────────────────────────────────────────────────────────────────

export interface Promo { code: string; percentOff: number; minNights: number }
export interface StayPrice {
  nights: number; nightly: number; average: number; ratesVary: boolean; base: number;
  extraGuests: number; extraGuestFee: number; extraTotal: number; cleaning: number;
  discountPercent: number; discountKind: 'monthly' | 'weekly' | 'custom' | null; discount: number;
  breakfastGuests: number; breakfast: number; promoOk: boolean; promoOff: number; total: number;
}

export function stayPrice(p: any, dates: StayDates, guests: StayGuests, opt: { room?: any; breakfast?: boolean; promo?: Promo | null } = {}): StayPrice {
  const { room, promo } = opt;
  const nights = nightsBetween(dates.start, dates.end);
  const nightly = Number(room?.price ?? p?.price ?? 0);
  // Each night: the host's price for that date, else the weekend price (Friday and Saturday
  // nights), else the base price. A room type has one flat price.
  let base = nightly * nights;
  if (!room && nights > 0) {
    const overrides: Record<string, number> = p?.priceOverrides ?? {};
    const weekend = Number(p?.weekendPrice || 0);
    base = nightsOf(dates.start, dates.end).reduce((sum, k) => {
      const own = Number(overrides[k] || 0);
      const day = new Date(`${k}T00:00:00Z`).getUTCDay();
      return sum + (own > 0 ? own : weekend > 0 && (day === 5 || day === 6) ? weekend : nightly);
    }, 0);
  }
  const included = Number(p?.guestsIncluded) || 0;
  const extraGuestFee = Number(p?.extraGuestFee) || 0;
  const people = guests.adults + guests.children;
  const extraGuests = !room && included > 0 && extraGuestFee > 0 ? Math.max(0, people - included) : 0;
  const extraTotal = extraGuests * extraGuestFee * nights;

  // The largest discount the stay qualifies for
  let discountPercent = 0;
  let discountKind: StayPrice['discountKind'] = null;
  const monthly = Number(p?.monthlyDiscountPercent || 0);
  const weekly = Number(p?.weeklyDiscountPercent || 0);
  const offer = stayOffer(p);
  if (nights >= 28 && monthly > 0) { discountPercent = monthly; discountKind = 'monthly'; }
  if (nights >= 7 && weekly > discountPercent) { discountPercent = weekly; discountKind = 'weekly'; }
  if (offer && nights >= offer.nights && offer.percent > discountPercent) { discountPercent = offer.percent; discountKind = 'custom'; }
  const discount = Math.round(((base + extraTotal) * discountPercent) / 100);

  const breakfastPrice = opt.breakfast ? Number(room?.breakfastPrice) || 0 : 0;
  const breakfast = Math.round(breakfastPrice * people * nights);
  const promoOk = !!promo && nights >= (promo.minNights ?? 1);
  const promoOff = promoOk && promo ? Math.round(((base + extraTotal - discount) * promo.percentOff) / 100) : 0;
  const cleaning = Number(room?.cleaningFee ?? p?.cleaningFee ?? 0);
  return {
    nights, nightly, base, average: nights ? Math.round(base / nights) : nightly, ratesVary: nights > 0 && base !== nightly * nights,
    extraGuests, extraGuestFee, extraTotal, cleaning, discountPercent, discountKind, discount,
    breakfastGuests: people, breakfast, promoOk, promoOff,
    total: nights ? base + extraTotal + cleaning - discount - promoOff + breakfast : 0,
  };
}

/** "Stay N nights, save X%", when the host set one */
export function stayOffer(p: any): { nights: number; percent: number } | null {
  const nights = Number(p?.customDiscountNights || 0);
  const percent = Number(p?.customDiscountPercent || 0);
  return nights > 0 && percent > 0 ? { nights, percent } : null;
}

export function priceDrop(p: any, price = Number(p?.price ?? 0)): { was: number; percent: number } | null {
  const was = Number(p?.originalPrice ?? 0);
  return was > price && price > 0 ? { was, percent: Math.round(((was - price) / was) * 100) } : null;
}

// ── Cancellation (BookingsService.computeRefund) ─────────────────────────────

const REFUND: Record<string, { days: number; percent: number }> = {
  flexible: { days: 1, percent: 100 }, moderate: { days: 5, percent: 100 }, strict: { days: 7, percent: 50 },
};
const policyOf = (p: any) => String(p?.cancellationPolicy ?? '').trim().toLowerCase();

export function policyName(p: any, lang: string): string | null {
  const names: Record<string, [string, string]> = {
    flexible: ['Flexible cancellation', 'Annulation flexible'], moderate: ['Moderate cancellation', 'Annulation modérée'],
    strict: ['Strict cancellation', 'Annulation stricte'], no_refund: ['Non-refundable', 'Non remboursable'],
  };
  return names[policyOf(p)]?.[lang === 'fr' ? 1 : 0] ?? null;
}

/** What you get back, in general ("Full refund up to 5 days before arrival") */
export function policyText(p: any, t: AppText): string {
  const k = policyOf(p);
  if (k === 'no_refund') return t('reserve.cancel_no_refund');
  return REFUND[k] ? t(`property_details.cancel_${k}`) : t('property_details.cancel_default');
}

/** The last day for a full refund, or null when there's none */
export function freeCancelUntil(p: any, checkIn: string): string | null {
  const rule = REFUND[policyOf(p)];
  if (!rule || rule.percent !== 100 || !checkIn) return null;
  const deadline = addDays(checkIn, -(rule.days - 1));
  return deadline > todayKey() ? deadline : null;
}

/** With the real date once the check-in is known */
export function cancelText(p: any, checkIn: string, locale: string, t: AppText): string | null {
  const k = policyOf(p);
  if (!k) return null;
  if (k === 'no_refund') return t('reserve.cancel_no_refund');
  const rule = REFUND[k];
  if (!rule) return String(p.cancellationPolicy);
  if (!checkIn) return rule.percent === 100 ? t('reserve.cancel_full_generic', { count: rule.days }) : t('reserve.cancel_partial_generic', { count: rule.days, percent: rule.percent });
  const deadline = addDays(checkIn, -(rule.days - 1));
  if (deadline <= todayKey()) return t('reserve.cancel_non_refundable');
  const date = keyDate(deadline).toLocaleDateString(locale, { day: 'numeric', month: 'long' });
  return rule.percent === 100 ? t('reserve.cancel_free_until', { date }) : t('reserve.cancel_partial_until', { date, percent: rule.percent });
}

// ── The address of the reservation page ──────────────────────────────────────

// The listing just looked at: the reservation page opens with it at once, then asks for the latest
let seen: any = null;
export const rememberListing = (p: any) => { seen = p; };
export const rememberedListing = (id: string) => (seen?._id === id ? seen : null);

export function reserveHref(lang: string, propertyId: string, q: { dates?: StayDates; guests?: StayGuests; roomId?: string; breakfast?: boolean } = {}): string {
  const s = new URLSearchParams();
  if (q.dates?.start && q.dates.end) { s.set('checkIn', q.dates.start); s.set('checkOut', q.dates.end); }
  if (q.guests) (Object.keys(q.guests) as (keyof StayGuests)[]).forEach((k) => { if (q.guests![k] > 0) s.set(k, String(q.guests![k])); });
  if (q.roomId) s.set('roomId', q.roomId);
  if (q.breakfast) s.set('breakfast', '1');
  const qs = s.toString();
  return `/${lang}/reserve/${propertyId}${qs ? `?${qs}` : ''}`;
}

/** Dates and guests from an address (search results, shared links, back from log in) */
export function stayFromQuery(q: { get(k: string): string | null }): { dates: StayDates; guests: StayGuests; roomId?: string; breakfast: boolean } {
  const n = (k: string, min: number) => Math.max(min, Math.min(50, Math.floor(Number(q.get(k)) || 0)));
  const a = q.get('checkIn');
  const b = q.get('checkOut');
  return {
    dates: isDayKey(a) && isDayKey(b) && b > a ? { start: a, end: b } : NO_DATES,
    guests: { adults: n('adults', 1), children: n('children', 0), infants: n('infants', 0), pets: n('pets', 0) },
    roomId: /^[a-f0-9]{24}$/i.test(q.get('roomId') ?? '') ? q.get('roomId')! : undefined,
    breakfast: q.get('breakfast') === '1',
  };
}
