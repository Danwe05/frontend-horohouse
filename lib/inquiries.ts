// Questions about a listing: received by its host or agent, or sent by a visitor.
export type InquiryStatus = 'pending' | 'responded' | 'closed';
const RECEIVES = ['host', 'landlord', 'agent', 'admin'];
/** These roles get questions about their listings; the others only send them (the server's rule) */
export const receivesInquiries = (role?: string) => RECEIVES.includes(role ?? '');

export const INQUIRY_WORDS = {
  en: {
    type: { general: 'Question', viewing_request: 'Wants to visit', price_inquiry: 'About the price', availability: 'Is it free?', more_info: 'More details' } as Record<string, string>,
    status: { pending: 'To answer', responded: 'Answered', closed: 'Closed' } as Record<InquiryStatus, string>, waiting: 'Waiting for an answer',
    gone: 'Listing removed', someone: 'HoroHouse member',
  },
  fr: {
    type: { general: 'Question', viewing_request: 'Veut visiter', price_inquiry: 'Au sujet du prix', availability: 'Est-ce libre ?', more_info: 'Plus de détails' } as Record<string, string>,
    status: { pending: 'À répondre', responded: 'Répondue', closed: 'Fermée' } as Record<InquiryStatus, string>, waiting: 'En attente de réponse',
    gone: 'Annonce supprimée', someone: 'Membre HoroHouse',
  },
};

/** "2 h ago", "il y a 3 jours" */
export function ago(iso: string, locale: string, now: number): string {
  const min = Math.round((Date.parse(iso) - now) / 60_000);
  if (Number.isNaN(min)) return '';
  const f = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' });
  if (min > -60) return f.format(Math.min(0, min), 'minute');
  if (min > -1440) return f.format(Math.round(min / 60), 'hour');
  if (min > -43_200) return f.format(Math.round(min / 1440), 'day');
  return new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
}
