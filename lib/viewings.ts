// Viewings of homes to rent, with the app's rules (app/services/viewings.service.ts).
import apiClient from '@/lib/api';

const unwrap = (r: any) => (r && r.data !== undefined && !Array.isArray(r) && !r._id ? r.data : r);
const call = async (method: string, url: string, data?: any) => unwrap(await apiClient.request({ method, url, ...(data ? { data } : {}) }));
export const isOpen = (v: any) => v.status === 'scheduled' || v.status === 'rescheduled';
export const idOf = (x: any): string => (x && typeof x === 'object' ? String(x._id ?? x.id ?? '') : String(x ?? ''));

export const viewingsApi = {
  /** Every viewing of my listings. The server sorts oldest first, so all its pages are read. */
  async forMyListings(): Promise<any[]> {
    const all: any[] = [];
    for (let page = 1; page <= 20; page++) {
      const r: any = await call('GET', `/appointments?limit=100&page=${page}`);
      const l = Array.isArray(r) ? r : r?.appointments;
      if (!Array.isArray(l)) break;
      all.push(...l);
      if (Array.isArray(r) || page >= (Number(r?.totalPages) || 1) || !l.length) break;
    }
    return all;
  },
  /** Visits I asked for, as a client */
  async mine(): Promise<any[]> { const r: any = await call('GET', '/appointments/my-tours?limit=100'); return Array.isArray(r) ? r : r?.appointments ?? []; },
  confirm: (id: string) => call('PATCH', `/appointments/${id}/confirm`, {}),
  reschedule: (id: string, startsAt: string, reason?: string) => call('PATCH', `/appointments/${id}/reschedule`, { startsAt, ...(reason ? { reason } : {}) }),
  cancel: (id: string, reason?: string) => call('PATCH', `/appointments/${id}/cancel`, reason ? { reason } : {}),
  complete: (id: string) => call('PATCH', `/appointments/${id}/complete`, {}),
  noShow: (id: string) => call('PATCH', `/appointments/${id}/no-show`, {}),
};

/** Coming up (soonest first), and the rest (newest first) */
export function splitViewings(all: any[], now: number) {
  const up = all.filter((v) => isOpen(v) && Date.parse(v.date) + (v.duration ?? 60) * 60_000 > now).sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  return { upcoming: up, past: all.filter((v) => !up.includes(v)).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)) };
}
export function viewingWhen(date: string, locale: string): string {
  const d = new Date(date);
  return `${d.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' })} · ${d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false })}`;
}
