// Scholarships for students, the same data and rules as the app
// (app/services/scholarships.service.ts and components/student/scholarship-utils.ts).
import apiClient from '@/lib/api';

export type ScholarshipLevel = 'bachelor' | 'master' | 'phd' | 'diploma';
export const SCHOLARSHIP_LEVELS: ScholarshipLevel[] = ['bachelor', 'master', 'phd', 'diploma'];

export interface Scholarship {
  _id: string;
  title: string;
  provider: string;
  providerType?: string;
  description?: string;
  levels: ScholarshipLevel[];
  fields: string[];
  destinationCountry: string;
  destinationCity?: string;
  eligibleNationalities: string[];
  coverage: { fullyFunded?: boolean; tuition?: boolean; housing?: boolean; allowance?: boolean; flights?: boolean; amountText?: string };
  deadline: string | null;
  daysLeft: number | null;
  language?: string;
  requirements: string[];
  documents: string[];
  applyUrl: string;
  sourceUrl?: string;
  lastCheckedAt?: string;
  createdAt?: string;
  isPublished: boolean;
  saved: boolean;
  match?: boolean;
}

export interface ScholarshipQuery {
  level?: ScholarshipLevel; field?: string; country?: string; fullyFunded?: boolean; withinDays?: number;
  q?: string; matched?: boolean; page?: number; limit?: number;
}

const unwrap = (r: any) => (r && !Array.isArray(r) && typeof r === 'object' && r.data !== undefined && r.items === undefined ? r.data : r);
const call = async (method: string, url: string, params?: any, data?: any) =>
  unwrap(await apiClient.request({ method, url, ...(params ? { params } : {}), ...(data !== undefined ? { data } : {}) }));
const clean = (q: Record<string, any>) =>
  Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== false));

export const scholarshipsApi = {
  list: (q: ScholarshipQuery): Promise<{ items: Scholarship[]; total: number }> => call('GET', '/scholarships', clean(q)),
  saved: (): Promise<Scholarship[]> => call('GET', '/scholarships/saved'),
  summary: (): Promise<{ open: number; closingSoon: number; next: Scholarship[] }> => call('GET', '/scholarships/summary'),
  get: (id: string): Promise<Scholarship> => call('GET', `/scholarships/${id}`),
  save: (id: string) => call('POST', `/scholarships/${id}/save`, undefined, {}),
  unsave: (id: string) => call('DELETE', `/scholarships/${id}/save`),
  myProfile: async (): Promise<{ studyLevel?: string; faculty?: string } | null> => {
    try { return await call('GET', '/student-profiles/me'); } catch { return null; }
  },
  // Admin
  adminList: (q: { q?: string; status?: 'published' | 'draft' | 'expired' } = {}): Promise<Scholarship[]> => call('GET', '/scholarships/admin/all', clean(q)),
  create: (body: Partial<Scholarship> & { markChecked?: boolean }) => call('POST', '/scholarships/admin', undefined, body),
  update: (id: string, body: Partial<Scholarship> & { markChecked?: boolean }) => call('PATCH', `/scholarships/admin/${id}`, undefined, body),
  remove: (id: string) => call('DELETE', `/scholarships/admin/${id}`),
};

/** The student's level from their profile (L1…PhD, BTS) → scholarship levels */
export function levelsForStudy(studyLevel?: string): ScholarshipLevel[] {
  const v = String(studyLevel ?? '').toUpperCase();
  if (/^L[1-3]$/.test(v)) return ['bachelor'];
  if (v === 'BTS') return ['diploma', 'bachelor'];
  if (/^M[12]$/.test(v)) return ['master'];
  if (v === 'PHD') return ['phd'];
  return [];
}

// The document checklist stays in this browser, as it stays on the phone in the app.
const docsKey = (id: string) => `scholarship_docs_${id}`;
export function loadDocs(id: string): number[] {
  try {
    const arr = JSON.parse(localStorage.getItem(docsKey(id)) ?? '[]');
    return Array.isArray(arr) ? arr.filter((n) => Number.isInteger(n)) : [];
  } catch { return []; }
}
export function saveDocs(id: string, done: number[]) {
  try { localStorage.setItem(docsKey(id), JSON.stringify(done)); } catch { /* not critical */ }
}

export const SCH_TEXT = {
  en: {
    title: 'Scholarships', subtitle: 'Grants to study in Cameroon and abroad, from official sources.',
    matched: 'For you', all: 'All', saved: 'Saved', search: 'Search by name, country or field',
    fullyFunded: 'Fully funded', levels: { bachelor: 'Bachelor', master: 'Master', phd: 'PhD', diploma: 'Diploma / BTS' } as Record<ScholarshipLevel, string>,
    within30: 'Within 30 days', within90: 'Within 3 months', fieldPh: 'Field, e.g. Engineering, Medicine', clear: 'Clear filters',
    matchedNote: 'Sorted by how well they fit your level and field of study in your student profile.',
    savedNote: 'We remind you 14 days and 3 days before each deadline.',
    open: (n: number) => `${n} scholarship${n === 1 ? '' : 's'} open`, soon: (n: number) => `${n} close${n === 1 ? 's' : ''} in the next 30 days`,
    openAllYear: 'Open all year', closesToday: 'Closes today', daysLeft: (n: number) => `${n} day${n === 1 ? '' : 's'} left`,
    cov: { tuition: 'Tuition', housing: 'Housing', allowance: 'Allowance', flights: 'Flights' } as Record<string, string>,
    covLong: { tuition: 'Tuition fees', housing: 'Housing', allowance: 'Monthly allowance', flights: 'Travel / flights' } as Record<string, string>,
    goodMatch: 'Good match for you', saveIt: 'Save', unsave: 'Remove from saved', newTag: 'New',
    emptySaved: 'Tap the heart on a scholarship to save it and get deadline reminders.', emptyFiltered: 'Nothing matches these filters yet.',
    empty: 'No open scholarships yet. New ones are added regularly.', failed: 'Couldn’t load scholarships.', retry: 'Try again', more: 'Show more',
    profileBanner: 'Add your level and field of study for better matches.', completeProfile: 'Complete my student profile',
    week: 'This week', month: 'This month', later: 'Later',
    deadline: 'Deadline', closesOn: (d: string) => `Closes ${d}`, glance: 'At a glance', amount: 'Amount', country: 'Country', language: 'Language',
    covers: 'What it covers', seePage: 'See the official page for what it pays.', eligible: 'Am I eligible?', any: 'Any',
    eLevel: 'Level', eField: 'Field of study', eNat: 'Nationality',
    eLevelAny: 'Any level', eLevelUnknown: (l: string) => `For ${l}. Add your level to your profile.`, eLevelOk: (l: string) => `Your level (${l}) fits`, eLevelNo: (l: string) => `Only for ${l}`,
    eFieldAny: 'Any field of study', eFieldUnknown: (f: string) => `For ${f}. Add your field to your profile.`, eFieldOk: (f: string) => `Your field (${f}) is listed`, eFieldCheck: (f: string) => `Listed fields: ${f}. Check yours qualifies.`,
    eNatAny: 'Open to all nationalities', eNatList: (l: string) => `Open to: ${l}`,
    requirements: 'Other requirements', documents: 'Documents to prepare', docsPrivate: 'Your ticks stay in this browser.',
    docsProgress: (d: number, t: number) => `${d}/${t} documents ready`,
    checked: (d: string) => `Details checked on ${d}. Always confirm on the official page before applying.`,
    apply: 'Apply on the official page', homes: (c: string) => `Homes in ${c}`, homesSub: 'Find a place near your future campus.',
    back: 'Scholarships', notFound: 'This scholarship couldn’t be loaded.', signIn: 'Sign in to save scholarships',
  },
  fr: {
    title: 'Bourses', subtitle: 'Des bourses pour étudier au Cameroun et à l’étranger, issues de sources officielles.',
    matched: 'Pour vous', all: 'Toutes', saved: 'Enregistrées', search: 'Rechercher par nom, pays ou filière',
    fullyFunded: 'Entièrement financée', levels: { bachelor: 'Licence', master: 'Master', phd: 'Doctorat', diploma: 'Diplôme / BTS' } as Record<ScholarshipLevel, string>,
    within30: 'Sous 30 jours', within90: 'Sous 3 mois', fieldPh: 'Filière, ex. Ingénierie, Médecine', clear: 'Effacer les filtres',
    matchedNote: 'Triées selon votre niveau et votre filière indiqués dans votre profil étudiant.',
    savedNote: 'Nous vous rappelons chaque date limite 14 jours et 3 jours avant.',
    open: (n: number) => `${n} bourse${n === 1 ? '' : 's'} ouverte${n === 1 ? '' : 's'}`, soon: (n: number) => `${n} ferme${n === 1 ? '' : 'nt'} dans les 30 prochains jours`,
    openAllYear: 'Ouverte toute l’année', closesToday: 'Clôture aujourd’hui', daysLeft: (n: number) => `Plus que ${n} jour${n === 1 ? '' : 's'}`,
    cov: { tuition: 'Frais de scolarité', housing: 'Logement', allowance: 'Allocation', flights: 'Billets' },
    covLong: { tuition: 'Frais de scolarité', housing: 'Logement', allowance: 'Allocation mensuelle', flights: 'Voyage / billets d’avion' },
    goodMatch: 'Correspond à votre profil', saveIt: 'Enregistrer', unsave: 'Retirer des enregistrées', newTag: 'Nouveau',
    emptySaved: 'Touchez le cœur d’une bourse pour l’enregistrer et recevoir des rappels.', emptyFiltered: 'Aucune bourse ne correspond à ces filtres pour l’instant.',
    empty: 'Aucune bourse ouverte pour l’instant. De nouvelles sont ajoutées régulièrement.', failed: 'Impossible de charger les bourses.', retry: 'Réessayer', more: 'Voir plus',
    profileBanner: 'Ajoutez votre niveau et votre filière pour de meilleures suggestions.', completeProfile: 'Compléter mon profil étudiant',
    week: 'Cette semaine', month: 'Ce mois-ci', later: 'Plus tard',
    deadline: 'Date limite', closesOn: (d: string) => `Clôture le ${d}`, glance: 'En bref', amount: 'Montant', country: 'Pays', language: 'Langue',
    covers: 'Ce qu’elle couvre', seePage: 'Voir la page officielle pour le montant.', eligible: 'Suis-je éligible ?', any: 'Toutes',
    eLevel: 'Niveau', eField: 'Filière', eNat: 'Nationalité',
    eLevelAny: 'Tous niveaux', eLevelUnknown: (l: string) => `Pour ${l}. Ajoutez votre niveau à votre profil.`, eLevelOk: (l: string) => `Votre niveau (${l}) correspond`, eLevelNo: (l: string) => `Seulement pour ${l}`,
    eFieldAny: 'Toutes filières', eFieldUnknown: (f: string) => `Pour ${f}. Ajoutez votre filière à votre profil.`, eFieldOk: (f: string) => `Votre filière (${f}) est concernée`, eFieldCheck: (f: string) => `Filières indiquées : ${f}. Vérifiez que la vôtre est acceptée.`,
    eNatAny: 'Ouverte à toutes les nationalités', eNatList: (l: string) => `Ouverte à : ${l}`,
    requirements: 'Autres conditions', documents: 'Documents à préparer', docsPrivate: 'Vos coches restent dans ce navigateur.',
    docsProgress: (d: number, t: number) => `${d}/${t} documents prêts`,
    checked: (d: string) => `Informations vérifiées le ${d}. Confirmez toujours sur la page officielle avant de postuler.`,
    apply: 'Postuler sur la page officielle', homes: (c: string) => `Logements à ${c}`, homesSub: 'Trouvez un logement près de votre futur campus.',
    back: 'Bourses', notFound: 'Impossible de charger cette bourse.', signIn: 'Connectez-vous pour enregistrer des bourses',
  },
};
export const schText = (language: string) => (language === 'fr' ? SCH_TEXT.fr : SCH_TEXT.en);

export function deadlineLabel(s: Scholarship, T: ReturnType<typeof schText>) {
  if (s.daysLeft === null) return T.openAllYear;
  if (s.daysLeft <= 0) return T.closesToday;
  return T.daysLeft(s.daysLeft);
}
