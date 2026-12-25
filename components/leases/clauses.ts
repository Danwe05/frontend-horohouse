// The clauses the server puts in every lease (digital-lease.service.ts) are stored in English.
// French readers get them translated; anything changed or added by hand shows as written.
const FR: Record<string, [string, string, string]> = {
  'Payment terms': ['Paiement du loyer', 'Le loyer est dû le 1er de chaque mois. Un délai de grâce de 5 jours est accordé avant l’application de pénalités de retard.', 'Rent is due on the 1st of each month. A grace period of 5 days is granted before late fees apply.'],
  'Security deposit': ['Caution', 'La caution est rendue dans les 30 jours suivant la fin du bail, moins les retenues pour les dégâts notés dans l’état des lieux de sortie.', 'The security deposit shall be returned within 30 days of the lease end date, less any deductions for damages documented in the move-out condition log.'],
  Maintenance: ['Entretien', 'Le propriétaire prend en charge les réparations de structure et les gros appareils. Le locataire s’occupe du petit entretien et garde les lieux propres.', 'The landlord is responsible for structural repairs and major appliances. The tenant is responsible for minor maintenance and keeping the premises clean.'],
  'Sub-letting': ['Sous-location', 'Le locataire ne peut pas sous-louer tout ou partie du logement sans l’accord écrit préalable du propriétaire.', 'The tenant shall not sub-let the property or any part thereof without the prior written consent of the landlord.'],
  'Termination notice': ['Préavis', 'Chaque partie doit donner un préavis écrit de 30 jours avant de mettre fin au bail plus tôt.', 'Either party must give 30 days written notice before terminating this lease early.'],
  'Dispute resolution': ['Litiges', 'Tout litige lié à ce bail est d’abord soumis à la médiation de HoroHouse avant toute action en justice.', 'Any disputes arising from this lease shall first be submitted to HoroHouse mediation before escalation to legal proceedings.'],
};

export function clausesIn(lang: 'en' | 'fr', all: { heading: string; body: string }[]) {
  let translated = false;
  const rows = all.map((c) => {
    const f = lang === 'fr' ? FR[c.heading] : undefined;
    if (!f || f[2] !== c.body) return c;
    translated = true;
    return { heading: f[0], body: f[1] };
  });
  return { rows, translated };
}
