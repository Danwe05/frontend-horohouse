export type LeadStatus = 'new' | 'contacted' | 'qualified' | 'lost';
export const LEAD_STATUSES: LeadStatus[] = ['new', 'contacted', 'qualified', 'lost'];
export const LEAD_COLOR: Record<LeadStatus, string> = { new: 'text-ink', contacted: 'text-[#B25E02]', qualified: 'text-[#0B7A37]', lost: 'text-ink-muted' };

export interface Lead {
  _id: string; name: string; email?: string | null; phone?: string | null; interest?: string; status: LeadStatus; location?: string; budget?: number | null;
  propertyType?: string; priority?: 'low' | 'medium' | 'high'; notes?: { _id?: string; content: string; createdAt: string }[]; lastContactedAt?: string; createdAt: string;
}

/** Number for wa.me: a Cameroon mobile without its country code gets 237 */
export function whatsappOf(phone?: string | null): string {
  const d = String(phone ?? '').replace(/\D/g, '');
  return /^6\d{8}$/.test(d) ? `237${d}` : d;
}

export const LEAD_TEXT = {
  en: {
    details: 'Details', edit: 'Edit', editTitle: 'Edit lead', reset: 'Show all', noMatchSub: 'Try another word or another status.', badEmail: 'This email doesn’t look right.', noNotes: 'No notes yet.',
    save: 'Save', deleteYes: 'Delete', max: 'Up to 1,000 characters', open: 'Open {name}', high: 'High priority', gone: 'This lead no longer exists.',
  },
  fr: {
    details: 'Détails', edit: 'Modifier', editTitle: 'Modifier le contact', reset: 'Tout afficher', noMatchSub: 'Essayez un autre mot ou un autre statut.', badEmail: 'Cette adresse e-mail semble incorrecte.', noNotes: 'Aucune note pour l’instant.',
    save: 'Enregistrer', deleteYes: 'Supprimer', max: '1 000 caractères au plus', open: 'Ouvrir {name}', high: 'Priorité haute', gone: 'Ce contact n’existe plus.',
  },
};
