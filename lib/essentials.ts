// Essentials: kits and single items from partner shops, delivered to the student's door.
// Same routes and shapes as the app (app/services/essentials.service.ts).
import apiClient from '@/lib/api';

export type Lang2 = { en: string; fr: string };
export type Category = 'bedroom' | 'kitchen' | 'cleaning' | 'furniture' | 'study' | 'bathroom';
export const CATEGORIES: Category[] = ['bedroom', 'kitchen', 'cleaning', 'furniture', 'study', 'bathroom'];
export type Slot = 'morning' | 'afternoon' | 'evening';
export type PartStatus = 'placed' | 'accepted' | 'packed' | 'out' | 'delivered' | 'cancelled' | 'disputed';
export type DisputeReason = 'missing' | 'damaged' | 'wrong' | 'not_delivered' | 'faulty' | 'other';
export type Problem = 'gone' | 'stock' | 'no_delivery' | 'min_order';

export interface ShopCard {
  _id: string; name: string; slug: string; logo?: string; photo?: string; city: string;
  rating: number; ratingCount: number; deliveredCount: number; verified: boolean; minOrder: number;
  delivery: { fee: number; minutes: number } | null;
}
export interface ItemCard {
  _id: string; itemTypeKey: string; typeName: Lang2; icon: string; size: string; electrical: boolean;
  title: string; brand?: string; price: number; photo?: string; stock: number; isNew?: boolean; shop: ShopCard;
}
export interface KitCard { _id: string; key: string; name: Lang2; description: Lang2; icon: string; image?: string; itemCount: number; fromPrice: number | null; shopCount: number; bestValue?: boolean }
export interface Home {
  city: string; currency: string; serviceFee: number; cities: { name: string; live: boolean }[]; shopCount: number;
  kits: KitCard[]; categories: { key: Category; count: number }[]; popularItems: ItemCard[];
  activeOrder: { _id: string; number: string; status: PartStatus; shopName: string; code?: string } | null;
  cartCount: number; wanted: boolean;
}
export interface TemplateView {
  _id: string; key: string; name: Lang2; description: Lang2; icon: string; image?: string;
  lines: { itemTypeKey: string; name: Lang2; icon: string; qty: number; removable: boolean; discount: number; electrical: boolean; alonePrice?: number | null }[];
  options: { key: string; label: Lang2; values: { key: string; label: Lang2; extra: number }[] }[];
}
export interface KitOfferDetail { _id: string; price: number; photos: string[]; available: boolean; prepHours: number; template: TemplateView; shop: ShopCard; otherShops: number; addOns: ItemCard[] }
export interface ItemDetail extends ItemCard {
  description?: string; photos: string[]; options: { key: string; label: string; values: { key: string; label: string; extra: number }[] }[];
  warrantyDays?: number; assembly: boolean; available: boolean; others: ItemCard[]; lowest: boolean; together: ItemCard[];
}
export interface CartLineInput { kind: 'kit' | 'item'; offerId: string; qty: number; options?: Record<string, string>; removed?: string[] }
export interface OrderLine {
  kind: 'kit' | 'item'; offerId: string; name: Lang2; icon?: string; photo?: string; unitPrice: number; qty: number; total: number;
  choices: Lang2[]; removed: Lang2[]; contents?: Lang2[]; warrantyDays?: number;
}
export interface CartView {
  city: string; currency: string;
  groups: {
    shop: ShopCard;
    lines: (Partial<Omit<OrderLine, 'removed'>> & CartLineInput & { index: number; ok: boolean; problem?: Problem; stock?: number; removedNames: Lang2[] })[];
    subtotal: number; deliveryFee: number; belowMin: boolean;
  }[];
  orphans: { index: number; kind: 'kit' | 'item'; offerId: string; qty: number; ok: false; problem: Problem }[];
  count: number; subtotal: number; deliveryFees: number; serviceFee: number; total: number; canOrder: boolean;
}
export interface OrderSummary {
  _id: string; number: string; status: 'pending_payment' | 'paid' | 'expired' | 'closed'; total: number; currency: string;
  createdAt: string; date: string; itemCount: number; parts: { shopName: string; status: PartStatus }[];
}
export interface OrderPart {
  _id: string; shop: { name: string; slug?: string; logo?: string; phone?: string; whatsapp?: string };
  lines: OrderLine[]; subtotal: number; deliveryFee: number; status: PartStatus; timeline: { status: string; at: string; note?: string }[];
  deliveryCode?: string; cancelReason?: string; refund?: { amount: number; status: 'pending' | 'done' | 'failed' };
  dispute?: { reason: DisputeReason; status: 'open' | 'resolved'; decision?: string; note?: string };
  rating?: number; review?: string; canCancel: boolean; canReceive: boolean; canDispute: boolean; canRate: boolean;
}
export interface OrderDetail {
  _id: string; number: string; status: OrderSummary['status']; currency: string;
  recipient: { name: string; phone: string; forSomeoneElse?: boolean };
  delivery: { address: string; city: string; district?: string; date: string; slot: Slot; note?: string };
  subtotal: number; deliveryFees: number; serviceFee: number; total: number; createdAt: string; paidAt?: string; expiresAt: string;
  parts: OrderPart[];
}
export interface ShopPage {
  shop: ShopCard & { about?: string; photos: string[]; openingHours?: string; address: string; zones: { city: string; fee: number; minutes: number }[] };
  kits: { _id: string; key: string; name: Lang2; icon: string; price: number; photo?: string }[];
  items: ItemCard[];
  reviews: { rating: number; review?: string; at: string; name: string }[];
}

const arr = <T,>(x: T[] | undefined | null): T[] => (Array.isArray(x) ? x : []);
const unwrap = (r: any) => (r && !Array.isArray(r) && typeof r === 'object' && r.data !== undefined && Object.keys(r).length <= 3 ? r.data : r);
const call = async (method: string, url: string, params?: Record<string, any>, data?: any) =>
  unwrap(await apiClient.request({ method, url, ...(params ? { params } : {}), ...(data !== undefined ? { data } : {}) }));
const cityQ = (city?: string) => (city ? { city } : undefined);

export const essentialsApi = {
  home: async (city?: string): Promise<Home> => {
    const h = await call('GET', '/essentials/home', cityQ(city));
    return { ...h, cities: arr(h.cities), kits: arr(h.kits), categories: arr(h.categories), popularItems: arr(h.popularItems), activeOrder: h.activeOrder ?? null, cartCount: h.cartCount ?? 0 };
  },
  deliveryDefaults: (): Promise<{ name: string; phone: string; address: string; district: string; city: string; date?: string; leaseId?: string }> => call('GET', '/essentials/delivery-defaults'),
  kitOffers: async (templateId: string, city: string): Promise<{ template: TemplateView; offers: { _id: string; price: number; photos: string[]; prepHours: number; shop: ShopCard }[] }> => {
    const r = await call('GET', `/essentials/kits/${templateId}/offers`, cityQ(city));
    return { template: fixTemplate(r.template), offers: arr(r.offers).map((o: any) => ({ ...o, photos: arr(o.photos) })) };
  },
  kitOffer: async (id: string, city: string): Promise<KitOfferDetail> => {
    const k = await call('GET', `/essentials/kit-offers/${id}`, cityQ(city));
    return { ...k, photos: arr(k.photos), addOns: arr(k.addOns), otherShops: k.otherShops ?? 0, template: fixTemplate(k.template) };
  },
  items: (p: { city: string; q?: string; category?: string; sort?: string }): Promise<{ items: ItemCard[] }> =>
    call('GET', '/essentials/items', Object.fromEntries(Object.entries(p).filter(([, v]) => v))),
  itemOffer: async (id: string, city: string): Promise<ItemDetail> => {
    const i = await call('GET', `/essentials/item-offers/${id}`, cityQ(city));
    return { ...i, photos: arr(i.photos), others: arr(i.others), together: arr(i.together), options: arr(i.options).map((o: any) => ({ ...o, values: arr(o.values) })) };
  },
  shop: (slug: string, city: string): Promise<ShopPage> => call('GET', `/essentials/shops/${slug}`, cityQ(city)),
  cart: (): Promise<CartView> => call('GET', '/essentials/cart'),
  putCart: (city: string, lines: CartLineInput[]): Promise<CartView> => call('PUT', '/essentials/cart', undefined, { city, lines }),
  createOrder: (body: { address: string; district?: string; date: string; slot: Slot; note?: string; leaseId?: string; recipientName?: string; recipientPhone?: string }):
    Promise<{ _id: string; number: string; total: number; currency: string; expiresAt: string }> => call('POST', '/essentials/orders', undefined, body),
  orders: (): Promise<OrderSummary[]> => call('GET', '/essentials/orders'),
  order: (id: string): Promise<OrderDetail> => call('GET', `/essentials/orders/${id}`),
  received: (id: string, partId: string): Promise<OrderDetail> => call('POST', `/essentials/orders/${id}/parts/${partId}/received`, undefined, {}),
  cancel: (id: string, partId: string): Promise<OrderDetail> => call('POST', `/essentials/orders/${id}/parts/${partId}/cancel`, undefined, {}),
  dispute: (id: string, partId: string, body: { reason: DisputeReason; text?: string }): Promise<OrderDetail> => call('POST', `/essentials/orders/${id}/parts/${partId}/dispute`, undefined, body),
  rate: (id: string, partId: string, body: { rating: number; review?: string }): Promise<OrderDetail> => call('POST', `/essentials/orders/${id}/parts/${partId}/rate`, undefined, body),
  interest: (city: string) => call('POST', '/essentials/interest', undefined, { city }),

  /** Rebuilds the cart from what the server has, in its order (the server keeps only the inputs) */
  cartInputs(cart: CartView): CartLineInput[] {
    return [
      ...cart.groups.flatMap((g) => g.lines.map((l) => ({ index: l.index, kind: l.kind, offerId: l.offerId, qty: l.qty, options: l.options ?? {}, removed: l.removed ?? [] }))),
      ...cart.orphans.map((o) => ({ index: o.index, kind: o.kind, offerId: o.offerId, qty: o.qty })),
    ].sort((a, b) => a.index - b.index).map(({ index: _i, ...rest }) => rest);
  },
  async addToCart(city: string, line: CartLineInput): Promise<CartView> {
    const cart = await essentialsApi.cart();
    return essentialsApi.putCart(city, [...essentialsApi.cartInputs(cart), line]);
  },
};

function fixTemplate(t: any): TemplateView {
  return {
    ...t,
    lines: arr(t?.lines).map((l: any) => ({ ...l, discount: l.discount ?? 0, alonePrice: l.alonePrice ?? null })),
    options: arr(t?.options).map((o: any) => ({ ...o, values: arr(o.values).map((v: any) => ({ ...v, extra: v.extra ?? 0 })) })),
  };
}

// The delivery city is remembered in this browser, as on the phone.
const CITY_KEY = 'essentials_city';
export const readCity = () => { try { return localStorage.getItem(CITY_KEY) || ''; } catch { return ''; } };
export const writeCity = (c: string) => { try { localStorage.setItem(CITY_KEY, c); } catch { /* ignore */ } };

export const pick = (l: Lang2 | undefined, language: string) => (l ? (language === 'fr' ? l.fr || l.en : l.en || l.fr) : '');

export const ESS_TEXT = {
  en: {
    title: 'Essentials', subtitle: 'Everything for your room, delivered by trusted local shops.', deliverTo: 'Deliver to',
    kits: 'Starter kits', kitsSub: 'Everything you need, in one order.', from: 'From', items: (n: number) => `${n} item${n === 1 ? '' : 's'}`,
    shops: (n: number) => `${n} shop${n === 1 ? '' : 's'}`, bestValue: 'Best value', categories: 'Shop by category', popular: 'Popular',
    cat: { bedroom: 'Bedroom', kitchen: 'Kitchen', cleaning: 'Cleaning', furniture: 'Furniture', study: 'Study', bathroom: 'Bathroom' } as Record<Category, string>,
    seeAll: 'See all', search: 'Search a mattress, a fan, a pot…', cart: 'Cart', orders: 'My orders',
    activeOrder: 'Your order is on its way', code: 'Delivery code', notLive: 'Essentials aren’t delivered in this city yet.',
    notify: 'Tell me when it opens', notifyDone: 'We’ll let you know.',
    addToCart: 'Add to cart', added: 'Added to your cart', addFailed: 'Could not add it', inside: 'What’s inside', insideSub: 'Untick what you already have to pay less.',
    saves: (m: string) => `You save ${m} against buying each thing alone`, compare: 'Compare shops', otherShops: (n: number) => `${n} other shop${n === 1 ? '' : 's'}`,
    addOns: 'Add from the same shop', delivery: 'Delivery', deliveryIn: (fee: string, min: number) => `${fee} · about ${min} min`, noDelivery: 'This shop doesn’t deliver to your city',
    unavailable: 'Not available right now', qty: 'Quantity', warranty: (d: number) => `${d}-day warranty`, assembly: 'Assembly included', lowest: 'Lowest price here',
    others: 'Also sold by', together: 'From the same shop', stock: (n: number) => `${n} left`, failed: 'This didn’t load', retry: 'Try again',
    empty: 'Your cart is empty', emptySub: 'Start with a starter kit, it’s the cheapest way to furnish a room.', browse: 'Browse essentials',
    subtotal: 'Subtotal', deliveryFees: 'Delivery', serviceFee: 'Service fee', total: 'Total', minOrder: (m: string) => `This shop’s minimum order is ${m}`,
    problem: { gone: 'No longer sold', stock: 'Not enough in stock', no_delivery: 'Not delivered to your city', min_order: 'Below the minimum order' } as Record<Problem, string>,
    remove: 'Remove', checkout: 'Checkout', where: 'Where should we deliver?', address: 'Address', district: 'Neighbourhood', when: 'When?',
    today: 'Today', tomorrow: 'Tomorrow', slots: { morning: 'Morning · 8–12h', afternoon: 'Afternoon · 12–17h', evening: 'Evening · 17–20h' } as Record<Slot, string>,
    note: 'Note for the shop (optional)', someoneElse: 'Someone else will receive it', name: 'Their name', phone: 'Phone number', myPhone: 'Your phone number',
    place: 'Place order and pay', orderFailed: 'The order could not be placed', ordersEmpty: 'No orders yet.',
    status: { pending_payment: 'Waiting for payment', paid: 'Paid', expired: 'Expired', closed: 'Closed' } as Record<string, string>,
    part: { placed: 'Sent to the shop', accepted: 'Accepted', packed: 'Packed', out: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled', disputed: 'Problem reported' } as Record<PartStatus, string>,
    pay: 'Pay now', payBy: (d: string) => `Pay before ${d} or the order is cancelled.`, codeSub: 'Give this code to the driver only when you have everything.',
    received: 'I received everything', cancel: 'Cancel this part', cancelConfirm: 'Cancel this shop’s part of the order? You’ll be refunded.',
    report: 'Report a problem', rate: 'Rate the shop', reviewPh: 'How was it? (optional)', send: 'Send',
    reasons: { missing: 'Something is missing', damaged: 'Something is damaged', wrong: 'Wrong item', not_delivered: 'Not delivered', faulty: 'Doesn’t work', other: 'Other' } as Record<DisputeReason, string>,
    details: 'Tell us more', refund: (m: string, s: string) => `Refund ${m}: ${s}`, refundStatus: { pending: 'on its way', done: 'sent', failed: 'failed, we’re on it' } as Record<string, string>,
    recipient: 'Recipient', back: 'Back', reviews: 'Reviews', about: 'About', hours: 'Opening hours', verified: 'Verified shop',
    delivered: (n: number) => `${n} delivered`, signIn: 'Sign in to order essentials', choose: 'Choose',
  },
  fr: {
    title: 'Essentiels', subtitle: 'Tout pour votre chambre, livré par des boutiques locales de confiance.', deliverTo: 'Livrer à',
    kits: 'Kits de départ', kitsSub: 'Tout ce qu’il faut, en une seule commande.', from: 'À partir de', items: (n: number) => `${n} article${n === 1 ? '' : 's'}`,
    shops: (n: number) => `${n} boutique${n === 1 ? '' : 's'}`, bestValue: 'Meilleur prix', categories: 'Par catégorie', popular: 'Populaires',
    cat: { bedroom: 'Chambre', kitchen: 'Cuisine', cleaning: 'Ménage', furniture: 'Meubles', study: 'Études', bathroom: 'Salle de bain' } as Record<Category, string>,
    seeAll: 'Tout voir', search: 'Un matelas, un ventilateur, une marmite…', cart: 'Panier', orders: 'Mes commandes',
    activeOrder: 'Votre commande est en route', code: 'Code de livraison', notLive: 'Les essentiels ne sont pas encore livrés dans cette ville.',
    notify: 'Prévenez-moi à l’ouverture', notifyDone: 'Nous vous préviendrons.',
    addToCart: 'Ajouter au panier', added: 'Ajouté au panier', addFailed: 'Impossible de l’ajouter', inside: 'Ce qu’il contient', insideSub: 'Décochez ce que vous avez déjà pour payer moins.',
    saves: (m: string) => `Vous économisez ${m} par rapport à l’achat séparé`, compare: 'Comparer les boutiques', otherShops: (n: number) => `${n} autre${n === 1 ? '' : 's'} boutique${n === 1 ? '' : 's'}`,
    addOns: 'À ajouter, même boutique', delivery: 'Livraison', deliveryIn: (fee: string, min: number) => `${fee} · environ ${min} min`, noDelivery: 'Cette boutique ne livre pas dans votre ville',
    unavailable: 'Indisponible pour le moment', qty: 'Quantité', warranty: (d: number) => `Garantie ${d} jours`, assembly: 'Montage compris', lowest: 'Le moins cher ici',
    others: 'Aussi vendu par', together: 'De la même boutique', stock: (n: number) => `Plus que ${n}`, failed: 'Le chargement a échoué', retry: 'Réessayer',
    empty: 'Votre panier est vide', emptySub: 'Commencez par un kit de départ, c’est le moins cher pour équiper une chambre.', browse: 'Voir les essentiels',
    subtotal: 'Sous-total', deliveryFees: 'Livraison', serviceFee: 'Frais de service', total: 'Total', minOrder: (m: string) => `Commande minimum de cette boutique : ${m}`,
    problem: { gone: 'N’est plus vendu', stock: 'Stock insuffisant', no_delivery: 'Pas livré dans votre ville', min_order: 'Sous le minimum de commande' },
    remove: 'Retirer', checkout: 'Commander', where: 'Où livrer ?', address: 'Adresse', district: 'Quartier', when: 'Quand ?',
    today: 'Aujourd’hui', tomorrow: 'Demain', slots: { morning: 'Matin · 8–12h', afternoon: 'Après-midi · 12–17h', evening: 'Soir · 17–20h' },
    note: 'Note pour la boutique (facultatif)', someoneElse: 'Quelqu’un d’autre la recevra', name: 'Son nom', phone: 'Numéro de téléphone', myPhone: 'Votre numéro de téléphone',
    place: 'Commander et payer', orderFailed: 'La commande n’a pas pu être passée', ordersEmpty: 'Aucune commande pour l’instant.',
    status: { pending_payment: 'En attente de paiement', paid: 'Payée', expired: 'Expirée', closed: 'Terminée' },
    part: { placed: 'Envoyée à la boutique', accepted: 'Acceptée', packed: 'Préparée', out: 'En livraison', delivered: 'Livrée', cancelled: 'Annulée', disputed: 'Problème signalé' },
    pay: 'Payer', payBy: (d: string) => `Payez avant ${d}, sinon la commande est annulée.`, codeSub: 'Donnez ce code au livreur seulement quand vous avez tout reçu.',
    received: 'J’ai tout reçu', cancel: 'Annuler cette partie', cancelConfirm: 'Annuler la partie de cette boutique ? Vous serez remboursé.',
    report: 'Signaler un problème', rate: 'Noter la boutique', reviewPh: 'Comment ça s’est passé ? (facultatif)', send: 'Envoyer',
    reasons: { missing: 'Il manque quelque chose', damaged: 'Quelque chose est abîmé', wrong: 'Mauvais article', not_delivered: 'Pas livré', faulty: 'Ne marche pas', other: 'Autre' },
    details: 'Dites-nous en plus', refund: (m: string, s: string) => `Remboursement ${m} : ${s}`, refundStatus: { pending: 'en cours', done: 'envoyé', failed: 'échoué, nous nous en occupons' },
    recipient: 'Destinataire', back: 'Retour', reviews: 'Avis', about: 'À propos', hours: 'Horaires', verified: 'Boutique vérifiée',
    delivered: (n: number) => `${n} livraisons`, signIn: 'Connectez-vous pour commander', choose: 'Choisir',
  },
};
export type EssT = typeof ESS_TEXT.en;
export const essText = (language: string): EssT => (language === 'fr' ? (ESS_TEXT.fr as EssT) : ESS_TEXT.en);

// ── Partner shops ───────────────────────────────────────────────────────────
export type ShopStatus = 'invited' | 'pending' | 'approved' | 'rejected' | 'suspended';
export interface Zone { city: string; district?: string; fee: number; minutes: number }
export interface MyShop {
  _id: string; name: string; slug: string; city: string; address: string; phone: string; whatsapp?: string; about?: string;
  logo?: string; photos: string[]; documents: { kind: 'registration' | 'id' | 'other'; url: string }[];
  payoutMethod?: { provider: 'mtn_momo' | 'orange_money'; number: string; name: string };
  zones: Zone[]; minOrder: number; openingHours?: string; status: ShopStatus; statusReason?: string; paused: boolean;
  rating: number; ratingCount: number; deliveredCount: number;
}
export type ShopFields = Partial<Omit<MyShop, '_id' | 'slug' | 'status' | 'statusReason' | 'rating' | 'ratingCount' | 'deliveredCount'>>;
export interface PartnerTemplate {
  _id: string; key: string; name: Lang2; icon: string;
  lines: { itemTypeKey: string; qty: number; removable: boolean; name?: Lang2 }[];
  options: { key: string; label: Lang2; values: { key: string; label: Lang2 }[] }[];
  offer: { _id: string; price: number; optionPrices: Record<string, number>; removeDiscounts: Record<string, number>; photos: string[]; available: boolean; prepHours: number } | null;
}
export interface ItemType { key: string; name: Lang2; category: Category; icon: string; size: string; electrical: boolean }
export interface MyItem {
  _id: string; itemTypeKey: string; title: string; brand?: string; description?: string; price: number;
  options: { key: string; label: string; values: { key: string; label: string; extra: number }[] }[];
  photos: string[]; stock: number; warrantyDays?: number; assembly: boolean; isActive: boolean; type: { name: Lang2; icon: string } | null;
}
export interface PartnerPart {
  orderId: string; partId: string; number: string; status: PartStatus; lines: OrderLine[]; subtotal: number; deliveryFee: number;
  commission: number; net: number; timeline: { status: string; at: string; note?: string }[]; paidAt?: string;
  delivery: { city: string; district?: string; date: string; slot: string; address?: string; note?: string };
  recipient: { name: string; phone?: string }; cancelReason?: string;
  dispute?: { reason: DisputeReason; text?: string; status: string; decision?: string; note?: string };
  rating?: number; review?: string; payout: { status: string; releaseAt?: string }; codeLocked: boolean;
}
export interface PartnerMoney {
  held: { net: number; count: number }; ready: { net: number; count: number }; paid: { net: number; count: number };
  payoutMethod?: MyShop['payoutMethod'];
  payouts: { _id: string; gross: number; commission: number; net: number; reference: string; sentAt: string; orders: number }[];
}

export const partnerApi = {
  myShop: (): Promise<{ shop: MyShop | null }> => call('GET', '/essentials/partner/shop'),
  apply: (body: ShopFields & { inviteCode?: string; submit?: boolean }): Promise<{ shop: MyShop }> => call('POST', '/essentials/partner/apply', undefined, body),
  updateShop: (body: ShopFields & { paused?: boolean }): Promise<{ shop: MyShop }> => call('PATCH', '/essentials/partner/shop', undefined, body),
  templates: async (): Promise<PartnerTemplate[]> => arr(await call('GET', '/essentials/partner/templates')),
  putKitOffer: async (templateId: string, body: { price: number; optionPrices?: Record<string, number>; removeDiscounts?: Record<string, number>; photos?: string[]; available?: boolean; prepHours?: number }): Promise<PartnerTemplate[]> =>
    arr(await call('PUT', `/essentials/partner/kit-offers/${templateId}`, undefined, body)),
  removeKitOffer: async (templateId: string): Promise<PartnerTemplate[]> => arr(await call('DELETE', `/essentials/partner/kit-offers/${templateId}`)),
  itemTypes: async (): Promise<ItemType[]> => arr(await call('GET', '/essentials/partner/item-types')),
  items: async (): Promise<MyItem[]> => arr(await call('GET', '/essentials/partner/item-offers')),
  createItem: async (body: Partial<MyItem>): Promise<MyItem[]> => arr(await call('POST', '/essentials/partner/item-offers', undefined, body)),
  updateItem: async (id: string, body: Partial<MyItem>): Promise<MyItem[]> => arr(await call('PATCH', `/essentials/partner/item-offers/${id}`, undefined, body)),
  deleteItem: async (id: string): Promise<MyItem[]> => arr(await call('DELETE', `/essentials/partner/item-offers/${id}`)),
  orders: (tab: 'new' | 'active' | 'done'): Promise<{ counts: { new: number; active: number }; orders: PartnerPart[] }> => call('GET', '/essentials/partner/orders', { tab }),
  act: (partId: string, action: 'accept' | 'decline' | 'packed' | 'out' | 'delivered', body: { reason?: string; code?: string } = {}): Promise<PartnerPart> =>
    call('POST', `/essentials/partner/parts/${partId}/${action}`, undefined, body),
  money: (): Promise<PartnerMoney> => call('GET', '/essentials/partner/money'),
  /** Photos and documents for the shop, kits and items */
  upload: async (file: File, kind: 'photo' | 'document' = 'photo'): Promise<{ url: string }> => {
    const fd = new FormData();
    fd.append('file', file);
    return unwrap(await apiClient.request({ method: 'POST', url: '/essentials/photos', data: fd, ...(kind === 'document' ? { params: { kind } } : {}) }));
  },
};

// ── Admin ───────────────────────────────────────────────────────────────────
export const essAdminApi = {
  overview: (): Promise<{ pendingShops: number; approvedShops: number; openDisputes: number; lateOrders: number; readyPayouts: number; failedRefunds: number }> => call('GET', '/essentials/admin/overview'),
  shops: async (status?: string): Promise<(MyShop & { owner: { name?: string; email?: string; phone?: string } | null; inviteCode?: string })[]> =>
    arr(await call('GET', '/essentials/admin/shops', status ? { status } : undefined)),
  shopAction: (id: string, action: 'approve' | 'reject' | 'suspend' | 'reinstate', reason?: string) => call('POST', `/essentials/admin/shops/${id}/${action}`, undefined, { reason }),
  invite: (body: { name: string; city: string; phone?: string }): Promise<{ _id: string; inviteCode: string }> => call('POST', '/essentials/admin/shops/invite', undefined, body),
  catalogue: (): Promise<{ market: any; templates: any[]; itemTypes: any[] }> => call('GET', '/essentials/admin/catalogue'),
  market: (body: { commissionPct?: number; serviceFee?: number; acceptHours?: number; holdHours?: number; cities?: string[] }) => call('PATCH', '/essentials/admin/market', undefined, body),
  orders: async (view: 'late' | 'disputed' | 'active' | 'done' | 'all'): Promise<any[]> => arr(await call('GET', '/essentials/admin/orders', { view })),
  resolve: (partId: string, body: { decision: 'refund_full' | 'refund_partial' | 'no_refund'; amount?: number; note?: string }) => call('POST', `/essentials/admin/parts/${partId}/resolve`, undefined, body),
  retryRefund: (partId: string) => call('POST', `/essentials/admin/parts/${partId}/refund-retry`, undefined, {}),
  refundDone: (partId: string) => call('POST', `/essentials/admin/parts/${partId}/refund-done`, undefined, {}),
  payouts: (): Promise<{ ready: { shopId: string; shopName: string; gross: number; commission: number; net: number; count: number; payoutMethod?: MyShop['payoutMethod'] }[]; history: any[] }> => call('GET', '/essentials/admin/payouts'),
  sendPayout: (shopId: string, reference: string) => call('POST', '/essentials/admin/payouts', undefined, { shopId, reference }),
  template: (id: string, body: { isActive?: boolean }) => call('PATCH', `/essentials/admin/templates/${id}`, undefined, body),
  itemType: (key: string | null, body: { key?: string; name?: { en: string; fr: string }; icon?: string; category?: string; isActive?: boolean }) =>
    key ? call('PATCH', `/essentials/admin/item-types/${key}`, undefined, body) : call('POST', '/essentials/admin/item-types', undefined, body),
};
