// Which town a listing is really in. The same rules as the API's src/common/city.util.ts: map services
// often save a district or a region ("communauté urbaine de yaoundé", "rond-point express") as the town.
type Town = [name: string, lat?: number, lng?: number];
const TOWNS: Town[] = [
  ['Yaoundé', 3.848, 11.5021], ['Douala', 4.0511, 9.7679], ['Bafoussam', 5.4781, 10.4179], ['Bamenda', 5.9631, 10.1591],
  ['Garoua', 9.3014, 13.3977], ['Maroua', 10.591, 14.3159], ['Ngaoundéré', 7.3277, 13.5847], ['Bertoua', 4.5773, 13.6846],
  ['Ebolowa', 2.9, 11.15], ['Kribi', 2.9373, 9.9077], ['Limbe', 4.0244, 9.2149], ['Buea', 4.1537, 9.2423], ['Kumba', 4.6363, 9.4469],
  ['Dschang', 5.4437, 10.0533], ['Édéa', 3.8, 10.1333], ['Nkongsamba', 4.9547, 9.9404], ['Mbalmayo', 3.5167, 11.5],
  // Known by name only: they sit next to a bigger one, which must not swallow them
  ['Soa'], ['Akonolinga'], ['Dibombari'], ['Obala'], ['Mbankomo'], ['Mfou'], ['Tiko'], ['Sangmélima'], ['Foumban'], ['Mbouda'],
  ['Bafang'], ['Bangangté'], ['Foumbot'], ['Kousséri'], ['Meiganga'], ['Batouri'], ['Abong-Mbang'], ['Bafia'], ['Éséka'], ['Wum'],
  ['Kumbo'], ['Mamfe'], ['Tibati'], ['Yagoua'], ['Mokolo'], ['Guider'], ['Kaélé'], ['Loum'], ['Mbanga'], ['Manjo'], ['Melong'],
  ['Yabassi'], ['Campo'], ['Ambam'], ['Nanga Eboko'], ['Monatélé'], ['Idenau'], ['Muyuka'],
];
const NEAR_KM = 15;

/** "Éssos " → "essos": small letters, no accents, single spaces */
export const plainText = (s: unknown) =>
  String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** "Nanga Eboko" → "nanga-eboko", for addresses */
export const slugOf = (s: unknown) => plainText(s).replace(/ /g, '-');

const KNOWN = TOWNS.map(([name, lat, lng]) => ({ name, key: plainText(name), lat, lng }));
/** The town an address names: "yaounde" → "Yaoundé" */
export const townBySlug = (slug: string): string | null => KNOWN.find((t) => t.key === plainText(slug))?.name ?? null;

/** As whole words; the last one when there are several ("Rue de Douala, Yaoundé") */
function townIn(text: unknown): string | null {
  const s = ` ${plainText(text)} `;
  let best: string | null = null, at = -1;
  for (const t of KNOWN) { const i = s.lastIndexOf(` ${t.key} `); if (i > at) { at = i; best = t.name; } }
  return best;
}
function km(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const rad = Math.PI / 180;
  const h = Math.sin(((bLat - aLat) * rad) / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(((bLng - aLng) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
/** What was given first, then the address, then the pin. Null: none of them is a town of Cameroon. */
export function townOf(p: { city?: unknown; address?: unknown; latitude?: unknown; longitude?: unknown }): string | null {
  const named = townIn(p.city) ?? townIn(p.address);
  if (named) return named;
  const lat = Number(p.latitude), lng = Number(p.longitude);
  if (!p.latitude || !p.longitude || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const near = KNOWN.flatMap((t) => (t.lat === undefined || t.lng === undefined ? [] : [{ name: t.name, d: km(lat, lng, t.lat, t.lng) }])).sort((a, b) => a.d - b.d)[0];
  return near.d <= NEAR_KM ? near.name : null;
}
