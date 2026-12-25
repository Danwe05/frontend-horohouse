// Names shared by several admin pages.
import type { Tx } from './kit';

export const ROLES = ['registered_user', 'student', 'host', 'landlord', 'agent', 'admin'] as const;
const ROLE: Record<string, [string, string]> = {
  registered_user: ['Guest', 'Voyageur'], guest: ['Not signed up', 'Non inscrit'], student: ['Student', 'Étudiant'], host: ['Host', 'Hôte'],
  landlord: ['Landlord', 'Propriétaire'], agent: ['Agent', 'Agent'], admin: ['Admin', 'Admin'],
};
const MANY: Record<string, [string, string]> = {
  registered_user: ['Guests', 'Voyageurs'], student: ['Students', 'Étudiants'], host: ['Hosts', 'Hôtes'], landlord: ['Landlords', 'Propriétaires'], agent: ['Agents', 'Agents'], admin: ['Admins', 'Admins'],
};
export const roleName = (r: string | undefined, tx: Tx) => { const x = ROLE[r ?? '']; return x ? tx(...x) : r ?? '–'; };
export const rolesName = (r: string, tx: Tx) => { const x = MANY[r]; return x ? tx(...x) : r; };

// What people pick when they report a listing or a person (the server keeps the English words)
const REASON: Record<string, string> = {
  'Inaccurate or misleading': 'Inexacte ou trompeuse', 'Not a real place': 'Lieu qui n’existe pas', 'Fraud or scam': 'Fraude ou arnaque', 'Asked to pay outside HoroHouse': 'Paiement demandé hors HoroHouse',
  'Offensive content': 'Contenu offensant', 'Something else': 'Autre chose', 'Harassment or threats': 'Harcèlement ou menaces', 'Hate or discrimination': 'Haine ou discrimination',
  'Sexual or inappropriate content': 'Contenu sexuel ou déplacé', 'Scam or asked to pay outside HoroHouse': 'Arnaque ou paiement demandé hors HoroHouse', Spam: 'Spam',
  'Pretends to be someone else': 'Se fait passer pour quelqu’un d’autre', 'Another problem': 'Autre problème',
};
export const reasonName = (r: string, tx: Tx) => tx(r, REASON[r] ?? r);
