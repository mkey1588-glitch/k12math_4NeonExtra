import type {
  BuilderChallengeConfig,
  BuilderSubmissionSnapshot,
  ChallengeEvidenceRecord,
  ChallengeOutcomeKind,
} from '../types/curriculum';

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
  if (!rec.wasAssisted && rec.outcome === 'independent_full_mastery') {
    tags.push('Zero hints · 1st-try builder · All missions unaided');
  }
  return tags;
}
