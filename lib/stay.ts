// During a booking, the same as the app: the check-in guide, changing dates, and reporting
// a problem with the stay.
import apiClient from '@/lib/api';

const unwrap = (r: any) => (r && !Array.isArray(r) && typeof r === 'object' && r.data !== undefined ? r.data : r);
const call = async (method: string, url: string, data?: any) => unwrap(await apiClient.request({ method, url, ...(data ? { data } : {}) }));

export const errorMessage = (e: any, fallback: string) => {
  const m = e?.response?.data?.message;
  return typeof m === 'string' ? m : Array.isArray(m) && typeof m[0] === 'string' ? m[0] : fallback;
};

// ── Check-in guide ──
export interface GuidePhoto { url: string; publicId: string; caption?: string }
export interface BookingGuide {
  available: boolean;
  hasGuide: boolean;
  availableFrom: string;
  reason?: 'not_confirmed' | 'no_guide' | 'too_early' | 'ended';
  listing: { title: string };
  checkInTime: string | null;
  checkOutTime: string | null;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
  checkInMethod?: string | null;
  guide?: {
    wifiName?: string; wifiPassword?: string; directions?: string; accessInstructions?: string;
    parking?: string; houseManual?: string; emergencyPhone?: string; photos?: GuidePhoto[];
  };
}

// ── Date changes ──
export type DateChangeStatus = 'pending' | 'awaiting_payment' | 'applying' | 'applied' | 'declined' | 'cancelled' | 'expired';
export interface DateChange {
  _id: string;
  previousCheckIn: string;
  previousCheckOut: string;
  previousTotal: number;
  checkIn: string;
  checkOut: string;
  nights: number;
  priceBreakdown: { totalAmount: number };
  amountDue: number;
  refundAmount: number;
  guestNote?: string;
  declineReason?: string;
  status: DateChangeStatus;
  active: boolean;
  expiresAt: string;
}
export interface DateChangeQuote {
  checkIn: string; checkOut: string; nights: number;
  currentTotal: number; newTotal: number; difference: number; amountDue: number; refundAmount: number;
}

// ── Stay problems ──
export const ISSUE_CATEGORIES = [
  'could_not_check_in', 'not_as_described', 'cleanliness', 'safety', 'missing_amenities', 'host_unresponsive', 'other',
] as const;
export type IssueCategory = (typeof ISSUE_CATEGORIES)[number];
export interface BookingIssue {
  _id: string;
  category: IssueCategory;
  description: string;
  photos: string[];
  hostResponse?: string;
  status: 'open' | 'resolving' | 'resolved';
  active: boolean;
  outcome?: 'refund' | 'no_refund';
  refundAmount?: number;
  resolutionNote?: string;
  createdAt: string;
}
export interface BookingIssueState { issue: BookingIssue | null; canReport: boolean; reportOpensAt: string | null; reportClosesAt: string | null }

export const stayApi = {
  guide: (bookingId: string): Promise<BookingGuide> => call('GET', `/host-messages/booking/${bookingId}/check-in-guide`),

  dateChange: (bookingId: string): Promise<{ change: DateChange | null; canRequest: boolean }> => call('GET', `/booking-changes/booking/${bookingId}`),
  previewChange: (data: { bookingId: string; checkIn: string; checkOut: string }): Promise<DateChangeQuote> => call('POST', '/booking-changes/preview', data),
  requestChange: (data: { bookingId: string; checkIn: string; checkOut: string; note?: string }): Promise<DateChange> => call('POST', '/booking-changes', data),
  acceptChange: (id: string): Promise<DateChange> => call('POST', `/booking-changes/${id}/accept`, {}),
  declineChange: (id: string, reason?: string): Promise<DateChange> => call('POST', `/booking-changes/${id}/decline`, reason ? { reason } : {}),
  cancelChange: (id: string): Promise<DateChange> => call('POST', `/booking-changes/${id}/cancel`, {}),

  issue: (bookingId: string): Promise<BookingIssueState> => call('GET', `/booking-issues/booking/${bookingId}`),
  uploadIssuePhoto: async (file: File): Promise<{ url: string }> => {
    const form = new FormData();
    form.append('file', file);
    return unwrap(await apiClient.request({ method: 'POST', url: '/booking-issues/photos', data: form, headers: { 'Content-Type': 'multipart/form-data' } } as any));
  },
  report: (data: { bookingId: string; category: IssueCategory; description: string; photos?: string[] }): Promise<BookingIssue> => call('POST', '/booking-issues', data),
  respond: (issueId: string, message: string): Promise<BookingIssue> => call('POST', `/booking-issues/${issueId}/respond`, { message }),
};
