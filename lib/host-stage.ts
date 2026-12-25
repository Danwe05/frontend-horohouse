// Where a reservation stands, from the host's side: the app's rules (app/utils/host-stage.ts).
// Request: the host replies within 48 h; accepted: the guest pays within 24 h; instant book: 30 min.
export type HostStage = 'needs_reply' | 'awaiting_payment' | 'accepted_unpaid' | 'expired' | 'upcoming' | 'in_stay' | 'checkout_due';

const pad = (n: number) => String(n).padStart(2, '0');
const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayKey = () => keyOf(new Date());
export const tomorrowKey = () => { const d = new Date(); d.setDate(d.getDate() + 1); return keyOf(d); };
/** Stay dates are calendar days kept at UTC midnight */
export const dayKey = (iso: string) => String(iso).slice(0, 10);

export function hostStage(b: any, now: number, today: string): HostStage | null {
  const unpaid = b.paymentStatus !== 'paid';
  const end = b.expiresAt ? Date.parse(b.expiresAt) : NaN;
  const late = unpaid && !Number.isNaN(end) && end <= now;
  if (b.status === 'pending') return late ? 'expired' : b.isInstantBook ? 'awaiting_payment' : 'needs_reply';
  if (b.status !== 'confirmed') return null;
  if (unpaid) return late ? 'expired' : 'accepted_unpaid';
  if (dayKey(b.checkOut) <= today) return 'checkout_due';
  return dayKey(b.checkIn) <= today ? 'in_stay' : 'upcoming';
}
