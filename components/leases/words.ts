export const LEASE_COLOR: Record<string, string> = { draft: 'text-ink-muted', pending_tenant: 'text-[#B25E02]', active: 'text-[#0B7A37]', expired: 'text-ink-muted', terminated: 'text-destructive' };
export const SHARE_COLOR: Record<string, string> = { unpaid: 'text-[#B25E02]', overdue: 'text-destructive', paid: 'text-[#0B7A37]', waived: 'text-ink-muted' };

export const LEASE_TEXT = {
  en: {
    sub: 'Sign your leases here and follow the rent, month by month.', back: 'Leases', notFound: 'This lease can’t be opened', notFoundSub: 'It may have been removed, or you’re not on it.', kit: 'Add a move-in kit?', kitSub: 'Bedding, kitchen things and more, delivered to this home.',
    addMonth: 'Add {month}', monthAsk: 'Ask for the rent of {month}?', monthBody: 'Each tenant is told and sees their share to pay: {total} in all.', add: 'Add', state: 'State of the home', move_in: 'Moving in', move_out: 'Moving out',
    rating: { excellent: 'Excellent', good: 'Good', fair: 'Fair', poor: 'Poor' } as Record<string, string>, message: 'Message', reason: 'Why it ended', translated: '', left: '{x} left to pay', addHome: 'Add a listing', sure: 'Everything is still a draft until both of you sign.',
    momoPhone: 'Mobile Money number', waiting: 'A payment is already waiting for this tenant’s approval. Try again in a few minutes.', requestOff: 'Payment requests aren’t available yet.',
    noRent: 'The rent shows up here once everyone has signed.',
  },
  fr: {
    sub: 'Signez vos baux ici et suivez le loyer, mois par mois.', back: 'Baux', notFound: 'Impossible d’ouvrir ce bail', notFoundSub: 'Il a peut-être été supprimé, ou vous n’en faites pas partie.', kit: 'Ajouter un kit d’emménagement ?', kitSub: 'Literie, cuisine et plus, livrés à ce logement.',
    addMonth: 'Ajouter {month}', monthAsk: 'Demander le loyer de {month} ?', monthBody: 'Chaque locataire est prévenu et voit sa part à payer : {total} en tout.', add: 'Ajouter', state: 'État du logement', move_in: 'À l’entrée', move_out: 'À la sortie',
    rating: { excellent: 'Excellent', good: 'Bon', fair: 'Moyen', poor: 'Mauvais' } as Record<string, string>, message: 'Message', reason: 'Motif de fin', translated: 'Les clauses standard sont enregistrées en anglais dans le bail ; voici leur traduction.', left: 'Reste {x} à payer', addHome: 'Ajouter une annonce', sure: 'Rien n’est définitif tant que vous n’avez pas signé tous les deux.',
    momoPhone: 'Numéro Mobile Money', waiting: 'Un paiement attend déjà la validation de ce locataire. Réessayez dans quelques minutes.', requestOff: 'Les demandes de paiement ne sont pas encore disponibles.',
    noRent: 'Le loyer apparaît ici quand tout le monde a signé.',
  },
};
