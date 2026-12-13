import { cacheLife, cacheTag } from 'next/cache';
import type { Database } from '@/lib/supabase/database.types';
import { createPublicClient } from '@/lib/supabase/public';
import { tags } from './tags';

export interface GearPartner {
  id: string;
  name: string;
  city: string;
  type: Database['public']['Enums']['gear_partner_type'];
  /** Straight-line distance from the trek's start, or null for online shops. */
  distanceKm: number | null;
}

/** How far from the start (straight line) a rental shop may be to be listed. */
export const PARTNER_RADIUS_KM = 50;

export async function getGearPartnersForTrek(trekId: string): Promise<GearPartner[]> {
  'use cache';
  cacheLife('days');
  cacheTag(tags.gearPartners);

  const { data, error } = await createPublicClient().rpc('gear_partners_for_trek', {
    p_trek_id: trekId,
    p_radius_km: PARTNER_RADIUS_KM,
  });
  if (error) throw new Error(`Loading gear partners failed: ${error.message}`);
  return data.map((p) => ({
    id: p.id,
    name: p.name,
    city: p.city,
    type: p.type,
    distanceKm: p.distance_km === null ? null : Number(p.distance_km),
  }));
}
