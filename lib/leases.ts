// Digital leases and the monthly rent that follows, with the app's rules (app/services/leases.service.ts).
import apiClient from '@/lib/api';
import type { MomoOperator } from '@/lib/checkout';

export type LeaseStatus = 'draft' | 'pending_tenant' | 'active' | 'expired' | 'terminated';
export interface LeaseTenant { tenantUserId: any; tenantName: string; tenantEmail?: string; tenantPhone?: string; signedAt?: string; rentShare: number }
export interface ConditionLog { type: 'move_in' | 'move_out'; items: { label: string; rating: 'excellent' | 'good' | 'fair' | 'poor'; notes?: string; photoUrls?: string[] }[]; overallNotes?: string; loggedAt?: string }
export interface Lease {
  _id: string; propertyId: any; landlordUserId: any; tenants: LeaseTenant[]; leaseStart: string; leaseEnd: string; monthlyRent: number; depositAmount: number; advanceMonths: number;
  status: LeaseStatus; landlordSignedAt?: string; clauses?: { heading: string; body: string }[]; customClauses?: { heading: string; body: string }[]; conditionLogs?: ConditionLog[]; terminationReason?: string; createdAt: string;
}
export interface RentShare { tenantUserId: any; tenantName: string; tenantPhone?: string; amountDue: number; amountPaid: number; status: 'unpaid' | 'paid' | 'overdue' | 'waived'; paidAt?: string; dueDate: string }
export interface RentCycle { _id: string; leaseId: any; propertyId: any; cycleLabel: string; cycleStart: string; cycleEnd: string; totalRent: number; tenantShares: RentShare[]; status: string }
export interface Candidate { _id: string; name: string; phone?: string; email?: string; via?: 'inquiry' | 'viewing' }

const unwrap = (r: any) => (r && r.data !== undefined && !Array.isArray(r) && !r._id ? r.data : r);
const list = (r: any, key: string): any[] => { const x = unwrap(r); return (Array.isArray(x) ? x : Array.isArray(x?.[key]) ? x[key] : []).filter((v: any) => v?._id); };
const byStart = (a: RentCycle, b: RentCycle) => +new Date(b.cycleStart) - +new Date(a.cycleStart);

export const leasesApi = {
  asLandlord: async (): Promise<Lease[]> => list(await apiClient.getLandlordLeases(), 'leases'),
  asTenant: async (): Promise<Lease[]> => list(await apiClient.getMyTenantLeases(), 'leases'),
  get: async (id: string): Promise<Lease> => unwrap(await apiClient.getDigitalLease(id)),
  create: async (data: any): Promise<Lease> => unwrap(await apiClient.createDigitalLease(data)),
  candidates: async (): Promise<Candidate[]> => list(await apiClient.request({ method: 'GET', url: '/digital-leases/tenant-candidates' }), 'candidates'),
  /** Someone's account from their exact number or email; only their name comes back */
  find: async (contact: string): Promise<Candidate> => unwrap(await apiClient.request({ method: 'POST', url: '/digital-leases/find-tenant', data: { contact } })),
  rentOf: async (leaseId: string): Promise<RentCycle[]> => list(await apiClient.getPaymentCyclesByLease(leaseId), 'cycles').sort(byStart),
  /** A Mobile Money prompt on the tenant's phone, for what is left of their share */
  requestRent: async (cycleId: string, tenantUserId: string, phone: string, operator: MomoOperator): Promise<void> => {
    await apiClient.request({ method: 'POST', url: `/split-payments/cycles/${cycleId}/request`, data: { tenantUserId, momoPhone: `+237${phone}`, momoProvider: operator === 'mtn_momo' ? 'mtn' : 'orange' } });
  },
  myRent: async (): Promise<RentCycle[]> => list(await apiClient.getMyTenantPayments(), 'cycles').sort(byStart),
};

/** "2026-01-31" and the like, kept on the calendar day they were saved for */
export const dayOf = (d: string | undefined, locale: string, month: 'short' | 'long' = 'long') => (d ? new Date(d).toLocaleDateString(locale, { day: 'numeric', month, year: 'numeric', timeZone: 'UTC' }) : '–');
export const monthOf = (d: string, locale: string) => { const s = new Date(d).toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }); return s.charAt(0).toUpperCase() + s.slice(1); };
export const leftOf = (s: RentShare) => (s.status === 'waived' || s.status === 'paid' ? 0 : Math.max(0, s.amountDue - (s.amountPaid || 0)));
/** What reaches the landlord's wallet when rent is paid online (API: rentSplit) */
export const rentAfterFee = (n: number) => n - Math.round(n * 0.1);
/** Amounts of a contract stay in XAF, whatever currency the visitor picked */
export const xaf = (n: number, locale: string) => `${Math.round(n || 0).toLocaleString(locale)} XAF`;

/** Rent shared evenly; the first one takes what's left over */
export const evenShares = (total: number, n: number): number[] => { const base = Math.floor(total / Math.max(1, n)); return Array.from({ length: n }, (_, i) => (i ? base : total - base * (n - 1))); };

/** The month after the last one on the lease. The server only makes the first by itself. */
export function nextCycle(lease: Lease, cycles: RentCycle[]) {
  if (lease.status !== 'active' || !cycles.length) return null;
  const DAY = 86_400_000;
  const last = [...cycles].sort(byStart)[0];
  const start = new Date(new Date(last.cycleEnd).getTime() + DAY);
  if (start.getTime() >= new Date(lease.leaseEnd).getTime()) return null;
  const y = start.getUTCFullYear(), m = start.getUTCMonth(), d = start.getUTCDate();
  // From the 31st of January to the last day of February, not into March
  const to = Math.min(d, new Date(Date.UTC(y, m + 2, 0)).getUTCDate());
  const end = new Date(Date.UTC(y, m + 1, to) - DAY);
  const ymd = (x: Date) => x.toISOString().slice(0, 10);
  const idOf = (x: any) => String(x?._id ?? x ?? '');
  return {
    propertyId: idOf(lease.propertyId), leaseId: lease._id, cycleStart: ymd(start), cycleEnd: ymd(end), totalRent: lease.monthlyRent,
    cycleLabel: start.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
    tenantShares: lease.tenants.map((t) => ({ tenantUserId: idOf(t.tenantUserId), tenantName: t.tenantName, ...(t.tenantPhone ? { tenantPhone: t.tenantPhone } : {}), amountDue: t.rentShare, dueDate: ymd(new Date(start.getTime() + 4 * DAY)) })),
  };
}
