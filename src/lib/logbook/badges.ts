import type { CertType } from './stats';

export interface ContributionCounts {
  approvedEdits: number;
  publishedPages: number;
  verifiedGpx: number;
  answers: number;
  acceptedAnswers: number;
  conditionReports: number;
  questions: number;
}

export const EMPTY_COUNTS: ContributionCounts = {
  approvedEdits: 0,
  publishedPages: 0,
  verifiedGpx: 0,
  answers: 0,
  acceptedAnswers: 0,
  conditionReports: 0,
  questions: 0,
};

export type BadgeId =
  | 'pathfinder'
  | 'trail_editor'
  | 'cartographer'
  | 'helpful_guide'
  | 'trail_reporter'
  | 'verified_three'
  | 'course_certified';

export interface BadgeInput {
  counts: ContributionCounts;
  verifiedTreks: number;
  verifiedCertTypes: readonly CertType[];
}

/**
 * Badges reward contributions and verified experience. Altitude is deliberately never a badge
 * criterion: Trekkerz does not rank or reward people for going higher.
 */
const RULES: { id: BadgeId; earned: (input: BadgeInput) => boolean }[] = [
  { id: 'pathfinder', earned: ({ counts }) => counts.publishedPages >= 1 },
  { id: 'trail_editor', earned: ({ counts }) => counts.approvedEdits >= 1 },
  { id: 'cartographer', earned: ({ counts }) => counts.verifiedGpx >= 1 },
  { id: 'helpful_guide', earned: ({ counts }) => counts.acceptedAnswers >= 1 },
  { id: 'trail_reporter', earned: ({ counts }) => counts.conditionReports >= 3 },
  { id: 'verified_three', earned: ({ verifiedTreks }) => verifiedTreks >= 3 },
  {
    id: 'course_certified',
    earned: ({ verifiedCertTypes }) => verifiedCertTypes.some((type) => type === 'bmc' || type === 'amc' || type === 'wfr'),
  },
];

export function earnedBadges(input: BadgeInput): BadgeId[] {
  return RULES.filter((rule) => rule.earned(input)).map((rule) => rule.id);
}
