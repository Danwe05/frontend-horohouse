'use client';

// Homes for students: the campus, water and light, rules and rent terms.
import { TimeInput } from '@/components/ui/controls';
import { useAppText } from '@/lib/app-text';
import { CAMPUSES, campusByName, campusTrip, distanceMeters, formatDistance } from '@/lib/campuses';
import { field } from '@/components/account/ui';
import type { Student } from '@/lib/listing-form';
import { Block, Labeled, Num, Pick, SwitchRow } from './parts';

type Pairs = [string, string][];
const TEXT = {
  en: {
    on: 'Offer it to students', onSub: 'It shows in the student search, with the distance to the campus.', campus: 'Nearest campus', choose: 'Choose', campusSub: 'Nearest first. Distance and times come from your pin.', far: 'Distance', walk: 'On foot', taxi: 'By taxi or moto', setup: 'Water, light and furniture',
    water: 'Water', waters: [['camwater', 'Camwater'], ['borehole', 'Borehole'], ['camwater_and_borehole', 'Camwater and borehole'], ['well', 'Well'], ['tanker', 'Tanker']] as Pairs, light: 'When the power is out', lights: [['none', 'Nothing'], ['solar', 'Solar'], ['generator', 'Generator'], ['solar_and_generator', 'Solar and generator']] as Pairs,
    furniture: 'Furniture', furnitures: [['unfurnished', 'Unfurnished'], ['semi_furnished', 'Bed and wardrobe'], ['furnished', 'Furnished']] as Pairs, rules: 'Rules and security', who: 'Who can rent', whos: [['none', 'Everyone'], ['women_only', 'Women only'], ['men_only', 'Men only']] as Pairs, curfew: 'Gate closes at', optional: 'Optional',
    visitors: 'Visitors allowed', cooking: 'Cooking allowed', gate: 'Gated compound', guard: 'Night watchman', fence: 'Fence', terms: 'Rent', advance: 'Months to pay in advance', months: 'months', scheme: 'Accepts to be paid in instalments', free: 'Beds free', total: 'Beds in all', each: 'Rent per person, per month',
  },
  fr: {
    on: 'Le proposer aux étudiants', onSub: 'Il apparaît dans la recherche étudiante, avec la distance du campus.', campus: 'Campus le plus proche', choose: 'Choisir', campusSub: 'Le plus proche d’abord. Distance et temps viennent de votre repère.', far: 'Distance', walk: 'À pied', taxi: 'En taxi ou moto', setup: 'Eau, courant et meubles',
    water: 'Eau', waters: [['camwater', 'Camwater'], ['borehole', 'Forage'], ['camwater_and_borehole', 'Camwater et forage'], ['well', 'Puits'], ['tanker', 'Citerne']] as Pairs, light: 'Quand le courant est coupé', lights: [['none', 'Rien'], ['solar', 'Solaire'], ['generator', 'Groupe électrogène'], ['solar_and_generator', 'Solaire et groupe']] as Pairs,
    furniture: 'Meubles', furnitures: [['unfurnished', 'Non meublé'], ['semi_furnished', 'Lit et armoire'], ['furnished', 'Meublé']] as Pairs, rules: 'Règles et sécurité', who: 'Qui peut louer', whos: [['none', 'Tout le monde'], ['women_only', 'Femmes seulement'], ['men_only', 'Hommes seulement']] as Pairs, curfew: 'Fermeture du portail', optional: 'Facultatif',
    visitors: 'Visites autorisées', cooking: 'Cuisine autorisée', gate: 'Concession fermée', guard: 'Gardien de nuit', fence: 'Clôture', terms: 'Loyer', advance: 'Mois à payer d’avance', months: 'mois', scheme: 'Accepte d’être payé en plusieurs fois', free: 'Lits libres', total: 'Lits en tout', each: 'Loyer par personne et par mois',
  },
};

export function StudentFields({ value: v, onChange, home }: { value: Student; onChange: (s: Student) => void; home: { lat: number; lng: number } | null }) {
  const { lang, locale } = useAppText();
  const T = TEXT[lang];
  const set = (x: Partial<Student>) => onChange({ ...v, ...x });
  const num = (k: keyof Student) => (n: number) => set({ [k]: n || undefined } as Partial<Student>);
  const near = CAMPUSES.map((c) => ({ c, d: home ? distanceMeters(home, c) : 0 })).sort((a, b) => a.d - b.d);
  const known = !v.nearestCampus || !!campusByName(v.nearestCampus);
  return (
    <div>
      <div className="mb-8 rounded-[24px] border border-line px-5"><SwitchRow label={T.on} sub={T.onSub} on={v.enabled} onChange={(enabled) => set({ enabled })} /></div>
      {v.enabled && (
        <>
          <Block title={T.campus}>
            {/* The same list students search by, so the name always matches */}
            <Pick label={T.campusSub} value={v.nearestCampus ?? ''} empty={T.choose} onChange={(name) => { const c = campusByName(name); set({ nearestCampus: name || undefined, ...(c && home ? campusTrip(home, c) : {}) }); }}
              options={[...(known ? [] : [[v.nearestCampus!, v.nearestCampus!] as [string, string]]), ...near.map(({ c, d }): [string, string] => [c.name, `${c.name}, ${c.city}${home ? ` (${formatDistance(d, locale)})` : ''}`])]} />
            {!!v.nearestCampus && (
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Num label={T.far} unit="m" value={v.campusProximityMeters ?? 0} onChange={num('campusProximityMeters')} />
                <Num label={T.walk} unit="min" value={v.walkingMinutes ?? 0} onChange={num('walkingMinutes')} />
                <Num label={T.taxi} unit="min" value={v.taxiMinutes ?? 0} onChange={num('taxiMinutes')} />
              </div>
            )}
          </Block>
          <Block title={T.setup}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Pick label={T.water} value={v.waterSource ?? ''} empty={T.choose} options={T.waters} onChange={(x) => set({ waterSource: x || undefined })} />
              <Pick label={T.light} value={v.electricityBackup ?? ''} empty={T.choose} options={T.lights} onChange={(x) => set({ electricityBackup: x || undefined })} />
              <Pick label={T.furniture} value={v.furnishingStatus ?? ''} empty={T.choose} options={T.furnitures} onChange={(x) => set({ furnishingStatus: x || undefined })} />
            </div>
          </Block>
          <Block title={T.rules}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Pick label={T.who} value={v.genderRestriction ?? ''} empty={T.choose} options={T.whos} onChange={(x) => set({ genderRestriction: x || undefined })} />
              <Labeled label={T.curfew} hint={T.optional}><TimeInput value={v.curfewTime ?? ''} onChange={(e) => set({ curfewTime: e.target.value || undefined })} className={field} /></Labeled>
            </div>
            <div className="mt-3">
              <SwitchRow label={T.visitors} on={!!v.visitorsAllowed} onChange={(x) => set({ visitorsAllowed: x })} />
              <SwitchRow label={T.cooking} on={!!v.cookingAllowed} onChange={(x) => set({ cookingAllowed: x })} />
              <SwitchRow label={T.gate} on={!!v.hasGatedCompound} onChange={(x) => set({ hasGatedCompound: x })} />
              <SwitchRow label={T.guard} on={!!v.hasNightWatchman} onChange={(x) => set({ hasNightWatchman: x })} />
              <SwitchRow label={T.fence} on={!!v.hasFence} onChange={(x) => set({ hasFence: x })} />
            </div>
          </Block>
          <Block title={T.terms}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Num label={T.advance} unit={T.months} max={12} value={v.maxAdvanceMonths ?? 0} onChange={num('maxAdvanceMonths')} />
              <Num label={T.each} hint={T.optional} unit="FCFA" value={v.pricePerPersonMonthly ?? 0} onChange={num('pricePerPersonMonthly')} />
              <Num label={T.free} hint={T.optional} max={500} value={v.availableBeds ?? 0} onChange={num('availableBeds')} />
              <Num label={T.total} hint={T.optional} max={500} value={v.totalBeds ?? 0} onChange={num('totalBeds')} />
            </div>
            <div className="mt-3"><SwitchRow label={T.scheme} on={!!v.acceptsRentAdvanceScheme} onChange={(x) => set({ acceptsRentAdvanceScheme: x })} /></div>
          </Block>
        </>
      )}
    </div>
  );
}
