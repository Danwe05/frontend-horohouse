// Same list as the app (app/constants/campuses.ts): keep both the same, the name must match
// exactly for students to find a home by campus.
// Universities and higher schools in Cameroon, for student housing: landlords pick the
// nearest one (the distance is worked out from the home's map pin) and students search by it.
// The name is what's saved on a listing (studentDetails.nearestCampus), so keep names stable.
// Coordinates: most were checked against OpenStreetMap (November 2026). Still approximate,
// as the map didn't have them: UY1, UY2 Soa, IRIC, SUP'PTIC, ENAM, PKFokam, CATUC, ENSPM, UGa;
// and UCAC and IUC, which have two campuses each.

export interface Campus {
  id: string;
  name: string;
  short: string;
  city: string;
  lat: number;
  lng: number;
}

export const CAMPUSES: Campus[] = [
  { id: 'uy1', name: 'Université de Yaoundé I', short: 'UY1', city: 'Yaoundé', lat: 3.8607, lng: 11.4999 },
  { id: 'ensp', name: 'École Nationale Supérieure Polytechnique', short: 'Polytechnique', city: 'Yaoundé', lat: 3.8624, lng: 11.5002 },
  { id: 'uy2', name: 'Université de Yaoundé II (Soa)', short: 'UY2 Soa', city: 'Soa', lat: 3.9790, lng: 11.5975 },
  { id: 'ucac', name: 'Université Catholique d’Afrique Centrale', short: 'UCAC', city: 'Yaoundé', lat: 3.8270, lng: 11.5380 },
  { id: 'iai', name: 'IAI-Cameroun (Institut Africain d’Informatique)', short: 'IAI', city: 'Yaoundé', lat: 3.8137, lng: 11.5585 },
  { id: 'ens-yde', name: 'École Normale Supérieure de Yaoundé', short: 'ENS Yaoundé', city: 'Yaoundé', lat: 3.8609, lng: 11.5097 },
  { id: 'fmsb', name: 'Faculté de Médecine et des Sciences Biomédicales', short: 'FMSB', city: 'Yaoundé', lat: 3.8614, lng: 11.4961 },
  { id: 'esstic', name: 'ESSTIC (Sciences et Techniques de l’Information et de la Communication)', short: 'ESSTIC', city: 'Yaoundé', lat: 3.8589, lng: 11.5019 },
  { id: 'iric', name: 'IRIC (Institut des Relations Internationales du Cameroun)', short: 'IRIC', city: 'Yaoundé', lat: 3.8580, lng: 11.5060 },
  { id: 'enspt', name: 'École Nationale Supérieure des Postes et Télécommunications', short: 'SUP’PTIC', city: 'Yaoundé', lat: 3.8540, lng: 11.5180 },
  { id: 'enam', name: 'ENAM (École Nationale d’Administration et de Magistrature)', short: 'ENAM', city: 'Yaoundé', lat: 3.8890, lng: 11.5090 },
  { id: 'upac', name: 'Université Protestante d’Afrique Centrale', short: 'UPAC', city: 'Yaoundé', lat: 3.8783, lng: 11.5225 },
  { id: 'pkfokam', name: 'PKFokam Institute of Excellence', short: 'PKFokam', city: 'Yaoundé', lat: 3.8820, lng: 11.4880 },
  { id: 'ictu', name: 'The ICT University', short: 'ICT U', city: 'Yaoundé', lat: 3.9529, lng: 11.5167 },
  { id: 'udo', name: 'Université de Douala', short: 'UDo', city: 'Douala', lat: 4.0564, lng: 9.7437 },
  { id: 'essec', name: 'ESSEC Douala', short: 'ESSEC', city: 'Douala', lat: 4.0556, lng: 9.7349 },
  { id: 'iuc', name: 'Institut Universitaire de la Côte', short: 'IUC', city: 'Douala', lat: 4.0900, lng: 9.7800 },
  { id: 'iut-dla', name: 'IUT de Douala', short: 'IUT Douala', city: 'Douala', lat: 4.0557, lng: 9.7451 },
  { id: 'enset-dla', name: 'ENSET de Douala', short: 'ENSET', city: 'Douala', lat: 4.0569, lng: 9.7434 },
  { id: 'sjerome', name: 'Université Catholique Saint Jérôme de Douala', short: 'Saint Jérôme', city: 'Douala', lat: 4.0422, lng: 9.6918 },
  { id: 'ub', name: 'University of Buea', short: 'UB', city: 'Buea', lat: 4.1487, lng: 9.2865 },
  { id: 'uds', name: 'Université de Dschang', short: 'UDs', city: 'Dschang', lat: 5.4409, lng: 10.0712 },
  { id: 'udm', name: 'Université des Montagnes', short: 'UdM', city: 'Bangangté', lat: 5.1343, lng: 10.5894 },
  { id: 'iut-fv', name: 'IUT Fotso Victor de Bandjoun', short: 'IUT FV', city: 'Bandjoun', lat: 5.3543, lng: 10.4261 },
  { id: 'ubda', name: 'University of Bamenda', short: 'UBa', city: 'Bambili', lat: 6.0125, lng: 10.2580 },
  { id: 'catuc', name: 'Catholic University of Cameroon, Bamenda', short: 'CATUC', city: 'Bamenda', lat: 5.9600, lng: 10.1500 },
  { id: 'un', name: 'Université de Ngaoundéré', short: 'UN', city: 'Ngaoundéré', lat: 7.4185, lng: 13.5433 },
  { id: 'um', name: 'Université de Maroua', short: 'UMa', city: 'Maroua', lat: 10.5871, lng: 14.3201 },
  { id: 'enspm', name: 'École Nationale Supérieure Polytechnique de Maroua', short: 'ENSPM', city: 'Maroua', lat: 10.6200, lng: 14.3500 },
  { id: 'ubt', name: 'Université de Bertoua', short: 'UBt', city: 'Bertoua', lat: 4.5880, lng: 13.6724 },
  { id: 'ueb', name: 'Université d’Ebolowa', short: 'UEb', city: 'Ebolowa', lat: 2.8671, lng: 11.1804 },
  { id: 'ug', name: 'Université de Garoua', short: 'UGa', city: 'Garoua', lat: 9.3000, lng: 13.4000 },
];

export const campusById = (id?: string | null) => CAMPUSES.find((c) => c.id === id) ?? null;
export const campusByName = (name?: string | null) => CAMPUSES.find((c) => c.name === name) ?? null;

/** Straight-line distance in metres */
export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

/**
 * Distance and times from a home to a campus. Streets aren't straight lines, so walking
 * uses 1.3× the straight distance at 80 m a minute, and a taxi or moto about 400 m a minute.
 */
export function campusTrip(home: { lat: number; lng: number }, campus: Campus) {
  const meters = distanceMeters(home, campus);
  const road = meters * 1.3;
  return {
    campusProximityMeters: meters,
    walkingMinutes: Math.max(1, Math.round(road / 80)),
    taxiMinutes: Math.max(1, Math.round(road / 400)),
  };
}

/** "350 m" or "2.4 km" */
export function formatDistance(meters: number, locale = 'en'): string {
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`;
  return `${(meters / 1000).toLocaleString(locale, { maximumFractionDigits: 1 })} km`;
}
