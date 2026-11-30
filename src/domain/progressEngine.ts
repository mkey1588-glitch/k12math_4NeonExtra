import type {
  ChallengeEvidenceInput,
  ChallengeEvidenceRecord,
  ChallengeOutcomeKind,
  ConceptProgress,
  ExplanationLens,
  GameProgressState,
  ProfileMode,
} from '../types/curriculum';

export const LEGACY_STORAGE_KEY_V1 = 'lumina_k12_math_progress_v1';
export const LEARNER_STORAGE_KEY_V2 = 'lumina_k12_math_progress_v2';
export const DEMO_STORAGE_KEY_V2 = 'lumina_k12_math_demo_profile_v2';
export const ACTIVE_PROFILE_KEY = 'lumina_k12_active_profile_v2';

/** Documented scoring and reward constants */
export const MASTERY_REWARDS = {
  BUILDER_SCORE: 150,
  MISSION_BASE_SCORE: 100,
  STREAK_BONUS_STEP: 25,
  MAX_CHALLENGE_SCORE: 675, // 150 (builder, streak 1) + 150 (m1, s2) + 175 (m2, s3) + 200 (m3, s4)
  FIRST_MASTERY_BONUS_XP: 45,
  STAR_TIER_XP: 40, // per assessed star (max 3 * 40 = 120)
  SCORE_XP_RATE: 0.2, // round(score * 0.2), max round(675 * 0.2) = 135
  MAX_CONCEPT_MASTERY_XP: 300, // 45 + 120 + 135
  PARTIAL_PRACTICE_XP: 15, // one-time practice reward for 1/4 partial evidence (0 mastery stars)
  LENS_PRACTICE_XP: 10,
  LAB_PRACTICE_XP: 15,
} as const;

export function createEmptyConceptProgress(): ConceptProgress {
  return {
    completedLenses: [],
    explored3D: false,
    explored2D: false,
    stars: 0,
    assessedStars: 0,
    bestScore: 0,
    attempts: 0,
    assessedAttempts: 0,
    practiceCompletions: 0,
    firstMasteryBonusClaimed: false,
    practiceRewardClaimed: false,
    highestRewardedStars: 0,
    highestRewardedScore: 0,
    processedAttemptIds: [],
  };
}

/** Genuine fresh learner profile: strictly zero XP, zero stars, zero attempts, zero badges. */
export function createEmptyLearnerProgress(): GameProgressState {
  return {
    schemaVersion: 2,
    profileMode: 'learner',
    xp: 0,
    practiceXp: 0,
    masteryXp: 0,
    streakDays: 0,
    explorerMode: true,
    muted: false,
    selectedStageFilter: 'all',
    selectedDomainFilter: 'all',
    concepts: {},
    unlockedBadges: [],
  };
}

/** Separate, isolated Demo Showcase profile with sample tutorial achievements. */
export function createDemoShowcaseProgress(): GameProgressState {
  const countingEvidence: ChallengeEvidenceRecord = {
    attemptId: 'demo-seed-counting',
    builderStatus: 'correct',
    missionCorrectCount: 3,
    missionTotalCount: 3,
    totalCorrect: 4,
    totalItems: 4,
    score: MASTERY_REWARDS.MAX_CHALLENGE_SCORE,
    assessedStars: 3,
    outcome: 'mastered',
    masteryXpAwarded: MASTERY_REWARDS.MAX_CONCEPT_MASTERY_XP,
    practiceXpAwarded: 0,
    firstMasteryBonusAwarded: true,
    completedAt: 1796000000000,
  };

  const countingProg: ConceptProgress = {
    completedLenses: ['concrete', 'visual', 'formal'],
    explored3D: true,
    explored2D: true,
    stars: 3,
    assessedStars: 3,
    bestScore: MASTERY_REWARDS.MAX_CHALLENGE_SCORE,
    attempts: 1,
    assessedAttempts: 1,
    practiceCompletions: 0,
    firstMasteryBonusClaimed: true,
    practiceRewardClaimed: false,
    highestRewardedStars: 3,
    highestRewardedScore: MASTERY_REWARDS.MAX_CHALLENGE_SCORE,
    lastEvidence: countingEvidence,
    processedAttemptIds: ['demo-seed-counting'],
    lastPlayedAt: 1796000000000,
  };

  const practiceXp = 3 * MASTERY_REWARDS.LENS_PRACTICE_XP + 2 * MASTERY_REWARDS.LAB_PRACTICE_XP;
  const masteryXp = MASTERY_REWARDS.MAX_CONCEPT_MASTERY_XP;
  const concepts: Record<string, ConceptProgress> = {
    'k-counting-subitizing': countingProg,
  };

  return {
    schemaVersion: 2,
    profileMode: 'demo',
    xp: practiceXp + masteryXp,
    practiceXp,
    masteryXp,
    streakDays: 1,
    explorerMode: true,
    muted: false,
    selectedStageFilter: 'all',
    selectedDomainFilter: 'all',
    concepts,
    unlockedBadges: recomputeBadges(concepts),
  };
}

/** Compute assessed mastery stars strictly from mathematical evidence. */
export function evaluateAssessedStars(input: {
  builderStatus: ChallengeEvidenceInput['builderStatus'];
  missionCorrectCount: number;
  missionTotalCount: number;
  score: number;
}): {
  totalCorrect: number;
  totalItems: number;
  assessedStars: number;
  outcome: ChallengeOutcomeKind;
} {
  const missionTotal = Math.max(1, Math.round(input.missionTotalCount));
  const missionCorrect = Math.max(0, Math.min(missionTotal, Math.round(input.missionCorrectCount)));
  const builderCorrect = input.builderStatus === 'correct' ? 1 : 0;
  const totalCorrect = builderCorrect + missionCorrect;
  const totalItems = 1 + missionTotal;

  // Zero score or zero correct evidence ALWAYS yields 0 mastery stars and no mastery!
  if (input.score <= 0 || totalCorrect === 0) {
    return {
      totalCorrect: 0,
      totalItems,
      assessedStars: 0,
      outcome: 'no_evidence',
    };
  }

  // Standard 4-item challenge (1 builder + 3 missions):
  // 4/4 -> 3 stars (full mastery, requires independent correct builder + all 3 missions)
  // 3/4 -> 2 stars (strong mastery)
  // 2/4 -> 1 star (foundational mastery)
  // 1/4 -> 0 stars (partial practice only — not enough evidence for mastery)
  if (totalCorrect >= totalItems && input.builderStatus === 'correct') {
    return { totalCorrect, totalItems, assessedStars: 3, outcome: 'mastered' };
  }
  const ratio = totalCorrect / totalItems;
  if (ratio >= 0.75) {
    return { totalCorrect, totalItems, assessedStars: 2, outcome: 'mastered' };
  }
  if (ratio >= 0.5) {
    return { totalCorrect, totalItems, assessedStars: 1, outcome: 'mastered' };
  }
  return { totalCorrect, totalItems, assessedStars: 0, outcome: 'practice_only' };
}

/** Read verified assessed stars (0..3) for a concept consistently everywhere. */
export function getConceptAssessedStars(
  progress: Pick<GameProgressState, 'concepts'>,
  conceptId: string
): number {
  const entry = progress.concepts[conceptId];
  if (!entry || entry.legacyPracticeOnly) return 0;
  const val = typeof entry.assessedStars === 'number' ? entry.assessedStars : 0;
  return Math.max(0, Math.min(3, Math.floor(val)));
}

/** Deterministically derive badges strictly from verified progress and assessed stars. */
export function recomputeBadges(concepts: Record<string, ConceptProgress>): string[] {
  const entries = Object.values(concepts);
  const assessedEntries = entries.filter((c) => !c.legacyPracticeOnly && c.assessedStars >= 1);
  const badges: string[] = [];

  if (assessedEntries.length >= 1) badges.push('first-spark');
  if (entries.some((c) => c.completedLenses.length >= 3)) badges.push('multi-lens-thinker');
  if (entries.some((c) => c.explored3D)) badges.push('spatial-sculptor');
  if (entries.some((c) => c.explored2D)) badges.push('motion-watcher');
  if (assessedEntries.some((c) => c.assessedStars === 3)) badges.push('perfect-constellation');
  if (assessedEntries.length >= 5) badges.push('k12-voyager');
  if (assessedEntries.length >= 12) badges.push('grand-architect');

  return badges;
}

/** Record an assessed challenge submission with strict idempotency & non-repeating bonuses. */
export function applyChallengeSubmission(
  prev: GameProgressState,
  conceptId: string,
  input: ChallengeEvidenceInput
): { nextState: GameProgressState; evidence: ChallengeEvidenceRecord; duplicate: boolean } {
  const existing = prev.concepts[conceptId] ?? createEmptyConceptProgress();
  const processedIds = existing.processedAttemptIds ?? [];

  // Reopening or re-dispatching the exact same attempt ID never mutates progress or double-awards XP.
  if (processedIds.includes(input.attemptId) && existing.lastEvidence?.attemptId === input.attemptId) {
    return { nextState: prev, evidence: existing.lastEvidence, duplicate: true };
  }

  const sanitizedScore = Math.max(0, Math.min(MASTERY_REWARDS.MAX_CHALLENGE_SCORE, Math.round(input.score)));
  const evalRes = evaluateAssessedStars({
    builderStatus: input.builderStatus,
    missionCorrectCount: input.missionCorrectCount,
    missionTotalCount: input.missionTotalCount,
    score: sanitizedScore,
  });

  let masteryXpAwarded = 0;
  let practiceXpAwarded = 0;
  let firstMasteryBonusAwarded = false;
  let firstMasteryBonusClaimed = existing.firstMasteryBonusClaimed;
  let practiceRewardClaimed = existing.practiceRewardClaimed;
  let highestRewardedStars = existing.highestRewardedStars;
  let highestRewardedScore = existing.highestRewardedScore;

  if (evalRes.outcome === 'mastered') {
    // 1. One-time first-mastery bonus (never awarded twice!)
    if (!firstMasteryBonusClaimed) {
      masteryXpAwarded += MASTERY_REWARDS.FIRST_MASTERY_BONUS_XP;
      firstMasteryBonusClaimed = true;
      firstMasteryBonusAwarded = true;
    }
    // 2. Incremental star-tier mastery XP (only for NEWLY reached star tiers)
    const starDelta = Math.max(0, evalRes.assessedStars - highestRewardedStars);
    if (starDelta > 0) {
      masteryXpAwarded += starDelta * MASTERY_REWARDS.STAR_TIER_XP;
      highestRewardedStars = evalRes.assessedStars;
    }
    // 3. Incremental score mastery XP (only for NEW best assessed score above prior rewarded score)
    const scoreDelta = Math.max(0, sanitizedScore - highestRewardedScore);
    if (scoreDelta > 0) {
      masteryXpAwarded += Math.round(scoreDelta * MASTERY_REWARDS.SCORE_XP_RATE);
      highestRewardedScore = sanitizedScore;
    }
  } else if (evalRes.outcome === 'practice_only') {
    // Partial positive evidence (1/4): modest one-time Practice XP, ZERO mastery stars & ZERO mastery XP!
    if (!practiceRewardClaimed) {
      practiceXpAwarded = MASTERY_REWARDS.PARTIAL_PRACTICE_XP;
      practiceRewardClaimed = true;
    }
  }
  // When evalRes.outcome === 'no_evidence' (score === 0 or 0 correct):
  // masteryXpAwarded = 0, practiceXpAwarded = 0, assessedStars = 0!

  const completedAt = input.completedAt ?? Date.now();
  const evidence: ChallengeEvidenceRecord = {
    attemptId: input.attemptId,
    builderStatus: input.builderStatus,
    missionCorrectCount: Math.max(0, Math.round(input.missionCorrectCount)),
    missionTotalCount: Math.max(1, Math.round(input.missionTotalCount)),
    totalCorrect: evalRes.totalCorrect,
    totalItems: evalRes.totalItems,
    score: sanitizedScore,
    assessedStars: evalRes.assessedStars,
    outcome: evalRes.outcome,
    masteryXpAwarded,
    practiceXpAwarded,
    firstMasteryBonusAwarded,
    completedAt,
  };

  const nextAssessedStars = Math.max(existing.assessedStars, evalRes.assessedStars);
  const nextConcept: ConceptProgress = {
    ...existing,
    stars: nextAssessedStars,
    assessedStars: nextAssessedStars,
    bestScore: Math.max(existing.bestScore, sanitizedScore),
    attempts: existing.attempts + 1,
    assessedAttempts: existing.assessedAttempts + (evalRes.outcome === 'mastered' ? 1 : 0),
    practiceCompletions: existing.practiceCompletions + (evalRes.outcome !== 'mastered' ? 1 : 0),
    firstMasteryBonusClaimed,
    practiceRewardClaimed,
    highestRewardedStars,
    highestRewardedScore,
    legacyPracticeOnly: nextAssessedStars >= 1 ? false : existing.legacyPracticeOnly,
    lastEvidence: evidence,
    processedAttemptIds: [...processedIds.slice(-19), input.attemptId],
    lastPlayedAt: completedAt,
  };

  const nextConcepts: Record<string, ConceptProgress> = {
    ...prev.concepts,
    [conceptId]: nextConcept,
  };
  const nextPracticeXp = prev.practiceXp + practiceXpAwarded;
  const nextMasteryXp = prev.masteryXp + masteryXpAwarded;

  const nextState: GameProgressState = {
    ...prev,
    practiceXp: nextPracticeXp,
    masteryXp: nextMasteryXp,
    xp: nextPracticeXp + nextMasteryXp,
    streakDays: prev.streakDays === 0 && evalRes.outcome === 'mastered' ? 1 : prev.streakDays,
    concepts: nextConcepts,
    unlockedBadges: recomputeBadges(nextConcepts),
  };

  return { nextState, evidence, duplicate: false };
}

/** Record active practice exploration of a cognitive lens (one-time Practice XP, never Mastery). */
export function applyLensExplored(
  prev: GameProgressState,
  conceptId: string,
  lens: ExplanationLens
): GameProgressState {
  const existing = prev.concepts[conceptId] ?? createEmptyConceptProgress();
  if (existing.completedLenses.includes(lens)) return prev;

  const updatedLenses = [...existing.completedLenses, lens];
  const nextConcepts: Record<string, ConceptProgress> = {
    ...prev.concepts,
    [conceptId]: {
      ...existing,
      completedLenses: updatedLenses,
      lastPlayedAt: Date.now(),
    },
  };
  const nextPracticeXp = prev.practiceXp + MASTERY_REWARDS.LENS_PRACTICE_XP;
  return {
    ...prev,
    practiceXp: nextPracticeXp,
    xp: nextPracticeXp + prev.masteryXp,
    concepts: nextConcepts,
    unlockedBadges: recomputeBadges(nextConcepts),
  };
}

/** Record active interaction with a 2D or 3D lab (one-time Practice XP, never Mastery). */
export function applyLabExplored(
  prev: GameProgressState,
  conceptId: string,
  kind: '3d' | '2d'
): GameProgressState {
  const existing = prev.concepts[conceptId] ?? createEmptyConceptProgress();
  if (kind === '3d' && existing.explored3D) return prev;
  if (kind === '2d' && existing.explored2D) return prev;

  const nextConcepts: Record<string, ConceptProgress> = {
    ...prev.concepts,
    [conceptId]: {
      ...existing,
      explored3D: kind === '3d' ? true : existing.explored3D,
      explored2D: kind === '2d' ? true : existing.explored2D,
      lastPlayedAt: Date.now(),
    },
  };
  const nextPracticeXp = prev.practiceXp + MASTERY_REWARDS.LAB_PRACTICE_XP;
  return {
    ...prev,
    practiceXp: nextPracticeXp,
    xp: nextPracticeXp + prev.masteryXp,
    concepts: nextConcepts,
    unlockedBadges: recomputeBadges(nextConcepts),
  };
}

interface LegacyConceptV1 {
  completedLenses?: ExplanationLens[];
  explored3D?: boolean;
  explored2D?: boolean;
  stars?: number;
  bestScore?: number;
  attempts?: number;
  lastPlayedAt?: number;
}

interface LegacyProgressV1 {
  schemaVersion?: number;
  xp?: number;
  streakDays?: number;
  explorerMode?: boolean;
  muted?: boolean;
  selectedStageFilter?: GameProgressState['selectedStageFilter'];
  selectedDomainFilter?: GameProgressState['selectedDomainFilter'];
  concepts?: Record<string, LegacyConceptV1>;
  unlockedBadges?: string[];
}

/**
 * Detects the exact v1 default seeded tutorial record on `k-counting-subitizing`.
 * In v1, DEFAULT_PROGRESS pre-populated k-counting-subitizing with stars:1, bestScore:100,
 * attempts:1, completedLenses:['concrete'], explored3D:false, explored2D:false, and no lastPlayedAt.
 */
function isLegacySeededTutorialConcept(conceptId: string, entry: LegacyConceptV1): boolean {
  if (conceptId !== 'k-counting-subitizing') return false;
  const lenses = Array.isArray(entry.completedLenses) ? entry.completedLenses : [];
  return (
    entry.lastPlayedAt == null &&
    (entry.stars ?? 0) === 1 &&
    (entry.bestScore ?? 0) === 100 &&
    (entry.attempts ?? 0) === 1 &&
    !entry.explored3D &&
    !entry.explored2D &&
    lenses.length === 1 &&
    lenses[0] === 'concrete'
  );
}

/**
 * Schema-aware upgrade from legacy v1 progress payloads (or partial v2 payloads) to v2.
 *
 * Rules:
 * 1. Legacy untouched seeded tutorial (`k-counting-subitizing` seed, 120 XP, `first-spark`) is removed
 *    from genuine learner mastery so new/migrated learners don't inherit fake tutorial mastery.
 * 2. Zero-evidence completions (`bestScore <= 0` despite `stars >= 1`) are downgraded to
 *    `assessedStars: 0`, `legacyPracticeOnly: true`, `masteryXp: 0`.
 * 3. Records with ambiguous/insufficient score provenance (e.g., `attempts < 1`, or `bestScore < 250`
 *    where a single correct item could not prove 2/4 mastery in v1) are preserved as prior practice
 *    (`legacyPracticeOnly: true`, `assessedStars: 0`) rather than inflating assessed mastery.
 * 4. Genuine prior achievements (`attempts >= 1` and score evidence >= 250) preserve verified
 *    assessed stars (capped strictly by what the score supports: >=600 -> up to 3★, >=425 -> up to 2★,
 *    >=250 -> 1★), set `firstMasteryBonusClaimed: true`, and compute exact mastery XP + badges.
 */
export function migrateProgressPayload(
  raw: unknown,
  profileMode: ProfileMode = 'learner'
): GameProgressState {
  const base =
    profileMode === 'demo' ? createDemoShowcaseProgress() : createEmptyLearnerProgress();

  if (!raw || typeof raw !== 'object') {
    return base;
  }

  const parsed = raw as Partial<GameProgressState> & LegacyProgressV1;

  // Already schema v2 — normalize defensively and return
  if (parsed.schemaVersion === 2 && parsed.concepts && typeof parsed.concepts === 'object') {
    const normalizedConcepts: Record<string, ConceptProgress> = {};
    for (const [id, c] of Object.entries(parsed.concepts)) {
      if (!c || typeof c !== 'object') continue;
      const assessed = c.legacyPracticeOnly
        ? 0
        : Math.max(0, Math.min(3, Math.floor(c.assessedStars ?? 0)));
      normalizedConcepts[id] = {
        ...createEmptyConceptProgress(),
        ...c,
        completedLenses: Array.isArray(c.completedLenses) ? c.completedLenses : [],
        stars: assessed,
        assessedStars: assessed,
        bestScore: Math.max(0, Math.round(c.bestScore ?? 0)),
        attempts: Math.max(0, Math.round(c.attempts ?? 0)),
        assessedAttempts: Math.max(0, Math.round(c.assessedAttempts ?? 0)),
        practiceCompletions: Math.max(0, Math.round(c.practiceCompletions ?? 0)),
        processedAttemptIds: Array.isArray(c.processedAttemptIds) ? c.processedAttemptIds : [],
      };
    }
    const practiceXp = Math.max(0, Math.round(parsed.practiceXp ?? 0));
    const masteryXp = Math.max(0, Math.round(parsed.masteryXp ?? 0));
    return {
      ...base,
      schemaVersion: 2,
      profileMode,
      practiceXp,
      masteryXp,
      xp: practiceXp + masteryXp,
      streakDays: Math.max(0, Math.round(parsed.streakDays ?? 0)),
      explorerMode: typeof parsed.explorerMode === 'boolean' ? parsed.explorerMode : base.explorerMode,
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : base.muted,
      selectedStageFilter: parsed.selectedStageFilter ?? 'all',
      selectedDomainFilter: parsed.selectedDomainFilter ?? 'all',
      concepts: normalizedConcepts,
      unlockedBadges: recomputeBadges(normalizedConcepts),
    };
  }

  // Legacy v1 schema upgrade
  const migratedConcepts: Record<string, ConceptProgress> = {};
  let practiceXp = 0;
  let masteryXp = 0;

  const rawConcepts = parsed.concepts && typeof parsed.concepts === 'object' ? parsed.concepts : {};

  for (const [conceptId, legacy] of Object.entries(rawConcepts)) {
    if (!legacy || typeof legacy !== 'object') continue;

    // 1. Strip the untouched v1 seeded tutorial entry
    if (isLegacySeededTutorialConcept(conceptId, legacy)) {
      continue;
    }

    const lenses = Array.isArray(legacy.completedLenses)
      ? legacy.completedLenses.filter((l): l is ExplanationLens =>
          l === 'concrete' || l === 'visual' || l === 'formal'
        )
      : [];
    const explored3D = Boolean(legacy.explored3D);
    const explored2D = Boolean(legacy.explored2D);
    const attempts = Math.max(0, Math.round(legacy.attempts ?? 0));
    const bestScore = Math.max(0, Math.round(legacy.bestScore ?? 0));
    const rawStars = Math.max(0, Math.min(3, Math.floor(legacy.stars ?? 0)));

    // Exploration practice XP
    practiceXp += lenses.length * MASTERY_REWARDS.LENS_PRACTICE_XP;
    if (explored3D) practiceXp += MASTERY_REWARDS.LAB_PRACTICE_XP;
    if (explored2D) practiceXp += MASTERY_REWARDS.LAB_PRACTICE_XP;

    // Assess verifiable evidence strength from v1 fields:
    // In v1: 2+/4 correct required score >= 250; 3/4 required >= 425; 4/4 gave 675 (or >= 600).
    let verifiedStars = 0;
    if (attempts >= 1 && rawStars >= 1 && bestScore >= 250) {
      if (rawStars >= 3 && bestScore >= 600) {
        verifiedStars = 3;
      } else if (rawStars >= 2 && bestScore >= 425) {
        verifiedStars = 2;
      } else {
        verifiedStars = 1;
      }
    }

    const isGenuineMastery = verifiedStars >= 1;
    const isAmbiguousOrZeroPractice = !isGenuineMastery && (attempts >= 1 || rawStars >= 1 || bestScore > 0);

    let conceptMasteryXp = 0;
    let conceptPracticeRewardClaimed = false;

    if (isGenuineMastery) {
      conceptMasteryXp =
        MASTERY_REWARDS.FIRST_MASTERY_BONUS_XP +
        verifiedStars * MASTERY_REWARDS.STAR_TIER_XP +
        Math.round(Math.min(bestScore, MASTERY_REWARDS.MAX_CHALLENGE_SCORE) * MASTERY_REWARDS.SCORE_XP_RATE);
      masteryXp += conceptMasteryXp;
    } else if (attempts >= 1 && bestScore > 0) {
      // Positive partial score below mastery threshold (ambiguous provenance): prior practice credit only
      practiceXp += MASTERY_REWARDS.PARTIAL_PRACTICE_XP;
      conceptPracticeRewardClaimed = true;
    }

    migratedConcepts[conceptId] = {
      completedLenses: lenses,
      explored3D,
      explored2D,
      stars: verifiedStars,
      assessedStars: verifiedStars,
      bestScore,
      attempts,
      assessedAttempts: isGenuineMastery ? 1 : 0,
      practiceCompletions: isGenuineMastery ? Math.max(0, attempts - 1) : attempts,
      firstMasteryBonusClaimed: isGenuineMastery,
      practiceRewardClaimed: conceptPracticeRewardClaimed,
      highestRewardedStars: verifiedStars,
      highestRewardedScore: isGenuineMastery ? Math.min(bestScore, MASTERY_REWARDS.MAX_CHALLENGE_SCORE) : 0,
      legacyPracticeOnly: isAmbiguousOrZeroPractice ? true : undefined,
      lastPlayedAt: legacy.lastPlayedAt,
      processedAttemptIds: [],
    };
  }

  const hasVerifiedMastery = Object.values(migratedConcepts).some((c) => c.assessedStars >= 1);

  return {
    schemaVersion: 2,
    profileMode,
    practiceXp,
    masteryXp,
    xp: practiceXp + masteryXp,
    streakDays: hasVerifiedMastery ? Math.max(1, Math.round(parsed.streakDays ?? 1)) : 0,
    explorerMode: typeof parsed.explorerMode === 'boolean' ? parsed.explorerMode : true,
    muted: typeof parsed.muted === 'boolean' ? parsed.muted : false,
    selectedStageFilter: parsed.selectedStageFilter ?? 'all',
    selectedDomainFilter: parsed.selectedDomainFilter ?? 'all',
    concepts: migratedConcepts,
    unlockedBadges: recomputeBadges(migratedConcepts),
  };
}

/** Aggregate summary statistics strictly derived from assessed mastery. */
export function summarizeProgress(progress: GameProgressState) {
  const entries = Object.values(progress.concepts);
  const totalStars = entries.reduce(
    (acc, c) => acc + (c.legacyPracticeOnly ? 0 : Math.max(0, Math.min(3, c.assessedStars))),
    0
  );
  const masteredCount = entries.filter((c) => !c.legacyPracticeOnly && c.assessedStars >= 1).length;
  const totalAttempts = entries.reduce((acc, c) => acc + c.attempts, 0);
  const practiceOnlyCount = entries.filter(
    (c) => (c.legacyPracticeOnly || c.practiceCompletions > 0) && c.assessedStars === 0
  ).length;

  return { totalStars, masteredCount, totalAttempts, practiceOnlyCount };
}
