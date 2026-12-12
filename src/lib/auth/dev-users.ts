// Seeded test accounts (see supabase/seed/data/catalog.mts). A unit test keeps the two lists in sync.
export const DEV_USERS = [
  { key: 'member', email: 'member@trekkerz.test' },
  { key: 'trekker', email: 'trekker@trekkerz.test' },
  { key: 'verified', email: 'verified@trekkerz.test' },
  { key: 'expert', email: 'expert@trekkerz.test' },
  { key: 'operator', email: 'operator@trekkerz.test' },
  { key: 'moderator', email: 'moderator@trekkerz.test' },
  { key: 'admin', email: 'admin@trekkerz.test' },
] as const;

export type DevUserKey = (typeof DEV_USERS)[number]['key'];
