// What a listing says about itself, read the same way as the app (constants/amenities.ts,
// constants/house-rules.ts, components/listing/HallSteps.tsx).
import {
  Accessibility, AirVent, Armchair, Baby, Banknote, BatteryCharging, BedDouble, BellRing, Bus, Cake,
  Camera, Cctv, Check, Church, Cigarette, CigaretteOff, Clock, CloudFog, Coffee, Cross,
  DoorOpen, Droplets, Dumbbell, Ellipsis, Fence, FireExtinguisher, Flame, Flower2, Fuel, GlassWater,
  GraduationCap, Hand, HeartHandshake, IdCard, KeyRound, Lamp, Laptop, LockKeyhole, Mic2, Moon,
  MoonStar, Music, PartyPopper, PawPrint, Pill, Plane, Power, Presentation, Projector, ShieldCheck,
  Shirt, ShoppingBasket, Sofa, Sparkles, Speaker, SprayCan, SquareParking, Sun, Thermometer, Toilet,
  Trash2, TriangleAlert, Tv, UserPlus, Users, Utensils, UtensilsCrossed, VolumeX, WashingMachine, Waves,
  Wifi, Wrench, Zap, type AppIcon,
} from '@/components/icons';
import type { AppText } from '@/lib/app-text';

export interface Line { icon: AppIcon; text: string; sub?: string; off?: boolean }

// ── Amenities ────────────────────────────────────────────────────────────────

const ICONS: Record<string, AppIcon> = {
  wifi: Wifi, ac: AirVent, heating: Thermometer, tv: Tv, kitchen: UtensilsCrossed, kitchenette: UtensilsCrossed, washer: WashingMachine, dryer: WashingMachine,
  workspace: Laptop, furnished: Sofa, breakfast: Coffee, pool: Waves, gym: Dumbbell, garden: Flower2, balcony: Fence, elevator: DoorOpen, parking: SquareParking,
  generator: Zap, water_tank: Droplets, solar: Sun, security_guard: ShieldCheck, smoke_detector: CloudFog, fire_extinguisher: FireExtinguisher, first_aid: Cross,
  cameras: Cctv, self_checkin: KeyRound, wheelchair: Accessibility, airport_transfer: Plane, concierge: BellRing, housekeeping: SprayCan, minibar: GlassWater, safe: LockKeyhole,
};
/** Field names and wizard ids that don't read like their amenity */
const ALIAS: Record<string, string> = {
  internet: 'wifi', airconditioning: 'ac', watertank: 'water_tank', solarbackup: 'solar', security: 'security_guard', guard: 'security_guard',
  smokedetector: 'smoke_detector', smoke: 'smoke_detector', fireextinguisher: 'fire_extinguisher', fireext: 'fire_extinguisher', firstaidkit: 'first_aid', firstaid: 'first_aid',
  securitycameras: 'cameras', cctv: 'cameras', selfcheckin: 'self_checkin', wheelchairaccessible: 'wheelchair', wheelchairaccess: 'wheelchair',
  airporttransfer: 'airport_transfer', conciergeservice: 'concierge', dailyhousekeeping: 'housekeeping', desk: 'workspace',
};
const NOT_AMENITIES = new Set(['petsallowed', 'smokingallowed', 'partiesallowed', 'pets', 'bedrooms', 'bathrooms', 'beds', 'maxguests', 'checkintime', 'checkouttime', 'parkingspaces']);

export function amenityLines(p: any, t: AppText): Line[] {
  const out: Line[] = [];
  const seen = new Set<string>();
  const add = (field: string) => {
    const word = field.replace(/^has(?=[A-Z])/, '').replace(/[^A-Za-z]/g, '').toLowerCase();
    if (!word || NOT_AMENITIES.has(word)) return;
    const key = ALIAS[word] ?? word;
    if (seen.has(key)) return;
    seen.add(key);
    // A field newer than this page: keep it readable rather than hide it
    const text = ICONS[key] ? t(`amenities.${key}`) : field.replace(/^has(?=[A-Z])/, '').replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').trim().replace(/^./, (c) => c.toUpperCase());
    out.push({ icon: ICONS[key] ?? Check, text });
  };
  const from = (o: any) => {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return;
    for (const [k, v] of Object.entries(o)) if (v === true) add(k);
    if (Number(o.parkingSpaces) > 0) add('hasParking');
  };
  if (Array.isArray(p?.amenities)) p.amenities.forEach((a: any) => add(typeof a === 'string' ? a : String(a?.label ?? '')));
  else from(p?.amenities);
  from(p?.shortTermAmenities);
  return out;
}

// ── House rules, safety, before leaving ──────────────────────────────────────

const time = (v: unknown): string | null => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : null);
const METHOD_ICONS: Record<string, AppIcon> = { host_greets: Hand, staff: BellRing, lockbox: KeyRound, smart_lock: LockKeyhole, keypad: LockKeyhole };

export function houseRules(p: any) {
  const st = p?.shortTermAmenities ?? {};
  const hr = p?.houseRules ?? {};
  return {
    pets: st.petsAllowed === true, smoking: st.smokingAllowed === true, parties: st.partiesAllowed === true,
    checkIn: time(st.checkInTime) ?? '14:00', checkOut: time(st.checkOutTime) ?? '11:00', checkInEnd: time(hr.checkInEndTime),
    children: hr.childrenAllowed !== false, infants: hr.infantsAllowed !== false, visitors: hr.visitorsAllowed === true, photos: hr.commercialPhotographyAllowed === true,
    quietFrom: time(hr.quietHoursStart), quietTo: time(hr.quietHoursEnd),
    method: METHOD_ICONS[hr.checkInMethod] ? String(hr.checkInMethod) : st.selfCheckIn ? 'lockbox' : 'host_greets',
    idRequired: hr.idRequiredAtCheckIn === true, deposit: Math.max(0, Number(hr.securityDeposit) || 0),
    tasks: Array.isArray(hr.checkoutTasks) ? (hr.checkoutTasks as string[]) : [],
    extra: typeof hr.additionalRules === 'string' ? hr.additionalRules.trim() : '',
    maxGuests: Number(st.maxGuests) || 0,
  };
}

export function ruleLines(p: any, t: AppText, money: (n: number) => string): Line[] {
  const r = houseRules(p);
  const L = (icon: AppIcon, key: string, vars?: Record<string, string | number>): Line => ({ icon, text: t(`house_rules.line_${key}`, vars) });
  return [
    r.checkInEnd ? L(Clock, 'checkin_window', { from: r.checkIn, to: r.checkInEnd }) : L(Clock, 'checkin_after', { time: r.checkIn }),
    L(Clock, 'checkout', { time: r.checkOut }),
    L(METHOD_ICONS[r.method], `method_${r.method}`),
    ...(r.maxGuests ? [L(Users, 'max_guests', { count: r.maxGuests })] : []),
    ...(r.idRequired ? [L(IdCard, 'id')] : []),
    ...(r.deposit ? [L(Banknote, 'deposit', { amount: money(r.deposit) })] : []),
    ...(r.quietFrom && r.quietTo ? [L(VolumeX, 'quiet', { from: r.quietFrom, to: r.quietTo })] : []),
    L(PawPrint, r.pets ? 'pets_yes' : 'pets_no'),
    L(PartyPopper, r.parties ? 'parties_yes' : 'parties_no'),
    L(r.smoking ? Cigarette : CigaretteOff, r.smoking ? 'smoking_yes' : 'smoking_no'),
    ...(!r.children ? [L(Baby, 'children_no')] : !r.infants ? [L(Baby, 'infants_no')] : []),
    L(UserPlus, r.visitors ? 'visitors_yes' : 'visitors_no'),
    ...(r.photos ? [L(Camera, 'photo_yes')] : []),
  ];
}

const TASKS: [string, string, AppIcon][] = [
  ['gather_towels', 'towels', Shirt], ['strip_beds', 'beds', BedDouble], ['take_out_trash', 'trash', Trash2], ['turn_things_off', 'off', Power],
  ['wash_dishes', 'dishes', Utensils], ['lock_up', 'lock', LockKeyhole], ['return_keys', 'keys', KeyRound],
];
export const taskLines = (p: any, t: AppText): Line[] => {
  const mine = houseRules(p).tasks;
  return TASKS.filter(([id]) => mine.includes(id)).map(([, key, icon]) => ({ icon, text: t(`house_rules.task_${key}`) }));
};

export function safetyLines(p: any, t: AppText): Line[] {
  const st = p?.shortTermAmenities ?? {};
  const L = (icon: AppIcon, key: string): Line => ({ icon, text: t(`house_rules.safety_${key}`) });
  return [
    ...(st.hasSecurityCameras ? [L(Cctv, 'cameras')] : []),
    st.hasSmokeDetector ? L(CloudFog, 'smoke_yes') : L(TriangleAlert, 'smoke_no'),
    ...(st.hasFireExtinguisher ? [L(FireExtinguisher, 'fire')] : []),
    ...(st.hasFirstAidKit ? [L(Cross, 'first_aid')] : []),
    ...(p?.amenities?.hasSecurity ? [L(ShieldCheck, 'guard')] : []),
  ];
}

// ── Student homes ────────────────────────────────────────────────────────────

export const distanceText = (m: number, locale: string) =>
  (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toLocaleString(locale, { maximumFractionDigits: 1 })} km`);

export function studentLines(d: any, t: AppText, money: (n: number) => string, locale: string): Line[] {
  if (!d) return [];
  const out: Line[] = [];
  const m = Number(d.campusProximityMeters);
  if (d.nearestCampus) {
    out.push({
      icon: GraduationCap, text: String(d.nearestCampus),
      sub: d.campusProximityMeters != null && Number.isFinite(m) ? t('campus.distance', { distance: distanceText(m, locale), walk: d.walkingMinutes ?? Math.max(1, Math.round((m * 1.3) / 80)) }) : undefined,
    });
  }
  const each = Number(d.pricePerPersonMonthly) || 0;
  if (each > 0 || d.totalBeds) {
    out.push({ icon: BedDouble, text: each > 0 ? `${money(each)} ${t('campus.per_person')}` : t('student_form.beds'), sub: d.totalBeds ? t('campus.beds_free', { free: d.availableBeds ?? 0, total: d.totalBeds }) : undefined });
  }
  if (d.waterSource) out.push({ icon: Droplets, text: t('student_form.water'), sub: t(`student_form.water_${d.waterSource}`) });
  if (d.electricityBackup) out.push({ icon: BatteryCharging, text: t('student_form.power'), sub: t(`student_form.power_${d.electricityBackup}`) });
  if (d.furnishingStatus) out.push({ icon: Armchair, text: t('student_form.furnishing'), sub: t(`student_form.furnish_${d.furnishingStatus}`) });
  if (d.genderRestriction) out.push({ icon: Users, text: t('student_form.who'), sub: t(`student_form.gender_${d.genderRestriction}`) });
  out.push({ icon: Moon, text: t('student_form.curfew'), sub: d.curfewTime ? t('campus.curfew', { time: d.curfewTime }) : t('student_form.curfew_none') });
  const rules = [
    d.visitorsAllowed === true && t('student_form.visitors'), d.visitorsAllowed === false && t('property_details.no_visitors'),
    d.cookingAllowed && t('student_form.cooking'), d.hasGatedCompound && t('student_form.gated'),
  ].filter(Boolean);
  if (rules.length) out.push({ icon: ShieldCheck, text: rules.join(' · ') });
  return out;
}

// ── Event halls ──────────────────────────────────────────────────────────────

export const HALL_EVENT_ICONS: Record<string, AppIcon> = {
  wedding: HeartHandshake, dowry: Sparkles, birthday: Cake, baptism: Church, meeting: Presentation, wake: Flame, concert: Mic2, party: PartyPopper, other: Ellipsis,
};
export const HALL_EQUIPMENT_ICONS: Record<string, AppIcon> = {
  sound: Speaker, lighting: Lamp, ac: AirVent, generator: Zap, kitchen: UtensilsCrossed, stage: Mic2, toilets: Toilet, security: ShieldCheck, cleaning: SprayCan,
  decoration: Sparkles, projector: Projector, wifi: Wifi, dressing_room: Shirt, parking: SquareParking,
};
export const HALL_RULE_ICONS = { music: Music, alcohol: GlassWater, catering: Utensils, end: Clock, setup: Wrench, notice: Clock };

// ── What's nearby ────────────────────────────────────────────────────────────

export const PLACE_ICONS: Record<string, AppIcon> = {
  church: Church, mosque: MoonStar, hospital: Cross, pharmacy: Pill, restaurant: Utensils, school: GraduationCap, market: ShoppingBasket, bank: Banknote, transport: Bus, fuel: Fuel,
};

// ── Names ────────────────────────────────────────────────────────────────────

const TYPES: Record<string, [string, string]> = {
  apartment: ['Apartment', 'Appartement'], house: ['House', 'Maison'], villa: ['Villa', 'Villa'], studio: ['Studio', 'Studio'], room: ['Room', 'Chambre'], duplex: ['Duplex', 'Duplex'],
  bungalow: ['Bungalow', 'Bungalow'], penthouse: ['Penthouse', 'Penthouse'], hotel: ['Hotel', 'Hôtel'], guesthouse: ['Guesthouse', 'Maison d’hôtes'], hostel: ['Hostel', 'Auberge'],
  motel: ['Motel', 'Motel'], resort: ['Resort', 'Complexe'], serviced_apartment: ['Serviced apartment', 'Appartement avec services'], vacation_rental: ['Holiday home', 'Location de vacances'],
  event_hall: ['Event hall', 'Salle de fête'], commercial: ['Commercial space', 'Local commercial'], office: ['Office', 'Bureau'], shop: ['Shop', 'Boutique'], land: ['Land', 'Terrain'], warehouse: ['Warehouse', 'Entrepôt'],
};
export const typeName = (type: unknown, lang: string) => {
  const k = String(type ?? '').toLowerCase();
  return TYPES[k]?.[lang === 'fr' ? 1 : 0] ?? k.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
};
/** "yaoundé" → "Yaoundé" (cities are sometimes saved in small letters) */
export const capital = (s: unknown) => String(s ?? '').trim().replace(/^\p{Ll}/u, (c) => c.toUpperCase());
export const placeLine = (p: any) => [capital(p?.neighborhood), capital(p?.city)].filter((x, i, a) => x && a.indexOf(x) === i).join(', ');
