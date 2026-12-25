// A listing from the server, as the app's card shows it.
export interface Card {
  id: string; /** The readable part of its address */ slug?: string; title: string; images: string[];
  type?: string; place?: string; address: string;
  price: number; originalPrice?: number; listingType?: string; pricingUnit?: string;
  beds?: number; baths?: number; rating?: number; reviewCount?: number; verified?: boolean; availableFrom?: string;
  nights?: number; nightsPercent?: number; weekly?: number; monthly?: number;
  /** Minutes on foot to the nearest campus */
  walk?: number;
}

const num = (v: any) => (Number(v) > 0 ? Number(v) : undefined);

export function toCard(p: any): Card {
  return {
    id: String(p._id ?? p.id), slug: p.slug || undefined, title: p.title ?? '',
    images: (p.images ?? []).map((i: any) => (typeof i === 'string' ? i : i?.url)).filter(Boolean),
    type: p.type ?? p.propertyType, place: p.city || p.neighborhood || undefined,
    address: [p.neighborhood, p.city].filter(Boolean).join(', ') || p.address || '',
    price: Number(p.price ?? p.pricePerNight ?? 0), originalPrice: num(p.originalPrice),
    listingType: p.listingType, pricingUnit: p.shortTermAmenities?.pricingUnit ?? p.pricingUnit,
    beds: num(p.amenities?.bedrooms ?? p.bedrooms), baths: num(p.amenities?.bathrooms ?? p.bathrooms),
    rating: num(p.averageRating), reviewCount: num(p.reviewCount), verified: !!(p.isVerified || p.isBlockchainVerified), availableFrom: p.availableFrom,
    nights: num(p.customDiscountNights), nightsPercent: num(p.customDiscountPercent), weekly: num(p.weeklyDiscountPercent), monthly: num(p.monthlyDiscountPercent),
    walk: num(p.studentDetails?.walkingMinutes),
  };
}
