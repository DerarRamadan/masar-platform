import type { FacultyMember, Form23BlindReview, Thesis } from './schemas';

export const NATIONAL_SUPERVISION_CAP = 7;

export const NATIONAL_CAP_EXCEEDED_MESSAGE =
  'تجاوز السقف الوطني للإشراف (7/7 طلاب على مستوى الجامعات الليبية)';

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export function getFacultyTotalLoad(
  faculty: Pick<FacultyMember, 'localActiveCount' | 'externalActiveCount'>,
): number {
  return faculty.localActiveCount + faculty.externalActiveCount;
}

export function getFacultyRemainingCapacity(
  faculty: Pick<FacultyMember, 'localActiveCount' | 'externalActiveCount'>,
): number {
  return Math.max(0, NATIONAL_SUPERVISION_CAP - getFacultyTotalLoad(faculty));
}

export type SupervisorAssignmentValidationResult =
  | { ok: true }
  | { ok: false; code: 'NATIONAL_CAP_EXCEEDED'; message: string };

export function validateSupervisorAssignment(
  faculty: Pick<FacultyMember, 'localActiveCount' | 'externalActiveCount'>,
  additionalCount = 1,
): SupervisorAssignmentValidationResult {
  const projectedTotal = getFacultyTotalLoad(faculty) + additionalCount;
  if (projectedTotal > NATIONAL_SUPERVISION_CAP) {
    return {
      ok: false,
      code: 'NATIONAL_CAP_EXCEEDED',
      message: NATIONAL_CAP_EXCEEDED_MESSAGE,
    };
  }
  return { ok: true };
}

export interface ThesisDelayMetrics {
  elapsedActiveDays: number;
  delayDays: number;
  isPausedByForm6: boolean;
}

export function computeThesisDelayDays(
  thesis: Pick<Thesis, 'startedAt' | 'expectedDays' | 'form6Freeze'>,
  now: Date = new Date(),
): ThesisDelayMetrics {
  const startedMs = new Date(thesis.startedAt).getTime();
  const isPausedByForm6 = thesis.form6Freeze.isFrozen;

  const effectiveEndMs =
    isPausedByForm6 && thesis.form6Freeze.frozenAt
      ? new Date(thesis.form6Freeze.frozenAt).getTime()
      : now.getTime();

  const rawElapsedDays = Math.max(0, Math.floor((effectiveEndMs - startedMs) / MS_PER_DAY));
  const elapsedActiveDays = Math.max(0, rawElapsedDays - thesis.form6Freeze.accumulatedFrozenDays);
  const delayDays = Math.max(0, elapsedActiveDays - thesis.expectedDays);

  return {
    elapsedActiveDays,
    delayDays,
    isPausedByForm6,
  };
}

export interface BlindReviewCountdownMetrics {
  daysRemaining: number;
  isOverdue: boolean;
  urgency: 'ok' | 'warning' | 'overdue';
}

export function computeBlindReviewCountdown(
  review: Pick<Form23BlindReview, 'dueAt' | 'status'>,
  now: Date = new Date(),
): BlindReviewCountdownMetrics {
  const dueMs = new Date(review.dueAt).getTime();
  const diffDays = Math.ceil((dueMs - now.getTime()) / MS_PER_DAY);

  if (review.status === 'submitted') {
    return {
      daysRemaining: Math.max(0, diffDays),
      isOverdue: false,
      urgency: 'ok',
    };
  }

  if (diffDays <= 0 || review.status === 'overdue') {
    return {
      daysRemaining: diffDays,
      isOverdue: true,
      urgency: 'overdue',
    };
  }

  return {
    daysRemaining: diffDays,
    isOverdue: false,
    urgency: diffDays <= 7 ? 'warning' : 'ok',
  };
}

export interface AnonymizedBlindReviewDTO {
  reviewId: string;
  token: string;
  anonymousCode: string;
  reviewerAlias: string;
  thesisCode: string;
  title: string;
  abstract: string;
  keywords: string[];
  assignedAt: string;
  dueAt: string;
  status: Form23BlindReview['status'];
  recommendation: Form23BlindReview['recommendation'];
  comments: string | null;
  reportAttachment?: { fileName: string; fileSizeBytes: number; mimeType: string } | null;
  submittedAt: string | null;
}

/**
 * Strips all personally identifiable student & supervisor attributes
 * so the Form 23 Blind Review portal enforces strict double-blind anonymity.
 */
export function stripIdentityForBlindReview(
  thesis: Pick<Thesis, 'code' | 'title' | 'abstract' | 'keywords'>,
  review: Form23BlindReview,
): AnonymizedBlindReviewDTO {
  return {
    reviewId: review.id,
    token: review.token,
    anonymousCode: review.anonymousCode,
    reviewerAlias: review.reviewerAlias,
    thesisCode: thesis.code,
    title: thesis.title,
    abstract: thesis.abstract,
    keywords: [...thesis.keywords],
    assignedAt: review.assignedAt,
    dueAt: review.dueAt,
    status: review.status,
    recommendation: review.recommendation,
    comments: review.comments,
    submittedAt: review.submittedAt,
  };
}

export interface FourStageStep {
  key: string;
  label: string;
  formCode: string;
  status: 'completed' | 'current' | 'upcoming' | 'frozen';
}

const STAGE_TO_FOUR_INDEX: Record<Thesis['stage'], number> = {
  proposal_form3: 0,
  supervisor_assignment_form13: 0,
  progress_form10: 1,
  blind_review_form23: 2,
  defense_scheduled_form17: 3,
  completed_form25: 3,
};

export function buildFourStageThesisSteps(thesis: Thesis): FourStageStep[] {
  const activeIdx = STAGE_TO_FOUR_INDEX[thesis.stage];
  const isCompletedAll = thesis.stage === 'completed_form25';
  const defs = [
    { key: 'foundation', label: '1. التأسيس والتكليف', formCode: 'نموذج 13 / 3' },
    { key: 'progress', label: '2. المتابعة الفصلية (نموذج 10)', formCode: 'نموذج 10' },
    { key: 'review', label: '3. التحكيم والجدولة', formCode: 'نموذج 23 / 19' },
    { key: 'defense', label: '4. المناقشة والإغلاق', formCode: 'نموذج 17 / 25' },
  ];
  return defs.map((def, idx) => {
    let status: FourStageStep['status'] = 'upcoming';
    if (isCompletedAll || idx < activeIdx) {
      status = 'completed';
    } else if (idx === activeIdx) {
      status = thesis.form6Freeze.isFrozen ? 'frozen' : 'current';
    }
    return { ...def, status };
  });
}
