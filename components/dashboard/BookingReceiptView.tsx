'use client';

import { Booking } from '@/types/booking';
import { format, parseISO, differenceInDays } from 'date-fns';
import { Mail, Phone, MapPin, Globe } from '@/components/icons';
import { useLanguage } from '@/contexts/LanguageContext';

interface BookingReceiptViewProps {
    booking: Booking;
}

export default function BookingReceiptView({ booking }: BookingReceiptViewProps) {
    const { t } = useLanguage();
    const s = (t as any)?.bookings?.receipt || {};

    if (!booking) return null;

    const prop = booking.propertyId;
    const nights = booking.nights ?? differenceInDays(parseISO(booking.checkOut.slice(0, 10)), parseISO(booking.checkIn.slice(0, 10)));
    const guest = typeof booking.guestId === 'object' ? booking.guestId : null;
    const host = typeof booking.hostId === 'object' ? booking.hostId : null;

    return (
        // 'hidden print:block' ensures this component is ONLY visible when printing.
        <div className="hidden print:block w-full max-w-4xl mx-auto bg-white p-8 font-sans text-ink">

            {/* ── Header: Logo & Receipt Title ── */}
            <div className="flex items-start justify-between border-b-2 border-ink pb-6 mb-8">
                <div>
                    {/* Using text logo here. In production, an img src to the brand logo is better. */}
                    <h1 className="text-ink text-[28px] font-bold leading-tight tracking-[-0.03em] md:text-[34px]">HoroHouse</h1>
                    <p className="text-sm font-medium text-ink-muted mt-1 ">{s.bookingReceipt || 'Booking Receipt'}</p>
                </div>
                <div className="text-right">
                    <p className="text-sm font-bold text-ink">{s.receiptNo || 'Receipt No'}: <span className="font-mono">{booking._id?.slice(-8).toUpperCase()}</span></p>
                    <p className="text-xs text-ink-muted mt-1">{s.date || 'Date'}: {format(new Date(), 'MMM d, yyyy')}</p>
                    <p className="text-xs text-ink-muted mt-1">{s.status || 'Status'}: <span className="font-bold text-ink">{(t as any)?.bookings?.status?.[booking.status.toLowerCase()] || booking.status}</span></p>
                </div>
            </div>

            {/* ── 2 Columns: Guest Info vs Host/Property Info ── */}
            <div className="grid grid-cols-2 gap-12 mb-10">

                {/* Guest Information */}
                <div>
                    <h3 className="text-[12px] font-bold text-ink-faint mb-3 border-b border-line pb-2">{s.billedTo || 'Billed To (Guest)'}</h3>
                    <p className="text-lg font-bold text-ink mb-1">{guest?.name || s.guest || 'Guest'}</p>
                    {guest?.email && <p className="text-sm flex items-center gap-2 text-ink-soft mt-1"><Mail className="h-3.5 w-3.5" /> {guest.email}</p>}
                    {guest?.phoneNumber && <p className="text-sm flex items-center gap-2 text-ink-soft mt-1"><Phone className="h-3.5 w-3.5" /> {guest.phoneNumber}</p>}
                </div>

                {/* Property & Host Information */}
                <div>
                    <h3 className="text-[12px] font-bold text-ink-faint mb-3 border-b border-line pb-2">{s.propertyDetails || 'Property Details'}</h3>
                    <p className="text-lg font-bold text-ink mb-1">{prop?.title}</p>
                    <p className="text-sm flex items-start gap-2 text-ink-soft mt-1">
                        <MapPin className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                        <span>{prop?.address}, {prop?.city} {prop?.country}</span>
                    </p>
                    {host && (
                        <div className="mt-4 pt-4 border-t border-line">
                            <p className="text-xs font-bold text-ink-muted mb-1">{s.hostedBy || 'Hosted By'}</p>
                            <p className="text-sm font-medium text-ink">{host.name}</p>
                            {host.phoneNumber && <p className="text-xs flex items-center gap-2 text-ink-soft mt-1"><Phone className="h-3 w-3" /> {host.phoneNumber}</p>}
                        </div>
                    )}
                </div>
            </div>

            {/* ── Stay Details ── */}
            <div className="bg-surface-alt rounded-2xl p-6 mb-10 border border-line">
                <h3 className="text-[12px] font-bold text-ink-faint mb-4">{s.reservationDetails || 'Reservation Details'}</h3>
                <div className="grid grid-cols-4 gap-4">
                    <div>
                        <p className="text-xs text-ink-muted mb-1">{s.checkIn || 'Check-in'}</p>
                        <p className="font-bold text-ink">{format(parseISO(booking.checkIn.slice(0, 10)), 'MMM d, yyyy')}</p>
                        <p className="text-[12px] text-ink-muted mt-1">{prop?.shortTermAmenities?.checkInTime || '14:00'}</p>
                    </div>
                    <div>
                        <p className="text-xs text-ink-muted mb-1">{s.checkOut || 'Check-out'}</p>
                        <p className="font-bold text-ink">{format(parseISO(booking.checkOut.slice(0, 10)), 'MMM d, yyyy')}</p>
                        <p className="text-[12px] text-ink-muted mt-1">{prop?.shortTermAmenities?.checkOutTime || '11:00'}</p>
                    </div>
                    <div>
                        <p className="text-xs text-ink-muted mb-1">{s.duration || 'Duration'}</p>
                        <p className="font-bold text-ink">{nights} {s.nights || 'Nights'}</p>
                    </div>
                    <div>
                        <p className="text-xs text-ink-muted mb-1">{s.guests || 'Guests'}</p>
                        <p className="font-bold text-ink">
                            {booking.guests?.adults} {s.adults || 'Adults'}
                            {booking.guests?.children ? `, ${booking.guests.children} ${s.children || 'Children'}` : ''}
                            {booking.guests?.infants ? `, ${booking.guests.infants} ${s.infants || 'Infants'}` : ''}
                        </p>
                    </div>
                </div>
            </div>

            {/* ── Price Breakdown Table ── */}
            <h3 className="text-[12px] font-bold text-ink-faint mb-3 border-b border-ink pb-2">{s.paymentSummary || 'Payment Summary'}</h3>
            <table className="w-full text-sm mb-10">
                <tbody>
                    <tr className="border-b border-line">
                        <td className="py-3 text-ink-soft">{booking.priceBreakdown?.pricePerNight?.toLocaleString()} {booking.currency} x {nights} {s.nights || 'nights'}</td>
                        <td className="py-3 text-right font-medium text-ink">{booking.priceBreakdown?.subtotal?.toLocaleString()} {booking.currency}</td>
                    </tr>
                    <tr className="border-b border-line">
                        <td className="py-3 text-ink-soft">{s.serviceFee || 'Service Fee'}</td>
                        <td className="py-3 text-right font-medium text-ink">{booking.priceBreakdown?.serviceFee?.toLocaleString()} {booking.currency}</td>
                    </tr>
                    <tr>
                        <td className="py-4 text-base font-bold text-ink">{s.totalAmount || 'Total Amount'}</td>
                        <td className="py-4 text-right text-xl font-bold text-ink">{booking.priceBreakdown?.totalAmount?.toLocaleString()} {booking.currency}</td>
                    </tr>
                </tbody>
            </table>

            {/* ── Payment Status ── */}
            <div className="flex items-center justify-between border-t-2 border-ink pt-6">
                <div>
                    <p className="text-xs font-bold text-ink-faint mb-1">{s.paymentStatus || 'Payment Status'}</p>
                    <p className={`text-lg font-bold ${booking.paymentStatus === 'paid' ? 'text-[#0B7A37]' : 'text-[#B25E02]'}`}>
                        {booking.paymentStatus === 'paid' ? (s.paidInFull || 'Paid in Full') : (s.paymentPending || 'Payment Pending')}
                    </p>
                    {booking.paymentReference && (
                        <p className="text-xs text-ink-muted mt-1 font-mono">Ref: {booking.paymentReference}</p>
                    )}
                </div>

                <div className="text-right">
                    <p className="text-[12px] font-bold text-ink-faint mb-1">{s.needHelp || 'Need Help?'}</p>
                    <p className="text-xs flex items-center justify-end gap-1 text-ink-soft"><Globe className="h-3 w-3" /> support.horohouse.com</p>
                    <p className="text-xs flex items-center justify-end gap-1 text-ink-soft mt-1"><Mail className="h-3 w-3" /> bookings@horohouse.com</p>
                </div>
            </div>

        </div>
    );
}
