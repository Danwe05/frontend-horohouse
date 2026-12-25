// What the guest has to do next on a stay: the app's rules (app/(tabs)/trips.tsx), which follow the server's.
// Instant book: pay within 30 min. Request: the host answers within 48 h, then 24 h to pay.
import type { AppText } from '@/lib/app-text';

const DAY = 86_400_000;
const REVIEW_DAYS = 14;
const CLOSED = ['cancelled', 'rejected', 'no_show', 'completed'];
export type Stage = 'pay_now' | 'awaiting_host' | 'pay_after_accept' | 'expired';
export type StayTab = 'pending' | 'confirmed' | 'cancelled';

export function stageOf(b: any, now: number): Stage | null {
  if (!b || CLOSED.includes(b.status) || b.paymentStatus === 'paid') return null;
  const end = b.expiresAt ? Date.parse(b.expiresAt) : NaN;
  if (!Number.isNaN(end) && end <= now) return 'expired';
  if (b.status === 'pending') return b.isInstantBook ? 'pay_now' : 'awaiting_host';
  return b.status === 'confirmed' ? 'pay_after_accept' : null;
}
export const mustPay = (s: Stage | null) => s === 'pay_now' || s === 'pay_after_accept';
/** A deadline passed: nobody cancelled it */
export const closedItself = (b: any) => b.status === 'cancelled' && b.cancellation?.cancelledBy === 'system';
/** From the end of the stay, for 14 days */
export const canReview = (b: any, now: number) => b.status === 'completed' && !b.guestReviewLeft && now <= Date.parse(b.actualCheckOut ?? b.checkOut) + REVIEW_DAYS * DAY;

export function statusOf(b: any, now: number, t: AppText): { text: string; dot: string } {
  const s = closedItself(b) ? 'expired' : stageOf(b, now);
  if (s) return { text: t(`trips.stage_${s}`), dot: s === 'pay_after_accept' ? '#008A05' : s === 'expired' ? '#929292' : '#B25E02' };
  const dot: Record<string, string> = { confirmed: '#008A05', pending: '#B25E02', cancelled: '#C13515', rejected: '#C13515' };
  return { text: t(`trips.status_${b.status}`), dot: dot[b.status] ?? '#929292' };
}

/** Every stay in one place; what needs paying first, then the soonest */
export function groupStays(all: any[], now: number): Record<StayTab | 'done', any[]> {
  const g: Record<StayTab | 'done', any[]> = { pending: [], confirmed: [], cancelled: [], done: [] };
  for (const b of all) {
    const over = Date.parse(b.checkOut) + DAY <= now;
    if (b.status === 'completed') g.done.push(b);
    else if (stageOf(b, now) === 'expired' || !['confirmed', 'pending'].includes(b.status)) g.cancelled.push(b);
    else if (b.status === 'confirmed') (over ? g.done : g.confirmed).push(b);
    else (over ? g.cancelled : g.pending).push(b);
  }
  const urgent = (b: any) => (mustPay(stageOf(b, now)) ? 0 : 1);
  const soonest = (a: any, b: any) => urgent(a) - urgent(b) || Date.parse(a.checkIn) - Date.parse(b.checkIn);
  const latest = (a: any, b: any) => Date.parse(b.checkIn) - Date.parse(a.checkIn);
  g.pending.sort(soonest); g.confirmed.sort(soonest); g.cancelled.sort(latest); g.done.sort(latest);
  return g;
}

/** "12 – 15 Oct 2026". Stay days are kept at UTC midnight, so they are read in UTC. */
export function stayRange(from: string, to: string, locale: string): string {
  const a = new Date(from); const b = new Date(to);
  if (Number.isNaN(+a) || Number.isNaN(+b)) return '';
  const year = a.getUTCFullYear() === b.getUTCFullYear();
  const month = year && a.getUTCMonth() === b.getUTCMonth();
  const f = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString(locale, { day: 'numeric', timeZone: 'UTC', ...o });
  const full = f(b, { month: 'short', year: 'numeric' });
  return `${f(a, month ? {} : year ? { month: 'short' } : { month: 'short', year: 'numeric' })} – ${full}`;
}
export const stayDay = (iso: string, locale: string) => new Date(iso).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
export const deadlineText = (iso: string, locale: string) => new Date(iso).toLocaleString(locale, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
