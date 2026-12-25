export interface Tenant { _id: string; tenantName: string; tenantEmail?: string | null; tenantPhone?: string | null; propertyId: any; leaseStart: string; leaseEnd: string; monthlyRent: number; depositAmount?: number; status: 'active' | 'pending' | 'ended'; notes?: string }

export const TENANT_TEXT = {
  en: {
    title: 'Tenants', sub: 'Who lives in your homes, until when, and for how much.', add: 'Add a tenant', editTitle: 'Edit tenant', save: 'Save', optional: 'Optional',
    status: { active: 'Active', pending: 'Moving in soon', ended: 'Moved out' }, all: 'All', find: 'Search a name, a home or a number', name: 'Full name', phone: 'Phone', email: 'Email', home: 'Home', pickHome: 'Choose a listing', homeGone: 'Listing offline or removed',
    start: 'Moves in', end: 'Lease ends', rent: 'Monthly rent', deposit: 'Deposit', statusLabel: 'Status', notes: 'Notes', month: 'month', call: 'Call', edit: 'Edit', remove: 'Remove', removeAsk: 'Remove {name}?', removeBody: 'Their details and dates are deleted from your list.',
    badName: 'Enter the tenant’s name.', badEmail: 'This email doesn’t look right.', badPhone: 'This phone number is too short.', badHome: 'Choose the home.', badDates: 'Enter both dates.', badOrder: 'The end must be after the start.', badRent: 'Enter the monthly rent.',
    income: 'Rent each month', living: 'Tenants now', ending: 'Ending within 60 days', endsIn: 'Ends in {n} days', endsToday: 'Ends today', late: 'End date passed', until: 'Until {date}',
    none: 'No tenants yet', noneSub: 'Add the people who rent from you to see their dates and rent in one place.', noHomes: 'Publish a home first', noHomesSub: 'A tenant is always linked to one of your listings.', addHome: 'Add a listing', nothing: 'Nobody matches', reset: 'Show all', failed: 'Your tenants couldn’t be loaded', lease: 'Want a lease you both sign online?', leaseBtn: 'New lease',
  },
  fr: {
    title: 'Locataires', sub: 'Qui habite vos logements, jusqu’à quand et pour combien.', add: 'Ajouter un locataire', editTitle: 'Modifier le locataire', save: 'Enregistrer', optional: 'Facultatif',
    status: { active: 'En place', pending: 'Arrive bientôt', ended: 'Parti' }, all: 'Tous', find: 'Chercher un nom, un logement ou un numéro', name: 'Nom complet', phone: 'Téléphone', email: 'E-mail', home: 'Logement', pickHome: 'Choisir une annonce', homeGone: 'Annonce hors ligne ou supprimée',
    start: 'Entrée', end: 'Fin du bail', rent: 'Loyer mensuel', deposit: 'Caution', statusLabel: 'Statut', notes: 'Notes', month: 'mois', call: 'Appeler', edit: 'Modifier', remove: 'Retirer', removeAsk: 'Retirer {name} ?', removeBody: 'Ses informations et ses dates sont supprimées de votre liste.',
    badName: 'Entrez le nom du locataire.', badEmail: 'Cette adresse e-mail semble incorrecte.', badPhone: 'Ce numéro est trop court.', badHome: 'Choisissez le logement.', badDates: 'Entrez les deux dates.', badOrder: 'La fin doit être après le début.', badRent: 'Entrez le loyer mensuel.',
    income: 'Loyers par mois', living: 'Locataires en place', ending: 'Fin sous 60 jours', endsIn: 'Se termine dans {n} jours', endsToday: 'Se termine aujourd’hui', late: 'Date de fin passée', until: 'Jusqu’au {date}',
    none: 'Aucun locataire', noneSub: 'Ajoutez les personnes qui louent chez vous pour voir leurs dates et leurs loyers au même endroit.', noHomes: 'Publiez d’abord un logement', noHomesSub: 'Un locataire est toujours lié à une de vos annonces.', addHome: 'Ajouter une annonce', nothing: 'Personne ne correspond', reset: 'Tout afficher', failed: 'Impossible de charger vos locataires', lease: 'Envie d’un bail signé en ligne par vous deux ?', leaseBtn: 'Nouveau bail',
  },
};
