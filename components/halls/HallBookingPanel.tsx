'use client';

// "Ask for a date" on an event hall, like the app's hall wizard on one card: date, slot,
// guests, event, options, message. Nothing is paid now; the owner accepts first.
import { Loader } from '@/components/brand/Loader';
import React, { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { useRouter } from 'next/navigation';
import { Check } from '@/components/icons';
import { toast } from 'sonner';
import { Calendar } from '@/components/ui/calendar';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCurrency } from '@/hooks/useCurrency';
import {
  HALL_SLOTS, eventName, freeSlots, hallsApi, quoteHall, slotName, type EventHall, type HallSlot,
} from '@/lib/halls';
import { errorMessage } from '@/lib/stay';
import { cn } from '@/lib/utils';

const EN = {
  title: 'Ask for a date', from: 'From', perSlot: 'per slot', date: 'Date', pickDate: 'Pick a date', slot: 'Slot',
  noSlot: 'No slot left on this date. Pick another day.', guests: 'Guests', upTo: (n: number) => `Up to ${n} guests`,
  tooMany: (n: number) => `This hall holds up to ${n} guests`, event: 'Event', options: 'Options', message: 'Message to the owner',
  messagePh: 'Tell them about your event (optional)', weekend: 'Friday to Sunday', total: 'Total',
  deposit: 'Deposit (30 %), after the owner accepts', balance: 'Balance, before the event', caution: 'Caution (refundable, apart)',
  payNote: 'Nothing to pay now. The owner first accepts your request.', send: 'Send request', login: 'Log in to ask for a date',
  sent: 'Request sent. The owner will accept or decline it.', failed: 'Your request was not sent', time: (a: string, b: string) => `${a} to ${b}`,
};
const FR: typeof EN = {
  title: 'Demander une date', from: 'À partir de', perSlot: 'par créneau', date: 'Date', pickDate: 'Choisissez une date', slot: 'Créneau',
  noSlot: 'Plus de créneau libre ce jour-là. Choisissez un autre jour.', guests: 'Invités', upTo: (n) => `Jusqu’à ${n} invités`,
  tooMany: (n) => `Cette salle accueille jusqu’à ${n} invités`, event: 'Événement', options: 'Options', message: 'Message au propriétaire',
  messagePh: 'Parlez-lui de votre événement (facultatif)', weekend: 'Du vendredi au dimanche', total: 'Total',
  deposit: 'Acompte (30 %), après acceptation', balance: 'Solde, avant l’événement', caution: 'Caution (remboursable, à part)',
  payNote: 'Rien à payer maintenant. Le propriétaire accepte d’abord votre demande.', send: 'Envoyer la demande', login: 'Connectez-vous pour demander une date',
  sent: 'Demande envoyée. Le propriétaire va l’accepter ou la refuser.', failed: 'Votre demande n’a pas été envoyée', time: (a, b) => `de ${a} à ${b}`,
};

export default function HallBookingPanel({ property, mobileOnly = false }: { property: any; mobileOnly?: boolean }) {
  const { language } = useLanguage();
  const T = language === 'fr' ? FR : EN;
  const { formatMoney } = useCurrency();
  const { isAuthenticated } = useAuth() as any;
  const router = useRouter();
  const hall: EventHall | null = property?.eventHall ?? null;

  const [taken, setTaken] = useState<{ date: string; slot: HallSlot }[]>([]);
  const [date, setDate] = useState<Date | undefined>();
  const [slot, setSlot] = useState<HallSlot | null>(null);
  const [guests, setGuests] = useState('');
  const [eventType, setEventType] = useState<string | null>(null);
  const [extras, setExtras] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!property?._id) return;
    hallsApi.taken(String(property._id)).then(setTaken).catch(() => setTaken([]));
  }, [property?._id]);

  const dateStr = date ? format(date, 'yyyy-MM-dd') : '';
  const free = useMemo(() => (hall && dateStr ? freeSlots(hall, dateStr, taken) : []), [hall, dateStr, taken]);
  useEffect(() => { if (slot && !free.includes(slot)) setSlot(null); }, [free, slot]);

  if (!hall) return null;

  const capacity = Math.max(hall.seated || 0, hall.standing || 0);
  const minPrice = Math.min(...HALL_SLOTS.filter((s) => hall.slots?.[s]?.enabled && hall.slots[s].price > 0).map((s) => hall.slots[s].price));
  const events = (hall.eventTypes ?? []).filter((e) => e !== 'other').concat((hall.eventTypes ?? []).includes('other') ? ['other'] : []);
  const g = Number(guests);
  const tooMany = capacity > 0 && g > capacity;
  const quote = slot && dateStr ? quoteHall(hall, dateStr, slot, extras) : null;
  const minNotice = Math.max(0, hall.minNoticeDays || 0);
  const earliest = new Date(new Date().setHours(0, 0, 0, 0) + minNotice * 86_400_000);
  // Every slot taken on that day
  const fullDay = (d: Date) => freeSlots(hall, format(d, 'yyyy-MM-dd'), taken).length === 0;
  const ready = !!dateStr && !!slot && g > 0 && !tooMany && (!events.length || !!eventType) && !busy;

  const send = async () => {
    if (!isAuthenticated) { router.push(`/${language}/auth/login?redirect=${encodeURIComponent(window.location.pathname)}`); return; }
    if (!ready || !slot) return;
    setBusy(true);
    try {
      const b = await hallsApi.request({
        propertyId: String(property._id), date: dateStr, slot, guests: g,
        ...(eventType ? { eventType } : {}), ...(extras.length ? { extras } : {}), ...(message.trim() ? { message: message.trim() } : {}),
      });
      toast.success(T.sent);
      router.push(`/${language}/hall-bookings/${b._id}`);
    } catch (e) {
      toast.error(errorMessage(e, T.failed));
    } finally {
      setBusy(false);
    }
  };

  const form = (
    <div className="space-y-5">
      <div>
        <p className="text-[15px] font-semibold text-ink mb-1">{T.date}</p>
        <Calendar
          mode="single"
          selected={date}
          onSelect={setDate}
          disabled={(d) => d < earliest || fullDay(d)}
          className="rounded-2xl border border-line w-fit"
        />
      </div>

      {dateStr && (
        <div>
          <p className="text-[15px] font-semibold text-ink mb-2">{T.slot}</p>
          {free.length === 0 ? <p className="text-[14px] text-destructive">{T.noSlot}</p> : (
            <div className="space-y-2" role="radiogroup">
              {free.map((s) => {
                const sl = hall.slots[s];
                const q = quoteHall(hall, dateStr, s, []);
                return (
                  <button key={s} type="button" role="radio" aria-checked={slot === s} onClick={() => setSlot(s)}
                    className={cn('w-full flex justify-between items-center px-4 py-3 rounded-2xl border text-left', slot === s ? 'border-ink ring-1 ring-ink' : 'border-line hover:border-ink')}>
                    <span>
                      <span className="block text-[15px] font-medium">{slotName(s, language)}</span>
                      <span className="block text-[13px] text-ink-muted">{T.time(sl.start, sl.end)}</span>
                    </span>
                    <span className="text-[15px] font-semibold">{formatMoney(q.slot + q.weekendExtra)}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div>
        <label htmlFor="hall-guests" className="text-[15px] font-semibold text-ink">{T.guests}</label>
        <input id="hall-guests" inputMode="numeric" value={guests} onChange={(e) => setGuests(e.target.value.replace(/\D/g, '').slice(0, 5))}
          className="mt-1 w-full h-12 px-4 rounded-full border border-field text-[16px] focus:outline-none focus:ring-2 focus:ring-ink" />
        <p className={cn('text-[13px] mt-1', tooMany ? 'text-destructive' : 'text-ink-muted')}>{tooMany ? T.tooMany(capacity) : capacity ? T.upTo(capacity) : ''}</p>
      </div>

      {events.length > 0 && (
        <div>
          <p className="text-[15px] font-semibold text-ink mb-2">{T.event}</p>
          <div className="flex flex-wrap gap-2">
            {events.map((e) => (
              <button key={e} type="button" onClick={() => setEventType(e)} aria-pressed={eventType === e}
                className={cn('h-9 px-4 rounded-full border text-[14px]', eventType === e ? 'border-ink bg-ink text-white' : 'border-line hover:border-ink')}>
                {eventName(e, language)}
              </button>
            ))}
          </div>
        </div>
      )}

      {!!hall.extras?.length && (
        <div>
          <p className="text-[15px] font-semibold text-ink mb-2">{T.options}</p>
          <div className="space-y-2">
            {hall.extras.map((x) => {
              const on = extras.includes(x.name);
              return (
                <button key={x.name} type="button" aria-pressed={on} onClick={() => setExtras((cur) => (on ? cur.filter((n) => n !== x.name) : [...cur, x.name]))}
                  className={cn('w-full flex items-center gap-3 px-4 py-3 rounded-2xl border text-left', on ? 'border-ink' : 'border-line')}>
                  <span className={cn('w-5 h-5 rounded border flex items-center justify-center', on ? 'bg-ink border-ink' : 'border-field')}>
                    {on && <Check className="w-3.5 h-3.5 text-white" />}
                  </span>
                  <span className="flex-1 text-[15px]">{x.name}</span>
                  <span className="text-[14px] font-medium">+{formatMoney(x.price)}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div>
        <label htmlFor="hall-msg" className="text-[15px] font-semibold text-ink">{T.message}</label>
        <textarea id="hall-msg" value={message} maxLength={1000} onChange={(e) => setMessage(e.target.value)} placeholder={T.messagePh} rows={3}
          className="mt-1 w-full rounded-2xl border border-field p-3 text-[15px] focus:outline-none focus:ring-2 focus:ring-ink" />
      </div>

      {quote && (
        <div className="space-y-2 text-[15px] pt-4 border-t border-line">
          <div className="flex justify-between"><span>{slotName(slot!, language)}</span><span>{formatMoney(quote.slot)}</span></div>
          {quote.weekendExtra > 0 && <div className="flex justify-between"><span>{T.weekend}</span><span>{formatMoney(quote.weekendExtra)}</span></div>}
          {quote.extrasTotal > 0 && <div className="flex justify-between"><span>{T.options}</span><span>{formatMoney(quote.extrasTotal)}</span></div>}
          <div className="flex justify-between font-semibold pt-2 border-t border-line"><span>{T.total}</span><span>{formatMoney(quote.total)}</span></div>
          <div className="flex justify-between text-[14px] text-ink-muted"><span>{T.deposit}</span><span>{formatMoney(quote.deposit)}</span></div>
          <div className="flex justify-between text-[14px] text-ink-muted"><span>{T.balance}</span><span>{formatMoney(quote.balance)}</span></div>
          {quote.caution > 0 && <div className="flex justify-between text-[14px] text-ink-muted"><span>{T.caution}</span><span>{formatMoney(quote.caution)}</span></div>}
        </div>
      )}

      <button onClick={send} disabled={isAuthenticated && !ready}
        className="w-full h-[52px] rounded-2xl bg-ink hover:bg-black text-white font-semibold text-[16px] disabled:opacity-40 flex items-center justify-center gap-2">
        {busy && <Loader className="text-current" />}{isAuthenticated ? T.send : T.login}
      </button>
      <p className="text-[13px] text-ink-muted text-center">{T.payNote}</p>
    </div>
  );

  const priceLine = Number.isFinite(minPrice) ? (
    <p><span className="text-[13px] text-ink-muted">{T.from} </span><span className="text-[22px] font-semibold text-ink">{formatMoney(minPrice)}</span><span className="text-[15px] text-ink-muted"> {T.perSlot}</span></p>
  ) : null;

  if (mobileOnly) {
    return (
      <>
        <div className="bg-white border-t border-line px-5 py-3.5 flex items-center justify-between gap-4">
          {priceLine}
          <button onClick={() => setOpen(true)} className="h-[52px] shrink-0 rounded-2xl bg-ink px-6 font-semibold text-white">{T.title}</button>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl p-6">
            <DialogTitle className="text-[20px] font-semibold">{T.title}</DialogTitle>
            {form}
          </DialogContent>
        </Dialog>
      </>
    );
  }

  return (
    <div className="hidden lg:block bg-white rounded-[28px] p-6 border border-line shadow-[0_8px_28px_rgba(0,0,0,0.10)]">
      {priceLine}
      <h3 className="text-[18px] font-semibold text-ink mt-2 mb-4">{T.title}</h3>
      {form}
    </div>
  );
}
