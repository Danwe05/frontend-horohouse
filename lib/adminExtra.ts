// Admin calls for the areas brought over from the app: stay problems, withdrawals, payments to
// review, hall cautions, team, support inbox, notifications and listings set up for hosts.
import apiClient from '@/lib/api';
import type { TeamArea } from '@/lib/access';

const unwrap = (r: any) => (r && !Array.isArray(r) && typeof r === 'object' && r.data !== undefined && Object.keys(r).length <= 3 ? r.data : r);
const call = async (method: string, url: string, data?: any, params?: any) =>
  unwrap(await apiClient.request({ method, url, ...(data !== undefined ? { data } : {}), ...(params ? { params } : {}) }));
const arr = (x: any) => (Array.isArray(x) ? x : []);

type Person = { _id: string; name?: string; email?: string; phoneNumber?: string } | null;

export interface AdminIssue {
  _id: string; category: string; description: string; photos: string[]; status: string; outcome?: 'refund' | 'no_refund'; refundAmount?: number;
  resolutionNote?: string; resolvedAt?: string; createdAt: string; hostResponse?: string;
  guestId: Person; hostId: Person; propertyId: { _id: string; title?: string } | null;
  bookingId: { _id: string; checkIn: string; checkOut: string; status: string; paymentStatus: string; priceBreakdown: { totalAmount: number }; currency?: string; payout?: { status: string; amount: number; releaseAt: string }; issueRefundAmount?: number } | null;
}
export interface AdminWithdrawal {
  id: string; reference?: string; amount: number; currency: string; status: 'pending' | 'success' | 'failed'; createdAt: string; completedAt?: string; auto?: boolean;
  host: { id: string; name?: string; email?: string; phoneNumber?: string; missing?: boolean };
  destination: { method?: string; phoneNumber?: string; accountNumber?: string; accountName?: string; bankName?: string; saved?: boolean };
  manual?: { action: 'sent' | 'given_back'; at: string; providerReference?: string; note?: string };
}
export interface PaymentReviewItem {
  id: string; source: 'checkout' | 'transaction'; amount: number; currency: string; method: string | null; reasonCode: string; reasonDetail: string | null;
  state: 'open' | 'refunding' | 'resolved'; resolution: string | null; refundAmount: number | null; note: string | null; reviewedByName: string | null;
  reviewedAt: string | null; error: string | null; createdAt: string | null; paidAt: string | null; reference: string | null; canRefundOnline: boolean;
  booking: { id: string; status: string; propertyTitle: string | null; checkIn: string | null; checkOut: string | null } | null;
  purchase?: { purpose: string; label: string | null } | null; guest: { id: string; name: string | null; email: string | null; phone: string | null } | null;
}
export interface AdminCaution {
  _id: string; date: string; slot: string; cautionAmount: number; eventPassed: boolean; cautionState?: string;
  cautionSettlement?: { kept?: number; reason?: string; refunded?: number; at?: string };
  propertyId: { _id: string; title?: string; city?: string } | null; guestId: Person; hostId: Person;
}
export interface TeamMember { _id: string; name?: string; email?: string; phoneNumber?: string; profilePicture?: string; role?: string; staffPermissions: TeamArea[] }
export interface TeamActivity { _id: string; actorName?: string; actorKind: 'owner' | 'team'; method: string; path: string; areas: string[]; ok: boolean; createdAt: string }
/** A message sent to many people, and how far it got */
export interface SentMessage {
  id: string; title: string; message: string; target: 'all' | 'role' | 'users'; role?: string; channel: 'push' | 'email' | 'both';
  status: 'sending' | 'waiting' | 'done' | 'stopped' | 'failed'; stage: 'list' | 'push' | 'email' | 'check' | 'end'; why?: string; resumeAt?: string;
  people: number; phones: number; phonesSent: number; phonesFailed: number; phonesGone: number; phoneWhy?: string; emails: number; emailsSent: number; emailsFailed: number;
  createdAt: string; endedAt?: string; already?: boolean;
}
export interface AwaitingListing { _id: string; title: string; city?: string; images?: any[]; createdAt: string; ownerId?: { _id: string; name?: string; phoneNumber?: string; email?: string } | string }

/** kind: 'account' sent from any account, 'host' sent for a host profile. Two queues on the server. */
export interface IdToCheck { kind: 'account' | 'host'; id: string; name?: string; email?: string; phone?: string; photo?: string; role?: string; document?: string; sentAt?: string; joinedAt?: string }

export const adminExtra = {
  idsToCheck: async (): Promise<IdToCheck[]> => {
    const [a, h] = await Promise.all([call('GET', '/trust/identity/pending', undefined, { limit: 100 }), call('GET', '/users/hosts/verifications/pending', undefined, { limit: 100 })]);
    return [
      ...arr(a?.items).map((x: any): IdToCheck => ({ kind: 'account', id: String(x._id), name: x.name, email: x.email, phone: x.phoneNumber, photo: x.profilePicture, role: x.role, document: x.identityVerification?.documentType, sentAt: x.identityVerification?.submittedAt, joinedAt: x.createdAt })),
      ...arr(h?.hosts).map((x: any): IdToCheck => ({ kind: 'host', id: String(x.id), name: x.name, email: x.email, phone: x.phoneNumber, photo: x.profilePicture, role: 'host', sentAt: x.submittedAt ?? undefined, joinedAt: x.joinedAt })),
    ].sort((x, y) => (x.sentAt ?? '').localeCompare(y.sentAt ?? ''));
  },
  idPhoto: async (x: IdToCheck): Promise<string | undefined> => (await call('GET', x.kind === 'host' ? `/users/hosts/${x.id}/government-id` : `/trust/identity/${x.id}/document`))?.url,
  decideId: (x: IdToCheck, ok: boolean, reason?: string) => (x.kind === 'host'
    ? call('PATCH', `/users/hosts/${x.id}/verify`, { decision: ok ? 'approve' : 'reject', ...(reason ? { rejectionReason: reason } : {}) })
    : call('PATCH', `/trust/identity/${x.id}`, { approve: ok, ...(reason ? { reason } : {}) })),

  issues: async (state: 'open' | 'resolved'): Promise<{ items: AdminIssue[]; openCount: number }> => {
    const r = await call('GET', '/booking-issues/admin/list', undefined, { state });
    return { items: arr(r?.items), openCount: r?.openCount ?? 0 };
  },
  resolveIssue: (id: string, body: { outcome: 'refund' | 'no_refund'; amount?: number; note: string }) => call('POST', `/booking-issues/admin/${id}/resolve`, body),

  withdrawals: async (status: 'pending' | 'success' | 'failed'): Promise<AdminWithdrawal[]> => arr(await call('GET', '/admin/withdrawals', undefined, { status })),
  markSent: (id: string, providerReference?: string, note?: string) => call('POST', `/admin/withdrawals/${id}/sent`, { providerReference, note }),
  giveBack: (id: string, reason?: string) => call('POST', `/admin/withdrawals/${id}/give-back`, { reason }),

  reviewSummary: (days = 30): Promise<{ paymentsToReview: number; pendingIdentities: number; platformCommission: number; hostPayouts: number; paidBookings: number; refundedTotal: number; refundCount: number }> =>
    call('GET', '/admin/review/summary', undefined, { days }),
  paymentsToReview: async (state: 'open' | 'resolved'): Promise<{ items: PaymentReviewItem[]; openCount: number }> => {
    const r = await call('GET', '/admin/review/payments', undefined, { state });
    return { items: arr(r?.items), openCount: r?.openCount ?? 0 };
  },
  refundPayment: (source: string, id: string, body: { amount?: number; note?: string } = {}) => call('POST', `/admin/review/payments/${source}/${id}/refund`, body),
  resolvePayment: (source: string, id: string, body: { resolution: 'refunded_manually' | 'no_refund_needed'; amount?: number; note?: string }) =>
    call('POST', `/admin/review/payments/${source}/${id}/resolve`, body),
  transactions: (params: Record<string, any> = {}) => call('GET', '/payments/admin/transactions', undefined, params),

  cautions: async (state: 'open' | 'done'): Promise<AdminCaution[]> => arr(await call('GET', '/hall-bookings/admin/cautions', undefined, { state })),
  settleCaution: (id: string, body: { keep?: number; reason?: string; note?: string }) => call('POST', `/hall-bookings/admin/${id}/caution`, body),

  team: (): Promise<{ areas: TeamArea[]; refundLimit: number; members: TeamMember[] }> => call('GET', '/admin/team'),
  addMember: (contact: string, areas: TeamArea[]) => call('POST', '/admin/team', { contact, areas }),
  setAreas: (userId: string, areas: TeamArea[]) => call('PATCH', `/admin/team/${userId}`, { areas }),
  removeMember: (userId: string) => call('DELETE', `/admin/team/${userId}`),
  activity: (page = 1): Promise<{ items: TeamActivity[]; hasMore: boolean }> => call('GET', '/admin/team/activity', undefined, { page }),

  supportChats: (page = 1): Promise<{ conversations: any[]; totalPages: number }> => call('GET', '/chat/support-inbox', undefined, { page }),
  supportMessages: (id: string, page = 1): Promise<{ supportId: string; messages: any[]; hasMore: boolean }> => call('GET', `/chat/support-inbox/${id}/messages`, undefined, { page, limit: 50 }),
  supportReply: (id: string, content: string) => call('POST', `/chat/support-inbox/${id}/messages`, { content }),

  searchUsers: (search: string, limit = 10) => call('GET', '/users', undefined, { search, limit }),
  sendNotification: (body: { target: 'all' | 'role' | 'users'; role?: string; userIds?: string[]; title: string; message: string; type?: string; link?: string; channel: 'push' | 'email' | 'both'; requestId?: string }): Promise<SentMessage> =>
    call('POST', '/notifications/admin/send', body),
  audience: (body: { target: 'all' | 'role' | 'users'; role?: string; userIds?: string[] }): Promise<{ people: number; phones: number; emails: number }> => call('POST', '/notifications/admin/audience', body),
  sentMessages: async (): Promise<SentMessage[]> => arr(await call('GET', '/notifications/admin/sends')),
  stopMessage: (id: string): Promise<SentMessage> => call('POST', `/notifications/admin/sends/${id}/stop`, {}),

  findOrCreateHost: (body: { phoneNumber: string; name?: string; email?: string; role?: 'host' | 'landlord' }): Promise<{ id: string; name: string; phoneNumber: string; created: boolean; upgraded: boolean }> =>
    call('POST', '/admin/hosts/find-or-create', body),
  sendToHost: (propertyId: string): Promise<{ notified: boolean; emailed: boolean }> => call('POST', `/admin/hosts/listings/${propertyId}/send`, {}),
  awaiting: async (): Promise<AwaitingListing[]> => arr(await call('GET', '/admin/hosts/listings/awaiting')),
};
