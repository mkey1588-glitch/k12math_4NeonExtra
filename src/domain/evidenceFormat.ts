import type {
  BuilderChallengeConfig,
  BuilderSubmissionSnapshot,
  ChallengeEvidenceRecord,
  ChallengeOutcomeKind,
  ProgressProvenance,
} from '../types/curriculum';
import type { VariantItemHistorySummary } from './progressEngine';

export function formatBuilderSubmissionValue(
  mode: BuilderChallengeConfig['mode'],
  snap: BuilderSubmissionSnapshot | null | undefined
): string | null {
  if (!snap || !snap.values) return null;
  const v = snap.values;
  if (mode === 'fraction') return `${v.num ?? '?'}/${v.den ?? '?'}`;
  if (mode === 'count' || mode === 'ten-frame') return `${v.count ?? '?'}`;
  if (mode === 'array') return `${v.rows ?? '?'}×${v.cols ?? '?'}`;
  if (mode === 'balance') return `x = ${v.x ?? '?'}`;
  if (mode === 'line-match' || mode === 'derivative-match') {
    return `m = ${v.m ?? '?'}, b = ${v.b ?? '?'}`;
  }
  if (mode === 'parabola-match') {
    return `a = ${v.a ?? '?'}, h = ${v.h ?? '?'}, k = ${v.k ?? '?'}`;
  }
  if (mode === 'wave-match') {
    return `A = ${v.amp ?? '?'}, B = ${v.freq ?? '?'}`;
  }
  return null;
}

export function getOutcomeLabel(outcome: ChallengeOutcomeKind, stars: number): string {
  switch (outcome) {
    case 'independent_full_mastery':
      return 'Independent Full Mastery (3/3★)';
    case 'assisted_mastery':
      return `Assisted Practice · Partial Mastery (${stars}/3★)`;
    case 'assisted_practice':
      return 'Assisted Practice Only (0/3★)';
    case 'mastered':
      return `Assessed Mastery (${stars}/3★)`;
    case 'practice_only':
      return 'Partial Practice Only (0/3★)';
    case 'no_evidence':
    default:
      return 'No Mastery Evidence (0/3★)';
  }
}

export function getBuilderEvidenceLabel(
  rec: ChallengeEvidenceRecord,
  mode?: BuilderChallengeConfig['mode']
): string {
  const firstVal = mode ? formatBuilderSubmissionValue(mode, rec.builderFirstSubmission) : null;

  if (rec.builderStatus === 'skipped') {
    if (rec.builderHintUsed || rec.builderWrongSubmissions > 0) {
      const notes: string[] = [];
      if (rec.builderHintUsed) notes.push('hint opened');
      if (rec.builderWrongSubmissions > 0) {
        notes.push(
          `${rec.builderWrongSubmissions} prior check${rec.builderWrongSubmissions > 1 ? 's' : ''}${
            firstVal ? `, first try ${firstVal}` : ''
          }`
        );
      }
      return `Skipped after ${notes.join(' & ')} (0)`;
    }
    return 'Skipped (0)';
  }

  if (rec.builderStatus === 'correct') {
    if (rec.builderIndependent) {
      return 'Solved Unaided (+150)';
    }
    const reasons: string[] = [];
    if (rec.builderHintUsed) reasons.push('Hint Crystal used');
    if (rec.builderWrongSubmissions > 0) {
      reasons.push(
        `corrected after ${rec.builderWrongSubmissions} check${rec.builderWrongSubmissions > 1 ? 's' : ''}${
          firstVal ? ` (first try: ${firstVal})` : ''
        }`
      );
    }
    return `Assisted · ${reasons.join(' & ')} (+75)`;
  }

  return 'Not Solved (0)';
}

export function getAssistanceTags(
  rec: ChallengeEvidenceRecord,
  mode?: BuilderChallengeConfig['mode']
): string[] {
  const tags: string[] = [];
  const firstVal = mode ? formatBuilderSubmissionValue(mode, rec.builderFirstSubmission) : null;

  if (rec.builderHintUsed) {
    tags.push('Builder Hint Crystal used');
  }
  if (rec.builderWrongSubmissions > 0) {
    tags.push(
      `Builder corrected after ${rec.builderWrongSubmissions} prior check${
        rec.builderWrongSubmissions > 1 ? 's' : ''
      }${firstVal ? ` (first try: ${firstVal})` : ''}`
    );
  }
  if (rec.builderStatus === 'skipped') {
    tags.push('Builder skipped');
  }
  if (rec.missionHintsUsedCount > 0) {
    tags.push(`Mission hints used: ${rec.missionHintsUsedCount}/${rec.missionTotalCount}`);
  }
  if ((rec.missionPreviouslyWrongCount ?? 0) > 0) {
    tags.push(
      `Mission previously corrected: ${rec.missionPreviouslyWrongCount}/${rec.missionTotalCount}`
    );
  }
  if (!rec.wasAssisted && rec.outcome === 'independent_full_mastery') {
    tags.push('Zero hints · 1st-try builder · All missions unaided');
  }
  return tags;
}

export function getVariantHistoryTags(
  summary: VariantItemHistorySummary,
  mode?: BuilderChallengeConfig['mode']
): string[] {
  const tags: string[] = [];
  const firstVal = mode ? formatBuilderSubmissionValue(mode, summary.builderFirstSubmission) : null;

  if (summary.builderHintExposed) {
    tags.push('Builder Hint Crystal used');
  }
  if (summary.builderWrongSubmissions > 0) {
    tags.push(
      `Builder corrected after ${summary.builderWrongSubmissions} prior check${
        summary.builderWrongSubmissions > 1 ? 's' : ''
      }${firstVal ? ` (first try: ${firstVal})` : ''}`
    );
  }
  if (summary.missionHintIds.length > 0) {
    tags.push(
      `Mission hint recorded (${summary.missionHintIds.length} item${
        summary.missionHintIds.length > 1 ? 's' : ''
      })`
    );
  }
  if (summary.missionWrongIds.length > 0) {
    tags.push(
      `Mission wrong check recorded (${summary.missionWrongIds.length} item${
        summary.missionWrongIds.length > 1 ? 's' : ''
      })`
    );
  }
  return tags;
}

export function getProvenanceLabel(provenance?: ProgressProvenance): string | null {
  switch (provenance) {
    case 'legacy_v1_migrated':
      return 'Legacy v1 Save — Prior Mastery Preserved (Hint History Unknown)';
    case 'legacy_v2_without_item_ledger':
      return 'Older Save Format — Prior Mastery Preserved (Pre-Submission Hint History Unknown)';
    case 'legacy_ambiguous_practice':
      return 'Legacy Save — Prior Practice Only (Insufficient Mastery Evidence)';
    default:
      return null;
  }
}
