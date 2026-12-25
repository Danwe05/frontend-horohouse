'use client';

// The guest's tools on a booking, as in the app: the check-in guide, asking the host to move
// the dates, and reporting a problem with the stay.
import { Loader } from '@/components/brand/Loader';
import React, { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import type { DateRange } from 'react-day-picker';
import { type AppIcon, AlertTriangle, BookOpen, CalendarRange, ChevronRight, Clock, Compass, ImagePlus, Key, MapPin, Phone, SquareParking, Wifi, X } from '@/components/icons';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Calendar } from '@/components/ui/calendar';
import CheckoutModal from '@/components/payment/CheckoutModal';
import { useCurrency } from '@/hooks/useCurrency';
import {
  ISSUE_CATEGORIES, errorMessage, stayApi,
  type BookingGuide, type BookingIssueState, type DateChange, type DateChangeQuote, type IssueCategory,
} from '@/lib/stay';
import { cn } from '@/lib/utils';

const METHODS: Record<string, { en: string; fr: string }> = {
  host_greets: { en: 'Your host meets you', fr: 'Votre hôte vous accueille' },
  staff: { en: 'Reception or caretaker', fr: 'Réception ou gardien' },
  lockbox: { en: 'Lockbox', fr: 'Boîte à clés' },
  smart_lock: { en: 'Smart lock', fr: 'Serrure connectée' },
  keypad: { en: 'Keypad', fr: 'Digicode' },
};

const EN = {
  guide: 'Check-in guide', guideSub: 'Address, how to get in, Wi-Fi and house manual',
  guideErr: 'Could not load the guide', tooEarly: (d: string) => `Your guide opens on ${d}.`,
  notConfirmed: 'The guide opens once your booking is paid and confirmed.', ended: 'This stay is over.',
  noGuide: 'The host hasn’t written a check-in guide yet. Ask them in the chat.',
  checkinFrom: (t: string) => `Check-in from ${t}`, checkoutBy: (t: string) => `Checkout before ${t}`,
  address: 'Address', maps: 'Open in Google Maps', directions: 'Directions', gettingIn: 'Getting in', parking: 'Parking',
  wifi: 'Wi-Fi', network: (n: string) => `Network: ${n}`, password: (p: string) => `Password: ${p}`, manual: 'House manual',
  photos: 'Photos', emergency: 'Emergency contact',

  change: 'Change dates', changeSub: 'Ask your host to move this stay', current: (a: string, b: string) => `Current dates: ${a} to ${b}`,
  pickIn: 'Pick your new check-in date', pickOut: 'Now pick your new check-out date', nights: 'Nights',
  oldTotal: 'Current total', newTotal: 'New total',
  effPay: (a: string) => `You’ll pay ${a} more once your host accepts.`, effRefund: (a: string) => `You’ll get ${a} back once your host accepts.`,
  effNoRefund: 'This stay costs less, but this listing’s cancellation policy gives no money back this close to check-in.',
  effNone: 'No change to what you’ve paid.', effPartial: (a: string) => `The stay is ${a} cheaper; the cancellation policy decides how much of that comes back.`,
  note: 'Message to your host (optional)', notePh: 'Why are you changing your dates?', send: 'Ask your host',
  sent: 'Request sent. Your host has 48 hours to answer; your booking stays as it is until then.',
  sendFailed: 'Your request was not sent', changeTitle: 'Date change',
  stPay: (a: string) => `Your host accepted. Pay ${a} to confirm the new dates.`, stApplying: 'We’re updating your booking.',
  stWaiting: 'Waiting for your host. Your booking stays as it is until they answer.',
  stDeclined: 'Your host declined the new dates.', stExpired: 'Your request expired without an answer.',
  newDates: (a: string, b: string) => `New dates: ${a} to ${b}`,
  pay: 'Pay the difference', withdraw: 'Withdraw request', withdrawFailed: 'The request could not be withdrawn', payLabel: 'New dates: price difference',

  report: 'Report a problem', reportSub: 'Something wrong with your stay? Tell us.',
  reportIntro: 'Tell us what went wrong. If your host hasn’t been paid yet, we keep their payout on hold while we review it. It’s usually best to message your host first, as they may be able to fix it quickly.',
  what: 'What’s the problem?', safety: 'If you’re in danger right now, call the local emergency services first.',
  cats: {
    could_not_check_in: 'I couldn’t check in', not_as_described: 'Not as described in the listing', cleanliness: 'Not clean',
    safety: 'Safety concern', missing_amenities: 'Something promised is missing or broken', host_unresponsive: 'My host isn’t responding', other: 'Something else',
  } as Record<IssueCategory, string>,
  details: 'Details', detailsPh: 'What happened, and when? Did you talk to your host?', detailsMin: (n: number) => `Please write at least ${n} characters.`,
  photosOpt: 'Photos (optional)', addPhoto: 'Add a photo', removePhoto: 'Remove photo', photoFailed: 'The photo could not be added',
  sendReport: 'Send report', reportSent: 'We got your report. Our team will review it and let you know.', reportFailed: 'Your report was not sent',
  yourReport: 'Your report', stOpen: 'We’re reviewing this and will let you know.',
  stRefunded: (a: string) => `We refunded ${a}.`, stNoRefund: 'We reviewed this and no refund was given.',
  hostSide: 'Host’s side', close: 'Close', cancel: 'Cancel',
};
const FR: typeof EN = {
  guide: 'Guide d’arrivée', guideSub: 'Adresse, accès, Wi-Fi et règlement du logement',
  guideErr: 'Impossible de charger le guide', tooEarly: (d) => `Votre guide sera disponible le ${d}.`,
  notConfirmed: 'Le guide est disponible une fois la réservation payée et confirmée.', ended: 'Ce séjour est terminé.',
  noGuide: 'L’hôte n’a pas encore rédigé de guide d’arrivée. Demandez-lui dans la messagerie.',
  checkinFrom: (t) => `Arrivée à partir de ${t}`, checkoutBy: (t) => `Départ avant ${t}`,
  address: 'Adresse', maps: 'Ouvrir dans Google Maps', directions: 'Itinéraire', gettingIn: 'Accès au logement', parking: 'Stationnement',
  wifi: 'Wi-Fi', network: (n) => `Réseau : ${n}`, password: (p) => `Mot de passe : ${p}`, manual: 'Règlement du logement',
  photos: 'Photos', emergency: 'Contact d’urgence',

  change: 'Modifier les dates', changeSub: 'Demandez à votre hôte de déplacer ce séjour', current: (a, b) => `Dates actuelles : du ${a} au ${b}`,
  pickIn: 'Choisissez votre nouvelle date d’arrivée', pickOut: 'Choisissez maintenant votre nouvelle date de départ', nights: 'Nuits',
  oldTotal: 'Total actuel', newTotal: 'Nouveau total',
  effPay: (a) => `Vous paierez ${a} de plus une fois la demande acceptée.`, effRefund: (a) => `${a} vous sera remboursé une fois la demande acceptée.`,
  effNoRefund: 'Ce séjour coûte moins cher, mais la politique d’annulation de cette annonce ne prévoit aucun remboursement si près de l’arrivée.',
  effNone: 'Aucun changement sur ce que vous avez payé.', effPartial: (a) => `Le séjour coûte ${a} de moins ; la politique d’annulation détermine la part remboursée.`,
  note: 'Message à votre hôte (facultatif)', notePh: 'Pourquoi modifiez-vous vos dates ?', send: 'Demander à votre hôte',
  sent: 'Demande envoyée. Votre hôte a 48 heures pour répondre ; votre réservation reste inchangée d’ici là.',
  sendFailed: 'Votre demande n’a pas été envoyée', changeTitle: 'Modification des dates',
  stPay: (a) => `Votre hôte a accepté. Payez ${a} pour confirmer les nouvelles dates.`, stApplying: 'Nous mettons à jour votre réservation.',
  stWaiting: 'En attente de votre hôte. Votre réservation reste inchangée jusqu’à sa réponse.',
  stDeclined: 'Votre hôte a refusé les nouvelles dates.', stExpired: 'Votre demande a expiré sans réponse.',
  newDates: (a, b) => `Nouvelles dates : du ${a} au ${b}`,
  pay: 'Payer la différence', withdraw: 'Retirer la demande', withdrawFailed: 'La demande n’a pas pu être retirée', payLabel: 'Nouvelles dates : différence de prix',

  report: 'Signaler un problème', reportSub: 'Un souci avec votre séjour ? Dites-le-nous.',
  reportIntro: 'Dites-nous ce qui ne va pas. Si votre hôte n’a pas encore été payé, nous gardons son paiement en attente pendant notre examen. Le mieux est souvent d’écrire d’abord à votre hôte, qui pourra peut-être régler cela rapidement.',
  what: 'Quel est le problème ?', safety: 'Si vous êtes en danger maintenant, appelez d’abord les services d’urgence locaux.',
  cats: {
    could_not_check_in: 'Je n’ai pas pu entrer dans le logement', not_as_described: 'Différent de l’annonce', cleanliness: 'Pas propre',
    safety: 'Problème de sécurité', missing_amenities: 'Un élément promis manque ou ne fonctionne pas', host_unresponsive: 'Mon hôte ne répond pas', other: 'Autre chose',
  },
  details: 'Détails', detailsPh: 'Que s’est-il passé, et quand ? Avez-vous parlé à votre hôte ?', detailsMin: (n) => `Veuillez écrire au moins ${n} caractères.`,
  photosOpt: 'Photos (facultatif)', addPhoto: 'Ajouter une photo', removePhoto: 'Retirer la photo', photoFailed: 'La photo n’a pas pu être ajoutée',
  sendReport: 'Envoyer le signalement', reportSent: 'Signalement bien reçu. Notre équipe va l’examiner et vous tiendra informé.', reportFailed: 'Votre signalement n’a pas été envoyé',
  yourReport: 'Votre signalement', stOpen: 'Nous examinons ce signalement et vous tiendrons informé.',
  stRefunded: (a) => `Nous avons remboursé ${a}.`, stNoRefund: 'Après examen, aucun remboursement n’a été accordé.',
  hostSide: 'Version de l’hôte', close: 'Fermer', cancel: 'Annuler',
};

const DETAILS_MIN = 20;
const day = (d: string | Date, locale: string) =>
  new Date(d).toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function Row({ icon: Icon, title, sub, onClick }: { icon: AppIcon; title: string; sub: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="w-full flex items-center gap-4 py-4 text-left group">
      <Icon className="w-6 h-6 stroke-[1.5] text-ink shrink-0" />
      <span className="flex-1 min-w-0">
        <span className="block text-[16px] font-medium text-ink group-hover:underline">{title}</span>
        <span className="block text-[14px] text-ink-muted">{sub}</span>
      </span>
      <ChevronRight className="w-5 h-5 text-ink-muted" />
    </button>
  );
}

export default function GuestStayTools({ booking, locale, onChanged }: { booking: any; locale: string; onChanged?: () => void }) {
  const T = locale === 'fr' ? FR : EN;
  const { formatMoney } = useCurrency();
  const bookingId = String(booking._id);

  const [guideOpen, setGuideOpen] = useState(false);
  const [guide, setGuide] = useState<BookingGuide | null>(null);
  const [guideErr, setGuideErr] = useState(false);

  const [change, setChange] = useState<{ change: DateChange | null; canRequest: boolean } | null>(null);
  const [changeOpen, setChangeOpen] = useState(false);
  const [range, setRange] = useState<DateRange | undefined>();
  const [quote, setQuote] = useState<DateChangeQuote | null>(null);
  const [quoteErr, setQuoteErr] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [payOpen, setPayOpen] = useState(false);

  const [issue, setIssue] = useState<BookingIssueState | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [category, setCategory] = useState<IssueCategory | null>(null);
  const [details, setDetails] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(() => {
    stayApi.dateChange(bookingId).then(setChange).catch(() => setChange(null));
    stayApi.issue(bookingId).then(setIssue).catch(() => setIssue(null));
  }, [bookingId]);
  useEffect(() => { load(); }, [load]);

  const openGuide = () => {
    setGuideOpen(true);
    if (guide) return;
    setGuideErr(false);
    stayApi.guide(bookingId).then(setGuide).catch(() => setGuideErr(true));
  };

  // New dates → the server's price for them
  useEffect(() => {
    setQuote(null);
    setQuoteErr(null);
    if (!changeOpen || !range?.from || !range?.to) return;
    let alive = true;
    stayApi.previewChange({ bookingId, checkIn: format(range.from, 'yyyy-MM-dd'), checkOut: format(range.to, 'yyyy-MM-dd') })
      .then((q) => { if (alive) setQuote(q); })
      .catch((e) => { if (alive) setQuoteErr(errorMessage(e, T.sendFailed)); });
    return () => { alive = false; };
  }, [range, changeOpen, bookingId, T.sendFailed]);

  const effect = (q: DateChangeQuote) => {
    if (q.amountDue > 0) return T.effPay(formatMoney(q.amountDue));
    if (q.difference < 0) {
      if (q.refundAmount <= 0) return T.effNoRefund;
      if (q.refundAmount < -q.difference) return T.effPartial(formatMoney(-q.difference));
      return T.effRefund(formatMoney(q.refundAmount));
    }
    return T.effNone;
  };

  const sendChange = async () => {
    if (!range?.from || !range?.to || !quote) return;
    setBusy(true);
    try {
      await stayApi.requestChange({ bookingId, checkIn: format(range.from, 'yyyy-MM-dd'), checkOut: format(range.to, 'yyyy-MM-dd'), ...(note.trim() ? { note: note.trim() } : {}) });
      toast.success(T.sent);
      setChangeOpen(false);
      load();
    } catch (e) {
      toast.error(errorMessage(e, T.sendFailed));
    } finally {
      setBusy(false);
    }
  };

  const withdraw = async (id: string) => {
    setBusy(true);
    try { await stayApi.cancelChange(id); load(); } catch (e) { toast.error(errorMessage(e, T.withdrawFailed)); } finally { setBusy(false); }
  };

  const addPhoto = async (file?: File | null) => {
    if (!file || photos.length >= 6) return;
    setUploading(true);
    try {
      const r = await stayApi.uploadIssuePhoto(file);
      if (r?.url) setPhotos((p) => [...p, r.url]);
    } catch (e) {
      toast.error(errorMessage(e, T.photoFailed));
    } finally {
      setUploading(false);
    }
  };

  const sendReport = async () => {
    if (!category || details.trim().length < DETAILS_MIN) return;
    setBusy(true);
    try {
      await stayApi.report({ bookingId, category, description: details.trim(), ...(photos.length ? { photos } : {}) });
      toast.success(T.reportSent);
      setReportOpen(false);
      load();
    } catch (e) {
      toast.error(errorMessage(e, T.reportFailed));
    } finally {
      setBusy(false);
    }
  };

  const c = change?.change;
  const showChange = !!c && (c.active || ['declined', 'expired'].includes(c.status));
  const confirmed = ['confirmed', 'checked_in', 'completed'].includes(String(booking.status));
  const g = guide?.guide;
  const fromDate = guide?.availableFrom ? day(guide.availableFrom, locale) : '';
  const mapsUrl = guide
    ? `https://www.google.com/maps/search/?api=1&query=${guide.latitude != null && guide.longitude != null ? `${guide.latitude},${guide.longitude}` : encodeURIComponent(guide.address ?? '')}`
    : '#';

  const Block = ({ icon: Icon, title, children }: { icon: AppIcon; title: string; children: React.ReactNode }) => (
    <section className="py-5 border-b border-line last:border-0">
      <h3 className="flex items-center gap-2 text-[16px] font-semibold text-ink mb-2"><Icon className="w-5 h-5 text-ink" />{title}</h3>
      <div className="text-[15px] text-ink whitespace-pre-line">{children}</div>
    </section>
  );

  return (
    <div>
      {/* Date change status */}
      {showChange && c && (
        <div className={cn('rounded-2xl p-4 mb-4 text-[15px]', c.status === 'awaiting_payment' ? 'bg-[#FFF7ED]' : 'bg-surface-alt')}>
          <p className="font-semibold text-ink">{T.changeTitle}</p>
          <p className="text-ink-muted mt-1">{T.newDates(day(c.checkIn, locale), day(c.checkOut, locale))}</p>
          <p className="text-ink mt-2">
            {c.status === 'awaiting_payment' ? T.stPay(formatMoney(c.amountDue))
              : c.status === 'applying' ? T.stApplying
                : c.status === 'declined' ? `${T.stDeclined}${c.declineReason ? ` “${c.declineReason}”` : ''}`
                  : c.status === 'expired' ? T.stExpired
                    : T.stWaiting}
          </p>
          {c.active && (
            <div className="flex flex-wrap gap-3 mt-3">
              {c.status === 'awaiting_payment' && (
                <button onClick={() => setPayOpen(true)} className="h-10 px-4 rounded-full bg-ink hover:bg-black text-white font-semibold">{T.pay}</button>
              )}
              {['pending', 'awaiting_payment'].includes(c.status) && (
                <button disabled={busy} onClick={() => withdraw(c._id)} className="h-10 px-2 font-semibold underline text-ink">{T.withdraw}</button>
              )}
            </div>
          )}
          {c.status === 'awaiting_payment' && (
            <CheckoutModal
              open={payOpen}
              onClose={() => { setPayOpen(false); load(); }}
              onPaid={() => { load(); onChanged?.(); }}
              amount={c.amountDue}
              label={T.payLabel}
              target={{ purpose: 'date_change', changeId: c._id }}
            />
          )}
        </div>
      )}

      {/* Stay problem status */}
      {issue?.issue && (
        <div className="rounded-2xl p-4 mb-4 bg-surface-alt text-[15px]">
          <p className="font-semibold text-ink">{T.yourReport} · {T.cats[issue.issue.category]}</p>
          <p className="text-ink-muted mt-1 line-clamp-3">{issue.issue.description}</p>
          <p className="text-ink mt-2">
            {issue.issue.status !== 'resolved' ? T.stOpen
              : issue.issue.outcome === 'refund' ? T.stRefunded(formatMoney(issue.issue.refundAmount ?? 0)) : T.stNoRefund}
          </p>
          {issue.issue.resolutionNote && <p className="text-ink-muted mt-1">{issue.issue.resolutionNote}</p>}
          {issue.issue.hostResponse && (
            <p className="text-[14px] text-ink-muted mt-2"><span className="font-semibold text-ink">{T.hostSide}:</span> {issue.issue.hostResponse}</p>
          )}
        </div>
      )}

      <div className="divide-y divide-line">
        {confirmed && <Row icon={BookOpen} title={T.guide} sub={T.guideSub} onClick={openGuide} />}
        {change?.canRequest && !c?.active && (
          <Row icon={CalendarRange} title={T.change} sub={T.changeSub} onClick={() => { setRange(undefined); setNote(''); setChangeOpen(true); }} />
        )}
        {issue?.canReport && !issue.issue && (
          <Row icon={AlertTriangle} title={T.report} sub={T.reportSub} onClick={() => { setCategory(null); setDetails(''); setPhotos([]); setReportOpen(true); }} />
        )}
      </div>

      {/* Guide */}
      <Dialog open={guideOpen} onOpenChange={setGuideOpen}>
        <DialogContent className="sm:max-w-[560px] max-h-[85vh] overflow-y-auto rounded-2xl p-6">
          <DialogTitle className="text-[22px] font-semibold">{T.guide}</DialogTitle>
          {guideErr ? (
            <p className="py-8 text-center text-ink-muted">{T.guideErr}</p>
          ) : !guide ? (
            <div className="flex justify-center py-10"><Loader size="large" /></div>
          ) : !guide.available ? (
            <div className="py-8 text-center">
              {guide.reason === 'too_early' ? <Clock className="w-8 h-8 mx-auto text-ink-muted" /> : <BookOpen className="w-8 h-8 mx-auto text-ink-muted" />}
              <p className="mt-3 text-[16px] text-ink">
                {guide.reason === 'too_early' ? T.tooEarly(fromDate) : guide.reason === 'not_confirmed' ? T.notConfirmed : guide.reason === 'ended' ? T.ended : T.noGuide}
              </p>
            </div>
          ) : (
            <div>
              <p className="text-[18px] font-semibold text-ink">{guide.listing.title}</p>
              {(guide.checkInTime || guide.checkOutTime) && (
                <p className="text-[14px] text-ink-muted mt-1">
                  {[guide.checkInTime && T.checkinFrom(guide.checkInTime), guide.checkOutTime && T.checkoutBy(guide.checkOutTime)].filter(Boolean).join(' · ')}
                </p>
              )}
              {guide.address && (
                <Block icon={MapPin} title={T.address}>
                  {guide.address}
                  <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="block mt-2 text-ink font-semibold">{T.maps}</a>
                </Block>
              )}
              {g?.directions && <Block icon={Compass} title={T.directions}>{g.directions}</Block>}
              {(g?.accessInstructions || guide.checkInMethod) && (
                <Block icon={Key} title={T.gettingIn}>
                  {guide.checkInMethod && METHODS[guide.checkInMethod] && <p className="font-semibold">{METHODS[guide.checkInMethod][locale === 'fr' ? 'fr' : 'en']}</p>}
                  {g?.accessInstructions}
                </Block>
              )}
              {g?.parking && <Block icon={SquareParking} title={T.parking}>{g.parking}</Block>}
              {(g?.wifiName || g?.wifiPassword) && (
                <Block icon={Wifi} title={T.wifi}>
                  {g?.wifiName && <p>{T.network(g.wifiName)}</p>}
                  {g?.wifiPassword && <p className="select-all">{T.password(g.wifiPassword)}</p>}
                </Block>
              )}
              {g?.houseManual && <Block icon={BookOpen} title={T.manual}>{g.houseManual}</Block>}
              {!!g?.photos?.length && (
                <Block icon={ImagePlus} title={T.photos}>
                  <div className="flex gap-3 overflow-x-auto pb-1">
                    {g.photos.map((p) => (
                      <a key={p.publicId} href={p.url} target="_blank" rel="noopener noreferrer" className="shrink-0 w-[180px]">
                        <img src={p.url} alt={p.caption ?? ''} className="w-[180px] h-[130px] rounded-lg object-cover" />
                        {p.caption && <span className="block text-[13px] text-ink-muted mt-1 line-clamp-2">{p.caption}</span>}
                      </a>
                    ))}
                  </div>
                </Block>
              )}
              {g?.emergencyPhone && (
                <Block icon={Phone} title={T.emergency}>
                  <a href={`tel:${g.emergencyPhone.replace(/[^\d+]/g, '')}`} className="font-semibold underline">{g.emergencyPhone}</a>
                </Block>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Change dates */}
      <Dialog open={changeOpen} onOpenChange={setChangeOpen}>
        <DialogContent className="sm:max-w-[640px] max-h-[90vh] overflow-y-auto rounded-2xl p-6">
          <DialogTitle className="text-[22px] font-semibold">{T.change}</DialogTitle>
          <p className="text-[14px] text-ink-muted">{T.current(day(booking.checkIn, locale), day(booking.checkOut, locale))}</p>
          <p className="text-[15px] font-medium text-ink mt-3">{!range?.from ? T.pickIn : !range?.to ? T.pickOut : ''}</p>
          <div className="flex justify-center">
            <Calendar
              mode="range"
              numberOfMonths={2}
              selected={range}
              onSelect={setRange}
              disabled={(d) => d < new Date(new Date().setHours(0, 0, 0, 0))}
              className="rounded-2xl"
            />
          </div>
          {quoteErr && <p className="text-[14px] text-destructive mt-2">{quoteErr}</p>}
          {quote && (
            <div className="mt-3 rounded-2xl border border-line p-4 text-[15px] space-y-2">
              <div className="flex justify-between"><span>{T.nights}</span><span>{quote.nights}</span></div>
              <div className="flex justify-between"><span>{T.oldTotal}</span><span>{formatMoney(quote.currentTotal)}</span></div>
              <div className="flex justify-between font-semibold"><span>{T.newTotal}</span><span>{formatMoney(quote.newTotal)}</span></div>
              <p className="text-[14px] text-ink-muted pt-1">{effect(quote)}</p>
            </div>
          )}
          <label className="block text-[14px] font-medium text-ink mt-4" htmlFor="dc-note">{T.note}</label>
          <textarea
            id="dc-note"
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
            placeholder={T.notePh}
            rows={3}
            className="mt-1 w-full rounded-2xl border border-field p-3 text-[15px] focus:outline-none focus:ring-2 focus:ring-ink"
          />
          <div className="flex justify-end gap-3 mt-4">
            <button onClick={() => setChangeOpen(false)} className="h-11 px-4 font-semibold underline">{T.cancel}</button>
            <button
              disabled={!quote || busy}
              onClick={sendChange}
              className="h-11 px-6 rounded-full bg-ink hover:bg-black text-white font-semibold disabled:opacity-40 flex items-center gap-2"
            >
              {busy && <Loader className="text-current" />}{T.send}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Report a problem */}
      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto rounded-2xl p-6">
          <DialogTitle className="text-[22px] font-semibold">{T.report}</DialogTitle>
          <p className="text-[14px] text-ink-muted">{T.reportIntro}</p>
          <p className="text-[16px] font-semibold text-ink mt-4 mb-2">{T.what}</p>
          <div className="space-y-2" role="radiogroup">
            {ISSUE_CATEGORIES.map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={category === k}
                onClick={() => setCategory(k)}
                className={cn('w-full text-left px-4 py-3 rounded-2xl border text-[15px]', category === k ? 'border-ink ring-1 ring-ink' : 'border-line hover:border-ink')}
              >
                {T.cats[k]}
              </button>
            ))}
          </div>
          {category === 'safety' && <p className="mt-3 text-[14px] font-medium text-destructive">{T.safety}</p>}
          <label className="block text-[14px] font-medium text-ink mt-4" htmlFor="is-details">{T.details}</label>
          <textarea
            id="is-details"
            value={details}
            maxLength={2000}
            onChange={(e) => setDetails(e.target.value)}
            placeholder={T.detailsPh}
            rows={4}
            className="mt-1 w-full rounded-2xl border border-field p-3 text-[15px] focus:outline-none focus:ring-2 focus:ring-ink"
          />
          {details.length > 0 && details.trim().length < DETAILS_MIN && <p className="text-[13px] text-ink-muted">{T.detailsMin(DETAILS_MIN)}</p>}
          <p className="text-[14px] font-medium text-ink mt-4 mb-2">{T.photosOpt}</p>
          <div className="flex flex-wrap gap-3">
            {photos.map((u) => (
              <div key={u} className="relative w-20 h-20">
                <img src={u} alt="" className="w-20 h-20 rounded-lg object-cover" />
                <button
                  onClick={() => setPhotos((p) => p.filter((x) => x !== u))}
                  aria-label={T.removePhoto}
                  className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-white shadow flex items-center justify-center"
                ><X className="w-3.5 h-3.5" /></button>
              </div>
            ))}
            {photos.length < 6 && (
              <label className="w-20 h-20 rounded-lg border border-dashed border-field flex items-center justify-center cursor-pointer hover:bg-surface-alt" aria-label={T.addPhoto}>
                {uploading ? <Loader className="text-current" /> : <ImagePlus className="w-5 h-5 text-ink-muted" />}
                <input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={(e) => { void addPhoto(e.target.files?.[0]); e.target.value = ''; }} />
              </label>
            )}
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <button onClick={() => setReportOpen(false)} className="h-11 px-4 font-semibold underline">{T.cancel}</button>
            <button
              disabled={!category || details.trim().length < DETAILS_MIN || busy || uploading}
              onClick={sendReport}
              className="h-11 px-6 rounded-full bg-ink text-white font-semibold disabled:opacity-40 flex items-center gap-2"
            >
              {busy && <Loader className="text-current" />}{T.sendReport}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
