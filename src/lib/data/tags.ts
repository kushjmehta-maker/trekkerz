/** Cache tags shared by cached reads and the server actions that invalidate them. */
export const tags = {
  treks: 'treks',
  batches: 'batches',
  regions: 'regions',
  operators: 'operators',
  gearPartners: 'gear-partners',
  operator: (slug: string) => `operator:${slug}`,
  trek: (slug: string) => `trek:${slug}`,
  community: (trekId: string) => `trek-community:${trekId}`,
} as const;

export const profileTag = (userId: string) => `profile:${userId}`;
export const profileHandleTag = (handle: string) => `profile-handle:${handle}`;
