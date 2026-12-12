export const EVIDENCE_MAX_BYTES = 10 * 1024 * 1024;

/** File types the private `evidence` bucket accepts, by extension. */
export const EVIDENCE_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
  gpx: 'application/gpx+xml',
};

/** Evidence types a user can choose; `booking` is set only by a completed Trekkerz booking. */
export const USER_EVIDENCE_TYPES = ['certificate', 'gpx', 'photo'] as const;
export const CERT_TYPES = ['bmc', 'amc', 'wfr', 'other'] as const;
export const OTHER_TREK = 'other';
