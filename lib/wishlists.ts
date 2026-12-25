// Named wishlists, the same as the app (Saved tab). Adding a place to a list also saves it
// as a favorite on the server; removing it from the last list unsaves it.
import { buildPropertyPath } from '@/lib/propertyutils';
import apiClient from '@/lib/api';

export interface WishlistSummary {
  id: string;
  name: string;
  count: number;
  coverUrls: string[];
  propertyIds: string[];
  shareLink: string | null;
  updatedAt: string;
}
export interface WishlistDetail { id: string; name: string; shareLink: string | null; properties: any[] }
export interface SharedWishlist { name: string; ownerFirstName: string | null; ownerPicture: string | null; properties: any[] }

// Some API answers come wrapped as { data }
const unwrap = (r: any) => (r && !Array.isArray(r) && typeof r === 'object' && r.data !== undefined ? r.data : r);
const call = async (method: string, url: string, data?: any) => unwrap(await apiClient.request({ method, url, ...(data ? { data } : {}) }));

export const wishlistsApi = {
  mine: (): Promise<WishlistSummary[]> => call('GET', '/wishlists'),
  create: (name: string, propertyId?: string): Promise<{ id: string; name: string; count: number }> =>
    call('POST', '/wishlists', { name, ...(propertyId ? { propertyId } : {}) }),
  rename: (id: string, name: string) => call('PATCH', `/wishlists/${id}`, { name }),
  remove: (id: string) => call('DELETE', `/wishlists/${id}`),
  detail: (id: string): Promise<WishlistDetail> => call('GET', `/wishlists/${id}`),
  add: (id: string, propertyId: string) => call('POST', `/wishlists/${id}/properties/${propertyId}`, {}),
  removeProperty: (id: string, propertyId: string) => call('DELETE', `/wishlists/${id}/properties/${propertyId}`),
  containing: (propertyId: string): Promise<string[]> => call('GET', `/wishlists/containing/${propertyId}`),
  share: (id: string): Promise<{ shareLink: string; token: string }> => call('POST', `/wishlists/${id}/share`, {}),
  stopSharing: (id: string) => call('DELETE', `/wishlists/${id}/share`),
  shared: (token: string): Promise<SharedWishlist> => call('GET', `/wishlists/shared/${token}`),
};

/** First photo of a listing, whatever shape the API gave */
export const photoOf = (p: any): string | null => {
  const f = p?.images?.[0];
  return (typeof f === 'string' ? f : f?.url || f?.uri) || null;
};

/** The listing's page on the site */
export const listingHref = (locale: string, p: any) =>
  `/${locale}${buildPropertyPath(p?._id ?? p?.id, p?.slug)}`;
