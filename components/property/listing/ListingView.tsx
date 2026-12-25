'use client';

// A listing, section by section in the same order as the app (app/property/[id].tsx).
// Only what the listing really says is shown: a missing detail hides its line.
import { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Flag, Heart, Phone, Share2, Star } from '@/components/icons';
import { toast } from 'sonner';
import { ArtIcon } from '@/components/brand/ArtIcon';
import HallBookingPanel from '@/components/halls/HallBookingPanel';
import PropertyGallery from '@/components/property/details/PropertyGallery';
import ScheduleTourModal from '@/components/property/details/ScheduleTourModal';
import SimilarProperties from '@/components/property/details/SimilarProperties';
import { ReportModal } from '@/components/property/ReportModal';
import { DatesSheet, GuestsSheet, primaryBtn, softBtn } from '@/components/reserve/StayPickers';
import { useStay } from '@/components/reserve/useStay';
import { useAuth } from '@/contexts/AuthContext';
import { useFavorites } from '@/contexts/FavoritesContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCurrency } from '@/hooks/useCurrency';
import { useAppText } from '@/lib/app-text';
import { amenityLines, capital, houseRules, placeLine, studentLines, typeName } from '@/lib/listing-details';
import { NO_DATES, ONE_GUEST, fitGuests, guestRules, isDayKey, isHotel, keyDate, maxNightsOf, minNightsOf, policyName, policyText, priceDrop, rangeText, rememberListing, stayFromQuery, stayOffer, type StayDates, type StayGuests } from '@/lib/stay-booking';
import { cn } from '@/lib/utils';
import BookingBox from './BookingBox';
import HallSections, { HallHighlights, hallSpecs } from './HallSections';
import HostSection, { hostSince, useHost } from './HostSection';
import ListingReviews, { Stars, isFavourite, useReviewSummary } from './ListingReviews';
import NearbyPlaces from './NearbyPlaces';
import StayRooms from './StayRooms';
import ThingsToKnow from './ThingsToKnow';
import { Facts, Feature, LineList, LongText, Person, Section } from './parts';

// The map library is large: loaded in the browser after the rest of the page
const MapView = dynamic(() => import('../MapView'), { ssr: false, loading: () => <div className="h-full w-full animate-pulse bg-surface-hover" /> });

const TEXT = {
  en: { share: 'Share', save: 'Save', saved: 'Saved', copied: 'Link copied', failed: 'Something went wrong. Try again.', report: 'Report this listing', beds: 'Beds', whatsapp: 'WhatsApp', yes: 'Yes', no: 'No' },
  fr: { share: 'Partager', save: 'Enregistrer', saved: 'Enregistré', copied: 'Lien copié', failed: 'Un problème est survenu. Réessayez.', report: 'Signaler cette annonce', beds: 'Lits', whatsapp: 'WhatsApp', yes: 'Oui', no: 'Non' },
};

function Trail({ items, className }: { items: { name: string; path: string }[]; className?: string }) {
  if (!items.length) return null;
  return (
    <ol className={cn('flex flex-wrap items-center gap-1.5 text-[14px] text-ink-muted', className)}>
      {items.map((x, i) => <li key={x.path} className="flex items-center gap-1.5">{i > 0 && <span aria-hidden>›</span>}<Link href={x.path} className="py-2 hover:text-ink hover:underline">{x.name}</Link></li>)}
    </ol>
  );
}

export default function ListingView({ property: p, trail = [] }: { property: any; trail?: { name: string; path: string }[] }) {
  const { t, lang, locale } = useAppText();
  const { language } = useLanguage();
  const T = TEXT[lang];
  const { formatMoney } = useCurrency();
  const { user, isAuthenticated } = useAuth() as any;
  const { isFavorite, toggleFavorite } = useFavorites();
  const router = useRouter();
  const pathname = usePathname();
  const id = String(p._id);

  const hall = p.listingType === 'event_hall' ? p.eventHall ?? null : null;
  const stay = p.listingType === 'short_term' || (isHotel(p) && p.listingType !== 'rent');
  const rent = p.listingType === 'rent' && !stay;

  // ── Dates, guests, room (also read from a search or a shared link) ──
  const [dates, setDates] = useState<StayDates>(NO_DATES);
  const [guests, setGuests] = useState<StayGuests>(ONE_GUEST);
  const [roomId, setRoomId] = useState<string | undefined>();
  const [sheet, setSheet] = useState<'dates' | 'guests' | null>(null);
  useEffect(() => rememberListing(p), [p]);
  useEffect(() => {
    const q = stayFromQuery(new URLSearchParams(window.location.search));
    setDates(q.dates); setGuests(q.guests); setRoomId(q.roomId);
  }, []);
  const { rooms, room, blockedFor } = useStay(p, roomId);
  const blocked = blockedFor(room ? String(room._id) : undefined);
  const hotel = isHotel(p);

  const summary = useReviewSummary(p);
  const host = useHost(p);
  const favourite = isFavourite(summary);

  // ── Save, share, visit, report ──
  const saved = isFavorite(id);
  const [visit, setVisit] = useState(false);
  const [report, setReport] = useState(false);
  const login = useCallback(() => router.push(`/${language}/auth/login?redirect=${encodeURIComponent(pathname)}`), [router, language, pathname]);
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: p.title, url });
      else { await navigator.clipboard.writeText(url); toast.success(T.copied); }
    } catch { /* closed by the person */ }
  };
  const save = () => toggleFavorite(id);

  // ── What the listing says ──
  const am = p.amenities && !Array.isArray(p.amenities) ? p.amenities : {};
  const st = p.shortTermAmenities ?? {};
  const place = placeLine(p);
  const type = typeName(hall ? 'event_hall' : p.type ?? p.propertyType, lang);
  const n = (v: unknown) => Number(v) || 0;
  const specs = hall ? hallSpecs(hall, t) : [
    n(st.maxGuests) && t('property_details.guest', { count: n(st.maxGuests) }), n(am.bedrooms) && t('property_details.bedroom', { count: n(am.bedrooms) }),
    n(am.beds) && t('property_details.bed', { count: n(am.beds) }), n(am.bathrooms) && t('property_details.bath', { count: n(am.bathrooms) }), !stay && n(p.area) && `${n(p.area)} m²`,
  ].filter(Boolean).join(' · ');
  const drop = hall ? null : priceDrop(p);
  const offer = stay ? stayOffer(p) : null;
  const min = minNightsOf(p);
  const rules = houseRules(p);
  const amenities = useMemo(() => amenityLines(p, t), [p, t]);
  const student = useMemo(() => (p.isStudentFriendly || p.studentDetails ? studentLines(p.studentDetails, t, formatMoney, locale) : []), [p, t, formatMoney, locale]);
  const deposit = n(p.rentTerms?.depositMonths);
  const lat = Number(p.latitude ?? p.location?.coordinates?.[1]);
  const lng = Number(p.longitude ?? p.location?.coordinates?.[0]);
  const onMap = Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0);
  const areaText = String(p.neighborhoodDescription ?? '').trim();
  const from = isDayKey(String(p.availableFrom ?? '').slice(0, 10)) ? String(p.availableFrom).slice(0, 10) : '';
  const longDate = (k: string) => keyDate(k).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
  const phone = String(p.contactPhone ?? '').replace(/[^\d+]/g, '');
  const whatsapp = String(p.contactWhatsApp ?? '').replace(/\D/g, '');

  const features = [
    favourite && <Feature key="f" art="trophy" title={t('property_details.guest_favorite')} sub={t('property_details.guest_favorite_sub')} />,
    p.studentDetails?.isStudentApproved && <Feature key="s" art="cap" title={t('property_details.student_approved')} sub={t('property_details.student_approved_sub')} />,
    summary.location >= 4.5 && <Feature key="l" art="pin" title={t('property_details.great_location')} sub={t('property_details.location_rating_sub', { rating: summary.location.toFixed(1) })} />,
    host && n(host.responseRate) >= 90 && <Feature key="r" art="chat" title={t('property_details.responsive_host', { name: host.name })} sub={t('property_details.responsive_host_sub', { rate: Math.round(n(host.responseRate)) })} />,
    stay && p.isInstantBookable && <Feature key="i" art="bolt" title={t('property_details.instant_bookable')} sub={t('property_details.instant_bookable_sub')} />,
    stay && policyName(p, lang) && <Feature key="c" art="calendar" title={policyName(p, lang)!} sub={policyText(p, t)} />,
    stay && min > 1 && <Feature key="m" art="moon" title={`${t('property_details.min_stay')} ${t('property_details.night', { count: min })}`} sub={t('property_details.min_stay_required')} />,
    rent && p.rentTerms?.leaseRequired && <Feature key="le" art="clipboard" title={t('property_details.lease_required')} sub={t('property_details.lease_required_sub')} />,
    rent && am.furnished && <Feature key="fu" art="sofa" title={t('property_details.furnished')} sub={t('property_details.furnished_sub')} />,
    rent && deposit > 0 && <Feature key="d" art="coins" title={t('property_details.deposit_required')} sub={t('property_details.deposit_months', { count: deposit })} />,
  ].filter(Boolean);

  const facts: ([string, string] | false)[] = [
    !!stay && n(p.area) > 0 && [t('property_details.total_area'), `${n(p.area)} m²`],
    n(p.yearBuilt) > 0 && [t('property_details.year_built'), String(p.yearBuilt)],
    p.floorNumber != null && p.floorNumber !== '' && [t('property_details.floor_number'), n(p.totalFloors) >= n(p.floorNumber) && n(p.totalFloors) ? t('property_details.floor_of', { current: p.floorNumber, total: p.totalFloors }) : String(p.floorNumber)],
  ];
  const box = { property: p, stay, dates, guests, room, needsRoom: hotel && rooms.length > 0, blocked, onDates: () => setSheet('dates'), onGuests: () => setSheet('guests') };
  const bookable = stay || rent;
  const action = 'flex h-11 items-center gap-2 rounded-full px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-surface-hover';

  return (
    <div className="min-h-screen bg-white text-ink">
      <main className="mx-auto max-w-[1200px] md:px-8 md:pt-[104px]">
        <div className="mb-3 hidden items-center gap-1 md:flex">
          <Trail items={trail} className="mr-auto" />
          <button type="button" onClick={() => void share()} className={action}><Share2 className="h-4 w-4" />{T.share}</button>
          <button type="button" onClick={save} aria-pressed={saved} className={action}><Heart className={cn('h-4 w-4', saved && 'fill-[#E51D53] text-[#E51D53]')} />{saved ? T.saved : T.save}</button>
        </div>
        <PropertyGallery property={p} onShare={() => void share()} onSave={save} saved={saved} />

        <div className="relative z-10 -mt-7 rounded-t-[28px] bg-white px-5 pt-7 md:mt-0 md:rounded-none md:px-0 md:pt-9">
          <div className="grid grid-cols-1 items-start gap-14 lg:grid-cols-[minmax(0,1fr)_380px]">
            <div className="min-w-0">
              {/* Title, place, figures */}
              <header className="border-b border-line pb-8 text-center">
                <h1 className="text-[26px] font-bold leading-[1.2] tracking-[-0.025em] text-ink md:text-[32px]">{capital(p.title)}</h1>
                <p className="mt-2 text-[16px] text-ink">{place ? t('property_details.type_in_place', { type, place }) : type}</p>
                {specs && <p className="mt-1 text-[15px] text-ink-muted">{specs}</p>}
                {n(p.starRating) > 0 && <p className="mt-1 text-[15px] text-ink-muted">{t('property_details.star_hotel', { count: n(p.starRating) })}</p>}
                {summary.count > 0 ? (
                  <a href="#reviews" className="mx-auto mt-6 flex max-w-[460px] items-center justify-center divide-x divide-line-strong">
                    <span className="flex flex-1 flex-col items-center gap-1"><b className="text-[18px]">{summary.average.toLocaleString(locale, { maximumFractionDigits: 2 })}</b><Stars value={summary.average} size={11} /></span>
                    {favourite && <span className="flex flex-1 items-center justify-center gap-2 px-3"><ArtIcon name="laurel" size={34} /><b className="text-[14px] leading-tight">{t('property_details.guest_favorite')}</b></span>}
                    <span className="flex flex-1 flex-col items-center"><b className="text-[18px]">{summary.count}</b><span className="text-[12px] text-ink-muted underline underline-offset-2">{t('property_details.reviews_word', { count: summary.count })}</span></span>
                  </a>
                ) : (
                  <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-surface-alt px-4 py-2 text-[14px] font-semibold"><Star className="h-4 w-4 fill-[#FFC107] text-[#FFC107]" />{t('property_details.new_badge')}</p>
                )}
              </header>

              {(drop || offer) && (
                <div className="space-y-3 border-b border-line py-6">
                  {drop && <div className="flex items-center gap-4 rounded-[20px] bg-surface-alt px-5 py-4"><ArtIcon name="tag" size={40} /><p className="text-[15px]"><b className="block text-[16px]">{t('property_details.price_drop')}</b><span className="text-ink-muted line-through">{formatMoney(drop.was)}</span> <b>{formatMoney(n(p.price))}</b> · {t('property_details.save_percent', { percent: drop.percent })}</p></div>}
                  {offer && <div className="flex items-center gap-4 rounded-[20px] bg-surface-alt px-5 py-4"><ArtIcon name="tag" size={40} /><p className="text-[15px] font-semibold">{t('property_details.stay_offer', offer)}</p></div>}
                </div>
              )}

              {host && (
                <a href="#host" className="flex items-center gap-4 border-b border-line py-6">
                  <Person name={host.name} photo={host.photo} size={56} verified={host.verified} />
                  <span><b className="block text-[17px] font-semibold">{t('property_details.hosted_by', { name: host.name || t('property_details.host_fallback') })}</b><span className="text-[14px] text-ink-muted">{[host.superhost && 'Superhost', hostSince(host, t)].filter(Boolean).join(' · ')}</span></span>
                </a>
              )}

              {(features.length > 0 || hall) && <Section><div className="space-y-6">{features}{hall && <HallHighlights hall={hall} />}</div></Section>}
              {String(p.description ?? '').trim() && <Section title={t('property_details.about_this_space')}><LongText text={String(p.description).trim()} title={t('property_details.about_this_space')} more={t('property_details.show_more')} /></Section>}
              {!hall && facts.some(Boolean) && <Section title={t('property_details.property_details_title')}><Facts items={facts} /></Section>}
              {student.length > 0 && <Section art="cap" title={t('property_details.student_living_highlights')}><LineList lines={student} first={12} title="" more="" /></Section>}
              {!hall && amenities.length > 0 && <Section title={t('property_details.what_this_place_offers')}><LineList lines={amenities} title={t('property_details.what_this_place_offers')} more={t('property_details.show_all_amenities', { count: amenities.length })} /></Section>}
              {hall && <HallSections hall={hall} />}

              {stay && (
                <Section title={t('property_details.stay_details')}>
                  <Facts items={[
                    [t('property_details.check_in_time'), rules.checkInEnd ? `${rules.checkIn} – ${rules.checkInEnd}` : rules.checkIn], [t('property_details.check_out_time'), rules.checkOut],
                    n(p.guestsIncluded) > 0 && n(p.extraGuestFee) > 0 && [t('property_details.extra_guests'), t('property_details.extra_guest_rule', { price: formatMoney(n(p.extraGuestFee)), count: n(p.guestsIncluded) })],
                    [t('property_details.min_stay'), t('property_details.night', { count: min })], n(p.maxNights) > 0 && [t('property_details.max_stay'), t('property_details.night', { count: maxNightsOf(p) })],
                    n(st.maxGuests) > 0 && [t('property_details.max_guests'), String(st.maxGuests)], n(p.cleaningFee) > 0 && [t('property_details.cleaning_fee'), formatMoney(n(p.cleaningFee))],
                  ]} />
                </Section>
              )}
              {rent && (n(p.rentTerms?.minLeaseDuration) > 0 || deposit > 0 || n(p.depositAmount) > 0 || from || n(p.maintenanceFee) > 0 || am.furnished != null) && (
                <Section title={t('property_details.lease_terms')}>
                  <Facts items={[
                    n(p.rentTerms?.minLeaseDuration) > 0 && [t('property_details.min_lease'), `${p.rentTerms.minLeaseDuration} ${t('property_details.months')}`],
                    n(p.depositAmount) > 0 ? [t('property_details.deposit'), formatMoney(n(p.depositAmount))] : deposit > 0 && [t('property_details.deposit'), `${deposit} ${t('property_details.months_deposit')}`],
                    !!from && [t('property_details.available_from_label'), longDate(from)], n(p.maintenanceFee) > 0 && [t('property_details.maintenance_fee'), formatMoney(n(p.maintenanceFee))],
                    am.furnished != null && [t('property_details.furnished_label'), am.furnished ? T.yes : T.no],
                  ]} />
                </Section>
              )}
              {rent && (
                <Section>
                  <div className="flex items-center gap-4"><ArtIcon name="calendar" size={52} /><div><h2 className="text-[22px] font-bold tracking-[-0.02em]">{t('viewings.section_title')}</h2><p className="mt-1 text-[15px] text-ink-muted">{t('viewings.section_sub_rent')}</p></div></div>
                  <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                    <button type="button" onClick={() => (isAuthenticated ? setVisit(true) : login())} className={`${primaryBtn} sm:!w-auto`}>{t('viewings.book_cta_short')}</button>
                    {whatsapp && <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className={`${softBtn} !bg-[#25D366] !text-white sm:!w-auto`}>{T.whatsapp}</a>}
                    {phone && <a href={`tel:${phone}`} className={`${softBtn} sm:!w-auto`}><Phone className="h-4 w-4" />{t('property_details.call')}</a>}
                  </div>
                </Section>
              )}
              {stay && rooms.length > 0 && <StayRooms rooms={rooms} property={p} dates={dates} blockedFor={blockedFor} selectedId={roomId} onDates={() => setSheet('dates')} onChoose={(r) => { setRoomId(String(r._id)); if (!dates.end) setSheet('dates'); }} />}
            </div>

            {bookable && <aside className="sticky top-[104px] hidden lg:block"><BookingBox {...box} /></aside>}
            {hall && <aside className="hidden lg:block"><HallBookingPanel property={p} /></aside>}
          </div>

          {!hall && <ListingReviews propertyId={id} summary={summary} />}

          <Section title={rent ? t('property_details.neighbourhood') : t('property_details.where_youll_be')}>
            {onMap && <div className="h-[280px] overflow-hidden rounded-[28px] bg-surface-hover md:h-[440px]"><MapView simple selectedLocation={{ lng, lat }} /></div>}
            <p className="mt-5 text-[17px] font-semibold">{[place, t('property_details.country_cm')].filter(Boolean).join(', ')}</p>
            {areaText && <div className="mt-2"><LongText text={areaText} title={place} more={t('property_details.show_more')} /></div>}
            <NearbyPlaces propertyId={id} />
          </Section>

          {host && <HostSection host={host} property={p} />}

          {stay && (
            <button type="button" onClick={() => setSheet('dates')} className="flex w-full items-center justify-between gap-4 border-b border-line py-7 text-left">
              <span><b className="block text-[20px] font-bold tracking-[-0.02em]">{t('property_details.availability_section')}</b><span className="mt-1 block text-[15px] text-ink-muted">{dates.end ? rangeText(dates, locale) : t('property_details.add_dates_hint')}</span></span>
              <ArtIcon name="calendar" size={44} />
            </button>
          )}
          {stay && <ThingsToKnow property={p} />}

          <button type="button" onClick={() => (isAuthenticated ? setReport(true) : login())} className="mx-auto my-7 flex items-center gap-2 text-[15px] font-semibold text-ink-muted underline underline-offset-4 hover:text-ink"><Flag className="h-4 w-4" />{T.report}</button>
          <Trail items={trail} className="mb-7 justify-center md:hidden" />
          <div className="border-t border-line py-10"><SimilarProperties propertyId={id} city={p.city} type={p.type} listingType={p.listingType} /></div>
          <div className="h-24 lg:hidden" />
        </div>
      </main>

      {bookable && <BookingBox {...box} bar />}
      {hall && <div className="fixed inset-x-0 bottom-0 z-40 lg:hidden"><HallBookingPanel property={p} mobileOnly /></div>}

      {stay && (
        <>
          <DatesSheet open={sheet === 'dates'} onClose={() => setSheet(null)} property={p} blocked={blocked} value={dates} onSave={setDates} />
          <GuestsSheet open={sheet === 'guests'} onClose={() => setSheet(null)} value={fitGuests(guests, guestRules(p, room))} onSave={setGuests} rules={guestRules(p, room)} />
        </>
      )}
      {rent && <ScheduleTourModal open={visit} onOpenChange={setVisit} propertyId={id} propertyTitle={p.title} propertyAddress={place} agentId={host?.id} agentName={host?.name} />}
      <ReportModal propertyId={id} open={report} onClose={() => setReport(false)} />
    </div>
  );
}
