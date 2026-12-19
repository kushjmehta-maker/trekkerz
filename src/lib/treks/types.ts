import type { Money } from '@/lib/money';
import type { ElevationProfile } from './profile';

/** Summary of a published trek, used by listings, filters, comparisons and the sitemap. */
export interface TrekSummary {
  id: string;
  slug: string;
  name: string;
  summary: string;
  difficulty: number;
  maxAltitudeM: number | null;
  durationDays: number | null;
  distanceKm: number | null;
  bestMonths: number[];
  isSample: boolean;
  regionName: string;
  regionSlug: string;
  updatedAt: string;
  /** Cheapest open batch that has not started yet, if any. */
  fromPrice: Money | null;
  upcomingBatches: number;
  /** Overnight altitudes in metres, start first, for the ridge drawing. Null when the itinerary lacks them. */
  ridge?: number[] | null;
}

export interface EmergencyInfo {
  numbers: Array<{ label: string; number: string }>;
  note: string;
}

export interface TrekDay {
  dayNumber: number;
  title: string;
  distanceKm: number | null;
  startAltM: number | null;
  endAltM: number | null;
  description: string | null;
}

export interface TrekGearItem {
  name: string;
  category: string;
  required: boolean;
  note: string | null;
}

/** GeoJSON position: [lng, lat] or [lng, lat, elevation m]. */
export type Position = number[];

export interface TrekDetail extends TrekSummary {
  startPointName: string | null;
  startLngLat: [number, number] | null;
  permitsText: string | null;
  accessText: string | null;
  medicalHelpText: string | null;
  networkText: string | null;
  safetyNotes: string | null;
  region: { name: string; slug: string; emergency: EmergencyInfo };
  days: TrekDay[];
  gear: TrekGearItem[];
  /** Line to draw on the map (simplified): the verified GPX track if there is one, otherwise the route. */
  line: Position[] | null;
  lineSource: 'track' | 'route' | null;
  /** From the full-resolution GPX track when available, otherwise from itinerary altitudes. */
  profile: ElevationProfile | null;
  gpxDownloadUrl: string | null;
}
