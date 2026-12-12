import type { Database } from '@/lib/supabase/database.types';

export type Tier = Database['public']['Enums']['user_tier'];
export type StaffRole = Database['public']['Enums']['staff_role'];
export interface RoleGrant {
  role: StaffRole;
  operator_id: string | null;
}

/** Earned tiers in ascending order; mirrors the user_tier enum order used by RLS. */
export const TIERS: readonly Tier[] = ['member', 'trekker', 'verified_trekker', 'trail_expert'];

export function tierAtLeast(tier: Tier, minimum: Tier): boolean {
  return TIERS.indexOf(tier) >= TIERS.indexOf(minimum);
}

export function hasRole(roles: readonly RoleGrant[], ...wanted: StaffRole[]): boolean {
  return roles.some((r) => wanted.includes(r.role));
}

export function isStaff(roles: readonly RoleGrant[]): boolean {
  return hasRole(roles, 'moderator', 'admin');
}

export function operatorIds(roles: readonly RoleGrant[]): string[] {
  return roles.filter((r) => r.role === 'operator_admin' && r.operator_id).map((r) => r.operator_id!);
}

export type Area = 'operator' | 'admin';

/** Which staff role each restricted area needs. UI only; RLS enforces the same rules in the database. */
export const AREA_ROLES: Record<Area, StaffRole[]> = {
  operator: ['operator_admin'],
  admin: ['moderator', 'admin'],
};

export function canAccessArea(roles: readonly RoleGrant[], area: Area): boolean {
  return hasRole(roles, ...AREA_ROLES[area]);
}

/** Trail experts and staff review trek edits and new pages. The database enforces the same rule. */
export function canReviewContent(roles: readonly RoleGrant[], tier: Tier): boolean {
  return isStaff(roles) || tierAtLeast(tier, 'trail_expert');
}

/** Operator admins manage their own operators; staff can manage any. */
export function canManageOperator(roles: readonly RoleGrant[], operatorId: string): boolean {
  return operatorIds(roles).includes(operatorId) || isStaff(roles);
}
