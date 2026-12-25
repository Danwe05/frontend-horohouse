// The settings pages under /account, in the order they are listed.
import type { IconName } from '@/components/brand/ArtIcon';

export const SECTIONS = [
  { key: 'personal-info', art: 'idcard', en: ['Personal information', 'Name, email, phone and photo'], fr: ['Informations personnelles', 'Nom, e-mail, téléphone et photo'] },
  { key: 'security', art: 'lock', en: ['Login & security', 'Password and signed-in devices'], fr: ['Connexion et sécurité', 'Mot de passe et appareils connectés'] },
  { key: 'identity', art: 'shield', en: ['Identity check', 'Get the verified badge'], fr: ['Vérification d’identité', 'Obtenez le badge vérifié'] },
  { key: 'payments', art: 'coins', en: ['Payments', 'Mobile Money numbers and history'], fr: ['Paiements', 'Numéros Mobile Money et historique'] },
  { key: 'notifications', art: 'bell', en: ['Notifications', 'What HoroHouse sends to your phone'], fr: ['Notifications', 'Ce que HoroHouse envoie sur votre téléphone'] },
  { key: 'preferences', art: 'sliders', en: ['Search preferences', 'Cities, budget and kinds of homes'], fr: ['Préférences de recherche', 'Villes, budget et types de logements'] },
  { key: 'student', art: 'cap', en: ['Student profile', 'Your student card and campus'], fr: ['Profil étudiant', 'Votre carte d’étudiant et votre campus'] },
  { key: 'privacy', art: 'people', en: ['Privacy', 'Blocked people and your data'], fr: ['Confidentialité', 'Personnes bloquées et vos données'] },
  { key: 'close', art: 'clock', en: ['Pause or delete', 'History, pausing or deleting your account'], fr: ['Pause ou suppression', 'Historique, pause ou suppression du compte'] },
] as const satisfies readonly { key: string; art: IconName; en: readonly [string, string]; fr: readonly [string, string] }[];

/** Hosting and listing accounts have no student profile, as in the app */
export const mayStudy = (role?: string) => ['student', 'registered_user', 'guest'].includes(String(role));

export type SectionKey = (typeof SECTIONS)[number]['key'];

