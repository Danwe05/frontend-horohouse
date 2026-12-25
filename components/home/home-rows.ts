// The home page's rows, asked for in the browser and kept a few minutes.
import apiClient from '@/lib/api';
import { toCard } from '@/lib/listing-card';
import type { Mode } from '@/lib/listing-search';
import { buildRows, type Find, type Row } from './rows-plan';
import { visitorCity } from './visitor-city';

export type { Row } from './rows-plan';

const ask: Find = async (q, limit) => {
  const d: any = await apiClient.searchProperties({ ...q, limit });
  return (Array.isArray(d?.properties) ? d.properties : []).map(toCard);
};

const FRESH = 5 * 60_000;
const kept = new Map<Mode, { at: number; rows: Promise<Row[]>; done?: Row[] }>();
/** Kept a few minutes, so going back to a tab is instant. A failed load is asked again. */
export function homeRows(mode: Mode): Promise<Row[]> {
  const k = kept.get(mode);
  if (k && Date.now() - k.at < FRESH) return k.rows;
  const entry: { at: number; rows: Promise<Row[]>; done?: Row[] } = { at: Date.now(), rows: buildRows(mode, ask, visitorCity) };
  entry.rows.then((r) => { entry.done = r; }, () => { if (kept.get(mode) === entry) kept.delete(mode); });
  kept.set(mode, entry);
  return entry.rows;
}
/** Already loaded: shown without a flash of grey */
export const readyRows = (mode: Mode): Row[] | null => { const k = kept.get(mode); return k && Date.now() - k.at < FRESH ? k.done ?? null : null; };
