// Listings as the admin's map needs them.
import apiClient from '@/lib/api';
import { inCameroon } from '@/lib/geocode';
import { isHotel } from '@/lib/stay-booking';

export type Kind = 'stay' | 'hotel' | 'rent' | 'hall' | 'old';
export type State = 'online' | 'pending' | 'rejected' | 'hidden';
export interface MapListing {
  id: string; title: string; kind: Kind; type?: string; student: boolean; state: State; reason?: string;
  city: string; address: string; price: number; per: 'month' | 'night' | 'week' | 'day' | ''; photo?: string;
  /** Null when the listing has no position, or 0,0 */
  lat: number | null; lng: number | null;
  /** No position, or one outside Cameroon */
  lost: boolean;
  featured: boolean; verified: boolean; createdAt?: string;
  owner?: { id: string; name?: string; phoneNumber?: string; email?: string };
}
export type Placed = MapListing & { lat: number; lng: number };
export const isPlaced = (l: MapListing): l is Placed => l.lat !== null && l.lng !== null;

export function toMapListing(p: any): MapListing {
  const [x, y] = p.location?.coordinates ?? [p.longitude, p.latitude];
  const lng = Number(x ?? NaN); const lat = Number(y ?? NaN);
  const ok = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 85 && Math.abs(lng) <= 180 && !(Math.abs(lat) < 0.01 && Math.abs(lng) < 0.01);
  const kind: Kind = p.listingType === 'event_hall' ? 'hall' : p.listingType === 'rent' ? 'rent' : p.listingType === 'sale' ? 'old' : isHotel(p) ? 'hotel' : 'stay';
  const o = p.ownerId && typeof p.ownerId === 'object' ? p.ownerId : null;
  const first = p.images?.[0];
  return {
    id: String(p._id), title: p.title ?? '', kind, type: p.type, student: !!p.isStudentFriendly,
    state: p.approvalStatus === 'pending' ? 'pending' : p.approvalStatus === 'rejected' ? 'rejected' : p.isActive === false ? 'hidden' : 'online', reason: p.rejectionReason || undefined,
    city: String(p.city ?? '').trim().toLowerCase(), address: [p.address, p.neighborhood].filter(Boolean).filter((v, i, l) => l.indexOf(v) === i).join(', '),
    price: Number(p.price) || 0, photo: typeof first === 'string' ? first : first?.url,
    per: kind === 'old' ? '' : kind === 'hall' ? 'day' : kind === 'rent' || p.pricingUnit === 'monthly' ? 'month' : p.pricingUnit === 'weekly' ? 'week' : 'night',
    lat: ok ? lat : null, lng: ok ? lng : null, lost: !ok || !inCameroon(lat, lng),
    featured: !!p.isFeatured, verified: !!p.isVerified, createdAt: p.createdAt,
    owner: o ? { id: String(o._id), name: o.name, phoneNumber: o.phoneNumber, email: o.email } : undefined,
  };
}

export async function loadMapListings(): Promise<MapListing[]> {
  try {
    const r: any = await apiClient.request({ method: 'GET', url: '/properties/admin/map' });
    return ((r?.data ?? r)?.properties ?? []).map(toMapListing);
  } catch (e: any) {
    if (e?.response?.status !== 404) throw e;
  }
  // A server without the map route yet: the ordinary list, page after page
  const all = new Map<string, MapListing>();
  for (let page = 1; page <= 50; page++) {
    const r: any = await apiClient.adminGetAllProperties({ page, limit: 100 });
    for (const p of r?.properties ?? []) all.set(String(p._id), toMapListing(p));
    if (page >= (r?.totalPages ?? 1)) break;
  }
  return [...all.values()];
}
