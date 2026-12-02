/** Standings rows and tier helpers of the ladder, owned by design/TECHNICAL.md section 6. */
export type Place = { voice: string; place: number; tier: string };
export type Standing = { subject: string; title: string; 'fused-milli': number | null; 'tier-label': string; 'strength-milli': number | null;
  'prior-milli': number | null; 'prior-label': string; 'prior-source': string; comparisons: number; split: boolean; certainty: string;
  'low-milli': number; 'high-milli': number; places: Place[] };
export const TIERS = ['S', 'A', 'B', 'C', 'D', 'E', 'F'];
/** The participant's own newest place: the last `self` place, or '' when unplaced. */
export const ownTier = (row: Standing): string => row.places.filter(place => place.voice === 'self').at(-1)?.tier ?? '';
const milli = (value: number | null) => value === null ? '–' : (value / 1000).toFixed(3);
export const fusedText = (row: Standing) => row['fused-milli'] === null ? 'no signal' : milli(row['fused-milli']);
export const bandText = (row: Standing) => `${milli(row['low-milli'])} to ${milli(row['high-milli'])}`;
export const strengthText = milli;
