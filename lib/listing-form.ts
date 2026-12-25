// The listing form: what it holds, its steps, what is missing, and what the server gets.
// Same fields as the app's wizard (app/components/listing/wizard/listing-state.ts).
import { isHotel } from '@/lib/host-calendar';
import { inCameroon } from '@/lib/geocode';

export interface Photo { id: string; url: string; /** Already on the server */ publicId?: string; /** Not sent yet */ file?: File }
export interface RoomDraft {
  key: string; /** Set once the server has it */ id?: string;
  name: string; roomType: string; bedType: string; bedCount: number; maxGuests: number; quantity: number; price: number;
  breakfastPrice: number; sizeSqm: number; description: string; amenities: Record<string, any>; photos: Photo[]; icalUrl: string; icalAt?: string;
}
export interface Student {
  enabled: boolean; nearestCampus?: string; campusProximityMeters?: number; walkingMinutes?: number; taxiMinutes?: number; waterSource?: string; electricityBackup?: string;
  furnishingStatus?: string; genderRestriction?: string; curfewTime?: string; visitorsAllowed?: boolean; cookingAllowed?: boolean; hasGatedCompound?: boolean;
  hasNightWatchman?: boolean; hasFence?: boolean; maxAdvanceMonths?: number; acceptsRentAdvanceScheme?: boolean; availableBeds?: number; totalBeds?: number; pricePerPersonMonthly?: number;
}
export interface ListingForm {
  listingType: '' | 'rent' | 'short_term'; type: string; title: string; description: string;
  address: string; city: string; neighborhood: string; lat: number | null; lng: number | null;
  guests: number; bedrooms: number; beds: number; bathrooms: number; parking: number; area: number; yearBuilt: number;
  has: string[]; stars: number; rooms: RoomDraft[]; photos: Photo[];
  price: number; weekly: number; monthly: number; cleaningFee: number; deposit: number; charges: number;
  minNights: number; maxNights: number; checkIn: string; checkOut: string; cancellation: string; instant: boolean; pets: boolean; smoking: boolean; parties: boolean;
  student: Student;
}
export type Step = 'kind' | 'place' | 'size' | 'hotel' | 'has' | 'rooms' | 'photos' | 'text' | 'price' | 'rules' | 'student' | 'review';

export const TYPES = ['apartment', 'house', 'villa', 'studio', 'room', 'duplex', 'bungalow', 'penthouse', 'serviced_apartment', 'vacation_rental', 'guesthouse', 'hotel', 'motel', 'hostel', 'resort'];
/** Only rented by the month */
export const WORK_TYPES = ['office', 'shop', 'warehouse', 'commercial', 'land'];
export const MIN_PHOTOS = 3;
export const MAX_PHOTOS = 40;

/** Amenity → the server's two lists of flags */
export const AMENITIES: Record<string, { a?: string; s?: string }> = {
  wifi: { a: 'hasInternet', s: 'hasWifi' }, kitchen: { s: 'hasKitchen' }, ac: { a: 'hasAirConditioning', s: 'hasAirConditioning' }, tv: { s: 'hasTv' }, washer: { s: 'hasWasher' },
  workspace: { s: 'hasWorkspace' }, furnished: { a: 'furnished' }, pool: { a: 'hasPool' }, gym: { a: 'hasGym' }, garden: { a: 'hasGarden' }, balcony: { a: 'hasBalcony' }, elevator: { a: 'hasElevator' },
  generator: { a: 'hasGenerator' }, watertank: { a: 'hasWaterTank' }, solar: { a: 'hasSolarBackup' }, guard: { a: 'hasSecurity' },
  smoke: { s: 'hasSmokeDetector' }, extinguisher: { s: 'hasFireExtinguisher' }, firstaid: { s: 'hasFirstAidKit' }, cctv: { s: 'hasSecurityCameras' },
  breakfast: { s: 'hasBreakfast' }, concierge: { s: 'conciergeService' }, transfer: { s: 'airportTransfer' }, housekeeping: { s: 'dailyHousekeeping' }, wheelchair: { s: 'wheelchairAccessible' }, selfcheckin: { s: 'selfCheckIn' },
};
export const AMENITY_GROUPS = {
  comfort: ['wifi', 'kitchen', 'ac', 'tv', 'washer', 'workspace', 'furnished', 'pool', 'gym', 'garden', 'balcony', 'elevator'],
  power: ['generator', 'watertank', 'solar', 'guard'], safety: ['smoke', 'extinguisher', 'firstaid', 'cctv'],
  services: ['breakfast', 'concierge', 'transfer', 'housekeeping', 'wheelchair', 'selfcheckin'],
};

export const blankListing = (): ListingForm => ({
  listingType: '', type: '', title: '', description: '', address: '', city: '', neighborhood: '', lat: null, lng: null,
  guests: 2, bedrooms: 1, beds: 1, bathrooms: 1, parking: 0, area: 0, yearBuilt: 0, has: [], stars: 0, rooms: [], photos: [],
  price: 0, weekly: 0, monthly: 0, cleaningFee: 0, deposit: 0, charges: 0,
  minNights: 1, maxNights: 365, checkIn: '14:00', checkOut: '11:00', cancellation: 'moderate', instant: false, pets: false, smoking: false, parties: false, student: { enabled: false },
});
export const blankRoom = (): RoomDraft => ({
  key: `${Date.now()}-${Math.random()}`, name: '', roomType: 'double', bedType: 'double', bedCount: 1, maxGuests: 2, quantity: 1, price: 0, breakfastPrice: 0, sizeSqm: 0, description: '',
  amenities: { hasPrivateBathroom: true }, photos: [], icalUrl: '',
});

export const hotelForm = (f: Pick<ListingForm, 'type'>) => isHotel(f);
export function stepsOf(f: ListingForm): Step[] {
  const hotel = hotelForm(f); const rent = f.listingType === 'rent';
  return ['kind', 'place', hotel ? 'hotel' : 'size', 'has', ...(hotel ? ['rooms' as const] : []), 'photos', 'text', 'price', ...(rent ? (WORK_TYPES.includes(f.type) ? [] : ['student' as const]) : ['rules' as const]), 'review'] as Step[];
}
/** Hotels cost what their cheapest room costs */
export const cheapest = (rooms: RoomDraft[]) => { const l = rooms.map((r) => r.price).filter((n) => n > 0); return l.length ? Math.min(...l) : 0; };

export type Missing = 'kind' | 'type' | 'address' | 'city' | 'pin' | 'cameroon' | 'rooms' | 'photos' | 'title' | 'description' | 'price' | 'nights';
export function missingIn(step: Step, f: ListingForm, editing: boolean, photosNeeded = MIN_PHOTOS): Missing | null {
  switch (step) {
    case 'kind': return !f.listingType ? 'kind' : !f.type ? 'type' : null;
    case 'place': return !f.address.trim() ? 'address' : !f.city.trim() ? 'city' : f.lat === null || f.lng === null ? 'pin' : !inCameroon(f.lat, f.lng) ? 'cameroon' : null;
    case 'rooms': return !editing && !f.rooms.length ? 'rooms' : null;
    case 'photos': return f.photos.length < photosNeeded ? 'photos' : null;
    case 'text': return !f.title.trim() ? 'title' : !f.description.trim() ? 'description' : null;
    case 'price': return !hotelForm(f) && f.price <= 0 ? 'price' : null;
    case 'rules': return f.maxNights < f.minNights ? 'nights' : null;
    default: return null;
  }
}

const n = (v: any, or = 0) => { const x = Number(v); return Number.isFinite(x) ? x : or; };
const STUDENT = ['campusProximityMeters', 'nearestCampus', 'walkingMinutes', 'taxiMinutes', 'waterSource', 'electricityBackup', 'furnishingStatus', 'genderRestriction', 'curfewTime', 'visitorsAllowed',
  'cookingAllowed', 'hasGatedCompound', 'hasNightWatchman', 'hasFence', 'maxAdvanceMonths', 'acceptsRentAdvanceScheme', 'availableBeds', 'totalBeds', 'pricePerPersonMonthly'] as const;
/** Only what the server takes, without empty answers */
export const studentDto = (s: Student | Record<string, any>) => Object.fromEntries(STUDENT.map((k) => [k, (s as any)[k]]).filter(([, v]) => v !== undefined && v !== null && v !== '' && !(typeof v === 'number' && !Number.isFinite(v))));

export function listingToForm(p: any): ListingForm {
  const a = p?.amenities ?? {}; const s = p?.shortTermAmenities ?? {}; const b = blankListing();
  return {
    ...b,
    listingType: p.listingType === 'rent' || p.listingType === 'short_term' ? p.listingType : '', type: p.type ?? '', title: p.title ?? '', description: p.description ?? '',
    address: p.address ?? '', city: String(p.city ?? '').replace(/(^|[\s-])\p{L}/gu, (x) => x.toUpperCase()), neighborhood: p.neighborhood ?? '',
    lat: n(p.latitude) || n(p.location?.coordinates?.[1]) || null, lng: n(p.longitude) || n(p.location?.coordinates?.[0]) || null,
    guests: Math.max(1, n(s.maxGuests, 1)), bedrooms: n(a.bedrooms ?? 1), beds: Math.max(1, n(a.beds ?? 1)), bathrooms: n(a.bathrooms ?? 1), parking: n(a.parkingSpaces) || (s.hasParking ? 1 : 0),
    area: n(p.area), yearBuilt: n(p.yearBuilt), stars: n(p.starRating),
    has: Object.entries(AMENITIES).filter(([, k]) => (k.a && a[k.a]) || (k.s && s[k.s])).map(([k]) => k),
    photos: (p.images ?? []).map((x: any, i: number) => (typeof x === 'string' ? { id: `old${i}`, url: x } : { id: x?.publicId ?? `old${i}`, url: x?.url, publicId: x?.publicId })).filter((x: Photo) => x.url),
    price: n(p.price), weekly: n(p.weeklyDiscountPercent), monthly: n(p.monthlyDiscountPercent), cleaningFee: n(p.cleaningFee), deposit: n(p.depositAmount), charges: n(p.maintenanceFee),
    minNights: Math.max(1, n(p.minNights, 1)), maxNights: n(p.maxNights) || 365, checkIn: s.checkInTime || b.checkIn, checkOut: s.checkOutTime || b.checkOut, cancellation: p.cancellationPolicy || 'flexible',
    instant: !!p.isInstantBookable, pets: !!s.petsAllowed, smoking: !!s.smokingAllowed, parties: !!s.partiesAllowed,
    student: { ...studentDto(p.studentDetails ?? {}), enabled: !!(p.isStudentFriendly && p.studentDetails) },
  };
}

/** What isn't asked here is left out, so the server keeps it (it merges field by field) */
export function formToDto(f: ListingForm, creating: boolean): Record<string, any> {
  const hotel = hotelForm(f); const short = f.listingType === 'short_term';
  const a: Record<string, any> = { parkingSpaces: f.parking, ...(!hotel && { bedrooms: f.bedrooms, beds: f.beds, bathrooms: f.bathrooms }) };
  const s: Record<string, any> = { hasParking: f.parking > 0 };
  for (const [k, w] of Object.entries(AMENITIES)) {
    if (AMENITY_GROUPS.services.includes(k) && !short) continue;
    if (w.a) a[w.a] = f.has.includes(k);
    if (w.s) s[w.s] = f.has.includes(k);
  }
  if (short) {
    Object.assign(s, { checkInTime: f.checkIn, checkOutTime: f.checkOut, petsAllowed: f.pets, smokingAllowed: f.smoking, partiesAllowed: f.parties });
    if (!hotel) s.maxGuests = f.guests;
    else if (creating) s.maxGuests = Math.max(1, ...f.rooms.map((r) => r.maxGuests));
  }
  return {
    title: f.title.trim(), description: f.description.trim(), type: f.type, listingType: f.listingType, pricingUnit: short ? 'nightly' : 'monthly',
    ...((!hotel || creating) && { price: hotel ? cheapest(f.rooms) : f.price }),
    address: f.address.trim(), city: f.city.trim(), neighborhood: f.neighborhood.trim(), country: 'Cameroon', latitude: f.lat, longitude: f.lng,
    ...(f.area > 0 && { area: f.area }), ...(f.yearBuilt > 0 && { yearBuilt: f.yearBuilt }), ...(hotel && f.stars > 0 && { starRating: f.stars }),
    ...(short
      ? { minNights: f.minNights, maxNights: f.maxNights, cleaningFee: f.cleaningFee, weeklyDiscountPercent: f.weekly, monthlyDiscountPercent: f.monthly, isInstantBookable: f.instant, cancellationPolicy: f.cancellation }
      : { depositAmount: f.deposit, maintenanceFee: f.charges }),
    amenities: a, shortTermAmenities: s,
  };
}

export const roomToDraft = (r: any): RoomDraft => ({
  ...blankRoom(), key: String(r._id), id: String(r._id), name: r.name ?? '', roomType: r.roomType ?? 'double', bedType: r.bedType ?? 'double', bedCount: Math.max(1, n(r.bedCount, 1)), maxGuests: Math.max(1, n(r.maxGuests, 1)),
  quantity: Math.max(1, n(r.quantity, 1)), price: n(r.price), breakfastPrice: n(r.breakfastPrice), sizeSqm: n(r.sizeSqm), description: r.description ?? '', amenities: r.amenities ?? {},
  photos: (r.images ?? []).map((x: any) => ({ id: x.publicId ?? x.url, url: x.url, publicId: x.publicId })), icalUrl: r.icalUrl ?? '', icalAt: r.icalLastSyncedAt,
});
export const roomToDto = (r: RoomDraft) => ({
  name: r.name.trim(), roomType: r.roomType, bedType: r.bedType, bedCount: r.bedCount, maxGuests: r.maxGuests, quantity: r.quantity, price: r.price, amenities: r.amenities,
  description: r.description.trim(), breakfastPrice: r.breakfastPrice, ...(r.sizeSqm > 0 && { sizeSqm: r.sizeSqm }),
});
