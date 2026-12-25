// The host's calendar, with the app's rules (app/components/host/HostCalendar.tsx).
// Days are "2027-01-31" and read in UTC, so they never move with the computer's time zone.
import apiClient from '@/lib/api';

const unwrap = (r: any) => (r && !Array.isArray(r) && typeof r === 'object' && r.data !== undefined ? r.data : r);
const call = async (method: string, url: string, data?: any, params?: any) => unwrap(await apiClient.request({ method, url, ...(data ? { data } : {}), ...(params ? { params } : {}) }));

export interface ExternalCalendar { id: string; name: string; url: string; lastSyncedAt?: string | null; lastSyncError?: string | null; lastSyncedCount?: number }
export interface CalendarSettings {
  basePrice: number; weekendPrice: number | null; priceOverrides: Record<string, number>;
  minNights: number; maxNights: number | null; noticeDays: number; windowMonths: number | null;
  externalCalendars: ExternalCalendar[]; exportUrl: string | null;
}
export type SettingsUpdate = Pick<CalendarSettings, 'basePrice' | 'weekendPrice' | 'minNights' | 'maxNights' | 'noticeDays' | 'windowMonths'>;
export interface Stay { bookingId?: string; checkIn: string; /** The guest leaves this morning: that night is free */ checkOut: string; guest?: string; photo?: string | null; status?: string }
export interface BlockRange { from: string; to: string; key: string; reason?: string; source?: string }
export type PriceHint =
  | { available: false; reason: 'plan' | 'rooms' | 'not_enough_data'; limit?: number }
  | { available: true; scope: 'similar' | 'city'; city: string; comparableCount: number; suggestedPrice: number; low: number; high: number; suggestedWeekendPrice: number | null };

const HOTELS = ['hotel', 'motel', 'hostel', 'resort', 'guesthouse'];
export const isHotel = (p: any) => HOTELS.includes(String(p?.type ?? '').toLowerCase());
export const byNight = (p: any) => p?.listingType === 'short_term';

export const iso = (d: Date) => d.toISOString().slice(0, 10);
export const dayOf = (s: any) => String(s ?? '').slice(0, 10);
export const utc = (s: string) => new Date(`${dayOf(s)}T00:00:00Z`);
export const addDays = (s: string, n: number) => { const d = utc(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
export const today = () => { const d = new Date(); return iso(new Date(d.getTime() - d.getTimezoneOffset() * 60_000)); };
/** Every night from the first to the last, both included */
export function nightsFrom(from: string, last: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= last && out.length < 800; d = addDays(d, 1)) out.push(d);
  return out;
}
export const stayNights = (s: Stay) => (s.checkOut > s.checkIn ? nightsFrom(s.checkIn, addDays(s.checkOut, -1)) : []);
/** The server's rule: night d is closed when the block starts before d+1 and ends after d */
export function blockNights(b: BlockRange): string[] {
  const from = Date.parse(b.from); const to = Date.parse(b.to);
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return [];
  const out: string[] = [];
  for (const d = utc(iso(new Date(from))); d.getTime() < to && out.length < 800; d.setUTCDate(d.getUTCDate() + 1)) out.push(iso(d));
  return out;
}
export const isWeekend = (d: string) => [5, 6].includes(utc(d).getUTCDay());
/** Weeks of a month from Monday; null where another month begins or ends */
export function weeksOf(month: string): (string | null)[][] {
  const first = utc(`${month}-01`);
  const cells: (string | null)[] = Array((first.getUTCDay() + 6) % 7).fill(null);
  for (let d = `${month}-01`; d.startsWith(month); d = addDays(d, 1)) cells.push(d);
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}
export const moveMonth = (month: string, by: number) => { const d = utc(`${month}-01`); d.setUTCMonth(d.getUTCMonth() + by); return iso(d).slice(0, 7); };

const toRanges = (l: any): BlockRange[] => (l ?? []).map((r: any) => ({ from: String(r.from), to: String(r.to), key: dayOf(r.from), reason: r.reason, source: r.source }));
export const byHand = (b: BlockRange) => !b.source || b.source === 'manual';

export interface CalendarData { stays: Stay[]; blocks: BlockRange[]; capacity: number; settings: CalendarSettings; /** false: the real settings didn't load, so saving would overwrite them */ settingsKnown: boolean }

export const calendarApi = {
  async listings(): Promise<any[]> {
    const own: any[] = [];
    for (let page = 1; page <= 20; page++) {
      const r: any = await apiClient.getMyProperties({ page, limit: 100 });
      const l = r?.properties ?? (Array.isArray(r) ? r : []);
      own.push(...l);
      if (!l.length || page >= (Number(r?.totalPages) || 1)) break;
    }
    // Listings this person helps run: a bonus, so a failure doesn't stop the page
    const helped = await call('GET', '/co-hosts/mine').catch(() => []);
    const known = new Set(own.map((p) => String(p._id)));
    return [...own, ...(Array.isArray(helped) ? helped : []).filter((x: any) => x.status === 'active' && x.property?._id && !known.has(String(x.property._id))).map((x: any) => x.property)];
  },
  rooms: async (id: string): Promise<any[]> => { const r: any = await apiClient.getRoomsByProperty(id); const l = Array.isArray(r) ? r : r?.rooms ?? r?.data ?? []; return l.filter((x: any) => x?.isActive !== false); },
  async load(id: string, roomId: string | null, listing: any): Promise<CalendarData> {
    const now = today();
    const [free, closed, cfg] = await Promise.all([
      call('GET', `/bookings/availability/${id}/details`, undefined, { from: `${moveMonth(now.slice(0, 7), -12)}-01`, to: addDays(now, 365), ...(roomId ? { roomId } : {}) }),
      roomId ? null : call('GET', `/properties/${id}/blocked-dates`),
      call('GET', `/properties/${id}/calendar/settings`).catch(() => null),
    ]);
    return {
      stays: (free?.bookedRanges ?? []).map((r: any) => ({ bookingId: r.bookingId, checkIn: dayOf(r.checkIn), checkOut: dayOf(r.checkOut), guest: r.guestName ?? r.guest?.name, photo: r.guestAvatar ?? r.guest?.profilePicture ?? null, status: r.status })),
      blocks: toRanges(roomId ? free?.unavailableDates : closed?.unavailableDates),
      capacity: roomId ? Math.max(1, Number(free?.capacity) || 1) : 1,
      settingsKnown: !!cfg,
      settings: {
        basePrice: Number(listing?.pricePerNight ?? listing?.price ?? 0) || 0, weekendPrice: null, minNights: 1, maxNights: null, noticeDays: 0, windowMonths: 12, exportUrl: null,
        ...(cfg ?? {}), priceOverrides: cfg?.priceOverrides ?? {}, externalCalendars: cfg?.externalCalendars ?? [],
      },
    };
  },
  block: (id: string, roomId: string | null, ranges: { from: string; to: string; reason?: string }[]) => (roomId ? call('POST', `/rooms/${roomId}/block-dates`, { ranges }) : apiClient.blockDates(id, ranges)),
  /** Opens the picked nights. The server removes whole blocks, so the nights of them that weren't picked are closed again. */
  async open(id: string, roomId: string | null, blocks: BlockRange[], picked: string[]) {
    const want = new Set(picked);
    const hit = blocks.filter((b) => byHand(b) && blockNights(b).some((d) => want.has(d)));
    const keys = [...new Set(hit.map((b) => b.key))];
    if (!keys.length) return;
    const now = today();
    const all = blocks.filter((b) => byHand(b) && keys.includes(b.key));
    const runs: { from: string; to: string; reason?: string }[] = [];
    for (const b of all) {
      for (const d of blockNights(b).filter((x) => !want.has(x) && x >= now)) {
        const last = runs[runs.length - 1];
        if (last && last.to === d && last.reason === b.reason) last.to = addDays(d, 1);
        else runs.push({ from: d, to: addDays(d, 1), reason: b.reason });
      }
    }
    await (roomId ? call('POST', `/rooms/${roomId}/unblock-dates`, { fromDates: keys }) : apiClient.unblockDates(id, keys));
    if (runs.length) await calendarApi.block(id, roomId, runs);
  },
  /** null puts the usual price back */
  prices: (id: string, from: string, to: string, price: number | null) => call('PUT', `/properties/${id}/calendar/prices`, { from, to, price }),
  save: (id: string, body: SettingsUpdate) => call('PUT', `/properties/${id}/calendar/settings`, body),
  hint: (id: string): Promise<PriceHint> => call('GET', `/price-suggestions/${id}`),
  addCalendar: (id: string, name: string, url: string): Promise<ExternalCalendar> => call('POST', `/properties/${id}/calendar/external`, { name, url }),
  syncCalendar: (id: string, calendarId: string): Promise<Partial<ExternalCalendar>> => call('POST', `/properties/${id}/calendar/external/${calendarId}/sync`, {}),
  removeCalendar: (id: string, calendarId: string) => call('DELETE', `/properties/${id}/calendar/external/${calendarId}`),
};
