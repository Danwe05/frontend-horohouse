import type { ArtName } from '@/components/brand/Art';
import type { Kind, State } from '@/lib/admin-map';

/** The same illustrations as the site's menu */
export const KIND_ART: Record<Kind, ArtName> = { stay: 'suitcase', hotel: 'hotel', rent: 'key', hall: 'balloons', old: 'house' };
export const DOT: Record<State, string> = { online: '#0B8A3E', pending: '#E07A00', rejected: '#C13515', hidden: '#8A8A8A' };
